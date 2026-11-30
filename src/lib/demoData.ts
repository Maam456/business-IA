import type {
  AiAdaptedDraft,
  AiAnalysisResult,
  AiGeneratedContent,
  AiGeneratedRoadmap,
  AiGeneratedTasksResult,
  AiHooksAndCarouselResult,
  AiOfferArchitectResult,
  AiRepurposePack,
  AnalyticsPoint,
  BrandVoiceProfile,
  BusinessProject,
  CalendarEntry,
  ContentChannel,
  ContentDraft,
  DraftFormat,
  RoadmapTask,
  SocialChannel,
  SocialLeadItem,
  VideoAspectRatio,
  VideoStoryboard,
} from '../types';

export const DEMO_PROJECTS: BusinessProject[] = [
  {
    id: 'demo_proj_atelier',
    ownerId: 'demo',
    title: 'Atelier Clarté — Systèmes Notion pour indépendants',
    businessType: 'Modèles numériques & accompagnement court',
    targetAudience: 'Consultants et freelances débordés par la gestion de leurs clients',
    problemToSolve: 'Perte de temps sur le suivi des devis, tâches et factures réparties dans plusieurs outils',
    offerSummary:
      "Un espace clé en main sous Notion accompagné d'une session d'adaptation de 45 minutes pour centraliser projets et prospection.",
    channels: ['linkedin', 'tiktok', 'whatsapp', 'newsletter'],
    shortTermGoal: 'Valider 5 premières installations avec des retours clients concrets en 6 semaines',
    status: 'active',
  },
  {
    id: 'demo_proj_video',
    ownerId: 'demo',
    title: 'Cadence Studio — Montage de formats courts B2B',
    businessType: 'Prestation de service créative',
    targetAudience: 'Dirigeants de PME techniques et cabinets de conseil',
    problemToSolve: 'Manque de temps pour transformer leurs webinaires et notes vocales en vidéos claires',
    offerSummary:
      'Forfait mensuel de 8 vidéos verticales montées à partir de vos enregistrements bruts, livrées prêtes à être relues.',
    channels: ['tiktok', 'instagram', 'linkedin', 'youtube'],
    shortTermGoal: 'Réaliser 3 vidéos pilotes avec des dirigeants de notre réseau local',
    status: 'active',
  },
];

export const DEMO_BRAND_VOICES: BrandVoiceProfile[] = [
  {
    id: 'demo_voice_atelier',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    voiceName: 'Clarté Terrain B2B',
    toneSummary: 'Posé, concret, pédagogique et orienté retour d’expérience sans promesse exagérée.',
    audiencePersona: 'Consultants et indépendants avec 2 à 8 clients actifs',
    preferredTerms: 'tableau unique, revue du lundi, périmètre clair, étape vérifiable, gain de clarté',
    forbiddenTerms: 'revenu passif garanti, méthode miracle, 10x sans effort, secret caché',
    proofAngles: 'Captures de process réels, avant/après organisationnel, checklists testées sur le terrain',
    signatureCta: 'Commentez « Trame » ou écrivez-moi si vous voulez comparer avec votre organisation actuelle.',
  },
];

export const DEMO_VIDEO_STORYBOARDS: VideoStoryboard[] = [
  {
    id: 'demo_video_1',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: '3 vues suffisent pour suivre vos clients',
    hook: 'Pourquoi vos tableurs ralentissent votre semaine commerciale',
    aspectRatio: '9:16',
    stylePreset: 'orbit_night',
    brandLabel: 'Atelier Clarté',
    captionText: 'Une méthode simple en 3 vues pour préparer sa revue du lundi matin en 15 minutes.',
    ctaText: 'Lien vers la checklist dans la description',
    rationale: 'Format vertical rythmé en 4 séquences courtes adaptées à LinkedIn Vidéo, Reels et YouTube Shorts.',
    scenes: [
      {
        headline: 'Trop d’outils, zéro clarté',
        subtext: 'Devis, notes d’appel et relances éparpillés ralentissent chaque lundi matin.',
        keyStat: '01 · Constat terrain',
        narration: 'Quand on démarre en indépendant, on empile vite trois outils différents pour suivre un même client.',
        visualDirection: 'Ouverture contraste élevé sur fond nuit avec anneau orbital focal.',
        durationSec: 4,
      },
      {
        headline: 'Vue 1 : Prospects à relancer',
        subtext: 'Une seule colonne avec la date du prochain échange et le contexte exact.',
        keyStat: '02 · Pipeline simple',
        narration: 'Première vue : vos prospects en discussion avec uniquement la prochaine action datée.',
        visualDirection: 'Transition glissée vers le premier bloc d’action prioritaire.',
        durationSec: 4,
      },
      {
        headline: 'Vue 2 : Livrables de la semaine',
        subtext: 'Visualisez ce qui avance sans chercher dans dix fils d’e-mails.',
        keyStat: '03 · Production',
        narration: 'Deuxième vue : les livrables de la semaine classés par urgence réelle.',
        visualDirection: 'Mise en avant de l’indicateur de progression.',
        durationSec: 4,
      },
      {
        headline: 'Revue du lundi en 15 min',
        subtext: 'Testez cette structure simple cette semaine avant d’ajouter un nouvel outil.',
        keyStat: '04 · Passage à l’action',
        narration: 'Gardez l’essentiel sous les yeux et vérifiez chaque vendredi ce qui a avancé.',
        visualDirection: 'Carton de conclusion avec CTA sobre.',
        durationSec: 4,
      },
    ],
  },
];

