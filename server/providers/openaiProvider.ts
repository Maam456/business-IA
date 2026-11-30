import { getServerConfig } from '../config.ts';

const OPENAI_API_BASE = 'https://api.openai.com/v1';

export class OpenAiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'OpenAiError';
    this.status = status;
    this.code = code;
  }
}

function requireOpenAiKey(): string {
  const { openaiApiKey, hasOpenAiKey } = getServerConfig();
  if (!hasOpenAiKey) {
    throw new OpenAiError(503, 'OPENAI_NOT_CONFIGURED', 'Clé OPENAI_API_KEY absente sur le serveur.');
  }
  return openaiApiKey;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 24000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function openaiStructuredJson<T>(
  systemPrompt: string,
  userPrompt: string,
  jsonSchemaInstruction: string,
): Promise<T> {
  const apiKey = requireOpenAiKey();

  const res = await fetchWithTimeout(`${OPENAI_API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.65,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `${systemPrompt}\n\nTu dois répondre UNIQUEMENT par un objet JSON valide respectant strictement cette structure :\n${jsonSchemaInstruction}`,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    if (res.status === 401) {
      throw new OpenAiError(401, 'OPENAI_AUTH_ERROR', 'Clé OpenAI refusée ou invalide.');
    }
    if (res.status === 429) {
      throw new OpenAiError(429, 'OPENAI_QUOTA_EXCEEDED', 'Quota OpenAI atteint.');
    }
    throw new OpenAiError(res.status, 'OPENAI_REQUEST_FAILED', errBody || 'Erreur OpenAI.');
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content?.trim() || '{}';
  return JSON.parse(content) as T;
}

export async function openaiGenerateTtsAudio(
  text: string,
  voice: 'onyx' | 'nova' | 'alloy' | 'shimmer' = 'onyx',
): Promise<Buffer> {
  const apiKey = requireOpenAiKey();

  const res = await fetchWithTimeout(
    `${OPENAI_API_BASE}/audio/speech`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice,
        input: text.slice(0, 1800),
        response_format: 'mp3',
        speed: 1.02,
      }),
    },
    25000,
  );

  if (!res.ok) {
    throw new OpenAiError(res.status, 'OPENAI_TTS_FAILED', 'Synthèse vocale indisponible.');
  }

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function openaiGenerateSceneVisual(
  prompt: string,
  aspectRatio: '9:16' | '16:9' | '1:1',
): Promise<string> {
  const apiKey = requireOpenAiKey();
  const size =
    aspectRatio === '9:16'
      ? '1024x1792'
      : aspectRatio === '16:9'
      ? '1792x1024'
      : '1024x1024';

  const res = await fetchWithTimeout(
    `${OPENAI_API_BASE}/images/generations`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: `${prompt}. Architectural minimal luxury executive dark obsidian and brushed sapphire lighting, crisp composition, no text, no watermark.`,
        n: 1,
        size,
        quality: 'standard',
        response_format: 'b64_json',
      }),
    },
    45000,
  );

  if (!res.ok) {
    throw new OpenAiError(res.status, 'OPENAI_IMAGE_FAILED', 'Génération visuelle IA indisponible.');
  }

  const data = (await res.json()) as {
    data?: Array<{ b64_json?: string }>;
  };
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) {
    throw new OpenAiError(500, 'OPENAI_IMAGE_EMPTY', 'Aucune image retournée.');
  }
  return `data:image/png;base64,${b64}`;
}

export async function openaiTrySoraVideo(
  prompt: string,
  aspectRatio: '9:16' | '16:9' | '1:1',
  seconds = 8,
): Promise<{ supported: boolean; jobId?: string; status?: string; videoBase64?: string; reason?: string }> {
  const apiKey = requireOpenAiKey();
  const size =
    aspectRatio === '9:16'
      ? '720x1280'
      : aspectRatio === '16:9'
      ? '1280x720'
      : '1024x1024';

  try {
    const res = await fetchWithTimeout(
      `${OPENAI_API_BASE}/videos`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'sora-2',
          prompt,
          seconds: String(seconds <= 4 ? 4 : seconds <= 8 ? 8 : 12),
          size,
        }),
      },
      15000,
    );

    if (!res.ok) {
      return {
        supported: false,
        reason: 'Sora non activé sur cette clé OpenAI — rendu Studio 3D HD + Voix-off activé.',
      };
    }

    const job = (await res.json()) as { id?: string; status?: string };
    return {
      supported: true,
      jobId: job.id,
      status: job.status || 'queued',
    };
  } catch {
    return {
      supported: false,
      reason: 'Fallback automatique vers le moteur Studio 3D HD.',
    };
  }
}
