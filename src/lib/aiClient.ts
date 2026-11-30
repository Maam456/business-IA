import type {
  AiAdaptedDraft,
  AiAnalysisResult,
  AiGeneratedContent,
  AiGeneratedRoadmap,
  AiGeneratedTasksResult,
  AiHooksAndCarouselResult,
  AiOfferArchitectResult,
  AiRepurposePack,
  AiStatusResponse,
  BrandVoiceProfile,
  ContentChannel,
  DraftFormat,
  ServerWorkspaceSnapshot,
  SocialChannel,
  SocialIntegrationStatus,
  TaskPriority,
  TonePreference,
  VideoAspectRatio,
  VideoStoryboard,
} from '../types';
import {
  adaptDemoDraft,
  analyzeDemoMetrics,
  generateDemoDraft,
  generateDemoHooksAndCarousel,
  generateDemoOfferArchitect,
  generateDemoRepurposePack,
  generateDemoRoadmap,
  generateDemoTasksSuggestion,
  generateDemoVideoStoryboard,
} from './demoData';

export function normalizeTaskPriority(value: unknown): TaskPriority {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (s.includes('haut') || s === 'high' || s === 'urgent' || s === 'p1') return 'haute';
  if (s.includes('bass') || s === 'low' || s === 'p3') return 'basse';
  return 'moyenne';
}

function normalizeTasksArray(
  raw: unknown,
): Array<{ title: string; description: string; priority: TaskPriority; phase: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 180) : '';
      if (title.length < 2) return null;
      return {
        title,
        description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 600) : '',
        priority: normalizeTaskPriority(obj.priority),
        phase: (typeof obj.phase === 'string' ? obj.phase.trim().slice(0, 60) : '') || 'Lancement',
      };
    })
    .filter(
      (t): t is { title: string; description: string; priority: TaskPriority; phase: string } =>
        t !== null,
    );
}

type AiLiveListener = (status: Partial<AiStatusResponse>) => void;
const liveListeners = new Set<AiLiveListener>();

export function onAiLiveDetected(listener: AiLiveListener): () => void {
  liveListeners.add(listener);
  return () => {
    liveListeners.delete(listener);
  };
}

function notifyAiLive(provider?: 'openai' | 'gemini') {
  liveListeners.forEach((cb) =>
    cb({
      configured: true,
      mode: 'live',
      ...(provider ? { activeProvider: provider } : {}),
    }),
  );
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 60000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const fallback: AiStatusResponse = {
    configured: false,
    mode: 'demo',
    model: 'gemini-4-hydrogen',
    activeProvider: 'demo',
    providers: { gemini: false, openai: false },
    videoCapabilities: { motion3D: true, ttsAudio: false, aiBackdrop: false, soraProbe: false },
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchJsonWithTimeout('/api/ai/status', {}, 8000);
      if (res.ok) {
        return (await res.json()) as AiStatusResponse;
      }
    } catch {
      // Retry once after brief delay on cold start
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  return fallback;
}

export async function fetchSocialIntegrations(): Promise<SocialIntegrationStatus[]> {
  try {
    const res = await fetchJsonWithTimeout('/api/integrations/status', {}, 6000);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      platforms: Array<Omit<SocialIntegrationStatus, 'demoConnected'>>;
    };
    return (json.platforms || []).map((p) => ({
      ...p,
      demoConnected: false,
    }));
  } catch {
    return [];
  }
}

// Persistent Server Workspace Helpers (keeps guest/demo edits across refreshes)
export async function fetchServerWorkspace(): Promise<ServerWorkspaceSnapshot | null> {
  try {
    const res = await fetchJsonWithTimeout('/api/workspace/bootstrap', {}, 6000);
    if (!res.ok) return null;
    return (await res.json()) as ServerWorkspaceSnapshot;
  } catch {
    return null;
  }
}

export async function syncServerWorkspace(
  payload: Partial<ServerWorkspaceSnapshot>,
): Promise<ServerWorkspaceSnapshot | null> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/workspace/sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      8000,
    );
    if (!res.ok) return null;
    return (await res.json()) as ServerWorkspaceSnapshot;
  } catch {
    return null;
  }
}

