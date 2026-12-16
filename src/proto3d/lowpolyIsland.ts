// ---------------------------------------------------------------------------
// Procedural 3D ISLAND generator
//
// Turns an IslandDef tile mask into a tropical island that sits in the ocean
// (see world3d/environment.ts): a flat grass plateau exactly covering the
// buildable tiles (top at y = TOP_Y), a soft grassy rim, a small earthy cliff,
// a sandy beach running into the water and an underwater shelf. The coastline
// is a noisy distance field around the tile mask, so it reads organic instead
// of blocky while every buildable tile stays perfectly flat.
//
// Decoration (palms, beach rocks, distant islands) is merged into a handful
// of meshes so the whole island costs only a few draw calls.
//
// Obstacles are NOT added here — the overworld renders the still-uncleared
// ones itself (previously both did, so cleared obstacles never disappeared).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ELEMENT_COLORS } from '@data/elements';
import type { IslandDef } from '@gtypes/game';
import { mat, ICO, CONE, seededRng } from './ll';

export const TOP_Y = 0.3;          // grass surface height
export const WATER_Y = -0.18;      // ocean surface height (environment.ts)

interface Grid { cols: number; rows: number; }

// Map a (fractional) tile coord to a centred world position.
export function gridToWorld(col: number, row: number, grid: Grid) {
  return { x: col - grid.cols / 2, z: row - grid.rows / 2 };
}

// Inverse: a world (x,z) back to floored tile (col,row).
export function worldToGrid(x: number, z: number, grid: Grid) {
  return { col: Math.floor(x + grid.cols / 2), row: Math.floor(z + grid.rows / 2) };
}

export function islandGrid(def: IslandDef): Grid {
  return { cols: def.tileMask[0].length, rows: def.tileMask.length };
}

// ── Palette per island element ──────────────────────────────────────────────
interface Palette { grass: number; grass2: number; dirt: number; sand: number; wet: number; deep: number; }
const PALETTES: Record<string, Palette> = {
  default: { grass: 0x5dbb47, grass2: 0x86cf55, dirt: 0x8a6440, sand: 0xf3dca6, wet: 0xd5b47c, deep: 0x3f8f96 },
  Fire:    { grass: 0x8e9b3d, grass2: 0xb3a24a, dirt: 0x6b3b2b, sand: 0xdcb98e, wet: 0xa98466, deep: 0x5a6f7a },
  Water:   { grass: 0x4dbb7a, grass2: 0x7fd59a, dirt: 0x7a6a50, sand: 0xf6e6bf, wet: 0xd8c08e, deep: 0x2f8fa8 },
  Plant:   { grass: 0x3f9f3a, grass2: 0x6cbf45, dirt: 0x6e5236, sand: 0xe9d59d, wet: 0xc7ab74, deep: 0x3a8a80 },
  Air:     { grass: 0x8ad486, grass2: 0xb3e6a3, dirt: 0x9b8a6c, sand: 0xf7eed6, wet: 0xdccfac, deep: 0x4aa0b8 },
  Crystal: { grass: 0x67bfae, grass2: 0x98dccb, dirt: 0x6f6a8a, sand: 0xe9e3f6, wet: 0xc6bedc, deep: 0x4a86b0 },
  Void:    { grass: 0x6b5ca8, grass2: 0x8f7fcb, dirt: 0x4a3a62, sand: 0xc3b5dc, wet: 0x9d8fbd, deep: 0x3b4a8a },
};
function paletteFor(def: IslandDef): Palette {
  const buff = def.buffElement;
  if (!buff) return PALETTES.default;
  if (PALETTES[buff]) return PALETTES[buff];
  // Unknown element: tint the default greens slightly toward its colour.
  const ec = new THREE.Color((ELEMENT_COLORS as Record<string, number>)[buff] ?? 0x5dbb47);
  const p = { ...PALETTES.default };
  p.grass = new THREE.Color(p.grass).lerp(ec, 0.3).getHex();
  p.grass2 = new THREE.Color(p.grass2).lerp(ec, 0.3).getHex();
  return p;
}

