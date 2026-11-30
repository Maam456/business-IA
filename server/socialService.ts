import { getServerConfig } from './config.ts';

export interface SocialPlatformDescriptor {
  id:
    | 'linkedin'
    | 'instagram'
    | 'tiktok'
    | 'whatsapp'
    | 'facebook'
    | 'youtube'
    | 'x'
    | 'threads'
    | 'pinterest'
    | 'telegram'
    | 'newsletter';
  name: string;
  authMethod: string;
  configured: boolean;
  scopes: string[];
  rateLimitNote: string;
  requiredEnvVars: string[];
}

export function getSocialIntegrationsStatus(): SocialPlatformDescriptor[] {
  const config = getServerConfig();

  return [
    {
      id: 'tiktok',
      name: 'TikTok',
      authMethod: 'OAuth 2.0 TikTok for Developers',
      configured: config.socialCredentials.tiktok,
      scopes: ['user.info.basic', 'video.list', 'video.upload', 'video.publish'],
      rateLimitNote: 'L’API TikTok Content Posting exige une validation d’application ; les vidéos non auditées sont envoyées en brouillon privé dans la boîte TikTok.',
      requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business',
      authMethod: 'Cloud API officielle Meta (OAuth / Jeton système)',
      configured: config.socialCredentials.whatsapp,
      scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
      rateLimitNote: 'Les messages proactifs hors fenêtre de 24h nécessitent un modèle (template) approuvé par Meta et le consentement explicite du destinataire.',
      requiredEnvVars: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
    },
    {
      id: 'instagram',
      name: 'Instagram (Meta Graph)',
      authMethod: 'OAuth 2.0 via Meta for Developers',
      configured: config.socialCredentials.instagram,
      scopes: ['instagram_basic', 'instagram_content_publish', 'instagram_manage_insights'],
      rateLimitNote: 'Nécessite un compte professionnel relié à une Page et respecte le quota de 25 publications API / 24h.',
      requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      authMethod: 'OAuth 2.0 (autorisation officielle)',
      configured: config.socialCredentials.linkedin,
      scopes: ['openid', 'profile', 'w_member_social'],
      rateLimitNote: 'Limites API LinkedIn : publication de posts et lecture de métriques autorisées uniquement avec jeton OAuth serveur valide.',
      requiredEnvVars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    },
    {
      id: 'facebook',
      name: 'Facebook (Pages)',
      authMethod: 'OAuth 2.0 Meta Graph API',
      configured: config.socialCredentials.facebook,
      scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts'],
      rateLimitNote: 'Publication sur vos Pages administrées uniquement ; aucune collecte de compte personnel.',
      requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    },
    {
      id: 'youtube',
      name: 'YouTube',
      authMethod: 'OAuth 2.0 Google API',
      configured: config.socialCredentials.youtube,
      scopes: ['youtube.upload', 'youtube.readonly', 'yt-analytics.readonly'],
      rateLimitNote: 'Quota quotidien Google Cloud de 10 000 unités par défaut pour les appels YouTube Data API.',
      requiredEnvVars: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET'],
    },
    {
      id: 'x',
      name: 'X (Twitter)',
      authMethod: 'OAuth 2.0 avec PKCE',
      configured: config.socialCredentials.x,
      scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
      rateLimitNote: 'Soumis aux paliers d’accès de l’API X v2 pour l’écriture et la lecture des impressions.',
      requiredEnvVars: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
    },
    {
      id: 'threads',
      name: 'Threads',
      authMethod: 'OAuth 2.0 Threads API (Meta)',
      configured: config.socialCredentials.threads,
      scopes: ['threads_basic', 'threads_content_publish', 'threads_manage_insights'],
      rateLimitNote: 'Quota API Threads plafonné à 250 publications par tranche de 24h par profil autorisé.',
      requiredEnvVars: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    },
    {
      id: 'pinterest',
      name: 'Pinterest',
      authMethod: 'OAuth 2.0 Pinterest API v5',
      configured: config.socialCredentials.pinterest,
      scopes: ['boards:read', 'pins:read', 'pins:write', 'user_accounts:read'],
      rateLimitNote: 'Permet de préparer des épingles vers vos tableaux vérifiés après validation OAuth.',
      requiredEnvVars: ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET'],
    },
    {
      id: 'telegram',
      name: 'Telegram (Canal)',
      authMethod: 'Bot API officielle (jeton serveur sans mot de passe)',
      configured: config.socialCredentials.telegram,
      scopes: ['Publication sur canal Telegram où le bot est administrateur'],
      rateLimitNote: 'Limité à ~30 messages/seconde par bot ; aucun accès aux discussions privées de votre compte.',
      requiredEnvVars: ['TELEGRAM_BOT_TOKEN'],
    },
    {
      id: 'newsletter',
      name: 'Newsletter / Email',
      authMethod: 'Clé API fournisseur (SMTP / Resend / Brevo)',
      configured: false,
      scopes: ['Envoi campagne validée manuellement'],
      rateLimitNote: 'Les campagnes ne sont jamais expédiées sans validation explicite et domaine d’envoi vérifié.',
      requiredEnvVars: ['EMAIL_PROVIDER_API_KEY'],
    },
  ];
}
