// ---------------------------------------------------------------------------
// World3D — the 3D (Three.js) overworld of MONSTERIUM.
//
// Renders the current island as a tropical island in an animated ocean, with
// its placed buildings, resident monsters and uncleared obstacles. It reads
// everything from the game store and routes pointer clicks through the SAME
// EventBus events the 2D island used, so every React panel keeps working:
//   building → its panel · empty buildable tile → build menu · monster → detail
//   coin/food bubble → collect · obstacle → clear (after a confirmation)
//
// Sky, ocean, clouds and the day/night lighting come from ./environment (the
// battle arena shares them). Rendering pauses while the view is hidden.
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EventBus, GameEvents } from '@game/EventBus';
import { useGameStore } from '@store/gameStore';
import { RARITY_RANK } from '@data/rarities';
import { MONSTER_DEFS } from '@data/monsters';
import { BUILDING_DEFS } from '@data/buildings';
import { ISLAND_DEFS } from '@data/islands';
import { OBSTACLE_DEFS } from '@data/obstacles';
import type { BuildingInstance } from '@gtypes/game';
import {
  buildLowPolyMonster, animateMonster, monsterTopY,
  type MonsterAction,
} from '../../proto3d/lowpolyMonster';
import { attachMonsterModel } from './monsterModels';
import { buildLowPolyBuilding } from '../../proto3d/lowpolyBuilding';
import {
  buildLowPolyIsland, buildGridOverlay, buildObstacle, gridToWorld, worldToGrid, islandGrid, TOP_Y,
} from '../../proto3d/lowpolyIsland';
import { createEnvironment, TIME_MODE_EVENT } from './environment';
import { seededRng } from '../../proto3d/ll';
import { monsterSpec } from './monsterSpec';

function panelForBuilding(b: BuildingInstance) {
  const def = BUILDING_DEFS[b.defId];
  if (!def) return;
  switch (def.category) {
    case 'BreedingStation': EventBus.emit(GameEvents.OPEN_BREEDING_PANEL, {}); break;
    case 'Hatchery':        EventBus.emit(GameEvents.OPEN_HATCHERY_PANEL, {}); break;
    case 'Lab':             EventBus.emit(GameEvents.OPEN_LAB, {}); break;
    case 'Farm':            EventBus.emit(GameEvents.OPEN_FARM_PANEL, { instanceId: b.instanceId }); break;
    default:                EventBus.emit(GameEvents.OPEN_HABITAT_PANEL, { instanceId: b.instanceId });
  }
}

