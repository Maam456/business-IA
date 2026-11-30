import { ArrowLeft, ArrowRight, Check, Layers, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { requestOfferArchitect, requestRoadmapPlan } from '../lib/aiClient';
import type {
  AiGeneratedRoadmap,
  AiOfferArchitectResult,
  BusinessProject,
  ContentDraft,
  TaskPriority,
} from '../types';

interface OnboardingPageProps {
  aiConfigured: boolean;
  onSaveProject: (
    project: Omit<BusinessProject, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>,
    tasks: Array<{ title: string; description: string; priority: TaskPriority; phase: string }>,
  ) => Promise<void>;
  onSaveOfferCopyDraft?: (
    draft: Omit<ContentDraft, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onCancel: () => void;
}

const CHANNEL_OPTIONS = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'whatsapp', label: 'WhatsApp Business' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X (Twitter)' },
  { id: 'threads', label: 'Threads' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'site_web', label: 'Site web / Blog' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'communaute', label: 'Communauté' },
];

const BUSINESS_EXAMPLES = [
  'Prestation de service ou conseil indépendant',
  'Modèles, ressources ou formation pratique en ligne',
  'Boutique de produits spécialisés ou artisanaux',
  'Studio créatif (vidéo, design, rédaction)',
];

export const OnboardingPage: React.FC<OnboardingPageProps> = ({
  aiConfigured,
  onSaveProject,
  onSaveOfferCopyDraft,
  onCancel,
}) => {
  const [step, setStep] = useState(1);
  const [businessType, setBusinessType] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [problemToSolve, setProblemToSolve] = useState('');
  const [channels, setChannels] = useState<string[]>(['linkedin', 'newsletter']);
  const [shortTermGoal, setShortTermGoal] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<AiGeneratedRoadmap | null>(null);
  const [isDemoOutput, setIsDemoOutput] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  // Editable roadmap state
  const [projectTitle, setProjectTitle] = useState('');
  const [offerSummary, setOfferSummary] = useState('');
  const [editableTasks, setEditableTasks] = useState<
    Array<{ title: string; description: string; priority: TaskPriority; phase: string }>
  >([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Offer Architect (3 tiers + Objections + Landing copy)
  const [loadingOffer, setLoadingOffer] = useState(false);
  const [offerArchitect, setOfferArchitect] = useState<AiOfferArchitectResult | null>(null);
  const [offerNotice, setOfferNotice] = useState<string | null>(null);

  const toggleChannel = (id: string) => {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : prev.length < 12 ? [...prev, id] : prev,
    );
  };

  const canProceedStep = () => {
    if (step === 1) return businessType.trim().length >= 2;
    if (step === 2) return targetAudience.trim().length >= 2;
    if (step === 3) return problemToSolve.trim().length >= 2;
    if (step === 4) return channels.length >= 1;
    if (step === 5) return shortTermGoal.trim().length >= 2;
    return false;
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const result = await requestRoadmapPlan(
        {
          businessType: businessType.trim(),
          targetAudience: targetAudience.trim(),
          problemToSolve: problemToSolve.trim(),
          channels,
          shortTermGoal: shortTermGoal.trim(),
        },
        aiConfigured,
      );
      setIsDemoOutput(result.isDemo);
      setFallbackNotice(result.fallbackReason ?? null);
      setGeneratedPlan(result.data);
      setProjectTitle(result.data.projectTitle);
      setOfferSummary(result.data.offerSummary);
      setEditableTasks(result.data.tasks);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de générer la feuille de route.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBuildOfferArchitect = async () => {
    setErrorMsg(null);
    setOfferNotice(null);
    setLoadingOffer(true);
    try {
      const res = await requestOfferArchitect(
        {
          businessType: businessType.trim(),
          targetAudience: targetAudience.trim(),
          problemToSolve: problemToSolve.trim(),
          offerSummary: offerSummary.trim(),
        },
        aiConfigured,
      );
      setOfferArchitect(res.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'architecture d'offre.");
    } finally {
      setLoadingOffer(false);
    }
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    setEditableTasks((prev) => [
      ...prev,
      {
        title: newTaskTitle.trim().slice(0, 180),
        description: '',
        priority: 'moyenne',
        phase: 'Action personnalisée',
      },
    ]);
    setNewTaskTitle('');
  };

  const handleSave = async () => {
    if (!projectTitle.trim()) {
      setErrorMsg('Donnez un titre à votre projet avant de l’enregistrer.');
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSaveProject(
        {
          title: projectTitle.trim(),
          businessType: businessType.trim(),
          targetAudience: targetAudience.trim(),
          problemToSolve: problemToSolve.trim(),
          offerSummary: offerSummary.trim(),
          channels,
          shortTermGoal: shortTermGoal.trim(),
        },
        editableTasks.filter((t) => t.title.trim().length >= 2),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de l'enregistrement du projet.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (generatedPlan) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-medium text-sky-400">
              {fallbackNotice
                ? fallbackNotice
                : isDemoOutput
                ? 'Mode démonstration (clé IA serveur absente)'
                : 'Propositions générées par l’assistant IA'}
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-white">
              Votre feuille de route & offre structurée
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDemoOutput && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/60 bg-sky-950/50 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-900/60 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                {loading ? 'Nouvelle tentative...' : 'Réessayer avec l’IA'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setGeneratedPlan(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Modifier mes réponses
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-200">
          <strong>Note importante :</strong> {generatedPlan.disclaimer}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-4 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Project Title & Offer Positioning */}
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300">Nom du projet</label>
            <input
              type="text"
              maxLength={120}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Synthèse de l’offre et du positionnement (modifiable)
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={offerSummary}
              onChange={(e) => setOfferSummary(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        {/* AI Business Angles / Ideas */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-white">
              Pistes d’offres adaptées à vos réponses
            </h2>
            <button
              type="button"
              disabled={loadingOffer}
              onClick={() => void handleBuildOfferArchitect()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/60 bg-amber-950/40 px-3.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-950/70 disabled:opacity-50"
            >
              <Layers className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {loadingOffer ? 'Structuration...' : 'Générer l’Architecte d’Offre (3 paliers + Page)'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {generatedPlan.ideas.map((idea, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-5"
              >
                <div>
                  <div className="font-mono-tabular text-xs font-medium text-sky-400">
                    Piste 0{idx + 1}
                  </div>
                  <h3 className="font-display mt-1 text-sm font-semibold text-white">
                    {idea.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{idea.offerSummary}</p>
                  <p className="mt-3 border-t border-slate-800 pt-2.5 text-xs text-slate-400">
                    <strong className="text-slate-200">Pourquoi utile :</strong> {idea.whyUseful}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOfferSummary(`${idea.title} : ${idea.offerSummary}`)}
                  className="mt-4 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                >
                  Utiliser cette orientation
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Offer Architect 3-Tier Output */}
        {offerArchitect && (
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Architecte d’Offre en 3 paliers & Réponses aux objections
                </h2>
                <p className="text-xs text-slate-400">{offerArchitect.disclaimer}</p>
              </div>
              {onSaveOfferCopyDraft && (
                <button
                  type="button"
                  onClick={() => {
                    const landingBody = `${offerArchitect.landingCopy.subheadline}\n\nPoints clés :\n${offerArchitect.landingCopy.benefits
                      .map((b) => `- ${b}`)
                      .join('\n')}\n\nPaliers proposés :\n${offerArchitect.tiers
                      .map((t) => `• ${t.tierName} (${t.suggestedFormat}) : ${t.deliverables.join(', ')}`)
                      .join('\n')}`;
                    void onSaveOfferCopyDraft({
                      projectId: 'demo_proj_atelier',
                      title: `Page de présentation : ${offerArchitect.landingCopy.headline}`,
                      format: 'description',
                      channel: 'general',
                      body: landingBody,
                      cta: offerArchitect.landingCopy.cta,
                      rationale: 'Généré depuis l’Architecte d’Offre 3 paliers.',
                      isAiGenerated: true,
                      status: 'draft',
                    });
                    setOfferNotice('Texte de page enregistré dans vos brouillons du Studio.');
                  }}
                  className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Envoyer la page dans le Studio
                </button>
              )}
            </div>

            {offerNotice && (
              <div className="rounded-lg border border-sky-800/60 bg-sky-950/40 p-3 text-xs text-sky-200">
                {offerNotice}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {offerArchitect.tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-800 bg-[#111A2E] p-4 space-y-2"
                >
                  <div className="text-xs font-semibold text-amber-300">{tier.tierName}</div>
                  <div className="text-xs font-medium text-white">{tier.suggestedFormat}</div>
                  <p className="text-xs text-slate-400">{tier.targetSegment}</p>
                  <ul className="space-y-1 pt-1 text-xs text-slate-300">
                    {tier.deliverables.map((d, j) => (
                      <li key={j}>· {d}</li>
                    ))}
                  </ul>
                  <div className="border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                    Délai : {tier.timeline}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/80 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Texte prêt pour votre page de présentation
                </div>
                <div className="font-display text-sm font-bold text-white">
                  {offerArchitect.landingCopy.headline}
                </div>
                <p className="text-xs text-slate-300">{offerArchitect.landingCopy.subheadline}</p>
                <div className="text-xs font-semibold text-sky-400">
                  CTA : {offerArchitect.landingCopy.cta}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/80 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Objections fréquentes & réponses posées
                </div>
                {offerArchitect.objections.map((obj, k) => (
                  <div key={k} className="text-xs">
                    <div className="font-semibold text-white">« {obj.objection} »</div>
                    <div className="text-slate-300">{obj.response}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Editable Prioritized Tasks */}
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-white">
              Tâches concrètes classées par priorité ({editableTasks.length})
            </h2>
            <span className="text-xs text-slate-400">Modifiables et supprimables librement</span>
          </div>

          <div className="mt-4 divide-y divide-slate-800/80">
            {editableTasks.map((task, idx) => (
              <div key={idx} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={180}
                      value={task.title}
                      onChange={(e) =>
                        setEditableTasks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item)),
                        )
                      }
                      className="flex-1 min-w-[200px] rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-sm font-medium text-white focus:border-sky-400 focus:outline-none"
                    />
                    <select
                      value={task.priority}
                      onChange={(e) =>
                        setEditableTasks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, priority: e.target.value as TaskPriority } : item,
                          ),
                        )
                      }
                      aria-label="Priorité"
                      className="rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
                    >
                      <option value="haute">Priorité haute</option>
                      <option value="moyenne">Priorité moyenne</option>
                      <option value="basse">Priorité basse</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    maxLength={600}
                    placeholder="Précision ou critère de réussite (optionnel)"
                    value={task.description}
                    onChange={(e) =>
                      setEditableTasks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item,
                        ),
                      )
                    }
                    className="w-full rounded-md border border-slate-800 bg-[#111A2E] px-2.5 py-1.5 text-xs text-slate-300 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditableTasks((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Supprimer cette tâche"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-xs text-slate-400 hover:border-red-700 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Supprimer
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-800 pt-4 sm:flex-row">
            <input
              type="text"
              maxLength={180}
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Ajouter une autre tâche à votre feuille de route..."
              className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddTask}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-4 py-2 text-sm font-medium text-slate-200 hover:border-sky-400 hover:text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Ajouter
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2.5 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Enregistrement...' : 'Enregistrer dans mon espace'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="font-mono-tabular text-xs font-medium text-sky-400">
          Étape {step} sur 5 · Parcours guidé
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">
          Créer mon business
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Répondez à cinq questions courtes pour obtenir une feuille de route initiale concrète, modifiable et une architecture d’offre complète.
        </p>
      </div>

      {/* Step progress bar */}
      <div className="grid grid-cols-5 gap-2" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-sm transition-colors ${
              n <= step ? 'bg-[#38BDF8]' : 'bg-slate-800'
            }`}
          />
        ))}
      </div>

      {!aiConfigured && (
        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-3.5 text-xs text-slate-300">
          Aucune clé IA détectée lors de la vérification initiale — le site tentera tout de même le serveur IA avant d’utiliser le moteur local de secours.
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <label htmlFor="step1-input" className="font-display block text-base font-semibold text-white">
              1. Quel type d’activité souhaitez-vous lancer ?
            </label>
            <input
              id="step1-input"
              type="text"
              maxLength={120}
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="Ex. : Accompagnement Notion pour indépendants, studio de montage..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <div className="space-y-2">
              <div className="text-xs text-slate-400">Exemples pour démarrer :</div>
              <div className="flex flex-wrap gap-2">
                {BUSINESS_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setBusinessType(ex)}
                    className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs text-slate-300 hover:border-sky-400 hover:text-white"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <label htmlFor="step2-input" className="font-display block text-base font-semibold text-white">
              2. À quel public voulez-vous vous adresser ?
            </label>
            <p className="text-xs text-slate-400">
              Soyez aussi précis que possible (métier, taille d’entreprise, situation ou besoin).
            </p>
            <textarea
              id="step2-input"
              rows={3}
              maxLength={240}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="Ex. : Consultants B2B indépendants ayant déjà 2 à 5 clients réguliers..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <label htmlFor="step3-input" className="font-display block text-base font-semibold text-white">
              3. Quel problème concret voulez-vous résoudre ?
            </label>
            <p className="text-xs text-slate-400">
              Décrivez la difficulté vécue par votre public aujourd’hui.
            </p>
            <textarea
              id="step3-input"
              rows={3}
              maxLength={500}
              value={problemToSolve}
              onChange={(e) => setProblemToSolve(e.target.value)}
              placeholder="Ex. : Ils passent trop d'heures à suivre leurs devis et relances dans des fichiers dispersés..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <div className="font-display text-base font-semibold text-white">
              4. Quels canaux souhaitez-vous utiliser ?
            </div>
            <p className="text-xs text-slate-400">
              Sélectionnez 1 à 3 canaux prioritaires pour rester régulier dès le début.
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CHANNEL_OPTIONS.map((ch) => {
                const active = channels.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChannel(ch.id)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-sky-400 bg-[#2563EB]/25 text-white'
                        : 'border-slate-700 bg-[#111A2E] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <label htmlFor="step5-input" className="font-display block text-base font-semibold text-white">
              5. Quel résultat cherchez-vous à obtenir à court terme ?
            </label>
            <p className="text-xs text-slate-400">
              Visez un jalon concret et vérifiable (ex. : 5 entretiens clients, 3 ventes pilotes, 100 inscrits newsletter).
            </p>
            <textarea
              id="step5-input"
              rows={3}
              maxLength={300}
              value={shortTermGoal}
              onChange={(e) => setShortTermGoal(e.target.value)}
              placeholder="Ex. : Valider mon offre pilote auprès de 5 clients tests en 6 semaines..."
              className="w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep(step - 1) : onCancel())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-sky-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {step > 1 ? 'Précédent' : 'Retour'}
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={!canProceedStep()}
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-40"
            >
              Suivant
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canProceedStep() || loading}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Génération en cours...' : 'Générer ma feuille de route'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
