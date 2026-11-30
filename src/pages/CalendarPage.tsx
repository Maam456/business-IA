import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  Flame,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  BusinessProject,
  CalendarEntry,
  CalendarStatus,
  SocialChannel,
  SocialIntegrationStatus,
} from '../types';

interface CalendarPageProps {
  activeProject: BusinessProject | null;
  entries: CalendarEntry[];
  integrations: SocialIntegrationStatus[];
  onCreateEntry: (
    entry: Omit<CalendarEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateStatus: (entryId: string, status: CalendarStatus) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
}

const STATUS_META: Record<
  CalendarStatus,
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  brouillon: { label: 'Brouillon', colorClass: 'text-slate-300', Icon: FileEdit },
  programmee: { label: 'Programmée', colorClass: 'text-sky-400', Icon: Clock },
  publiee: { label: 'Publiée', colorClass: 'text-amber-300', Icon: CheckCircle2 },
  echec: { label: 'Échec', colorClass: 'text-red-400', Icon: AlertTriangle },
};

const CHANNEL_LABELS: Record<SocialChannel, string> = {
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
};

const WEEK_DAYS = [
  { label: 'Lun', offset: 1 },
  { label: 'Mar', offset: 2 },
  { label: 'Mer', offset: 3 },
  { label: 'Jeu', offset: 4 },
  { label: 'Ven', offset: 5 },
  { label: 'Sam', offset: 6 },
  { label: 'Dim', offset: 0 },
];

const TIME_SLOTS = ['08:30', '12:15', '17:30', '20:00'];

// Indicative editorial engagement matrix per channel (1 = standard, 2 = good, 3 = recommended slot)
const CHANNEL_HEATMAP: Record<SocialChannel, number[][]> = {
  linkedin: [
    [2, 2, 1, 1],
    [3, 3, 2, 1],
    [3, 2, 2, 1],
    [3, 3, 2, 1],
    [2, 2, 1, 1],
    [1, 1, 1, 1],
    [1, 1, 2, 1],
  ],
  instagram: [
    [1, 2, 3, 2],
    [2, 3, 3, 2],
    [2, 2, 3, 3],
    [2, 3, 3, 2],
    [1, 2, 3, 2],
    [2, 2, 2, 2],
    [2, 2, 3, 3],
  ],
  x: [
    [2, 3, 2, 1],
    [3, 3, 2, 2],
    [2, 3, 2, 1],
    [3, 3, 2, 2],
    [2, 2, 2, 1],
    [1, 2, 1, 2],
    [1, 2, 2, 2],
  ],
  youtube: [
    [1, 1, 2, 3],
    [1, 2, 3, 3],
    [1, 2, 3, 3],
    [1, 2, 3, 3],
    [1, 2, 3, 2],
    [2, 3, 2, 2],
    [2, 3, 3, 2],
  ],
  newsletter: [
    [2, 1, 1, 1],
    [3, 2, 1, 1],
    [3, 2, 1, 1],
    [3, 2, 1, 1],
    [2, 1, 1, 1],
    [1, 1, 1, 1],
    [2, 1, 2, 1],
  ],
  tiktok: [
    [1, 2, 3, 3],
    [1, 2, 3, 3],
    [2, 2, 3, 3],
    [1, 2, 3, 3],
    [1, 2, 3, 2],
    [2, 3, 3, 3],
    [2, 3, 3, 3],
  ],
  whatsapp: [
    [3, 2, 2, 1],
    [3, 3, 2, 1],
    [3, 2, 2, 1],
    [3, 3, 2, 1],
    [2, 2, 1, 1],
    [2, 1, 1, 1],
    [1, 1, 1, 1],
  ],
  facebook: [
    [2, 3, 2, 1],
    [2, 3, 2, 2],
    [2, 3, 3, 2],
    [2, 3, 2, 2],
    [2, 2, 2, 1],
    [2, 2, 2, 2],
    [1, 2, 2, 2],
  ],
  threads: [
    [2, 3, 2, 2],
    [3, 3, 2, 2],
    [2, 3, 3, 2],
    [3, 3, 2, 2],
    [2, 2, 2, 1],
    [2, 2, 2, 2],
    [1, 2, 3, 2],
  ],
  pinterest: [
    [1, 2, 2, 3],
    [1, 2, 2, 3],
    [1, 2, 3, 3],
    [1, 2, 2, 3],
    [2, 2, 3, 2],
    [2, 3, 3, 3],
    [2, 3, 3, 3],
  ],
  telegram: [
    [3, 2, 2, 1],
    [3, 3, 2, 2],
    [3, 2, 2, 1],
    [3, 3, 2, 2],
    [2, 2, 2, 1],
    [2, 2, 1, 1],
    [1, 2, 2, 1],
  ],
};