export const DEMO_TASKS: RoadmapTask[] = [
  {
    id: 'demo_task_1',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Mener 5 entretiens exploratoires de 15 minutes',
    description:
      'Écouter les blocages réels de 5 consultants avant de finaliser le contenu du modèle.',
    priority: 'haute',
    status: 'done',
    phase: 'Validation',
    orderIndex: 0,
  },
  {
    id: 'demo_task_2',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Rédiger la page de présentation de l’offre pilote',
    description:
      'Décrire précisément le périmètre inclus, le délai de mise en place et ce qui n’est pas couvert.',
    priority: 'haute',
    status: 'in_progress',
    phase: 'Offre',
    orderIndex: 1,
  },
  {
    id: 'demo_task_3',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Préparer 3 démonstrations en capture d’écran commentée',
    description:
      'Montrer un cas concret (suivi de prospects, relances, bilan hebdomadaire) sans promesse irréaliste.',
    priority: 'moyenne',
    status: 'todo',
    phase: 'Contenu',
    orderIndex: 2,
  },
  {
    id: 'demo_task_4',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Planifier 2 publications éducatives par semaine',
    description:
      'Alterner retours d’expérience terrain et mini-checklists dans le calendrier éditorial.',
    priority: 'moyenne',
    status: 'todo',
    phase: 'Lancement',
    orderIndex: 3,
  },
  {
    id: 'demo_task_5',
    ownerId: 'demo',
    projectId: 'demo_proj_video',
    title: 'Définir la grille tarifaire et les délais de livraison',
    description:
      'Clarifier le nombre d’allers-retours de révision inclus pour éviter les dérives de planning.',
    priority: 'haute',
    status: 'in_progress',
    phase: 'Offre',
    orderIndex: 0,
  },
  {
    id: 'demo_task_6',
    ownerId: 'demo',
    projectId: 'demo_proj_video',
    title: 'Monter un exemple avant/après à partir d’un webinaire public',
    description:
      'Illustrer concrètement la valeur éditoriale d’un découpage court de 45 secondes.',
    priority: 'haute',
    status: 'todo',
    phase: 'Validation',
    orderIndex: 1,
  },
];