export async function upsertServerWorkspaceItem(
  collection: 'projects' | 'tasks' | 'drafts' | 'calendar' | 'brandVoices' | 'videos',
  item: unknown,
): Promise<void> {
  try {
    await fetchJsonWithTimeout(
      `/api/workspace/item/${collection}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      },
      6000,
    );
  } catch {
    // Graceful no-op when offline
  }
}

export async function deleteServerWorkspaceItem(
  collection: 'projects' | 'tasks' | 'drafts' | 'calendar' | 'brandVoices' | 'videos',
  id: string,
): Promise<void> {
  try {
    await fetchJsonWithTimeout(
      `/api/workspace/item/${collection}/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      6000,
    );
  } catch {
    // Graceful no-op when offline
  }
}

export async function resetServerWorkspace(): Promise<void> {
  try {
    await fetchJsonWithTimeout('/api/workspace/reset', { method: 'POST' }, 6000);
  } catch {
    // Graceful no-op
  }
}

export async function requestRoadmapPlan(
  input: {
    businessType: string;
    targetAudience: string;
    problemToSolve: string;
    channels: string[];
    shortTermGoal: string;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; fallbackReason?: string; data: AiGeneratedRoadmap }> {
  try {
    const res = await fetchJsonWithTimeout('/api/ai/roadmap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = (await res.json().catch(() => null)) as {
      error?: string;
      message?: string;
      data?: AiGeneratedRoadmap;
    } | null;

    if (!res.ok || !json?.data) {
      const demo = generateDemoRoadmap(input);
      const isMissingKey = res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED';
      const fallbackReason = isMissingKey
        ? 'Mode démonstration (aucune clé IA configurée sur le serveur).'
        : json?.message ||
          "L'assistant IA distant a mis trop de temps ou est temporairement indisponible — feuille de route préparée en secours local.";
      return {
        isDemo: true,
        fallbackReason,
        data: isMissingKey
          ? demo
          : {
              ...demo,
              disclaimer: `${fallbackReason} Ces propositions restent modifiables librement et ne garantissent aucun revenu.`,
            },
      };
    }

    notifyAiLive();
    const normalizedTasks = normalizeTasksArray(json.data.tasks);
    return {
      isDemo: false,
      data: {
        ...json.data,
        tasks: normalizedTasks.length > 0 ? normalizedTasks : generateDemoRoadmap(input).tasks,
      },
    };
  } catch {
    const demo = generateDemoRoadmap(input);
    const fallbackReason =
      'Délai réseau dépassé — feuille de route assemblée instantanément en secours local (vous pouvez réessayer).';
    return {
      isDemo: true,
      fallbackReason,
      data: {
        ...demo,
        disclaimer: `${fallbackReason} Ces propositions restent modifiables et ne garantissent aucun revenu.`,
      },
    };
  }
}

export async function requestAiTasks(
  input: {
    projectTitle: string;
    businessType: string;
    targetAudience: string;
    problemToSolve: string;
    offerSummary: string;
    shortTermGoal: string;
    existingTasks: Array<{ title: string; status: string; priority: string; phase: string }>;
    focusPrompt?: string;
    count?: number;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; fallbackReason?: string; data: AiGeneratedTasksResult }> {
  try {
    const res = await fetchJsonWithTimeout('/api/ai/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = (await res.json().catch(() => null)) as {
      error?: string;
      message?: string;
      data?: AiGeneratedTasksResult;
    } | null;

    const normalizedTasks = normalizeTasksArray(json?.data?.tasks);
    if (!res.ok || !json?.data || normalizedTasks.length === 0) {
      const demo = generateDemoTasksSuggestion(input);
      const isMissingKey = res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED';
      return {
        isDemo: true,
        fallbackReason: isMissingKey
          ? 'Mode démonstration (aucune clé IA configurée sur le serveur).'
          : json?.message ||
            "L'assistant IA distant a mis trop de temps ou est indisponible — tâches préparées localement.",
        data: demo,
      };
    }

    notifyAiLive();
    return {
      isDemo: false,
      data: {
        summary: json.data.summary || 'Nouvelles tâches recommandées pour votre projet.',
        tasks: normalizedTasks,
        disclaimer:
          json.data.disclaimer ||
          'Ces propositions restent modifiables et à adapter à votre contexte.',
      },
    };
  } catch {
    return {
      isDemo: true,
      fallbackReason:
        'Délai réseau dépassé — suggestions de tâches assemblées instantanément en secours local.',
      data: generateDemoTasksSuggestion(input),
    };
  }
}

export async function requestContentDraft(
  input: {
    projectTitle: string;
    offerSummary: string;
    targetAudience: string;
    format: DraftFormat;
    channel: ContentChannel;
    topic: string;
    tone: TonePreference;
    brandVoice?: BrandVoiceProfile | null;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; data: AiGeneratedContent }> {
  const res = await fetchJsonWithTimeout('/api/ai/content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: AiGeneratedContent;
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return {
        isDemo: true,
        data: generateDemoDraft({
          format: input.format,
          channel: input.channel,
          topic: input.topic,
        }),
      };
    }
    throw new Error(json?.message || 'Erreur lors de la rédaction du brouillon.');
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestAdaptDraft(
  input: {
    title: string;
    body: string;
    cta: string;
    targetChannels: SocialChannel[];
    targetAudience: string;
    brandVoice?: BrandVoiceProfile | null;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; data: AiAdaptedDraft[] }> {
  const res = await fetchJsonWithTimeout('/api/ai/adapt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: AiAdaptedDraft[];
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return {
        isDemo: true,
        data: adaptDemoDraft({
          title: input.title,
          body: input.body,
          cta: input.cta,
          targetChannels: input.targetChannels,
        }),
      };
    }
    throw new Error(json?.message || "Erreur lors de l'adaptation aux canaux.");
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestMetricsAnalysis(
  input: {
    periodLabel: string;
    channelFilter: string;
    projectTitle: string;
    isDemoData: boolean;
    totals: {
      publications: number;
      reach: number;
      clicks: number;
      interactions: number;
    };
    seriesSummary: string;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; data: AiAnalysisResult }> {
  const res = await fetchJsonWithTimeout('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: AiAnalysisResult;
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return { isDemo: true, data: analyzeDemoMetrics(input.totals) };
    }
    throw new Error(json?.message || "Erreur lors de l'analyse des indicateurs.");
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestVideoStoryboard(
  input: {
    projectTitle: string;
    targetAudience: string;
    topic: string;
    aspectRatio: VideoAspectRatio;
    targetDurationSec: number;
    tone: TonePreference;
    brandVoice?: BrandVoiceProfile | null;
  },
  _aiConfigured?: boolean,
): Promise<{
  isDemo: boolean;
  fallbackReason?: string;
  data: Omit<VideoStoryboard, 'id' | 'ownerId' | 'projectId' | 'stylePreset'>;
}> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/ai/video-storyboard',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
      58000,
    );
    const json = (await res.json().catch(() => null)) as {
      error?: string;
      message?: string;
      data?: Omit<VideoStoryboard, 'id' | 'ownerId' | 'projectId' | 'stylePreset'>;
    } | null;
    if (!res.ok || !json?.data?.scenes?.length) {
      return {
        isDemo: true,
        fallbackReason:
          json?.message || "L'API IA distante a répondu lentement — moteur local 3D activé.",
        data: generateDemoVideoStoryboard(input),
      };
    }
    notifyAiLive();
    return {
      isDemo: false,
      data: {
        ...json.data,
        aspectRatio: input.aspectRatio,
        brandLabel: input.projectTitle.split('—')[0].trim().slice(0, 40) || 'Business IA',
      },
    };
  } catch {
    return {
      isDemo: true,
      fallbackReason: 'Délai réseau dépassé — scénario assemblé instantanément en local.',
      data: generateDemoVideoStoryboard(input),
    };
  }
}

export async function requestVideoVoiceover(
  text: string,
  voice: 'onyx' | 'nova' | 'alloy' | 'shimmer' = 'onyx',
): Promise<{ mode: 'live' | 'fallback'; audioBase64: string | null }> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/ai/video-voiceover',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice }),
      },
      20000,
    );
    if (!res.ok) return { mode: 'fallback', audioBase64: null };
    return (await res.json()) as { mode: 'live' | 'fallback'; audioBase64: string | null };
  } catch {
    return { mode: 'fallback', audioBase64: null };
  }
}

export async function requestVideoVisual(
  prompt: string,
  aspectRatio: VideoAspectRatio,
): Promise<{ mode: 'live' | 'fallback'; imageDataUrl: string | null }> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/ai/video-visuals',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio }),
      },
      25000,
    );
    if (!res.ok) return { mode: 'fallback', imageDataUrl: null };
    return (await res.json()) as { mode: 'live' | 'fallback'; imageDataUrl: string | null };
  } catch {
    return { mode: 'fallback', imageDataUrl: null };
  }
}

