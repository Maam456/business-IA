import type { VideoAspectRatio, VideoScene, VideoStoryboard, VideoStylePreset } from '../types';

export interface VideoDimensions {
  width: number;
  height: number;
}

export function getVideoDimensions(aspectRatio: VideoAspectRatio): VideoDimensions {
  if (aspectRatio === '16:9') return { width: 1280, height: 720 };
  if (aspectRatio === '1:1') return { width: 1080, height: 1080 };
  return { width: 720, height: 1280 };
}

interface ThemePalette {
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  surface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentSecondary: string;
  captionBg: string;
  captionText: string;
  isLight?: boolean;
}

const THEMES: Record<VideoStylePreset, ThemePalette> = {
  executive_sapphire: {
    bgTop: '#050811',
    bgBottom: '#0C1730',
    gridColor: 'rgba(56, 189, 248, 0.22)',
    surface: 'rgba(11, 17, 32, 0.88)',
    border: 'rgba(59, 130, 246, 0.42)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    accentSecondary: '#E5B85B',
    captionBg: 'rgba(5, 8, 17, 0.90)',
    captionText: '#F8FAFC',
  },
  obsidian_gold: {
    bgTop: '#06070B',
    bgBottom: '#151926',
    gridColor: 'rgba(229, 184, 91, 0.22)',
    surface: 'rgba(13, 17, 28, 0.9)',
    border: 'rgba(212, 168, 83, 0.44)',
    textPrimary: '#FFFFFF',
    textSecondary: '#D6D9E2',
    accent: '#E5B85B',
    accentSecondary: '#38BDF8',
    captionBg: 'rgba(6, 7, 11, 0.92)',
    captionText: '#F8FAFC',
  },
  orbit_night: {
    bgTop: '#060D1A',
    bgBottom: '#0E1C36',
    gridColor: 'rgba(56, 189, 248, 0.2)',
    surface: 'rgba(15, 29, 54, 0.85)',
    border: 'rgba(56, 189, 248, 0.35)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    accentSecondary: '#E5B85B',
    captionBg: 'rgba(6, 13, 26, 0.88)',
    captionText: '#F8FAFC',
  },
  graphite_studio: {
    bgTop: '#0B1120',
    bgBottom: '#1E293B',
    gridColor: 'rgba(148, 163, 184, 0.22)',
    surface: 'rgba(15, 23, 42, 0.88)',
    border: 'rgba(148, 163, 184, 0.32)',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    accent: '#60A5FA',
    accentSecondary: '#E5B85B',
    captionBg: 'rgba(11, 17, 32, 0.92)',
    captionText: '#F8FAFC',
  },
  editorial_light: {
    bgTop: '#F8FAFC',
    bgBottom: '#E2E8F0',
    gridColor: 'rgba(15, 23, 42, 0.1)',
    surface: 'rgba(255, 255, 255, 0.92)',
    border: 'rgba(15, 23, 42, 0.14)',
    textPrimary: '#0B1120',
    textSecondary: '#334155',
    accent: '#2563EB',
    accentSecondary: '#B45309',
    captionBg: 'rgba(11, 17, 32, 0.94)',
    captionText: '#F8FAFC',
    isLight: true,
  },
  lime_contrast: {
    bgTop: '#050B14',
    bgBottom: '#0A1E2E',
    gridColor: 'rgba(163, 230, 53, 0.2)',
    surface: 'rgba(10, 26, 40, 0.88)',
    border: 'rgba(163, 230, 53, 0.42)',
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#A3E635',
    accentSecondary: '#38BDF8',
    captionBg: 'rgba(5, 11, 20, 0.92)',
    captionText: '#A3E635',
  },
};