export const DEMO_DRAFTS: ContentDraft[] = [
  {
    id: 'demo_draft_1',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Pourquoi 3 outils suffisent pour suivre vos clients',
    format: 'post',
    channel: 'linkedin',
    body:
      "Quand on démarre en indépendant, on empile vite un tableur pour les devis, des notes éparses pour les appels et une boîte mail saturée.\n\nEn observant 5 consultants cette semaine, le problème n'était pas le manque d'outils mais l'absence d'un point d'entrée unique pour la revue du lundi.\n\nVoici une structure simple en 3 vues :\n1. Prospects en discussion (avec prochaine date de relance)\n2. Projets actifs et livrables de la semaine\n3. Factures envoyées et encaissées",
    cta: 'Si vous souhaitez comparer avec votre organisation actuelle, je partage la trame vierge en commentaire.',
    rationale:
      'Partir d’un constat concret observé sur le terrain crée de la crédibilité sans promettre de gain miracle.',
    isAiGenerated: false,
    status: 'reviewed',
  },
  {
    id: 'demo_draft_2',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    title: 'Idée vidéo : 3 minutes pour préparer sa semaine commerciale',
    format: 'video_idea',
    channel: 'youtube',
    body:
      "Format écran partagé (3 min) :\n- 0:00 à 0:30 : Le constat du lundi matin sans tableau de bord.\n- 0:30 à 2:15 : Passage en revue des 3 colonnes essentielles (À relancer, En cours, À facturer).\n- 2:15 à 3:00 : Invitation sobre à tester la méthode sur papier ou Notion.",
    cta: 'Téléchargez la checklist PDF récapitulative dans la description.',
    rationale:
      'Une démonstration courte permet aux prospects d’évaluer immédiatement la simplicité de la méthode.',
    isAiGenerated: true,
    status: 'draft',
  },
  {
    id: 'demo_draft_3',
    ownerId: 'demo',
    projectId: 'demo_proj_video',
    title: 'Transformer 40 minutes de webinaire en 4 extraits utiles',
    format: 'post',
    channel: 'linkedin',
    body:
      "Beaucoup d'entreprises enregistrent d'excellents webinaires puis laissent la vidéo dormir dans un dossier.\n\nPlutôt que de repartir de zéro chaque semaine, isolez 4 questions précises posées par vos clients pendant la session et publiez chaque réponse en format court sous-titré.",
    cta: 'Quel webinaire déjà enregistré mériterait d’être découpé en premier chez vous ?',
    rationale:
      'Mettre l’accent sur le recyclage de contenus existants répond directement à l’objection du manque de temps.',
    isAiGenerated: true,
    status: 'draft',
  },
];

export const DEMO_CALENDAR: CalendarEntry[] = [
  {
    id: 'demo_cal_1',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    draftId: 'demo_draft_1',
    title: 'Pourquoi 3 outils suffisent pour suivre vos clients',
    channel: 'linkedin',
    scheduledDate: '2026-12-01',
    scheduledTime: '09:00',
    notes: 'Relecture finale effectuée. À publier manuellement ou via intégration OAuth une fois configurée.',
    status: 'programmee',
    isDemoChannel: true,
  },
  {
    id: 'demo_cal_2',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    draftId: 'demo_draft_2',
    title: 'Vidéo : Préparer sa semaine commerciale en 3 minutes',
    channel: 'youtube',
    scheduledDate: '2026-12-03',
    scheduledTime: '17:30',
    notes: 'Rendre la vidéo WebM dans le Studio Vidéo avant jeudi matin.',
    status: 'brouillon',
    isDemoChannel: true,
  },
  {
    id: 'demo_cal_3',
    ownerId: 'demo',
    projectId: 'demo_proj_atelier',
    draftId: '',
    title: 'Retour sur 5 entretiens consultants (Newsletter #1)',
    channel: 'newsletter',
    scheduledDate: '2026-11-26',
    scheduledTime: '08:30',
    notes: 'Exemple de publication marquée publiée en démonstration.',
    status: 'publiee',
    isDemoChannel: true,
  },
  {
    id: 'demo_cal_4',
    ownerId: 'demo',
    projectId: 'demo_proj_video',
    draftId: '',
    title: 'Extrait vertical #1 — Réponse client',
    channel: 'instagram',
    scheduledDate: '2026-11-28',
    scheduledTime: '12:15',
    notes: 'Exemple d’échec simulé : jeton OAuth expiré ou intégration non reliée.',
    status: 'echec',
    isDemoChannel: true,
  },
];

export const DEMO_ANALYTICS: AnalyticsPoint[] = [
  { dateLabel: '02 nov.', channel: 'linkedin', projectId: 'demo_proj_atelier', publications: 2, reach: 640, clicks: 38, interactions: 24, isDemo: true },
  { dateLabel: '09 nov.', channel: 'tiktok', projectId: 'demo_proj_atelier', publications: 3, reach: 1240, clicks: 54, interactions: 88, isDemo: true },
  { dateLabel: '16 nov.', channel: 'whatsapp', projectId: 'demo_proj_atelier', publications: 2, reach: 185, clicks: 62, interactions: 41, isDemo: true },
  { dateLabel: '23 nov.', channel: 'youtube', projectId: 'demo_proj_atelier', publications: 1, reach: 520, clicks: 27, interactions: 22, isDemo: true },
  { dateLabel: '29 nov.', channel: 'linkedin', projectId: 'demo_proj_atelier', publications: 2, reach: 940, clicks: 61, interactions: 42, isDemo: true },
  { dateLabel: '16 nov.', channel: 'tiktok', projectId: 'demo_proj_video', publications: 3, reach: 1480, clicks: 49, interactions: 97, isDemo: true },
  { dateLabel: '23 nov.', channel: 'instagram', projectId: 'demo_proj_video', publications: 2, reach: 470, clicks: 19, interactions: 29, isDemo: true },
  { dateLabel: '29 nov.', channel: 'facebook', projectId: 'demo_proj_video', publications: 2, reach: 410, clicks: 24, interactions: 18, isDemo: true },
];

