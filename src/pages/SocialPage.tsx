import { ExternalLink, Lock, Plus, ShieldAlert, Unplug, Users } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { DEMO_SOCIAL_LEADS } from '../lib/demoData';
import type { SocialChannel, SocialIntegrationStatus, SocialLeadItem } from '../types';

interface SocialPageProps {
  integrations: SocialIntegrationStatus[];
  onToggleDemoConnection: (id: SocialChannel) => void;
}

const CHANNEL_SPECS: Array<{
  channel: string;
  textLimit: string;
  videoSpec: string;
  cadence: string;
  bestUse: string;
}> = [
  {
    channel: 'LinkedIn',
    textLimit: '3 000 car.',
    videoSpec: '4:5 ou 9:16 (max 10 min) · PDF carrousel',
    cadence: '2 à 3 / sem.',
    bestUse: 'Études de cas, méthodes B2B, prises de position terrain',
  },
  {
    channel: 'Instagram',
    textLimit: '2 200 car.',
    videoSpec: 'Reels 9:16 (15–60s) · Carrousel 4:5',
    cadence: '2 à 4 / sem.',
    bestUse: 'Coulisses, formats visuels synthétiques, tutoriels courts',
  },
  {
    channel: 'TikTok',
    textLimit: '2 200 car.',
    videoSpec: 'Vertical 9:16 (15s–3 min) · Hooks 2 sec.',
    cadence: '3 à 5 / sem.',
    bestUse: 'Tutoriels rapides, démonstrations produit et coulisses face caméra',
  },
  {
    channel: 'WhatsApp Business',
    textLimit: '1 000 car. / message',
    videoSpec: 'Statut 9:16 + modèles opt-in Cloud API',
    cadence: '1 à 2 / sem. (opt-in)',
    bestUse: 'Suivi client direct, confirmations de rendez-vous et alertes ciblées',
  },
  {
    channel: 'Facebook (Pages)',
    textLimit: '5 000 car.',
    videoSpec: 'Reels 9:16 ou 16:9 + visuels 4:5',
    cadence: '2 à 3 / sem.',
    bestUse: 'Communautés locales, événements et relais d’articles',
  },
  {
    channel: 'YouTube',
    textLimit: '5 000 car. (desc.)',
    videoSpec: '16:9 HD ou Shorts 9:16 (≤ 60s)',
    cadence: '1 à 2 / sem.',
    bestUse: 'Démonstrations commentées, guides durables recherchés sur Google',
  },
  {
    channel: 'X (Twitter)',
    textLimit: '280 car. / message',
    videoSpec: '16:9 ou 1:1 · Threads structurés',
    cadence: '3 à 5 / sem.',
    bestUse: 'Idées brèves, coulisses produit, fils d’analyse',
  },
  {
    channel: 'Threads',
    textLimit: '500 car.',
    videoSpec: 'Carrousels images + vidéos courtes 9:16',
    cadence: '3 à 5 / sem.',
    bestUse: 'Conversations directes et partage d’avis en temps réel',
  },
  {
    channel: 'Pinterest',
    textLimit: '500 car. (desc.)',
    videoSpec: 'Épingle 2:3 (1000×1500) · Idée vidéo',
    cadence: '2 à 4 / sem.',
    bestUse: 'Guides visuels durables, fiches pratiques et trafic long terme',
  },
  {
    channel: 'Telegram',
    textLimit: '4 096 car.',
    videoSpec: 'Messages canal, sondages, PDF & clips',
    cadence: '2 à 3 / sem.',
    bestUse: 'Canaux privés de membres, veille partagée et notes audio',
  },
  {
    channel: 'Newsletter',
    textLimit: '6 000 car. env.',
    videoSpec: 'Texte clair + lien vers ressource ou vidéo',
    cadence: '1 / sem. ou quinzaine',
    bestUse: 'Relation directe indépendante des algorithmes sociaux',
  },
];

const MESSAGING_IDS: SocialChannel[] = ['whatsapp', 'telegram', 'newsletter'];

const STAGE_LABELS: Record<SocialLeadItem['stage'], string> = {
  a_repondre: 'À répondre',
  discussion: 'En discussion',
  qualifie: 'Intérêt confirmé',
  archive: 'Archivé',
};

