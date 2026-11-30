import {
  BarChart3,
  CalendarDays,
  Compass,
  FileEdit,
  Film,
  Home,
  LayoutDashboard,
  Search,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import type { AppPage, BusinessProject, StudioTab } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: AppPage, studioTab?: StudioTab) => void;
  projects: BusinessProject[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
}

interface CommandAction {
  id: string;
  label: string;
  group: string;
  keywords: string;
  Icon: React.FC<{ className?: string }>;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  projects,
  activeProjectId,
  onSelectProject,
}) => {
  const [queryText, setQueryText] = useState('');

  useEffect(() => {
    if (open) setQueryText('');
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const base: CommandAction[] = [
      {
        id: 'go_home',
        label: 'Accueil et moteur 3D',
        group: 'Navigation',
        keywords: 'accueil home landing',
        Icon: Home,
        run: () => onNavigate('home'),
      },
      {
        id: 'go_workspace',
        label: 'Mon espace & feuille de route',
        group: 'Navigation',
        keywords: 'espace workspace kanban taches',
        Icon: LayoutDashboard,
        run: () => onNavigate('workspace'),
      },
      {
        id: 'go_onboarding',
        label: 'Créer un nouveau business / Architecte d’offre',
        group: 'Création',
        keywords: 'creer business plan offre onboarding',
        Icon: Compass,
        run: () => onNavigate('onboarding'),
      },
      {
        id: 'go_studio_writer',
        label: 'Studio IA · Rédacteur & Aperçu réseau',
        group: 'Studio IA',
        keywords: 'studio texte brouillon linkedin instagram tiktok whatsapp facebook threads',
        Icon: FileEdit,
        run: () => onNavigate('studio', 'writer'),
      },
      {
        id: 'go_studio_video',
        label: 'Studio IA · Générateur Vidéo Direct (WebM)',
        group: 'Studio IA',
        keywords: 'video tiktok reels shorts youtube miniature webm',
        Icon: Film,
        run: () => onNavigate('studio', 'video'),
      },
      {
        id: 'go_studio_repurpose',
        label: 'Studio IA · Recycleur 1 → 6 formats',
        group: 'Studio IA',
        keywords: 'recycler transformer thread whatsapp tiktok newsletter carrousel',
        Icon: FileEdit,
        run: () => onNavigate('studio', 'repurpose'),
      },
      {
        id: 'go_studio_hooks',
        label: 'Studio IA · Accroches & Carrousels 6 slides',
        group: 'Studio IA',
        keywords: 'hooks accroches carrousel slides',
        Icon: FileEdit,
        run: () => onNavigate('studio', 'hooks'),
      },
      {
        id: 'go_studio_brand',
        label: 'Studio IA · Voix de Marque (Brand DNA)',
        group: 'Studio IA',
        keywords: 'voix marque brand voice persona ton',
        Icon: FileEdit,
        run: () => onNavigate('studio', 'brand_voice'),
      },
      {
        id: 'go_calendar',
        label: 'Calendrier éditorial & Heatmap créneaux',
        group: 'Organisation',
        keywords: 'calendrier planning heatmap horaires csv',
        Icon: CalendarDays,
        run: () => onNavigate('calendar'),
      },
      {
        id: 'go_social',
        label: 'Réseaux sociaux, TikTok, WhatsApp & Prospects',
        group: 'Organisation',
        keywords: 'reseaux oauth tiktok whatsapp facebook threads pinterest telegram prospects leads crm',
        Icon: Share2,
        run: () => onNavigate('social'),
      },
      {
        id: 'go_analytics',
        label: 'Analyses & Recommandations actionnables',
        group: 'Pilotage',
        keywords: 'analyses graphiques performance statistiques',
        Icon: BarChart3,
        run: () => onNavigate('analytics'),
      },
      {
        id: 'go_settings',
        label: 'Profil, préférences et confidentialité',
        group: 'Paramètres',
        keywords: 'parametres profil export donnees compte',
        Icon: Settings,
        run: () => onNavigate('settings'),
      },
    ];

    const projectSwitchers: CommandAction[] = projects
      .filter((p) => p.id !== activeProjectId)
      .map((p) => ({
        id: `proj_${p.id}`,
        label: `Basculer vers le projet : ${p.title}`,
        group: 'Projets',
        keywords: `projet switch ${p.title} ${p.businessType}`,
        Icon: LayoutDashboard,
        run: () => {
          onSelectProject(p.id);
          onNavigate('workspace');
        },
      }));

    return [...base, ...projectSwitchers];
  }, [projects, activeProjectId, onNavigate, onSelectProject]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q),
    );
  }, [actions, queryText]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Palette de commandes rapides"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0B1120] text-slate-100 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
          <Search className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Aller vers une page, lancer le Studio Vidéo ou changer de projet..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la palette"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70 p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Aucune action trouvée pour « {queryText} ».
            </div>
          ) : (
            filtered.map((action) => {
              const Icon = action.Icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    action.run();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-[#111A2E]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium text-slate-100">{action.label}</span>
                  </span>
                  <span className="text-xs text-slate-400 shrink-0">{action.group}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-[11px] text-slate-400">
          <span>Navigation clavier rapide</span>
          <span className="font-mono-tabular">Échap pour fermer · Ctrl/Cmd + K</span>
        </div>
      </div>
    </div>
  );
};