export const DEMO_SOCIAL_LEADS: SocialLeadItem[] = [
  {
    id: 'lead_1',
    name: 'Camille Laurent',
    handle: '@camille-laurent',
    channel: 'linkedin',
    sourcePost: 'Pourquoi 3 outils suffisent pour suivre vos clients',
    interestNote: 'A demandé la trame vierge en commentaire pour son cabinet de 3 personnes.',
    stage: 'a_repondre',
    lastTouch: '29/11/2026',
    isDemo: true,
  },
  {
    id: 'lead_2',
    name: 'Mehdi Benali',
    handle: '@mehdi.conseil',
    channel: 'tiktok',
    sourcePost: 'Extrait vertical #1 — 3 vues pour suivre vos clients',
    interestNote: 'A commenté la vidéo TikTok pour demander un exemple de checklist.',
    stage: 'discussion',
    lastTouch: '28/11/2026',
    isDemo: true,
  },
  {
    id: 'lead_3',
    name: 'Claire Moreau',
    handle: '+33 6 •• •• 42 18',
    channel: 'whatsapp',
    sourcePost: 'Message WhatsApp Business — Atelier de cadrage',
    interestNote: 'A répondu sur WhatsApp pour réserver un échange de 30 min début décembre.',
    stage: 'qualifie',
    lastTouch: '26/11/2026',
    isDemo: true,
  },
];

export function generateDemoRoadmap(input: {
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
  channels: string[];
  shortTermGoal: string;
}): AiGeneratedRoadmap {
  const chText = input.channels.length > 0 ? input.channels.join(', ') : 'LinkedIn et Newsletter';
  return {
    projectTitle: `${input.businessType.slice(0, 48)} — Plan initial`,
    offerSummary: `Accompagnement ou offre ciblée pour ${input.targetAudience.toLowerCase()}, conçu pour répondre concrètement à : ${input.problemToSolve.slice(0, 140)}.`,
    ideas: [
      {
        title: 'Offre pilote cadrée sur 4 semaines',
        positioning: `Validation directe auprès de ${input.targetAudience}`,
        offerSummary: 'Version simple avec périmètre limité et bilan à l’issue du test.',
        whyUseful: 'Permet de vérifier la demande réelle et d’ajuster le prix avant de produire plus.',
      },
      {
        title: 'Ressource pratique d’entrée',
        positioning: 'Guide ou modèle gratuit lié au problème principal',
        offerSummary: 'Un support concret utilisable en 15 minutes pour amorcer la discussion.',
        whyUseful: 'Facilite les premiers échanges qualifiés sur vos canaux prioritaires.',
      },
      {
        title: 'Atelier ou diagnostic individuel',
        positioning: 'Session courte de 30 à 45 minutes',
        offerSummary: 'Analyse ciblée du besoin suivie d’une recommandation écrite.',
        whyUseful: 'Aide à comprendre le vocabulaire exact de vos clients potentiels.',
      },
    ],
    tasks: [
      {
        title: 'Formuler une proposition d’offre en 3 lignes compréhensibles',
        description: `Préciser pour qui (${input.targetAudience}), quel problème (${input.problemToSolve.slice(0, 100)}) et quel livrable concret.`,
        priority: 'haute',
        phase: 'Offre',
      },
      {
        title: 'Contacter 5 personnes du public cible pour recueillir leurs retours',
        description: 'Poser 4 questions ouvertes sur leurs difficultés actuelles avant de vendre.',
        priority: 'haute',
        phase: 'Validation',
      },
      {
        title: `Préparer 3 brouillons de contenus adaptés à ${chText}`,
        description: 'Utiliser le Studio de contenu IA pour rédiger des publications pédagogiques à relire.',
        priority: 'moyenne',
        phase: 'Contenu',
      },
      {
        title: 'Planifier un rythme soutenable sur 2 semaines dans le Calendrier',
        description: 'Viser la régularité (1 à 2 publications par semaine) plutôt que le volume excessif.',
        priority: 'moyenne',
        phase: 'Lancement',
      },
      {
        title: 'Mesurer les clics et réponses obtenus pour l’objectif court terme',
        description: `Comparer les retours obtenus avec votre objectif : ${input.shortTermGoal.slice(0, 120)}.`,
        priority: 'basse',
        phase: 'Suivi',
      },
    ],
    disclaimer:
      'Mode démonstration (clé IA serveur non configurée). Ces propositions servent de base de travail modifiable et ne garantissent aucun revenu.',
  };
}

