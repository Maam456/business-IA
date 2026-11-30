export interface ServerConfig {
  port: number;
  geminiApiKey: string;
  hasGeminiKey: boolean;
  openaiApiKey: string;
  hasOpenAiKey: boolean;
  hasAnyAiKey: boolean;
  activeAiProvider: 'openai' | 'gemini' | 'demo';
  appUrl: string;
  socialCredentials: {
    linkedin: boolean;
    instagram: boolean;
    tiktok: boolean;
    whatsapp: boolean;
    facebook: boolean;
    youtube: boolean;
    x: boolean;
    threads: boolean;
    pinterest: boolean;
    telegram: boolean;
    newsletter: boolean;
  };
}

function isRealSecret(value: string | undefined, placeholders: string[] = []): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !placeholders.includes(trimmed);
}

export function getServerConfig(): ServerConfig {
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const hasGeminiKey = isRealSecret(geminiApiKey, ['MY_GEMINI_API_KEY']);

  const openaiApiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
  const hasOpenAiKey = isRealSecret(openaiApiKey, ['MY_OPENAI_API_KEY']);

  const hasAnyAiKey = hasGeminiKey || hasOpenAiKey;
  const activeAiProvider: ServerConfig['activeAiProvider'] = hasOpenAiKey
    ? 'openai'
    : hasGeminiKey
    ? 'gemini'
    : 'demo';

  const appUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';

  return {
    port: Number(process.env.PORT) || 3000,
    geminiApiKey,
    hasGeminiKey,
    openaiApiKey,
    hasOpenAiKey,
    hasAnyAiKey,
    activeAiProvider,
    appUrl,
    socialCredentials: {
      linkedin:
        isRealSecret(process.env.LINKEDIN_CLIENT_ID) &&
        isRealSecret(process.env.LINKEDIN_CLIENT_SECRET),
      instagram:
        isRealSecret(process.env.META_APP_ID) &&
        isRealSecret(process.env.META_APP_SECRET),
      tiktok:
        isRealSecret(process.env.TIKTOK_CLIENT_KEY) &&
        isRealSecret(process.env.TIKTOK_CLIENT_SECRET),
      whatsapp:
        isRealSecret(process.env.WHATSAPP_TOKEN) &&
        isRealSecret(process.env.WHATSAPP_PHONE_NUMBER_ID),
      facebook:
        isRealSecret(process.env.META_APP_ID) &&
        isRealSecret(process.env.META_APP_SECRET),
      youtube:
        isRealSecret(process.env.YOUTUBE_CLIENT_ID) &&
        isRealSecret(process.env.YOUTUBE_CLIENT_SECRET),
      x:
        isRealSecret(process.env.X_CLIENT_ID) &&
        isRealSecret(process.env.X_CLIENT_SECRET),
      threads:
        isRealSecret(process.env.THREADS_APP_ID) &&
        isRealSecret(process.env.THREADS_APP_SECRET),
      pinterest:
        isRealSecret(process.env.PINTEREST_APP_ID) &&
        isRealSecret(process.env.PINTEREST_APP_SECRET),
      telegram: isRealSecret(process.env.TELEGRAM_BOT_TOKEN),
      newsletter: isRealSecret(process.env.EMAIL_PROVIDER_API_KEY),
    },
  };
}
