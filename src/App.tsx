import {
  BarChart3,
  CalendarDays,
  Compass,
  FileEdit,
  Film,
  Home,
  LayoutDashboard,
  LogIn,
  Menu,
  Search,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { CommandPalette } from './components/CommandPalette';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Workspace3DBackground } from './components/Workspace3DBackground';
import {
  deleteServerWorkspaceItem,
  fetchAiStatus,
  fetchServerWorkspace,
  fetchSocialIntegrations,
  onAiLiveDetected,
  resetServerWorkspace,
  syncServerWorkspace,
  upsertServerWorkspaceItem,
} from './lib/aiClient';
import {
  DEMO_BRAND_VOICES,
  DEMO_CALENDAR,
  DEMO_DRAFTS,
  DEMO_PROJECTS,
  DEMO_TASKS,
  DEMO_VIDEO_STORYBOARDS,
} from './lib/demoData';
import { auth, googleProvider, isFirebaseConfigured } from './lib/firebase';
import {
  addProjectTask,
  addProjectTasksBatch,
  createCalendarEntry,
  createDraft,
  createProjectWithTasks,
  deleteProjectTask,
  deleteUserAccountData,
  ensureUserProfile,
  makeSafeId,
  markDraftStatus,
  removeCalendarEntry,
  removeDraft,
  removeVideoStoryboard,
  saveBrandVoice,
  saveVideoStoryboard,
  subscribeBrandVoices,
  subscribeCalendar,
  subscribeDrafts,
  subscribeProjects,
  subscribeProjectTasks,
  subscribeVideoStoryboards,
  updateActiveProjectId,
  updateCalendarEntryStatus,
  updateDraftContent,
  updateTaskStatus,
  updateUserPreferences,
} from './lib/firestoreStore';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CalendarPage } from './pages/CalendarPage';
import { HomePage } from './pages/HomePage';
import { OnboardingPage } from './pages/OnboardingPage';
import { SettingsPage } from './pages/SettingsPage';
import { SocialPage } from './pages/SocialPage';
import { StudioPage } from './pages/StudioPage';
import { WorkspacePage } from './pages/WorkspacePage';
import type {
  AiStatusResponse,
  AppPage,
  BrandVoiceProfile,
  BusinessProject,
  CalendarEntry,
  CalendarStatus,
  ContentChannel,
  ContentDraft,
  RoadmapTask,
  SocialChannel,
  SocialIntegrationStatus,
  StudioTab,
  TaskPriority,
  TaskStatus,
  TonePreference,
  VideoStoryboard,
} from './types';

const PAGE_LABELS: Record<AppPage, string> = {
  home: 'Accueil',
  onboarding: 'Créer mon business',
  workspace: 'Mon espace',
  studio: 'Studio IA & Vidéo',
  calendar: 'Calendrier',
  social: 'Réseaux sociaux',
  analytics: 'Analyses',
  settings: 'Profil et paramètres',
};

