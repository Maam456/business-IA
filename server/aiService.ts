import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import { getServerConfig } from './config.ts';
import {
  openaiGenerateSceneVisual,
  openaiGenerateTtsAudio,
  openaiStructuredJson,
  openaiTrySoraVideo,
} from './providers/openaiProvider.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export class AiNotConfiguredError extends Error {
  constructor(message = 'Aucune clé IA (GEMINI_API_KEY ou OPENAI_API_KEY) configurée sur le serveur.') {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

function createGeminiClient(): GoogleGenAI | null {
  const { geminiApiKey, hasGeminiKey } = getServerConfig();
  if (!hasGeminiKey) return null;
  return new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeParseAiJson<T>(raw: string, fallback: T): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1)) as T;
    }
    throw new Error('INVALID_AI_JSON');
  }
}

export function normalizeAiTaskPriority(value: unknown): 'haute' | 'moyenne' | 'basse' {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (s.includes('haut') || s === 'high' || s === 'urgent' || s === 'p1') return 'haute';
  if (s.includes('bass') || s === 'low' || s === 'p3') return 'basse';
  return 'moyenne';
}

function normalizeAiTasksList(
  rawTasks: unknown,
): Array<{ title: string; description: string; priority: 'haute' | 'moyenne' | 'basse'; phase: string }> {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 180) : '';
      if (title.length < 2) return null;
      const description = typeof obj.description === 'string' ? obj.description.trim().slice(0, 600) : '';
      const phaseRaw = typeof obj.phase === 'string' ? obj.phase.trim().slice(0, 60) : '';
      return {
        title,
        description,
        priority: normalizeAiTaskPriority(obj.priority),
        phase: phaseRaw || 'Lancement',
      };
    })
    .filter(
      (
        t,
      ): t is { title: string; description: string; priority: 'haute' | 'moyenne' | 'basse'; phase: string } =>
        t !== null,
    );
}