export const SocialPage: React.FC<SocialPageProps> = ({
  integrations,
  onToggleDemoConnection,
}) => {
  const [leads, setLeads] = useState<SocialLeadItem[]>(DEMO_SOCIAL_LEADS);
  const [stageFilter, setStageFilter] = useState<'all' | SocialLeadItem['stage']>('all');
  const [platformCategory, setPlatformCategory] = useState<
    'all' | 'social' | 'messaging' | 'connected'
  >('all');

  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newChannel, setNewChannel] = useState<SocialChannel>('linkedin');
  const [newSource, setNewSource] = useState('');
  const [newNote, setNewNote] = useState('');

  const filteredPlatforms = useMemo(() => {
    if (platformCategory === 'social') {
      return integrations.filter((p) => !MESSAGING_IDS.includes(p.id));
    }
    if (platformCategory === 'messaging') {
      return integrations.filter((p) => MESSAGING_IDS.includes(p.id));
    }
    if (platformCategory === 'connected') {
      return integrations.filter((p) => p.configured || p.demoConnected);
    }
    return integrations;
  }, [integrations, platformCategory]);

  const filteredLeads = useMemo(() => {
    if (stageFilter === 'all') return leads;
    return leads.filter((l) => l.stage === stageFilter);
  }, [leads, stageFilter]);

  const handleStageChange = (id: string, stage: SocialLeadItem['stage']) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage } : l)));
  };

  const handleAddLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newNote.trim()) return;
    const item: SocialLeadItem = {
      id: `lead_${Date.now().toString(36)}`,
      name: newName.trim(),
      handle: newHandle.trim() || '@contact',
      channel: newChannel,
      sourcePost: newSource.trim() || 'Interaction manuelle',
      interestNote: newNote.trim(),
      stage: 'a_repondre',
      lastTouch: new Date().toLocaleDateString('fr-FR'),
      isDemo: true,
    };
    setLeads((prev) => [item, ...prev]);
    setNewName('');
    setNewHandle('');
    setNewSource('');
    setNewNote('');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-4">
        <p className="text-xs font-medium text-sky-400">Réseaux sociaux & autorisations OAuth</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">
          Connexions, limites officielles et suivi d’interactions
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
          Reliez vos comptes uniquement via des méthodes officielles (OAuth 2.0, Meta Cloud API, Bot API). Business IA ne demande jamais le mot de passe de vos réseaux sociaux et conserve les jetons côté serveur.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 text-sky-400 shrink-0" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-slate-300">
            <div className="font-semibold text-white">
              Protection des identifiants et mode démonstration
            </div>
            <p className="mt-1">
              Lorsque les variables officielles d’un réseau ou d’une messagerie (TikTok, WhatsApp Business, Meta, LinkedIn…) ne sont pas encore configurées sur le serveur, l’état affiché reste clairement en <strong className="text-amber-300">Mode démonstration</strong>. Vous pouvez simuler une liaison pour tester le parcours d’interface sans aucune transmission vers un compte réel.
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0B1120] p-1">
          {([
            { id: 'all', label: `Toutes (${integrations.length})` },
            { id: 'social', label: 'Réseaux & Vidéo' },
            { id: 'messaging', label: 'WhatsApp, Telegram & Email' },
            { id: 'connected', label: 'Actives / Démo' },
          ] as const).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setPlatformCategory(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                platformCategory === cat.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <span className="font-mono-tabular text-xs text-slate-400">
          {filteredPlatforms.length} plateforme(s) affichée(s)
        </span>
      </div>

      {/* OAuth Platforms Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredPlatforms.map((platform) => (
          <div
            key={platform.id}
            className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1120] p-6"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {platform.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">{platform.authMethod}</p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    platform.configured
                      ? 'text-amber-300'
                      : platform.demoConnected
                      ? 'text-sky-400'
                      : 'text-slate-500'
                  }`}
                >
                  {platform.configured
                    ? 'OAuth serveur configuré'
                    : platform.demoConnected
                    ? 'Connecté (Démonstration)'
                    : 'Non configuré'}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-300">
                <div>
                  <strong className="text-white">Autorisations requises :</strong>{' '}
                  <span className="font-mono-tabular text-slate-400">
                    {platform.scopes.join(', ')}
                  </span>
                </div>
                <p className="leading-relaxed text-slate-400">{platform.rateLimitNote}</p>
                {!platform.configured && (
                  <div className="rounded-lg border border-slate-800 bg-[#111A2E] p-2.5 text-slate-300">
                    <div className="flex items-center gap-1.5 font-medium text-slate-200">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      Variables serveur à configurer pour l’activation réelle :
                    </div>
                    <div className="font-mono-tabular mt-1 text-[11px] text-slate-400">
                      {platform.requiredEnvVars.join(' · ')}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
              {platform.configured ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Autoriser via OAuth
                </button>
              ) : platform.demoConnected ? (
                <>
                  <span className="text-xs text-slate-400">
                    Compte fictif : @business_ia_demo_{platform.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleDemoConnection(platform.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/60 bg-red-950/40 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-950/70"
                  >
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                    Déconnecter (Démo)
                  </button>
                </>
              ) : (
                <>
                  <span className="text-xs text-slate-500">Intégration OAuth requise</span>
                  <button
                    type="button"
                    onClick={() => onToggleDemoConnection(platform.id)}
                    className="rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white"
                  >
                    Simuler en mode démo
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Format & Limits Guide */}
      <section className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Référentiel des formats & limites par réseau
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Vérifiez la longueur de vos textes et les proportions de vos vidéos générées dans le Studio avant publication.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#111A2E] font-semibold text-slate-300">
              <tr>
                <th className="px-3 py-2.5">Réseau</th>
                <th className="px-3 py-2.5">Limite texte</th>
                <th className="px-3 py-2.5">Formats vidéo / visuels</th>
                <th className="px-3 py-2.5">Rythme soutenable</th>
                <th className="px-3 py-2.5">Usage recommandé</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              {CHANNEL_SPECS.map((spec) => (
                <tr key={spec.channel} className="hover:bg-[#111A2E]/60">
                  <td className="px-3 py-3 font-semibold text-white">{spec.channel}</td>
                  <td className="font-mono-tabular px-3 py-3 whitespace-nowrap text-sky-300">
                    {spec.textLimit}
                  </td>
                  <td className="px-3 py-3">{spec.videoSpec}</td>
                  <td className="font-mono-tabular px-3 py-3 whitespace-nowrap">{spec.cadence}</td>
                  <td className="px-3 py-3 text-slate-400">{spec.bestUse}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactions & Prospects Tracker */}
      <section className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-white">
                Suivi des interactions & contacts intéressés (Démonstration)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Notez manuellement les personnes qui commentent ou posent une question sur vos publications pour ne laisser aucune discussion sans réponse.
            </p>
          </div>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | SocialLeadItem['stage'])}
            aria-label="Filtrer les contacts par étape"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 self-start"
          >
            <option value="all">Toutes les étapes ({leads.length})</option>
            <option value="a_repondre">À répondre</option>
            <option value="discussion">En discussion</option>
            <option value="qualifie">Intérêt confirmé</option>
            <option value="archive">Archivé</option>
          </select>
        </div>

        {/* Add manual interaction note */}
        <form onSubmit={handleAddLead} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            maxLength={80}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom ou prénom"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            maxLength={60}
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder="Identifiant (@pseudo)"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:col-span-2"
          />
          <select
            value={newChannel}
            onChange={(e) => setNewChannel(e.target.value as SocialChannel)}
            aria-label="Réseau d'origine"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white sm:col-span-2"
          >
            <option value="linkedin">LinkedIn</option>
            <option value="tiktok">TikTok</option>
            <option value="whatsapp">WhatsApp Business</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="youtube">YouTube</option>
            <option value="x">X</option>
            <option value="threads">Threads</option>
            <option value="pinterest">Pinterest</option>
            <option value="telegram">Telegram</option>
            <option value="newsletter">Newsletter</option>
          </select>
          <input
            type="text"
            maxLength={120}
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            placeholder="Publication d’origine"
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:col-span-2"
          />
          <input
            type="text"
            maxLength={200}
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Contexte ou question posée..."
            className="rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            disabled={!newName.trim() || !newNote.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 sm:col-span-1"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Noter
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#111A2E] font-semibold text-slate-300">
              <tr>
                <th className="px-3 py-2.5">Contact (Démo)</th>
                <th className="px-3 py-2.5">Canal & origine</th>
                <th className="px-3 py-2.5">Contexte noté</th>
                <th className="px-3 py-2.5">Dernier échange</th>
                <th className="px-3 py-2.5 text-right">Étape</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-[#111A2E]/60">
                  <td className="px-3 py-3">
                    <div className="font-semibold text-white">{lead.name}</div>
                    <div className="font-mono-tabular text-[11px] text-slate-400">{lead.handle}</div>
                  </td>
                  <td className="px-3 py-3 text-slate-300">
                    <div className="font-medium capitalize text-white">{lead.channel}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-1">{lead.sourcePost}</div>
                  </td>
                  <td className="px-3 py-3 text-slate-300 max-w-xs">{lead.interestNote}</td>
                  <td className="font-mono-tabular px-3 py-3 whitespace-nowrap text-slate-400">
                    {lead.lastTouch}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <select
                      value={lead.stage}
                      onChange={(e) =>
                        handleStageChange(lead.id, e.target.value as SocialLeadItem['stage'])
                      }
                      aria-label={`Étape pour ${lead.name}`}
                      className="rounded border border-slate-700 bg-[#111A2E] px-2 py-1 text-xs font-medium text-slate-200"
                    >
                      {(Object.keys(STAGE_LABELS) as SocialLeadItem['stage'][]).map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