export function getTotalDurationSec(scenes: VideoScene[]): number {
  const sum = scenes.reduce((acc, s) => acc + Math.max(2, Number(s.durationSec) || 4), 0);
  return Math.max(4, sum);
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function project3D(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  fov: number,
): { sx: number; sy: number; scale: number } {
  const depth = Math.max(120, fov + z);
  const scale = fov / depth;
  return {
    sx: cx + x * scale,
    sy: cy + y * scale,
    scale,
  };
}

function drawPerspective3DScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  theme: ThemePalette,
) {
  const isVertical = height > width;
  const horizonY = height * (isVertical ? 0.54 : 0.62);
  const vanishX = width * 0.5;

  // Perspective 3D Architectural Floor Grid
  ctx.save();
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = theme.isLight ? 0.45 : 0.65;

  const numRays = 12;
  for (let i = -numRays / 2; i <= numRays / 2; i++) {
    const bottomX = vanishX + i * (width * 0.18);
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 16, horizonY);
    ctx.lineTo(bottomX, height);
    ctx.stroke();
  }

  const scroll = (time * 0.45) % 1;
  for (let r = 0; r < 7; r++) {
    const t = Math.pow((r + scroll) / 7, 1.8);
    const y = horizonY + t * (height - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // 3D Projected Gyroscope Core & Wireframe Octahedron
  const cx = isVertical ? width * 0.72 : width * 0.79;
  const cy = isVertical ? height * 0.2 : height * 0.36;
  const radius = Math.min(width, height) * 0.21;
  const fov = 560;

  ctx.save();
  // Ambient glow behind 3D gyroscope
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.65);
  glow.addColorStop(0, theme.accent + '44');
  glow.addColorStop(0.55, theme.accentSecondary + '18');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.65, 0, Math.PI * 2);
  ctx.fill();

  // Draw two tilted 3D orbital rings sampled in 3D space
  const drawRing3D = (r: number, tiltX: number, tiltY: number, rotZ: number, color: string) => {
    const steps = 42;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x0 = Math.cos(a) * r;
      const y0 = Math.sin(a) * r;
      const z0 = 0;

      // Rotate around X
      const y1 = y0 * Math.cos(tiltX) - z0 * Math.sin(tiltX);
      const z1 = y0 * Math.sin(tiltX) + z0 * Math.cos(tiltX);
      // Rotate around Y
      const x2 = x0 * Math.cos(tiltY + rotZ) + z1 * Math.sin(tiltY + rotZ);
      const z2 = -x0 * Math.sin(tiltY + rotZ) + z1 * Math.cos(tiltY + rotZ);

      const p = project3D(x2, y1, z2, cx, cy, fov);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();
  };

  ctx.globalAlpha = 0.72;
  drawRing3D(radius * 1.25, 1.05, 0.35, time * 0.45, theme.accent);
  ctx.globalAlpha = 0.55;
  drawRing3D(radius * 0.92, -0.78, -0.45, -time * 0.62, theme.accentSecondary);

  // Rotating 3D wireframe octahedron vertices
  const octSize = radius * 0.48;
  const rawVerts = [
    [0, -octSize, 0],
    [0, octSize, 0],
    [octSize, 0, 0],
    [-octSize, 0, 0],
    [0, 0, octSize],
    [0, 0, -octSize],
  ];
  const edges = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  const ry = time * 0.9;
  const rx = 0.42;
  const projected = rawVerts.map(([vx, vy, vz]) => {
    const x1 = vx * Math.cos(ry) + vz * Math.sin(ry);
    const z1 = -vx * Math.sin(ry) + vz * Math.cos(ry);
    const y2 = vy * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = vy * Math.sin(rx) + z1 * Math.cos(rx);
    return project3D(x1, y2, z2, cx, cy, fov);
  });

  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = theme.accentSecondary;
  ctx.lineWidth = 2.2;
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(projected[a].sx, projected[a].sy);
    ctx.lineTo(projected[b].sx, projected[b].sy);
    ctx.stroke();
  }

  // Orbiting 3D satellite beads
  for (let n = 0; n < 3; n++) {
    const a = time * (0.9 + n * 0.25) + (n * Math.PI * 2) / 3;
    const rOrbit = radius * (1.05 + n * 0.14);
    const bx = Math.cos(a) * rOrbit;
    const by = Math.sin(a * 0.7) * (rOrbit * 0.35);
    const bz = Math.sin(a) * rOrbit;
    const p = project3D(bx, by, bz, cx, cy, fov);
    ctx.fillStyle = n % 2 === 0 ? theme.accent : theme.accentSecondary;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(4, 7 * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  storyboard: Pick<
    VideoStoryboard,
    'title' | 'stylePreset' | 'brandLabel' | 'ctaText' | 'scenes' | 'aspectRatio'
  >,
  elapsedSec: number,
  backdropImage?: HTMLImageElement | null,
) {
  const { width, height } = ctx.canvas;
  const theme = THEMES[storyboard.stylePreset] || THEMES.executive_sapphire;
  const scenes = storyboard.scenes.length > 0 ? storyboard.scenes : [];
  const totalSec = getTotalDurationSec(scenes);
  const clampedTime = Math.max(0, Math.min(totalSec - 0.001, elapsedSec));

  let cursor = 0;
  let activeIdx = 0;
  let sceneElapsed = 0;
  let sceneDuration = 4;

  for (let i = 0; i < scenes.length; i++) {
    const d = Math.max(2, Number(scenes[i].durationSec) || 4);
    if (clampedTime >= cursor && clampedTime < cursor + d) {
      activeIdx = i;
      sceneElapsed = clampedTime - cursor;
      sceneDuration = d;
      break;
    }
    cursor += d;
  }

  const scene = scenes[activeIdx] ?? {
    headline: storyboard.title,
    subtext: '',
    keyStat: 'Business IA',
    narration: '',
    visualDirection: '',
    durationSec: 4,
  };

  const enterProgress = easeOutCubic(Math.min(1, sceneElapsed / 0.55));
  const globalProgress = clampedTime / totalSec;
  const isVertical = height > width;
  const padX = Math.round(width * 0.085);
  const contentWidth = width - padX * 2;

  // 1. Background gradient (or AI DALL-E visual backdrop + dark executive scrim)
  const grad = ctx.createLinearGradient(0, 0, width * 0.65, height);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (backdropImage && backdropImage.complete && backdropImage.naturalWidth > 0) {
    ctx.save();
    const scale = Math.max(width / backdropImage.naturalWidth, height / backdropImage.naturalHeight);
    const drawW = backdropImage.naturalWidth * scale;
    const drawH = backdropImage.naturalHeight * scale;
    const zoom = 1 + (clampedTime / totalSec) * 0.06;
    ctx.globalAlpha = theme.isLight ? 0.25 : 0.42;
    ctx.drawImage(
      backdropImage,
      (width - drawW * zoom) / 2,
      (height - drawH * zoom) / 2,
      drawW * zoom,
      drawH * zoom,
    );
    ctx.restore();

    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, theme.isLight ? 'rgba(248,250,252,0.72)' : 'rgba(5,8,17,0.72)');
    scrim.addColorStop(1, theme.isLight ? 'rgba(226,232,240,0.88)' : 'rgba(5,8,17,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Real 3D Perspective Horizon Grid + Orbiting Gyroscope
  drawPerspective3DScene(ctx, width, height, clampedTime, theme);

  // 3. Top Header: Brand + Scene Counter
  const topY = Math.round(height * (isVertical ? 0.06 : 0.08));
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `600 ${Math.round(width * (isVertical ? 0.032 : 0.019))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText(storyboard.brandLabel || 'Business IA', padX, topY);

  const counterText = `${String(activeIdx + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`;
  ctx.font = `500 ${Math.round(width * (isVertical ? 0.028 : 0.017))}px "JetBrains Mono", monospace`;
  const counterW = ctx.measureText(counterText).width;
  ctx.fillText(counterText, width - padX - counterW, topY);

  // 4. Key Stat / Scene Marker
  const slideOffset = (1 - enterProgress) * 26;
  ctx.save();
  ctx.globalAlpha = enterProgress;

  const markerY = Math.round(height * (isVertical ? 0.29 : 0.24)) + slideOffset;
  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(width * (isVertical ? 0.034 : 0.02))}px "JetBrains Mono", monospace`;
  ctx.fillText((scene.keyStat || `Séquence ${activeIdx + 1}`).toUpperCase(), padX, markerY);

  // 5. Kinetic Headline
  const headlineSize = Math.round(width * (isVertical ? 0.072 : height === width ? 0.056 : 0.048));
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 ${headlineSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  const headlineLines = wrapLines(ctx, scene.headline, contentWidth * (isVertical ? 0.98 : 0.72), 3);
  const headlineStartY = markerY + Math.round(headlineSize * 0.65);
  const headlineLineHeight = Math.round(headlineSize * 1.15);

  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, padX, headlineStartY + idx * headlineLineHeight);
  });

  // 6. Accent hairline divider
  const dividerY = headlineStartY + headlineLines.length * headlineLineHeight + Math.round(height * 0.028);
  ctx.fillStyle = theme.accentSecondary;
  ctx.fillRect(padX, dividerY, Math.round(width * 0.16 * enterProgress), 4);

  // 7. Subtext body
  const subSize = Math.round(width * (isVertical ? 0.038 : height === width ? 0.03 : 0.024));
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
  const subLines = wrapLines(ctx, scene.subtext, contentWidth * (isVertical ? 0.94 : 0.68), 4);
  const subStartY = dividerY + Math.round(height * 0.034);
  const subLineHeight = Math.round(subSize * 1.42);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, padX, subStartY + idx * subLineHeight);
  });
  ctx.restore();

  // 8. Narration / CTA Caption Bar near bottom
  const isFinalScene = activeIdx === scenes.length - 1 && sceneElapsed > sceneDuration * 0.55;
  const captionDisplay = isFinalScene && storyboard.ctaText ? storyboard.ctaText : scene.narration;

  if (captionDisplay) {
    const capSize = Math.round(width * (isVertical ? 0.032 : 0.02));
    ctx.font = `500 ${capSize}px "Plus Jakarta Sans", sans-serif`;
    const capLines = wrapLines(ctx, captionDisplay, contentWidth - 48, 2);
    const boxH = capLines.length * Math.round(capSize * 1.45) + 32;
    const boxY = height - Math.round(height * 0.13) - boxH;

    ctx.fillStyle = theme.captionBg;
    drawRoundedRect(ctx, padX, boxY, contentWidth, boxH, 14);
    ctx.fill();
    ctx.strokeStyle = isFinalScene ? theme.accentSecondary : theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isFinalScene ? theme.accentSecondary : theme.captionText;
    ctx.textBaseline = 'top';
    capLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 24, boxY + 16 + idx * Math.round(capSize * 1.45));
    });
  }

  // 9. Bottom Timeline Progress Track
  const trackY = height - Math.round(height * 0.052);
  const trackH = 6;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  drawRoundedRect(ctx, padX, trackY, contentWidth, trackH, 3);
  ctx.fill();

  ctx.fillStyle = theme.accent;
  drawRoundedRect(ctx, padX, trackY, Math.max(8, contentWidth * globalProgress), trackH, 3);
  ctx.fill();
}