async function runDualAiJson<T>(options: {
  prompt: string;
  geminiSchema: Schema;
  openaiShapeHint: string;
}): Promise<{ provider: 'openai' | 'gemini'; data: T }> {
  const config = getServerConfig();
  if (!config.hasAnyAiKey) {
    throw new AiNotConfiguredError();
  }

  const tryOpenAi = async (): Promise<{ provider: 'openai'; data: T }> => {
    const data = await openaiStructuredJson<T>(
      GUARDRAIL_SYSTEM_PROMPT,
      options.prompt,
      options.openaiShapeHint,
    );
    return { provider: 'openai', data };
  };

  const tryGemini = async (): Promise<{ provider: 'gemini'; data: T }> => {
    const ai = createGeminiClient();
    if (!ai) throw new AiNotConfiguredError();

    const candidates: Array<{ model: string; useLowThinking: boolean; timeoutMs: number }> = [
      { model: GEMINI_MODEL, useLowThinking: true, timeoutMs: 22000 },
      { model: GEMINI_FALLBACK_MODEL, useLowThinking: false, timeoutMs: 25000 },
    ];

    let lastErr: unknown;
    for (const candidate of candidates) {
      try {
        const responsePromise = ai.models.generateContent({
          model: candidate.model,
          contents: options.prompt,
          config: {
            systemInstruction: GUARDRAIL_SYSTEM_PROMPT,
            responseMimeType: 'application/json',
            responseSchema: options.geminiSchema,
            ...(candidate.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), candidate.timeoutMs),
        );

        const response = await Promise.race([responsePromise, timeoutPromise]);
        const raw = (response.text ?? '{}').trim();
        return { provider: 'gemini', data: safeParseAiJson<T>(raw, {} as T) };
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[Gemini ${candidate.model}]`, msg);
        if (/PERMISSION_DENIED|403|API_KEY_INVALID|401/i.test(msg)) {
          throw err;
        }
      }
    }
    throw lastErr;
  };

  // Prefer OpenAI when OPENAI_API_KEY is configured, else Gemini; fail over cleanly if both exist
  if (config.hasOpenAiKey) {
    try {
      return await tryOpenAi();
    } catch (openAiErr) {
      if (config.hasGeminiKey) {
        return await tryGemini();
      }
      throw openAiErr;
    }
  }

  return await tryGemini();
}

const GUARDRAIL_SYSTEM_PROMPT = `Tu es Business IA, un assistant francophone pragmatique et rigoureux dédié à la conception et à l'organisation d'une activité en ligne.
Règles impératives :
- Tu aides à structurer, planifier, rédiger des brouillons, scénariser des vidéos et analyser des données.
- Tu ne promets JAMAIS de revenus garantis, automatiques ou passifs. Rappelle avec sobriété que les résultats dépendent du produit, du marché, des clients et du travail de l'utilisateur.
- Chaque contenu marketing généré est un brouillon à relire et ajuster par l'utilisateur.
- Réponds toujours en français clair, concret et sans jargon marketing creux.`;

export interface BrandVoiceContext {
  voiceName?: string;
  toneSummary?: string;
  audiencePersona?: string;
  preferredTerms?: string;
  forbiddenTerms?: string;
  proofAngles?: string;
  signatureCta?: string;
}

function formatBrandVoiceSection(brandVoice?: BrandVoiceContext): string {
  if (!brandVoice || (!brandVoice.voiceName && !brandVoice.toneSummary && !brandVoice.preferredTerms)) {
    return '';
  }
  return `\nDirectives Voix de Marque à respecter :
- Voix : ${brandVoice.voiceName || 'Standard'} (${brandVoice.toneSummary || 'clair et concret'})
- Persona visé : ${brandVoice.audiencePersona || 'Non précisé'}
- Termes/angles à privilégier : ${brandVoice.preferredTerms || 'Aucun'}
- Termes à éviter absolument : ${brandVoice.forbiddenTerms || 'Promesses irréalistes'}
- Types de preuves : ${brandVoice.proofAngles || 'Exemples terrain'}
- CTA signature souhaité : ${brandVoice.signatureCta || 'Libre'}`;
}

export interface OnboardingInput {
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
  channels: string[];
  shortTermGoal: string;
}

export async function generateBusinessPlanWithAi(input: OnboardingInput) {
  const prompt = `Analyse ce projet d'activité en ligne et produis une feuille de route initiale réaliste :
- Type d'activité : ${input.businessType}
- Public cible : ${input.targetAudience}
- Problème à résoudre : ${input.problemToSolve}
- Canaux souhaités : ${input.channels.join(', ') || 'À définir'}
- Objectif à court terme : ${input.shortTermGoal}

Propose :
1. Un nom de projet concis et professionnel.
2. Une proposition d'offre claire en 2 phrases (sans promesse irréaliste).
3. 3 pistes ou angles d'offre adaptés aux réponses, en expliquant pourquoi chaque piste peut être utile.
4. 6 tâches concrètes et actionnables classées par priorité ('haute', 'moyenne', 'basse') et regroupées en phases (ex: 'Validation', 'Offre', 'Contenu', 'Lancement').`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        projectTitle: { type: Type.STRING },
        offerSummary: { type: Type.STRING },
        ideas: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              positioning: { type: Type.STRING },
              offerSummary: { type: Type.STRING },
              whyUseful: { type: Type.STRING },
            },
            required: ['title', 'positioning', 'offerSummary', 'whyUseful'],
          },
        },
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['haute', 'moyenne', 'basse'] },
              phase: { type: Type.STRING },
            },
            required: ['title', 'description', 'priority', 'phase'],
          },
        },
        disclaimer: { type: Type.STRING },
      },
      required: ['projectTitle', 'offerSummary', 'ideas', 'tasks', 'disclaimer'],
    },
    openaiShapeHint:
      '{ "projectTitle": string, "offerSummary": string, "ideas": [{ "title": string, "positioning": string, "offerSummary": string, "whyUseful": string }], "tasks": [{ "title": string, "description": string, "priority": "haute"|"moyenne"|"basse", "phase": string }], "disclaimer": string }',
  });

  const data = result.data;
  return {
    ...data,
    tasks: normalizeAiTasksList(data.tasks),
  };
}

export interface GenerateTasksInput {
  projectTitle: string;
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
  offerSummary: string;
  shortTermGoal: string;
  existingTasks: Array<{ title: string; status: string; priority: string; phase: string }>;
  focusPrompt?: string;
  count?: number;
}

export async function generateTasksWithAi(input: GenerateTasksInput) {
  const count = Math.min(6, Math.max(2, Math.round(input.count ?? 4)));
  const existingSummary =
    input.existingTasks.length > 0
      ? input.existingTasks
          .slice(0, 12)
          .map((t) => `- [${t.status} · ${t.priority} · ${t.phase}] ${t.title}`)
          .join('\n')
      : 'Aucune tâche enregistrée pour le moment.';

  const focusSection = input.focusPrompt?.trim()
    ? `Demande spécifique de l'utilisateur à découper en tâches actionnables :\n"${input.focusPrompt.trim()}"`
    : `Analyse l'avancement actuel et propose les prochaines actions les plus utiles pour atteindre l'objectif court terme sans dupliquer les tâches existantes.`;

  const prompt = `Propose exactement ${count} tâches concrètes, réalistes et immédiatement actionnables pour faire avancer ce projet :
- Projet : ${input.projectTitle}
- Type d'activité : ${input.businessType}
- Public cible : ${input.targetAudience}
- Problème traité : ${input.problemToSolve}
- Offre actuelle : ${input.offerSummary}
- Objectif à court terme : ${input.shortTermGoal}

Tâches déjà présentes dans l'espace de travail :
${existingSummary}

${focusSection}

Règles :
- Chaque titre doit être clair, actionnable et commencer par un verbe d'action (entre 15 et 120 caractères).
- Chaque description précise le livrable ou critère concret de réussite (1 à 2 phrases).
- Classe chaque tâche avec priority ('haute', 'moyenne', ou 'basse') et phase ('Validation', 'Offre', 'Contenu', 'Lancement', ou 'Suivi').
- Fournis aussi un court résumé ('summary') expliquant la logique d'ensemble et un rappel sobre ('disclaimer').`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['haute', 'moyenne', 'basse'] },
              phase: { type: Type.STRING },
            },
            required: ['title', 'description', 'priority', 'phase'],
          },
        },
        disclaimer: { type: Type.STRING },
      },
      required: ['summary', 'tasks', 'disclaimer'],
    },
    openaiShapeHint:
      '{ "summary": string, "tasks": [{ "title": string, "description": string, "priority": "haute"|"moyenne"|"basse", "phase": string }], "disclaimer": string }',
  });

  const data = result.data;
  return {
    summary: typeof data.summary === 'string' ? data.summary : 'Prochaines étapes proposées pour votre projet.',
    tasks: normalizeAiTasksList(data.tasks),
    disclaimer:
      typeof data.disclaimer === 'string'
        ? data.disclaimer
        : 'Ces suggestions restent modifiables et à adapter à votre rythme de travail.',
  };
}