export function generateDemoDraft(input: {
  format: DraftFormat;
  channel: ContentChannel;
  topic: string;
}): AiGeneratedContent {
  return {
    title: `[Démo] ${input.topic.slice(0, 80)}`,
    body: `Brouillon de démonstration (${input.format} pour ${input.channel}) :\n\nSujet abordé : ${input.topic}.\n\n1. Exposez clairement la situation rencontrée par votre public.\n2. Partagez une méthode concrète en 2 ou 3 étapes vérifiables.\n3. Invitez à échanger ou poser une question en retour.\n\n(À relire et personnaliser avec vos propres exemples avant publication.)`,
    cta: 'Dites-moi quel point vous souhaitez approfondir en priorité.',
    rationale:
      'Exemple généré en mode démonstration sans appel externe : il structure l’accroche, l’argument concret et la question ouverte.',
  };
}

export function adaptDemoDraft(input: {
  title: string;
  body: string;
  cta: string;
  targetChannels: SocialChannel[];
}): AiAdaptedDraft[] {
  return input.targetChannels.map((ch) => ({
    channel: ch,
    title: `[Démo · ${ch.toUpperCase()}] ${input.title.slice(0, 90)}`,
    body:
      ch === 'x'
        ? `${input.title}\n\n${input.body.slice(0, 180)}...\n\n${input.cta}`
        : `Adaptation de démonstration pour ${ch} :\n\n${input.body.slice(0, 600)}`,
    cta: input.cta || 'Partagez votre avis en réponse.',
    rationale: `Format ajusté en mode démonstration selon la longueur habituelle sur ${ch}.`,
  }));
}

export function analyzeDemoMetrics(totals: {
  publications: number;
  reach: number;
  clicks: number;
  interactions: number;
}): AiAnalysisResult {
  const ctr = totals.reach > 0 ? ((totals.clicks / totals.reach) * 100).toFixed(1) : '0.0';
  return {
    summary: `Synthèse de démonstration basée sur ${totals.publications} publications, ${totals.reach} vues et ${totals.clicks} clics (taux de clic indicatif de ${ctr} %).`,
    observations: [
      'Les formats détaillant une méthode concrète génèrent généralement plus de clics que les annonces générales.',
      'La régularité hebdomadaire permet de mieux comparer l’intérêt réel selon chaque canal.',
      'Ces chiffres proviennent du jeu de démonstration tant qu’aucune plateforme sociale officielle n’est connectée.',
    ],
    recommendations: [
      {
        title: 'Tester deux accroches différentes sur le même sujet',
        action: 'Publier un retour d’expérience concret puis une checklist synthétique à une semaine d’intervalle.',
        whyUseful: 'Permet d’identifier le format qui suscite le plus de réponses qualifiées auprès de votre audience.',
        effort: 'faible',
      },
      {
        title: 'Clarifier le lien entre contenu et offre',
        action: 'Terminer chaque contenu éducatif par une question ouverte ou un lien vers une ressource précise.',
        whyUseful: 'Aide les lecteurs intéressés à passer naturellement à l’étape suivante.',
        effort: 'moyen',
      },
    ],
    disclaimer:
      'Mode démonstration : ces pistes sont indicatives et à tester selon votre marché. Aucun résultat financier n’est garanti.',
  };
}

