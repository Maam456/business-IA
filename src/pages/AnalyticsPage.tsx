import { Check, Download, FilePlus2, Info, ListPlus, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { requestMetricsAnalysis } from '../lib/aiClient';
import { DEMO_ANALYTICS } from '../lib/demoData';
import type {
  AiAnalysisResult,
  BusinessProject,
  SocialChannel,
  SocialIntegrationStatus,
  TaskPriority,
} from '../types';

interface AnalyticsPageProps {
  aiConfigured: boolean;
  projects: BusinessProject[];
  integrations: SocialIntegrationStatus[];
  onCreateTaskFromAnalytics: (
    title: string,
    description: string,
    priority: TaskPriority,
  ) => Promise<void>;
  onCreateDraftFromAnalytics: (title: string, body: string) => Promise<void>;
}

const CHANNEL_LABELS: Record<SocialChannel, string> = {
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp Business',
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  x: 'X',
  threads: 'Threads',
  pinterest: 'Pinterest',
  telegram: 'Telegram',
  newsletter: 'Newsletter',
};

const FORMAT_BENCHMARKS = [
  {
    format: 'Vidéo courte (TikTok / Reels / Shorts 9:16)',
    samples: 4,
    avgReach: 940,
    avgClicks: 48,
    note: 'Fort levier de découverte pour résumer une méthode en 15 à 45 secondes.',
  },
  {
    format: 'Carrousel éducatif (6 slides)',
    samples: 3,
    avgReach: 740,
    avgClicks: 46,
    note: 'Taux d’enregistrement élevé sur LinkedIn et Instagram.',
  },
  {
    format: 'Publication retour terrain',
    samples: 5,
    avgReach: 810,
    avgClicks: 52,
    note: 'Suscite le plus de réponses qualifiées en commentaires.',
  },
  {
    format: 'Diffusion WhatsApp Business / Newsletter',
    samples: 2,
    avgReach: 290,
    avgClicks: 51,
    note: 'Audience plus restreinte et volontaire (opt-in), mais meilleur taux de réponse directe.',
  },
];

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  aiConfigured,
  projects,
  integrations,
  onCreateTaskFromAnalytics,
  onCreateDraftFromAnalytics,
}) => {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | SocialChannel>('all');

  const [loadingAi, setLoadingAi] = useState(false);
  const [aiResult, setAiResult] = useState<AiAnalysisResult | null>(null);
  const [isAiDemo, setIsAiDemo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionedRecs, setActionedRecs] = useState<Record<string, string>>({});

  const hasLiveSocial = integrations.some((i) => i.configured);

  const filteredPoints = useMemo(() => {
    const periodMultiplier = period === '7d' ? 0.35 : period === '30d' ? 1 : 2.2;
    return DEMO_ANALYTICS.filter((pt) => {
      if (projectFilter !== 'all' && pt.projectId !== projectFilter) return false;
      if (channelFilter !== 'all' && pt.channel !== channelFilter) return false;
      return true;
    }).map((pt) => ({
      ...pt,
      publications: Math.max(1, Math.round(pt.publications * periodMultiplier)),
      reach: Math.round(pt.reach * periodMultiplier),
      clicks: Math.round(pt.clicks * periodMultiplier),
      interactions: Math.round(pt.interactions * periodMultiplier),
    }));
  }, [period, projectFilter, channelFilter]);

  const totals = useMemo(() => {
    return filteredPoints.reduce(
      (acc, cur) => ({
        publications: acc.publications + cur.publications,
        reach: acc.reach + cur.reach,
        clicks: acc.clicks + cur.clicks,
        interactions: acc.interactions + cur.interactions,
      }),
      { publications: 0, reach: 0, clicks: 0, interactions: 0 },
    );
  }, [filteredPoints]);

  const channelBreakdown = useMemo(() => {
    const map = new Map<
      SocialChannel,
      { channel: SocialChannel; reach: number; engagement: number; pubs: number }
    >();
    for (const pt of filteredPoints) {
      const prev = map.get(pt.channel) ?? {
        channel: pt.channel,
        reach: 0,
        engagement: 0,
        pubs: 0,
      };
      prev.reach += pt.reach;
      prev.engagement += pt.clicks + pt.interactions;
      prev.pubs += pt.publications;
      map.set(pt.channel, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.reach - a.reach);
  }, [filteredPoints]);

  const maxReach = Math.max(1, ...filteredPoints.map((p) => p.reach));
  const maxChannelReach = Math.max(1, ...channelBreakdown.map((c) => c.reach));
  const indicativeCtr =
    totals.reach > 0 ? ((totals.clicks / totals.reach) * 100).toFixed(1) : '0.0';

  const handleAnalyze = async () => {
    setErrorMsg(null);
    setLoadingAi(true);
    try {
      const selectedProj =
        projects.find((p) => p.id === projectFilter)?.title ?? 'Tous les projets';
      const seriesSummary = filteredPoints
        .map(
          (p) =>
            `${p.dateLabel} (${p.channel}) : ${p.publications} pub., ${p.reach} portée, ${p.clicks} clics, ${p.interactions} interactions`,
        )
        .join(' | ');
      const res = await requestMetricsAnalysis(
        {
          periodLabel:
            period === '7d'
              ? '7 derniers jours'
              : period === '30d'
              ? '30 derniers jours'
              : '90 derniers jours',
          channelFilter: channelFilter === 'all' ? 'Tous les canaux' : channelFilter,
          projectTitle: selectedProj,
          isDemoData: !hasLiveSocial,
          totals,
          seriesSummary,
        },
        aiConfigured,
      );
      setIsAiDemo(res.isDemo);
      setAiResult(res.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'analyse.");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Période', 'Canal', 'Publications', 'Portée', 'Clics', 'Interactions', 'Source'];
    const rows = filteredPoints.map((p) => [
      p.dateLabel,
      CHANNEL_LABELS[p.channel],
      String(p.publications),
      String(p.reach),
      String(p.clicks),
      String(p.interactions),
      p.isDemo ? 'Démonstration' : 'Connecté',
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows].map((r) => r.map((c) => escapeCsvCell(c)).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analyses-business-ia-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const triggerTaskFromRec = async (
    idx: number,
    title: string,
    action: string,
    effort: 'faible' | 'moyen' | 'eleve',
  ) => {
    const priority: TaskPriority = effort === 'faible' ? 'haute' : 'moyenne';
    await onCreateTaskFromAnalytics(title, action, priority);
    setActionedRecs((prev) => ({ ...prev, [`task_${idx}`]: 'Tâche ajoutée à votre espace' }));
  };

  const triggerDraftFromRec = async (idx: number, title: string, action: string) => {
    await onCreateDraftFromAnalytics(title, action);
    setActionedRecs((prev) => ({ ...prev, [`draft_${idx}`]: 'Brouillon créé dans le Studio' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-sky-400">
            Analyses · Source : {hasLiveSocial ? 'API sociales connectées' : 'Données de démonstration Business IA'} · Mis à jour le 29/11/2026
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            Indicateurs et pistes d’amélioration
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredPoints.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={loadingAi || filteredPoints.length === 0}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-4 py-2 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {loadingAi ? 'Analyse en cours...' : 'Analyser avec l’assistant IA'}
          </button>
        </div>
      </div>

      {/* Explicit Demo Data Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-4 text-xs leading-relaxed text-slate-300">
        <Info className="mt-0.5 h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
        <div>
          <strong className="text-white">Distinction données réelles / démonstration :</strong> aucune API sociale officielle n’étant reliée pour le moment, les chiffres affichés ci-dessous sont des <strong className="text-amber-300">exemples de démonstration</strong> destinés à illustrer la lecture des tendances. Aucune performance commerciale n’est garantie.
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
          {([
            { id: '7d', label: '7 jours' },
            { id: '30d', label: '30 jours' },
            { id: '90d', label: '90 jours' },
          ] as const).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                period === p.id ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filtrer par projet"
          className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
        >
          <option value="all">Tous les projets</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as 'all' | SocialChannel)}
          aria-label="Filtrer par canal"
          className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
        >
          <option value="all">Tous les canaux</option>
          {(Object.keys(CHANNEL_LABELS) as SocialChannel[]).map((ch) => (
            <option key={ch} value={ch}>
              {CHANNEL_LABELS[ch]}
            </option>
          ))}
        </select>
      </div>

      {/* Tabular KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Publications (Démo)</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {totals.publications}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Portée estimée (Démo)</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {totals.reach.toLocaleString('fr-FR')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Clics (Démo)</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {totals.clicks.toLocaleString('fr-FR')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Interactions (Démo)</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-white">
            {totals.interactions.toLocaleString('fr-FR')}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-800 bg-[#0B1120] p-5 lg:col-span-1">
          <div className="text-xs text-slate-400">Taux de clic (Démo)</div>
          <div className="font-mono-tabular mt-2 text-2xl font-semibold text-amber-300">
            {indicativeCtr} %
          </div>
        </div>
      </div>

      {/* Two-Column Analytics Visuals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-white">
              Évolution de la portée et des interactions (exemple)
            </h2>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#38BDF8]" aria-hidden="true" />
                Portée
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E5B85B]" aria-hidden="true" />
                Clics + Interactions
              </span>
            </div>
          </div>

          {filteredPoints.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              Aucune donnée disponible pour cette combinaison de filtres.
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              {filteredPoints.map((pt, idx) => {
                const reachPct = Math.round((pt.reach / maxReach) * 100);
                const engagePct = Math.min(
                  100,
                  Math.round(((pt.clicks + pt.interactions) / Math.max(1, maxReach * 0.2)) * 100),
                );
                return (
                  <div key={idx} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 sm:col-span-3 truncate text-slate-200">
                      <span className="font-mono-tabular font-medium">{pt.dateLabel}</span>{' '}
                      <span className="text-slate-400">· {pt.channel}</span>
                    </div>
                    <div className="col-span-6 sm:col-span-7 space-y-1">
                      <div className="h-2.5 w-full overflow-hidden rounded bg-[#1E293B]">
                        <div
                          className="h-full rounded bg-[#38BDF8]"
                          style={{ width: `${reachPct}%` }}
                        />
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded bg-[#1E293B]">
                        <div
                          className="h-full rounded bg-[#E5B85B]"
                          style={{ width: `${engagePct}%` }}
                        />
                      </div>
                    </div>
                    <div className="font-mono-tabular col-span-2 text-right text-slate-300">
                      {pt.reach} / {pt.clicks + pt.interactions}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SVG Comparative Chart by Channel */}
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-white">
            Comparatif par canal (Démo)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Répartition de la portée cumulée et de l’engagement sur la période sélectionnée.
          </p>

          {channelBreakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">Aucune donnée.</p>
          ) : (
            <div className="mt-5">
              <svg
                viewBox={`0 0 360 ${channelBreakdown.length * 52 + 12}`}
                className="w-full"
                role="img"
                aria-label="Graphique comparatif de portée par canal"
              >
                {channelBreakdown.map((item, i) => {
                  const y = i * 52 + 8;
                  const barW = Math.max(8, Math.round((item.reach / maxChannelReach) * 210));
                  const engW = Math.max(4, Math.round((item.engagement / maxChannelReach) * 210 * 3));
                  return (
                    <g key={item.channel}>
                      <text
                        x="0"
                        y={y + 13}
                        fill="#F8FAFC"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {CHANNEL_LABELS[item.channel]}
                      </text>
                      <text
                        x="356"
                        y={y + 13}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {item.reach.toLocaleString('fr-FR')} vues · {item.engagement} act.
                      </text>
                      <rect x="0" y={y + 20} width="356" height="8" rx="4" fill="#1E293B" />
                      <rect x="0" y={y + 20} width={barW} height="8" rx="4" fill="#38BDF8" />
                      <rect x="0" y={y + 31} width="356" height="5" rx="2.5" fill="#1E293B" />
                      <rect
                        x="0"
                        y={y + 31}
                        width={Math.min(356, engW)}
                        height="5"
                        rx="2.5"
                        fill="#E5B85B"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Format Performance Matrix */}
      <section className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Matrice comparative par format de contenu (exemple illustratif)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Comparez l’effort éditorial entre vidéos courtes, carrousels, posts écrits et newsletters.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#111A2E] font-semibold text-slate-300">
              <tr>
                <th className="px-3 py-2.5">Format</th>
                <th className="px-3 py-2.5">Échantillons</th>
                <th className="px-3 py-2.5">Portée moy.</th>
                <th className="px-3 py-2.5">Clics moy.</th>
                <th className="px-3 py-2.5">Observation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              {FORMAT_BENCHMARKS.map((row) => (
                <tr key={row.format} className="hover:bg-[#111A2E]/60">
                  <td className="px-3 py-3 font-semibold text-white">{row.format}</td>
                  <td className="font-mono-tabular px-3 py-3">{row.samples}</td>
                  <td className="font-mono-tabular px-3 py-3">{row.avgReach}</td>
                  <td className="font-mono-tabular px-3 py-3 text-amber-300 font-semibold">
                    {row.avgClicks}
                  </td>
                  <td className="px-3 py-3 text-slate-400">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {/* AI Recommendations Panel with Closed-Loop Actions */}
      {aiResult && (
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h2 className="font-display text-base font-semibold text-white">
              Synthèse et pistes actionnables
            </h2>
            <span className="text-xs text-sky-400">
              {isAiDemo ? 'Mode démonstration IA' : 'Analyse assistant IA'}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{aiResult.summary}</p>

          <div>
            <div className="text-xs font-semibold text-slate-400">Observations</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              {aiResult.observations.map((obs, idx) => (
                <li key={idx}>{obs}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {aiResult.recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#111A2E] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-white">{rec.title}</div>
                    <span className="text-xs text-amber-300">Effort : {rec.effort}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{rec.action}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    <strong className="text-slate-200">Pourquoi utile :</strong> {rec.whyUseful}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    disabled={Boolean(actionedRecs[`task_${idx}`])}
                    onClick={() => void triggerTaskFromRec(idx, rec.title, rec.action, rec.effort)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white disabled:opacity-60"
                  >
                    {actionedRecs[`task_${idx}`] ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                        Tâche ajoutée
                      </>
                    ) : (
                      <>
                        <ListPlus className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        Transformer en tâche
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(actionedRecs[`draft_${idx}`])}
                    onClick={() => void triggerDraftFromRec(idx, rec.title, rec.action)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    {actionedRecs[`draft_${idx}`] ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                        Brouillon créé
                      </>
                    ) : (
                      <>
                        <FilePlus2 className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
                        Créer un brouillon
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-3 text-xs text-amber-200">
            {aiResult.disclaimer}
          </div>
        </div>
      )}
    </div>
  );
};
