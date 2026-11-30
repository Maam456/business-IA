import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface Workspace3DBackgroundProps {
  reducedMotion?: boolean;
}

export const Workspace3DBackground: React.FC<Workspace3DBackgroundProps> = ({
  reducedMotion = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglDisabled, setWebglDisabled] = useState(false);

  useEffect(() => {
    if (reducedMotion || webglDisabled) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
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
        antialias: false,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglDisabled(true);
      return;
    }

    const w = Math.max(window.innerWidth, 640);
    const h = Math.max(window.innerHeight, 480);
    renderer.setPixelRatio(1);
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 80);
    camera.position.set(0, 3.2, 12);
    camera.lookAt(0, -0.4, 0);

    // Subtle architectural floor plane + slow ambient orbital wireframe
    const grid = new THREE.GridHelper(32, 28, 0x1d4ed8, 0x0f172a);
    grid.position.y = -3.4;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

    const ringGeo = new THREE.TorusGeometry(4.4, 0.015, 8, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.set(1.15, 0.25, 0);
    ring.position.set(3.8, 1.2, -3);
    scene.add(ring);

    const goldRingGeo = new THREE.TorusGeometry(2.8, 0.012, 8, 56);
    const goldMat = new THREE.MeshBasicMaterial({
      color: 0xe5b85b,
      transparent: true,
      opacity: 0.16,
    });
    const goldRing = new THREE.Mesh(goldRingGeo, goldMat);
    goldRing.rotation.set(-0.7, 0.5, 0);
    goldRing.position.set(-4.2, -0.8, -4);
    scene.add(goldRing);

    const onResize = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglDisabled(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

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
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 120);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function renderLoop() {
      if (disposed) return;
      ring.rotation.z += 0.0025;
      goldRing.rotation.z -= 0.002;
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(renderLoop);
      } else {
        frameId = requestAnimationFrame(renderLoop);
      }
    }

    renderLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      ringGeo.dispose();
      ringMat.dispose();
      goldRingGeo.dispose();
      goldMat.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion, webglDisabled]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.14),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(229,184,91,0.08),_transparent_50%)]"
    >
      {!reducedMotion && !webglDisabled && <div ref={mountRef} className="h-full w-full opacity-60" />}
    </div>
  );
};