export interface ContentDraftInput {
  projectTitle: string;
  offerSummary: string;
  targetAudience: string;
  format: string;
  channel: string;
  topic: string;
  tone: string;
  brandVoice?: BrandVoiceContext;
}

export async function generateContentDraftWithAi(input: ContentDraftInput) {
  const prompt = `Rédige un brouillon de contenu à vérifier par l'utilisateur :
- Projet : ${input.projectTitle}
- Offre : ${input.offerSummary}
- Public cible : ${input.targetAudience}
- Format demandé : ${input.format}
- Canal cible : ${input.channel}
- Sujet / Angle : ${input.topic}
- Ton souhaité : ${input.tone}${formatBrandVoiceSection(input.brandVoice)}

Fournis un titre, le texte du brouillon prêt à être relu, un appel à l'action sobre, et une courte explication ('rationale') indiquant pourquoi cette approche peut être utile pour ce public.`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        body: { type: Type.STRING },
        cta: { type: Type.STRING },
        rationale: { type: Type.STRING },
      },
      required: ['title', 'body', 'cta', 'rationale'],
    },
    openaiShapeHint: '{ "title": string, "body": string, "cta": string, "rationale": string }',
  });

  return result.data;
}

export interface AdaptDraftInput {
  title: string;
  body: string;
  cta: string;
  targetChannels: string[];
  targetAudience: string;
  brandVoice?: BrandVoiceContext;
}

