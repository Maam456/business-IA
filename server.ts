import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AiNotConfiguredError,
  adaptDraftWithAi,
  analyzeBrandVoiceWithAi,
  analyzeMetricsWithAi,
  generateBusinessPlanWithAi,
  generateContentDraftWithAi,
  generateHooksAndCarouselWithAi,
  generateOfferArchitectWithAi,
  generateTasksWithAi,
  generateVideoBackdropWithAi,
  generateVideoStoryboardWithAi,
  generateVideoVoiceoverWithAi,
  probeSoraVideoWithAi,
  repurposeContentWithAi,
  type BrandVoiceContext,
} from './server/aiService.ts';
import { getServerConfig } from './server/config.ts';
import { OpenAiError } from './server/providers/openaiProvider.ts';
import { getSocialIntegrationsStatus } from './server/socialService.ts';
import {
  deleteWorkspaceItem,
  getWorkspaceSnapshot,
  resetWorkspaceStore,
  seedOrReplaceWorkspace,
  upsertWorkspaceItem,
  type StoredWorkspaceState,
} from './server/workspaceStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_COLLECTIONS = new Set<keyof Omit<StoredWorkspaceState, 'updatedAt'>>([
  'projects',
  'tasks',
  'drafts',
  'calendar',
  'brandVoices',
  'videos',
]);

