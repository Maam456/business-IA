import {
  CalendarPlus,
  Download,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  requestVideoStoryboard,
  requestVideoVisual,
  requestVideoVoiceover,
} from '../lib/aiClient';
import {
  getTotalDurationSec,
  getVideoDimensions,
  renderStoryboardToVideo,
  renderThumbnailPngDataUrl,
  renderVideoFrame,
} from '../lib/videoRenderer';
import type {
  BrandVoiceProfile,
  BusinessProject,
  TonePreference,
  VideoAspectRatio,
  VideoScene,
  VideoStoryboard,
  VideoStylePreset,
} from '../types';

interface VideoStudioPanelProps {
  aiConfigured: boolean;
  activeProject: BusinessProject | null;
  activeBrandVoice: BrandVoiceProfile | null;
  defaultTone: TonePreference;
  savedVideos: VideoStoryboard[];
  onSaveVideoStoryboard: (
    video: Omit<VideoStoryboard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteVideoStoryboard: (videoId: string) => Promise<void>;
  onScheduleVideo: (video: VideoStoryboard) => Promise<void>;
}

const STYLE_LABELS: Record<VideoStylePreset, string> = {
  executive_sapphire: 'Obsidienne Saphir 3D (Signature Exécutive)',
  obsidian_gold: 'Obsidienne & Or Champagne 3D',
  orbit_night: 'Nuit Orbitale (Bleu Nuit & Saphir)',
  graphite_studio: 'Graphite Studio (Bleu Acier)',
  editorial_light: 'Éditorial Clair (Contraste Net)',
  lime_contrast: 'Contraste Citron & Saphir',
};

const RATIO_LABELS: Record<VideoAspectRatio, string> = {
  '9:16': '9:16 Vertical (TikTok / Reels / Shorts)',
  '16:9': '16:9 Paysage (YouTube / LinkedIn)',
  '1:1': '1:1 Carré (Feed LinkedIn / Instagram)',
};

export const VideoStudioPanel: React.FC<VideoStudioPanelProps> = ({
  aiConfigured,
  activeProject,
  activeBrandVoice,
  defaultTone,
  savedVideos,
  onSaveVideoStoryboard,
  onDeleteVideoStoryboard,
  onScheduleVideo,
}) => {
  const [topic, setTopic] = useState('');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('9:16');
  const [stylePreset, setStylePreset] = useState<VideoStylePreset>('executive_sapphire');
  const [targetDurationSec, setTargetDurationSec] = useState<number>(16);

  const [generating, setGenerating] = useState(false);
  const [generatingVoice, setGeneratingVoice] = useState(false);
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [currentVideo, setCurrentVideo] = useState<VideoStoryboard>(() => {
    if (savedVideos[0]) return savedVideos[0];
    return {
      id: 'draft_local',
      ownerId: 'demo',
      projectId: activeProject?.id || 'demo_proj_atelier',
      title: 'Structurer son offre en 3 étapes',
      hook: 'Pourquoi vos clients hésitent avant de vous répondre',
      aspectRatio: '9:16',
      stylePreset: 'executive_sapphire',
      brandLabel: activeProject?.title.split('—')[0].trim().slice(0, 40) || 'Business IA',
      captionText: 'Présentation courte prête à être exportée en vidéo 3D HD.',
      ctaText: 'Posez votre question en commentaire pour recevoir la trame.',
      rationale: 'Structure en 4 scènes calibrées pour une lecture claire sur mobile et ordinateur.',
      scenes: [
        {
          headline: 'Clarifiez votre offre en 1 phrase',
          subtext: 'Un message flou fait perdre l’attention dès les 3 premières secondes.',
          keyStat: '01 · Accroche',
          narration: 'Avant de multiplier les publications, vérifiez si votre lecteur comprend votre offre en 5 secondes.',
          visualDirection: 'Ouverture 3D obsidienne avec anneaux gyroscopiques.',
          durationSec: 4,
        },
        {
          headline: 'Nommez un problème concret',
          subtext: 'Parlez de la difficulté vécue au quotidien par votre public cible.',
          keyStat: '02 · Problème',
          narration: 'Décrivez la situation réelle qui freine vos clients cette semaine.',
          visualDirection: 'Transition latérale sur le repère 02.',
          durationSec: 4,
        },
        {
          headline: 'Montrez la première étape',
          subtext: 'Donnez une méthode vérifiable applicable en moins de 15 minutes.',
          keyStat: '03 · Méthode',
          narration: 'Partagez un cadre simple avec 2 ou 3 actions immédiates.',
          visualDirection: 'Mise en avant de la méthode structurée.',
          durationSec: 4,
        },
        {
          headline: 'Invitez à l’échange',
          subtext: 'Terminez par une question ouverte sans promesse irréaliste.',
          keyStat: '04 · Action',
          narration: 'Proposez aux personnes intéressées de comparer avec leur situation.',
          visualDirection: 'Carton final avec appel à l’action.',
          durationSec: 4,
        },
      ],
    };
  });

  // Player & cached backdrop image
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);
  const [backdropReadyTick, setBackdropReadyTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTimeSec, setPlayTimeSec] = useState(0);
  const [videoDownloadUrl, setVideoDownloadUrl] = useState<string | null>(null);
  const [videoExt, setVideoExt] = useState<'webm' | 'mp4'>('webm');