// ── Canvas-baked sprite textures ────────────────────────────────────────────
function bubbleTexture(icon: string, ring: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  // Speech-bubble: round body + small tail.
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(64, 56, 44, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(52, 92); ctx.lineTo(64, 118); ctx.lineTo(76, 92); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6; ctx.strokeStyle = ring;
  ctx.beginPath(); ctx.arc(64, 56, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.font = '52px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(icon, 64, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function textSprite(text: string, color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 80;
  const ctx = c.getContext('2d')!;
  ctx.font = '900 44px "Lilita One", "Trebuchet MS", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(20,10,40,0.9)';
  ctx.strokeText(text, 128, 42);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sp.scale.set(2.6, 0.81, 1);
  sp.renderOrder = 20;
  return sp;
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Shared resources are flagged so clearWorld() never disposes them.
function shared<T extends THREE.Material | THREE.BufferGeometry>(x: T): T { x.userData.shared = true; return x; }

interface ObstaclePrompt { islandId: string; tileX: number; tileY: number; defId: string; x: number; y: number; }

type Wander = { cx: number; cz: number; r: number; tx: number; tz: number; speed: number; pause: number; moving: number };
type Fun = { cd: number; action: MonsterAction | 'spin' | null; t: number; dur: number };

export function World3D({ hidden }: { hidden: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hiddenRef = useRef(hidden);
  const [prompt, setPrompt] = useState<ObstaclePrompt | null>(null);
  const promptRef = useRef<((p: ObstaclePrompt | null) => void) | null>(null);
  promptRef.current = setPrompt;
  const clearFxRef = useRef<((p: ObstaclePrompt, ok: boolean) => void) | null>(null);

  useEffect(() => { hiddenRef.current = hidden; if (hidden) setPrompt(null); }, [hidden]);

  useEffect(() => {
    const mount = mountRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const size = () => ({ w: mount.clientWidth || window.innerWidth, h: mount.clientHeight || window.innerHeight });
    const { w, h } = size();
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc8ecff, 70, 210);

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 700);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = 1.12;
    controls.minDistance = 7;
    controls.maxDistance = 46;
    controls.zoomSpeed = 0.9;
    controls.rotateSpeed = 0.6;
    controls.screenSpacePanning = false;
    controls.minPolarAngle = 0.32;

    const env = createEnvironment(scene, { shadowExtent: 18, cloudCount: 14, cloudRadius: [34, 110], cloudHeight: [11, 26] });
    const onTimeMode = () => env.applyDayNight();
    window.addEventListener(TIME_MODE_EVENT, onTimeMode);

    // ── Shared resources ────────────────────────────────────────────────────
    const glowTex = glowTexture();
    const bulbMat = shared(new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffc860, emissiveIntensity: 0.2, roughness: 0.4 }));
    const postMat = shared(new THREE.MeshStandardMaterial({ color: 0x4a3a5a, roughness: 0.6, metalness: 0.3 }));
    const glowMat = shared(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc56a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const postGeo = shared(new THREE.CylinderGeometry(0.035, 0.05, 0.85, 6));
    const bulbGeo = shared(new THREE.SphereGeometry(0.09, 10, 8));
    const capGeo = shared(new THREE.ConeGeometry(0.11, 0.08, 6));
    const coinTex = bubbleTexture('🪙', '#ffc83a');
    const foodTex = bubbleTexture('🍎', '#ff7a5c');
    const coinMat = shared(new THREE.SpriteMaterial({ map: coinTex, transparent: true, depthWrite: false, fog: false }));
    const foodMat = shared(new THREE.SpriteMaterial({ map: foodTex, transparent: true, depthWrite: false, fog: false }));
    // Grass tufts & flowers (instanced on free tiles).
    const tuftGeo = shared((() => {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.ConeGeometry(0.035, 0.2 + i * 0.03, 3, 1);
        g.translate(0, 0.1, 0);
        g.rotateZ((i - 1) * 0.35);
        g.translate((i - 1) * 0.04, 0, (i % 2) * 0.03);
        parts.push(g.toNonIndexed());
      }
      const pos: number[] = [];
      for (const p of parts) pos.push(...(p.getAttribute('position').array as Float32Array));
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      merged.computeVertexNormals();
      return merged;
    })());
    const tuftMat = shared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }));
    const flowerGeo = shared(new THREE.IcosahedronGeometry(0.055, 0));
    const flowerMat = shared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x222222 }));

    // ── Fireflies (night only) ─────────────────────────────────────────────
    const FF_N = 70;
    const ffGeo = new THREE.BufferGeometry();
    const ffBase = new Float32Array(FF_N * 3);
    const ffPos = new Float32Array(FF_N * 3);
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ map: glowTex, color: 0xd8ff7a, size: 0.32, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const fireflies = new THREE.Points(ffGeo, ffMat);
    fireflies.frustumCulled = false;
    scene.add(fireflies);
    const seedFireflies = (cols: number, rows: number) => {
      for (let i = 0; i < FF_N; i++) {
        ffBase[i * 3] = (Math.random() - 0.5) * cols;
        ffBase[i * 3 + 1] = TOP_Y + 0.4 + Math.random() * 1.6;
        ffBase[i * 3 + 2] = (Math.random() - 0.5) * rows;
      }
    };

    // ── Weather (purely visual, mostly sunny) ──────────────────────────────
    type Weather = 'clear' | 'rain' | 'storm';
    const weather = { kind: 'clear' as Weather, timer: 45 + Math.random() * 40, rain: 0 };
    let weatherSpeedMul = 1;
    const RAIN_N = 900;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(RAIN_N * 6);
    for (let i = 0; i < RAIN_N; i++) {
      const x = (Math.random() - 0.5) * 70, y = Math.random() * 40, z = (Math.random() - 0.5) * 70;
      rainPos.set([x, y, z, x + 0.05, y + 0.55, z], i * 6);
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xcfe2f5, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    rain.visible = false;
    rain.frustumCulled = false;
    scene.add(rain);
    const lightning = new THREE.AmbientLight(0xdfe9ff, 0);
    scene.add(lightning);

    const updateWeather = (dt: number) => {
      weather.timer -= dt;
      if (weather.timer <= 0) {
        const r = Math.random();
        weather.kind = weather.kind !== 'clear' || r < 0.72 ? 'clear' : r < 0.94 ? 'rain' : 'storm';
        weather.timer = weather.kind === 'clear' ? 60 + Math.random() * 90 : 16 + Math.random() * 16;
      }
      const target = weather.kind === 'clear' ? 0 : weather.kind === 'rain' ? 0.6 : 1;
      weather.rain += (target - weather.rain) * Math.min(1, dt * 0.5);
      weatherSpeedMul = weather.kind === 'storm' ? 1 + weather.rain * 0.6 : 1 - weather.rain * 0.45;
      const visible = weather.rain > 0.02;
      rain.visible = visible;
      if (visible) {
        (rain.material as THREE.LineBasicMaterial).opacity = weather.rain * 0.5;
        const fall = (weather.kind === 'storm' ? 34 : 22) * dt;
        const cx = controls.target.x, cz = controls.target.z;
        const p = rainGeo.attributes.position as THREE.BufferAttribute;
        const a = p.array as Float32Array;
        for (let i = 0; i < RAIN_N; i++) {
          const o = i * 6;
          let y = a[o + 1] - fall;
          if (y < -0.2) {
            y = 30 + Math.random() * 10;
            a[o] = cx + (Math.random() - 0.5) * 70;
            a[o + 2] = cz + (Math.random() - 0.5) * 70;
          }
          a[o + 1] = y; a[o + 3] = a[o] + 0.05; a[o + 4] = y + 0.55; a[o + 5] = a[o + 2];
        }
        p.needsUpdate = true;
      }
      if (weather.kind === 'storm' && Math.random() < dt * 0.35) lightning.intensity = 2.2;
      else lightning.intensity = Math.max(0, lightning.intensity - dt * 7);
    };

    // ── Terrain (rebuilt only when the island changes) ─────────────────────
    let terrain: THREE.Group | null = null;
    let groundMeshes: THREE.Object3D[] = [];
    let gridOverlay: THREE.LineSegments | null = null;
    const disposeTree = (root: THREE.Object3D) => root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => {
        if (x.userData.shared) return;
        const mm = x as THREE.MeshStandardMaterial;
        if (mm.map && mm.map !== glowTex && mm.map !== coinTex && mm.map !== foodTex) mm.map.dispose();
        x.dispose();
      });
    });
    const buildTerrain = () => {
      if (terrain) { scene.remove(terrain); disposeTree(terrain); }
      if (gridOverlay) { scene.remove(gridOverlay); disposeTree(gridOverlay); gridOverlay = null; }
      const def = ISLAND_DEFS[useGameStore.getState().currentIslandId];
      if (!def) { terrain = null; groundMeshes = []; return; }
      const built = buildLowPolyIsland(def);
      terrain = built.group;
      groundMeshes = [built.ground];
      scene.add(terrain);
      gridOverlay = buildGridOverlay(def);
      gridOverlay.visible = false;
      scene.add(gridOverlay);
      const g = islandGrid(def);
      seedFireflies(g.cols * 0.8, g.rows * 0.8);
    };

    // ── Dynamic world (buildings, monsters, obstacles, decor) ──────────────
    let world = new THREE.Group();
    scene.add(world);
    const pickBuildings: THREE.Object3D[] = [];
    const pickMonsters: THREE.Object3D[] = [];
    const pickObstacles: THREE.Object3D[] = [];
    const monsterBodies: THREE.Group[] = [];
    const bubbles = new Map<string, THREE.Sprite>();
    const glows: THREE.Sprite[] = [];
    const floaters: THREE.Sprite[] = [];
    const emoteSprites: THREE.Sprite[] = [];

    function clearWorld() {
      scene.remove(world);
      disposeTree(world);
      world = new THREE.Group();
      scene.add(world);
      pickBuildings.length = 0; pickMonsters.length = 0; pickObstacles.length = 0;
      monsterBodies.length = 0; emoteSprites.length = 0; floaters.length = 0; glows.length = 0;
      bubbles.clear();
    }

    function addLamp(x: number, z: number) {
      const lamp = new THREE.Group();
      const post = new THREE.Mesh(postGeo, postMat); post.position.y = 0.425; post.castShadow = true;
      const bulb = new THREE.Mesh(bulbGeo, bulbMat); bulb.position.y = 0.9;
      const cap = new THREE.Mesh(capGeo, postMat); cap.position.y = 0.99;
      const glow = new THREE.Sprite(glowMat); glow.position.y = 0.9; glow.scale.setScalar(1.3);
      lamp.add(post, bulb, cap, glow);
      lamp.position.set(x, TOP_Y, z);
      world.add(lamp);
      glows.push(glow);
    }

    function rebuild() {
      clearWorld();
      const s = useGameStore.getState();
      const islandDef = ISLAND_DEFS[s.currentIslandId];
      if (!islandDef) return;
      const grid = islandGrid(islandDef);
      const blocked = new Set<string>();

      // Obstacles that are still standing.
      const cleared: Set<string> = new Set(s.clearedObstacles ?? []);
      for (const ob of islandDef.obstacles ?? []) {
        if (cleared.has(`${islandDef.id}:${ob.tileX},${ob.tileY}`)) continue;
        const w0 = gridToWorld(ob.tileX + 0.5, ob.tileY + 0.5, grid);
        const prop = buildObstacle(ob.defId, seededRng(islandDef.id + ob.defId + ob.tileX + ob.tileY));
        prop.position.set(w0.x, TOP_Y, w0.z);
        prop.scale.setScalar(1.25);
        prop.userData.obstacle = { tileX: ob.tileX, tileY: ob.tileY, defId: ob.defId };
        world.add(prop);
        pickObstacles.push(prop);
        blocked.add(`${ob.tileX},${ob.tileY}`);
      }

      const now = Date.now();
      const buildings = Object.values(s.buildings).filter((b) => b.islandId === s.currentIslandId);
      for (const b of buildings) {
        const def = BUILDING_DEFS[b.defId];
        if (!def) continue;
        for (let dx = 0; dx < def.tilesW; dx++) for (let dy = 0; dy < def.tilesH; dy++) blocked.add(`${b.tileX + dx},${b.tileY + dy}`);
        const grp = buildLowPolyBuilding(def);
        const w0 = gridToWorld(b.tileX + def.tilesW / 2, b.tileY + def.tilesH / 2, grid);
        grp.position.set(w0.x, TOP_Y, w0.z);
        grp.userData.instanceId = b.instanceId;
        world.add(grp);
        pickBuildings.push(grp);
        grp.updateMatrixWorld(true);
        const top = new THREE.Box3().setFromObject(grp).max.y;

        // Lamp post at the building's front-left corner (lights up at night).
        addLamp(w0.x - def.tilesW / 2 + 0.14, w0.z + def.tilesH / 2 - 0.14);

        // Collect bubble (coins for habitats, food for farms).
        if (def.category === 'Habitat' || def.category === 'Farm') {
          const sp = new THREE.Sprite(def.category === 'Farm' ? foodMat : coinMat);
          sp.scale.set(0.95, 0.95, 1);
          sp.position.set(w0.x, Math.max(top, TOP_Y + 1.2) + 0.65, w0.z);
          sp.userData.collectId = b.instanceId;
          sp.userData.baseY = sp.position.y;
          sp.renderOrder = 10;
          sp.visible = Math.floor(b.goldAccumulated) >= 1 && !(b.constructionEndMs && b.constructionEndMs > now);
          world.add(sp);
          bubbles.set(b.instanceId, sp);
        }

        // Residents roam their habitat.
        const residents = b.monsterIds ?? [];
        const roamR = Math.max(def.tilesW, def.tilesH) * 0.5 + 0.35;
        residents.slice(0, 4).forEach((mid, i) => {
          const inst = s.monsters[mid];
          if (!inst) return;
          const def0 = MONSTER_DEFS[inst.defId];
          const rarityRank = RARITY_RANK[def0?.rarity ?? 'Common'];
          const habitatScale = 0.62 + Math.min(def.tilesW, def.tilesH) * 0.07;
          const stageMul = inst.stage === 'Baby' ? 0.78 : inst.stage === 'Juvenile' ? 0.9 : inst.stage === 'Elder' ? 1.12 : 1;
          const sizeMul = habitatScale * stageMul * (1 + rarityRank * 0.06 + Math.min(inst.level ?? 1, 100) * 0.0012);
          const m = buildLowPolyMonster(monsterSpec(inst.defId, mid, inst.stage));
          m.scale.setScalar(sizeMul);
          void attachMonsterModel(m, inst.defId);
          const a = (i / Math.max(1, residents.length)) * Math.PI * 2 + 0.6;
          const hx = w0.x + Math.cos(a) * roamR * 0.7;
          const hz = w0.z + Math.sin(a) * roamR * 0.7;
          m.position.set(hx, TOP_Y, hz);
          m.rotation.y = Math.random() * Math.PI * 2;
          m.userData.monsterInstanceId = mid;
          m.userData.wander = { cx: w0.x, cz: w0.z, r: roamR, tx: hx, tz: hz, speed: 0.45 + Math.random() * 0.4, pause: Math.random() * 3, moving: 0 } as Wander;
          m.userData.fun = { cd: 2 + Math.random() * 6, action: null, t: 0, dur: 0 } as Fun;
          world.add(m);
          pickMonsters.push(m);
          monsterBodies.push(m);
        });
      }

      // Grass tufts & flowers on free tiles (stable per tile).
      const tufts: THREE.Matrix4[] = [], tuftCols: THREE.Color[] = [];
      const flowers: THREE.Matrix4[] = [], flowerCols: THREE.Color[] = [];
      const FLOWER_COLS = [0xffffff, 0xffe34a, 0xff7ab8, 0xb68cff, 0xff8a5a];
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
      islandDef.tileMask.forEach((rowArr, r) => rowArr.forEach((on, c) => {
        if (!on || blocked.has(`${c},${r}`)) return;
        const rng = seededRng(`${islandDef.id}:${c},${r}`);
        const w0 = gridToWorld(c, r, grid);
        const nT = rng() < 0.55 ? 1 + Math.floor(rng() * 3) : 0;
        for (let i = 0; i < nT; i++) {
          p.set(w0.x + 0.12 + rng() * 0.76, TOP_Y, w0.z + 0.12 + rng() * 0.76);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
          sc.setScalar(0.8 + rng() * 0.7);
          tufts.push(mtx.compose(p, q, sc).clone());
          tuftCols.push(new THREE.Color(0x4fae3e).lerp(new THREE.Color(0x9ad85a), rng()));
        }
        if (rng() < 0.16) {
          const col = FLOWER_COLS[Math.floor(rng() * FLOWER_COLS.length)];
          const nF = 2 + Math.floor(rng() * 3);
          const fx = w0.x + 0.25 + rng() * 0.5, fz = w0.z + 0.25 + rng() * 0.5;
          for (let i = 0; i < nF; i++) {
            p.set(fx + (rng() - 0.5) * 0.3, TOP_Y + 0.07, fz + (rng() - 0.5) * 0.3);
            sc.setScalar(0.8 + rng() * 0.5);
            flowers.push(mtx.compose(p, q.identity(), sc).clone());
            flowerCols.push(new THREE.Color(col));
          }
        }
      }));
      if (tufts.length) {
        const im = new THREE.InstancedMesh(tuftGeo, tuftMat, tufts.length);
        tufts.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, tuftCols[i]); });
        im.receiveShadow = true;
        world.add(im);
      }
      if (flowers.length) {
        const im = new THREE.InstancedMesh(flowerGeo, flowerMat, flowers.length);
        flowers.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, flowerCols[i]); });
        world.add(im);
      }
    }

    buildTerrain();
    rebuild();

    // Frame the camera on the island.
    const islandSpan = () => {
      const def = ISLAND_DEFS[useGameStore.getState().currentIslandId];
      const g = def ? islandGrid(def) : { cols: 20, rows: 15 };
      return { span: Math.max(g.cols, g.rows), cols: g.cols, rows: g.rows };
    };
    const fit = () => {
      const { span } = islandSpan();
      const aspect = camera.aspect;
      // Narrow screens need a little more distance to show the whole island.
      const k = aspect < 1.2 ? 1.35 : 1;
      camera.position.set(0, span * 0.74 * k, span * 0.9 * k);
      controls.target.set(0, 0, 0.6);
      controls.update();
    };
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fit();

    // --- top-down lock for building / placement --------------------------
    let topDown = false;
    let savedCamPos: THREE.Vector3 | null = null;
    let camAnim: { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number } | null = null;
    const topDownPos = () => {
      const { span } = islandSpan();
      return new THREE.Vector3(controls.target.x, span * 1.35, controls.target.z + 0.01);
    };
    const setTopDown = (on: boolean) => {
      if (on === topDown) return;
      topDown = on;
      if (on) {
        savedCamPos = camera.position.clone();
        camAnim = { from: camera.position.clone(), to: topDownPos(), t: 0, dur: 0.5 };
        controls.enableRotate = false;
        controls.minPolarAngle = 0;
      } else {
        camAnim = { from: camera.position.clone(), to: savedCamPos ?? topDownPos(), t: 0, dur: 0.5 };
        savedCamPos = null;
        controls.enableRotate = true;
      }
    };

    // Rebuild only when the rendered slices actually change.
    const sliceKey = () => {
      const s = useGameStore.getState();
      const b = Object.values(s.buildings)
        .filter((x) => x.islandId === s.currentIslandId)
        .map((x) => {
          const mons = (x.monsterIds ?? []).map((id) => `${id}.${s.monsters[id]?.stage ?? ''}`).join('+');
          return `${x.instanceId}@${x.tileX},${x.tileY}#${x.level}:${mons}`;
        })
        .join('|');
      return `${s.currentIslandId}~${(s.clearedObstacles ?? []).join(',')}~${b}`;
    };
    let lastKey = sliceKey();
    let lastIslandId = useGameStore.getState().currentIslandId;
    const unsub = useGameStore.subscribe(() => {
      const k = sliceKey();
      if (k === lastKey) return;
      lastKey = k;
      const isl = useGameStore.getState().currentIslandId;
      if (isl !== lastIslandId) { lastIslandId = isl; buildTerrain(); rebuild(); fit(); }
      else rebuild();
      if (mode.kind !== 'normal') makeGhost(mode.defId);
    });

    // --- placement / move mode -------------------------------------------
    type Mode = { kind: 'normal' } | { kind: 'place'; defId: string } | { kind: 'move'; instanceId: string; defId: string };
    let mode: Mode = { kind: 'normal' };
    let ghost: THREE.Group | null = null;
    let footprint: THREE.Mesh | null = null;
    const removeGhost = () => {
      if (ghost) { scene.remove(ghost); disposeTree(ghost); ghost = null; }
      if (footprint) { scene.remove(footprint); disposeTree(footprint); footprint = null; }
      if (gridOverlay) gridOverlay.visible = false;
    };
    const makeGhost = (defId: string) => {
      removeGhost();
      const def = BUILDING_DEFS[defId];
      if (!def) return;
      ghost = buildLowPolyBuilding(def);
      ghost.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mm) => { const sm = mm as THREE.MeshStandardMaterial; sm.transparent = true; sm.opacity = 0.6; sm.depthWrite = false; });
          m.castShadow = false;
        }
      });
      ghost.visible = false;
      scene.add(ghost);
      footprint = new THREE.Mesh(
        new THREE.PlaneGeometry(def.tilesW - 0.06, def.tilesH - 0.06),
        new THREE.MeshBasicMaterial({ color: 0x33ff66, transparent: true, opacity: 0.4, depthWrite: false }),
      );
      footprint.rotation.x = -Math.PI / 2;
      footprint.visible = false;
      footprint.renderOrder = 5;
      scene.add(footprint);
      if (gridOverlay) gridOverlay.visible = true;
    };
    const tintGhost = (ok: boolean) => {
      const col = new THREE.Color(ok ? 0x33ff66 : 0xff3344);
      ghost?.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mm) => { const sm = mm as THREE.MeshStandardMaterial; if (sm.emissive) { sm.emissive = col.clone(); sm.emissiveIntensity = 0.45; } });
        }
      });
      if (footprint) (footprint.material as THREE.MeshBasicMaterial).color.copy(col);
    };
    let pending: { col: number; row: number; valid: boolean } | null = null;
    const enterMode = (m: Mode) => {
      mode = m;
      pending = null;
      if (m.kind === 'place' || m.kind === 'move') {
        makeGhost(m.defId);
        EventBus.emit(GameEvents.PLACEMENT_VALIDITY, { ready: false });
      } else {
        removeGhost();
      }
    };
    const onEnterPlacement = (d: { defId: string }) => { enterMode({ kind: 'place', defId: d.defId }); setTopDown(true); };
    const onEnterMove = (d: { instanceId: string }) => {
      const b = useGameStore.getState().buildings[d.instanceId];
      if (b) { enterMode({ kind: 'move', instanceId: d.instanceId, defId: b.defId }); setTopDown(true); }
    };
    const onOpenBuildMenu = () => setTopDown(true);
    const onPanelClosed = () => { enterMode({ kind: 'normal' }); setTopDown(false); };
    const onConfirmPlacement = () => {
      if (mode.kind !== 'place' && mode.kind !== 'move') return;
      if (!pending || !pending.valid) return;
      const s = useGameStore.getState();
      const ignore = mode.kind === 'move' ? mode.instanceId : undefined;
      if (!canPlace(mode.defId, pending.col, pending.row, ignore)) return;
      const placed = pending;
      const ok = mode.kind === 'place'
        ? s.placeBuilding(mode.defId, s.currentIslandId, pending.col, pending.row) !== null
        : s.moveBuilding(mode.instanceId, pending.col, pending.row);
      if (ok) {
        const def = BUILDING_DEFS[mode.defId];
        enterMode({ kind: 'normal' });
        EventBus.emit(GameEvents.PANEL_CLOSED, {});
        if (def) {
          const grid = islandGrid(ISLAND_DEFS[s.currentIslandId]);
          const w0 = gridToWorld(placed.col + def.tilesW / 2, placed.row + def.tilesH / 2, grid);
          spawnFloater(new THREE.Vector3(w0.x, TOP_Y + 2.2, w0.z), '✨ Gebaut!', '#bdf5a0');
        }
      }
    };
    EventBus.on(GameEvents.ENTER_PLACEMENT_MODE, onEnterPlacement);
    EventBus.on(GameEvents.ENTER_MOVE_MODE, onEnterMove);
    EventBus.on(GameEvents.OPEN_BUILD_MENU, onOpenBuildMenu);
    EventBus.on(GameEvents.CONFIRM_PLACEMENT, onConfirmPlacement);
    EventBus.on(GameEvents.PANEL_CLOSED, onPanelClosed);

    function canPlace(defId: string, col: number, row: number, ignoreId?: string): boolean {
      const s = useGameStore.getState();
      const def = BUILDING_DEFS[defId];
      const island = ISLAND_DEFS[s.currentIslandId];
      if (!def || !island) return false;
      const cleared = new Set(s.clearedObstacles ?? []);
      for (let dx = 0; dx < def.tilesW; dx++) for (let dy = 0; dy < def.tilesH; dy++) {
        const c = col + dx, r = row + dy;
        if (!island.tileMask[r]?.[c]) return false;
        const occupied = Object.values(s.buildings).some((b) => b.islandId === s.currentIslandId && b.instanceId !== ignoreId
          && c >= b.tileX && c < b.tileX + (BUILDING_DEFS[b.defId]?.tilesW ?? 1)
          && r >= b.tileY && r < b.tileY + (BUILDING_DEFS[b.defId]?.tilesH ?? 1));
        if (occupied) return false;
        const onObstacle = (island.obstacles ?? []).some((ob) => ob.tileX === c && ob.tileY === r && !cleared.has(`${island.id}:${ob.tileX},${ob.tileY}`));
        if (onObstacle) return false;
      }
      return true;
    }

    // --- floating texts / emotes ------------------------------------------
    function spawnFloater(at: THREE.Vector3, text: string, color: string) {
      const sp = textSprite(text, color);
      sp.position.copy(at);
      sp.userData = { life: 0, dur: 1.4, y0: at.y };
      world.add(sp);
      floaters.push(sp);
    }
    const EMOTES = ['❤️', '✨', '🎵', '😄', '💤', '⭐'];
    const emoteTex: Record<string, THREE.Texture> = {};
    for (const ch of EMOTES) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.font = '48px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, 32, 36);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      emoteTex[ch] = tex;
    }
    const spawnEmote = (m: THREE.Group) => {
      const ch = EMOTES[Math.floor(Math.random() * EMOTES.length)];
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoteTex[ch], transparent: true, depthWrite: false, fog: false }));
      sp.scale.set(0.6, 0.6, 1);
      sp.userData = { life: 0, dur: 1.6, mon: m, top: monsterTopY(m) * (m.scale.x || 1) + 0.25 };
      sp.position.set(m.position.x, m.position.y + sp.userData.top, m.position.z);
      world.add(sp);
      emoteSprites.push(sp);
    };
    const cheerResidents = (instanceId: string) => {
      const ids = new Set(useGameStore.getState().buildings[instanceId]?.monsterIds ?? []);
      for (const m of monsterBodies) {
        if (!ids.has(m.userData.monsterInstanceId)) continue;
        const fun = m.userData.fun as Fun;
        fun.action = 'cheer'; fun.t = 0; fun.dur = 1.1;
      }
    };

    // Obstacle confirmation dialog → result callback.
    clearFxRef.current = (p, ok) => {
      if (!ok) return;
      const s = useGameStore.getState();
      const od = OBSTACLE_DEFS[p.defId];
      const grid = islandGrid(ISLAND_DEFS[p.islandId]);
      const w0 = gridToWorld(p.tileX + 0.5, p.tileY + 0.5, grid);
      const at = new THREE.Vector3(w0.x, TOP_Y + 1.4, w0.z);
      if (!od) return;
      if (s.gold < od.clearCost) { spawnFloater(at, `🪙 ${od.clearCost} nötig`, '#ff9a9a'); return; }
      if (s.clearObstacle(p.islandId, p.tileX, p.tileY)) {
        const r = od.clearReward;
        const parts = [r.gold ? `+${r.gold}🪙` : '', r.food ? `+${r.food}🍎` : '', r.xp ? `+${r.xp}⭐` : ''].filter(Boolean).join(' ');
        spawnFloater(at, parts || 'Entfernt!', '#bdf5a0');
      }
    };

    // --- pointer routing ---------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
    };
    const groundTile = () => {
      const gh = raycaster.intersectObjects(groundMeshes, false)[0];
      if (!gh) return null;
      const def = ISLAND_DEFS[useGameStore.getState().currentIslandId];
      return worldToGrid(gh.point.x, gh.point.z, islandGrid(def));
    };

    const positionGhost = (t: { col: number; row: number }) => {
      if ((mode.kind !== 'place' && mode.kind !== 'move') || !ghost) return;
      const def = BUILDING_DEFS[mode.defId];
      const grid = islandGrid(ISLAND_DEFS[useGameStore.getState().currentIslandId]);
      // Centre the footprint on the tapped tile for multi-tile buildings.
      const col = t.col - Math.floor((def.tilesW - 1) / 2);
      const row = t.row - Math.floor((def.tilesH - 1) / 2);
      const w0 = gridToWorld(col + def.tilesW / 2, row + def.tilesH / 2, grid);
      ghost.visible = true;
      ghost.position.set(w0.x, TOP_Y, w0.z);
      if (footprint) { footprint.visible = true; footprint.position.set(w0.x, TOP_Y + 0.02, w0.z); }
      const valid = canPlace(mode.defId, col, row, mode.kind === 'move' ? mode.instanceId : undefined);
      tintGhost(valid);
      pending = { col, row, valid };
      EventBus.emit(GameEvents.PLACEMENT_VALIDITY, { ready: valid });
    };

    let downX = 0, downY = 0, downT = 0;
    const onDown = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; downT = performance.now(); };
    const onMove = (e: PointerEvent) => {
      if (mode.kind === 'normal' || !ghost || e.pointerType !== 'mouse') return;
      setNdc(e);
      const t = groundTile();
      if (t) positionGhost(t);
    };
    const onUp = (e: PointerEvent) => {
      setNdc(e);
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const isTap = moved <= 8 && performance.now() - downT <= 550;

      if (mode.kind === 'place' || mode.kind === 'move') {
        if (!isTap) return;
        const t = groundTile();
        if (t) positionGhost(t);
        return;
      }
      if (!isTap) return;

      // 1) Collect bubbles.
      const visibleBubbles = [...bubbles.values()].filter((b) => b.visible);
      const bh = raycaster.intersectObjects(visibleBubbles, false)[0];
      if (bh) {
        const id = bh.object.userData.collectId as string;
        const s = useGameStore.getState();
        const b = s.buildings[id];
        if (b) {
          const amount = Math.floor(b.goldAccumulated);
          const isFarm = BUILDING_DEFS[b.defId]?.category === 'Farm';
          s.collectGold(id);
          bh.object.visible = false;
          spawnFloater(bh.object.position.clone().add(new THREE.Vector3(0, 0.3, 0)), `+${amount} ${isFarm ? '🍎' : '🪙'}`, isFarm ? '#ffb08a' : '#ffe066');
          cheerResidents(id);
        }
        return;
      }

      const findTagged = (list: THREE.Object3D[], key: string) => {
        const hits = raycaster.intersectObjects(list, true);
        if (!hits.length) return null;
        let o: THREE.Object3D | null = hits[0].object;
        while (o && o.userData[key] === undefined) o = o.parent;
        return o ? { value: o.userData[key], dist: hits[0].distance } : null;
      };
      const mHit = findTagged(pickMonsters, 'monsterInstanceId');
      const bHit = findTagged(pickBuildings, 'instanceId');
      const oHit = findTagged(pickObstacles, 'obstacle');
      const best = [mHit && { k: 'm', ...mHit }, bHit && { k: 'b', ...bHit }, oHit && { k: 'o', ...oHit }]
        .filter(Boolean)
        .sort((a, b) => (a!.dist - b!.dist))[0];
      // Monsters are small → give them priority if they were hit at all.
      if (mHit && (!best || best.k !== 'm') && mHit.dist - (best?.dist ?? 0) < 2.5) {
        EventBus.emit(GameEvents.OPEN_MONSTER_DETAIL, { instanceId: mHit.value as string });
        return;
      }
      if (best?.k === 'm') { EventBus.emit(GameEvents.OPEN_MONSTER_DETAIL, { instanceId: best.value as string }); return; }
      if (best?.k === 'b') { const b = useGameStore.getState().buildings[best.value as string]; if (b) panelForBuilding(b); return; }
      const s = useGameStore.getState();
      const def = ISLAND_DEFS[s.currentIslandId];
      const openObstacle = (o: { tileX: number; tileY: number; defId: string }) => {
        promptRef.current?.({ islandId: def.id, tileX: o.tileX, tileY: o.tileY, defId: o.defId, x: e.clientX, y: e.clientY });
      };
      if (best?.k === 'o') { openObstacle(best.value as { tileX: number; tileY: number; defId: string }); return; }

      // Empty ground → obstacle on that tile, or the build menu.
      const t = groundTile();
      if (!t || !def.tileMask[t.row]?.[t.col]) return;
      const cleared = new Set(s.clearedObstacles ?? []);
      const ob = (def.obstacles ?? []).find((o) => o.tileX === t.col && o.tileY === t.row && !cleared.has(`${def.id}:${o.tileX},${o.tileY}`));
      if (ob) { openObstacle(ob); return; }
      const occupied = Object.values(s.buildings).some((b) => b.islandId === s.currentIslandId
        && t.col >= b.tileX && t.col < b.tileX + (BUILDING_DEFS[b.defId]?.tilesW ?? 1)
        && t.row >= b.tileY && t.row < b.tileY + (BUILDING_DEFS[b.defId]?.tilesH ?? 1));
      if (!occupied) EventBus.emit(GameEvents.OPEN_BUILD_MENU, { tileX: t.col, tileY: t.row });
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    // --- animation loop ----------------------------------------------------
    const clock = new THREE.Clock();
    let raf = 0;
    let dnAccum = 0;
    let bubbleAccum = 0;
    const tmpV = new THREE.Vector3();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      // getDelta() first — elapsedTime is updated by it.
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      if (hiddenRef.current) return;

      dnAccum += dt;
      if (dnAccum > 0.5) { dnAccum = 0; env.applyDayNight(); }
      const st = env.state;
      updateWeather(dt);
      // Rain dims the sun a little.
      env.key.intensity = st.keyIntensity * (1 - weather.rain * 0.4);
      env.hemi.intensity = st.hemiIntensity * (1 - weather.rain * 0.18);

      // Lamps + fireflies follow the night factor.
      const night = THREE.MathUtils.smoothstep(st.night, 0.25, 0.85);
      bulbMat.emissiveIntensity = 0.2 + night * 2.6;
      glowMat.opacity = night * 0.85;
      ffMat.opacity = night * 0.95;
      fireflies.visible = night > 0.02;
      if (fireflies.visible) {
        for (let i = 0; i < FF_N; i++) {
          const ph = i * 1.37;
          ffPos[i * 3] = ffBase[i * 3] + Math.sin(t * 0.4 + ph) * 0.8;
          ffPos[i * 3 + 1] = ffBase[i * 3 + 1] + Math.sin(t * 0.9 + ph * 2) * 0.25;
          ffPos[i * 3 + 2] = ffBase[i * 3 + 2] + Math.cos(t * 0.33 + ph) * 0.8;
        }
        (ffGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      // Keep the camera target on the island.
      const { cols, rows } = islandSpan();
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -cols / 2, cols / 2);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -rows / 2, rows / 2);
      controls.target.y = 0;
      env.update(t, dt, tmpV.set(controls.target.x, 0, controls.target.z));

      world.traverse((o) => {
        if (o.name === 'spin') o.rotation.z = t * 1.2;
        else if (o.name === 'pulse') { const sc2 = 1 + Math.sin(t * 2) * 0.08; o.scale.setScalar(sc2); }
      });

      // Collect bubbles: refresh visibility twice a second, bob always.
      bubbleAccum += dt;
      if (bubbleAccum > 0.5) {
        bubbleAccum = 0;
        const s = useGameStore.getState();
        const now = Date.now();
        bubbles.forEach((sp, id) => {
          const b = s.buildings[id];
          sp.visible = !!b && Math.floor(b.goldAccumulated) >= 1 && !(b.constructionEndMs && b.constructionEndMs > now);
        });
      }
      bubbles.forEach((sp) => {
        if (!sp.visible) return;
        const ph = sp.position.x * 0.7;
        sp.position.y = sp.userData.baseY + Math.sin(t * 2.4 + ph) * 0.08;
        const pop = 0.95 + Math.max(0, Math.sin(t * 2.4 + ph)) * 0.06;
        sp.scale.set(pop, pop, 1);
      });

      // Monsters: wander, idle, little celebrations.
      monsterBodies.forEach((m) => {
        const mixer = m.userData.mixer as THREE.AnimationMixer | undefined;
        if (mixer) mixer.update(dt);
        const w = m.userData.wander as Wander;
        const fun = m.userData.fun as Fun;
        let moving = 0;
        if (!fun.action) {
          if (w.pause > 0) {
            w.pause -= dt;
          } else {
            const dx = w.tx - m.position.x, dz = w.tz - m.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.12) {
              const a = Math.random() * Math.PI * 2;
              const rr = Math.sqrt(Math.random()) * w.r;
              w.tx = w.cx + Math.cos(a) * rr;
              w.tz = w.cz + Math.sin(a) * rr;
              w.pause = Math.random() < 0.55 ? 1 + Math.random() * 3.5 : 0;
            } else {
              const step = Math.min(w.speed * weatherSpeedMul * dt * (m.scale.x * 1.6), dist);
              m.position.x += (dx / dist) * step;
              m.position.z += (dz / dist) * step;
              const targetRot = Math.atan2(dx, dz);
              let d = targetRot - m.rotation.y;
              while (d > Math.PI) d -= Math.PI * 2;
              while (d < -Math.PI) d += Math.PI * 2;
              m.rotation.y += d * Math.min(1, dt * 6);
              moving = 1;
            }
          }
        }
        w.moving += (moving - w.moving) * Math.min(1, dt * 8);

        if (!fun.action) {
          fun.cd -= dt;
          if (fun.cd <= 0) {
            const r = Math.random();
            if (r < 0.35) { fun.action = 'cheer'; fun.t = 0; fun.dur = 1.0; }
            else if (r < 0.55) { fun.action = 'spin'; fun.t = 0; fun.dur = 0.8; }
            else if (r < 0.7) { fun.action = 'cast'; fun.t = 0; fun.dur = 1.0; }
            else { spawnEmote(m); fun.cd = 3 + Math.random() * 6; }
          }
        }
        let action: MonsterAction | null = null;
        let actionT = 0;
        if (fun.action) {
          fun.t += dt;
          actionT = Math.min(1, fun.t / fun.dur);
          action = fun.action === 'spin' ? null : fun.action;
          if (fun.t >= fun.dur) { fun.action = null; fun.cd = 3 + Math.random() * 6; }
        }
        animateMonster(m, t, dt, { moving: w.moving * Math.min(1, w.speed * 1.6), action, actionT });
        if (fun.action === 'spin') {
          const body = m.userData.body as THREE.Object3D | undefined;
          if (body) {
            const e = actionT * actionT * (3 - 2 * actionT);
            body.rotation.y += e * Math.PI * 2;
            body.position.y += Math.sin(actionT * Math.PI) * 0.35;
          }
        }
      });

      for (let i = emoteSprites.length - 1; i >= 0; i--) {
        const sp = emoteSprites[i];
        const ud = sp.userData as { life: number; dur: number; mon: THREE.Group; top: number };
        ud.life += dt;
        const k = ud.life / ud.dur;
        if (k >= 1) {
          world.remove(sp);
          (sp.material as THREE.Material).dispose();
          emoteSprites.splice(i, 1);
          continue;
        }
        sp.position.set(ud.mon.position.x, ud.mon.position.y + ud.top + k * 0.7, ud.mon.position.z);
        (sp.material as THREE.SpriteMaterial).opacity = 1 - k * k;
        const pop = Math.min(1, k * 6);
        sp.scale.set(0.6 * pop, 0.6 * pop, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const sp = floaters[i];
        const ud = sp.userData as { life: number; dur: number; y0: number };
        ud.life += dt;
        const k = ud.life / ud.dur;
        if (k >= 1) {
          world.remove(sp);
          const mm = sp.material as THREE.SpriteMaterial;
          mm.map?.dispose(); mm.dispose();
          floaters.splice(i, 1);
          continue;
        }
        sp.position.y = ud.y0 + (1 - (1 - k) * (1 - k)) * 1.2;
        (sp.material as THREE.SpriteMaterial).opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      }

      if (camAnim) {
        camAnim.t += dt;
        const k = Math.min(1, camAnim.t / camAnim.dur);
        const e = k * k * (3 - 2 * k);
        camera.position.lerpVectors(camAnim.from, camAnim.to, e);
        if (k >= 1) { camAnim = null; if (!topDown) controls.minPolarAngle = 0.32; }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    env.applyDayNight();
    tick();

    const onResize = () => {
      const { w: nw, h: nh } = size();
      camera.aspect = nw / nh; camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener(TIME_MODE_EVENT, onTimeMode);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      EventBus.off(GameEvents.ENTER_PLACEMENT_MODE, onEnterPlacement);
      EventBus.off(GameEvents.ENTER_MOVE_MODE, onEnterMove);
      EventBus.off(GameEvents.OPEN_BUILD_MENU, onOpenBuildMenu);
      EventBus.off(GameEvents.CONFIRM_PLACEMENT, onConfirmPlacement);
      EventBus.off(GameEvents.PANEL_CLOSED, onPanelClosed);
      unsub();
      controls.dispose();
      removeGhost();
      clearWorld();
      if (terrain) disposeTree(terrain);
      if (gridOverlay) disposeTree(gridOverlay);
      env.dispose();
      [bulbMat, postMat, glowMat, coinMat, foodMat, tuftMat, flowerMat, ffMat].forEach((m) => m.dispose());
      [postGeo, bulbGeo, capGeo, tuftGeo, flowerGeo, ffGeo, rainGeo].forEach((g) => g.dispose());
      (rain.material as THREE.Material).dispose();
      [glowTex, coinTex, foodTex, ...Object.values(emoteTex)].forEach((x) => x.dispose());
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      clearFxRef.current = null;
    };
  }, []);

  const od = prompt ? OBSTACLE_DEFS[prompt.defId] : null;
  const gold = useGameStore((s) => s.gold);
  return (
    <div
      style={{
        position: 'absolute', inset: 0, zIndex: 40,
        display: hidden ? 'none' : 'block',
        pointerEvents: hidden ? 'none' : 'auto',
      }}
    >
      <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />
      {prompt && od && (
        <div className="world-prompt-backdrop" onPointerDown={() => setPrompt(null)}>
          <div
            className="world-prompt"
            style={{
              left: Math.min(Math.max(prompt.x, 150), window.innerWidth - 150),
              top: Math.min(Math.max(prompt.y - 20, 150), window.innerHeight - 40),
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="world-prompt-title">{od.name}</div>
            <div className="world-prompt-sub">Entfernen, um Platz zum Bauen zu schaffen</div>
            <div className="world-prompt-reward">
              <span>Belohnung:</span>
              {od.clearReward.gold ? <b>🪙 {od.clearReward.gold}</b> : null}
              {od.clearReward.food ? <b>🍎 {od.clearReward.food}</b> : null}
              {od.clearReward.xp ? <b>⭐ {od.clearReward.xp}</b> : null}
            </div>
            <div className="world-prompt-actions">
              <button className="btn btn-ghost" onClick={() => setPrompt(null)}>Abbrechen</button>
              <button
                className="btn btn-gold"
                disabled={gold < od.clearCost}
                onClick={() => { const p = prompt; setPrompt(null); clearFxRef.current?.(p, true); }}
              >
                Entfernen · 🪙 {od.clearCost}
              </button>
            </div>
            {gold < od.clearCost && <div className="world-prompt-warn">Nicht genug Gold</div>}
          </div>
        </div>
      )}
    </div>
  );
}