function getNextDateForWeekday(targetDayJs: number): string {
  const now = new Date();
  const diff = (targetDayJs - now.getDay() + 7) % 7 || 7;
  const next = new Date(now);
  next.setDate(now.getDate() + diff);
  return next.toISOString().slice(0, 10);
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({
  activeProject,
  entries,
  integrations,
  onCreateEntry,
  onUpdateStatus,
  onDeleteEntry,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'week'>('list');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [heatmapChannel, setHeatmapChannel] = useState<SocialChannel>('linkedin');
  const [channelFilter, setChannelFilter] = useState<'all' | SocialChannel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CalendarStatus>('all');

  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<SocialChannel>('linkedin');
  const [scheduledDate, setScheduledDate] = useState('2026-12-05');
  const [scheduledTime, setScheduledTime] = useState('09:30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (channelFilter !== 'all' && entry.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      return true;
    });
  }, [entries, channelFilter, statusFilter]);

  const anyOfficialConnected = integrations.some((i) => i.configured);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const targetIntegration = integrations.find((i) => i.id === channel);
      await onCreateEntry({
        projectId: activeProject?.id || 'demo_proj_atelier',
        draftId: '',
        title: title.trim(),
        channel,
        scheduledDate,
        scheduledTime,
        notes: notes.trim(),
        status: 'brouillon',
        isDemoChannel: !targetIntegration?.configured,
      });
      setTitle('');
      setNotes('');
      setSlotNotice('Publication ajoutée au calendrier à l’état brouillon.');
    } finally {
      setSaving(false);
    }
  };

  const handlePickHeatmapSlot = (dayIndex: number, slotTime: string) => {
    const dayMeta = WEEK_DAYS[dayIndex];
    const nextDate = getNextDateForWeekday(dayMeta.offset);
    setChannel(heatmapChannel);
    setScheduledDate(nextDate);
    setScheduledTime(slotTime);
    setSlotNotice(
      `Créneau sélectionné : ${CHANNEL_LABELS[heatmapChannel]} · ${dayMeta.label} ${nextDate} à ${slotTime}. Saisissez le titre ci-dessous pour enregistrer.`,
    );
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Heure', 'Canal', 'Titre', 'Statut', 'Mode', 'Notes'];
    const rows = filtered.map((e) => [
      e.scheduledDate,
      e.scheduledTime,
      CHANNEL_LABELS[e.channel],
      e.title,
      STATUS_META[e.status].label,
      e.isDemoChannel ? 'Planification locale / Démo' : 'OAuth actif',
      e.notes,
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows].map((row) => row.map((c) => escapeCsvCell(String(c))).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `calendrier-business-ia-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Group entries by date for grid view
  const groupedByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const item of filtered) {
      const list = map.get(item.scheduledDate) ?? [];
      list.push(item);
      map.set(item.scheduledDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  // Group entries by weekday (Mon -> Sun) for week board view
  const groupedByWeekday = useMemo(() => {
    const cols: Array<{ label: string; items: CalendarEntry[] }> = WEEK_DAYS.map((d) => ({
      label: d.label,
      items: [],
    }));
    for (const item of filtered) {
      const parsed = new Date(`${item.scheduledDate}T12:00:00`);
      if (Number.isNaN(parsed.getTime())) continue;
      const jsDay = parsed.getDay();
      const idx = jsDay === 0 ? 6 : jsDay - 1;
      cols[idx].items.push(item);
    }
    return cols;
  }, [filtered]);

  const heatmapMatrix = CHANNEL_HEATMAP[heatmapChannel];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-sky-400">Calendrier éditorial & cadence</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            Planifier par date et par canal
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'list' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'grid' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Par dates
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'week' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Semaine (7j)
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              showHeatmap
                ? 'border-sky-500/60 bg-sky-950/40 text-sky-200'
                : 'border-slate-700 bg-[#111A2E] text-slate-300 hover:border-sky-400 hover:text-white'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Meilleurs créneaux
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {!anyOfficialConnected && (
        <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-200">
          <strong>Mode planification éditoriale :</strong> aucune API sociale officielle n’est configurée sur le serveur. Vos créneaux restent sous votre contrôle en tant que brouillons ou rappels de publication ; aucune publication automatique réelle n’est envoyée sans autorisation OAuth active.
        </div>
      )}

      {/* Best Time Heatmap */}
      {showHeatmap && (
        <section className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Repères horaires par canal (cliquez un créneau pour pré-remplir)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Indices éditoriaux généraux basés sur les habitudes de lecture ; à ajuster selon les retours réels de votre audience.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(CHANNEL_LABELS) as SocialChannel[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setHeatmapChannel(ch)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    heatmapChannel === ch
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-slate-800 bg-[#111A2E] text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[520px] grid grid-cols-8 gap-1.5 text-xs">
              <div className="py-1.5 text-slate-500 font-medium">Créneau</div>
              {WEEK_DAYS.map((d) => (
                <div key={d.label} className="py-1.5 text-center font-semibold text-slate-300">
                  {d.label}
                </div>
              ))}

              {TIME_SLOTS.map((slotTime, slotIdx) => (
                <React.Fragment key={slotTime}>
                  <div className="font-mono-tabular flex items-center text-slate-400 font-medium">
                    {slotTime}
                  </div>
                  {WEEK_DAYS.map((d, dayIdx) => {
                    const level = heatmapMatrix[dayIdx][slotIdx];
                    const cellStyle =
                      level === 3
                        ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                        : level === 2
                        ? 'border border-sky-700/50 bg-sky-950 text-sky-200 hover:bg-sky-900'
                        : 'bg-[#111A2E] text-slate-400 hover:bg-slate-800';
                    const levelText = level === 3 ? 'Optimal' : level === 2 ? 'Favorable' : 'Calme';
                    return (
                      <button
                        key={`${d.label}-${slotTime}`}
                        type="button"
                        onClick={() => handlePickHeatmapSlot(dayIdx, slotTime)}
                        className={`rounded-lg py-2 text-[11px] font-medium transition-colors ${cellStyle}`}
                        title={`Planifier ${CHANNEL_LABELS[heatmapChannel]} ${d.label} à ${slotTime}`}
                      >
                        {levelText}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* New Calendar Entry Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 space-y-3"
      >
        <div className="text-sm font-semibold text-white">Ajouter une publication au calendrier</div>
        {slotNotice && (
          <div className="rounded-lg border border-sky-800/60 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
            {slotNotice}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titre ou sujet de la publication..."
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:col-span-5"
          />
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as SocialChannel)}
            aria-label="Canal"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none sm:col-span-2"
          >
            {(Object.keys(CHANNEL_LABELS) as SocialChannel[]).map((ch) => (
              <option key={ch} value={ch}>
                {CHANNEL_LABELS[ch]}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            aria-label="Date prévue"
            className="font-mono-tabular rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none sm:col-span-2"
          />
          <input
            type="time"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            aria-label="Heure prévue"
            className="font-mono-tabular rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none sm:col-span-1"
          />
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 sm:col-span-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Planifier
          </button>
        </div>
        <input
          type="text"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes ou lien vers le visuel / la vidéo WebM à préparer (optionnel)"
          className="w-full rounded-lg border border-slate-800 bg-[#111A2E] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as 'all' | SocialChannel)}
            aria-label="Filtrer par canal"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
          >
            <option value="all">Tous les canaux</option>
            {(Object.keys(CHANNEL_LABELS) as SocialChannel[]).map((ch) => (
              <option key={ch} value={ch}>
                {CHANNEL_LABELS[ch]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CalendarStatus)}
            aria-label="Filtrer par statut"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
          >
            <option value="all">Tous les statuts</option>
            <option value="brouillon">Brouillon</option>
            <option value="programmee">Programmée</option>
            <option value="publiee">Publiée</option>
            <option value="echec">Échec</option>
          </select>
        </div>
        <span className="font-mono-tabular text-xs text-slate-400">
          {filtered.length} publication(s) affichée(s)
        </span>
      </div>

      {/* Entries Display */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-10 text-center text-sm text-slate-400">
          Aucune publication ne correspond aux filtres actuels.
        </div>
      ) : viewMode === 'list' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0B1120]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-[#111A2E] text-xs font-semibold text-slate-300">
              <tr>
                <th className="px-4 py-3">Date & heure</th>
                <th className="px-4 py-3">Canal</th>
                <th className="px-4 py-3">Publication</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((entry) => {
                const meta = STATUS_META[entry.status];
                const StatusIcon = meta.Icon;
                const isPublished = entry.status === 'publiee';
                return (
                  <tr key={entry.id} className="hover:bg-[#111A2E]/60">
                    <td className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-xs text-slate-300">
                      {entry.scheduledDate} · {entry.scheduledTime}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-slate-200">
                      {CHANNEL_LABELS[entry.channel]}
                      {entry.isDemoChannel ? ' (Démo)' : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-white">{entry.title}</div>
                      {entry.notes && (
                        <div className="mt-0.5 text-xs text-slate-400">{entry.notes}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.colorClass}`}>
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!isPublished && (
                          <select
                            value={entry.status}
                            onChange={(e) =>
                              void onUpdateStatus(entry.id, e.target.value as CalendarStatus)
                            }
                            aria-label={`Changer le statut de ${entry.title}`}
                            className="rounded border border-slate-700 bg-[#111A2E] px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="brouillon">Brouillon</option>
                            <option value="programmee">Programmée</option>
                            <option value="publiee">Marquer publiée</option>
                            <option value="echec">Signaler un échec</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteEntry(entry.id)}
                          aria-label="Supprimer l'entrée"
                          className="rounded p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : viewMode === 'week' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {groupedByWeekday.map((dayCol) => (
            <div key={dayCol.label} className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs font-semibold text-slate-200">
                <span>{dayCol.label}</span>
                <span className="font-mono-tabular text-slate-500">{dayCol.items.length}</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {dayCol.items.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-slate-500">Libre</p>
                ) : (
                  dayCol.items.map((item) => {
                    const meta = STATUS_META[item.status];
                    return (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-800 bg-[#111A2E] p-2.5"
                      >
                        <div className="font-mono-tabular text-[11px] text-slate-400">
                          {item.scheduledTime} · {CHANNEL_LABELS[item.channel]}
                        </div>
                        <div className="mt-1 text-xs font-medium text-white line-clamp-2">
                          {item.title}
                        </div>
                        <div className={`mt-1.5 text-[11px] font-semibold ${meta.colorClass}`}>
                          {meta.label}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groupedByDate.map(([dateKey, items]) => (
            <div key={dateKey} className="rounded-xl border border-slate-800 bg-[#0B1120] p-4">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2.5 text-xs font-semibold text-slate-200">
                <CalendarDays className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span className="font-mono-tabular">{dateKey}</span>
              </div>
              <div className="mt-3 divide-y divide-slate-800/80">
                {items.map((item) => {
                  const meta = STATUS_META[item.status];
                  const StatusIcon = meta.Icon;
                  return (
                    <div key={item.id} className="py-2.5">
                      <div className="text-sm font-medium text-white">{item.title}</div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                        <span>
                          {item.scheduledTime} · {CHANNEL_LABELS[item.channel]}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-medium ${meta.colorClass}`}>
                          <StatusIcon className="h-3 w-3" aria-hidden="true" />
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