export function generateDemoVideoStoryboard(input: {
  projectTitle: string;
  topic: string;
  aspectRatio: VideoAspectRatio;
  targetDurationSec: number;
}): Omit<VideoStoryboard, 'id' | 'ownerId' | 'projectId' | 'stylePreset'> {
  const perScene = Math.max(3, Math.round(input.targetDurationSec / 4));
  return {
    title: input.topic.slice(0, 90),
    hook: `Comment aborder concrètement : ${input.topic.slice(0, 80)}`,
    aspectRatio: input.aspectRatio,
    brandLabel: input.projectTitle.split('—')[0].trim().slice(0, 40) || 'Business IA',
    captionText: `Synthèse vidéo sur « ${input.topic.slice(0, 120)} » préparée avec Business IA.`,
    ctaText: 'Enregistrez ce mémo ou posez votre question en commentaire.',
    rationale:
      'Scénario de démonstration structuré en 4 temps (Constat, Méthode, Exemple, CTA) prêt pour le rendu vidéo direct.',
    scenes: [
      {
        headline: input.topic.slice(0, 42) || 'Clarifiez votre approche',
        subtext: 'Posez le problème réel vécu par votre audience dès les premières secondes.',
        keyStat: '01 · Accroche',
        narration: `Voici un point concret sur : ${input.topic.slice(0, 90)}.`,
        visualDirection: 'Titre grand format + anneau orbital centré.',
        durationSec: perScene,
      },
      {
        headline: 'L’erreur la plus fréquente',
        subtext: 'Vouloir tout automatiser avant d’avoir validé un premier besoin client clair.',
        keyStat: '02 · Constat',
        narration: 'Avant d’ajouter des outils, vérifiez ce qui bloque réellement vos clients.',
        visualDirection: 'Transition latérale douce avec repère chiffré.',
        durationSec: perScene,
      },
      {
        headline: 'La méthode en 3 étapes',
        subtext: 'Observer 5 cas réels, documenter la trame, puis tester sur un format court.',
        keyStat: '03 · Méthode',
        narration: 'Structurez une réponse simple, reproductible et facile à vérifier.',
        visualDirection: 'Affichage séquentiel sur fond contrasté.',
        durationSec: perScene,
      },
      {
        headline: 'À tester cette semaine',
        subtext: 'Partagez votre brouillon et ajustez selon les retours obtenus.',
        keyStat: '04 · Action',
        narration: 'Passez à l’action dès aujourd’hui avec un test mesurable.',
        visualDirection: 'Carton final avec CTA lisible.',
        durationSec: perScene,
      },
    ],
  };
}

export function generateDemoRepurposePack(input: { sourceText: string }): AiRepurposePack {
  const snippet = input.sourceText.trim().slice(0, 140);
  return {
    linkedinPost: {
      title: '[Démo] Synthèse LinkedIn issue de votre source',
      body: `À retenir de cette réflexion : ${snippet}...\n\n1. Partez d'un constat observable sur le terrain.\n2. Détaillez la méthode en 3 points actionnables.\n3. Proposez une question ouverte pour recueillir les avis de vos pairs.`,
      cta: 'Quelle étape appliquez-vous déjà dans votre quotidien ?',
    },
    xThread: {
      title: '[Démo] Thread X en 3 messages',
      tweets: [
        `1/ Beaucoup bloquent sur ce sujet : ${snippet}... Voici une approche pragmatique.`,
        `2/ Commencez par isoler un cas précis et mesurable avant d'élargir votre offre.`,
        `3/ Relisez vos retours chaque semaine pour ajuster le tir sans dispersion.`,
      ],
      cta: 'Répondez avec votre principal blocage actuel.',
    },
    shortVideo: {
      title: '[Démo] Script TikTok / Reels / Shorts (30s)',
      hook: 'Arrêtez de compliquer ce processus en 5 outils.',
      script: `0-5s : Exposez le constat (${snippet.slice(0, 70)}).\n5-22s : Expliquez la solution en 2 étapes simples.\n22-30s : Invitez à tester et commenter.`,
      cta: 'Sauvegardez cette trame pour votre prochain test.',
    },
    whatsappBroadcast: {
      title: '[Démo] Message WhatsApp Business (Diffusion / Suivi)',
      message: `Bonjour, voici un mémo rapide suite à nos échanges autour de : ${snippet.slice(0, 100)}.\n\nEn résumé : concentrez-vous sur une seule action mesurable cette semaine avant d'ajouter un nouvel outil.`,
      cta: 'Répondez « OUI » si vous souhaitez recevoir la checklist complète en PDF.',
    },
    newsletterBrief: {
      subject: '[Démo] L’essentiel à retenir cette semaine',
      body: `Bonjour,\n\nVoici une synthèse concrète préparée à partir de vos notes : ${snippet}...\n\nVous pouvez détailler ici un exemple réel vécu avec un client pour ancrer le propos.`,
      cta: 'Répondez directement à cet e-mail pour partager votre situation.',
    },
    instagramCarousel: {
      title: '[Démo] Carrousel 5 slides',
      slides: [
        'Slide 1 : Le constat clé à ne pas ignorer',
        'Slide 2 : Pourquoi la méthode classique s’essouffle',
        'Slide 3 : Étape 1 — Clarifier le besoin',
        'Slide 4 : Étape 2 — Tester sur un petit périmètre',
        'Slide 5 : Résumé & appel à l’échange',
      ],
      caption: `Synthèse pratique autour de : ${snippet.slice(0, 90)}. À adapter avec vos exemples.`,
    },
    rationale: 'Pack généré en mode démonstration pour illustrer le recyclage multi-canaux (dont TikTok et WhatsApp) à partir d’une seule matière première.',
  };
}