const NAV_ITEMS: Array<{ id: AppPage; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'workspace', label: 'Mon espace', Icon: LayoutDashboard },
  { id: 'onboarding', label: 'Créer mon business', Icon: Compass },
  { id: 'studio', label: 'Studio IA & Vidéo', Icon: FileEdit },
  { id: 'calendar', label: 'Calendrier', Icon: CalendarDays },
  { id: 'social', label: 'Réseaux sociaux', Icon: Share2 },
  { id: 'analytics', label: 'Analyses', Icon: BarChart3 },
  { id: 'settings', label: 'Profil et paramètres', Icon: Settings },
];

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [studioTab, setStudioTab] = useState<StudioTab>('writer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Server status
  const [aiStatus, setAiStatus] = useState<AiStatusResponse>({
    configured: true,
    mode: 'live',
    model: 'gemini-4-hydrogen',
  });
  const [aiStatusChecked, setAiStatusChecked] = useState(false);
  const aiConfigured = aiStatus.configured;
  const [integrations, setIntegrations] = useState<SocialIntegrationStatus[]>([]);

  // Auth & Profile state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('Espace Local (Persistant)');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [defaultTone, setDefaultTone] = useState<TonePreference>('professionnel');
  const [activeProjectId, setActiveProjectId] = useState<string>(DEMO_PROJECTS[0].id);

  // Persistent Server-Backed Demo/Guest workspace data
  const [demoProjects, setDemoProjects] = useState<BusinessProject[]>(DEMO_PROJECTS);
  const [demoTasks, setDemoTasks] = useState<RoadmapTask[]>(DEMO_TASKS);
  const [demoDrafts, setDemoDrafts] = useState<ContentDraft[]>(DEMO_DRAFTS);
  const [demoCalendar, setDemoCalendar] = useState<CalendarEntry[]>(DEMO_CALENDAR);
  const [demoBrandVoices, setDemoBrandVoices] = useState<BrandVoiceProfile[]>(DEMO_BRAND_VOICES);
  const [demoVideos, setDemoVideos] = useState<VideoStoryboard[]>(DEMO_VIDEO_STORYBOARDS);

  // Cloud Firestore workspace data
  const [cloudProjects, setCloudProjects] = useState<BusinessProject[]>([]);
  const [cloudTasks, setCloudTasks] = useState<RoadmapTask[]>([]);
  const [cloudDrafts, setCloudDrafts] = useState<ContentDraft[]>([]);
  const [cloudCalendar, setCloudCalendar] = useState<CalendarEntry[]>([]);
  const [cloudBrandVoices, setCloudBrandVoices] = useState<BrandVoiceProfile[]>([]);
  const [cloudVideos, setCloudVideos] = useState<VideoStoryboard[]>([]);

  const isAuthenticated = Boolean(authUser);
  const isDemoMode = !isAuthenticated;

  useEffect(() => {
    void fetchAiStatus().then((status) => {
      setAiStatus(status);
      setAiStatusChecked(true);
    });
    const unsubLive = onAiLiveDetected((patch) => {
      setAiStatus((prev) => ({ ...prev, ...patch }));
      setAiStatusChecked(true);
    });
    void fetchSocialIntegrations().then(setIntegrations);

    // Hydrate server-side persistent workspace if saved previously, else seed with starter workspace
    void fetchServerWorkspace().then((snap) => {
      if (!snap) return;
      if (snap.projects.length > 0) {
        setDemoProjects(snap.projects);
        setDemoTasks(snap.tasks);
        setDemoDrafts(snap.drafts);
        setDemoCalendar(snap.calendar);
        setDemoBrandVoices(snap.brandVoices);
        setDemoVideos(snap.videos);
        setActiveProjectId(snap.projects[0].id);
      } else {
        void syncServerWorkspace({
          projects: DEMO_PROJECTS,
          tasks: DEMO_TASKS,
          drafts: DEMO_DRAFTS,
          calendar: DEMO_CALENDAR,
          brandVoices: DEMO_BRAND_VOICES,
          videos: DEMO_VIDEO_STORYBOARDS,
        });
      }
    });
    return () => {
      unsubLive();
    };
  }, []);

  // Global Cmd/Ctrl + K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auth listener
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(user);
          setDisplayName(profile.displayName);
          setReducedMotion(profile.reducedMotion);
          setDefaultTone(profile.defaultTone);
          if (profile.activeProjectId) {
            setActiveProjectId(profile.activeProjectId);
          }
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setDisplayName('Espace Local (Persistant)');
        setActiveProjectId((prev) => prev || DEMO_PROJECTS[0].id);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Firestore subscriptions when signed in
  useEffect(() => {
    if (!authUser) {
      setCloudProjects([]);
      setCloudDrafts([]);
      setCloudCalendar([]);
      setCloudBrandVoices([]);
      setCloudVideos([]);
      return;
    }
    const uid = authUser.uid;
    const unsubProj = subscribeProjects(uid, (projs) => {
      setCloudProjects(projs);
      if (projs.length > 0) {
        setActiveProjectId((prev) =>
          projs.some((p) => p.id === prev) ? prev : projs[0].id,
        );
      }
    });
    const unsubDrafts = subscribeDrafts(uid, setCloudDrafts);
    const unsubCal = subscribeCalendar(uid, setCloudCalendar);
    const unsubVoices = subscribeBrandVoices(uid, setCloudBrandVoices);
    const unsubVideos = subscribeVideoStoryboards(uid, setCloudVideos);
    return () => {
      unsubProj();
      unsubDrafts();
      unsubCal();
      unsubVoices();
      unsubVideos();
    };
  }, [authUser]);

  const resolvedCloudProjectId = useMemo(() => {
    if (!authUser || cloudProjects.length === 0) return '';
    return cloudProjects.find((p) => p.id === activeProjectId)?.id ?? cloudProjects[0].id;
  }, [authUser, cloudProjects, activeProjectId]);

  useEffect(() => {
    if (!authUser || !resolvedCloudProjectId || resolvedCloudProjectId.startsWith('demo_')) {
      setCloudTasks([]);
      return;
    }
    const unsubTasks = subscribeProjectTasks(authUser.uid, resolvedCloudProjectId, setCloudTasks);
    return () => unsubTasks();
  }, [authUser, resolvedCloudProjectId]);

  const projects = isAuthenticated ? cloudProjects : demoProjects;
  const tasks = isAuthenticated ? cloudTasks : demoTasks;
  const drafts = isAuthenticated ? cloudDrafts : demoDrafts;
  const calendar = isAuthenticated ? cloudCalendar : demoCalendar;
  const brandVoices = isAuthenticated ? cloudBrandVoices : demoBrandVoices;
  const savedVideos = isAuthenticated ? cloudVideos : demoVideos;

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  }, [projects, activeProjectId]);

  const navigate = useCallback(
    (page: AppPage, nextStudioTab?: StudioTab) => {
      if (nextStudioTab) {
        setStudioTab(nextStudioTab);
      }
      setCurrentPage(page);
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    },
    [reducedMotion],
  );

  const handleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Connexion annulée ou impossible.',
      );
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  // Unified CRUD handlers (Firestore when authenticated, server JSON persistence when Demo/Local)
  const handleSaveProject = async (
    projectInput: Omit<BusinessProject, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>,
    tasksInput: Array<{ title: string; description: string; priority: TaskPriority; phase: string }>,
  ) => {
    if (authUser) {
      const newId = await createProjectWithTasks(authUser.uid, projectInput, tasksInput);
      setActiveProjectId(newId);
    } else {
      const newId = makeSafeId('demo_proj');
      const createdProj: BusinessProject = {
        ...projectInput,
        id: newId,
        ownerId: 'demo',
        status: 'active',
      };
      const createdTasks: RoadmapTask[] = tasksInput.map((t, i) => ({
        id: makeSafeId(`demo_task_${i}`),
        ownerId: 'demo',
        projectId: newId,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: 'todo',
        phase: t.phase,
        orderIndex: i,
      }));
      setDemoProjects((prev) => [createdProj, ...prev]);
      setDemoTasks((prev) => [...createdTasks, ...prev]);
      setActiveProjectId(newId);
      void upsertServerWorkspaceItem('projects', createdProj);
      createdTasks.forEach((tk) => void upsertServerWorkspaceItem('tasks', tk));
    }
    navigate('workspace');
  };

  const handleSelectProject = useCallback(
    async (projectId: string) => {
      setActiveProjectId(projectId);
      if (authUser) {
        await updateActiveProjectId(authUser.uid, projectId);
      }
    },
    [authUser],
  );

  const handleUpdateTaskStatus = async (taskId: string, status: TaskStatus) => {
    if (authUser && activeProject) {
      await updateTaskStatus(authUser.uid, activeProject.id, taskId, status);
    } else {
      let updatedTask: RoadmapTask | undefined;
      setDemoTasks((prev) =>
        prev.map((t) => {
          if (t.id === taskId) {
            updatedTask = { ...t, status };
            return updatedTask;
          }
          return t;
        }),
      );
      if (updatedTask) void upsertServerWorkspaceItem('tasks', updatedTask);
    }
  };

  const handleAddTask = async (task: {
    title: string;
    description: string;
    priority: TaskPriority;
    phase: string;
  }) => {
    const targetProjectId = activeProject?.id || projects[0]?.id;
    if (!targetProjectId) {
      throw new Error("Créez d'abord un projet avant d'ajouter une tâche.");
    }
    if (authUser) {
      await addProjectTask(authUser.uid, targetProjectId, {
        ...task,
        orderIndex: tasks.length,
      });
    } else {
      const created: RoadmapTask = {
        id: makeSafeId('demo_task'),
        ownerId: 'demo',
        projectId: targetProjectId,
        ...task,
        status: 'todo',
        orderIndex: demoTasks.length,
      };
      setDemoTasks((prev) => [...prev, created]);
      void upsertServerWorkspaceItem('tasks', created);
    }
  };

  const handleAddTasksBatch = async (
    tasksInput: Array<{
      title: string;
      description: string;
      priority: TaskPriority;
      phase: string;
    }>,
  ) => {
    if (tasksInput.length === 0) return;
    const targetProjectId = activeProject?.id || projects[0]?.id;
    if (!targetProjectId) {
      throw new Error("Créez d'abord un projet avant d'ajouter des tâches.");
    }
    if (authUser) {
      await addProjectTasksBatch(authUser.uid, targetProjectId, tasksInput, tasks.length);
    } else {
      const startIdx = demoTasks.length;
      const createdList: RoadmapTask[] = tasksInput.map((t, idx) => ({
        id: makeSafeId(`demo_task_${idx}`),
        ownerId: 'demo',
        projectId: targetProjectId,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: 'todo',
        phase: t.phase,
        orderIndex: startIdx + idx,
      }));
      setDemoTasks((prev) => [...prev, ...createdList]);
      createdList.forEach((tk) => void upsertServerWorkspaceItem('tasks', tk));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (authUser && activeProject) {
      await deleteProjectTask(authUser.uid, activeProject.id, taskId);
    } else {
      setDemoTasks((prev) => prev.filter((t) => t.id !== taskId));
      void deleteServerWorkspaceItem('tasks', taskId);
    }
  };

  const handleCreateDraft = async (
    draftInput: Omit<ContentDraft, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (authUser) {
      const targetProj = activeProject?.id || projects[0]?.id;
      if (!targetProj) return;
      await createDraft(authUser.uid, { ...draftInput, projectId: targetProj });
    } else {
      const created: ContentDraft = {
        ...draftInput,
        id: makeSafeId('demo_draft'),
        ownerId: 'demo',
      };
      setDemoDrafts((prev) => [created, ...prev]);
      void upsertServerWorkspaceItem('drafts', created);
    }
  };

  const handleQuickCaptureDraft = async (title: string) => {
    await handleCreateDraft({
      projectId: activeProject?.id || 'demo_proj_atelier',
      title,
      format: 'post',
      channel: 'linkedin',
      body: `Idée notée depuis Mon espace :\n\n${title}\n\nÀ développer avec un exemple concret avant planification.`,
      cta: 'Quelle est votre expérience sur ce point ?',
      rationale: 'Capture rapide enregistrée pour transformation ultérieure dans le Studio.',
      isAiGenerated: false,
      status: 'draft',
    });
  };

  const handleUpdateDraft = async (
    draftId: string,
    patch: { title: string; channel: ContentChannel; body: string; cta: string },
  ) => {
    if (authUser) {
      await updateDraftContent(authUser.uid, draftId, patch);
    } else {
      let updated: ContentDraft | undefined;
      setDemoDrafts((prev) =>
        prev.map((d) => {
          if (d.id === draftId) {
            updated = { ...d, ...patch };
            return updated;
          }
          return d;
        }),
      );
      if (updated) void upsertServerWorkspaceItem('drafts', updated);
    }
  };

  const handleToggleDraftReviewed = async (draftId: string, status: 'draft' | 'reviewed') => {
    if (authUser) {
      await markDraftStatus(authUser.uid, draftId, status);
    } else {
      let updated: ContentDraft | undefined;
      setDemoDrafts((prev) =>
        prev.map((d) => {
          if (d.id === draftId) {
            updated = { ...d, status };
            return updated;
          }
          return d;
        }),
      );
      if (updated) void upsertServerWorkspaceItem('drafts', updated);
    }
  };

  const handleDeleteDraft = async (draftId: string) => {
    if (authUser) {
      await removeDraft(authUser.uid, draftId);
    } else {
      setDemoDrafts((prev) => prev.filter((d) => d.id !== draftId));
      void deleteServerWorkspaceItem('drafts', draftId);
    }
  };

  const handleScheduleDraft = async (draft: ContentDraft) => {
    const channel: SocialChannel =
      draft.channel === 'general' ? 'linkedin' : (draft.channel as SocialChannel);
    const today = new Date();
    today.setDate(today.getDate() + 2);
    const scheduledDate = today.toISOString().slice(0, 10);
    await handleCreateCalendarEntry({
      projectId: activeProject?.id || draft.projectId,
      draftId: draft.id,
      title: draft.title,
      channel,
      scheduledDate,
      scheduledTime: '09:30',
      notes: draft.cta ? `CTA : ${draft.cta}` : '',
      status: 'brouillon',
      isDemoChannel: !integrations.find((i) => i.id === channel)?.configured,
    });
  };

  const handleSaveBrandVoice = async (
    voiceInput: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    if (authUser) {
      const targetProj = activeProject?.id || projects[0]?.id || voiceInput.projectId;
      await saveBrandVoice(authUser.uid, { ...voiceInput, projectId: targetProj }, existingId);
    } else if (existingId) {
      let updated: BrandVoiceProfile | undefined;
      setDemoBrandVoices((prev) =>
        prev.map((v) => {
          if (v.id === existingId) {
            updated = { ...v, ...voiceInput };
            return updated;
          }
          return v;
        }),
      );
      if (updated) void upsertServerWorkspaceItem('brandVoices', updated);
    } else {
      const created: BrandVoiceProfile = {
        ...voiceInput,
        id: makeSafeId('demo_voice'),
        ownerId: 'demo',
      };
      setDemoBrandVoices((prev) => [created, ...prev]);
      void upsertServerWorkspaceItem('brandVoices', created);
    }
  };

  const handleSaveVideoStoryboard = async (
    videoInput: Omit<VideoStoryboard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (authUser) {
      const targetProj = activeProject?.id || projects[0]?.id || videoInput.projectId;
      await saveVideoStoryboard(authUser.uid, { ...videoInput, projectId: targetProj });
    } else {
      const created: VideoStoryboard = {
        ...videoInput,
        id: makeSafeId('demo_vid'),
        ownerId: 'demo',
      };
      setDemoVideos((prev) => [created, ...prev]);
      void upsertServerWorkspaceItem('videos', created);
    }
  };

  const handleDeleteVideoStoryboard = async (videoId: string) => {
    if (authUser) {
      await removeVideoStoryboard(authUser.uid, videoId);
    } else {
      setDemoVideos((prev) => prev.filter((v) => v.id !== videoId));
      void deleteServerWorkspaceItem('videos', videoId);
    }
  };

  const handleScheduleVideo = async (video: VideoStoryboard) => {
    const channel: SocialChannel =
      video.aspectRatio === '16:9' ? 'youtube' : video.aspectRatio === '9:16' ? 'tiktok' : 'linkedin';
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 3);
    await handleCreateCalendarEntry({
      projectId: activeProject?.id || video.projectId,
      draftId: '',
      title: `Vidéo : ${video.title}`,
      channel,
      scheduledDate: nextDate.toISOString().slice(0, 10),
      scheduledTime: '17:30',
      notes: `Format ${video.aspectRatio} · Exporter la vidéo HD & la miniature depuis le Studio Vidéo.`,
      status: 'brouillon',
      isDemoChannel: !integrations.find((i) => i.id === channel)?.configured,
    });
  };

  const handleCreateCalendarEntry = async (
    entryInput: Omit<CalendarEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (authUser) {
      const targetProj = activeProject?.id || projects[0]?.id;
      if (!targetProj) return;
      await createCalendarEntry(authUser.uid, { ...entryInput, projectId: targetProj });
    } else {
      const created: CalendarEntry = {
        ...entryInput,
        id: makeSafeId('demo_cal'),
        ownerId: 'demo',
      };
      setDemoCalendar((prev) => [...prev, created]);
      void upsertServerWorkspaceItem('calendar', created);
    }
  };

  const handleUpdateCalendarStatus = async (entryId: string, status: CalendarStatus) => {
    if (authUser) {
      await updateCalendarEntryStatus(authUser.uid, entryId, status);
    } else {
      let updated: CalendarEntry | undefined;
      setDemoCalendar((prev) =>
        prev.map((c) => {
          if (c.id === entryId) {
            updated = { ...c, status };
            return updated;
          }
          return c;
        }),
      );
      if (updated) void upsertServerWorkspaceItem('calendar', updated);
    }
  };

  const handleDeleteCalendarEntry = async (entryId: string) => {
    if (authUser) {
      await removeCalendarEntry(authUser.uid, entryId);
    } else {
      setDemoCalendar((prev) => prev.filter((c) => c.id !== entryId));
      void deleteServerWorkspaceItem('calendar', entryId);
    }
  };

  const handleCreateTaskFromAnalytics = async (
    title: string,
    description: string,
    priority: TaskPriority,
  ) => {
    await handleAddTask({
      title,
      description,
      priority,
      phase: 'Suivi',
    });
  };

  const handleCreateDraftFromAnalytics = async (title: string, body: string) => {
    await handleCreateDraft({
      projectId: activeProject?.id || 'demo_proj_atelier',
      title: `[Action Analyses] ${title}`,
      format: 'post',
      channel: 'linkedin',
      body: `${body}\n\n(Brouillon initié depuis les pistes de la page Analyses — à personnaliser avec vos exemples.)`,
      cta: 'Partagez votre retour en commentaire.',
      rationale: 'Créé en boucle fermée suite à l’analyse des indicateurs.',
      isAiGenerated: true,
      status: 'draft',
    });
  };

  const handleToggleDemoConnection = (id: SocialChannel) => {
    setIntegrations((prev) =>
      prev.map((p) => (p.id === id ? { ...p, demoConnected: !p.demoConnected } : p)),
    );
  };

  const handleSavePreferences = async (prefs: {
    displayName: string;
    reducedMotion: boolean;
    defaultTone: TonePreference;
  }) => {
    setDisplayName(prefs.displayName);
    setReducedMotion(prefs.reducedMotion);
    setDefaultTone(prefs.defaultTone);
    if (authUser) {
      await updateUserPreferences(authUser.uid, prefs);
    }
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isDemoMode ? 'server-workspace' : 'firebase',
      profile: { displayName, reducedMotion, defaultTone },
      projects,
      tasks,
      drafts,
      calendar,
      brandVoices,
      videoStoryboards: savedVideos,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `business-ia-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (authUser) {
      await deleteUserAccountData(authUser.uid);
      navigate('home');
    } else {
      await resetServerWorkspace();
      await syncServerWorkspace({
        projects: DEMO_PROJECTS,
        tasks: DEMO_TASKS,
        drafts: DEMO_DRAFTS,
        calendar: DEMO_CALENDAR,
        brandVoices: DEMO_BRAND_VOICES,
        videos: DEMO_VIDEO_STORYBOARDS,
      });
      setDemoProjects(DEMO_PROJECTS);
      setDemoTasks(DEMO_TASKS);
      setDemoDrafts(DEMO_DRAFTS);
      setDemoCalendar(DEMO_CALENDAR);
      setDemoBrandVoices(DEMO_BRAND_VOICES);
      setDemoVideos(DEMO_VIDEO_STORYBOARDS);
      setActiveProjectId(DEMO_PROJECTS[0].id);
    }
  };

  const providerSummaryLabel = !aiStatusChecked
    ? 'Moteur IA · Vérification...'
    : aiStatus.providers?.openai
    ? 'Moteur IA · OpenAI + Gemini'
    : aiStatus.configured
    ? 'Moteur IA · Gemini actif'
    : 'Mode démonstration';

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050811] text-slate-200">
        <div className="text-sm font-medium">Chargement de votre espace Business IA...</div>
      </div>
    );
  }

  if (currentPage === 'home') {
    return (
      <>
        <HomePage
          onNavigate={navigate}
          reducedMotion={reducedMotion}
          isAuthenticated={isAuthenticated}
        />
        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          onNavigate={navigate}
          projects={projects}
          activeProjectId={activeProject?.id ?? ''}
          onSelectProject={(id) => void handleSelectProject(id)}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#050811] text-slate-100 lg:flex">
      <Workspace3DBackground reducedMotion={reducedMotion} />

      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden w-64 shrink-0 flex-col justify-between border-r border-slate-800/80 bg-[#070B16] text-slate-200 lg:flex">
        <div>
          <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="font-display text-lg font-bold tracking-tight text-white"
            >
              Business IA
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Recherche rapide (Ctrl+K)"
              className="rounded-lg border border-slate-800 bg-[#0B1120] px-2 py-1 font-mono-tabular text-[10px] text-slate-400 hover:border-slate-600 hover:text-white"
            >
              Ctrl K
            </button>
          </div>

          <nav aria-label="Menu de l'espace" className="space-y-1 p-3">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-[#111A2E] hover:text-white"
            >
              <Home className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>Accueil</span>
            </button>
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = currentPage === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#2563EB]/20 text-sky-300'
                      : 'text-slate-300 hover:bg-[#111A2E] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-sky-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}

            {/* Direct Shortcut to 3D Video Studio */}
            <button
              type="button"
              onClick={() => navigate('studio', 'video')}
              className={`mt-2 flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                currentPage === 'studio' && studioTab === 'video'
                  ? 'border-amber-400/50 bg-amber-500/10 text-amber-300'
                  : 'border-slate-800 bg-[#0B1120] text-slate-200 hover:border-sky-500/40 hover:text-white'
              }`}
            >
              <Film className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Studio Vidéo 3D</span>
            </button>
          </nav>
        </div>

        <div className="border-t border-slate-800/80 p-4 space-y-2.5 text-xs">
          <div>
            <div className="font-semibold text-white truncate">{displayName}</div>
            <div className="mt-0.5 text-slate-400">
              {isAuthenticated ? 'Espace Firestore connecté' : 'Sauvegarde serveur locale'}
            </div>
            <div className="mt-0.5 text-[11px] text-sky-400">{providerSummaryLabel}</div>
          </div>
          {!isAuthenticated && isFirebaseConfigured && (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Connexion Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-[#070B16]/90 backdrop-blur px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Ouvrir le menu"
              className="rounded-lg border border-slate-700 p-2 text-slate-200 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate('home')}
                className="font-display font-bold text-white lg:hidden whitespace-nowrap"
              >
                Business IA
              </button>
              <span className="text-slate-600 lg:hidden" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-slate-200">
                {PAGE_LABELS[currentPage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-400 hover:text-white"
            >
              <Search className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span className="hidden sm:inline">Recherche rapide</span>
              <span className="hidden md:inline font-mono-tabular text-[11px] text-slate-400">
                Ctrl+K
              </span>
            </button>
            <PWAInstallButton variant="header" />
            {isDemoMode && isFirebaseConfigured && (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Connexion Google
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-800 bg-[#070B16] p-3 text-slate-200 lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => navigate('home')}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#111A2E]"
              >
                <Home className="h-3.5 w-3.5" />
                Accueil
              </button>
              {NAV_ITEMS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    currentPage === id
                      ? 'bg-[#2563EB]/20 text-sky-300'
                      : 'text-slate-300 hover:bg-[#111A2E]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigate('studio', 'video')}
                className="col-span-2 flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs font-semibold text-amber-300"
              >
                <Film className="h-3.5 w-3.5" />
                Studio Vidéo 3D Direct
              </button>
            </nav>
          </div>
        )}

        {/* Optional Auth status banner */}
        {authError && (
          <div className="mx-4 mt-4 rounded-lg border border-red-800/60 bg-red-950/60 px-4 py-2.5 text-xs text-red-200 sm:mx-6">
            {authError}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {currentPage === 'onboarding' && (
            <OnboardingPage
              aiConfigured={aiConfigured}
              onSaveProject={handleSaveProject}
              onSaveOfferCopyDraft={handleCreateDraft}
              onCancel={() => navigate('workspace')}
            />
          )}

          {currentPage === 'workspace' && (
            <WorkspacePage
              isDemoMode={isDemoMode}
              aiConfigured={aiConfigured}
              projects={projects}
              activeProject={activeProject}
              tasks={tasks}
              drafts={drafts}
              calendar={calendar}
              brandVoices={brandVoices}
              onSelectProject={(id) => void handleSelectProject(id)}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onAddTask={handleAddTask}
              onAddTasksBatch={handleAddTasksBatch}
              onDeleteTask={handleDeleteTask}
              onQuickCaptureDraft={handleQuickCaptureDraft}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'studio' && (
            <StudioPage
              aiConfigured={aiConfigured}
              activeProject={activeProject}
              drafts={drafts}
              brandVoices={brandVoices}
              savedVideos={savedVideos}
              defaultTone={defaultTone}
              activeTab={studioTab}
              onTabChange={setStudioTab}
              onCreateDraft={handleCreateDraft}
              onUpdateDraft={handleUpdateDraft}
              onToggleReviewed={handleToggleDraftReviewed}
              onDeleteDraft={handleDeleteDraft}
              onScheduleDraft={handleScheduleDraft}
              onSaveBrandVoice={handleSaveBrandVoice}
              onSaveVideoStoryboard={handleSaveVideoStoryboard}
              onDeleteVideoStoryboard={handleDeleteVideoStoryboard}
              onScheduleVideo={handleScheduleVideo}
            />
          )}

          {currentPage === 'calendar' && (
            <CalendarPage
              activeProject={activeProject}
              entries={calendar}
              integrations={integrations}
              onCreateEntry={handleCreateCalendarEntry}
              onUpdateStatus={handleUpdateCalendarStatus}
              onDeleteEntry={handleDeleteCalendarEntry}
            />
          )}

          {currentPage === 'social' && (
            <SocialPage
              integrations={integrations}
              onToggleDemoConnection={handleToggleDemoConnection}
            />
          )}

          {currentPage === 'analytics' && (
            <AnalyticsPage
              aiConfigured={aiConfigured}
              projects={projects}
              integrations={integrations}
              onCreateTaskFromAnalytics={handleCreateTaskFromAnalytics}
              onCreateDraftFromAnalytics={handleCreateDraftFromAnalytics}
            />
          )}

          {currentPage === 'settings' && (
            <SettingsPage
              isAuthenticated={isAuthenticated}
              userEmail={authUser?.email ?? null}
              displayName={displayName}
              reducedMotion={reducedMotion}
              defaultTone={defaultTone}
              firebaseAvailable={isFirebaseConfigured}
              integrations={integrations}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSavePreferences={handleSavePreferences}
              onToggleDemoConnection={handleToggleDemoConnection}
              onExportData={handleExportData}
              onDeleteAccount={handleDeleteAccount}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigate}
        projects={projects}
        activeProjectId={activeProject?.id ?? ''}
        onSelectProject={(id) => void handleSelectProject(id)}
      />
      <OfflineIndicator />
    </div>
  );
}