export async function adaptDraftWithAi(input: AdaptDraftInput) {
  const prompt = `Adapte ce brouillon existant pour les réseaux demandés (${input.targetChannels.join(', ')}) en respectant les codes et formats propres à chaque plateforme. Public cible : ${input.targetAudience}.${formatBrandVoiceSection(input.brandVoice)}
Titre d'origine : ${input.title}
Contenu d'origine : ${input.body}
CTA d'origine : ${input.cta}

Chaque adaptation reste un brouillon à relire. Explique brièvement pourquoi chaque adaptation est structurée ainsi.`;

  const channelEnum = [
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
  ];

  const config = getServerConfig();
  if (config.hasOpenAiKey) {
    try {
      const wrapped = await openaiStructuredJson<{ items?: unknown[] } | unknown[]>(
        GUARDRAIL_SYSTEM_PROMPT,
        prompt,
        `{ "items": [{ "channel": ${channelEnum.map((c) => `"${c}"`).join('|')}, "title": string, "body": string, "cta": string, "rationale": string }] }`,
      );
      if (Array.isArray(wrapped)) return wrapped;
      if (wrapped && Array.isArray(wrapped.items)) return wrapped.items;
    } catch (err) {
      if (!config.hasGeminiKey) throw err;
    }
  }

  const ai = createGeminiClient();
  if (!ai) throw new AiNotConfiguredError();

  const candidates: Array<{ model: string; useLowThinking: boolean; timeoutMs: number }> = [
    { model: GEMINI_MODEL, useLowThinking: true, timeoutMs: 22000 },
    { model: GEMINI_FALLBACK_MODEL, useLowThinking: false, timeoutMs: 25000 },
  ];

  let lastErr: unknown;
  for (const candidate of candidates) {
    try {
      const responsePromise = ai.models.generateContent({
        model: candidate.model,
        contents: prompt,
        config: {
          systemInstruction: GUARDRAIL_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                channel: { type: Type.STRING, enum: channelEnum },
                title: { type: Type.STRING },
                body: { type: Type.STRING },
                cta: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['channel', 'title', 'body', 'cta', 'rationale'],
            },
          },
          ...(candidate.useLowThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), candidate.timeoutMs),
      );

      const response = await Promise.race([responsePromise, timeoutPromise]);
      return safeParseAiJson<unknown[]>((response.text ?? '[]').trim(), []);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Gemini adapt ${candidate.model}]`, msg);
      if (/PERMISSION_DENIED|403|API_KEY_INVALID|401/i.test(msg)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export interface AnalyzeMetricsInput {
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
}

export async function analyzeMetricsWithAi(input: AnalyzeMetricsInput) {
  const prompt = `Analyse les indicateurs suivants et propose des pistes d'amélioration concrètes (sans jamais garantir de résultat) :
- Projet : ${input.projectTitle}
- Période : ${input.periodLabel}
- Canal : ${input.channelFilter}
- Nature des données : ${input.isDemoData ? 'Jeu de données de démonstration' : 'Données enregistrées'}
- Totaux : ${input.totals.publications} publications, ${input.totals.reach} portée, ${input.totals.clicks} clics, ${input.totals.interactions} interactions
- Détail par canal/date : ${input.seriesSummary}

Produis un résumé factuel, 3 observations lisibles, 4 recommandations concrètes avec leur justification ('whyUseful') et niveau d'effort ('faible', 'moyen', 'eleve'), ainsi qu'un rappel clair que ces pistes sont à tester et ne garantissent pas de résultats.`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        observations: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              action: { type: Type.STRING },
              whyUseful: { type: Type.STRING },
              effort: { type: Type.STRING, enum: ['faible', 'moyen', 'eleve'] },
            },
            required: ['title', 'action', 'whyUseful', 'effort'],
          },
        },
        disclaimer: { type: Type.STRING },
      },
      required: ['summary', 'observations', 'recommendations', 'disclaimer'],
    },
    openaiShapeHint:
      '{ "summary": string, "observations": string[], "recommendations": [{ "title": string, "action": string, "whyUseful": string, "effort": "faible"|"moyen"|"eleve" }], "disclaimer": string }',
  });

  return result.data;
}

export interface VideoStoryboardInput {
  projectTitle: string;
  targetAudience: string;
  topic: string;
  aspectRatio: string;
  targetDurationSec: number;
  tone: string;
  brandVoice?: BrandVoiceContext;
}

export async function generateVideoStoryboardWithAi(input: VideoStoryboardInput) {
  const prompt = `Crée un scénario de vidéo motion-design 3D prête à être rendue directement à l'écran en ${input.targetDurationSec} secondes maximum (format ${input.aspectRatio}).
- Projet : ${input.projectTitle}
- Public cible : ${input.targetAudience}
- Sujet de la vidéo : ${input.topic}
- Ton : ${input.tone}${formatBrandVoiceSection(input.brandVoice)}

Contraintes strictes de lisibilité à l'écran :
- Génère exactement 4 scènes séquentielles dont la somme des 'durationSec' est proche de ${input.targetDurationSec}s (chaque scène entre 3 et 6 secondes).
- Chaque 'headline' doit être très percutant (3 à 7 mots max) pour s'afficher en grand sur la vidéo.
- Chaque 'subtext' doit faire 8 à 16 mots maximum.
- 'keyStat' est un repère court (ex. "01 · Constat", "3 étapes", "15 min/sem") sans inventer de promesse financière.
- 'narration' est la phrase parlée ou sous-titrée correspondante.
- 'visualDirection' décrit la composition visuelle 3D / transition.`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        hook: { type: Type.STRING },
        captionText: { type: Type.STRING },
        ctaText: { type: Type.STRING },
        rationale: { type: Type.STRING },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              subtext: { type: Type.STRING },
              keyStat: { type: Type.STRING },
              narration: { type: Type.STRING },
              visualDirection: { type: Type.STRING },
              durationSec: { type: Type.INTEGER },
            },
            required: ['headline', 'subtext', 'keyStat', 'narration', 'visualDirection', 'durationSec'],
          },
        },
      },
      required: ['title', 'hook', 'captionText', 'ctaText', 'rationale', 'scenes'],
    },
    openaiShapeHint:
      '{ "title": string, "hook": string, "captionText": string, "ctaText": string, "rationale": string, "scenes": [{ "headline": string, "subtext": string, "keyStat": string, "narration": string, "visualDirection": string, "durationSec": number }] }',
  });

  return result.data;
}

export async function generateVideoVoiceoverWithAi(
  narrationText: string,
  voice: 'onyx' | 'nova' | 'alloy' | 'shimmer' = 'onyx',
): Promise<{ audioBuffer: Buffer | null; provider: 'openai' | 'fallback' }> {
  const config = getServerConfig();
  if (!config.hasOpenAiKey) {
    return { audioBuffer: null, provider: 'fallback' };
  }
  const buffer = await openaiGenerateTtsAudio(narrationText, voice);
  return { audioBuffer: buffer, provider: 'openai' };
}

export async function generateVideoBackdropWithAi(
  prompt: string,
  aspectRatio: '9:16' | '16:9' | '1:1',
): Promise<{ imageDataUrl: string | null; provider: 'openai' | 'fallback' }> {
  const config = getServerConfig();
  if (!config.hasOpenAiKey) {
    return { imageDataUrl: null, provider: 'fallback' };
  }
  const imageDataUrl = await openaiGenerateSceneVisual(prompt, aspectRatio);
  return { imageDataUrl, provider: 'openai' };
}

export async function probeSoraVideoWithAi(
  prompt: string,
  aspectRatio: '9:16' | '16:9' | '1:1',
  seconds: number,
) {
  const config = getServerConfig();
  if (!config.hasOpenAiKey) {
    return {
      supported: false,
      reason: 'OPENAI_API_KEY non configurée dans les secrets serveur.',
    };
  }
  return openaiTrySoraVideo(prompt, aspectRatio, seconds);
}

export interface RepurposeInput {
  projectTitle: string;
  targetAudience: string;
  sourceText: string;
  brandVoice?: BrandVoiceContext;
}

export async function repurposeContentWithAi(input: RepurposeInput) {
  const prompt = `Transforme ce contenu source (notes, article, webinaire ou script) en un pack éditorial complet prêt à être relu sur 6 canaux :
- Projet : ${input.projectTitle}
- Public cible : ${input.targetAudience}${formatBrandVoiceSection(input.brandVoice)}

Contenu source :
"""
${input.sourceText}
"""

Produis :
1. Un post LinkedIn structuré.
2. Un thread X (3 à 5 posts courts).
3. Un script de vidéo courte verticale TikTok / Reels / Shorts (hook + script).
4. Un message WhatsApp Business / diffusion directe clair, concis et respectueux (message + CTA).
5. Un numéro synthétique de Newsletter (objet + corps + CTA).
6. Un plan de carrousel Instagram (titre, 5 textes de slides, légende).
7. Une courte justification ('rationale').`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        linkedinPost: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            body: { type: Type.STRING },
            cta: { type: Type.STRING },
          },
          required: ['title', 'body', 'cta'],
        },
        xThread: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            tweets: { type: Type.ARRAY, items: { type: Type.STRING } },
            cta: { type: Type.STRING },
          },
          required: ['title', 'tweets', 'cta'],
        },
        shortVideo: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            hook: { type: Type.STRING },
            script: { type: Type.STRING },
            cta: { type: Type.STRING },
          },
          required: ['title', 'hook', 'script', 'cta'],
        },
        whatsappBroadcast: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            message: { type: Type.STRING },
            cta: { type: Type.STRING },
          },
          required: ['title', 'message', 'cta'],
        },
        newsletterBrief: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            body: { type: Type.STRING },
            cta: { type: Type.STRING },
          },
          required: ['subject', 'body', 'cta'],
        },
        instagramCarousel: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            slides: { type: Type.ARRAY, items: { type: Type.STRING } },
            caption: { type: Type.STRING },
          },
          required: ['title', 'slides', 'caption'],
        },
        rationale: { type: Type.STRING },
      },
      required: [
        'linkedinPost',
        'xThread',
        'shortVideo',
        'whatsappBroadcast',
        'newsletterBrief',
        'instagramCarousel',
        'rationale',
      ],
    },
    openaiShapeHint:
      '{ "linkedinPost": { "title": string, "body": string, "cta": string }, "xThread": { "title": string, "tweets": string[], "cta": string }, "shortVideo": { "title": string, "hook": string, "script": string, "cta": string }, "whatsappBroadcast": { "title": string, "message": string, "cta": string }, "newsletterBrief": { "subject": string, "body": string, "cta": string }, "instagramCarousel": { "title": string, "slides": string[], "caption": string }, "rationale": string }',
  });

  return result.data;
}

export interface HooksAndCarouselInput {
  projectTitle: string;
  targetAudience: string;
  topic: string;
  channel: string;
  brandVoice?: BrandVoiceContext;
}

export async function generateHooksAndCarouselWithAi(input: HooksAndCarouselInput) {
  const prompt = `Génère 8 accroches (hooks) percutantes mais crédibles et un plan complet de carrousel en 6 slides pour le sujet suivant :
- Projet : ${input.projectTitle}
- Public cible : ${input.targetAudience}
- Canal principal : ${input.channel}
- Sujet : ${input.topic}${formatBrandVoiceSection(input.brandVoice)}

Les 8 accroches doivent couvrir ces catégories exactes : 'Curiosité', 'Preuve terrain', 'Contre-intuitif', 'Méthode', 'Histoire'.
Le carrousel doit contenir exactement 6 slides numérotées de 1 à 6 (couverture, constat, 3 étapes/idées, conclusion/CTA).`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        hooks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                enum: ['Curiosité', 'Preuve terrain', 'Contre-intuitif', 'Méthode', 'Histoire'],
              },
              hook: { type: Type.STRING },
              angleNote: { type: Type.STRING },
            },
            required: ['category', 'hook', 'angleNote'],
          },
        },
        carouselTitle: { type: Type.STRING },
        slides: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              slideNumber: { type: Type.INTEGER },
              heading: { type: Type.STRING },
              body: { type: Type.STRING },
              visualCue: { type: Type.STRING },
            },
            required: ['slideNumber', 'heading', 'body', 'visualCue'],
          },
        },
        caption: { type: Type.STRING },
        rationale: { type: Type.STRING },
      },
      required: ['hooks', 'carouselTitle', 'slides', 'caption', 'rationale'],
    },
    openaiShapeHint:
      '{ "hooks": [{ "category": "Curiosité"|"Preuve terrain"|"Contre-intuitif"|"Méthode"|"Histoire", "hook": string, "angleNote": string }], "carouselTitle": string, "slides": [{ "slideNumber": number, "heading": string, "body": string, "visualCue": string }], "caption": string, "rationale": string }',
  });

  return result.data;
}

export interface BrandVoiceAnalysisInput {
  projectTitle: string;
  targetAudience: string;
  sampleText: string;
}

export async function analyzeBrandVoiceWithAi(input: BrandVoiceAnalysisInput) {
  const prompt = `Analyse cet extrait d'écriture ou de positionnement et formalise un profil réutilisable « Voix de Marque » :
- Projet : ${input.projectTitle}
- Public cible : ${input.targetAudience}
- Texte exemple / notes :
"""
${input.sampleText}
"""

Extrais un nom de voix, le résumé du ton, le persona précis, une liste concise (séparée par virgules) de termes/formulations à privilégier, une liste de termes à bannir, les types de preuves adaptés et un appel à l'action signature sobre.`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        voiceName: { type: Type.STRING },
        toneSummary: { type: Type.STRING },
        audiencePersona: { type: Type.STRING },
        preferredTerms: { type: Type.STRING },
        forbiddenTerms: { type: Type.STRING },
        proofAngles: { type: Type.STRING },
        signatureCta: { type: Type.STRING },
      },
      required: [
        'voiceName',
        'toneSummary',
        'audiencePersona',
        'preferredTerms',
        'forbiddenTerms',
        'proofAngles',
        'signatureCta',
      ],
    },
    openaiShapeHint:
      '{ "voiceName": string, "toneSummary": string, "audiencePersona": string, "preferredTerms": string, "forbiddenTerms": string, "proofAngles": string, "signatureCta": string }',
  });

  return result.data;
}

