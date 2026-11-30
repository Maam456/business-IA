import {
  CalendarPlus,
  Check,
  Copy,
  Eye,
  FileEdit,
  Film,
  Layers,
  Mic,
  RefreshCw,
  Repeat,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { VideoStudioPanel } from '../components/VideoStudioPanel';
import {
  requestAdaptDraft,
  requestBrandVoiceAnalysis,
  requestContentDraft,
  requestHooksAndCarousel,
  requestRepurposePack,
} from '../lib/aiClient';
import type {
  AiHooksAndCarouselResult,
  AiRepurposePack,
  BrandVoiceProfile,
  BusinessProject,
  ContentChannel,
  ContentDraft,
  DraftFormat,
  SocialChannel,
  StudioTab,
  TonePreference,
  VideoStoryboard,
} from '../types';

interface StudioPageProps {
  aiConfigured: boolean;
  activeProject: BusinessProject | null;
  drafts: ContentDraft[];
  brandVoices: BrandVoiceProfile[];
  savedVideos: VideoStoryboard[];
  defaultTone: TonePreference;
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  onCreateDraft: (
    draft: Omit<ContentDraft, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateDraft: (
    draftId: string,
    patch: { title: string; channel: ContentChannel; body: string; cta: string },
  ) => Promise<void>;
  onToggleReviewed: (draftId: string, status: 'draft' | 'reviewed') => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onScheduleDraft: (draft: ContentDraft) => Promise<void>;
  onSaveBrandVoice: (
    voice: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onSaveVideoStoryboard: (
    video: Omit<VideoStoryboard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteVideoStoryboard: (videoId: string) => Promise<void>;
  onScheduleVideo: (video: VideoStoryboard) => Promise<void>;
}

const FORMAT_LABELS: Record<DraftFormat, string> = {
  post: 'Publication réseau social',
  description: 'Description d’offre / page',
  video_idea: 'Idée et script vidéo',
  headline: 'Titres & accroches',
  cta: 'Appels à l’action (CTA)',
};

const SOCIAL_TARGETS: Array<{ id: SocialChannel; label: string; limit: number }> = [
  { id: 'linkedin', label: 'LinkedIn', limit: 3000 },
  { id: 'tiktok', label: 'TikTok', limit: 2200 },
  { id: 'whatsapp', label: 'WhatsApp Business', limit: 1000 },
  { id: 'instagram', label: 'Instagram', limit: 2200 },
  { id: 'facebook', label: 'Facebook', limit: 5000 },
  { id: 'youtube', label: 'YouTube', limit: 5000 },
  { id: 'x', label: 'X (Twitter)', limit: 280 },
  { id: 'threads', label: 'Threads', limit: 500 },
  { id: 'pinterest', label: 'Pinterest', limit: 500 },
  { id: 'telegram', label: 'Telegram', limit: 4096 },
  { id: 'newsletter', label: 'Newsletter', limit: 6000 },
];

const CHANNEL_LABEL_MAP: Record<ContentChannel, string> = {
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp Business',
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  threads: 'Threads',
  pinterest: 'Pinterest',
  telegram: 'Telegram',
  newsletter: 'Newsletter',
  general: 'Général',
};

export const StudioPage: React.FC<StudioPageProps> = ({
  aiConfigured,
  activeProject,
  drafts,
  brandVoices,
  savedVideos,
  defaultTone,
  activeTab,
  onTabChange,
  onCreateDraft,
  onUpdateDraft,
  onToggleReviewed,
  onDeleteDraft,
  onScheduleDraft,
  onSaveBrandVoice,
  onSaveVideoStoryboard,
  onDeleteVideoStoryboard,
  onScheduleVideo,
}) => {
  const activeBrandVoice = useMemo(() => {
    if (!activeProject) return brandVoices[0] ?? null;
    return brandVoices.find((v) => v.projectId === activeProject.id) ?? brandVoices[0] ?? null;
  }, [brandVoices, activeProject]);

  // Tab 1: Writer + Live Mockup Preview
  const [format, setFormat] = useState<DraftFormat>('post');
  const [channel, setChannel] = useState<ContentChannel>('linkedin');
  const [tone, setTone] = useState<TonePreference>(defaultTone);
  const [topic, setTopic] = useState('');
  const [useBrandVoice, setUseBrandVoice] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [adapting, setAdapting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [selectedDraftId, setSelectedDraftId] = useState<string>(drafts[0]?.id ?? '');
  const selectedDraft = drafts.find((d) => d.id === selectedDraftId) ?? drafts[0] ?? null;

  const [editTitle, setEditTitle] = useState(selectedDraft?.title ?? '');
  const [editBody, setEditBody] = useState(selectedDraft?.body ?? '');
  const [editCta, setEditCta] = useState(selectedDraft?.cta ?? '');
  const [editChannel, setEditChannel] = useState<ContentChannel>(
    selectedDraft?.channel ?? 'linkedin',
  );
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [adaptChannels, setAdaptChannels] = useState<SocialChannel[]>(['linkedin', 'newsletter']);

  // Tab 3: Repurposer 1 -> All
  const [repurposeSource, setRepurposeSource] = useState('');
  const [repurposing, setRepurposing] = useState(false);
  const [repurposePack, setRepurposePack] = useState<AiRepurposePack | null>(null);

  // Tab 4: Hooks & Carousel
  const [hooksTopic, setHooksTopic] = useState('');
  const [hooksChannel, setHooksChannel] = useState<SocialChannel>('linkedin');
  const [generatingHooks, setGeneratingHooks] = useState(false);
  const [hooksResult, setHooksResult] = useState<AiHooksAndCarouselResult | null>(null);

  // Tab 5: Brand Voice DNA
  const [voiceSampleText, setVoiceSampleText] = useState('');
  const [analyzingVoice, setAnalyzingVoice] = useState(false);
  const [voiceName, setVoiceName] = useState(activeBrandVoice?.voiceName ?? 'Voix principale');
  const [toneSummary, setToneSummary] = useState(activeBrandVoice?.toneSummary ?? '');
  const [audiencePersona, setAudiencePersona] = useState(
    activeBrandVoice?.audiencePersona ?? activeProject?.targetAudience ?? '',
  );
  const [preferredTerms, setPreferredTerms] = useState(activeBrandVoice?.preferredTerms ?? '');
  const [forbiddenTerms, setForbiddenTerms] = useState(activeBrandVoice?.forbiddenTerms ?? '');
  const [proofAngles, setProofAngles] = useState(activeBrandVoice?.proofAngles ?? '');
  const [signatureCta, setSignatureCta] = useState(activeBrandVoice?.signatureCta ?? '');

  const selectDraft = (draft: ContentDraft) => {
    setSelectedDraftId(draft.id);
    setEditTitle(draft.title);
    setEditBody(draft.body);
    setEditCta(draft.cta);
    setEditChannel(draft.channel);
    setFeedbackMsg(null);
  };

  const fullDraftText = `${editTitle ? `${editTitle}\n\n` : ''}${editBody}${editCta ? `\n\n${editCta}` : ''}`;
  const wordCount = fullDraftText.trim() ? fullDraftText.trim().split(/\s+/).length : 0;
  const charCount = fullDraftText.length;
  const targetCharLimit =
    SOCIAL_TARGETS.find((t) => t.id === editChannel)?.limit ?? 3000;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setGenerating(true);
    try {
      const result = await requestContentDraft(
        {
          projectTitle: activeProject?.title || 'Mon projet',
          offerSummary: activeProject?.offerSummary || '',
          targetAudience: activeProject?.targetAudience || '',
          format,
          channel,
          topic: topic.trim(),
          tone,
          brandVoice: useBrandVoice ? activeBrandVoice : null,
        },
        aiConfigured,
      );

      await onCreateDraft({
        projectId: activeProject?.id || 'demo_proj_atelier',
        title: result.data.title,
        format,
        channel,
        body: result.data.body,
        cta: result.data.cta,
        rationale: result.data.rationale,
        isAiGenerated: true,
        status: 'draft',
      });
      setTopic('');
      setFeedbackMsg(
        result.isDemo
          ? 'Brouillon de démonstration ajouté. Relisez et ajustez le texte avant toute planification.'
          : 'Brouillon généré et enregistré à l’état « à vérifier ». Relisez-le avant de le planifier.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la génération.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedDraft) return;
    setErrorMsg(null);
    await onUpdateDraft(selectedDraft.id, {
      title: editTitle,
      channel: editChannel,
      body: editBody,
      cta: editCta,
    });
    setFeedbackMsg('Modifications enregistrées dans le brouillon.');
  };

  const handleAdapt = async () => {
    if (!selectedDraft || adaptChannels.length === 0) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setAdapting(true);
    try {
      const res = await requestAdaptDraft(
        {
          title: editTitle || selectedDraft.title,
          body: editBody || selectedDraft.body,
          cta: editCta || selectedDraft.cta,
          targetChannels: adaptChannels,
          targetAudience: activeProject?.targetAudience || 'Public cible',
          brandVoice: useBrandVoice ? activeBrandVoice : null,
        },
        aiConfigured,
      );
      for (const item of res.data) {
        await onCreateDraft({
          projectId: selectedDraft.projectId,
          title: item.title,
          format: 'post',
          channel: item.channel,
          body: item.body,
          cta: item.cta,
          rationale: item.rationale,
          isAiGenerated: true,
          status: 'draft',
        });
      }
      setFeedbackMsg(
        `${res.data.length} adaptation(s) créée(s) en tant que brouillons à relire.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'adaptation.");
    } finally {
      setAdapting(false);
    }
  };

  const handleCopy = async () => {
    if (!editBody) return;
    await navigator.clipboard?.writeText(fullDraftText);
    setFeedbackMsg('Texte copié dans le presse-papiers.');
  };

  const handleRepurpose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (repurposeSource.trim().length < 20) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setRepurposing(true);
    try {
      const res = await requestRepurposePack(
        {
          projectTitle: activeProject?.title || 'Mon projet',
          targetAudience: activeProject?.targetAudience || 'Public cible',
          sourceText: repurposeSource.trim(),
          brandVoice: useBrandVoice ? activeBrandVoice : null,
        },
        aiConfigured,
      );
      setRepurposePack(res.data);
      setFeedbackMsg('Pack 6 formats généré (incluant TikTok et WhatsApp Business). Enregistrez ceux que vous souhaitez conserver en brouillon.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du recyclage.');
    } finally {
      setRepurposing(false);
    }
  };

  const handleGenerateHooks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hooksTopic.trim()) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setGeneratingHooks(true);
    try {
      const res = await requestHooksAndCarousel(
        {
          projectTitle: activeProject?.title || 'Mon projet',
          targetAudience: activeProject?.targetAudience || 'Public cible',
          topic: hooksTopic.trim(),
          channel: hooksChannel,
          brandVoice: useBrandVoice ? activeBrandVoice : null,
        },
        aiConfigured,
      );
      setHooksResult(res.data);
      setFeedbackMsg('Accroches et plan de carrousel 6 slides générés.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la génération.');
    } finally {
      setGeneratingHooks(false);
    }
  };

  const handleExtractVoice = async () => {
    if (voiceSampleText.trim().length < 20) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setAnalyzingVoice(true);
    try {
      const res = await requestBrandVoiceAnalysis(
        {
          projectTitle: activeProject?.title || 'Mon projet',
          targetAudience: activeProject?.targetAudience || 'Public cible',
          sampleText: voiceSampleText.trim(),
        },
        aiConfigured,
      );
      setVoiceName(res.data.voiceName);
      setToneSummary(res.data.toneSummary);
      setAudiencePersona(res.data.audiencePersona);
      setPreferredTerms(res.data.preferredTerms);
      setForbiddenTerms(res.data.forbiddenTerms);
      setProofAngles(res.data.proofAngles);
      setSignatureCta(res.data.signatureCta);
      setFeedbackMsg('Profil Voix de Marque extrait. Cliquez sur Enregistrer pour l’appliquer.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'analyse.");
    } finally {
      setAnalyzingVoice(false);
    }
  };

  const handleSaveVoiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    await onSaveBrandVoice(
      {
        projectId: activeProject?.id || 'demo_proj_atelier',
        voiceName: voiceName.trim() || 'Voix principale',
        toneSummary: toneSummary.trim(),
        audiencePersona: audiencePersona.trim(),
        preferredTerms: preferredTerms.trim(),
        forbiddenTerms: forbiddenTerms.trim(),
        proofAngles: proofAngles.trim(),
        signatureCta: signatureCta.trim(),
      },
      activeBrandVoice?.id,
    );
    setFeedbackMsg('Profil Voix de Marque enregistré et activé pour ce projet.');
  };

  const TABS: Array<{ id: StudioTab; label: string; Icon: React.FC<{ className?: string }> }> = [
    { id: 'writer', label: 'Rédacteur & Aperçu Live', Icon: FileEdit },
    { id: 'video', label: 'Générateur Vidéo Direct', Icon: Film },
    { id: 'repurpose', label: 'Recycleur 1 → Tous', Icon: Repeat },
    { id: 'hooks', label: 'Hooks & Carrousels', Icon: Layers },
    { id: 'brand_voice', label: 'Voix de Marque', Icon: Mic },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Studio Mode Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-sky-400">
              Studio de contenu IA ·{' '}
              {aiConfigured ? 'Assistant IA connecté' : 'Mode démonstration (clé IA non configurée)'}
              {activeBrandVoice ? ` · Voix : ${activeBrandVoice.voiceName}` : ''}
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-white">
              Créer textes, vidéos 3D HD, carrousels et déclinaisons
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Chaque production reste un brouillon à relire. Rien n’est publié sans validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0B1120] p-1 self-start">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setFeedbackMsg(null);
                  onTabChange(id);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-amber-300' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab !== 'video' && errorMsg && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}
      {activeTab !== 'video' && feedbackMsg && (
        <div className="rounded-xl border border-sky-800/60 bg-sky-950/40 p-3.5 text-sm text-sky-200">
          {feedbackMsg}
        </div>
      )}

      {/* TAB 1: WRITER + LIVE MOCKUP */}
      {activeTab === 'writer' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleGenerate(e)}
            className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-400">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as DraftFormat)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(FORMAT_LABELS) as DraftFormat[]).map((k) => (
                    <option key={k} value={k}>
                      {FORMAT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400">Canal principal</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as ContentChannel)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {SOCIAL_TARGETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                  <option value="general">Général</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400">Ton éditorial</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as TonePreference)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="professionnel">Professionnel</option>
                  <option value="pedagogique">Pédagogique</option>
                  <option value="direct">Direct et concret</option>
                  <option value="inspirant">Sobre et encourageant</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex w-full items-center gap-2 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useBrandVoice}
                    onChange={(e) => setUseBrandVoice(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-[#0B1120] text-[#2563EB]"
                  />
                  <span className="truncate font-medium">Appliquer Voix de Marque</span>
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                maxLength={400}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Décrivez votre idée (ex. : Expliquer comment structurer un premier atelier client en 3 étapes)..."
                className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={generating || !topic.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2.5 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {generating ? 'Rédaction...' : 'Générer un brouillon'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Drafts List */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 lg:col-span-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="font-display text-sm font-semibold text-white">
                  Brouillons enregistrés ({drafts.length})
                </h2>
              </div>

              {drafts.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  Aucun brouillon pour le moment. Utilisez le formulaire ci-dessus pour démarrer.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-slate-800/80">
                  {drafts.map((d) => {
                    const isSelected = selectedDraft?.id === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => selectDraft(d)}
                        className={`w-full rounded-lg px-3 py-3 text-left transition-colors ${
                          isSelected ? 'bg-[#111A2E] ring-1 ring-sky-500/50' : 'hover:bg-[#111A2E]/60'
                        }`}
                      >
                        <div className="truncate text-sm font-semibold text-white">{d.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-sky-400">{CHANNEL_LABEL_MAP[d.channel] ?? d.channel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{FORMAT_LABELS[d.format]}</span>
                          <span aria-hidden="true">·</span>
                          <span className={d.status === 'reviewed' ? 'text-amber-300' : 'text-slate-400'}>
                            {d.status === 'reviewed' ? 'Relu' : 'À vérifier'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Editor + Live Network Preview */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-8">
              {!selectedDraft ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  Sélectionnez un brouillon à gauche pour le relire, prévisualiser le rendu ou l’adapter à d’autres réseaux.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="text-xs text-slate-400">
                      Statut :{' '}
                      <strong className="text-white">
                        {selectedDraft.status === 'reviewed' ? 'Relu et validé' : 'Brouillon à vérifier'}
                      </strong>
                      {selectedDraft.isAiGenerated && ' · Assisté par IA'}
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-sky-400">
                        {wordCount} mots · {charCount}/{targetCharLimit} car.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLivePreview((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                          showLivePreview
                            ? 'border-sky-400 bg-sky-950/50 text-sky-200'
                            : 'border-slate-700 bg-[#111A2E] text-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {showLivePreview ? 'Mode édition' : 'Aperçu réseau'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleReviewed(
                            selectedDraft.id,
                            selectedDraft.status === 'reviewed' ? 'draft' : 'reviewed',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-400"
                      >
                        <Check className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                        {selectedDraft.status === 'reviewed' ? 'Repasser en brouillon' : 'Marquer comme relu'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteDraft(selectedDraft.id)}
                        aria-label="Supprimer ce brouillon"
                        className="rounded-md border border-slate-700 bg-[#111A2E] p-1.5 text-slate-400 hover:border-red-700 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {selectedDraft.rationale && (
                    <div className="rounded-lg border border-slate-800 bg-[#111A2E] p-3 text-xs text-slate-300">
                      <strong className="text-sky-400">Pourquoi cette suggestion :</strong>{' '}
                      {selectedDraft.rationale}
                    </div>
                  )}

                  {showLivePreview ? (
                    <div className="rounded-xl border border-slate-800 bg-[#050811] p-5">
                      <div className="mx-auto max-w-lg rounded-xl border border-slate-800 bg-[#0B1120] p-5">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] font-display text-xs font-bold text-white">
                              {(activeProject?.title || 'B').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-white">
                                {activeProject?.title.split('—')[0].trim() || 'Votre Projet'}
                              </div>
                              <div className="text-xs text-slate-400">
                                Aperçu {CHANNEL_LABEL_MAP[editChannel] ?? editChannel} · Brouillon non publié
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                          {editTitle && <div className="font-semibold text-white">{editTitle}</div>}
                          <div>{editBody}</div>
                          {editCta && <div className="font-medium text-amber-300">{editCta}</div>}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-400">Titre</label>
                          <input
                            type="text"
                            maxLength={160}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-400">Canal</label>
                          <select
                            value={editChannel}
                            onChange={(e) => setEditChannel(e.target.value as ContentChannel)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                          >
                            {SOCIAL_TARGETS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                            <option value="general">Général</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-400">
                          Contenu du brouillon
                        </label>
                        <textarea
                          rows={7}
                          maxLength={4000}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm leading-relaxed text-white focus:border-sky-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-400">
                          Appel à l’action (CTA)
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={editCta}
                          onChange={(e) => setEditCta(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit()}
                      className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copier
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onScheduleDraft({
                          ...selectedDraft,
                          title: editTitle,
                          channel: editChannel,
                          body: editBody,
                          cta: editCta,
                        });
                        setFeedbackMsg('Entrée ajoutée au calendrier en statut « Brouillon ».');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/60 bg-amber-950/40 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-950/70"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      Envoyer vers le calendrier
                    </button>
                  </div>

                  {/* Multi-channel adaptation */}
                  <div className="border-t border-slate-800 pt-4">
                    <div className="text-xs font-semibold text-slate-300">
                      Adapter ce brouillon à d’autres réseaux
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {SOCIAL_TARGETS.map((target) => {
                        const checked = adaptChannels.includes(target.id);
                        return (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() =>
                              setAdaptChannels((prev) =>
                                prev.includes(target.id)
                                  ? prev.filter((c) => c !== target.id)
                                  : [...prev, target.id],
                              )
                            }
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                              checked
                                ? 'border-sky-400 bg-[#2563EB]/25 text-white'
                                : 'border-slate-700 bg-[#111A2E] text-slate-400 hover:text-white'
                            }`}
                          >
                            {target.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={adapting || adaptChannels.length === 0}
                        onClick={() => void handleAdapt()}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#E5B85B] px-3.5 py-1.5 text-xs font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        {adapting ? 'Adaptation...' : 'Adapter aux canaux choisis'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIRECT VIDEO GENERATOR */}
      {activeTab === 'video' && (
        <VideoStudioPanel
          aiConfigured={aiConfigured}
          activeProject={activeProject}
          activeBrandVoice={activeBrandVoice}
          defaultTone={defaultTone}
          savedVideos={savedVideos}
          onSaveVideoStoryboard={onSaveVideoStoryboard}
          onDeleteVideoStoryboard={onDeleteVideoStoryboard}
          onScheduleVideo={onScheduleVideo}
        />
      )}

      {/* TAB 3: REPURPOSE 1 -> ALL */}
      {activeTab === 'repurpose' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleRepurpose(e)}
            className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Recycleur 1 → 6 formats (Article, webinaire ou notes → campagne complète)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Collez une prise de notes client, un article ou une transcription : Business IA génère simultanément un post LinkedIn, un thread X, un script TikTok / Reels / Shorts, un message de diffusion WhatsApp Business, un brief Newsletter et un plan de carrousel Instagram.
              </p>
            </div>

            <textarea
              rows={5}
              maxLength={6000}
              value={repurposeSource}
              onChange={(e) => setRepurposeSource(e.target.value)}
              placeholder="Collez ici votre contenu source (minimum 20 caractères)..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-xs text-slate-400">
                {repurposeSource.length} / 6000 caractères
              </span>
              <button
                type="submit"
                disabled={repurposing || repurposeSource.trim().length < 20}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2.5 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50"
              >
                <Repeat className="h-4 w-4" aria-hidden="true" />
                {repurposing ? 'Transformation en 6 formats...' : 'Transformer en 6 formats'}
              </button>
            </div>
          </form>

          {repurposePack && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-4 text-xs text-slate-300">
                <strong className="text-sky-400">Logique éditoriale :</strong> {repurposePack.rationale}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* LinkedIn */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5">
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-sky-400">
                      01 · LinkedIn
                    </div>
                    <h3 className="font-display mt-1 text-base font-semibold text-white">
                      {repurposePack.linkedinPost.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {repurposePack.linkedinPost.body}
                    </p>
                    <p className="mt-2 text-xs font-medium text-amber-300">
                      {repurposePack.linkedinPost.cta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void onCreateDraft({
                        projectId: activeProject?.id || 'demo_proj_atelier',
                        title: repurposePack.linkedinPost.title,
                        format: 'post',
                        channel: 'linkedin',
                        body: repurposePack.linkedinPost.body,
                        cta: repurposePack.linkedinPost.cta,
                        rationale: repurposePack.rationale,
                        isAiGenerated: true,
                        status: 'draft',
                      });
                      setFeedbackMsg('Post LinkedIn enregistré dans vos brouillons.');
                    }}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Enregistrer en brouillon
                  </button>
                </div>

                {/* X Thread */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5">
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-sky-400">
                      02 · Thread X
                    </div>
                    <h3 className="font-display mt-1 text-base font-semibold text-white">
                      {repurposePack.xThread.title}
                    </h3>
                    <div className="mt-2 space-y-2 text-xs text-slate-300">
                      {repurposePack.xThread.tweets.map((t, i) => (
                        <p key={i} className="rounded border border-slate-800 bg-[#111A2E] p-2">
                          {t}
                        </p>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void onCreateDraft({
                        projectId: activeProject?.id || 'demo_proj_atelier',
                        title: repurposePack.xThread.title,
                        format: 'post',
                        channel: 'x',
                        body: repurposePack.xThread.tweets.join('\n\n'),
                        cta: repurposePack.xThread.cta,
                        rationale: repurposePack.rationale,
                        isAiGenerated: true,
                        status: 'draft',
                      });
                      setFeedbackMsg('Thread X enregistré dans vos brouillons.');
                    }}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Enregistrer en brouillon
                  </button>
                </div>

                {/* Short Video: TikTok / Reels / Shorts */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5">
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-sky-400">
                      03 · Script TikTok / Reels / Shorts
                    </div>
                    <h3 className="font-display mt-1 text-base font-semibold text-white">
                      {repurposePack.shortVideo.title}
                    </h3>
                    <p className="mt-2 text-xs font-semibold text-amber-300">
                      Accroche : {repurposePack.shortVideo.hook}
                    </p>
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {repurposePack.shortVideo.script}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void onCreateDraft({
                          projectId: activeProject?.id || 'demo_proj_atelier',
                          title: repurposePack.shortVideo.title,
                          format: 'video_idea',
                          channel: 'tiktok',
                          body: `Accroche : ${repurposePack.shortVideo.hook}\n\n${repurposePack.shortVideo.script}`,
                          cta: repurposePack.shortVideo.cta,
                          rationale: repurposePack.rationale,
                          isAiGenerated: true,
                          status: 'draft',
                        });
                        setFeedbackMsg('Script TikTok enregistré dans vos brouillons.');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      Sauver TikTok
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onCreateDraft({
                          projectId: activeProject?.id || 'demo_proj_atelier',
                          title: repurposePack.shortVideo.title,
                          format: 'video_idea',
                          channel: 'youtube',
                          body: `Accroche : ${repurposePack.shortVideo.hook}\n\n${repurposePack.shortVideo.script}`,
                          cta: repurposePack.shortVideo.cta,
                          rationale: repurposePack.rationale,
                          isAiGenerated: true,
                          status: 'draft',
                        });
                        setFeedbackMsg('Script YouTube Shorts enregistré dans vos brouillons.');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      Sauver YouTube
                    </button>
                  </div>
                </div>

                {/* Newsletter & Instagram Carousel */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5">
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-sky-400">
                      04 · Newsletter & Carrousel Instagram
                    </div>
                    <h3 className="font-display mt-1 text-base font-semibold text-white">
                      {repurposePack.newsletterBrief.subject}
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {repurposePack.newsletterBrief.body}
                    </p>
                    <div className="mt-3 border-t border-slate-800 pt-3">
                      <div className="text-xs font-semibold text-white">
                        Carrousel : {repurposePack.instagramCarousel.title}
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                        {repurposePack.instagramCarousel.slides.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void onCreateDraft({
                          projectId: activeProject?.id || 'demo_proj_atelier',
                          title: repurposePack.newsletterBrief.subject,
                          format: 'post',
                          channel: 'newsletter',
                          body: repurposePack.newsletterBrief.body,
                          cta: repurposePack.newsletterBrief.cta,
                          rationale: repurposePack.rationale,
                          isAiGenerated: true,
                          status: 'draft',
                        });
                        setFeedbackMsg('Newsletter enregistrée en brouillon.');
                      }}
                      className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                    >
                      Sauver Newsletter
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onCreateDraft({
                          projectId: activeProject?.id || 'demo_proj_atelier',
                          title: repurposePack.instagramCarousel.title,
                          format: 'post',
                          channel: 'instagram',
                          body: `${repurposePack.instagramCarousel.slides.join('\n')}\n\nLégende :\n${repurposePack.instagramCarousel.caption}`,
                          cta: '',
                          rationale: repurposePack.rationale,
                          isAiGenerated: true,
                          status: 'draft',
                        });
                        setFeedbackMsg('Carrousel Instagram enregistré en brouillon.');
                      }}
                      className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                    >
                      Sauver Carrousel
                    </button>
                  </div>
                </div>

                {/* WhatsApp Business Broadcast */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5 md:col-span-2">
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-sky-400">
                      05 · Message WhatsApp Business (Diffusion / Liste opt-in)
                    </div>
                    <h3 className="font-display mt-1 text-base font-semibold text-white">
                      {repurposePack.whatsappBroadcast.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {repurposePack.whatsappBroadcast.message}
                    </p>
                    <p className="mt-2 text-xs font-medium text-amber-300">
                      {repurposePack.whatsappBroadcast.cta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void onCreateDraft({
                        projectId: activeProject?.id || 'demo_proj_atelier',
                        title: repurposePack.whatsappBroadcast.title,
                        format: 'post',
                        channel: 'whatsapp',
                        body: repurposePack.whatsappBroadcast.message,
                        cta: repurposePack.whatsappBroadcast.cta,
                        rationale: repurposePack.rationale,
                        isAiGenerated: true,
                        status: 'draft',
                      });
                      setFeedbackMsg('Message WhatsApp Business enregistré dans vos brouillons.');
                    }}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-slate-700 bg-[#111A2E] px-4 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Sauver WhatsApp Business
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: HOOKS & CAROUSEL BUILDER */}
      {activeTab === 'hooks' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleGenerateHooks(e)}
            className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Bibliothèque d’accroches & Planificateur de carrousel 6 slides
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Générez des accroches testées (Curiosité, Preuve terrain, Contre-intuitif, Méthode, Histoire) et une structure complète de carrousel prêt à mettre en page.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                value={hooksChannel}
                onChange={(e) => setHooksChannel(e.target.value as SocialChannel)}
                aria-label="Canal"
                className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                {SOCIAL_TARGETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={400}
                value={hooksTopic}
                onChange={(e) => setHooksTopic(e.target.value)}
                placeholder="Sujet du carrousel ou de l'accroche (ex. : Comment mener 5 entretiens clients sans stress)..."
                className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={generatingHooks || !hooksTopic.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2.5 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {generatingHooks ? 'Génération...' : 'Générer Hooks & Slides'}
              </button>
            </div>
          </form>

          {hooksResult && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 lg:col-span-5 space-y-3">
                <h3 className="font-display text-sm font-semibold text-white">
                  Accroches proposées ({hooksResult.hooks.length})
                </h3>
                <div className="divide-y divide-slate-800/80">
                  {hooksResult.hooks.map((h, idx) => (
                    <div key={idx} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-sky-400 font-semibold">
                        <span>{h.category}</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(h.hook);
                            setFeedbackMsg('Accroche copiée.');
                          }}
                          className="text-slate-400 hover:text-white"
                        >
                          Copier
                        </button>
                      </div>
                      <p className="text-sm font-medium text-white">{h.hook}</p>
                      <p className="text-xs text-slate-400">{h.angleNote}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <h3 className="font-display text-base font-semibold text-white">
                    {hooksResult.carouselTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const body = hooksResult.slides
                        .map((s) => `Slide ${s.slideNumber} — ${s.heading}\n${s.body}\n[Visuel : ${s.visualCue}]`)
                        .join('\n\n');
                      void onCreateDraft({
                        projectId: activeProject?.id || 'demo_proj_atelier',
                        title: hooksResult.carouselTitle,
                        format: 'post',
                        channel: hooksChannel,
                        body: `${body}\n\nLégende :\n${hooksResult.caption}`,
                        cta: '',
                        rationale: hooksResult.rationale,
                        isAiGenerated: true,
                        status: 'draft',
                      });
                      setFeedbackMsg('Plan du carrousel enregistré dans vos brouillons.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Enregistrer en brouillon
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {hooksResult.slides.map((slide) => (
                    <div
                      key={slide.slideNumber}
                      className="rounded-lg border border-slate-800 bg-[#111A2E] p-4 space-y-1.5"
                    >
                      <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                        Slide {String(slide.slideNumber).padStart(2, '0')}
                      </div>
                      <div className="font-display text-sm font-bold text-white">
                        {slide.heading}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{slide.body}</p>
                      <p className="text-[11px] text-slate-400">Visuel : {slide.visualCue}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: BRAND VOICE DNA */}
      {activeTab === 'brand_voice' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">
              Extraire votre style depuis un texte existant
            </h2>
            <p className="text-xs leading-relaxed text-slate-400">
              Collez un ancien post, un e-mail client ou votre page « À propos ». L’assistant déduit votre tonalité et vos règles d’écriture pour pré-remplir votre profil Voix de Marque.
            </p>
            <textarea
              rows={7}
              maxLength={4000}
              value={voiceSampleText}
              onChange={(e) => setVoiceSampleText(e.target.value)}
              placeholder="Collez ici un texte représentatif de votre façon de parler à vos clients..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={analyzingVoice || voiceSampleText.trim().length < 20}
              onClick={() => void handleExtractVoice()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {analyzingVoice ? 'Analyse du style...' : 'Analyser mon style avec l’IA'}
            </button>
          </div>

          <form
            onSubmit={(e) => void handleSaveVoiceForm(e)}
            className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-7 space-y-4"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-base font-semibold text-white">
                Profil Voix de Marque actif
              </h2>
              <p className="text-xs text-slate-400">
                Ces directives sont injectées dans le Rédacteur, le Studio Vidéo, le Recycleur et les Accroches.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">Nom du profil</label>
                <input
                  type="text"
                  maxLength={80}
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Persona cible</label>
                <input
                  type="text"
                  maxLength={300}
                  value={audiencePersona}
                  onChange={(e) => setAudiencePersona(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Résumé de la tonalité</label>
              <textarea
                rows={2}
                maxLength={300}
                value={toneSummary}
                onChange={(e) => setToneSummary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Termes et angles à privilégier
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={preferredTerms}
                  onChange={(e) => setPreferredTerms(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Termes ou promesses à bannir
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={forbiddenTerms}
                  onChange={(e) => setForbiddenTerms(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">Preuves appréciées</label>
                <input
                  type="text"
                  maxLength={400}
                  value={proofAngles}
                  onChange={(e) => setProofAngles(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">CTA signature</label>
                <input
                  type="text"
                  maxLength={200}
                  value={signatureCta}
                  onChange={(e) => setSignatureCta(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2 text-sm font-semibold text-[#050811] hover:bg-[#F0C872]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Enregistrer la Voix de Marque
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