// ── Noise ───────────────────────────────────────────────────────────────────
function makeNoise(seed: string) {
  const rng = seededRng(seed + ':noise');
  const ox = rng() * 1000, oz = rng() * 1000;
  const hash = (ix: number, iz: number) => {
    const s = Math.sin(ix * 127.1 + iz * 311.7 + ox * 0.013) * 43758.5453;
    return s - Math.floor(s);
  };
  const value = (x: number, z: number) => {
    x += ox; z += oz;
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
  };
  // Two octaves, centred on 0 (range ≈ -1..1).
  return (x: number, z: number) => (value(x, z) * 0.65 + value(x * 2.3, z * 2.3) * 0.35) * 2 - 1;
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Height profile over the distance to the nearest buildable tile.
function heightAt(d: number): number {
  if (d <= 0) return TOP_Y;
  if (d < 0.22) return TOP_Y - 0.06 * smooth(0, 0.22, d);                       // grassy rim
  if (d < 0.6) return TOP_Y - 0.06 - (TOP_Y - 0.06 - 0.02) * smooth(0.22, 0.6, d); // little cliff
  if (d < 1.7) return 0.02 - 0.3 * smooth(0.6, 1.7, d);                          // beach
  if (d < 5.5) return -0.28 - 1.32 * smooth(1.7, 5.5, d);                        // shelf
  return -1.6;
}

/** Distance (in tiles) from every point to the nearest filled tile. */
function makeDistanceField(def: IslandDef) {
  const grid = islandGrid(def);
  const rects: Array<[number, number, number, number]> = [];
  def.tileMask.forEach((rowArr, r) => rowArr.forEach((on, c) => {
    if (!on) return;
    const a = gridToWorld(c, r, grid);
    rects.push([a.x, a.z, a.x + 1, a.z + 1]);
  }));
  return (x: number, z: number) => {
    let best = Infinity;
    for (const [x0, z0, x1, z1] of rects) {
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
      const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
      const d = dx * dx + dz * dz;
      if (d < best) { best = d; if (d === 0) return 0; }
    }
    return Math.sqrt(best);
  };
}

const MARGIN = 7;   // tiles of terrain around the mask (beach + shelf)
const RES = 4;      // vertices per tile

function buildTerrain(def: IslandDef, pal: Palette, noise: (x: number, z: number) => number, dist: (x: number, z: number) => number) {
  const grid = islandGrid(def);
  const w = grid.cols + MARGIN * 2, h = grid.rows + MARGIN * 2;
  const nx = w * RES + 1, nz = h * RES + 1;
  const x0 = -grid.cols / 2 - MARGIN, z0 = -grid.rows / 2 - MARGIN;
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  const dEff = new Float32Array(nx * nz);
  const C = (hex: number) => new THREE.Color(hex);
  const cGrass = C(pal.grass), cGrass2 = C(pal.grass2), cDirt = C(pal.dirt), cSand = C(pal.sand), cWet = C(pal.wet), cDeep = C(pal.deep);
  const cFoam = C(0xfaf6ea);
  const tmp = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i / RES, z = z0 + j / RES;
    const raw = dist(x, z);
    // Perturb only outside the tiles → organic coast, perfectly flat plateau.
    const d = raw <= 0 ? 0 : Math.max(0.001, raw + noise(x * 0.45, z * 0.45) * 0.55 * smooth(0, 0.5, raw));
    let y = heightAt(d);
    if (d > 0.6) y += noise(x * 1.3 + 7, z * 1.3) * 0.04;     // gentle sand ripples
    const k = j * nx + i;
    dEff[k] = d;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;

    // Colour by band.
    const n = noise(x * 0.8 + 31, z * 0.8 - 12) * 0.5 + 0.5;
    if (d < 0.3) {
      tmp.copy(cGrass).lerp(cGrass2, smooth(0.35, 0.85, n) * 0.75);
      if (d > 0.12) tmp.lerp(cDirt, smooth(0.12, 0.3, d) * 0.6);
    } else if (d < 0.62) {
      tmp.copy(cDirt).lerp(cGrass, (1 - smooth(0.3, 0.45, d)) * 0.5).lerp(cSand, smooth(0.5, 0.62, d));
    } else if (y > WATER_Y + 0.08) {
      tmp.copy(cSand).multiplyScalar(0.96 + n * 0.08);
    } else if (y > WATER_Y + 0.015) {
      tmp.copy(cSand).lerp(cFoam, 0.55);                       // surf foam band
    } else {
      const depth = smooth(WATER_Y, -1.4, y) ;
      tmp.copy(cWet).lerp(cDeep, smooth(0, 1, (WATER_Y - y) / 1.1));
      tmp.lerp(cDeep, depth * 0.3);
    }
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    // Alternate the diagonal for a less regular facet pattern.
    if ((i + j) % 2 === 0) idx.push(a, c, b, b, c, d);
    else idx.push(a, c, d, a, d, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return { mesh, sample: (x: number, z: number) => {
    const i = Math.round((x - x0) * RES), j = Math.round((z - z0) * RES);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return { d: 99, y: -1.6 };
    const k = j * nx + i;
    return { d: dEff[k], y: pos[k * 3 + 1] };
  }, bounds: { x0, z0, x1: x0 + w, z1: z0 + h } };
}

// ── Decor (merged per material) ─────────────────────────────────────────────
class Merger {
  private parts = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
  add(key: string, material: () => THREE.Material, geo: THREE.BufferGeometry, m: THREE.Matrix4, cast = true) {
    let p = this.parts.get(key);
    if (!p) { p = { mat: material(), geos: [], cast }; this.parts.set(key, p); }
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    g.deleteAttribute('uv');
    p.geos.push(g);
  }
  build(into: THREE.Group) {
    for (const p of this.parts.values()) {
      if (!p.geos.length) continue;
      const merged = mergeGeometries(p.geos, false);
      p.geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeVertexNormals();
      const mesh = new THREE.Mesh(merged, p.mat);
      mesh.castShadow = p.cast;
      mesh.receiveShadow = true;
      into.add(mesh);
    }
  }
}

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
function compose(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) {
  return m4.compose(v3.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz, 'YXZ')), s3.set(sx, sy, sz));
}