  const totalSec = useMemo(() => getTotalDurationSec(currentVideo.scenes), [currentVideo.scenes]);
  const dims = useMemo(() => getVideoDimensions(currentVideo.aspectRatio), [currentVideo.aspectRatio]);

  useEffect(() => {
    if (!currentVideo.backdropDataUrl) {
      backdropImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      backdropImgRef.current = img;
      setBackdropReadyTick((t) => t + 1);
    };
    img.src = currentVideo.backdropDataUrl;
  }, [currentVideo.backdropDataUrl]);

  // Draw current frame whenever time or video data changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, currentVideo, playTimeSec, backdropImgRef.current);
  }, [currentVideo, playTimeSec, dims, backdropReadyTick]);

  // Smooth Playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setPlayTimeSec((prev) => {
        const next = prev + dt;
        if (next >= totalSec) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalSec]);

  useEffect(() => {
    return () => {
      if (videoDownloadUrl) URL.revokeObjectURL(videoDownloadUrl);
    };
  }, [videoDownloadUrl]);

  const buildVideoFromPrompt = async (autoExport: boolean) => {
    if (!topic.trim()) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setGenerating(true);
    setIsPlaying(false);
    setPlayTimeSec(0);

    try {
      const res = await requestVideoStoryboard(
        {
          projectTitle: activeProject?.title || 'Mon projet Business IA',
          targetAudience: activeProject?.targetAudience || 'Audience ciblée',
          topic: topic.trim(),
          aspectRatio,
          targetDurationSec,
          tone: defaultTone,
          brandVoice: activeBrandVoice,
        },
        aiConfigured,
      );

      const nextVideo: VideoStoryboard = {
        ...res.data,
        id: `vid_preview_${Date.now()}`,
        ownerId: 'local',
        projectId: activeProject?.id || 'demo_proj_atelier',
        stylePreset,
      };

      setCurrentVideo(nextVideo);
      setTopic('');
      // Immediately start live 3D playback preview
      setIsPlaying(true);

      if (autoExport) {
        setGenerating(false);
        await exportVideoDirect(nextVideo);
      } else {
        setNoticeMsg(
          res.fallbackReason
            ? `${res.fallbackReason} Lecture lancée dans le lecteur 3D.`
            : res.isDemo
            ? 'Vidéo 3D assemblée en mode démonstration. Lecture en cours — cliquez sur « Exporter la vidéo HD » pour enregistrer le fichier.'
            : 'Vidéo 3D générée par l’assistant IA. Lecture lancée directement — exportez en un clic.',
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la création vidéo.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateStoryboard = async (e: React.FormEvent) => {
    e.preventDefault();
    await buildVideoFromPrompt(false);
  };

  const handleUpdateScene = (idx: number, patch: Partial<VideoScene>) => {
    setCurrentVideo((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const exportVideoDirect = async (target: VideoStoryboard = currentVideo) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setExporting(true);
    setExportProgress(0);
    setIsPlaying(false);
    try {
      const rendered = await renderStoryboardToVideo(target, (pct) => setExportProgress(pct));
      if (videoDownloadUrl) URL.revokeObjectURL(videoDownloadUrl);
      setVideoDownloadUrl(rendered.url);
      setVideoExt(rendered.extension);
      const a = document.createElement('a');
      a.href = rendered.url;
      a.download = `business-ia-video-${target.aspectRatio.replace(':', 'x')}-${Date.now()}.${rendered.extension}`;
      a.click();
      setNoticeMsg(
        `Vidéo HD (${rendered.extension.toUpperCase()}) générée avec succès et prête dans le lecteur ci-dessous.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible d'exporter la vidéo.");
    } finally {
      setExporting(false);
    }
  };

  const handleAddVoiceover = async () => {
    setErrorMsg(null);
    setGeneratingVoice(true);
    try {
      const fullNarration = currentVideo.scenes
        .map((s) => s.narration)
        .filter(Boolean)
        .join('. ');
      const res = await requestVideoVoiceover(fullNarration || currentVideo.title, 'onyx');
      if (res.mode === 'live' && res.audioBase64) {
        setCurrentVideo((prev) => ({ ...prev, audioBase64: res.audioBase64 ?? undefined }));
        setNoticeMsg(
          'Voix-off studio générée (OpenAI TTS). Elle sera incluse automatiquement dans votre export vidéo.',
        );
      } else if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fullNarration || currentVideo.title);
        utter.lang = 'fr-FR';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
        setIsPlaying(true);
        setPlayTimeSec(0);
        setNoticeMsg(
          'Aperçu vocal lancé via la synthèse vocale du navigateur (configurez OPENAI_API_KEY dans Settings > Secrets pour intégrer la voix MP3 dans le fichier vidéo).',
        );
      } else {
        setNoticeMsg('Synthèse vocale non disponible sur ce navigateur.');
      }
    } finally {
      setGeneratingVoice(false);
    }
  };

  const handleGenerateAiBackdrop = async () => {
    setErrorMsg(null);
    setGeneratingVisual(true);
    try {
      const prompt = `${currentVideo.title} — ${currentVideo.scenes[0]?.visualDirection || 'architecture 3D abstraite professionnelle bleu nuit et or champagne'}`;
      const res = await requestVideoVisual(prompt, currentVideo.aspectRatio);
      if (res.mode === 'live' && res.imageDataUrl) {
        setCurrentVideo((prev) => ({ ...prev, backdropDataUrl: res.imageDataUrl ?? undefined }));
        setNoticeMsg('Fond visuel IA haute définition intégré derrière le moteur 3D.');
      } else {
        setNoticeMsg(
          'Rendu 3D procédural actif (ajoutez OPENAI_API_KEY dans Settings > Secrets pour générer aussi des décors photo/DALL-E 3).',
        );
      }
    } finally {
      setGeneratingVisual(false);
    }
  };

  const handleDownloadThumbnail = () => {
    const dataUrl = renderThumbnailPngDataUrl(currentVideo, backdropImgRef.current);
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `business-ia-miniature-${Date.now()}.png`;
    a.click();
    setNoticeMsg('Miniature PNG haute résolution téléchargée.');
  };

  const handleSaveToLibrary = async () => {
    setErrorMsg(null);
    await onSaveVideoStoryboard({
      projectId: activeProject?.id || 'demo_proj_atelier',
      title: currentVideo.title,
      hook: currentVideo.hook,
      aspectRatio: currentVideo.aspectRatio,
      stylePreset: currentVideo.stylePreset,
      brandLabel: currentVideo.brandLabel,
      captionText: currentVideo.captionText,
      ctaText: currentVideo.ctaText,
      rationale: currentVideo.rationale,
      backdropDataUrl: currentVideo.backdropDataUrl,
      scenes: currentVideo.scenes,
    });
    setNoticeMsg('Projet vidéo enregistré dans votre bibliothèque.');
  };

  return (
    <div className="space-y-6">
      {/* Transparency banner */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 text-xs leading-relaxed text-slate-300">
        <strong className="text-white">Moteur Vidéo 3D Direct (Multi-IA + Rendu HD navigateur) :</strong>{' '}
        décrivez votre sujet pour générer les 4 séquences, lancez l’aperçu 3D en temps réel et exportez directement le fichier vidéo (<span className="font-mono-tabular text-sky-300">.webm / .mp4</span>) ainsi que la miniature (<span className="font-mono-tabular text-amber-300">.png</span>). Relisez chaque texte avant publication.
      </div>

      {/* Generator Bar */}
      <form
        onSubmit={(e) => void handleGenerateStoryboard(e)}
        className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-400">Format vidéo</label>
            <select
              value={aspectRatio}
              onChange={(e) => {
                const ratio = e.target.value as VideoAspectRatio;
                setAspectRatio(ratio);
                setCurrentVideo((prev) => ({ ...prev, aspectRatio: ratio }));
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-slate-100"
            >
              {(Object.keys(RATIO_LABELS) as VideoAspectRatio[]).map((r) => (
                <option key={r} value={r}>
                  {RATIO_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400">Direction visuelle 3D</label>
            <select
              value={stylePreset}
              onChange={(e) => {
                const preset = e.target.value as VideoStylePreset;
                setStylePreset(preset);
                setCurrentVideo((prev) => ({ ...prev, stylePreset: preset }));
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-slate-100"
            >
              {(Object.keys(STYLE_LABELS) as VideoStylePreset[]).map((s) => (
                <option key={s} value={s}>
                  {STYLE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400">Durée cible</label>
            <select
              value={targetDurationSec}
              onChange={(e) => setTargetDurationSec(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-slate-100"
            >
              <option value={12}>12 secondes (Hook ultra-court)</option>
              <option value={16}>16 secondes (Standard TikTok / Reels)</option>
              <option value={24}>24 secondes (Explication structurée)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row">
          <input
            type="text"
            maxLength={400}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Sujet de la vidéo à générer (ex. : 3 erreurs à éviter quand on lance une offre de conseil)..."
            className="flex-1 rounded-lg border border-slate-700 bg-[#111A2E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={generating || !topic.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {generating ? 'Génération...' : 'Générer l’aperçu 3D'}
            </button>
            <button
              type="button"
              disabled={generating || exporting || !topic.trim()}
              onClick={() => void buildVideoFromPrompt(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E5B85B] px-4 py-2.5 text-sm font-semibold text-[#050811] hover:bg-[#F0C872] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              Générer + Exporter HD
            </button>
          </div>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/50 p-4 text-sm text-red-200">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-sky-700/50 bg-sky-950/40 p-3.5 text-sm text-sky-200">
          {noticeMsg}
        </div>
      )}

      {/* Main Split: Live Canvas Video Player + Scene Timeline Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Player & Render Actions */}
        <div className="rounded-xl border border-slate-800 bg-[#060913] p-5 text-white lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-sky-400">
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              Moteur 3D temps réel
            </span>
            <span className="font-mono-tabular">
              {dims.width}×{dims.height} · {totalSec}s
            </span>
          </div>

          <div className="flex items-center justify-center rounded-lg border border-slate-800/80 bg-[#03050A] p-3">
            <canvas
              ref={canvasRef}
              className="max-h-[400px] w-auto max-w-full rounded"
              aria-label="Lecteur vidéo interactif Business IA"
            />
          </div>

          {/* Scrubbing & Playback Bar */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause' : 'Lire la vidéo'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5B85B] text-[#050811] hover:bg-[#F0C872] shrink-0"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayTimeSec(0);
                }}
                aria-label="Revenir au début"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={0}
                max={totalSec}
                step={0.1}
                value={playTimeSec}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlayTimeSec(Number(e.target.value));
                }}
                aria-label="Position dans la vidéo"
                className="flex-1 accent-[#38BDF8]"
              />
              <span className="font-mono-tabular text-xs text-slate-300 shrink-0">
                {playTimeSec.toFixed(1)}s / {totalSec}s
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void exportVideoDirect()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {exporting ? `Rendu HD (${exportProgress}%)` : 'Exporter la vidéo HD'}
              </button>
              <button
                type="button"
                onClick={handleDownloadThumbnail}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0E1629] px-4 py-2.5 text-xs font-medium text-slate-200 hover:border-sky-400"
              >
                <ImageIcon className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Miniature (.png)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={generatingVoice}
                onClick={() => void handleAddVoiceover()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 disabled:opacity-50"
              >
                <Volume2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                {generatingVoice ? 'Audio en cours...' : currentVideo.audioBase64 ? 'Voix-off prête ✓' : 'Voix-off IA'}
              </button>
              <button
                type="button"
                disabled={generatingVisual}
                onClick={() => void handleGenerateAiBackdrop()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400 disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {generatingVisual ? 'Décor...' : currentVideo.backdropDataUrl ? 'Décor IA actif ✓' : 'Fond Visuel IA'}
              </button>
            </div>

            {videoDownloadUrl && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0B1120] p-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Fichier vidéo prêt ({videoExt.toUpperCase()})</span>
                  <a
                    href={videoDownloadUrl}
                    download={`business-ia-video-${Date.now()}.${videoExt}`}
                    className="font-semibold text-amber-300 underline hover:text-amber-200"
                  >
                    Télécharger
                  </a>
                </div>
                <video
                  src={videoDownloadUrl}
                  controls
                  playsInline
                  className="max-h-56 w-full rounded border border-slate-800 bg-black"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Scene-by-Scene Editor */}
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Éditeur de séquences & habillage 3D
              </h2>
              <p className="text-xs text-slate-400">
                Ajustez chaque titre, narration ou durée en direct avant l’export HD.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveToLibrary()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  void onScheduleVideo(currentVideo);
                  setNoticeMsg('Vidéo planifiée dans votre calendrier éditorial.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/60 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-900/70"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Calendrier
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-400">Titre du projet vidéo</label>
              <input
                type="text"
                maxLength={160}
                value={currentVideo.title}
                onChange={(e) => setCurrentVideo((p) => ({ ...p, title: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Signature / Marque affichée</label>
              <input
                type="text"
                maxLength={60}
                value={currentVideo.brandLabel}
                onChange={(e) => setCurrentVideo((p) => ({ ...p, brandLabel: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            {currentVideo.scenes.map((scene, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-800 bg-[#0F172A]/80 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      let start = 0;
                      for (let j = 0; j < idx; j++) {
                        start += Math.max(2, Number(currentVideo.scenes[j].durationSec) || 4);
                      }
                      setIsPlaying(false);
                      setPlayTimeSec(start + 0.6);
                    }}
                    className="font-mono-tabular text-xs font-semibold text-sky-400 hover:underline"
                  >
                    Scène {String(idx + 1).padStart(2, '0')} · Prévisualiser
                  </button>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <input
                      type="text"
                      maxLength={40}
                      value={scene.keyStat}
                      onChange={(e) => handleUpdateScene(idx, { keyStat: e.target.value })}
                      aria-label="Repère de scène"
                      className="w-32 rounded border border-slate-700 bg-[#111A2E] px-2 py-1 text-xs text-slate-100"
                    />
                    <select
                      value={scene.durationSec}
                      onChange={(e) =>
                        handleUpdateScene(idx, { durationSec: Number(e.target.value) })
                      }
                      aria-label="Durée de la scène"
                      className="font-mono-tabular rounded border border-slate-700 bg-[#111A2E] px-2 py-1 text-xs text-slate-100"
                    >
                      {[3, 4, 5, 6, 8].map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}s
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={120}
                  value={scene.headline}
                  onChange={(e) => handleUpdateScene(idx, { headline: e.target.value })}
                  placeholder="Titre affiché à l'écran"
                  className="w-full rounded border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-sm font-semibold text-white"
                />
                <input
                  type="text"
                  maxLength={220}
                  value={scene.subtext}
                  onChange={(e) => handleUpdateScene(idx, { subtext: e.target.value })}
                  placeholder="Sous-titre explicatif"
                  className="w-full rounded border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-xs text-slate-200"
                />
                <input
                  type="text"
                  maxLength={320}
                  value={scene.narration}
                  onChange={(e) => handleUpdateScene(idx, { narration: e.target.value })}
                  placeholder="Sous-titre / voix-off affichée en bas"
                  className="w-full rounded border border-slate-700 bg-[#111A2E] px-2.5 py-1 text-xs text-slate-300"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400">
              Appel à l’action final (affiché en fin de vidéo)
            </label>
            <input
              type="text"
              maxLength={200}
              value={currentVideo.ctaText}
              onChange={(e) => setCurrentVideo((p) => ({ ...p, ctaText: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-1.5 text-sm text-white"
            />
          </div>
        </div>
      </div>

      {/* Saved Video Projects Library */}
      {savedVideos.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <h3 className="font-display text-sm font-semibold text-white">
            Bibliothèque des projets vidéo ({savedVideos.length})
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedVideos.map((vid) => (
              <div
                key={vid.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-[#111A2E] p-3.5 hover:border-sky-500/60"
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayTimeSec(0);
                    setCurrentVideo(vid);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-semibold text-white">{vid.title}</div>
                  <div className="mt-1 font-mono-tabular text-xs text-slate-400">
                    {vid.aspectRatio} · {vid.scenes.length} scènes · {getTotalDurationSec(vid.scenes)}s
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteVideoStoryboard(vid.id)}
                  aria-label="Supprimer le projet vidéo"
                  className="rounded p-1 text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
