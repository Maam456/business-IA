export type AppPage =
  | 'home'
  | 'onboarding'
  | 'workspace'
  | 'studio'
  | 'calendar'
  | 'social'
  | 'analytics'
  | 'settings';

export type SocialChannel =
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
export type ContentChannel = SocialChannel | 'general';
export type DraftFormat = 'post' | 'description' | 'video_idea' | 'headline' | 'cta';
export type TaskPriority = 'haute' | 'moyenne' | 'basse';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type CalendarStatus = 'brouillon' | 'programmee' | 'publiee' | 'echec';
export type TonePreference = 'professionnel' | 'pedagogique' | 'direct' | 'inspirant';

export type StudioTab = 'writer' | 'video' | 'repurpose' | 'hooks' | 'brand_voice';
export type VideoAspectRatio = '16:9' | '9:16' | '1:1';
export type VideoStylePreset =
  | 'executive_sapphire'
  | 'obsidian_gold'
  | 'orbit_night'
  | 'graphite_studio'
  | 'editorial_light'
  | 'lime_contrast';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  activeProjectId: string;
  reducedMotion: boolean;
  defaultTone: TonePreference;
  createdAt?: string;
  updatedAt?: string;
}

export interface BusinessProject {
  id: string;
  ownerId: string;
  title: string;
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
  offerSummary: string;
  channels: string[];
  shortTermGoal: string;
  status: 'active' | 'paused' | 'archived';
  createdAt?: string;
  updatedAt?: string;
}

export interface BrandVoiceProfile {
  id: string;
  ownerId: string;
  projectId: string;
  voiceName: string;
  toneSummary: string;
  audiencePersona: string;
  preferredTerms: string;
  forbiddenTerms: string;
  proofAngles: string;
  signatureCta: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoScene {
  headline: string;
  subtext: string;
  keyStat: string;
  narration: string;
  visualDirection: string;
  durationSec: number;
}

export interface VideoStoryboard {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  hook: string;
  aspectRatio: VideoAspectRatio;
  stylePreset: VideoStylePreset;
  brandLabel: string;
  captionText: string;
  ctaText: string;
  rationale: string;
  backdropDataUrl?: string;
  audioBase64?: string;
  scenes: VideoScene[];
  createdAt?: string;
  updatedAt?: string;
}

export interface RoadmapTask {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  phase: string;
  orderIndex: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContentDraft {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  format: DraftFormat;
  channel: ContentChannel;
  body: string;
  cta: string;
  rationale: string;
  isAiGenerated: boolean;
  status: 'draft' | 'reviewed';
  createdAt?: string;
  updatedAt?: string;
}

export interface CalendarEntry {
  id: string;
  ownerId: string;
  projectId: string;
  draftId: string;
  title: string;
  channel: SocialChannel;
  scheduledDate: string;
  scheduledTime: string;
  notes: string;
  status: CalendarStatus;
  isDemoChannel: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SocialIntegrationStatus {
  id: SocialChannel;
  name: string;
  authMethod: string;
  configured: boolean;
  demoConnected: boolean;
  accountLabel?: string;
  scopes: string[];
  rateLimitNote: string;
  requiredEnvVars: string[];
}

export interface SocialLeadItem {
  id: string;
  name: string;
  handle: string;
  channel: SocialChannel;
  sourcePost: string;
  interestNote: string;
  stage: 'a_repondre' | 'discussion' | 'qualifie' | 'archive';
  lastTouch: string;
  isDemo: boolean;
}

export interface AiStatusResponse {
  configured: boolean;
  mode: 'live' | 'demo';
  model: string;
  activeProvider?: 'openai' | 'gemini' | 'demo';
  providers?: {
    gemini: boolean;
    openai: boolean;
  };
  videoCapabilities?: {
    motion3D: boolean;
    ttsAudio: boolean;
    aiBackdrop: boolean;
    soraProbe: boolean;
  };
}

export interface ServerWorkspaceSnapshot {
  projects: BusinessProject[];
  tasks: RoadmapTask[];
  drafts: ContentDraft[];
  calendar: CalendarEntry[];
  brandVoices: BrandVoiceProfile[];
  videos: VideoStoryboard[];
  updatedAt?: string;
}

export interface AnalyticsPoint {
  dateLabel: string;
  channel: SocialChannel;
  projectId: string;
  publications: number;
  reach: number;
  clicks: number;
  interactions: number;
  isDemo: boolean;
}

export interface AiIdeaSuggestion {
  title: string;
  positioning: string;
  offerSummary: string;
  whyUseful: string;
}

export interface AiGeneratedRoadmap {
  projectTitle: string;
  offerSummary: string;
  ideas: AiIdeaSuggestion[];
  tasks: Array<{
    title: string;
    description: string;
    priority: TaskPriority;
    phase: string;
  }>;
  disclaimer: string;
}

export interface AiGeneratedTasksResult {
  summary: string;
  tasks: Array<{
    title: string;
    description: string;
    priority: TaskPriority;
    phase: string;
  }>;
  disclaimer: string;
}

export interface AiGeneratedContent {
  title: string;
  body: string;
  cta: string;
  rationale: string;
}

export interface AiAdaptedDraft {
  channel: SocialChannel;
  title: string;
  body: string;
  cta: string;
  rationale: string;
}

export interface AiAnalysisRecommendation {
  title: string;
  action: string;
  whyUseful: string;
  effort: 'faible' | 'moyen' | 'eleve';
}

export interface AiAnalysisResult {
  summary: string;
  observations: string[];
  recommendations: AiAnalysisRecommendation[];
  disclaimer: string;
}

export interface AiRepurposePack {
  linkedinPost: { title: string; body: string; cta: string };
  xThread: { title: string; tweets: string[]; cta: string };
  shortVideo: { title: string; hook: string; script: string; cta: string };
  whatsappBroadcast: { title: string; message: string; cta: string };
  newsletterBrief: { subject: string; body: string; cta: string };
  instagramCarousel: { title: string; slides: string[]; caption: string };
  rationale: string;
}

export interface AiHookItem {
  category: 'Curiosité' | 'Preuve terrain' | 'Contre-intuitif' | 'Méthode' | 'Histoire';
  hook: string;
  angleNote: string;
}

export interface AiCarouselSlide {
  slideNumber: number;
  heading: string;
  body: string;
  visualCue: string;
}

export interface AiHooksAndCarouselResult {
  hooks: AiHookItem[];
  carouselTitle: string;
  slides: AiCarouselSlide[];
  caption: string;
  rationale: string;
}

export interface AiOfferTier {
  tierName: string;
  targetSegment: string;
  suggestedFormat: string;
  deliverables: string[];
  timeline: string;
  valueNote: string;
}

export interface AiOfferArchitectResult {
  tiers: AiOfferTier[];
  objections: Array<{ objection: string; response: string }>;
  landingCopy: {
    headline: string;
    subheadline: string;
    benefits: string[];
    cta: string;
  };
  disclaimer: string;
}