export function generateDemoHooksAndCarousel(input: { topic: string }): AiHooksAndCarouselResult {
  const topicShort = input.topic.slice(0, 70);
  return {
    hooks: [
      { category: 'Curiosité', hook: `Ce que 5 échanges clients m’ont appris sur ${topicShort}`, angleNote: 'Ancre la réflexion dans une observation réelle.' },
      { category: 'Preuve terrain', hook: `Voici la trame exacte utilisée cette semaine pour ${topicShort}`, angleNote: 'Promet du concret immédiatement applicable.' },
      { category: 'Contre-intuitif', hook: `Pourquoi en faire moins améliore vos résultats sur ${topicShort}`, angleNote: 'Casse l’idée reçue de l’hyper-complexité.' },
      { category: 'Méthode', hook: `3 vérifications rapides avant de lancer ${topicShort}`, angleNote: 'Format checklist facile à enregistrer.' },
      { category: 'Histoire', hook: `L’erreur qui nous a fait perdre 2 semaines sur ${topicShort}`, angleNote: 'Crée de l’identification par l’honnêteté.' },
    ],
    carouselTitle: `[Démo] Carrousel : ${topicShort}`,
    slides: [
      { slideNumber: 1, heading: topicShort, body: 'Une approche claire et vérifiable en 4 étapes.', visualCue: 'Titre fort sur fond nuit' },
      { slideNumber: 2, heading: 'Le constat de départ', body: 'On passe souvent trop de temps sur la forme avant de valider le besoin.', visualCue: 'Icône boussole ou repère' },
      { slideNumber: 3, heading: '1. Cadrer le périmètre', body: 'Limitez votre premier essai à un seul cas d’usage précis.', visualCue: 'Bloc numéroté 01' },
      { slideNumber: 4, heading: '2. Tester auprès de 5 personnes', body: 'Recueillez les questions réelles avant d’industrialiser.', visualCue: 'Bloc numéroté 02' },
      { slideNumber: 5, heading: '3. Ajuster le message', body: 'Reprenez les mots exacts de vos interlocuteurs.', visualCue: 'Bloc numéroté 03' },
      { slideNumber: 6, heading: 'Prochaine étape', body: 'Testez cette checklist dès cette semaine et observez les retours.', visualCue: 'CTA sobre en pied de slide' },
    ],
    caption: `Guide rapide en 6 slides autour de « ${topicShort} ». Relisez et ajustez chaque slide selon votre expérience.`,
    rationale: 'Structure inspirée des meilleurs formats carrousels éducatifs B2B : accroche claire, progression logique, zéro promesse exagérée.',
  };
}

export function generateDemoOfferArchitect(input: {
  businessType: string;
  targetAudience: string;
  problemToSolve: string;
}): AiOfferArchitectResult {
  return {
    tiers: [
      {
        tierName: '01 · Diagnostic & Cadrage',
        targetSegment: 'Prospects qui veulent clarifier leur priorité avant de s’engager',
        suggestedFormat: 'Session visio 45 min + synthèse écrite',
        deliverables: ['Audit de la situation actuelle', 'Plan d’action priorisé en 5 points', 'Liste des points de blocage'],
        timeline: 'Sous 72 heures',
        valueNote: 'Porte d’entrée à faible friction pour valider le besoin réel.',
      },
      {
        tierName: '02 · Offre Cœur Clé en Main',
        targetSegment: input.targetAudience.slice(0, 80),
        suggestedFormat: `Mise en place complète (${input.businessType.slice(0, 40)})`,
        deliverables: ['Déploiement personnalisé du livrable', '2 sessions d’ajustement incluses', 'Guide de prise en main'],
        timeline: '2 à 3 semaines',
        valueNote: 'Répond directement au problème principal avec un périmètre borné.',
      },
      {
        tierName: '03 · Suivi & Optimisation continue',
        targetSegment: 'Clients souhaitant un point mensuel régulier',
        suggestedFormat: 'Accompagnement mensuel sans engagement long',
        deliverables: ['Revue mensuelle des indicateurs', 'Ajustements continus selon les retours terrain', 'Support prioritaire'],
        timeline: 'Mensuel renouvelable',
        valueNote: 'Accompagne la progression réelle selon le rythme du client.',
      },
    ],
    objections: [
      {
        objection: 'Je n’ai pas le temps de déployer un nouvel outil ou processus.',
        response: 'La mise en place est cadrée avec un périmètre réduit dès la première semaine pour éviter la surcharge.',
      },
      {
        objection: 'Comment savoir si cela conviendra à mon cas particulier ?',
        response: 'Le premier palier de diagnostic permet de tester l’approche sur un cas concret avant toute suite.',
      },
    ],
    landingCopy: {
      headline: `Résolvez concrètement : ${input.problemToSolve.slice(0, 75)}`,
      subheadline: `Une approche structurée pour ${input.targetAudience.toLowerCase()}, sans complexité superflue ni promesse irréaliste.`,
      benefits: [
        'Périmètre clair et livrables définis dès le départ',
        'Méthode adaptée à vos contraintes réelles de temps',
        'Suivi pragmatique basé sur des retours observables',
      ],
      cta: 'Réserver un échange de cadrage de 20 minutes',
    },
    disclaimer:
      'Mode démonstration : ces propositions d’offres servent de cadre de réflexion. Les résultats commerciaux dépendent de votre marché et de votre exécution.',
  };
}

