import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Film,
  Lightbulb,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { requestAiTasks } from '../lib/aiClient';
import type {
  AiGeneratedTasksResult,
  AppPage,
  BrandVoiceProfile,
  BusinessProject,
  CalendarEntry,
  ContentDraft,
  RoadmapTask,
  StudioTab,
  TaskPriority,
  TaskStatus,
} from '../types';

interface WorkspacePageProps {
  isDemoMode: boolean;
  aiConfigured: boolean;
  projects: BusinessProject[];
  activeProject: BusinessProject | null;
  tasks: RoadmapTask[];
  drafts: ContentDraft[];
  calendar: CalendarEntry[];
  brandVoices: BrandVoiceProfile[];
  onSelectProject: (projectId: string) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onAddTask: (task: {
    title: string;
    description: string;
    priority: TaskPriority;
    phase: string;
  }) => Promise<void>;
  onAddTasksBatch: (
    tasks: Array<{
      title: string;
      description: string;
      priority: TaskPriority;
      phase: string;
    }>,
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onQuickCaptureDraft: (title: string) => Promise<void>;
  onNavigate: (page: AppPage, studioTab?: StudioTab) => void;
}

const AI_TASK_FOCUS_CHIPS = [
  'Décomposer mon objectif court terme en étapes',
  'Préparer le lancement TikTok & WhatsApp',
  'Plan d’actions prospection sur 7 jours',
];

export const WorkspacePage: React.FC<WorkspacePageProps> = ({
  isDemoMode,
  aiConfigured,
  projects,
  activeProject,
  tasks,
  drafts,
  calendar,
  brandVoices,
  onSelectProject,
  onUpdateTaskStatus,
  onAddTask,
  onAddTasksBatch,
  onDeleteTask,
  onQuickCaptureDraft,
  onNavigate,
}) => {
  const [taskView, setTaskView] = useState<'list' | 'kanban'>('list');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('moyenne');
  const [submitting, setSubmitting] = useState(false);

  // AI Task Assistant state
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiFocusPrompt, setAiFocusPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiTasksResult, setAiTasksResult] = useState<AiGeneratedTasksResult | null>(null);
  const [aiSelected, setAiSelected] = useState<Record<number, boolean>>({});
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiFallbackNote, setAiFallbackNote] = useState<string | null>(null);

  const [quickIdea, setQuickIdea] = useState('');
  const [ideaSavedNotice, setIdeaSavedNotice] = useState<string | null>(null);

  const projectTasks = useMemo(
    () => (activeProject ? tasks.filter((t) => t.projectId === activeProject.id) : []),
    [tasks, activeProject],
  );
  const filteredTasks =
    priorityFilter === 'all'
      ? projectTasks
      : projectTasks.filter((t) => t.priority === priorityFilter);

  const completedCount = projectTasks.filter((t) => t.status === 'done').length;
  const projectDrafts = activeProject
    ? drafts.filter((d) => d.projectId === activeProject.id)
    : drafts;
  const upcomingCalendar = calendar
    .filter((c) => (!activeProject || c.projectId === activeProject.id) && c.status !== 'publiee')
    .slice(0, 4);

  const activeVoice = useMemo(() => {
    if (!activeProject) return brandVoices[0] ?? null;
    return brandVoices.find((v) => v.projectId === activeProject.id) ?? brandVoices[0] ?? null;
  }, [brandVoices, activeProject]);

  const phaseBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of projectTasks) {
      const cur = map.get(t.phase) ?? { total: 0, done: 0 };
      cur.total += 1;
      if (t.status === 'done') cur.done += 1;
      map.set(t.phase, cur);
    }
    return Array.from(map.entries());
  }, [projectTasks]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !activeProject) return;
    setSubmitting(true);
    try {
      await onAddTask({
        title: newTitle.trim(),
        description: '',
        priority: newPriority,
        phase: 'Suivi',
      });
      setNewTitle('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIdea.trim()) return;
    await onQuickCaptureDraft(quickIdea.trim());
    setQuickIdea('');
    setIdeaSavedNotice('Idée enregistrée comme brouillon dans le Studio.');
  };

  const handleGenerateAiTasks = async () => {
    if (!activeProject) return;
    setAiLoading(true);
    setAiNotice(null);
    setAiFallbackNote(null);
    try {
      const res = await requestAiTasks(
        {
          projectTitle: activeProject.title,
          businessType: activeProject.businessType,
          targetAudience: activeProject.targetAudience,
          problemToSolve: activeProject.problemToSolve,
          offerSummary: activeProject.offerSummary,
          shortTermGoal: activeProject.shortTermGoal,
          existingTasks: projectTasks.map((t) => ({
            title: t.title,
            status: t.status,
            priority: t.priority,
            phase: t.phase,
          })),
          focusPrompt: aiFocusPrompt.trim() || undefined,
          count: 4,
        },
        aiConfigured,
      );
      setAiTasksResult(res.data);
      const initialSelection: Record<number, boolean> = {};
      res.data.tasks.forEach((_, idx) => {
        initialSelection[idx] = true;
      });
      setAiSelected(initialSelection);
      if (res.fallbackReason) {
        setAiFallbackNote(res.fallbackReason);
      } else if (res.isDemo) {
        setAiFallbackNote('Suggestions assemblées en secours local — modifiables librement.');
      }
    } catch (err) {
      setAiNotice(err instanceof Error ? err.message : 'Impossible de proposer des tâches.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddSelectedAiTasks = async () => {
    if (!aiTasksResult) return;
    const chosen = aiTasksResult.tasks.filter((_, idx) => aiSelected[idx]);
    if (chosen.length === 0) return;
    setAiSaving(true);
    try {
      await onAddTasksBatch(chosen);
      setAiNotice(`${chosen.length} tâche${chosen.length > 1 ? 's ajoutées' : ' ajoutée'} à votre feuille de route.`);
      setAiTasksResult(null);
      setAiFocusPrompt('');
    } finally {
      setAiSaving(false);
    }
  };

  if (!activeProject) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-10 text-center">
        <h1 className="font-display text-xl font-bold text-white">
          Aucun projet actif pour le moment
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
          Lancez le parcours guidé pour définir votre activité, votre public cible et générer votre première feuille de route.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('onboarding')}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Créer mon plan
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row with project switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-sky-400">
            Mon espace {isDemoMode ? '· Données de démonstration' : '· Synchronisé'}
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {activeProject.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {projects.length > 1 && (
            <select
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              aria-label="Sélectionner un projet"
              className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onNavigate('studio', 'video')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400 hover:text-white whitespace-nowrap shrink-0"
          >
            <Film className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Créer une vidéo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('onboarding')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5B85B] px-4 py-2 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nouveau projet
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Avancement feuille de route</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {completedCount} / {projectTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">tâches terminées</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Brouillons de contenu</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {projectDrafts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">à vérifier avant publication</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Échéances calendrier</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-amber-300">
            {upcomingCalendar.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">créneaux à venir</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Voix de marque active</div>
          <div className="font-display mt-2 truncate text-lg font-semibold text-white">
            {activeVoice?.voiceName || 'Standard'}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('studio', 'brand_voice')}
            className="mt-1 text-xs font-medium text-sky-400 hover:text-sky-300 hover:underline"
          >
            Configurer dans le Studio →
          </button>
        </div>
      </div>

      {/* Quick Idea Capture Bar */}
      <form
        onSubmit={(e) => void handleQuickIdea(e)}
        className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-4 sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 shrink-0">
          <Lightbulb className="h-4 w-4 text-amber-300" aria-hidden="true" />
          Capture d’idée rapide :
        </div>
        <input
          type="text"
          maxLength={150}
          value={quickIdea}
          onChange={(e) => {
            setQuickIdea(e.target.value);
            setIdeaSavedNotice(null);
          }}
          placeholder="Notez une idée de post ou de vidéo à travailler plus tard dans le Studio..."
          className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!quickIdea.trim()}
          className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          Sauver en brouillon
        </button>
        {ideaSavedNotice && <span className="text-xs text-sky-300">{ideaSavedNotice}</span>}
      </form>

      {/* Main Split: Roadmap Tasks + Positioning/Phases/Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Roadmap Column */}
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-base font-semibold text-white">
                Prochaines étapes
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAiPanelOpen((v) => !v);
                  setAiNotice(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  aiPanelOpen
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-amber-500/40 bg-[#111A2E] text-amber-300 hover:border-amber-400 hover:bg-amber-500/10'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Assistant IA
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#111A2E] p-1">
                <button
                  type="button"
                  onClick={() => setTaskView('list')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    taskView === 'list' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Liste
                </button>
                <button
                  type="button"
                  onClick={() => setTaskView('kanban')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    taskView === 'kanban' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kanban
                </button>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#111A2E] p-1">
                {(['all', 'haute', 'moyenne', 'basse'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPriorityFilter(lvl)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      priorityFilter === lvl
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl === 'all' ? 'Toutes' : lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {aiNotice && !aiPanelOpen && (
            <div className="mt-3 rounded-lg border border-sky-800/60 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
              {aiNotice}
            </div>
          )}

          {aiPanelOpen && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-[#0F172A] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Générer ou décomposer des tâches avec l’IA
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Laissez le champ vide pour analyser vos tâches actuelles, ou décrivez un objectif précis à découper.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  maxLength={300}
                  value={aiFocusPrompt}
                  onChange={(e) => setAiFocusPrompt(e.target.value)}
                  placeholder="Ex. : Préparer mes 3 premières vidéos TikTok et relances WhatsApp..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateAiTasks()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E5B85B] px-3.5 py-2 text-xs font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Suggérer 4 tâches
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {AI_TASK_FOCUS_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setAiFocusPrompt(chip)}
                    className="rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-400 hover:text-white"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {aiNotice && (
                <div className="rounded-lg border border-sky-800/60 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
                  {aiNotice}
                </div>
              )}

              {aiFallbackNote && (
                <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200">
                  {aiFallbackNote}
                </div>
              )}

              {aiTasksResult && (
                <div className="space-y-3 border-t border-slate-800 pt-3">
                  <p className="text-xs leading-relaxed text-slate-200">{aiTasksResult.summary}</p>
                  <div className="space-y-2">
                    {aiTasksResult.tasks.map((task, idx) => {
                      const checked = Boolean(aiSelected[idx]);
                      return (
                        <div
                          key={idx}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                            checked
                              ? 'border-sky-500/40 bg-[#111A2E]'
                              : 'border-slate-800 bg-[#0B1120] opacity-65'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setAiSelected((prev) => ({ ...prev, [idx]: e.target.checked }))
                            }
                            aria-label={`Sélectionner ${task.title}`}
                            className="mt-1 h-4 w-4 accent-[#38BDF8]"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-xs font-semibold text-white">{task.title}</div>
                            {task.description && (
                              <p className="text-[11px] leading-relaxed text-slate-300">
                                {task.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>{task.phase}</span>
                              <span aria-hidden="true">·</span>
                              <select
                                value={task.priority}
                                aria-label={`Priorité de ${task.title}`}
                                onChange={(e) => {
                                  const next = e.target.value as TaskPriority;
                                  setAiTasksResult((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          tasks: prev.tasks.map((item, i) =>
                                            i === idx ? { ...item, priority: next } : item,
                                          ),
                                        }
                                      : prev,
                                  );
                                }}
                                className="rounded border border-slate-700 bg-[#0B1120] px-1.5 py-0.5 text-[11px] text-slate-200 focus:border-sky-400 focus:outline-none"
                              >
                                <option value="haute">Priorité haute</option>
                                <option value="moyenne">Priorité moyenne</option>
                                <option value="basse">Priorité basse</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-400">{aiTasksResult.disclaimer}</span>
                    <button
                      type="button"
                      disabled={
                        aiSaving ||
                        aiTasksResult.tasks.filter((_, idx) => aiSelected[idx]).length === 0
                      }
                      onClick={() => void handleAddSelectedAiTasks()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {aiSaving
                        ? 'Ajout...'
                        : `Ajouter la sélection (${aiTasksResult.tasks.filter((_, idx) => aiSelected[idx]).length})`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {filteredTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Aucune tâche dans cette vue. Ajoutez une action concrète ci-dessous.
            </p>
          ) : taskView === 'kanban' ? (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {([
                { status: 'todo' as TaskStatus, label: 'À faire' },
                { status: 'in_progress' as TaskStatus, label: 'En cours' },
                { status: 'done' as TaskStatus, label: 'Terminée' },
              ]).map((col) => {
                const colTasks = filteredTasks.filter((t) => t.status === col.status);
                return (
                  <div
                    key={col.status}
                    className="rounded-lg border border-slate-800 bg-[#0F172A]/80 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                      <span>{col.label}</span>
                      <span className="font-mono-tabular text-slate-500">{colTasks.length}</span>
                    </div>
                    {colTasks.map((task) => {
                      const nextStatus: TaskStatus =
                        task.status === 'todo'
                          ? 'in_progress'
                          : task.status === 'in_progress'
                          ? 'done'
                          : 'todo';
                      return (
                        <div
                          key={task.id}
                          className="rounded-lg border border-slate-800 bg-[#111A2E] p-3 space-y-2"
                        >
                          <div className="text-xs font-semibold text-white">{task.title}</div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>{task.phase}</span>
                            <button
                              type="button"
                              onClick={() => void onUpdateTaskStatus(task.id, nextStatus)}
                              className="font-semibold text-sky-400 hover:text-sky-300 hover:underline"
                            >
                              Avancer →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-800/80">
              {filteredTasks.map((task) => {
                const nextStatus: TaskStatus =
                  task.status === 'todo'
                    ? 'in_progress'
                    : task.status === 'in_progress'
                    ? 'done'
                    : 'todo';
                return (
                  <div key={task.id} className="flex items-start justify-between gap-3 py-3.5">
                    <button
                      type="button"
                      onClick={() => void onUpdateTaskStatus(task.id, nextStatus)}
                      className="mt-0.5 text-slate-400 hover:text-sky-400 shrink-0"
                      aria-label={`Changer le statut de ${task.title}`}
                    >
                      {task.status === 'done' ? (
                        <CheckCircle2 className="h-5 w-5 text-sky-400" />
                      ) : task.status === 'in_progress' ? (
                        <Clock className="h-5 w-5 text-amber-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-600" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium ${
                          task.status === 'done' ? 'text-slate-500 line-through' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </div>
                      {task.description && (
                        <p className="mt-1 text-xs text-slate-400">{task.description}</p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{task.phase}</span>
                        <span aria-hidden="true">·</span>
                        <span>Priorité {task.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-300">
                          {task.status === 'done'
                            ? 'Terminée'
                            : task.status === 'in_progress'
                            ? 'En cours'
                            : 'À faire'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteTask(task.id)}
                      aria-label="Supprimer la tâche"
                      className="rounded p-1 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(e) => void handleAdd(e)}
            className="mt-4 flex flex-col gap-2 border-t border-slate-800 pt-4 sm:flex-row"
          >
            <input
              type="text"
              maxLength={180}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ajouter une étape concrète..."
              className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              aria-label="Priorité"
              className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
            >
              <option value="haute">Haute</option>
              <option value="moyenne">Moyenne</option>
              <option value="basse">Basse</option>
            </select>
            <button
              type="submit"
              disabled={submitting || !newTitle.trim()}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Ajouter
            </button>
          </form>
        </div>

        {/* Right Column: Phase Progress + Positioning + Calendar */}
        <div className="space-y-6 lg:col-span-5">
          {phaseBreakdown.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-white">
                Progression par phase
              </h2>
              <div className="space-y-2.5">
                {phaseBreakdown.map(([phase, counts]) => {
                  const pct = Math.round((counts.done / counts.total) * 100);
                  return (
                    <div key={phase} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">{phase}</span>
                        <span className="font-mono-tabular text-slate-400">
                          {counts.done}/{counts.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
                        <div
                          className="h-full bg-[#38BDF8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
            <h2 className="font-display text-base font-semibold text-white">
              Positionnement du projet
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-400">Public cible</dt>
                <dd className="mt-0.5 text-slate-200">{activeProject.targetAudience}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Problème traité</dt>
                <dd className="mt-0.5 text-slate-200">{activeProject.problemToSolve}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Offre envisagée</dt>
                <dd className="mt-0.5 text-slate-200">{activeProject.offerSummary}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Objectif court terme</dt>
                <dd className="mt-0.5 text-slate-200">{activeProject.shortTermGoal}</dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => onNavigate('studio', 'writer')}
                className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Créer un contenu lié
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
              >
                Voir les analyses
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Calendrier à venir
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                Tout voir →
              </button>
            </div>

            {upcomingCalendar.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                Aucune publication planifiée pour ce projet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800/80">
                {upcomingCalendar.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">
                        {entry.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                        <CalendarDays className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span className="font-mono-tabular">
                          {entry.scheduledDate} · {entry.scheduledTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.channel}</span>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-amber-300 shrink-0">
                      {entry.status === 'programmee'
                        ? 'Programmée'
                        : entry.status === 'echec'
                        ? 'Échec'
                        : 'Brouillon'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