export async function requestSoraProbe(
  prompt: string,
  aspectRatio: VideoAspectRatio,
  seconds: number,
): Promise<{ supported: boolean; jobId?: string; status?: string; videoUrl?: string; reason?: string }> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/ai/sora-video',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio, seconds }),
      },
      15000,
    );
    if (!res.ok) {
      return { supported: false, reason: 'Service vidéo Sora indisponible sur ce compte.' };
    }
    return await res.json();
  } catch {
    return { supported: false, reason: 'Délai réseau dépassé pour la vérification Sora.' };
  }
}

export async function requestRepurposePack(
  input: {
    projectTitle: string;
    targetAudience: string;
    sourceText: string;
    brandVoice?: BrandVoiceProfile | null;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; data: AiRepurposePack }> {
  const res = await fetchJsonWithTimeout('/api/ai/repurpose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: AiRepurposePack;
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return { isDemo: true, data: generateDemoRepurposePack({ sourceText: input.sourceText }) };
    }
    throw new Error(json?.message || 'Erreur lors du recyclage multi-formats.');
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestHooksAndCarousel(
  input: {
    projectTitle: string;
    targetAudience: string;
    topic: string;
    channel: string;
    brandVoice?: BrandVoiceProfile | null;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; data: AiHooksAndCarouselResult }> {
  const res = await fetchJsonWithTimeout('/api/ai/hooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: AiHooksAndCarouselResult;
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return { isDemo: true, data: generateDemoHooksAndCarousel({ topic: input.topic }) };
    }
    throw new Error(json?.message || 'Erreur lors de la génération des accroches.');
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestBrandVoiceAnalysis(
  input: {
    projectTitle: string;
    targetAudience: string;
    sampleText: string;
  },
  _aiConfigured?: boolean,
): Promise<{
  isDemo: boolean;
  data: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>;
}> {
  const res = await fetchJsonWithTimeout('/api/ai/brand-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
    data?: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>;
  } | null;
  if (!res.ok || !json?.data) {
    if (res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED') {
      return {
        isDemo: true,
        data: {
          voiceName: 'Voix Structurée (Démo)',
          toneSummary: 'Direct, pédagogique et ancré dans des exemples concrets sans jargon.',
          audiencePersona: input.targetAudience || 'Créateurs et indépendants B2B',
          preferredTerms: 'étape concrète, test terrain, clarté, livrable',
          forbiddenTerms: 'revenu garanti, sans effort, miracle',
          proofAngles: 'Cas pratiques, retours clients, démonstrations courtes',
          signatureCta: 'Dites-moi quel point vous souhaitez tester en premier.',
        },
      };
    }
    throw new Error(json?.message || "Erreur lors de l'analyse de la voix de marque.");
  }
  notifyAiLive();
  return { isDemo: false, data: json.data };
}

export async function requestOfferArchitect(
  input: {
    businessType: string;
    targetAudience: string;
    problemToSolve: string;
    offerSummary: string;
  },
  _aiConfigured?: boolean,
): Promise<{ isDemo: boolean; fallbackReason?: string; data: AiOfferArchitectResult }> {
  try {
    const res = await fetchJsonWithTimeout('/api/ai/offer-architect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = (await res.json().catch(() => null)) as {
      error?: string;
      message?: string;
      data?: AiOfferArchitectResult;
    } | null;
    if (!res.ok || !json?.data) {
      const demo = generateDemoOfferArchitect(input);
      const isMissingKey = res.status === 503 || json?.error === 'AI_API_KEY_NOT_CONFIGURED';
      return {
        isDemo: true,
        fallbackReason: isMissingKey
          ? 'Mode démonstration (aucune clé IA serveur configurée).'
          : json?.message || "L'assistant IA distant est momentanément lent — offre structurée localement.",
        data: demo,
      };
    }
    notifyAiLive();
    return { isDemo: false, data: json.data };
  } catch {
    return {
      isDemo: true,
      fallbackReason: 'Délai réseau dépassé — architecture assemblée localement.',
      data: generateDemoOfferArchitect(input),
    };
  }
}