export function generateDemoTasksSuggestion(input: {
  projectTitle: string;
  targetAudience: string;
  shortTermGoal: string;
  existingTasks: Array<{ title: string }>;
  focusPrompt?: string;
}): AiGeneratedTasksResult {
  const existingTitles = new Set(input.existingTasks.map((t) => t.title.trim().toLowerCase()));
  const focus = input.focusPrompt?.trim();

  const candidates: AiGeneratedTasksResult['tasks'] = focus
    ? [
        {
          title: `Cadrer le livrable principal pour : ${focus.slice(0, 80)}`,
          description: `Définir précisément le résultat attendu et les 2 critères de validation auprès de ${input.targetAudience.slice(0, 90)}.`,
          priority: 'haute',
          phase: 'Validation',
        },
        {
          title: `Préparer un premier test terrain autour de « ${focus.slice(0, 60)} »`,
          description: 'Réaliser une version minimale testable en 48h et la soumettre à 3 contacts qualifiés.',
          priority: 'haute',
          phase: 'Offre',
        },
        {
          title: 'Rédiger un brouillon de présentation dans le Studio IA',
          description: 'Transformer ce point en publication courte ou script vidéo prêt à relire.',
          priority: 'moyenne',
          phase: 'Contenu',
        },
        {
          title: 'Mesurer les retours obtenus et ajuster la suite',
          description: `Noter les objections ou questions reçues pour progresser vers : ${input.shortTermGoal.slice(0, 90)}.`,
          priority: 'basse',
          phase: 'Suivi',
        },
      ]
    : [
        {
          title: `Contacter 5 prospects cibles (${input.targetAudience.slice(0, 55)})`,
          description: 'Poser 3 questions ouvertes en message direct ou WhatsApp pour vérifier leurs priorités actuelles.',
          priority: 'haute',
          phase: 'Validation',
        },
        {
          title: 'Simplifier la page ou fiche de présentation de l’offre',
          description: 'Mettre en avant le problème traité, le périmètre exact et la prochaine étape concrète.',
          priority: 'haute',
          phase: 'Offre',
        },
        {
          title: 'Créer une vidéo courte 9:16 + un post éducatif lié',
          description: 'Utiliser le Studio Vidéo 3D et le Studio IA pour préparer deux brouillons complémentaires.',
          priority: 'moyenne',
          phase: 'Contenu',
        },
        {
          title: 'Bloquer 2 créneaux fixes de publication dans le Calendrier',
          description: `Maintenir un rythme régulier orienté vers l’objectif : ${input.shortTermGoal.slice(0, 90)}.`,
          priority: 'moyenne',
          phase: 'Lancement',
        },
      ];

  const filtered = candidates.filter((c) => !existingTitles.has(c.title.toLowerCase()));
  return {
    summary: focus
      ? `Plan d’action structuré en ${filtered.length || candidates.length} étapes concrètes autour de votre objectif « ${focus.slice(0, 80)} ».`
      : `Suggestions prioritaires calculées à partir du positionnement de « ${input.projectTitle.slice(0, 60)} » et de vos tâches existantes.`,
    tasks: filtered.length > 0 ? filtered : candidates,
    disclaimer:
      'Suggestions générées localement en secours/démonstration : modifiez ou supprimez librement chaque tâche selon votre contexte.',
  };
}