const GEO = {
  trunk: new THREE.CylinderGeometry(0.075, 0.1, 0.42, 6, 1),
  leaf: (() => { const g = new THREE.ConeGeometry(0.2, 1.15, 4, 1); g.translate(0, 0.575, 0); return g; })(),
  coco: new THREE.IcosahedronGeometry(0.075, 0),
  rock: new THREE.IcosahedronGeometry(0.3, 0),
  hill: new THREE.IcosahedronGeometry(1, 1),
  cone: new THREE.ConeGeometry(1, 1, 9, 1),
};

function addPalm(mg: Merger, x: number, y: number, z: number, rng: () => number, scale: number) {
  const lean = (rng() - 0.5) * 0.6, leanDir = rng() * Math.PI * 2;
  const segs = 5;
  const cl = Math.cos(leanDir), sl = Math.sin(leanDir);
  let px = x, py = y, pz = z;
  for (let i = 0; i < segs; i++) {
    const bend = lean * ((i + 0.5) / segs) * 1.4;
    // Segment axis tilted by `bend` toward the lean direction.
    const ax = cl * Math.sin(bend), ay = Math.cos(bend), az = sl * Math.sin(bend);
    const len = 0.4 * scale;
    const s = scale * (1 - i * 0.06);
    mg.add('trunk', () => new THREE.MeshStandardMaterial({ color: 0x9a7048, roughness: 1, flatShading: true }),
      GEO.trunk, compose(px + ax * len / 2, py + ay * len / 2, pz + az * len / 2, sl * bend, 0, -cl * bend, s, scale, s));
    px += ax * len; py += ay * len; pz += az * len;
  }
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + rng() * 0.4;
    // Leaf points outward and droops: tilt from vertical by ~100°.
    const tilt = 1.45 + rng() * 0.35;
    mg.add('leaf', () => new THREE.MeshStandardMaterial({ color: 0x3fa53a, roughness: 0.9, flatShading: true }),
      GEO.leaf, compose(px, py, pz, tilt, a, 0, scale, scale * (0.9 + rng() * 0.3), scale * 0.22));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    mg.add('coco', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8, flatShading: true }),
      GEO.coco, compose(px + Math.cos(a) * 0.08 * scale, py - 0.06 * scale, pz + Math.sin(a) * 0.08 * scale, 0, 0, 0, scale));
  }
}

function addRock(mg: Merger, x: number, y: number, z: number, rng: () => number, scale: number, color = 0x9a9aa4) {
  mg.add('rock' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
    GEO.rock, compose(x, y, z, rng() * 3, rng() * 3, rng() * 3, scale, scale * (0.6 + rng() * 0.4), scale * (0.8 + rng() * 0.4)));
}

