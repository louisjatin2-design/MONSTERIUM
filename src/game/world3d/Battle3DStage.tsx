// ---------------------------------------------------------------------------
// Battle3DStage — the 3D arena every fight is shown in (Three.js).
//
// Rendered full-screen BEHIND the transparent Phaser canvas: the Phaser battle
// scene stays the source of truth for the fight logic and draws the 2D
// controls (cards, attack buttons, minigames) on top, while this stage shows
// the monsters as animated 3D models on a sunny arena island.
//
// The scene talks to the stage only through lightweight EventBus snapshots
// (BATTLE_3D_*): line-ups, stats, attacks, hits, heals, turn marker, target
// highlight, floating numbers and the victory/defeat pose.
// ---------------------------------------------------------------------------
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EventBus, GameEvents } from '@game/EventBus';
import type { IslandDef } from '@gtypes/game';
import {
  buildLowPolyMonster, animateMonster, setMonsterFlash, monsterTopY,
  type MonsterAction, type VisualStage,
} from '../../proto3d/lowpolyMonster';
import { buildLowPolyIsland, TOP_Y } from '../../proto3d/lowpolyIsland';
import { attachMonsterModel } from './monsterModels';
import { EVOLUTION_LEVELS } from '@systems/ProgressionSystem';
import { createEnvironment, TIME_MODE_EVENT } from './environment';
import { monsterSpec as worldMonsterSpec } from './monsterSpec';
import { setBattle3DReady, setBattle3DPicker } from './battle3dState';

function stageForLevel(level: number): VisualStage {
  if (level >= EVOLUTION_LEVELS.Elder) return 'Elder';
  if (level >= EVOLUTION_LEVELS.Adult) return 'Adult';
  if (level >= EVOLUTION_LEVELS.Juvenile) return 'Juvenile';
  return 'Baby';
}

// ── Event payloads (emitted by scenes/Battle.ts) ────────────────────────────
interface InitMember { id: string; defId: string; level: number; name: string; isPlayer: boolean; boss?: boolean; }
interface InitPayload { players: InitMember[]; enemies: InitMember[]; }
interface StatsPayload { id: string; hp: number; maxHp: number; energy: number; maxEnergy: number; ult: number; ultCost: number; }
interface LungePayload { attackerId: string; targetIds?: string[]; color?: number; ult?: boolean; }
interface HitPayload { id: string; color?: number; big?: boolean; attackerId?: string; }
interface FloatPayload { id: string; text: string; color: string; size?: 'sm' | 'md' | 'lg'; }
interface CastPayload { casterId: string; targetIds: string[]; color?: number; }

const FLOOR_Y = TOP_Y + 0.24;          // top of the stone arena disc
const PLAYER_COL = 0x4fd8ff;
const ENEMY_COL = 0xff5a5a;

interface Unit {
  id: string;
  member: InitMember;
  group: THREE.Group;
  pad: THREE.Mesh;
  home: THREE.Vector3;
  facing: number;
  scale: number;
  top: number;                       // model height (world units, scaled)
  hud: THREE.Sprite;
  hudCanvas: HTMLCanvasElement;
  hudTex: THREE.CanvasTexture;
  stats: StatsPayload;
  shownHp: number;                   // animated HP ratio (trailing bar)
  fainted: boolean;
  action: MonsterAction | null;
  actionT: number;
  actionDur: number;
  lunge: { to: THREE.Vector3; t: number; dur: number } | null;
  knock: number;                     // knock-back offset (decays)
  knockDir: THREE.Vector3;
  flash: number;
  spawn: number;                     // 0..1 drop-in animation
  cheerLoop: boolean;
}

// Battle arena island: a round tile mask (radius 8) → beach, palms, islets.
const ARENA_DEF: IslandDef = (() => {
  const n = 17, c = 8;
  const mask: boolean[][] = [];
  for (let r = 0; r < n; r++) {
    const row: boolean[] = [];
    for (let q = 0; q < n; q++) row.push((q - c) ** 2 + (r - c) ** 2 <= 7.6 * 7.6);
    mask.push(row);
  }
  return { id: 'battle_arena', name: 'Arena', tileMask: mask, unlockCondition: 'starter', theme: '' } as IslandDef;
})();

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT = '"Lilita One", "Trebuchet MS", "Noto Color Emoji", sans-serif';

