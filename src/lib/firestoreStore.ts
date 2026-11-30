import { deleteUser, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  BrandVoiceProfile,
  BusinessProject,
  CalendarEntry,
  CalendarStatus,
  ContentDraft,
  RoadmapTask,
  TaskPriority,
  TaskStatus,
  TonePreference,
  UserProfile,
  VideoStoryboard,
} from '../types';
import { auth, db, handleFirestoreError } from './firebase';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const ALLOWED_CHANNELS = new Set([
  'linkedin',
  'instagram',
  'tiktok',
  'whatsapp',
  'facebook',
  'youtube',
  'x',
  'threads',
  'pinterest',
  'telegram',
  'newsletter',
  'site_web',
  'podcast',
  'communaute',
]);

function clampStr(value: string, max: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function clampTaskTitle(value: string, fallback = 'Action prioritaire'): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  if (trimmed.length === 1) return `Action : ${trimmed}`;
  return trimmed.slice(0, 180);
}

function normalizePriority(value: unknown): TaskPriority {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (s.includes('haut') || s === 'high' || s === 'urgent' || s === 'p1') return 'haute';
  if (s.includes('bass') || s === 'low' || s === 'p3') return 'basse';
  return 'moyenne';
}

export function makeSafeId(prefix: string): string {
  const raw = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function assertDb() {
  if (!db) {
    throw new Error('Firestore non configuré.');
  }
  return db;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const firestore = assertDb();
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  let existingProfile: UserProfile | null = null;
  try {
    const snap = await getDoc(doc(firestore, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      existingProfile = {
        ownerId: String(data.ownerId ?? uid),
        displayName: String(data.displayName ?? 'Utilisateur'),
        activeProjectId: String(data.activeProjectId ?? ''),
        reducedMotion: Boolean(data.reducedMotion),
        defaultTone: (data.defaultTone as TonePreference) || 'professionnel',
      };
    }
  } catch (error) {
    handleFirestoreError(error, 'get', userPath);
  }

  if (!existingProfile) {
    const newProfile: UserProfile = {
      ownerId: uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Créateur', 80, 'Créateur'),
      activeProjectId: '',
      reducedMotion: false,
      defaultTone: 'professionnel',
    };
    try {
      await setDoc(doc(firestore, 'users', uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, 'create', userPath);
    }
    existingProfile = newProfile;
  }

  try {
    const privSnap = await getDoc(doc(firestore, 'users', uid, 'private', 'info'));
    if (!privSnap.exists()) {
      await setDoc(doc(firestore, 'users', uid, 'private', 'info'), {
        ownerId: uid,
        email: clampStr(user.email || '', 254, ''),
        photoURL: clampStr(user.photoURL || '', 500, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, 'write', privatePath);
  }

  return existingProfile;
}

export async function updateUserPreferences(
  uid: string,
  prefs: { displayName: string; reducedMotion: boolean; defaultTone: TonePreference },
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(firestore, 'users', uid), {
      displayName: clampStr(prefs.displayName, 80, 'Créateur'),
      reducedMotion: Boolean(prefs.reducedMotion),
      defaultTone: prefs.defaultTone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function updateActiveProjectId(uid: string, projectId: string): Promise<void> {
  const firestore = assertDb();
  const safeId = VALID_ID_REGEX.test(projectId) ? projectId.slice(0, 128) : '';
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(firestore, 'users', uid), {
      activeProjectId: safeId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export function subscribeProjects(
  uid: string,
  onData: (projects: BusinessProject[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/projects`;
  const q = query(
    collection(firestore, 'users', uid, 'projects'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BusinessProject[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          title: String(data.title),
          businessType: String(data.businessType),
          targetAudience: String(data.targetAudience),
          problemToSolve: String(data.problemToSolve),
          offerSummary: String(data.offerSummary ?? ''),
          channels: Array.isArray(data.channels) ? data.channels.map(String) : [],
          shortTermGoal: String(data.shortTermGoal),
          status: (data.status as BusinessProject['status']) || 'active',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function createProjectWithTasks(
  uid: string,
  projectInput: Omit<BusinessProject, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>,
  tasksInput: Array<{ title: string; description: string; priority: TaskPriority; phase: string }>,
): Promise<string> {
  const firestore = assertDb();
  const projectId = makeSafeId('proj');
  const projectPath = `users/${uid}/projects/${projectId}`;

  const cleanChannels = projectInput.channels
    .filter((c) => ALLOWED_CHANNELS.has(c))
    .slice(0, 12);

  try {
    await setDoc(doc(firestore, 'users', uid, 'projects', projectId), {
      ownerId: uid,
      title: clampStr(projectInput.title, 120, 'Nouveau projet'),
      businessType: clampStr(projectInput.businessType, 120, 'Activité en ligne'),
      targetAudience: clampStr(projectInput.targetAudience, 240, 'Public cible'),
      problemToSolve: clampStr(projectInput.problemToSolve, 500, 'Problème à résoudre'),
      offerSummary: clampStr(projectInput.offerSummary, 500, ''),
      channels: cleanChannels,
      shortTermGoal: clampStr(projectInput.shortTermGoal, 300, 'Valider les premiers clients'),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'create', projectPath);
  }

  for (let i = 0; i < tasksInput.length; i++) {
    const task = tasksInput[i];
    const taskId = makeSafeId(`task${i}`);
    const taskPath = `users/${uid}/projects/${projectId}/tasks/${taskId}`;
    try {
      await setDoc(doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId), {
        ownerId: uid,
        projectId,
        title: clampTaskTitle(task.title, 'Action prioritaire'),
        description: clampStr(task.description, 600, ''),
        priority: normalizePriority(task.priority),
        status: 'todo',
        phase: clampStr(task.phase, 60, 'Lancement'),
        orderIndex: i,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, 'create', taskPath);
    }
  }

  await updateActiveProjectId(uid, projectId);
  return projectId;
}

export function subscribeProjectTasks(
  uid: string,
  projectId: string,
  onData: (tasks: RoadmapTask[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/projects/${projectId}/tasks`;
  const q = query(
    collection(firestore, 'users', uid, 'projects', projectId, 'tasks'),
    where('ownerId', '==', uid),
    orderBy('orderIndex', 'asc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: RoadmapTask[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          projectId: String(data.projectId),
          title: String(data.title),
          description: String(data.description ?? ''),
          priority: (data.priority as TaskPriority) || 'moyenne',
          status: (data.status as TaskStatus) || 'todo',
          phase: String(data.phase ?? 'Lancement'),
          orderIndex: Number(data.orderIndex ?? 0),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function addProjectTask(
  uid: string,
  projectId: string,
  task: { title: string; description: string; priority: TaskPriority; phase: string; orderIndex: number },
): Promise<void> {
  const firestore = assertDb();
  const taskId = makeSafeId('task');
  const path = `users/${uid}/projects/${projectId}/tasks/${taskId}`;
  try {
    await setDoc(doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId), {
      ownerId: uid,
      projectId,
      title: clampTaskTitle(task.title, 'Nouvelle action'),
      description: clampStr(task.description, 600, ''),
      priority: normalizePriority(task.priority),
      status: 'todo',
      phase: clampStr(task.phase, 60, 'Lancement'),
      orderIndex: Math.min(500, Math.max(0, Math.floor(task.orderIndex))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'create', path);
  }
}

export async function addProjectTasksBatch(
  uid: string,
  projectId: string,
  tasks: Array<{ title: string; description: string; priority: TaskPriority; phase: string }>,
  startOrderIndex: number,
): Promise<void> {
  if (tasks.length === 0) return;
  const firestore = assertDb();
  const path = `users/${uid}/projects/${projectId}/tasks`;
  const batch = writeBatch(firestore);
  tasks.forEach((task, idx) => {
    const taskId = makeSafeId(`task${idx}`);
    const ref = doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId);
    batch.set(ref, {
      ownerId: uid,
      projectId,
      title: clampTaskTitle(task.title, 'Action prioritaire'),
      description: clampStr(task.description, 600, ''),
      priority: normalizePriority(task.priority),
      status: 'todo',
      phase: clampStr(task.phase, 60, 'Lancement'),
      orderIndex: Math.min(500, Math.max(0, Math.floor(startOrderIndex + idx))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, 'create', path);
  }
}

export async function updateTaskStatus(
  uid: string,
  projectId: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/projects/${projectId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function updateTaskDetails(
  uid: string,
  projectId: string,
  taskId: string,
  details: { title: string; description: string; priority: TaskPriority; phase: string; orderIndex: number },
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/projects/${projectId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId), {
      title: clampTaskTitle(details.title, 'Action'),
      description: clampStr(details.description, 600, ''),
      priority: normalizePriority(details.priority),
      phase: clampStr(details.phase, 60, 'Lancement'),
      orderIndex: Math.min(500, Math.max(0, Math.floor(details.orderIndex))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function deleteProjectTask(uid: string, projectId: string, taskId: string): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/projects/${projectId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(firestore, 'users', uid, 'projects', projectId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, 'delete', path);
  }
}

export function subscribeDrafts(
  uid: string,
  onData: (drafts: ContentDraft[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/drafts`;
  const q = query(
    collection(firestore, 'users', uid, 'drafts'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ContentDraft[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          projectId: String(data.projectId),
          title: String(data.title),
          format: data.format as ContentDraft['format'],
          channel: data.channel as ContentDraft['channel'],
          body: String(data.body),
          cta: String(data.cta ?? ''),
          rationale: String(data.rationale ?? ''),
          isAiGenerated: Boolean(data.isAiGenerated),
          status: (data.status as ContentDraft['status']) || 'draft',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function createDraft(
  uid: string,
  input: Omit<ContentDraft, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const firestore = assertDb();
  const draftId = makeSafeId('draft');
  const path = `users/${uid}/drafts/${draftId}`;
  try {
    await setDoc(doc(firestore, 'users', uid, 'drafts', draftId), {
      ownerId: uid,
      projectId: input.projectId,
      title: clampStr(input.title, 160, 'Brouillon'),
      format: input.format,
      channel: input.channel,
      body: clampStr(input.body, 4000, 'Contenu en cours'),
      cta: clampStr(input.cta, 200, ''),
      rationale: clampStr(input.rationale, 600, ''),
      isAiGenerated: Boolean(input.isAiGenerated),
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'create', path);
  }
  return draftId;
}

export async function updateDraftContent(
  uid: string,
  draftId: string,
  patch: { title: string; channel: ContentDraft['channel']; body: string; cta: string },
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/drafts/${draftId}`;
  try {
    await updateDoc(doc(firestore, 'users', uid, 'drafts', draftId), {
      title: clampStr(patch.title, 160, 'Brouillon'),
      channel: patch.channel,
      body: clampStr(patch.body, 4000, 'Contenu'),
      cta: clampStr(patch.cta, 200, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function markDraftStatus(
  uid: string,
  draftId: string,
  status: 'draft' | 'reviewed',
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/drafts/${draftId}`;
  try {
    await updateDoc(doc(firestore, 'users', uid, 'drafts', draftId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function removeDraft(uid: string, draftId: string): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/drafts/${draftId}`;
  try {
    await deleteDoc(doc(firestore, 'users', uid, 'drafts', draftId));
  } catch (error) {
    handleFirestoreError(error, 'delete', path);
  }
}

export function subscribeCalendar(
  uid: string,
  onData: (entries: CalendarEntry[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/calendar`;
  const q = query(
    collection(firestore, 'users', uid, 'calendar'),
    where('ownerId', '==', uid),
    orderBy('scheduledDate', 'asc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CalendarEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          projectId: String(data.projectId),
          draftId: String(data.draftId ?? ''),
          title: String(data.title),
          channel: data.channel as CalendarEntry['channel'],
          scheduledDate: String(data.scheduledDate),
          scheduledTime: String(data.scheduledTime),
          notes: String(data.notes ?? ''),
          status: data.status as CalendarStatus,
          isDemoChannel: Boolean(data.isDemoChannel),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function createCalendarEntry(
  uid: string,
  input: Omit<CalendarEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const firestore = assertDb();
  const entryId = makeSafeId('cal');
  const path = `users/${uid}/calendar/${entryId}`;
  try {
    await setDoc(doc(firestore, 'users', uid, 'calendar', entryId), {
      ownerId: uid,
      projectId: input.projectId,
      draftId: clampStr(input.draftId, 128, ''),
      title: clampStr(input.title, 160, 'Publication planifiée'),
      channel: input.channel,
      scheduledDate: clampStr(input.scheduledDate, 32, '2026-12-01'),
      scheduledTime: clampStr(input.scheduledTime, 16, '09:30'),
      notes: clampStr(input.notes, 1000, ''),
      status: input.status,
      isDemoChannel: Boolean(input.isDemoChannel),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'create', path);
  }
  return entryId;
}

export async function updateCalendarEntryStatus(
  uid: string,
  entryId: string,
  status: CalendarStatus,
): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/calendar/${entryId}`;
  try {
    await updateDoc(doc(firestore, 'users', uid, 'calendar', entryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'update', path);
  }
}

export async function removeCalendarEntry(uid: string, entryId: string): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/calendar/${entryId}`;
  try {
    await deleteDoc(doc(firestore, 'users', uid, 'calendar', entryId));
  } catch (error) {
    handleFirestoreError(error, 'delete', path);
  }
}

export function subscribeBrandVoices(
  uid: string,
  onData: (voices: BrandVoiceProfile[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/brandVoices`;
  const q = query(
    collection(firestore, 'users', uid, 'brandVoices'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BrandVoiceProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          projectId: String(data.projectId),
          voiceName: String(data.voiceName ?? 'Voix de marque'),
          toneSummary: String(data.toneSummary ?? ''),
          audiencePersona: String(data.audiencePersona ?? ''),
          preferredTerms: String(data.preferredTerms ?? ''),
          forbiddenTerms: String(data.forbiddenTerms ?? ''),
          proofAngles: String(data.proofAngles ?? ''),
          signatureCta: String(data.signatureCta ?? ''),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function saveBrandVoice(
  uid: string,
  input: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const firestore = assertDb();
  const voiceId = existingId && VALID_ID_REGEX.test(existingId) ? existingId : makeSafeId('voice');
  const path = `users/${uid}/brandVoices/${voiceId}`;
  try {
    const payload = {
      voiceName: clampStr(input.voiceName, 80, 'Voix principale'),
      toneSummary: clampStr(input.toneSummary, 300, ''),
      audiencePersona: clampStr(input.audiencePersona, 300, ''),
      preferredTerms: clampStr(input.preferredTerms, 400, ''),
      forbiddenTerms: clampStr(input.forbiddenTerms, 400, ''),
      proofAngles: clampStr(input.proofAngles, 400, ''),
      signatureCta: clampStr(input.signatureCta, 200, ''),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(firestore, 'users', uid, 'brandVoices', voiceId), payload);
    } else {
      await setDoc(doc(firestore, 'users', uid, 'brandVoices', voiceId), {
        ownerId: uid,
        projectId: input.projectId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? 'update' : 'create', path);
  }
  return voiceId;
}

export function subscribeVideoStoryboards(
  uid: string,
  onData: (videos: VideoStoryboard[]) => void,
): Unsubscribe {
  const firestore = assertDb();
  const path = `users/${uid}/videoProjects`;
  const q = query(
    collection(firestore, 'users', uid, 'videoProjects'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VideoStoryboard[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          projectId: String(data.projectId),
          title: String(data.title ?? 'Vidéo'),
          hook: String(data.hook ?? ''),
          aspectRatio: (data.aspectRatio as VideoStoryboard['aspectRatio']) || '9:16',
          stylePreset: (data.stylePreset as VideoStoryboard['stylePreset']) || 'orbit_night',
          brandLabel: String(data.brandLabel ?? 'Business IA'),
          captionText: String(data.captionText ?? ''),
          ctaText: String(data.ctaText ?? ''),
          rationale: String(data.rationale ?? ''),
          scenes: Array.isArray(data.scenes) ? data.scenes : [],
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, 'list', path);
    },
  );
}

export async function saveVideoStoryboard(
  uid: string,
  input: Omit<VideoStoryboard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const firestore = assertDb();
  const videoId = makeSafeId('vid');
  const path = `users/${uid}/videoProjects/${videoId}`;
  const cleanScenes = input.scenes.slice(0, 6).map((s) => ({
    headline: clampStr(s.headline, 120, 'Scène'),
    subtext: clampStr(s.subtext, 240, ''),
    keyStat: clampStr(s.keyStat, 60, ''),
    narration: clampStr(s.narration, 400, ''),
    visualDirection: clampStr(s.visualDirection, 240, ''),
    durationSec: Math.min(10, Math.max(2, Math.round(Number(s.durationSec) || 4))),
  }));
  try {
    await setDoc(doc(firestore, 'users', uid, 'videoProjects', videoId), {
      ownerId: uid,
      projectId: input.projectId,
      title: clampStr(input.title, 160, 'Vidéo Business IA'),
      hook: clampStr(input.hook, 240, ''),
      aspectRatio: input.aspectRatio,
      stylePreset: input.stylePreset,
      brandLabel: clampStr(input.brandLabel, 60, 'Business IA'),
      captionText: clampStr(input.captionText, 1000, ''),
      ctaText: clampStr(input.ctaText, 200, ''),
      rationale: clampStr(input.rationale, 600, ''),
      scenes: cleanScenes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, 'create', path);
  }
  return videoId;
}

export async function removeVideoStoryboard(uid: string, videoId: string): Promise<void> {
  const firestore = assertDb();
  const path = `users/${uid}/videoProjects/${videoId}`;
  try {
    await deleteDoc(doc(firestore, 'users', uid, 'videoProjects', videoId));
  } catch (error) {
    handleFirestoreError(error, 'delete', path);
  }
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  const firestore = assertDb();
  try {
    const projectsSnap = await getDocs(
      query(collection(firestore, 'users', uid, 'projects'), where('ownerId', '==', uid)),
    );
    for (const projDoc of projectsSnap.docs) {
      const tasksSnap = await getDocs(
        query(
          collection(firestore, 'users', uid, 'projects', projDoc.id, 'tasks'),
          where('ownerId', '==', uid),
        ),
      );
      for (const taskDoc of tasksSnap.docs) {
        await deleteDoc(taskDoc.ref);
      }
      await deleteDoc(projDoc.ref);
    }

    for (const colName of ['drafts', 'calendar', 'brandVoices', 'videoProjects']) {
      const snap = await getDocs(
        query(collection(firestore, 'users', uid, colName), where('ownerId', '==', uid)),
      );
      for (const itemDoc of snap.docs) {
        await deleteDoc(itemDoc.ref);
      }
    }

    await deleteDoc(doc(firestore, 'users', uid, 'private', 'info')).catch(() => {});
    await deleteDoc(doc(firestore, 'users', uid));

    if (auth?.currentUser && auth.currentUser.uid === uid) {
      await deleteUser(auth.currentUser);
    }
  } catch (error) {
    handleFirestoreError(error, 'delete', `users/${uid}`);
  }
}