function addBackgroundIsland(mg: Merger, x: number, z: number, r: number, rng: () => number, pal: Palette) {
  // Sandy base disc, a green hill or two and a couple of palms on top.
  mg.add('bgsand', () => new THREE.MeshStandardMaterial({ color: pal.sand, roughness: 1, flatShading: true }),
    GEO.cone, compose(x, -0.6, z, 0, rng() * 3, 0, r, 1.0, r), false);
  const hills = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < hills; i++) {
    const hx = x + (rng() - 0.5) * r * 0.6, hz = z + (rng() - 0.5) * r * 0.6;
    const hr = r * (0.45 + rng() * 0.25);
    mg.add('bggrass', () => new THREE.MeshStandardMaterial({ color: pal.grass, roughness: 1, flatShading: true }),
      GEO.hill, compose(hx, -0.15, hz, 0, rng() * 3, 0, hr, hr * (0.55 + rng() * 0.5), hr), false);
  }
  for (let i = 0; i < 2; i++) {
    const a = rng() * Math.PI * 2;
    addPalm(mg, x + Math.cos(a) * r * 0.5, -0.1, z + Math.sin(a) * r * 0.5, rng, 1.1 + rng() * 0.5);
  }
}

export interface IslandBuild {
  group: THREE.Group;
  /** The terrain mesh — raycast against it to pick tiles. */
  ground: THREE.Mesh;
}

export function buildLowPolyIsland(def: IslandDef): IslandBuild {
  const group = new THREE.Group();
  group.name = 'island';
  const rng = seededRng(def.id);
  const pal = paletteFor(def);
  const noise = makeNoise(def.id);
  const dist = makeDistanceField(def);
  const terrain = buildTerrain(def, pal, noise, dist);
  group.add(terrain.mesh);

  const mg = new Merger();
  // Palms ringing the beach.
  const placed: Array<[number, number]> = [];
  const tooClose = (x: number, z: number, r: number) => placed.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < r * r);
  const { x0, z0, x1, z1 } = terrain.bounds;
  for (let tries = 0; tries < 900 && placed.length < 14; tries++) {
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0);
    const s = terrain.sample(x, z);
    if (s.d < 0.7 || s.d > 1.15 || s.y < WATER_Y + 0.06 || tooClose(x, z, 2.6)) continue;
    placed.push([x, z]);
    addPalm(mg, x, s.y - 0.02, z, rng, 0.55 + rng() * 0.25);
  }
  // Rocks on the beach and sticking out of the shallows.
  let rocks = 0;
  for (let tries = 0; tries < 900 && rocks < 16; tries++) {
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0);
    const s = terrain.sample(x, z);
    if (s.d < 0.75 || s.d > 3.2 || tooClose(x, z, 1.1)) continue;
    placed.push([x, z]);
    rocks++;
    const big = s.d > 1.6;
    addRock(mg, x, s.y + 0.04, z, rng, big ? 0.5 + rng() * 0.7 : 0.25 + rng() * 0.3);
    if (big && rng() < 0.6) addRock(mg, x + (rng() - 0.5) * 0.7, s.y, z + (rng() - 0.5) * 0.7, rng, 0.25 + rng() * 0.25);
  }
  // A few islets on the horizon.
  const bgCount = 5;
  const rad = Math.max(x1 - x0, z1 - z0) * 0.5;
  for (let i = 0; i < bgCount; i++) {
    const a = (i / bgCount) * Math.PI * 2 + rng() * 0.7 + 0.4;
    const r = rad + 14 + rng() * 26;
    addBackgroundIsland(mg, Math.cos(a) * r, Math.sin(a) * r * 0.9 - 6, 3 + rng() * 4, rng, pal);
  }
  mg.build(group);
  return { group, ground: terrain.mesh };
}