export interface OfferArchitectInput {
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
  offerSummary: string;
}

export async function generateOfferArchitectWithAi(input: OfferArchitectInput) {
  const prompt = `Conçois une architecture d'offre en 3 paliers réalistes et le texte de page de présentation associé :
- Type d'activité : ${input.businessType}
- Public cible : ${input.targetAudience}
- Problème traité : ${input.problemToSolve}
- Offre actuelle envisagée : ${input.offerSummary}

Produis :
1. 3 paliers progressifs (ex. Découverte / Diagnostic, Offre Cœur, Accompagnement continu) avec livrables concrets et format (sans inventer de promesse financière garantie).
2. 4 objections fréquentes de clients et des réponses honnêtes, posées.
3. Un bloc Hero pour page de présentation (titre, sous-titre, 3 bénéfices concrets, CTA sobre).
4. Un rappel de transparence ('disclaimer').`;

  const result = await runDualAiJson<Record<string, unknown>>({
    prompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        tiers: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              tierName: { type: Type.STRING },
              targetSegment: { type: Type.STRING },
              suggestedFormat: { type: Type.STRING },
              deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
              timeline: { type: Type.STRING },
              valueNote: { type: Type.STRING },
            },
            required: ['tierName', 'targetSegment', 'suggestedFormat', 'deliverables', 'timeline', 'valueNote'],
          },
        },
        objections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              objection: { type: Type.STRING },
              response: { type: Type.STRING },
            },
            required: ['objection', 'response'],
          },
        },
        landingCopy: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            subheadline: { type: Type.STRING },
            benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
            cta: { type: Type.STRING },
          },
          required: ['headline', 'subheadline', 'benefits', 'cta'],
        },
        disclaimer: { type: Type.STRING },
      },
      required: ['tiers', 'objections', 'landingCopy', 'disclaimer'],
    },
    openaiShapeHint:
      '{ "tiers": [{ "tierName": string, "targetSegment": string, "suggestedFormat": string, "deliverables": string[], "timeline": string, "valueNote": string }], "objections": [{ "objection": string, "response": string }], "landingCopy": { "headline": string, "subheadline": string, "benefits": string[], "cta": string }, "disclaimer": string }',
  });

  return result.data;
}