// Lightweight sliding-window rate limiter for AI endpoints
const aiRateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitAi(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'local';
  const now = Date.now();
  const bucket = aiRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    aiRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (bucket.count >= 45) {
    res.status(429).json({
      error: 'RATE_LIMITED',
      message: 'Trop de requêtes IA en moins d’une minute. Patientez quelques secondes.',
    });
    return;
  }
  bucket.count += 1;
  next();
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function sanitizeChannels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set([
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
  return value
    .filter((item): item is string => typeof item === 'string' && allowed.has(item))
    .slice(0, 12);
}

function sanitizeBrandVoice(raw: unknown): BrandVoiceContext | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  return {
    voiceName: sanitizeText(obj.voiceName, 80),
    toneSummary: sanitizeText(obj.toneSummary, 240),
    audiencePersona: sanitizeText(obj.audiencePersona, 240),
    preferredTerms: sanitizeText(obj.preferredTerms, 300),
    forbiddenTerms: sanitizeText(obj.forbiddenTerms, 300),
    proofAngles: sanitizeText(obj.proofAngles, 300),
    signatureCta: sanitizeText(obj.signatureCta, 180),
  };
}

function extractErrorDetails(err: unknown): { status: number; code: string; message: string } {
  if (err instanceof AiNotConfiguredError) {
    return {
      status: 503,
      code: 'AI_API_KEY_NOT_CONFIGURED',
      message: "Aucune clé GEMINI_API_KEY ou OPENAI_API_KEY n'est configurée sur le serveur.",
    };
  }
  if (err instanceof OpenAiError) {
    console.error('[Business IA · OpenAI Error]', err.status, err.code, err.message);
    return {
      status: err.status,
      code: err.code,
      message: err.message,
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  console.error('[Business IA · AI Error]', msg);
  if (/PERMISSION_DENIED|403|API_KEY_INVALID|401/i.test(msg)) {
    return {
      status: 403,
      code: 'AI_AUTH_ERROR',
      message: "La clé API IA côté serveur est invalide ou refusée. Vérifiez Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      code: 'AI_QUOTA_EXCEEDED',
      message: "Quota de l'API IA temporairement atteint. Réessayez dans quelques instants.",
    };
  }
  if (/TIMEOUT/i.test(msg)) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      message: "Le fournisseur IA a mis trop de temps à répondre. Basculez ou réessayez.",
    };
  }
  return {
    status: 500,
    code: 'AI_GENERATION_FAILED',
    message: "Le service d'assistance IA n'a pas pu répondre pour le moment.",
  };
}

async function startServer() {
  const app = express();
  const config = getServerConfig();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const current = getServerConfig();
    res.json({
      status: 'ok',
      service: 'business-ia',
      provider: current.activeAiProvider,
      persistence: 'workspace-json-and-firestore',
    });
  });

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const current = getServerConfig();
    res.json({
      configured: current.hasAnyAiKey,
      mode: current.hasAnyAiKey ? 'live' : 'demo',
      model: current.activeAiProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-4-hydrogen',
      activeProvider: current.activeAiProvider,
      providers: {
        gemini: current.hasGeminiKey,
        openai: current.hasOpenAiKey,
      },
      videoCapabilities: {
        motion3D: true,
        ttsAudio: current.hasOpenAiKey,
        aiBackdrop: current.hasOpenAiKey,
        soraProbe: current.hasOpenAiKey,
      },
    });
  });

  app.get('/api/integrations/status', (_req: Request, res: Response) => {
    res.json({
      platforms: getSocialIntegrationsStatus(),
    });
  });

  // Server-side persistent workspace endpoints (replaces fragile ephemeral-only demo memory)
  app.get('/api/workspace/bootstrap', (_req: Request, res: Response) => {
    res.json(getWorkspaceSnapshot());
  });

  app.post('/api/workspace/sync', (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const snapshot = seedOrReplaceWorkspace(body as Partial<StoredWorkspaceState>);
    res.json(snapshot);
  });

  app.post('/api/workspace/item/:collection', (req: Request, res: Response) => {
    const collection = req.params.collection as keyof Omit<StoredWorkspaceState, 'updatedAt'>;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      res.status(400).json({ error: 'INVALID_COLLECTION' });
      return;
    }
    const item = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!item || typeof item.id !== 'string' || !item.id.trim()) {
      res.status(400).json({ error: 'INVALID_ITEM' });
      return;
    }
    const updated = upsertWorkspaceItem(collection, item);
    res.json({ ok: true, updatedAt: updated.updatedAt });
  });

  app.delete('/api/workspace/item/:collection/:id', (req: Request, res: Response) => {
    const collection = req.params.collection as keyof Omit<StoredWorkspaceState, 'updatedAt'>;
    const id = sanitizeText(req.params.id, 120);
    if (!ALLOWED_COLLECTIONS.has(collection) || !id) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    const updated = deleteWorkspaceItem(collection, id);
    res.json({ ok: true, updatedAt: updated.updatedAt });
  });

  app.post('/api/workspace/reset', (_req: Request, res: Response) => {
    const cleared = resetWorkspaceStore();
    res.json(cleared);
  });

  // AI Endpoints (protected by rateLimitAi + server-side secrets)
  app.post('/api/ai/roadmap', rateLimitAi, async (req: Request, res: Response) => {
    const businessType = sanitizeText(req.body?.businessType, 120);
    const targetAudience = sanitizeText(req.body?.targetAudience, 240);
    const problemToSolve = sanitizeText(req.body?.problemToSolve, 500);
    const shortTermGoal = sanitizeText(req.body?.shortTermGoal, 300);
    const channels = sanitizeChannels(req.body?.channels);

    if (!businessType || !targetAudience || !problemToSolve || !shortTermGoal) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Veuillez renseigner les étapes obligatoires du questionnaire avant de générer votre plan.',
      });
      return;
    }

    try {
      const plan = await generateBusinessPlanWithAi({
        businessType,
        targetAudience,
        problemToSolve,
        channels,
        shortTermGoal,
      });
      res.json({ mode: 'live', data: plan });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/tasks', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Mon projet Business IA';
    const businessType = sanitizeText(req.body?.businessType, 120) || 'Activité en ligne';
    const targetAudience = sanitizeText(req.body?.targetAudience, 240) || 'Clients potentiels';
    const problemToSolve = sanitizeText(req.body?.problemToSolve, 500) || 'Clarifier et structurer l’offre';
    const offerSummary = sanitizeText(req.body?.offerSummary, 500) || 'Offre en cours de lancement';
    const shortTermGoal = sanitizeText(req.body?.shortTermGoal, 300) || 'Obtenir les premiers retours clients';
    const focusPrompt = sanitizeText(req.body?.focusPrompt, 400);
    const count = Math.min(6, Math.max(2, Math.round(Number(req.body?.count) || 4)));

    const rawExisting = Array.isArray(req.body?.existingTasks) ? req.body.existingTasks : [];
    const existingTasks = rawExisting
      .slice(0, 15)
      .filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item: Record<string, unknown>) => ({
        title: sanitizeText(item.title, 180),
        status: sanitizeText(item.status, 24) || 'todo',
        priority: sanitizeText(item.priority, 24) || 'moyenne',
        phase: sanitizeText(item.phase, 60) || 'Lancement',
      }))
      .filter((t: { title: string }) => t.title.length >= 2);

    try {
      const result = await generateTasksWithAi({
        projectTitle,
        businessType,
        targetAudience,
        problemToSolve,
        offerSummary,
        shortTermGoal,
        existingTasks,
        focusPrompt: focusPrompt || undefined,
        count,
      });
      res.json({ mode: 'live', data: result });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/content', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120);
    const offerSummary = sanitizeText(req.body?.offerSummary, 500);
    const targetAudience = sanitizeText(req.body?.targetAudience, 240);
    const format = sanitizeText(req.body?.format, 40) || 'post';
    const channel = sanitizeText(req.body?.channel, 40) || 'linkedin';
    const topic = sanitizeText(req.body?.topic, 400);
    const tone = sanitizeText(req.body?.tone, 40) || 'professionnel';
    const brandVoice = sanitizeBrandVoice(req.body?.brandVoice);

    if (!topic) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Indiquez un sujet ou une intention pour générer votre brouillon.',
      });
      return;
    }

    try {
      const draft = await generateContentDraftWithAi({
        projectTitle: projectTitle || 'Mon projet en ligne',
        offerSummary: offerSummary || 'Offre en cours de structuration',
        targetAudience: targetAudience || 'Clients potentiels ciblés',
        format,
        channel,
        topic,
        tone,
        brandVoice,
      });
      res.json({ mode: 'live', data: draft });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/adapt', rateLimitAi, async (req: Request, res: Response) => {
    const title = sanitizeText(req.body?.title, 160);
    const body = sanitizeText(req.body?.body, 4000);
    const cta = sanitizeText(req.body?.cta, 200);
    const targetAudience = sanitizeText(req.body?.targetAudience, 240);
    const targetChannels = sanitizeChannels(req.body?.targetChannels).filter((c) =>
      [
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
      ].includes(c),
    );
    const brandVoice = sanitizeBrandVoice(req.body?.brandVoice);

    if (!body || targetChannels.length === 0) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Fournissez un brouillon et sélectionnez au moins un canal cible.',
      });
      return;
    }

    try {
      const adaptations = await adaptDraftWithAi({
        title: title || 'Brouillon sans titre',
        body,
        cta,
        targetChannels,
        targetAudience: targetAudience || 'Audience générale du projet',
        brandVoice,
      });
      res.json({ mode: 'live', data: adaptations });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/analyze', rateLimitAi, async (req: Request, res: Response) => {
    const periodLabel = sanitizeText(req.body?.periodLabel, 60) || '30 derniers jours';
    const channelFilter = sanitizeText(req.body?.channelFilter, 60) || 'Tous les canaux';
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Projet actif';
    const isDemoData = Boolean(req.body?.isDemoData);
    const totals = {
      publications: Number(req.body?.totals?.publications) || 0,
      reach: Number(req.body?.totals?.reach) || 0,
      clicks: Number(req.body?.totals?.clicks) || 0,
      interactions: Number(req.body?.totals?.interactions) || 0,
    };
    const seriesSummary = sanitizeText(req.body?.seriesSummary, 1500) || 'Aucune série détaillée fournie.';

    try {
      const analysis = await analyzeMetricsWithAi({
        periodLabel,
        channelFilter,
        projectTitle,
        isDemoData,
        totals,
        seriesSummary,
      });
      res.json({ mode: 'live', data: analysis });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/video-storyboard', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Mon projet Business IA';
    const targetAudience = sanitizeText(req.body?.targetAudience, 240) || 'Clients potentiels';
    const topic = sanitizeText(req.body?.topic, 400);
    const aspectRatio = ['16:9', '9:16', '1:1'].includes(req.body?.aspectRatio)
      ? String(req.body.aspectRatio)
      : '9:16';
    const rawDuration = Number(req.body?.targetDurationSec) || 16;
    const targetDurationSec = Math.min(30, Math.max(10, Math.round(rawDuration)));
    const tone = sanitizeText(req.body?.tone, 40) || 'direct';
    const brandVoice = sanitizeBrandVoice(req.body?.brandVoice);

    if (!topic) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Décrivez le sujet de votre vidéo avant de générer le scénario.',
      });
      return;
    }

    try {
      const storyboard = await generateVideoStoryboardWithAi({
        projectTitle,
        targetAudience,
        topic,
        aspectRatio,
        targetDurationSec,
        tone,
        brandVoice,
      });
      res.json({ mode: 'live', data: storyboard });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/video-voiceover', rateLimitAi, async (req: Request, res: Response) => {
    const text = sanitizeText(req.body?.text, 1800);
    const voice = ['onyx', 'nova', 'alloy', 'shimmer'].includes(req.body?.voice)
      ? (req.body.voice as 'onyx' | 'nova' | 'alloy' | 'shimmer')
      : 'onyx';

    if (!text) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Texte de narration requis.' });
      return;
    }

    try {
      const result = await generateVideoVoiceoverWithAi(text, voice);
      if (!result.audioBuffer) {
        res.json({ mode: 'fallback', audioBase64: null });
        return;
      }
      res.json({
        mode: 'live',
        mimeType: 'audio/mpeg',
        audioBase64: result.audioBuffer.toString('base64'),
      });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/video-visuals', rateLimitAi, async (req: Request, res: Response) => {
    const prompt = sanitizeText(req.body?.prompt, 500);
    const aspectRatio = ['16:9', '9:16', '1:1'].includes(req.body?.aspectRatio)
      ? (req.body.aspectRatio as '16:9' | '9:16' | '1:1')
      : '9:16';

    if (!prompt) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Description visuelle requise.' });
      return;
    }

    try {
      const result = await generateVideoBackdropWithAi(prompt, aspectRatio);
      res.json({
        mode: result.provider === 'openai' ? 'live' : 'fallback',
        imageDataUrl: result.imageDataUrl,
      });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/sora-video', rateLimitAi, async (req: Request, res: Response) => {
    const prompt = sanitizeText(req.body?.prompt, 600);
    const aspectRatio = ['16:9', '9:16', '1:1'].includes(req.body?.aspectRatio)
      ? (req.body.aspectRatio as '16:9' | '9:16' | '1:1')
      : '9:16';
    const seconds = Number(req.body?.seconds) || 8;

    if (!prompt) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Prompt vidéo requis.' });
      return;
    }

    const result = await probeSoraVideoWithAi(prompt, aspectRatio, seconds);
    res.json(result);
  });

  app.post('/api/ai/repurpose', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Mon projet';
    const targetAudience = sanitizeText(req.body?.targetAudience, 240) || 'Public cible';
    const sourceText = sanitizeText(req.body?.sourceText, 6000);
    const brandVoice = sanitizeBrandVoice(req.body?.brandVoice);

    if (!sourceText || sourceText.length < 20) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Collez au moins quelques phrases (notes, article ou script) à recycler.',
      });
      return;
    }

    try {
      const pack = await repurposeContentWithAi({
        projectTitle,
        targetAudience,
        sourceText,
        brandVoice,
      });
      res.json({ mode: 'live', data: pack });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/hooks', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Mon projet';
    const targetAudience = sanitizeText(req.body?.targetAudience, 240) || 'Public cible';
    const topic = sanitizeText(req.body?.topic, 400);
    const channel = sanitizeText(req.body?.channel, 40) || 'linkedin';
    const brandVoice = sanitizeBrandVoice(req.body?.brandVoice);

    if (!topic) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Précisez un thème pour générer des accroches et un carrousel.',
      });
      return;
    }

    try {
      const result = await generateHooksAndCarouselWithAi({
        projectTitle,
        targetAudience,
        topic,
        channel,
        brandVoice,
      });
      res.json({ mode: 'live', data: result });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/brand-voice', rateLimitAi, async (req: Request, res: Response) => {
    const projectTitle = sanitizeText(req.body?.projectTitle, 120) || 'Mon projet';
    const targetAudience = sanitizeText(req.body?.targetAudience, 240) || 'Public cible';
    const sampleText = sanitizeText(req.body?.sampleText, 4000);

    if (!sampleText || sampleText.length < 20) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Fournissez un extrait de texte ou une description de votre style (minimum 20 caractères).',
      });
      return;
    }

    try {
      const voice = await analyzeBrandVoiceWithAi({
        projectTitle,
        targetAudience,
        sampleText,
      });
      res.json({ mode: 'live', data: voice });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  app.post('/api/ai/offer-architect', rateLimitAi, async (req: Request, res: Response) => {
    const businessType = sanitizeText(req.body?.businessType, 120);
    const targetAudience = sanitizeText(req.body?.targetAudience, 240);
    const problemToSolve = sanitizeText(req.body?.problemToSolve, 500);
    const offerSummary = sanitizeText(req.body?.offerSummary, 500);

    if (!businessType || !targetAudience || !problemToSolve) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Complétez le type d’activité, le public cible et le problème traité.',
      });
      return;
    }

    try {
      const offer = await generateOfferArchitectWithAi({
        businessType,
        targetAudience,
        problemToSolve,
        offerSummary: offerSummary || 'Offre en cours de structuration',
      });
      res.json({ mode: 'live', data: offer });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.code, message: details.message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Business IA server listening on http://0.0.0.0:${config.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Business IA server:', err);
  process.exit(1);
});