export function Battle3DStage({ active }: { active: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(active);
  const resetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeRef.current = active;
    if (!active) resetRef.current?.();
  }, [active]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      console.warn('[Battle3DStage] WebGL unavailable — using the 2D arena', err);
      setBattle3DReady(false);
      return;
    }
    const size = () => ({ w: mount.clientWidth || window.innerWidth, h: mount.clientHeight || window.innerHeight });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size().w, size().h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);
    setBattle3DReady(true);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc8ecff, 55, 170);
    const camera = new THREE.PerspectiveCamera(36, size().w / size().h, 0.1, 600);

    const env = createEnvironment(scene, { shadowExtent: 12, shadowMapSize: 2048, cloudCount: 11, cloudRadius: [28, 90], cloudHeight: [9, 22] });
    const onTimeMode = () => env.applyDayNight();
    window.addEventListener(TIME_MODE_EVENT, onTimeMode);

    // ── Arena ───────────────────────────────────────────────────────────────
    const arena = new THREE.Group();
    const islandBuild = buildLowPolyIsland(ARENA_DEF);
    arena.add(islandBuild.group);
    const stoneLight = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.85 });
    const stoneMid = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 0.9 });
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x9c8f77, roughness: 0.95 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf5a, metalness: 0.7, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.25 });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 7.15, 0.26, 64), stoneDark);
    outer.position.y = TOP_Y + 0.11 - 0.02; outer.receiveShadow = true; outer.castShadow = true;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(6.55, 6.55, 0.26, 64), stoneLight);
    disc.position.y = TOP_Y + 0.11; disc.receiveShadow = true;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.262, 48), stoneMid);
    inner.position.y = TOP_Y + 0.111; inner.receiveShadow = true;
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 6, 64), goldMat);
    goldRing.rotation.x = Math.PI / 2; goldRing.position.y = FLOOR_Y + 0.005;
    const goldRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.06, 6, 96), goldMat);
    goldRing2.rotation.x = Math.PI / 2; goldRing2.position.y = FLOOR_Y + 0.005;
    arena.add(outer, disc, inner, goldRing, goldRing2);
    // Radial tile seams.
    const seamMat = new THREE.MeshStandardMaterial({ color: 0xb7aa8c, roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.01, 0.05), seamMat);
      seam.position.set(Math.cos(a) * 4.45, FLOOR_Y + 0.004, Math.sin(a) * 4.45);
      seam.rotation.y = -a;
      arena.add(seam);
    }
    // Centre emblem: an eight-pointed star.
    const star = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 1.7 : 0.75;
      const a = (i / 16) * Math.PI * 2;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r); else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const emblem = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshStandardMaterial({ color: 0xb58a4a, roughness: 0.7, metalness: 0.2 }));
    emblem.rotation.x = -Math.PI / 2; emblem.position.y = FLOOR_Y + 0.006; emblem.receiveShadow = true;
    arena.add(emblem);

    // Pillars with fire braziers (back half + flanks, never in front of the camera).
    const glowTex = glowTexture();
    const flames: Array<{ flame: THREE.Mesh; glow: THREE.Sprite; ph: number }> = [];
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff7a1a, emissiveIntensity: 2.2, roughness: 0.5 });
    const pillarAngles = [180, 215, 250, 290, 325, 0].map((d) => (d * Math.PI) / 180);
    for (const a of pillarAngles) {
      const R = 7.75;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      const p = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.3, 0.75), stoneDark); base.position.y = 0.15;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 2.1, 10), stoneLight); shaft.position.y = 1.35;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.2, 0.66), stoneDark); cap.position.y = 2.5;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.24, 10), goldMat); bowl.position.y = 2.72;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), flameMat); flame.position.y = 3.05;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa040, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.y = 3.0; glow.scale.setScalar(1.6);
      [base, shaft, cap, bowl].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
      p.add(base, shaft, cap, bowl, flame, glow);
      p.position.set(x, TOP_Y - 0.05, z);
      arena.add(p);
      flames.push({ flame, glow, ph: Math.random() * 10 });
    }
    scene.add(arena);

    // ── Shared VFX resources ────────────────────────────────────────────────
    const padGeo = new THREE.RingGeometry(0.72, 0.95, 40);
    const padFillGeo = new THREE.CircleGeometry(0.95, 40);
    const ringGeo = new THREE.RingGeometry(0.55, 0.7, 40);
    const coreGeo = new THREE.IcosahedronGeometry(0.17, 1);
    const markerGeo = new THREE.ConeGeometry(0.2, 0.38, 4);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa000, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.4 });
    const turnMarker = new THREE.Mesh(markerGeo, markerMat);
    turnMarker.rotation.x = Math.PI;
    turnMarker.visible = false;
    scene.add(turnMarker);

    // ── Units ───────────────────────────────────────────────────────────────
    const units = new Map<string, Unit>();
    let turnId: string | null = null;
    let targetIds = new Set<string>();
    let ended: boolean | null = null;

    function drawHud(u: Unit) {
      const ctx = u.hudCanvas.getContext('2d')!;
      const W = u.hudCanvas.width, H = u.hudCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const isP = u.member.isPlayer;
      const accent = isP ? '#5fe0ff' : '#ff6b6b';
      // Name plate.
      ctx.font = `30px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const name = u.member.boss ? `👑 ${u.member.name}` : u.member.name;
      const lv = `Lv ${u.member.level}`;
      ctx.font = `24px ${FONT}`;
      const lvW = ctx.measureText(lv).width + 18;
      ctx.font = `30px ${FONT}`;
      const nameW = Math.min(W - lvW - 30, ctx.measureText(name).width);
      const plateW = nameW + lvW + 26;
      const px = (W - plateW) / 2;
      ctx.fillStyle = 'rgba(14,12,40,0.72)';
      roundRect(ctx, px, 4, plateW, 40, 20); ctx.fill();
      ctx.fillStyle = accent;
      roundRect(ctx, px + 4, 8, lvW, 32, 16); ctx.fill();
      ctx.fillStyle = '#10102a';
      ctx.font = `24px ${FONT}`;
      ctx.fillText(lv, px + 13, 25);
      ctx.fillStyle = u.fainted ? '#9a9ab0' : '#ffffff';
      ctx.font = `30px ${FONT}`;
      ctx.fillText(name, px + lvW + 14, 25, nameW);
      // HP bar with trailing damage.
      const bx = 24, bw = W - 48, by = 52, bh = 22;
      ctx.fillStyle = 'rgba(10,8,30,0.8)';
      roundRect(ctx, bx - 4, by - 4, bw + 8, bh + 8, 14); ctx.fill();
      const hp = Math.max(0, Math.min(1, u.stats.hp / Math.max(1, u.stats.maxHp)));
      if (u.shownHp > hp) { ctx.fillStyle = '#fff1a8'; roundRect(ctx, bx, by, bw * u.shownHp, bh, 10); ctx.fill(); }
      if (hp > 0) {
        const g = ctx.createLinearGradient(0, by, 0, by + bh);
        const [c1, c2] = hp > 0.5 ? ['#7dff8a', '#2fbf4a'] : hp > 0.25 ? ['#ffd36a', '#f08a1c'] : ['#ff7a6a', '#d42a2a'];
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g;
        roundRect(ctx, bx, by, Math.max(bh, bw * hp), bh, 10); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        roundRect(ctx, bx + 4, by + 3, Math.max(0, bw * hp - 8), 6, 3); ctx.fill();
      }
      // Energy + ult pips.
      const ey = by + bh + 10;
      const en = Math.max(0, Math.min(1, u.stats.energy / Math.max(1, u.stats.maxEnergy)));
      ctx.fillStyle = 'rgba(10,8,30,0.8)';
      roundRect(ctx, bx, ey, bw * 0.62, 10, 5); ctx.fill();
      ctx.fillStyle = '#3fd0ff';
      if (en > 0) { roundRect(ctx, bx, ey, Math.max(10, bw * 0.62 * en), 10, 5); ctx.fill(); }
      const ult = Math.max(0, Math.min(1, u.stats.ult / Math.max(1, u.stats.ultCost)));
      ctx.fillStyle = 'rgba(10,8,30,0.8)';
      roundRect(ctx, bx + bw * 0.66, ey, bw * 0.34, 10, 5); ctx.fill();
      ctx.fillStyle = ult >= 1 ? '#ffffff' : '#ffd34a';
      if (ult > 0) { roundRect(ctx, bx + bw * 0.66, ey, Math.max(10, bw * 0.34 * ult), 10, 5); ctx.fill(); }
      u.hudTex.needsUpdate = true;
    }

    function slotFor(side: -1 | 1, i: number, n: number, boss: boolean): THREE.Vector3 {
      if (boss) return new THREE.Vector3(side * 4.2, FLOOR_Y, -0.4);
      const layouts: Record<number, Array<[number, number]>> = {
        1: [[3.6, 0.4]],
        2: [[2.6, 1.0], [4.9, -1.2]],
        3: [[2.3, 1.5], [3.9, -1.9], [5.5, 0.9]],
      };
      const [x, z] = (layouts[Math.min(3, Math.max(1, n))] ?? layouts[3])[Math.min(i, 2)];
      return new THREE.Vector3(side * x, FLOOR_Y, z);
    }

    function makeUnit(m: InitMember, pos: THREE.Vector3, side: -1 | 1): Unit {
      const group = buildLowPolyMonster(worldMonsterSpec(m.defId, m.id, stageForLevel(m.level)));
      const scale = m.boss ? 1.55 : 1.0;
      group.scale.setScalar(scale);
      group.position.copy(pos);
      // Face the other team, turned a little toward the camera (3/4 view).
      const facing = side < 0 ? Math.PI / 2 - 0.55 : -Math.PI / 2 + 0.55;
      group.rotation.y = facing;
      scene.add(group);
      void attachMonsterModel(group, m.defId);

      const pad = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({
        color: m.isPlayer ? PLAYER_COL : ENEMY_COL, transparent: true, opacity: 0.85, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const fill = new THREE.Mesh(padFillGeo, new THREE.MeshBasicMaterial({
        color: m.isPlayer ? PLAYER_COL : ENEMY_COL, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide,
      }));
      pad.add(fill);
      fill.position.z = -0.001;
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(pos.x, FLOOR_Y + 0.015, pos.z);
      pad.scale.setScalar(scale * (m.boss ? 1.1 : 1));
      pad.renderOrder = 2;
      scene.add(pad);

      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 104;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const hud = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      hud.scale.set(2.15, 2.15 * (104 / 320), 1);
      hud.renderOrder = 30;
      scene.add(hud);

      const u: Unit = {
        id: m.id, member: m, group, pad, home: pos.clone(), facing, scale,
        top: monsterTopY(group) * scale,
        hud, hudCanvas: canvas, hudTex: tex,
        stats: { id: m.id, hp: 1, maxHp: 1, energy: 0, maxEnergy: 1, ult: 0, ultCost: 1 },
        shownHp: 1, fainted: false,
        action: null, actionT: 0, actionDur: 1,
        lunge: null, knock: 0, knockDir: new THREE.Vector3(), flash: 0,
        spawn: 0, cheerLoop: false,
      };
      drawHud(u);
      return u;
    }

    function removeUnit(u: Unit) {
      scene.remove(u.group, u.pad, u.hud);
      u.group.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (mm.geometry) mm.geometry.dispose();
        if (mm.material) (Array.isArray(mm.material) ? mm.material : [mm.material]).forEach((x) => x.dispose());
      });
      (u.pad.material as THREE.Material).dispose();
      ((u.pad.children[0] as THREE.Mesh).material as THREE.Material).dispose();
      (u.hud.material as THREE.Material).dispose();
      u.hudTex.dispose();
      units.delete(u.id);
    }

    // ── VFX ─────────────────────────────────────────────────────────────────
    type Fx = { obj: THREE.Object3D; life: number; max: number; update: (k: number, dt: number) => void; dispose?: () => void };
    const fx: Fx[] = [];
    const addFx = (f: Fx) => { scene.add(f.obj); fx.push(f); };
    const glowSprite = (color: number, size: number, opacity = 1) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.setScalar(size);
      return sp;
    };
    const chestOf = (u: Unit) => u.group.position.clone().add(new THREE.Vector3(0, u.top * 0.5, 0));

    function burst(at: THREE.Vector3, color: number, big = false) {
      // Flash.
      const flash = glowSprite(0xffffff, big ? 3.2 : 2.2, 1);
      flash.position.copy(at);
      addFx({ obj: flash, life: 0.22, max: 0.22, update: (k) => { flash.scale.setScalar((big ? 3.2 : 2.2) * (1 + k)); (flash.material as THREE.SpriteMaterial).opacity = 1 - k; }, dispose: () => (flash.material as THREE.Material).dispose() });
      // Shock ring facing the camera.
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      ring.position.copy(at);
      ring.quaternion.copy(camera.quaternion);
      addFx({ obj: ring, life: 0.45, max: 0.45, update: (k) => { ring.scale.setScalar(0.6 + k * (big ? 4 : 2.6)); (ring.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, dispose: () => (ring.material as THREE.Material).dispose() });
      // Sparks with gravity.
      const n = big ? 22 : 13;
      for (let i = 0; i < n; i++) {
        const sp = glowSprite(i % 3 === 0 ? 0xffffff : color, 0.32 + Math.random() * 0.25);
        sp.position.copy(at);
        const v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.3 + 0.2, (Math.random() - 0.5) * 2).normalize().multiplyScalar(3 + Math.random() * (big ? 5 : 3));
        const max = 0.45 + Math.random() * 0.3;
        addFx({ obj: sp, life: max, max, update: (k, dt) => {
          v.y -= 9 * dt;
          sp.position.addScaledVector(v, dt);
          (sp.material as THREE.SpriteMaterial).opacity = 1 - k;
        }, dispose: () => (sp.material as THREE.Material).dispose() });
      }
    }

    function projectile(from: THREE.Vector3, to: THREE.Vector3, color: number, big = false) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      core.scale.setScalar(big ? 2 : 1);
      const halo = glowSprite(color, big ? 2.6 : 1.3);
      grp.add(core, halo);
      grp.position.copy(from);
      const dur = big ? 0.34 : 0.28;
      let trailAcc = 0;
      const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, big ? 1.6 : 0.9, 0));
      const p = new THREE.Vector3();
      addFx({ obj: grp, life: dur, max: dur, update: (k, dt) => {
        // Quadratic bezier arc.
        const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
        p.set(0, 0, 0).addScaledVector(from, a).addScaledVector(mid, b).addScaledVector(to, c);
        grp.position.copy(p);
        trailAcc += dt;
        while (trailAcc > 0.016) {
          trailAcc -= 0.016;
          const tr = glowSprite(color, (big ? 1.2 : 0.7) * (0.7 + Math.random() * 0.4), 0.8);
          tr.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15));
          addFx({ obj: tr, life: 0.3, max: 0.3, update: (kk) => { (tr.material as THREE.SpriteMaterial).opacity = 0.8 * (1 - kk); tr.scale.multiplyScalar(0.97); }, dispose: () => (tr.material as THREE.Material).dispose() });
        }
      }, dispose: () => { (core.material as THREE.Material).dispose(); (halo.material as THREE.Material).dispose(); } });
    }

    function sparkles(u: Unit, color: number) {
      for (let i = 0; i < 16; i++) {
        const sp = glowSprite(color, 0.35 + Math.random() * 0.2);
        const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 0.6 * u.scale;
        const base = u.group.position.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.random() * 0.4, Math.sin(a) * r));
        sp.position.copy(base);
        const max = 0.8 + Math.random() * 0.5;
        const rise = 1.4 + Math.random() * u.top;
        addFx({ obj: sp, life: max, max, update: (k) => {
          sp.position.set(base.x + Math.sin(k * 6 + a) * 0.15, base.y + k * rise, base.z);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI);
        }, dispose: () => (sp.material as THREE.Material).dispose() });
      }
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(u.group.position.x, FLOOR_Y + 0.05, u.group.position.z);
      addFx({ obj: ring, life: 0.7, max: 0.7, update: (k) => { ring.scale.setScalar(u.scale * (0.8 + k * 1.6)); (ring.material as THREE.MeshBasicMaterial).opacity = 1 - k; }, dispose: () => (ring.material as THREE.Material).dispose() });
    }

    // Floats that arrive close together for the same unit (damage number +
    // "super effective" label, …) stack upwards instead of overlapping.
    const floatStacks = new WeakMap<Unit, { at: number; n: number }>();
    function floatText(u: Unit, text: string, color: string, size: 'sm' | 'md' | 'lg' = 'md') {
      const now = performance.now();
      const prevStack = floatStacks.get(u);
      const stackN = prevStack && now - prevStack.at < 450 ? prevStack.n + 1 : 0;
      floatStacks.set(u, { at: now, n: stackN });
      const c = document.createElement('canvas');
      c.width = 512; c.height = 128;
      const ctx = c.getContext('2d')!;
      const px = size === 'lg' ? 92 : size === 'md' ? 72 : 46;
      ctx.font = `${px}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = px * 0.2; ctx.strokeStyle = 'rgba(20,10,40,0.95)';
      ctx.strokeText(text, 256, 66, 500);
      ctx.fillStyle = color;
      ctx.fillText(text, 256, 66, 500);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      const w = size === 'lg' ? 3.6 : size === 'md' ? 3.0 : 2.6;
      sp.renderOrder = 40;
      const start = u.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, u.top + 0.9 + stackN * 0.75, 0.3));
      sp.position.copy(start);
      const max = size === 'sm' ? 1.2 : 1.1;
      addFx({ obj: sp, life: max, max, update: (k) => {
        const pop = k < 0.15 ? 0.5 + (k / 0.15) * 0.75 : k < 0.3 ? 1.25 - ((k - 0.15) / 0.15) * 0.25 : 1;
        sp.scale.set(w * pop, (w / 4) * pop, 1);
        sp.position.y = start.y + (1 - (1 - k) * (1 - k)) * 1.1;
        (sp.material as THREE.SpriteMaterial).opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      }, dispose: () => { tex.dispose(); (sp.material as THREE.Material).dispose(); } });
    }

    // ── Camera rig ──────────────────────────────────────────────────────────
    const camBase = new THREE.Vector3(0, 6.1, 17.2);
    const lookBase = new THREE.Vector3(0, 1.2, 0.2);
    const look = lookBase.clone();
    const camPos = camBase.clone();
    let intro = 0;                      // 0..1 fly-in
    let shake = 0;
    let focus: { at: THREE.Vector3; t: number; dur: number; zoom: number } | null = null;
    const fitDistance = () => {
      const aspect = camera.aspect;
      return aspect < 1.7 ? 1.7 / Math.max(0.6, aspect) : 1;
    };

    // ── Event handlers ──────────────────────────────────────────────────────
    const onInit = (p: InitPayload) => {
      ended = null;
      const keep = new Set([...p.players, ...p.enemies].map((m) => m.id));
      for (const u of [...units.values()]) if (!keep.has(u.id)) removeUnit(u);
      const fresh = units.size === 0;
      const place = (list: InitMember[], side: -1 | 1) => {
        list.forEach((m, i) => {
          if (units.has(m.id)) return;
          const u = makeUnit(m, slotFor(side, i, list.length, !!m.boss), side);
          u.spawn = fresh ? 0.15 - i * 0.12 : -i * 0.15;
          units.set(m.id, u);
        });
      };
      place(p.players, -1);
      place(p.enemies, 1);
      if (fresh) intro = 0;
    };
    const onStats = (s: StatsPayload) => {
      const u = units.get(s.id);
      if (!u) return;
      u.stats = { ...u.stats, ...s };
      if (s.hp <= 0 && !u.fainted) faint(u);
      drawHud(u);
    };
    function faint(u: Unit) {
      u.fainted = true;
      u.action = 'faint'; u.actionT = 0; u.actionDur = 0.7;
      u.cheerLoop = false;
    }
    const onLunge = (d: LungePayload) => {
      const u = units.get(d.attackerId);
      if (!u || u.fainted) return;
      const color = d.color ?? 0xffd070;
      const targets = (d.targetIds ?? []).map((id) => units.get(id)).filter(Boolean) as Unit[];
      u.action = d.ult ? 'cast' : 'attack'; u.actionT = 0; u.actionDur = d.ult ? 0.75 : 0.55;
      if (targets.length) {
        const mid = targets.reduce((acc, t) => acc.add(t.group.position), new THREE.Vector3()).multiplyScalar(1 / targets.length);
        const dir = mid.clone().sub(u.home).setY(0);
        const len = dir.length();
        dir.normalize();
        u.lunge = { to: u.home.clone().addScaledVector(dir, Math.min(1.6, len * 0.3)), t: 0, dur: d.ult ? 0.75 : 0.55 };
        const from = chestOf(u).addScaledVector(dir, 0.4 * u.scale);
        window.setTimeout(() => targets.forEach((t) => projectile(from, chestOf(t), color, !!d.ult)), d.ult ? 160 : 90);
      }
      if (d.ult) {
        // Charge-up aura + quick camera punch-in on the attacker.
        const pillar = glowSprite(color, 3.5, 0.9);
        pillar.position.copy(chestOf(u));
        addFx({ obj: pillar, life: 0.6, max: 0.6, update: (k) => { pillar.scale.set(2.4 + k * 2, 3.5 + k * 3, 1); (pillar.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - k); }, dispose: () => (pillar.material as THREE.Material).dispose() });
        focus = { at: chestOf(u), t: 0, dur: 1.0, zoom: 0.35 };
      }
    };
    const onHit = (d: HitPayload) => {
      const u = units.get(d.id);
      if (!u) return;
      const color = d.color ?? 0xffd0a0;
      burst(chestOf(u), color, !!d.big);
      u.flash = 1;
      if (!u.fainted) { u.action = 'hit'; u.actionT = 0; u.actionDur = 0.45; }
      const atk = d.attackerId ? units.get(d.attackerId) : undefined;
      u.knockDir.copy(atk ? u.home.clone().sub(atk.home).setY(0).normalize() : new THREE.Vector3(u.member.isPlayer ? -1 : 1, 0, 0));
      u.knock = d.big ? 0.55 : 0.3;
      shake = Math.max(shake, d.big ? 0.35 : 0.12);
    };
    const onFaint = (d: { id: string }) => {
      const u = units.get(d.id);
      if (u && !u.fainted) { faint(u); drawHud(u); }
    };
    const onFloat = (d: FloatPayload) => {
      const u = units.get(d.id);
      if (u) floatText(u, d.text, d.color, d.size);
    };
    const onCast = (d: CastPayload) => {
      const c = units.get(d.casterId);
      if (c && !c.fainted) { c.action = 'cast'; c.actionT = 0; c.actionDur = 0.8; }
      const color = d.color ?? 0x7dffa8;
      window.setTimeout(() => d.targetIds.forEach((id) => { const u = units.get(id); if (u) sparkles(u, color); }), 220);
    };
    const onTurn = (d: { id: string | null }) => { turnId = d.id; };
    const onTargets = (d: { ids: string[] }) => { targetIds = new Set(d.ids); };
    const onEnd = (d: { victory: boolean }) => {
      ended = d.victory;
      turnId = null;
      targetIds = new Set();
      for (const u of units.values()) {
        if (u.fainted) continue;
        if (u.member.isPlayer === d.victory) u.cheerLoop = true;
      }
    };
    EventBus.on(GameEvents.BATTLE_3D_INIT, onInit);
    EventBus.on(GameEvents.BATTLE_3D_STATS, onStats);
    EventBus.on(GameEvents.BATTLE_3D_LUNGE, onLunge);
    EventBus.on(GameEvents.BATTLE_3D_HIT, onHit);
    EventBus.on(GameEvents.BATTLE_3D_FAINT, onFaint);
    EventBus.on(GameEvents.BATTLE_3D_FLOAT, onFloat);
    EventBus.on(GameEvents.BATTLE_3D_CAST, onCast);
    EventBus.on(GameEvents.BATTLE_3D_TURN, onTurn);
    EventBus.on(GameEvents.BATTLE_3D_TARGETS, onTargets);
    EventBus.on(GameEvents.BATTLE_3D_END, onEnd);

    const reset = () => {
      for (const u of [...units.values()]) removeUnit(u);
      for (const f of fx) { scene.remove(f.obj); f.dispose?.(); }
      fx.length = 0;
      turnId = null; targetIds = new Set(); ended = null; focus = null; shake = 0;
    };
    resetRef.current = reset;

    // ── Render loop ─────────────────────────────────────────────────────────
    const clock = new THREE.Clock();
    let raf = 0;
    let dnAccum = 0;
    const tmp = new THREE.Vector3();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      if (!activeRef.current) return;

      dnAccum += dt;
      if (dnAccum > 1) { dnAccum = 0; env.applyDayNight(); }
      const night = THREE.MathUtils.smoothstep(env.state.night, 0.2, 0.8);
      flameMat.emissiveIntensity = 1.6 + night * 1.4;
      for (const f of flames) {
        const fl = 1 + Math.sin(t * 13 + f.ph) * 0.12 + Math.sin(t * 7.3 + f.ph * 2) * 0.08;
        f.flame.scale.set(1 / Math.sqrt(fl), fl, 1 / Math.sqrt(fl));
        (f.glow.material as THREE.SpriteMaterial).opacity = (0.45 + night * 0.45) * fl;
        f.glow.scale.setScalar(1.4 + night * 1.2);
      }

      // Units.
      for (const u of units.values()) {
        const mixer = u.group.userData.mixer as THREE.AnimationMixer | undefined;
        if (mixer) mixer.update(dt);
        if (u.spawn < 1) u.spawn = Math.min(1, u.spawn + dt * 1.8);
        const sp = Math.max(0, u.spawn);
        const e = 1 - Math.pow(1 - sp, 3);

        // Action timeline.
        let action: MonsterAction | null = u.action;
        let actionT = 0;
        if (u.action) {
          u.actionT += dt / u.actionDur;
          actionT = Math.min(1, u.actionT);
          if (u.actionT >= 1 && u.action !== 'faint') { u.action = null; action = null; }
        }
        if (u.fainted && !u.action) { action = 'faint'; actionT = 1; }
        if (!action && u.cheerLoop) { u.action = 'cheer'; u.actionT = Math.random() * 0.2; u.actionDur = 0.9; action = 'cheer'; }

        // Position: home + lunge + knock-back + drop-in.
        tmp.copy(u.home);
        if (u.lunge) {
          u.lunge.t += dt / u.lunge.dur;
          const k = u.lunge.t;
          const out = k < 0.3 ? -0.15 * Math.sin((k / 0.3) * Math.PI) : k < 0.55 ? (k - 0.3) / 0.25 : k < 1 ? 1 - (k - 0.55) / 0.45 : 0;
          tmp.lerp(u.lunge.to, Math.max(-0.2, out));
          if (k >= 1) u.lunge = null;
        }
        if (u.knock > 0) {
          tmp.addScaledVector(u.knockDir, u.knock);
          u.knock = Math.max(0, u.knock - dt * 1.6);
        }
        u.group.position.set(tmp.x, tmp.y + (1 - e) * 5, tmp.z);
        u.group.scale.setScalar(u.scale * (0.4 + e * 0.6));
        u.group.visible = u.spawn > 0;

        animateMonster(u.group, t, dt, { energy: u.fainted ? 0 : 1, action, actionT });
        if (u.flash > 0) { setMonsterFlash(u.group, u.flash); u.flash = Math.max(0, u.flash - dt * 4); if (u.flash === 0) setMonsterFlash(u.group, 0); }

        // Pad: team colour, gold for the active fighter, pulsing red for targets.
        const padMat = u.pad.material as THREE.MeshBasicMaterial;
        const fillMat = (u.pad.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        const isTarget = targetIds.has(u.id);
        const isTurn = turnId === u.id;
        const col = isTarget ? 0xff3b2f : isTurn ? 0xffd34a : u.member.isPlayer ? PLAYER_COL : ENEMY_COL;
        padMat.color.setHex(col);
        fillMat.color.setHex(col);
        const pulse = isTarget ? 0.75 + Math.sin(t * 9) * 0.25 : isTurn ? 0.85 + Math.sin(t * 5) * 0.15 : 0.7;
        padMat.opacity = u.fainted ? 0.15 : pulse;
        fillMat.opacity = u.fainted ? 0.04 : isTarget ? 0.35 : 0.16;
        u.pad.position.set(u.group.position.x, FLOOR_Y + 0.015, u.group.position.z);
        u.pad.scale.setScalar(u.scale * (u.member.boss ? 1.1 : 1) * (isTarget ? 1 + Math.sin(t * 9) * 0.06 : 1) * e);
        u.pad.rotation.z = isTarget ? t * 2 : 0;

        // HUD above the head.
        const hpRatio = Math.max(0, u.stats.hp / Math.max(1, u.stats.maxHp));
        if (u.shownHp > hpRatio + 0.002) { u.shownHp = Math.max(hpRatio, u.shownHp - dt * 0.6); drawHud(u); }
        else if (u.shownHp < hpRatio) { u.shownHp = hpRatio; drawHud(u); }
        u.hud.position.set(u.group.position.x, u.home.y + u.top + 0.55, u.group.position.z);
        (u.hud.material as THREE.SpriteMaterial).opacity = (u.fainted ? 0.4 : 1) * e;
      }

      // Turn marker.
      const tu = turnId ? units.get(turnId) : undefined;
      turnMarker.visible = !!tu && !tu.fainted && ended === null;
      if (tu) {
        turnMarker.position.set(tu.group.position.x, tu.home.y + tu.top + 1.25 + Math.sin(t * 5) * 0.1, tu.group.position.z);
        turnMarker.rotation.y = t * 2;
      }

      // VFX.
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i];
        f.life -= dt;
        const k = Math.min(1, 1 - f.life / f.max);
        f.update(k, dt);
        if (f.life <= 0) { scene.remove(f.obj); f.dispose?.(); fx.splice(i, 1); }
      }

      // Camera: fly-in, gentle sway, focus punch-ins, shake; slow orbit on victory.
      intro = Math.min(1, intro + dt / 1.4);
      const ie = 1 - Math.pow(1 - intro, 3);
      const dist = fitDistance();
      camPos.copy(camBase).multiplyScalar(dist);
      camPos.z += (1 - ie) * 9;
      camPos.y += (1 - ie) * 3.5;
      camPos.x += Math.sin(t * 0.17) * 0.7;
      if (ended !== null) {
        const a = Math.sin(t * 0.25) * 0.35;
        const r = Math.hypot(camPos.x, camPos.z);
        camPos.x = Math.sin(a) * r; camPos.z = Math.cos(a) * r;
      }
      look.copy(lookBase);
      if (focus) {
        focus.t += dt / focus.dur;
        const fk = Math.sin(Math.min(1, focus.t) * Math.PI);
        look.lerp(focus.at, fk * 0.6);
        camPos.lerp(focus.at, fk * focus.zoom);
        if (focus.t >= 1) focus = null;
      }
      if (shake > 0) {
        camPos.x += (Math.random() - 0.5) * shake;
        camPos.y += (Math.random() - 0.5) * shake;
        shake = Math.max(0, shake - dt * 1.2);
      }
      camera.position.copy(camPos);
      camera.lookAt(look);
      env.update(t, dt, tmp.set(0, 0, 0));
      renderer.render(scene, camera);
    };
    env.applyDayNight();
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      const { w, h } = size();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    onResize();

    // Lets the Phaser scene turn the 3D monsters themselves into tap targets.
    const projV = new THREE.Vector3();
    setBattle3DPicker((id) => {
      const u = units.get(id);
      if (!u || u.fainted) return null;
      const r = renderer.domElement.getBoundingClientRect();
      const toScreen = (y: number) => {
        projV.set(u.group.position.x, y, u.group.position.z).project(camera);
        return { x: r.left + (projV.x * 0.5 + 0.5) * r.width, y: r.top + (-projV.y * 0.5 + 0.5) * r.height };
      };
      const foot = toScreen(FLOOR_Y);
      const head = toScreen(FLOOR_Y + u.top);
      const h = Math.max(40, foot.y - head.y);
      const w = Math.max(50, h * 0.9);
      return { x: foot.x - w / 2, y: head.y, w, h };
    });

    return () => {
      cancelAnimationFrame(raf);
      setBattle3DReady(false);
      setBattle3DPicker(null);
      resetRef.current = null;
      window.removeEventListener('resize', onResize);
      window.removeEventListener(TIME_MODE_EVENT, onTimeMode);
      EventBus.off(GameEvents.BATTLE_3D_INIT, onInit);
      EventBus.off(GameEvents.BATTLE_3D_STATS, onStats);
      EventBus.off(GameEvents.BATTLE_3D_LUNGE, onLunge);
      EventBus.off(GameEvents.BATTLE_3D_HIT, onHit);
      EventBus.off(GameEvents.BATTLE_3D_FAINT, onFaint);
      EventBus.off(GameEvents.BATTLE_3D_FLOAT, onFloat);
      EventBus.off(GameEvents.BATTLE_3D_CAST, onCast);
      EventBus.off(GameEvents.BATTLE_3D_TURN, onTurn);
      EventBus.off(GameEvents.BATTLE_3D_TARGETS, onTargets);
      EventBus.off(GameEvents.BATTLE_3D_END, onEnd);
      reset();
      env.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      glowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        position: 'absolute', inset: 0, zIndex: 0,
        visibility: active ? 'visible' : 'hidden',
        pointerEvents: 'none',
      }}
    />
  );
}
