import { ChevronDown, ChevronUp } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface GrowthEngine3DProps {
  forceReducedMotion?: boolean;
}

type CameraPreset = 'overview' | 'core' | 'orbit';

const _pointerTarget = new THREE.Vector2(0, 0);

function detectLowPowerOrReduced(): boolean {
  if (typeof window === 'undefined') return true;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = window.innerWidth < 640;
  const lowCores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 2;
  return Boolean(reduced || smallScreen || lowCores);
}

export const GrowthEngine3D: React.FC<GrowthEngine3DProps> = ({
  forceReducedMotion = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [use2DFallback, setUse2DFallback] = useState<boolean>(() =>
    forceReducedMotion || detectLowPowerOrReduced(),
  );
  const [webglError, setWebglError] = useState<boolean>(false);

  // Interactive 3D Studio Controls (refs read smoothly inside rAF without recreating scene)
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);

  const presetRef = useRef<CameraPreset>('overview');
  const explodeRef = useRef<number>(0);

  useEffect(() => {
    presetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    explodeRef.current = explodeAmount;
  }, [explodeAmount]);

  useEffect(() => {
    if (forceReducedMotion) {
      setUse2DFallback(true);
    }
  }, [forceReducedMotion]);

  useEffect(() => {
    if (use2DFallback || webglError) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 340);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050811, 0.032);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 7.6);
    camera.lookAt(0, 0, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Three-point architectural lighting (Sapphire key, Warm Champagne fill, Obsidian rim)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x050811, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.1);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const engineGroup = new THREE.Group();
    scene.add(engineGroup);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Ground architectural grid for spatial depth
    const gridHelper = new THREE.GridHelper(16, 24, 0x1e3a8a, 0x0f172a);
    gridHelper.position.y = -2.45;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.45;
    scene.add(gridHelper);

    // 1. Central Sapphire Reactor Core
    const coreGeo = new THREE.IcosahedronGeometry(0.68, 1);
    geometries.push(coreGeo);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.45,
    });
    materials.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    engineGroup.add(coreMesh);

    // 2. Inner Champagne Gold Gyroscope Nucleus
    const innerGeo = new THREE.OctahedronGeometry(0.36, 0);
    geometries.push(innerGeo);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xe5b85b,
      emissive: 0xb45309,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.85,
    });
    materials.push(innerMat);
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    engineGroup.add(innerMesh);

    // 3. Optical Glass Containment Dome
    const shellGeo = new THREE.IcosahedronGeometry(0.98, 2);
    geometries.push(shellGeo);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    materials.push(shellMat);
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.renderOrder = 2;
    engineGroup.add(shellMesh);

    // 4. Equatorial Titanium Collar
    const collarGeo = new THREE.TorusGeometry(1.22, 0.045, 16, 80);
    geometries.push(collarGeo);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.88,
    });
    materials.push(collarMat);
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.rotation.x = Math.PI / 2.15;
    engineGroup.add(collarMesh);

    // 5. Three Orbital Structural Tracks
    const orbitConfigs = [
      { radius: 1.72, tube: 0.022, rx: 0.48, rz: 0.26, color: 0x38bdf8 },
      { radius: 2.24, tube: 0.02, rx: -0.58, rz: -0.34, color: 0x64748b },
      { radius: 2.74, tube: 0.02, rx: 0.2, rz: 0.72, color: 0xe5b85b },
    ];

    const orbitGroups: THREE.Group[] = [];
    orbitConfigs.forEach((cfg) => {
      const grp = new THREE.Group();
      grp.rotation.set(cfg.rx, 0, cfg.rz);

      const trackGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 14, 96);
      geometries.push(trackGeo);
      const trackMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: 0.3,
        metalness: 0.78,
        emissive: cfg.color,
        emissiveIntensity: 0.16,
      });
      materials.push(trackMat);
      const trackMesh = new THREE.Mesh(trackGeo, trackMat);
      grp.add(trackMesh);

      engineGroup.add(grp);
      orbitGroups.push(grp);
    });

    // 6. Semantic Nodes: Idées (Sapphire), Studio Vidéo (Champagne Gold), TikTok/WhatsApp (Platinum), Analyses (Ice Cyan)
    const nodeRingGeo = new THREE.TorusGeometry(0.28, 0.02, 10, 32);
    geometries.push(nodeRingGeo);

    const nodeIdeaGroup = new THREE.Group();
    const ideaGeo = new THREE.OctahedronGeometry(0.18, 0);
    geometries.push(ideaGeo);
    const ideaMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.45,
    });
    materials.push(ideaMat);
    const ideaBody = new THREE.Mesh(ideaGeo, ideaMat);
    const ideaRing = new THREE.Mesh(nodeRingGeo, collarMat);
    ideaRing.rotation.x = Math.PI / 2;
    nodeIdeaGroup.add(ideaBody, ideaRing);
    nodeIdeaGroup.position.set(1.72, 0, 0);
    orbitGroups[0].add(nodeIdeaGroup);

    const nodeVideoGroup = new THREE.Group();
    const videoGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    geometries.push(videoGeo);
    const videoMat = new THREE.MeshStandardMaterial({
      color: 0xe5b85b,
      emissive: 0xb45309,
      emissiveIntensity: 0.5,
      roughness: 0.24,
      metalness: 0.75,
    });
    materials.push(videoMat);
    const videoBody = new THREE.Mesh(videoGeo, videoMat);
    videoBody.rotation.set(0.4, 0.6, 0);
    const videoRing = new THREE.Mesh(nodeRingGeo, collarMat);
    videoRing.rotation.y = Math.PI / 3;
    nodeVideoGroup.add(videoBody, videoRing);
    nodeVideoGroup.position.set(-2.24, 0, 0);
    orbitGroups[1].add(nodeVideoGroup);

    const nodeSocialGroup = new THREE.Group();
    const socialGeo = new THREE.SphereGeometry(0.17, 20, 20);
    geometries.push(socialGeo);
    const socialMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.7,
    });
    materials.push(socialMat);
    const socialBody = new THREE.Mesh(socialGeo, socialMat);
    const socialHalo = new THREE.Mesh(nodeRingGeo, ideaMat);
    socialHalo.rotation.x = Math.PI / 2.5;
    nodeSocialGroup.add(socialBody, socialHalo);
    nodeSocialGroup.position.set(0, 2.74, 0);
    orbitGroups[2].add(nodeSocialGroup);

    const nodeAnalyticsGroup = new THREE.Group();
    const analyticsBody = new THREE.Mesh(ideaGeo, videoMat);
    nodeAnalyticsGroup.add(analyticsBody);
    nodeAnalyticsGroup.position.set(0, -2.74, 0);
    orbitGroups[2].add(nodeAnalyticsGroup);

    // 7. Instanced orbital starlight points (52 particles)
    const particleCount = 52;
    const pGeo = new THREE.SphereGeometry(0.024, 8, 8);
    geometries.push(pGeo);
    const pMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    materials.push(pMat);
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    const dummy = new THREE.Object3D();
    const pColor = new THREE.Color();
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 3.0 + (i % 6) * 0.24;
      const y = ((i % 7) - 3) * 0.38;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      const s = 0.7 + (i % 3) * 0.3;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
      pColor.setHex(i % 3 === 0 ? 0x38bdf8 : i % 5 === 0 ? 0xe5b85b : 0x475569);
      particles.setColorAt(i, pColor);
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    particles.computeBoundingSphere();
    engineGroup.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _pointerTarget.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      _pointerTarget.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      coreMesh.rotation.y += delta * 0.35;
      innerMesh.rotation.y -= delta * 0.65;
      innerMesh.rotation.x += delta * 0.25;
      shellMesh.rotation.y -= delta * 0.18;

      orbitGroups[0].rotation.z += delta * 0.42;
      orbitGroups[1].rotation.z -= delta * 0.31;
      orbitGroups[2].rotation.z += delta * 0.24;

      nodeIdeaGroup.rotation.y += delta * 0.9;
      nodeVideoGroup.rotation.x += delta * 0.8;
      nodeSocialGroup.rotation.y += delta * 0.7;
      nodeAnalyticsGroup.rotation.z += delta * 0.85;

      particles.rotation.y = elapsed * 0.05;

      // Damped Exploded Architecture View
      const ex = explodeRef.current;
      shellMesh.scale.setScalar(THREE.MathUtils.damp(shellMesh.scale.x, 1 + ex * 0.45, 5, delta));
      collarMesh.position.y = THREE.MathUtils.damp(collarMesh.position.y, -ex * 0.55, 5, delta);
      orbitGroups[0].position.z = THREE.MathUtils.damp(orbitGroups[0].position.z, ex * 0.55, 5, delta);
      orbitGroups[1].position.y = THREE.MathUtils.damp(orbitGroups[1].position.y, ex * 0.42, 5, delta);
      orbitGroups[2].position.z = THREE.MathUtils.damp(orbitGroups[2].position.z, -ex * 0.55, 5, delta);

      // Damped Camera Presets
      const p = presetRef.current;
      const targetPos =
        p === 'core'
          ? { x: 0, y: 0.45, z: 4.5 }
          : p === 'orbit'
          ? { x: 2.3, y: 2.4, z: 6.4 }
          : { x: 0, y: 1.35, z: 7.6 };

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.x, 4, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.y, 4, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.z, 4, delta);
      camera.lookAt(0, 0, 0);

      engineGroup.rotation.y = THREE.MathUtils.damp(
        engineGroup.rotation.y,
        _pointerTarget.x * 0.3,
        3.5,
        delta,
      );
      engineGroup.rotation.x = THREE.MathUtils.damp(
        engineGroup.rotation.x,
        _pointerTarget.y * 0.2,
        3.5,
        delta,
      );

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [use2DFallback, webglError]);

  const showFallback = use2DFallback || webglError;

  return (
    <div className="relative h-[380px] sm:h-[440px] lg:h-[490px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#050811]">
      {showFallback ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center p-6"
          aria-label="Schéma du moteur de croissance Business IA"
        >
          <svg
            viewBox="0 0 420 320"
            className="h-full w-full max-w-[380px]"
            role="img"
            aria-label="Noyau central et orbites Idées, Studio Vidéo et Réseaux sociaux"
          >
            <defs>
              <radialGradient id="execCoreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#050811" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="210" cy="160" r="130" fill="url(#execCoreGlow)" />
            <circle cx="210" cy="160" r="118" fill="none" stroke="#1E293B" strokeWidth="1.5" strokeDasharray="4 6" />
            <ellipse
              cx="210"
              cy="160"
              rx="142"
              ry="54"
              transform="rotate(-24 210 160)"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.72"
              strokeWidth="2"
            />
            <ellipse
              cx="210"
              cy="160"
              rx="146"
              ry="62"
              transform="rotate(28 210 160)"
              fill="none"
              stroke="#E5B85B"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
            <circle cx="210" cy="160" r="36" fill="#0C1730" stroke="#38BDF8" strokeWidth="2.5" />
            <circle cx="210" cy="160" r="15" fill="#E5B85B" />

            <g transform="translate(88, 126)">
              <circle cx="0" cy="0" r="12" fill="#0B1120" stroke="#38BDF8" strokeWidth="2" />
              <circle cx="0" cy="0" r="5" fill="#38BDF8" />
              <text x="0" y="27" textAnchor="middle" fill="#CBD5E1" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                Idées
              </text>
            </g>

            <g transform="translate(328, 112)">
              <circle cx="0" cy="0" r="12" fill="#0B1120" stroke="#E5B85B" strokeWidth="2" />
              <rect x="-4.5" y="-4.5" width="9" height="9" fill="#E5B85B" />
              <text x="0" y="27" textAnchor="middle" fill="#CBD5E1" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                Studio Vidéo
              </text>
            </g>

            <g transform="translate(220, 260)">
              <circle cx="0" cy="0" r="11" fill="#0B1120" stroke="#F8FAFC" strokeWidth="2" />
              <circle cx="0" cy="0" r="4.5" fill="#F8FAFC" />
              <text x="0" y="25" textAnchor="middle" fill="#CBD5E1" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                TikTok · WhatsApp
              </text>
            </g>
          </svg>
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" aria-label="Scène 3D moteur de croissance Business IA" />
      )}

      {/* Solid Executive Bottom Studio Control Dock (no backdrop-blur over WebGL canvas) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-end gap-2 text-xs">
        {controlsOpen && (
          <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] p-2.5">
            {!showFallback && (
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'overview', label: 'Vue globale' },
                  { id: 'core', label: 'Noyau IA' },
                  { id: 'orbit', label: 'Orbite Canaux' },
                ] as const).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCameraPreset(item.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      cameraPreset === item.id
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#111A2E] text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <label className="ml-1 hidden sm:inline-flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Éclaté</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explodeAmount}
                    onChange={(e) => setExplodeAmount(Number(e.target.value))}
                    aria-label="Vue éclatée 3D"
                    className="w-16 accent-[#E5B85B]"
                  />
                </label>
              </div>
            )}
            {showFallback && (
              <span className="text-[11px] text-slate-300">
                Noyau stratégique · Idées · Vidéo 3D · Canaux
              </span>
            )}

            <div className="flex items-center gap-1.5 ml-auto">
              {!webglError && (
                <button
                  type="button"
                  onClick={() => setUse2DFallback((prev) => !prev)}
                  className="rounded-md border border-slate-700 bg-[#111A2E] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400 whitespace-nowrap shrink-0"
                >
                  {use2DFallback ? 'Activer la 3D' : 'Mode 2D'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setControlsOpen(false)}
                aria-label="Masquer les contrôles 3D"
                className="rounded-md border border-slate-700 bg-[#111A2E] p-1 text-slate-300 hover:text-white"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {!controlsOpen && (
          <button
            type="button"
            onClick={() => setControlsOpen(true)}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:border-sky-500 hover:text-white"
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            Contrôles 3D
          </button>
        )}
      </div>
    </div>
  );
};
