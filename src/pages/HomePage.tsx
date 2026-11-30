import {
  ArrowRight,
  CheckCircle2,
  Film,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import React, { useState } from 'react';
import { GrowthEngine3D } from '../components/GrowthEngine3D';
import { PWAInstallButton } from '../components/PWAControls';
import type { AppPage, StudioTab } from '../types';

interface HomePageProps {
  onNavigate: (page: AppPage, studioTab?: StudioTab) => void;
  reducedMotion: boolean;
  isAuthenticated: boolean;
}

type ShowcaseKey = 'video' | 'studio' | 'calendar' | 'analytics';

const SHOWCASE_MODULES: Record<
  ShowcaseKey,
  {
    index: string;
    tabLabel: string;
    title: string;
    summary: string;
    highlights: string[];
    ctaLabel: string;
    targetPage: AppPage;
    studioTab?: StudioTab;
    previewHeader: string;
    previewRows: Array<{ label: string; meta: string; status: string }>;
  }
> = {
  video: {
    index: '01.',
    tabLabel: 'Studio Vidéo 3D',
    title: 'Générez et exportez vos vidéos 3D HD directement sur le site',
    summary:
      'Décrivez votre sujet pour obtenir 4 séquences rythmées, visualisez la scène 3D en direct (grille spatiale, anneaux saphir & or champagne), puis exportez votre vidéo (.webm / .mp4) et sa miniature (.png).',
    highlights: [
      'Scénarisation multi-IA avec accroche, repères chiffrés et CTA final',
      'Lecteur 3D interactif avec retouche en direct de chaque scène',
      'Option Voix-off IA (OpenAI TTS) et Fond Visuel haute définition',
    ],
    ctaLabel: 'Ouvrir le Studio Vidéo 3D',
    targetPage: 'studio',
    studioTab: 'video',
    previewHeader: 'Motion Engine 3D · 9:16 Vertical (720×1280)',
    previewRows: [
      { label: '01 · Accroche : Clarifiez votre offre en 1 phrase', meta: '0:00 → 0:04', status: 'Prête' },
      { label: '02 · Constat : L’erreur qui disperse votre prospection', meta: '0:04 → 0:08', status: 'Prête' },
      { label: '03 · Méthode : 3 vues pour préparer sa semaine', meta: '0:08 → 0:12', status: 'Prête' },
      { label: '04 · Carton final & CTA sobre', meta: '0:12 → 0:16', status: 'Export HD' },
    ],
  },
  studio: {
    index: '02.',
    tabLabel: 'Studio Texte & Voix',
    title: 'Recyclez un texte source en campagne multi-canaux complète',
    summary:
      'Rédigez avec votre Voix de Marque, prévisualisez vos publications TikTok, WhatsApp Business, LinkedIn et Instagram, ou transformez une note brute en 6 formats prêts à relire.',
    highlights: [
      'Profil Voix de Marque (tonalité, termes privilégiés et interdits)',
      'Recycleur 1 → 6 formats : LinkedIn, TikTok/Reels, WhatsApp, Thread X, Newsletter, Carrousel',
      'Compteur de lisibilité et aperçu réaliste avant publication',
    ],
    ctaLabel: 'Ouvrir le Studio IA',
    targetPage: 'studio',
    studioTab: 'writer',
    previewHeader: 'Pack multi-formats · Voix « Clarté Terrain B2B »',
    previewRows: [
      { label: 'Script TikTok / Reels · 3 vues pour suivre vos clients', meta: '30 secondes · 9:16', status: 'Prêt' },
      { label: 'Message WhatsApp Business · Invitation atelier', meta: 'Diffusion opt-in', status: 'Brouillon' },
      { label: 'Post LinkedIn · Retour terrain 3 vues', meta: '1 120 caractères', status: 'Relu' },
      { label: 'Newsletter · Édition hebdomadaire', meta: '3 min de lecture', status: 'À vérifier' },
    ],
  },
  calendar: {
    index: '03.',
    tabLabel: 'Calendrier & Heatmap',
    title: 'Planifiez aux meilleurs créneaux horaires sans surcharger votre semaine',
    summary:
      'Visualisez les plages horaires les plus propices par réseau (TikTok, Instagram, WhatsApp, LinkedIn, Facebook, YouTube…) grâce à la carte de chaleur hebdomadaire et exportez en CSV.',
    highlights: [
      'Heatmap 7 jours × 4 créneaux adaptée aux 11 canaux supportés',
      'Statuts explicites : brouillon, programmée, publiée ou échec',
      'Aucune publication automatique sans autorisation OAuth confirmée',
    ],
    ctaLabel: 'Voir le calendrier',
    targetPage: 'calendar',
    previewHeader: 'Planning éditorial · Semaine type',
    previewRows: [
      { label: 'Mardi 09:00 · LinkedIn — Pourquoi 3 outils suffisent', meta: 'Créneau optimal', status: 'Programmée' },
      { label: 'Mercredi 19:00 · TikTok — Extrait vertical 30s', meta: 'Vidéo 3D 9:16', status: 'Brouillon' },
      { label: 'Jeudi 17:30 · WhatsApp Business — Mémo client', meta: 'Diffusion ciblée', status: 'Brouillon' },
      { label: 'Vendredi 08:30 · Newsletter — Bilan terrain', meta: 'Envoi manuel', status: 'Publiée' },
    ],
  },
  analytics: {
    index: '04.',
    tabLabel: 'Analyses & Actions',
    title: 'Transformez vos observations en actions concrètes dans votre espace',
    summary:
      'Comparez vos canaux et formats (TikTok, WhatsApp, LinkedIn, carrousel, newsletter), isolez clairement les exemples de démonstration et convertissez chaque recommandation en tâche.',
    highlights: [
      'Matrice de performance par format et par réseau',
      'Distinction stricte entre données réelles OAuth et mode démo',
      'Bouton « Transformer en tâche » relié directement à Mon espace',
    ],
    ctaLabel: 'Consulter les analyses',
    targetPage: 'analytics',
    previewHeader: 'Pilotage éditorial · 30 derniers jours',
    previewRows: [
      { label: 'TikTok · Portée vidéo courte & interactions', meta: '2 720 vues · Démo', status: 'Analysé' },
      { label: 'WhatsApp Business · Taux de réponse directe', meta: '41 réponses · Démo', status: 'Démo' },
      { label: 'LinkedIn · Portée & taux de clic comparés', meta: '1 580 vues · 6,1 %', status: 'Analysé' },
      { label: 'Recommandation IA → Nouvelle tâche priorité haute', meta: '1 clic', status: 'Actionnable' },
    ],
  },
};

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  reducedMotion,
  isAuthenticated,
}) => {
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseKey>('video');
  const currentModule = SHOWCASE_MODULES[activeShowcase];

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#050811]/95 text-slate-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Business IA
          </button>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            <a href="#apercu" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Aperçu
            </a>
            <button
              type="button"
              onClick={() => onNavigate('studio', 'video')}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Studio Vidéo 3D
            </button>
            <a href="#fonctionnalites" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Fonctionnalités
            </a>
            <a href="#demarrage" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Démarrage
            </a>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Mon espace' : 'Mon espace'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('onboarding')}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              Créer mon plan
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.16),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(229,184,91,0.08),_transparent_50%)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium text-sky-400">
              Atelier stratégique 3D, Studio Vidéo HD & Calendrier · Web & PWA
            </p>
            <h1
              className="font-display mt-3 text-[clamp(2.2rem,4.1vw,3.55rem)] font-bold leading-[1.08] tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Concevez votre activité, vos vidéos 3D et votre rythme éditorial au même endroit.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              Business IA réunit la structuration d’offre, votre feuille de route priorisée, le Studio de rédaction & Voix de Marque, un générateur de vidéos 3D HD direct et le pilotage de vos canaux : TikTok, WhatsApp Business, Instagram, LinkedIn, Facebook, YouTube, X, Threads, Pinterest et Telegram.
            </p>
            <p className="mt-3 max-w-xl text-xs leading-relaxed text-slate-400">
              L’intelligence artificielle vous assiste pour planifier, rédiger, scénariser et analyser. Les résultats dépendent toujours de votre produit, de votre marché, de vos clients et de votre travail.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('onboarding')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-5 py-2.5 text-sm font-semibold text-[#050811] transition-colors hover:bg-[#F0C872] whitespace-nowrap shrink-0"
              >
                Créer mon plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('studio', 'video')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0B1120] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-sky-400 hover:text-white whitespace-nowrap shrink-0"
              >
                <Film className="h-4 w-4 text-sky-400" aria-hidden="true" />
                Générer une vidéo 3D
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <span>TikTok · WhatsApp · Instagram · LinkedIn · YouTube</span>
              <span aria-hidden="true">·</span>
              <span>Export vidéo HD & Carrousels</span>
              <span aria-hidden="true">·</span>
              <span>Zéro mot de passe social collecté</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <GrowthEngine3D forceReducedMotion={reducedMotion} />
          </div>
        </div>
      </section>

      {/* Interactive Platform Module Switcher */}
      <section id="apercu" className="border-b border-slate-800/80 bg-[#070B16] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-sky-400">Aperçu interactif de la suite</p>
              <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Chaque étape de votre présence en ligne reliée en continu
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
              {(Object.keys(SHOWCASE_MODULES) as ShowcaseKey[]).map((key) => {
                const mod = SHOWCASE_MODULES[key];
                const active = activeShowcase === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveShowcase(key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mod.index} {mod.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120] text-slate-100 lg:grid-cols-12">
            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
              <div>
                <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                  {currentModule.index} {currentModule.tabLabel}
                </div>
                <h3 className="font-display mt-2 text-xl font-bold text-white sm:text-2xl">
                  {currentModule.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  {currentModule.summary}
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
                  {currentModule.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => onNavigate(currentModule.targetPage, currentModule.studioTab)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E5B85B] px-4 py-2.5 text-xs font-semibold text-[#050811] hover:bg-[#F0C872] whitespace-nowrap shrink-0"
                >
                  {currentModule.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-t border-slate-800 bg-[#050811] p-6 sm:p-8 lg:col-span-6 lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-xs text-slate-400">
                <span>{currentModule.previewHeader}</span>
                <span className="font-mono-tabular text-sky-400">Aperçu réel</span>
              </div>
              <div className="mt-4 divide-y divide-slate-800/80">
                {currentModule.previewRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-3.5 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">{row.label}</div>
                      <div className="font-mono-tabular mt-0.5 text-slate-400">{row.meta}</div>
                    </div>
                    <span className="font-mono-tabular text-amber-300 shrink-0">{row.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Capabilities */}
      <section id="fonctionnalites" className="bg-[#050811] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-sky-400">Architecture complète</p>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Les outils des meilleures plateformes réunis sans dispersion
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 md:col-span-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Film className="h-4 w-4 text-amber-300" aria-hidden="true" />
                01. Studio Vidéo 3D Direct & Recycleur 1-vers-Tous
              </div>
              <h3 className="font-display mt-2 text-lg font-semibold text-white">
                Créez vos vidéos 3D HD et vos déclinaisons multi-formats depuis un seul sujet
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Transformez une idée ou une note vocale en scénario vidéo 3D exportable directement depuis votre navigateur (avec option Voix-off IA et Fond Visuel), tout en générant les accroches, le carrousel 6 slides, le message WhatsApp Business, le script TikTok et le post LinkedIn associés.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('studio', 'video')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-400 hover:text-sky-300"
              >
                Lancer le Studio Vidéo 3D
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Sparkles className="h-4 w-4 text-sky-400" aria-hidden="true" />
                02. Voix de Marque (Brand DNA)
              </div>
              <h3 className="font-display mt-2 text-lg font-semibold text-white">
                Un style éditorial cohérent
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Définissez votre persona, vos expressions clés, vos preuves terrain et les promesses à bannir. Chaque brouillon s’aligne automatiquement sur votre voix.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Layers className="h-4 w-4 text-amber-300" aria-hidden="true" />
                03. Architecte d’Offre & Kanban
              </div>
              <h3 className="font-display mt-2 text-lg font-semibold text-white">
                De l’offre 3 paliers à l’exécution
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Générez votre grille d’offre, anticipez les objections clients et pilotez vos tâches en vue Liste ou Kanban avec sauvegarde serveur persistante.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 md:col-span-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
                04. Contrôle humain, OAuth officiel & Suivi des prospects
              </div>
              <h3 className="font-display mt-2 text-lg font-semibold text-white">
                Rien n’est publié à votre insu et aucun mot de passe social n’est demandé
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Testez immédiatement chaque module grâce à la sauvegarde serveur locale ou votre compte Google Firestore, suivez vos échanges issus des commentaires dans le mini-CRM social et exportez vos données JSON ou CSV à tout moment.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Launch Steps */}
      <section id="demarrage" className="border-t border-slate-800/80 bg-[#070B16] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-sky-400">Étapes de démarrage</p>
              <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Quatre étapes pour lancer et organiser durablement
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('onboarding')}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              Créer mon plan
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01.',
                title: 'Cadrer votre idée et votre offre',
                desc: 'Répondez aux 5 questions et générez votre architecture d’offre en 3 paliers.',
              },
              {
                num: '02.',
                title: 'Piloter votre feuille de route',
                desc: 'Ajustez les priorités en vue Liste ou Kanban selon votre temps disponible.',
              },
              {
                num: '03.',
                title: 'Produire textes, carrousels et vidéos 3D',
                desc: 'Utilisez le Studio Vidéo direct et le Recycleur 1→6 en gardant votre voix.',
              },
              {
                num: '04.',
                title: 'Planifier et itérer sur les résultats',
                desc: 'Choisissez vos créneaux sur la heatmap et transformez chaque analyse en action.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t-2 border-slate-800 pt-4">
                <div className="font-mono-tabular text-sm font-semibold text-amber-300">{step.num}</div>
                <h3 className="font-display mt-2 text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800 bg-[#050811] py-8 text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="font-display text-sm font-semibold text-white">Business IA</div>
            <p className="mt-1 text-xs text-slate-400">
              Application web progressive pour organiser votre activité en ligne. Aucune promesse de revenu garanti.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <button type="button" onClick={() => onNavigate('workspace')} className="hover:text-white">
              Mon espace
            </button>
            <button type="button" onClick={() => onNavigate('studio', 'video')} className="hover:text-white">
              Studio Vidéo 3D
            </button>
            <button type="button" onClick={() => onNavigate('social')} className="hover:text-white">
              Réseaux sociaux
            </button>
            <button type="button" onClick={() => onNavigate('settings')} className="hover:text-white">
              Confidentialité & compte
            </button>
            <PWAInstallButton variant="header" />
          </div>
        </div>
      </footer>
    </div>
  );
};