/** Thin tile grid drawn over the buildable tiles (shown while placing). */
export function buildGridOverlay(def: IslandDef): THREE.LineSegments {
  const grid = islandGrid(def);
  const pts: number[] = [];
  const filled = (c: number, r: number) => !!def.tileMask[r]?.[c];
  const y = TOP_Y + 0.012;
  def.tileMask.forEach((rowArr, r) => rowArr.forEach((on, c) => {
    if (!on) return;
    const a = gridToWorld(c, r, grid);
    // Each tile draws its top + left edge; right/bottom only on the border.
    pts.push(a.x, y, a.z, a.x + 1, y, a.z);
    pts.push(a.x, y, a.z, a.x, y, a.z + 1);
    if (!filled(c + 1, r)) pts.push(a.x + 1, y, a.z, a.x + 1, y, a.z + 1);
    if (!filled(c, r + 1)) pts.push(a.x, y, a.z + 1, a.x + 1, y, a.z + 1);
  }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
  line.name = 'gridOverlay';
  return line;
}

// Small low-poly terrain props referenced by island obstacle lists.
export function buildObstacle(defId: string, rng: () => number = seededRng(defId)): THREE.Group {
  const g = new THREE.Group();
  switch (defId) {
    case 'ancient_tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.55, 7), mat(0x7a5232, { roughness: 1 }));
      trunk.position.y = 0.27; g.add(trunk);
      const greens = [0x2f8f3a, 0x3fa545, 0x4fb84e];
      for (let i = 0; i < 3; i++) {
        const crown = new THREE.Mesh(ICO(0.3 - i * 0.04, 1), mat(greens[i], { roughness: 0.9 }));
        crown.position.set((rng() - 0.5) * 0.18, 0.62 + i * 0.2, (rng() - 0.5) * 0.18);
        crown.scale.y = 0.9;
        g.add(crown);
      }
      break;
    }
    case 'thorn_bush': {
      const bush = new THREE.Mesh(ICO(0.26, 1), mat(0x3d6e2a)); bush.position.y = 0.2; bush.scale.y = 0.8; g.add(bush);
      for (let i = 0; i < 6; i++) {
        const thorn = new THREE.Mesh(CONE(0.03, 0.16, 4), mat(0xb8c070));
        const a = (i / 6) * Math.PI * 2;
        thorn.position.set(Math.cos(a) * 0.2, 0.26 + rng() * 0.08, Math.sin(a) * 0.2);
        thorn.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(thorn);
      }
      for (let i = 0; i < 3; i++) {
        const berry = new THREE.Mesh(ICO(0.035, 0), mat(0xd23a5a, { emissive: 0x501020 }));
        berry.position.set((rng() - 0.5) * 0.3, 0.3 + rng() * 0.1, (rng() - 0.5) * 0.3); g.add(berry);
      }
      break;
    }
    case 'crystal_cluster': {
      for (let i = 0; i < 5; i++) {
        const c = new THREE.Mesh(CONE(0.07, 0.3 + rng() * 0.3, 5),
          mat(0x9fe8ff, { metalness: 0.3, roughness: 0.12, emissive: 0x2aa0c0, emissiveIntensity: 0.55, transparent: true, opacity: 0.92 }));
        c.position.set((rng() - 0.5) * 0.32, 0.15, (rng() - 0.5) * 0.32);
        c.rotation.set((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.6); g.add(c);
      }
      const base = new THREE.Mesh(ICO(0.18, 0), mat(0x7f8696, { roughness: 1 }));
      base.scale.y = 0.4; base.position.y = 0.04; g.add(base);
      break;
    }
    case 'glow_mushroom': {
      for (let i = 0; i < 3; i++) {
        const s = i === 0 ? 1 : 0.55 + rng() * 0.2;
        const ox = i === 0 ? 0 : (rng() - 0.5) * 0.35, oz = i === 0 ? 0 : (rng() - 0.5) * 0.35;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.06 * s, 0.24 * s, 6), mat(0xf2ead8));
        stem.position.set(ox, 0.12 * s, oz); g.add(stem);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          mat(0xff6ad0, { emissive: 0xff3aa0, emissiveIntensity: 0.7, flatShading: false }));
        cap.position.set(ox, 0.22 * s, oz); g.add(cap);
      }
      break;
    }
    case 'bone_pile': {
      for (let i = 0; i < 4; i++) {
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 5), mat(0xeee6d2));
        bone.position.set((rng() - 0.5) * 0.3, 0.06, (rng() - 0.5) * 0.3);
        bone.rotation.set(rng(), rng(), Math.PI / 2 + (rng() - 0.5)); g.add(bone);
      }
      const skull = new THREE.Mesh(ICO(0.1, 1), mat(0xf4eedc)); skull.position.set(0.05, 0.12, 0.02); g.add(skull);
      break;
    }
    default: { // rock_small
      const rock = new THREE.Mesh(ICO(0.24, 0), mat(0x9a9fa8, { roughness: 1 }));
      rock.position.y = 0.14; rock.scale.y = 0.75; rock.rotation.set(rng(), rng(), rng()); g.add(rock);
      const pebble = new THREE.Mesh(ICO(0.11, 0), mat(0x8a8f98, { roughness: 1 }));
      pebble.position.set(0.22, 0.06, 0.1); pebble.rotation.set(rng(), rng(), rng()); g.add(pebble);
      const moss = new THREE.Mesh(ICO(0.12, 0), mat(0x5aa84a, { roughness: 1 }));
      moss.position.set(-0.04, 0.27, 0.02); moss.scale.set(1, 0.35, 1); g.add(moss);
    }
  }
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}