export interface RenderedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
}

async function loadOptionalImage(dataUrl?: string): Promise<HTMLImageElement | null> {
  if (!dataUrl) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function renderStoryboardToVideo(
  storyboard: Pick<
    VideoStoryboard,
    'title' | 'stylePreset' | 'brandLabel' | 'ctaText' | 'scenes' | 'aspectRatio' | 'backdropDataUrl' | 'audioBase64'
  >,
  onProgress?: (pct: number) => void,
): Promise<RenderedVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error("L'export vidéo MediaRecorder n'est pas pris en charge par ce navigateur.");
  }

  const { width, height } = getVideoDimensions(storyboard.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible d’initialiser le moteur graphique Canvas.');
  }

  const backdropImg = await loadOptionalImage(storyboard.backdropDataUrl);

  const fps = 30;
  const totalSec = getTotalDurationSec(storyboard.scenes);
  const videoStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream(videoStream.getVideoTracks());

  // Optional audio track (either OpenAI TTS voiceover or subtle ambient synth pad)
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let oscNode: OscillatorNode | null = null;

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();

      if (storyboard.audioBase64) {
        const buffer = await audioCtx.decodeAudioData(base64ToArrayBuffer(storyboard.audioBase64));
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = buffer;
        audioSource.connect(dest);
        audioSource.start(0);
      } else {
        // Subtle warm harmonic pulse at very low volume so video tracks always mux cleanly
        oscNode = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscNode.type = 'sine';
        oscNode.frequency.value = 110;
        gain.gain.value = 0.008;
        oscNode.connect(gain);
        gain.connect(dest);
        oscNode.start();
      }
      dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    }
  } catch {
    // Proceed cleanly with video-only stream if Web Audio is blocked
  }

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  const selectedMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

  const recorder = selectedMime
    ? new MediaRecorder(combinedStream, { mimeType: selectedMime, videoBitsPerSecond: 3_600_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<RenderedVideoResult>((resolve, reject) => {
    let intervalId = 0;
    let finished = false;

    const cleanupAudio = () => {
      try {
        audioSource?.stop();
        oscNode?.stop();
        void audioCtx?.close();
      } catch {
        // Ignore cleanup errors
      }
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(intervalId);
      cleanupAudio();
      combinedStream.getTracks().forEach((t) => t.stop());
      reject(new Error('Erreur lors de l’encodage vidéo.'));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(intervalId);
      cleanupAudio();
      combinedStream.getTracks().forEach((t) => t.stop());
      const finalMime = selectedMime || 'video/webm';
      const blob = new Blob(chunks, { type: finalMime });
      if (blob.size === 0) {
        reject(new Error('Le fichier vidéo généré est vide. Réessayez dans un onglet actif.'));
        return;
      }
      const extension: 'webm' | 'mp4' = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);
      resolve({ blob, url, mimeType: finalMime, extension });
    };

    renderVideoFrame(ctx, storyboard, 0, backdropImg);
    recorder.start(250);
    const startMs = performance.now();

    // Deterministic timer so frame pumping never stalls even under heavy UI work
    intervalId = window.setInterval(() => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      if (elapsedSec >= totalSec) {
        window.clearInterval(intervalId);
        renderVideoFrame(ctx, storyboard, totalSec - 0.01, backdropImg);
        onProgress?.(100);
        if (recorder.state === 'recording') {
          recorder.stop();
        }
        return;
      }
      renderVideoFrame(ctx, storyboard, elapsedSec, backdropImg);
      onProgress?.(Math.min(99, Math.round((elapsedSec / totalSec) * 100)));
    }, 33);
  });
}

export async function renderStoryboardToWebM(
  storyboard: Pick<
    VideoStoryboard,
    'title' | 'stylePreset' | 'brandLabel' | 'ctaText' | 'scenes' | 'aspectRatio' | 'backdropDataUrl' | 'audioBase64'
  >,
  onProgress?: (pct: number) => void,
): Promise<Blob> {
  const res = await renderStoryboardToVideo(storyboard, onProgress);
  return res.blob;
}

export function renderThumbnailPngDataUrl(
  storyboard: Pick<
    VideoStoryboard,
    'title' | 'stylePreset' | 'brandLabel' | 'ctaText' | 'scenes' | 'aspectRatio' | 'backdropDataUrl'
  >,
  backdropImage?: HTMLImageElement | null,
): string {
  const { width, height } = getVideoDimensions(storyboard.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  renderVideoFrame(ctx, storyboard, 0.7, backdropImage);
  return canvas.toDataURL('image/png');
}
