import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  buildLowPolyMonster, animateMonster, monsterTopY,
  type MonsterAction, type VisualStage,
} from '../../proto3d/lowpolyMonster';
import { monsterSpec } from '@game/world3d/monsterSpec';

interface Props {
  defId: string;
  instanceId: string;
  stage?: VisualStage;
  /** CSS colour for the rim light (usually the element colour). */
  accent?: string;
}

const ACTIONS: MonsterAction[] = ['cheer', 'attack', 'cast', 'cheer'];

// Turntable view of a monster's procedural 3D model: idles and slowly turns on
// its own, can be spun by dragging, and reacts with a little animation when
// tapped. Used on the monster detail screen in place of a flat portrait.
export function Monster3DViewer({ defId, instanceId, stage, accent = '#7fb4ff' }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      host.dataset.fallback = '1';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 1.5, 7.4);
    camera.lookAt(0, 1.15, 0);

    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x4a3f66, 1.5));
    const key = new THREE.DirectionalLight(0xfff2dc, 2.2);
    key.position.set(2.5, 4, 3.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(accent), 2.4);
    rim.position.set(-3, 2.5, -3);
    scene.add(rim);

    // Soft contact shadow under the feet.
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    scene.add(shadow);

    // The model, normalised to a common height so every monster fills the frame.
    const model = buildLowPolyMonster(monsterSpec(defId, instanceId, stage));
    const holder = new THREE.Group();
    holder.add(model);
    const fit = 1.9 / Math.max(0.6, monsterTopY(model));
    holder.scale.setScalar(fit);
    scene.add(holder);

    // Turntable state.
    let yaw = -0.45;
    let vel = 0;
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let idleFor = 0;
    let action: MonsterAction | null = null;
    let actionT = 0;
    let actionIdx = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true; moved = 0; lastX = e.clientX; vel = 0;
      host.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      moved += Math.abs(dx);
      yaw += dx * 0.012;
      vel = dx * 0.012 * 60;
      idleFor = 0;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      host.releasePointerCapture?.(e.pointerId);
      if (moved < 6 && !action) {
        action = ACTIONS[actionIdx++ % ACTIONS.length];
        actionT = 0;
      }
    };
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', onUp);

    const resize = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (!dragging) {
        idleFor += dt;
        vel *= Math.pow(0.04, dt);
        // Gentle auto-turn once the player lets go for a moment.
        const auto = idleFor > 1.2 ? 0.35 : 0;
        yaw += (vel + auto) * dt;
      }
      holder.rotation.y = yaw;
      if (action) {
        actionT += dt / 1.1;
        if (actionT >= 1) { action = null; actionT = 0; }
      }
      animateMonster(model, t, dt, { action, actionT });
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onUp);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
      shadowTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [defId, instanceId, stage, accent]);

  return <div ref={hostRef} className="monster3d-viewer" title="Ziehen zum Drehen · Tippen für eine Pose" />;
}
