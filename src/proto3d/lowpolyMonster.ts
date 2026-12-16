// ---------------------------------------------------------------------------
// Procedural 3D monster generator — stylised "cartoon creature" look
//
// Every species is generated from data (no art files needed):
//   • An ARCHETYPE per element family (biped / quadruped / aquatic / avian /
//     spectral / critter) decides the body plan.
//   • Seeded per-species TRAITS (ears, back ridge, tail tip, belly, spots,
//     brows, eye count …) make two same-element monsters look different.
//   • The ELEMENT drives a baked colour gradient, crest (flames, crystals,
//     leaves, bolts …) and eye colour; RARITY adds orbiting gems / a ground
//     aura; the FACTION adds a halo (good) or glowing demon horns (evil).
//   • The AGE STAGE (Baby → Juvenile → Adult → Elder) reshapes the same
//     species: big-headed babies grow into bulkier, horned elders.
//
// Look: smooth shading + a soft fresnel rim light + an inverted-hull outline,
// big glossy eyes with highlights — a readable, toy-like 3D style.
//
// RIG: limbs sit on pivot groups (head, arms, legs, wings, tail chain, eyes,
// mouth) recorded in `root.userData.rig`, so `animateMonster()` can play idle
// breathing, blinking, walk cycles, wing flaps, tail wags and battle actions
// (attack / hit / cheer / cast / faint) on any generated monster.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export type VisualStage = 'Baby' | 'Juvenile' | 'Adult' | 'Elder';

export interface MonsterVisualSpec {
  id: string;
  elementColor: number;
  accentColor: number;
  rarityRank: number;
  element: string;
  // Gut/Böse-Designs: 'Good' → leuchtender Heiligenschein, 'Evil' → glühende
  // Dämonen-Hörner. Optional; Default = neutral.
  faction?: 'Good' | 'Evil' | 'Neutral';
  // Evolutionsstufe → eigenes Modell pro Alter. Default = 'Adult'.
  stage?: VisualStage;
}

export type MonsterAction = 'attack' | 'hit' | 'cheer' | 'faint' | 'cast';

export interface MonsterAnimState {
  /** 0..1 — how fast the monster is walking (drives the walk cycle). */
  moving?: number;
  /** One-shot action currently playing (null = idle). */
  action?: MonsterAction | null;
  /** 0..1 progress of the action. 'faint' holds its pose at 1. */
  actionT?: number;
  /** 0..1 — livelier idle (battle stance). */
  energy?: number;
}

// --- deterministic RNG -----------------------------------------------------
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickInt = (rng: () => number, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

function shade(hex: number, f: number): number {
  const c = new THREE.Color(hex);
  c.r = THREE.MathUtils.clamp(c.r * f, 0, 1);
  c.g = THREE.MathUtils.clamp(c.g * f, 0, 1);
  c.b = THREE.MathUtils.clamp(c.b * f, 0, 1);
  return c.getHex();
}
function mix(a: number, b: number, t: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
}

// --- geometry helpers --------------------------------------------------------
const SPH = (r: number, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const CAP = (r: number, len: number, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
const CONE = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const UP = new THREE.Vector3(0, 1, 0);

// --- materials ---------------------------------------------------------------
// A soft fresnel rim light is injected into MeshStandardMaterial so monsters
// "pop" against any background. All rim materials share one shader program
// (same customProgramCacheKey); colour/strength are per-material uniforms.
const RIM_PROGRAM_KEY = 'monster-rim-v2';
function withRim(m: THREE.MeshStandardMaterial, color: THREE.Color, strength: number) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: color };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
        '  float mRim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n' +
        '  totalEmissiveRadiance += uRimColor * (mRim * mRim * mRim) * uRimStrength;',
      );
  };
  m.customProgramCacheKey = () => RIM_PROGRAM_KEY;
  return m;
}

// Per-monster material kit: de-duplicates identical materials and remembers
// every lit material (for the battle hit-flash).
class MatKit {
  private cache = new Map<string, THREE.Material>();
  readonly lit: THREE.MeshStandardMaterial[] = [];
  readonly outline: THREE.MeshBasicMaterial;
  constructor(private rim: THREE.Color, outlineColor: number) {
    this.outline = new THREE.MeshBasicMaterial({ color: outlineColor, side: THREE.BackSide });
  }
  std(color: number, opts: Partial<Record<string, number | boolean>> = {}, rim = 0.55): THREE.MeshStandardMaterial {
    const key = `s${color}|${rim}|${JSON.stringify(opts)}`;
    let m = this.cache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.02, ...(opts as object) });
      if (rim > 0) withRim(m, this.rim, rim);
      m.userData.baseEmissive = m.emissive.clone();
      m.userData.baseEmissiveIntensity = m.emissiveIntensity;
      this.cache.set(key, m);
      this.lit.push(m);
    }
    return m;
  }
  grad(): THREE.MeshStandardMaterial {
    return this.std(0xffffff, { vertexColors: true, roughness: 0.48 }, 0.6);
  }
  basic(color: number): THREE.MeshBasicMaterial {
    const key = `b${color}`;
    let m = this.cache.get(key) as THREE.MeshBasicMaterial | undefined;
    if (!m) { m = new THREE.MeshBasicMaterial({ color }); this.cache.set(key, m); }
    return m;
  }
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, cast = true): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = cast;
  return o;
}

// Inverted-hull outline: a slightly larger back-face shell in a dark tint.
function addOutline(m: THREE.Mesh, kit: MatKit, thick = 0.05): void {
  const o = new THREE.Mesh(m.geometry, kit.outline);
  o.scale.setScalar(1 + thick);
  o.castShadow = false;
  o.userData.outline = true;
  m.add(o);
}

// Bake a top→bottom vertical gradient into a geometry as vertex colours.
function applyVerticalGradient(geo: THREE.BufferGeometry, stops: number[]): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const span = (bb.max.y - bb.min.y) || 1;
  const cs = stops.map((c) => new THREE.Color(c));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const out = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bb.min.y) / span;
    const u = (1 - t) * (cs.length - 1);
    const lo = Math.min(Math.floor(u), cs.length - 2);
    out.copy(cs[lo]).lerp(cs[lo + 1], u - lo);
    colors[i * 3] = out.r; colors[i * 3 + 1] = out.g; colors[i * 3 + 2] = out.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
function gradMesh(geo: THREE.BufferGeometry, grad: number[], kit: MatKit, outline = 0.05): THREE.Mesh {
  applyVerticalGradient(geo, grad);
  const m = mesh(geo, kit.grad());
  if (outline > 0) addOutline(m, kit, outline);
  return m;
}

// Ellipsoid used to place decorations on a body part's surface.
interface Ell { c: THREE.Vector3; rx: number; ry: number; rz: number; }
// Point + outward normal on the FRONT (+z) surface of an ellipsoid at (x, y).
function frontPoint(e: Ell, x: number, y: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const k = 1 - (x * x) / (e.rx * e.rx) - (y * y) / (e.ry * e.ry);
  const z = e.rz * Math.sqrt(Math.max(0.0025, k));
  const n = new THREE.Vector3(x / (e.rx * e.rx), y / (e.ry * e.ry), z / (e.rz * e.rz)).normalize();
  return { p: new THREE.Vector3(e.c.x + x, e.c.y + y, e.c.z + z), n };
}
// Point + normal on the y–z "spine" of an ellipsoid at angle θ from the top
// (θ>0 runs down the back, θ<0 toward the front).
function spinePoint(e: Ell, theta: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const y = e.ry * Math.cos(theta), z = -e.rz * Math.sin(theta);
  const n = new THREE.Vector3(0, y / (e.ry * e.ry), z / (e.rz * e.rz)).normalize();
  return { p: new THREE.Vector3(e.c.x, e.c.y + y, e.c.z + z), n };
}
// Orient an object so its local +Y axis points along `n`.
function alignY(o: THREE.Object3D, n: THREE.Vector3): void {
  o.quaternion.setFromUnitVectors(UP, n.clone().normalize());
}
// Orient an object so its local +Z axis points along `n` (faces outward).
function alignZ(o: THREE.Object3D, n: THREE.Vector3): void {
  o.rotation.set(-Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)), Math.atan2(n.x, n.z), 0, 'YXZ');
}

// --- age-stage profiles ----------------------------------------------------
interface StageProfile {
  key: VisualStage;
  body: number; head: number; limb: number; eye: number;
  crest: number;       // crest/horn growth (0 = not grown in yet)
  feature: number;     // 0..3 → how many detail features have grown in
  wings: boolean; mane: boolean; extraHorns: boolean; scars: boolean;
  weather: number;     // colour multiplier (elders weather a little darker)
}
const STAGE_PROFILES: Record<VisualStage, StageProfile> = {
  Baby:     { key: 'Baby',     body: 0.84, head: 1.38, limb: 0.78, eye: 1.4,  crest: 0.0,  feature: 0, wings: false, mane: false, extraHorns: false, scars: false, weather: 1.06 },
  Juvenile: { key: 'Juvenile', body: 0.93, head: 1.16, limb: 0.9,  eye: 1.15, crest: 0.6,  feature: 1, wings: true,  mane: false, extraHorns: false, scars: false, weather: 1.02 },
  Adult:    { key: 'Adult',    body: 1.0,  head: 1.0,  limb: 1.0,  eye: 1.0,  crest: 1.0,  feature: 2, wings: true,  mane: false, extraHorns: false, scars: false, weather: 1.0 },
  Elder:    { key: 'Elder',    body: 1.12, head: 0.97, limb: 1.1,  eye: 0.92, crest: 1.3,  feature: 3, wings: true,  mane: true,  extraHorns: true,  scars: true,  weather: 0.88 },
};

// --- per-element art -------------------------------------------------------
interface ElementArt { grad: [number, number, number]; eye: number; crest: string; family: string; glow?: number; }
const ELEMENT_ART: Record<string, ElementArt> = {
  Fire:     { grad: [0xffe066, 0xff7a1f, 0xd93a2e], eye: 0xb0181a, crest: 'flame', family: 'biped', glow: 0xff6a00 },
  Combat:   { grad: [0xffc08a, 0xff6a4a, 0xb8352a], eye: 0x7a1a0c, crest: 'horns', family: 'biped' },
  Demon:    { grad: [0xff7a5a, 0xc0222a, 0x6a0c18], eye: 0xffcc00, crest: 'horns', family: 'biped', glow: 0xff2a00 },
  Magic:    { grad: [0xf6c8ff, 0xd77ae0, 0x8e3c9a], eye: 0x5a1270, crest: 'horns', family: 'biped', glow: 0xd070ff },
  Psycho:   { grad: [0xffd0ff, 0xf090f0, 0xa04aa8], eye: 0x6a1a6a, crest: 'horns', family: 'biped' },
  Water:    { grad: [0xa8e6ff, 0x3a9ae8, 0x1a5aa8], eye: 0x0c3c78, crest: 'fin',   family: 'aquatic' },
  Ice:      { grad: [0xffffff, 0xd8f0ff, 0x96c8ec], eye: 0x1a90d8, crest: 'shard', family: 'aquatic', glow: 0x8ad8ff },
  Crystal:  { grad: [0xffffff, 0xcff4ff, 0x86d0e6], eye: 0x1a8aa8, crest: 'shard', family: 'aquatic', glow: 0x7ae8ff },
  Air:      { grad: [0xffffff, 0xd8efff, 0xa6cdea], eye: 0x2a6a9a, crest: 'fluff', family: 'avian' },
  Electric: { grad: [0xfff7b0, 0xffd21a, 0xe08a00], eye: 0x5a3a00, crest: 'bolt',  family: 'avian', glow: 0xffd000 },
  Sound:    { grad: [0xffd0ea, 0xff78bc, 0xc8407e], eye: 0x5a1838, crest: 'bolt',  family: 'avian' },
  Earth:    { grad: [0xd8aa6a, 0x9a6a36, 0x5e3c1e], eye: 0x2a1808, crest: 'rock',  family: 'quadruped' },
  Metal:    { grad: [0xf4f6fa, 0xbcc3cd, 0x7e8693], eye: 0x1e64c8, crest: 'rock',  family: 'quadruped' },
  Sand:     { grad: [0xfbe6b0, 0xe6ba70, 0xb4823e], eye: 0x5a3a14, crest: 'rock',  family: 'quadruped' },
  Plant:    { grad: [0xb4ec7a, 0x4cb844, 0x237a2a], eye: 0x1a4a14, crest: 'leaf',  family: 'quadruped' },
  Poison:   { grad: [0xde88ff, 0x9a1ea0, 0x541050], eye: 0xbaff3a, crest: 'leaf',  family: 'quadruped', glow: 0x9aff3a },
  Darkness: { grad: [0x7a5ab0, 0x3e1c6a, 0x1a0a32], eye: 0xc89cff, crest: 'horns', family: 'spectral', glow: 0x9a5aff },
  Void:     { grad: [0x4a3c80, 0x1e1648, 0x0a0618], eye: 0x9a7aff, crest: 'horns', family: 'spectral', glow: 0x7a5aff },
  Cosmos:   { grad: [0x7a88e8, 0x34489a, 0x161e58], eye: 0xb0d8ff, crest: 'fluff', family: 'spectral', glow: 0x9ab8ff },
  Time:     { grad: [0xc8d2de, 0x7c8ca0, 0x44505e], eye: 0xd8e8f8, crest: 'fluff', family: 'spectral' },
  Light:    { grad: [0xfffff0, 0xfff2a0, 0xe8c860], eye: 0xc88a10, crest: 'fluff', family: 'critter', glow: 0xffe680 },
  Angel:    { grad: [0xffffff, 0xfff8d8, 0xeadca6], eye: 0x8a6a30, crest: 'fluff', family: 'critter', glow: 0xfff0b0 },
  Glitch:   { grad: [0x7affa8, 0x10c058, 0x065a2a], eye: 0xff2aaa, crest: 'bolt',  family: 'biped', glow: 0x00ff66 },
};
function artFor(spec: MonsterVisualSpec): ElementArt {
  return ELEMENT_ART[spec.element] ?? {
    grad: [shade(spec.elementColor, 1.55), spec.elementColor, shade(spec.elementColor, 0.55)],
    eye: shade(spec.elementColor, 0.4), crest: 'horns', family: 'critter',
  };
}

// --- species traits (stable across ages) -----------------------------------
interface SpeciesTraits {
  earType: number;     // 0 none · 1 pointy · 2 round · 3 long/floppy
  ridgeType: number;   // 0 none · 1 spikes · 2 plates · 3 tall fin
  bellyPatch: boolean;
  bellyColor: number;
  brows: boolean;
  tailTip: number;     // 0 none · 1 spike · 2 tuft · 3 orb
  spots: number;       // 0 = none
  fangs: boolean;
  claws: boolean;
  hasTail: boolean;
}
function speciesTraits(id: string, grad: [number, number, number], family: string, faction?: string): SpeciesTraits {
  const t = mulberry32(hashStr(id + '#traits'));
  return {
    earType: family === 'avian' || family === 'aquatic' ? (t() < 0.3 ? 1 : 0) : pickInt(t, 0, 3),
    ridgeType: pickInt(t, 0, 3),
    bellyPatch: t() < 0.7,
    bellyColor: mix(grad[0], 0xffffff, 0.35),
    brows: t() < 0.5 || faction === 'Evil',
    tailTip: pickInt(t, 0, 3),
    spots: t() < 0.45 ? pickInt(t, 3, 6) : 0,
    fangs: faction === 'Evil' || t() < 0.35,
    claws: t() < 0.5,
    hasTail: t() < 0.8,
  };
}

// --- rig ---------------------------------------------------------------------
interface Rig {
  body: THREE.Group;
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  eyes: THREE.Object3D[];
  mouth: THREE.Object3D | null;
  arms: THREE.Object3D[];   // pivots, [left, right]
  legs: THREE.Object3D[];   // pivots
  wings: THREE.Object3D[];  // pivots, [left, right]
  tail: THREE.Object3D[];   // chain, root → tip
  flames: THREE.Object3D[];
  orbit: THREE.Object3D | null;
  halo: THREE.Object3D | null;
  aura: THREE.Object3D | null;
  hover: number;            // base hover height (spectral)
  family: string;
  phase: number;
  blink: { next: number; t: number };
  mats: THREE.MeshStandardMaterial[];
}
function pivot(name: string, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}
function setBase(o: THREE.Object3D): void {
  o.userData.baseRot = o.rotation.clone();
  o.userData.basePos = o.position.clone();
  o.userData.baseScale = o.scale.clone();
}

// --- build context -----------------------------------------------------------
interface Ctx {
  spec: MonsterVisualSpec;
  art: ElementArt;
  prof: StageProfile;
  rng: () => number;
  jit: (h: number) => number;
  grad: [number, number, number];
  kit: MatKit;
  rig: Rig;
  traits: SpeciesTraits;
  body: THREE.Group;
  fierce: boolean;
}
// What an archetype returns: where the face/head ornaments go.
interface HeadInfo {
  parent: THREE.Object3D;   // object the face is attached to (moves with the head)
  e: Ell;                   // head/face ellipsoid in parent space
  faceY: number;            // eye height offset from e.c.y
  mouthY: number;           // mouth height offset from e.c.y
  beak?: boolean;
  mouthE?: Ell;             // where the mouth sits (e.g. a snout) — defaults to e
  torsoParent: THREE.Object3D;
  torso: Ell;               // torso ellipsoid in torsoParent space
  spine: [number, number];  // θ range for the back ridge
  topY: number;             // approximate top of the head (body space)
}

// ===========================================================================
// FACE
// ===========================================================================
function buildEye(kit: MatKit, e: number, iris: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'eye';
  const sclera = mesh(SPH(e, 18, 14), kit.std(0xffffff, { roughness: 0.18 }, 0.08));
  sclera.scale.set(1, 1.08, 0.62);
  g.add(sclera);
  const ir = mesh(SPH(e * 0.64, 16, 12), kit.std(iris, { roughness: 0.22, emissive: iris, emissiveIntensity: 0.3 }, 0), false);
  ir.scale.set(1, 1.04, 0.45); ir.position.z = e * 0.42; g.add(ir);
  const pu = mesh(SPH(e * 0.36, 12, 10), kit.std(0x05060c, { roughness: 0.08 }, 0), false);
  pu.scale.set(1, 1.08, 0.4); pu.position.z = e * 0.6; g.add(pu);
  const hl = mesh(SPH(e * 0.17, 8, 6), kit.basic(0xffffff), false);
  hl.position.set(-e * 0.24, e * 0.28, e * 0.66); g.add(hl);
  const hl2 = mesh(SPH(e * 0.085, 6, 5), kit.basic(0xffffff), false);
  hl2.position.set(e * 0.2, -e * 0.18, e * 0.64); g.add(hl2);
  return g;
}

interface FaceCfg { eyeCount: number; eyeR: number; iris: number; cheeks: boolean; brows: boolean; fangs: boolean; baby: boolean; }

function decorateFace(ctx: Ctx, h: HeadInfo, cfg: FaceCfg): void {
  const { kit, rig } = ctx;
  const e = h.e;
  const r = cfg.eyeR;
  const ey = h.faceY;
  const xs = cfg.eyeCount === 1 ? [0] : cfg.eyeCount === 3 ? [-0.5, 0, 0.5] : [-0.42, 0.42];
  const er = cfg.eyeCount === 1 ? r * 1.45 : cfg.eyeCount === 3 ? r * 0.8 : r;
  for (const fx of xs) {
    const x = fx * e.rx;
    const y = ey + (cfg.eyeCount === 3 && fx === 0 ? er * 1.1 : 0);
    const { p, n } = frontPoint(e, x, y);
    const eye = buildEye(kit, er, cfg.iris);
    eye.position.copy(p).addScaledVector(n, -er * 0.3);
    alignZ(eye, n);
    // Eyes look slightly forward instead of along the head curvature.
    eye.rotation.y *= 0.55;
    h.parent.add(eye);
    setBase(eye);
    rig.eyes.push(eye);
    if (cfg.brows) {
      const bp = frontPoint(e, x, y + er * 1.25);
      const brow = mesh(CAP(er * 0.16, er * 0.95, 6), kit.std(shade(ctx.grad[2], 0.55), { roughness: 0.6 }, 0.2));
      brow.position.copy(bp.p).addScaledVector(bp.n, er * 0.05);
      alignZ(brow, bp.n);
      brow.rotateZ(Math.PI / 2 + (fx === 0 ? 0 : Math.sign(fx) * (ctx.fierce ? 0.38 : -0.18)));
      h.parent.add(brow);
    }
  }

  // Mouth: a smile line plus an "open" mouth that grows when attacking.
  // Beaked monsters skip it (the beak is their mouth).
  if (!h.beak) addMouth(ctx, h, cfg);

  if (cfg.cheeks) {
    const cm = kit.std(0xff8fa8, { roughness: 0.7, transparent: true, opacity: 0.85 }, 0);
    for (const s of [-1, 1]) {
      const cp = frontPoint(e, s * e.rx * 0.62, ey - r * 1.05);
      const ch = mesh(SPH(e.rx * 0.15, 12, 8), cm, false);
      ch.scale.set(1, 0.62, 0.3);
      ch.position.copy(cp.p);
      alignZ(ch, cp.n);
      h.parent.add(ch);
    }
  }

  if (h.beak) {
    const bp = frontPoint(e, 0, h.faceY - r * 1.15);
    const beak = mesh(CONE(e.rx * 0.2, e.rx * 0.48, 8), ctx.kit.std(0xffb02a, { roughness: 0.35 }, 0.3));
    beak.position.copy(bp.p).addScaledVector(bp.n, e.rx * 0.14);
    alignY(beak, bp.n);
    h.parent.add(beak);
  }
}

function addMouth(ctx: Ctx, h: HeadInfo, cfg: FaceCfg): void {
  const { kit, rig } = ctx;
  const me = h.mouthE ?? h.e;
  const mw = me.rx * (cfg.baby ? 0.4 : 0.48) * (h.mouthE ? 1 : 0.62);
  const mp = frontPoint(me, 0, h.mouthY);
  const mouth = new THREE.Group();
  mouth.name = 'mouth';
  mouth.position.copy(mp.p).addScaledVector(mp.n, -mw * 0.05);
  alignZ(mouth, mp.n);
  const dark = kit.std(0x2a0a10, { roughness: 0.6 }, 0);
  const smile = mesh(new THREE.TorusGeometry(mw, mw * 0.16, 6, 16, Math.PI), dark, false);
  smile.rotation.z = Math.PI;
  smile.name = 'smile';
  mouth.add(smile);
  const open = new THREE.Group();
  open.name = 'open';
  const cav = mesh(SPH(mw, 14, 10), dark, false);
  cav.scale.set(1, 0.8, 0.35); open.add(cav);
  const tongue = mesh(SPH(mw * 0.55, 10, 8), kit.std(0xff6a8a, { roughness: 0.5 }, 0), false);
  tongue.scale.set(1, 0.5, 0.5); tongue.position.set(0, -mw * 0.45, mw * 0.12); open.add(tongue);
  open.scale.set(1, 0.001, 1);
  open.position.y = -mw * 0.35;
  mouth.add(open);
  if (cfg.fangs) {
    for (const s of [-1, 1]) {
      const fang = mesh(CONE(mw * 0.16, mw * 0.42, 6), kit.std(0xfffbee, { roughness: 0.25 }, 0.1), false);
      fang.rotation.x = Math.PI;
      fang.position.set(s * mw * 0.55, -mw * 0.12, mw * 0.06);
      mouth.add(fang);
    }
  }
  h.parent.add(mouth);
  rig.mouth = open;
}

// ===========================================================================
// ORNAMENTS
// ===========================================================================
function buildCrest(ctx: Ctx): THREE.Group {
  const { art, kit, rng, rig, grad } = ctx;
  const g = new THREE.Group();
  const [hot, mid, deep] = grad;
  switch (art.crest) {
    case 'flame': {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const f = (i / (n - 1)) * 2 - 1;
        const h = 0.95 - Math.abs(f) * 0.45 + rng() * 0.1;
        const fl = new THREE.Group();
        fl.position.set(f * 0.34, 0, -0.04 - Math.abs(f) * 0.05);
        fl.rotation.set(-0.25, 0, f * -0.5);
        const outer = mesh(CONE(0.17 - Math.abs(f) * 0.04, h, 10), kit.std(0xff7a1a, { emissive: 0xff4a00, emissiveIntensity: 0.9, roughness: 0.4 }, 0.2));
        outer.position.y = h * 0.42;
        const inner = mesh(CONE(0.09 - Math.abs(f) * 0.02, h * 0.62, 8), kit.std(0xffe36a, { emissive: 0xffc000, emissiveIntensity: 1.0, roughness: 0.4 }, 0), false);
        inner.position.set(0, h * 0.28, 0.05);
        fl.add(outer, inner);
        setBase(fl);
        rig.flames.push(fl);
        g.add(fl);
      }
      break;
    }
    case 'shard': {
      const n = 5;
      const m = kit.std(mix(hot, 0xffffff, 0.3), { metalness: 0.3, roughness: 0.1, transparent: true, opacity: 0.9, emissive: art.glow ?? deep, emissiveIntensity: 0.35, flatShading: true }, 0.5);
      for (let i = 0; i < n; i++) {
        const f = (i / (n - 1)) * 2 - 1; const h = 0.85 - Math.abs(f) * 0.35;
        const s = mesh(CONE(0.1 - Math.abs(f) * 0.02, h, 5), m);
        s.position.set(f * 0.32, h * 0.45, -0.02); s.rotation.set(-0.1, rng() * 0.6, f * -0.5); g.add(s);
      }
      break;
    }
    case 'bolt': {
      const m = kit.std(mix(hot, 0xffffff, 0.15), { emissive: art.glow ?? 0xffd000, emissiveIntensity: 0.75, roughness: 0.3 }, 0.3);
      for (const sgn of [-1, 0, 1]) {
        const zig = new THREE.Group();
        const h = sgn === 0 ? 0.36 : 0.28;
        const a = mesh(new THREE.BoxGeometry(0.09, h, 0.06), m); a.position.y = h / 2; a.rotation.z = 0.45;
        const b = mesh(new THREE.BoxGeometry(0.09, h, 0.06), m); b.position.set(-0.06, h * 1.25, 0); b.rotation.z = -0.45;
        const tip = mesh(CONE(0.07, 0.2, 4), m); tip.position.set(0.02, h * 1.85, 0); tip.rotation.z = 0.4;
        zig.add(a, b, tip);
        zig.position.set(sgn * 0.26, 0, -0.02); zig.rotation.z = sgn * -0.45;
        g.add(zig);
      }
      break;
    }
    case 'fin': {
      const shape = new THREE.Shape();
      shape.moveTo(-0.32, 0); shape.quadraticCurveTo(-0.2, 0.55, 0.1, 0.78);
      shape.quadraticCurveTo(0.05, 0.4, 0.34, 0); shape.lineTo(-0.32, 0);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
      geo.translate(0, 0, -0.03);
      const fin = mesh(geo, kit.std(mix(mid, hot, 0.3), { roughness: 0.35, metalness: 0.1 }, 0.5));
      fin.rotation.y = Math.PI / 2;
      fin.position.set(0, -0.05, 0.02);
      g.add(fin);
      break;
    }
    case 'leaf': {
      const lm = kit.std(art.family === 'quadruped' && ctx.spec.element === 'Poison' ? 0x9aff3a : 0x5fd04a, { roughness: 0.45 }, 0.35);
      for (const sgn of [-1, 1, 0]) {
        const leaf = mesh(SPH(0.16, 12, 8), lm);
        leaf.scale.set(0.55, 1.5, 0.22);
        leaf.position.set(sgn * 0.16, 0.24 + (sgn === 0 ? 0.08 : 0), -0.02);
        leaf.rotation.set(-0.2, 0, sgn * -0.55);
        g.add(leaf);
      }
      if (ctx.spec.element === 'Plant') {
        const petalM = kit.std(0xff8ac8, { roughness: 0.5 }, 0.3);
        const flower = new THREE.Group();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const p = mesh(SPH(0.07, 8, 6), petalM, false); p.scale.set(1, 0.4, 1.4);
          p.position.set(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08); p.rotation.y = -a; flower.add(p);
        }
        const core = mesh(SPH(0.05, 8, 6), kit.std(0xffe14a, {}, 0), false); core.position.y = 0.02; flower.add(core);
        flower.position.set(0.22, 0.12, 0.08); flower.rotation.set(0.4, 0, -0.5);
        g.add(flower);
      }
      break;
    }
    case 'rock': {
      const rm = kit.std(shade(deep, 0.85), { roughness: 0.9, flatShading: true }, 0.2);
      for (const [x, y, r] of [[-0.18, 0.12, 0.14], [0.18, 0.12, 0.14], [0, 0.22, 0.18]] as const) {
        const rock = mesh(new THREE.DodecahedronGeometry(r, 0), rm);
        rock.position.set(x, y, -0.04); rock.rotation.set(rng(), rng(), rng()); g.add(rock);
      }
      break;
    }
    case 'fluff': {
      const fm = kit.std(mix(hot, 0xffffff, 0.4), { roughness: 0.85 }, 0.4);
      for (const [x, y, r] of [[-0.16, 0.12, 0.15], [0.16, 0.12, 0.15], [0, 0.24, 0.19], [0, 0.08, 0.14]] as const) {
        const puff = mesh(SPH(r, 12, 10), fm); puff.position.set(x, y, -0.04); g.add(puff);
      }
      break;
    }
    default: { // horns
      const hm = kit.std(mix(deep, 0x1a1020, 0.35), { roughness: 0.4 }, 0.35);
      for (const sgn of [-1, 1]) {
        const horn = new THREE.Group();
        const segs = 3;
        let parent: THREE.Object3D = horn;
        for (let i = 0; i < segs; i++) {
          const r0 = 0.09 * (1 - i * 0.28);
          const seg = mesh(CONE(r0, 0.2, 8, ), hm);
          seg.position.y = i === 0 ? 0.08 : 0.17;
          seg.rotation.z = sgn * -0.28;
          parent.add(seg);
          parent = seg;
        }
        horn.position.set(sgn * 0.28, 0.02, -0.02);
        horn.rotation.z = sgn * -0.25;
        g.add(horn);
      }
    }
  }
  return g;
}

function addEars(ctx: Ctx, h: HeadInfo): void {
  const type = ctx.traits.earType;
  if (!type) return;
  const { kit, prof } = ctx;
  const e = h.e;
  const col = ctx.jit(ctx.grad[1]);
  const inner = mix(ctx.grad[0], 0xffb0c0, 0.4);
  const cute = prof.key === 'Baby' ? 1.15 : 1;
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    if (type === 1) { // pointy
      const outer = mesh(CONE(0.14, 0.44, 10), kit.std(col, { roughness: 0.5 }));
      outer.scale.z = 0.5; outer.position.y = 0.2;
      const inn = mesh(CONE(0.08, 0.3, 8), kit.std(inner, { roughness: 0.6 }, 0), false);
      inn.scale.z = 0.4; inn.position.set(0, 0.16, 0.03);
      ear.add(outer, inn);
      ear.position.set(e.c.x + s * e.rx * 0.68, e.c.y + e.ry * 0.68, e.c.z - e.rz * 0.1);
      ear.rotation.z = s * -0.42;
    } else if (type === 2) { // round
      const outer = mesh(SPH(0.17, 14, 10), kit.std(col, { roughness: 0.5 }));
      outer.scale.set(1, 1, 0.42);
      const inn = mesh(SPH(0.11, 10, 8), kit.std(inner, { roughness: 0.6 }, 0), false);
      inn.scale.set(1, 1, 0.3); inn.position.z = 0.05;
      ear.add(outer, inn);
      ear.position.set(e.c.x + s * e.rx * 0.78, e.c.y + e.ry * 0.62, e.c.z - e.rz * 0.05);
    } else { // long / floppy
      const outer = mesh(CAP(0.1, 0.42, 8), kit.std(col, { roughness: 0.5 }));
      outer.scale.z = 0.5; outer.position.y = -0.22;
      ear.add(outer);
      ear.position.set(e.c.x + s * e.rx * 0.9, e.c.y + e.ry * 0.35, e.c.z - e.rz * 0.1);
      ear.rotation.z = s * 0.5;
    }
    ear.scale.multiplyScalar(cute);
    h.parent.add(ear);
  }
}

function addBackRidge(ctx: Ctx, h: HeadInfo): void {
  const type = ctx.traits.ridgeType;
  if (!type) return;
  const { kit, prof } = ctx;
  const col = mix(ctx.grad[2], 0x000000, 0.1);
  const m = kit.std(col, { roughness: 0.5 }, 0.35);
  const n = type === 2 ? 4 : 5;
  const [t0, t1] = h.spine;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const sp = spinePoint(h.torso, THREE.MathUtils.lerp(t0, t1, t));
    const bell = 0.65 + Math.sin(t * Math.PI) * 0.5;
    const sz = 0.17 * bell * (0.7 + prof.feature * 0.12);
    let o: THREE.Mesh;
    if (type === 2) { o = mesh(SPH(sz, 10, 6), m); o.scale.set(0.35, 1.1, 1); }
    else if (type === 3) { o = mesh(CONE(sz * 0.55, sz * 2.6, 6), m); o.scale.z = 0.45; }
    else { o = mesh(CONE(sz * 0.55, sz * 1.7, 8), m); }
    o.position.copy(sp.p).addScaledVector(sp.n, sz * 0.5);
    alignY(o, sp.n);
    h.torsoParent.add(o);
  }
}

function addBelly(ctx: Ctx, h: HeadInfo): void {
  if (!ctx.traits.bellyPatch || ctx.prof.feature < 1 || ctx.art.family === 'spectral') return;
  const t = h.torso;
  const { p, n } = frontPoint(t, 0, -t.ry * 0.12);
  const belly = mesh(SPH(1, 18, 12), ctx.kit.std(ctx.traits.bellyColor, { roughness: 0.6 }, 0.25), false);
  belly.scale.set(t.rx * 0.62, t.ry * 0.62, Math.min(t.rz, t.rx) * 0.22);
  belly.position.copy(p).addScaledVector(n, -Math.min(t.rz, t.rx) * 0.12);
  alignZ(belly, n);
  h.torsoParent.add(belly);
}

function addSpots(ctx: Ctx, h: HeadInfo): void {
  const count = ctx.traits.spots;
  if (!count) return;
  const r = mulberry32(hashStr(ctx.spec.id + '#spots'));
  const m = ctx.kit.std(shade(ctx.grad[2], r() < 0.5 ? 0.75 : 1.3), { roughness: 0.6 }, 0.2);
  const t = h.torso;
  for (let i = 0; i < count; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * t.rx * (0.45 + r() * 0.35);
    const y = (r() - 0.35) * t.ry * 0.9;
    const { p, n } = frontPoint(t, x, y);
    // Mirror half the spots onto the back so they read from any angle.
    if (r() < 0.5) { p.z = t.c.z - (p.z - t.c.z); n.z = -n.z; }
    const sp = mesh(SPH(0.06 + r() * 0.05, 10, 6), m, false);
    sp.scale.set(1, 1, 0.3);
    sp.position.copy(p);
    alignZ(sp, n);
    h.torsoParent.add(sp);
  }
}

function addTail(ctx: Ctx, parent: THREE.Object3D, base: THREE.Vector3, dir: THREE.Vector3, segs: number, r0: number, color: number): void {
  const { kit, rig } = ctx;
  const m = kit.std(color, { roughness: 0.5 });
  let cur: THREE.Object3D = parent;
  const step = dir.clone();
  // Each segment is a joint group with a tapered capsule spanning to the next
  // joint, so the chain bends smoothly when the wag rotates the joints.
  for (let i = 0; i < segs; i++) {
    const g = new THREE.Group();
    g.name = 'tail';
    if (i === 0) g.position.copy(base); else g.position.copy(step);
    if (i > 0) step.y += 0.035;
    const r = r0 * (1 - i * 0.2);
    const len = step.length();
    const s = mesh(CAP(r, len * 0.9, 10), m);
    s.position.copy(step).multiplyScalar(0.5);
    alignY(s, step);
    g.add(s);
    addOutline(s, kit, 0.1);
    cur.add(g);
    setBase(g);
    rig.tail.push(g);
    cur = g;
  }
  // Tail-tip ornament (adults+).
  const tip = ctx.traits.tailTip;
  if (ctx.prof.feature < 2 || !tip) {
    if (ctx.art.crest === 'flame') addTailFlame(ctx, cur, step);
    return;
  }
  const tipPos = step.clone().multiplyScalar(0.8);
  let o: THREE.Object3D;
  if (ctx.art.crest === 'flame') { addTailFlame(ctx, cur, step); return; }
  if (tip === 1) {
    o = mesh(CONE(r0 * 0.7, r0 * 2.2, 8), kit.std(shade(ctx.grad[2], 0.8), { roughness: 0.4 }));
    alignY(o, step.clone().normalize());
  } else if (tip === 2) {
    o = mesh(SPH(r0 * 1.2, 12, 10), kit.std(mix(ctx.grad[0], 0xffffff, 0.3), { roughness: 0.85 }));
  } else {
    const glow = ctx.art.glow ?? ctx.spec.accentColor;
    o = mesh(new THREE.IcosahedronGeometry(r0 * 1.0, 0), kit.std(glow, { emissive: glow, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.2, flatShading: true }, 0.3));
  }
  o.position.copy(tipPos);
  cur.add(o);
}
function addTailFlame(ctx: Ctx, parent: THREE.Object3D, step: THREE.Vector3): void {
  const fl = new THREE.Group();
  fl.position.copy(step).multiplyScalar(0.7);
  const outer = mesh(CONE(0.13, 0.42, 10), ctx.kit.std(0xff7a1a, { emissive: 0xff4a00, emissiveIntensity: 0.9 }, 0.2));
  outer.position.y = 0.16;
  const inner = mesh(CONE(0.07, 0.26, 8), ctx.kit.std(0xffe36a, { emissive: 0xffc000, emissiveIntensity: 1 }, 0), false);
  inner.position.set(0, 0.1, 0.03);
  fl.add(outer, inner);
  parent.add(fl);
  setBase(fl);
  ctx.rig.flames.push(fl);
}

// Feathered / bat / membrane wing built from a 2D shape.
function buildWing(ctx: Ctx, side: number, size: number, style: 'feather' | 'bat' | 'membrane'): THREE.Group {
  const { kit } = ctx;
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  if (style === 'bat') {
    shape.moveTo(0, 0);
    shape.lineTo(0.15, 0.55); shape.lineTo(0.95, 0.85);
    shape.quadraticCurveTo(0.85, 0.55, 1.0, 0.35);
    shape.quadraticCurveTo(0.78, 0.3, 0.8, 0.05);
    shape.quadraticCurveTo(0.55, 0.12, 0.5, -0.12);
    shape.quadraticCurveTo(0.3, 0.0, 0, 0);
  } else {
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.2, 0.7, 0.95, 0.75);
    shape.quadraticCurveTo(0.9, 0.55, 1.02, 0.48);
    shape.quadraticCurveTo(0.85, 0.36, 0.92, 0.22);
    shape.quadraticCurveTo(0.7, 0.12, 0.72, -0.02);
    shape.quadraticCurveTo(0.42, 0.0, 0.38, -0.16);
    shape.quadraticCurveTo(0.15, -0.05, 0, 0);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 8 });
  geo.translate(0, 0, -0.02);
  const color = style === 'feather'
    ? (ctx.spec.faction === 'Good' || ctx.spec.element === 'Angel' || ctx.spec.element === 'Light' ? 0xfffdf4 : mix(ctx.grad[0], 0xffffff, 0.35))
    : style === 'bat' ? shade(ctx.grad[2], 0.7) : mix(ctx.grad[1], 0xffffff, 0.15);
  const m = kit.std(color, { roughness: 0.55, side: THREE.DoubleSide, transparent: style === 'membrane', opacity: style === 'membrane' ? 0.88 : 1 }, 0.45);
  const w = mesh(geo, m);
  w.scale.set(size * side, size, size);
  g.add(w);
  return g;
}

function addWings(ctx: Ctx, parent: THREE.Object3D, x: number, y: number, z: number, size: number): void {
  const style: 'feather' | 'bat' | 'membrane' =
    ctx.spec.faction === 'Evil' || ['Demon', 'Darkness', 'Void'].includes(ctx.spec.element) ? 'bat'
      : ctx.art.family === 'avian' || ctx.spec.faction === 'Good' || ['Angel', 'Light', 'Air'].includes(ctx.spec.element) ? 'feather'
        : 'membrane';
  for (const s of [-1, 1]) {
    const p = pivot('wing', s * x, y, z);
    const w = buildWing(ctx, s, size, style);
    w.rotation.set(0.15, s * 0.35, 0);
    p.add(w);
    p.rotation.y = s * -0.25;
    parent.add(p);
    setBase(p);
    ctx.rig.wings.push(p);
  }
}

function addLimbArm(ctx: Ctx, parent: THREE.Object3D, s: number, x: number, y: number, z: number, r: number, len: number, color: number, splay: number): void {
  const { kit, rig } = ctx;
  const p = pivot('arm', s * x, y, z);
  const arm = mesh(CAP(r, len, 10), kit.std(color, { roughness: 0.5 }));
  arm.position.y = -len / 2 - r * 0.4;
  addOutline(arm, kit, 0.12);
  p.add(arm);
  const hand = mesh(SPH(r * 1.3, 12, 10), kit.std(color, { roughness: 0.5 }));
  hand.position.y = -len - r * 0.9;
  p.add(hand);
  if (ctx.traits.claws && ctx.prof.feature >= 1) {
    const cm = kit.std(0xfffbee, { roughness: 0.3 }, 0.1);
    for (const cx of [-1, 0, 1]) {
      const c = mesh(CONE(r * 0.28, r * 0.9, 6), cm, false);
      c.position.set(cx * r * 0.6, -len - r * 1.9, r * 0.5);
      c.rotation.x = Math.PI * 0.85;
      p.add(c);
    }
  }
  p.rotation.z = s * splay;
  parent.add(p);
  setBase(p);
  rig.arms.push(p);
}

function addLimbLeg(ctx: Ctx, parent: THREE.Object3D, x: number, hipY: number, z: number, r: number, color: number, footColor: number): void {
  const { kit, rig } = ctx;
  const p = pivot('leg', x, hipY, z);
  const len = Math.max(0.04, hipY - 0.16 - r * 0.5);
  const leg = mesh(CAP(r, len, 10), kit.std(color, { roughness: 0.5 }));
  leg.position.y = -len / 2 - r * 0.2;
  addOutline(leg, kit, 0.1);
  p.add(leg);
  const foot = mesh(SPH(r * 1.3, 14, 10), kit.std(footColor, { roughness: 0.55 }));
  foot.scale.set(1, 0.62, 1.35);
  foot.position.set(0, 0.11 - hipY, r * 0.35);
  addOutline(foot, kit, 0.08);
  p.add(foot);
  parent.add(p);
  setBase(p);
  rig.legs.push(p);
}

// ===========================================================================
// ARCHETYPES — each builds the body, records rig pivots and returns HeadInfo.
// ===========================================================================
function buildBiped(ctx: Ctx): HeadInfo {
  const { prof, rng, body, rig, grad, kit, jit } = ctx;
  const legR = 0.15 * prof.limb;
  const hipY = 0.13 + 0.44 * prof.limb;
  const tR = 0.6 * prof.body;
  const th = 1.0 + rng() * 0.22;
  const torso = pivot('torso', 0, hipY - 0.08, 0);
  body.add(torso);
  rig.torso = torso;
  setBase(torso);
  const tMesh = gradMesh(SPH(tR, 26, 20), grad, kit, 0.045);
  const ts = new THREE.Vector3(0.95, th, 0.86);
  tMesh.scale.copy(ts);
  const tcy = tR * th * 0.82;
  tMesh.position.y = tcy;
  torso.add(tMesh);
  const torsoE: Ell = { c: new THREE.Vector3(0, tcy, 0), rx: tR * ts.x, ry: tR * ts.y, rz: tR * ts.z };
  const torsoTopBody = hipY - 0.08 + tcy + torsoE.ry;

  // Head on a neck pivot.
  const R = 0.5 * prof.head;
  const head = pivot('head', 0, torsoTopBody - R * 0.45, 0.05);
  body.add(head);
  rig.head = head;
  setBase(head);
  const hMesh = gradMesh(SPH(R, 26, 20), [grad[0], grad[1], grad[1]], kit, 0.05);
  hMesh.scale.set(1, 0.94, 0.92);
  hMesh.position.y = R * 0.85;
  head.add(hMesh);

  // Arms at the shoulders, legs at the hips.
  const shY = hipY - 0.08 + tcy + torsoE.ry * 0.42;
  for (const s of [-1, 1]) addLimbArm(ctx, body, s, torsoE.rx * 0.9, shY, 0.04, 0.12 * prof.limb, 0.34 * prof.limb, jit(grad[1]), 0.38);
  for (const s of [-1, 1]) addLimbLeg(ctx, body, s * torsoE.rx * 0.48, hipY, 0.02, legR, jit(grad[2]), shade(grad[2], 0.85));

  if (ctx.traits.hasTail) {
    addTail(ctx, body, new THREE.Vector3(0, hipY + 0.05, -torsoE.rz * 0.85), new THREE.Vector3(0, -0.02, -0.2), 4, 0.13 * prof.body, jit(grad[2]));
  }

  return {
    parent: head,
    e: { c: new THREE.Vector3(0, R * 0.85, 0), rx: R, ry: R * 0.94, rz: R * 0.92 },
    faceY: R * 0.08, mouthY: -R * 0.38,
    torsoParent: torso, torso: torsoE, spine: [0.5, 1.9],
    topY: torsoTopBody - R * 0.45 + R * 0.85 + R * 0.94,
  };
}

function buildCritter(ctx: Ctx): HeadInfo {
  const { prof, rng, body, rig, grad, kit, jit } = ctx;
  const w = 0.96 + rng() * 0.16;
  const R = 0.82 * prof.body * (prof.key === 'Baby' ? 1.08 : 1);
  const head = pivot('head', 0, 0.12, 0); // the whole round body tilts like a head
  body.add(head);
  rig.head = head;
  setBase(head);
  const torso = pivot('torso', 0, 0, 0);
  head.add(torso);
  rig.torso = torso;
  setBase(torso);
  const mScale = new THREE.Vector3(1, 1.04 * w, 0.94);
  const bm = gradMesh(SPH(R, 28, 22), grad, kit, 0.04);
  bm.scale.copy(mScale);
  const cy = R * mScale.y;
  bm.position.y = cy;
  torso.add(bm);
  const e: Ell = { c: new THREE.Vector3(0, cy, 0), rx: R * mScale.x, ry: R * mScale.y, rz: R * mScale.z };

  for (const s of [-1, 1]) addLimbArm(ctx, body, s, e.rx * 0.92, 0.12 + cy * 0.95, 0.12, 0.11 * prof.limb, 0.22 * prof.limb, jit(grad[1]), 0.65);
  // Stubby feet.
  for (const s of [-1, 1]) {
    const p = pivot('leg', s * e.rx * 0.45, 0.18, 0.2);
    const foot = mesh(SPH(0.22 * prof.limb, 14, 10), kit.std(shade(grad[2], 0.9), { roughness: 0.55 }));
    foot.scale.set(1, 0.6, 1.3);
    foot.position.set(0, -0.06, 0.06);
    addOutline(foot, kit, 0.08);
    p.add(foot);
    body.add(p);
    setBase(p);
    rig.legs.push(p);
  }
  if (ctx.traits.hasTail && rng() < 0.6) {
    addTail(ctx, body, new THREE.Vector3(0, 0.35, -e.rz * 0.92), new THREE.Vector3(0, 0.04, -0.16), 3, 0.12, jit(grad[2]));
  }
  return {
    parent: torso, e,
    faceY: e.ry * 0.12, mouthY: -e.ry * 0.22,
    torsoParent: torso, torso: e, spine: [0.45, 1.6],
    topY: 0.12 + cy + e.ry,
  };
}

function buildQuadruped(ctx: Ctx): HeadInfo {
  const { prof, rng, body, rig, grad, kit, jit } = ctx;
  const legR = 0.13 * prof.limb;
  const hipY = 0.13 + 0.38 * prof.limb;
  const R = 0.56 * prof.body;
  const lenF = 1.2 + rng() * 0.2;
  const torso = pivot('torso', 0, hipY, -0.05);
  body.add(torso);
  rig.torso = torso;
  setBase(torso);
  const ts = new THREE.Vector3(0.92, 0.8, lenF);
  const tMesh = gradMesh(SPH(R, 26, 20), grad, kit, 0.045);
  tMesh.scale.copy(ts);
  const tcy = R * 0.42;
  tMesh.position.y = tcy;
  torso.add(tMesh);
  const torsoE: Ell = { c: new THREE.Vector3(0, tcy, 0), rx: R * ts.x, ry: R * ts.y, rz: R * ts.z };

  const hr = 0.46 * prof.head;
  const head = pivot('head', 0, hipY + tcy + torsoE.ry * 0.35, -0.05 + torsoE.rz * 0.78);
  body.add(head);
  rig.head = head;
  setBase(head);
  const hMesh = gradMesh(SPH(hr, 24, 18), [grad[0], grad[1], grad[1]], kit, 0.05);
  hMesh.scale.set(1, 0.92, 0.95);
  const hc = new THREE.Vector3(0, hr * 0.55, hr * 0.45);
  hMesh.position.copy(hc);
  head.add(hMesh);
  // Snout with a nose.
  const snout = mesh(SPH(hr * 0.5, 16, 12), kit.std(mix(grad[0], 0xffffff, 0.25), { roughness: 0.55 }));
  snout.scale.set(1.05, 0.72, 0.85);
  snout.position.set(0, hc.y - hr * 0.3, hc.z + hr * 0.72);
  addOutline(snout, kit, 0.06);
  head.add(snout);
  const nose = mesh(SPH(hr * 0.13, 10, 8), kit.std(0x2a1a1a, { roughness: 0.3 }, 0.1));
  nose.scale.set(1.3, 0.8, 0.8);
  nose.position.set(0, hc.y - hr * 0.18, hc.z + hr * 1.12);
  head.add(nose);

  for (const sx of [-1, 1]) for (const sz of [1, -1]) {
    addLimbLeg(ctx, body, sx * torsoE.rx * 0.6, hipY + 0.06, -0.05 + sz * torsoE.rz * 0.55, legR, jit(grad[2]), shade(grad[2], 0.82));
  }
  if (ctx.traits.hasTail) {
    addTail(ctx, body, new THREE.Vector3(0, hipY + tcy + 0.05, -0.05 - torsoE.rz * 0.92), new THREE.Vector3(0, 0.05, -0.18), 4, 0.11 * prof.body, jit(grad[2]));
  }
  return {
    parent: head,
    e: { c: hc, rx: hr, ry: hr * 0.92, rz: hr * 0.95 },
    faceY: hr * 0.26, mouthY: -hr * 0.2,
    mouthE: { c: snout.position.clone(), rx: hr * 0.525, ry: hr * 0.36, rz: hr * 0.425 },
    torsoParent: torso, torso: torsoE, spine: [-0.7, 1.0],
    topY: hipY + tcy + torsoE.ry * 0.35 + hc.y + hr * 0.92,
  };
}

function buildAquatic(ctx: Ctx): HeadInfo {
  const { prof, rng, body, rig, grad, kit, jit } = ctx;
  const R = 0.76 * prof.body;
  const head = pivot('head', 0, 0.08, 0);
  body.add(head);
  rig.head = head;
  setBase(head);
  const torso = pivot('torso', 0, 0, 0);
  head.add(torso);
  rig.torso = torso;
  setBase(torso);
  const ms = new THREE.Vector3(0.95, 1.02, 1.0 + rng() * 0.15);
  const bm = gradMesh(SPH(R, 28, 22), grad, kit, 0.04);
  bm.scale.copy(ms);
  const cy = R * ms.y;
  bm.position.y = cy;
  torso.add(bm);
  const e: Ell = { c: new THREE.Vector3(0, cy, 0), rx: R * ms.x, ry: R * ms.y, rz: R * ms.z };

  // Side fins (rig "arms") — flat paddles that flap.
  const finCol = jit(mix(grad[1], grad[0], 0.3));
  for (const s of [-1, 1]) {
    const p = pivot('arm', s * e.rx * 0.88, 0.08 + cy * 0.75, 0.12);
    const fin = mesh(SPH(0.32 * prof.limb, 14, 10), kit.std(finCol, { roughness: 0.35, metalness: 0.08 }));
    fin.scale.set(0.3, 0.95, 0.6);
    fin.position.set(s * 0.12, -0.22 * prof.limb, 0);
    fin.rotation.z = s * 0.5;
    addOutline(fin, kit, 0.08);
    p.add(fin);
    p.rotation.z = s * 0.35;
    body.add(p);
    setBase(p);
    rig.arms.push(p);
  }
  // Flipper feet.
  for (const s of [-1, 1]) {
    const p = pivot('leg', s * e.rx * 0.42, 0.16, e.rz * 0.4);
    const f = mesh(SPH(0.2, 12, 10), kit.std(shade(grad[2], 0.9), { roughness: 0.5 }));
    f.scale.set(1.05, 0.45, 1.3); f.position.set(0, -0.08, 0.06);
    addOutline(f, kit, 0.08);
    p.add(f);
    body.add(p);
    setBase(p);
    rig.legs.push(p);
  }
  // Tail with a forked fin.
  const tailBase = new THREE.Vector3(0, 0.3, -e.rz * 0.88);
  addTail(ctx, body, tailBase, new THREE.Vector3(0, 0.02, -0.2), 3, 0.15 * prof.body, jit(grad[1]));
  const tip = ctx.rig.tail[ctx.rig.tail.length - 1];
  if (tip) {
    const fm = kit.std(finCol, { roughness: 0.35, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const lobe = mesh(SPH(0.22, 12, 8), fm);
      lobe.scale.set(0.18, 0.5, 1);
      lobe.position.set(0, s * 0.14, -0.22);
      lobe.rotation.x = s * 0.6;
      tip.add(lobe);
    }
  }
  return {
    parent: torso, e,
    faceY: e.ry * 0.18, mouthY: -e.ry * 0.16,
    torsoParent: torso, torso: e, spine: [0.15, 1.3],
    topY: 0.08 + cy + e.ry,
  };
}

function buildAvian(ctx: Ctx): HeadInfo {
  const { prof, body, rig, grad, kit, jit } = ctx;
  const hipY = 0.1 + 0.36 * prof.limb;
  const R = 0.58 * prof.body;
  const torso = pivot('torso', 0, hipY, 0);
  body.add(torso);
  rig.torso = torso;
  setBase(torso);
  const ts = new THREE.Vector3(1, 1.05, 0.95);
  const tMesh = gradMesh(SPH(R, 26, 20), grad, kit, 0.045);
  tMesh.scale.copy(ts);
  const tcy = R * ts.y * 0.85;
  tMesh.position.y = tcy;
  torso.add(tMesh);
  const torsoE: Ell = { c: new THREE.Vector3(0, tcy, 0), rx: R * ts.x, ry: R * ts.y, rz: R * ts.z };

  const hr = 0.44 * prof.head;
  const head = pivot('head', 0, hipY + tcy + torsoE.ry * 0.62, 0.1);
  body.add(head);
  rig.head = head;
  setBase(head);
  const hMesh = gradMesh(SPH(hr, 24, 18), [grad[0], grad[1], grad[1]], kit, 0.05);
  hMesh.position.y = hr * 0.75;
  head.add(hMesh);

  // Thin legs with three toes.
  const legCol = 0xffa62a;
  for (const s of [-1, 1]) {
    const p = pivot('leg', s * 0.2, hipY + 0.05, 0.04);
    const len = hipY - 0.06;
    const leg = mesh(CAP(0.05, len, 6), kit.std(legCol, { roughness: 0.4 }));
    leg.position.y = -len / 2;
    p.add(leg);
    for (const a of [-0.5, 0, 0.5]) {
      const toe = mesh(CAP(0.035, 0.12, 4), kit.std(legCol, { roughness: 0.4 }), false);
      toe.position.set(Math.sin(a) * 0.07, 0.05 - hipY, Math.cos(a) * 0.07);
      toe.rotation.set(Math.PI / 2, a, 0);
      p.add(toe);
    }
    body.add(p);
    setBase(p);
    rig.legs.push(p);
  }
  // Tail feathers.
  const tg = pivot('tail', 0, hipY + tcy * 0.5, -torsoE.rz * 0.85);
  for (const s of [-1, 0, 1]) {
    const f = mesh(SPH(0.12, 10, 8), kit.std(jit(grad[2]), { roughness: 0.5 }));
    f.scale.set(0.55, 0.25, 2.2);
    f.position.set(s * 0.1, 0.02 + (s === 0 ? 0.04 : 0), -0.18);
    f.rotation.y = s * 0.3;
    tg.add(f);
  }
  tg.rotation.x = -0.35;
  body.add(tg);
  setBase(tg);
  rig.tail.push(tg);

  // Big wings are this archetype's arms.
  addWings(ctx, body, torsoE.rx * 0.8, hipY + tcy + 0.08, -0.05, 0.85 * prof.limb);

  return {
    parent: head,
    e: { c: new THREE.Vector3(0, hr * 0.75, 0), rx: hr, ry: hr, rz: hr },
    faceY: hr * 0.18, mouthY: -hr * 0.42,
    beak: true,
    torsoParent: torso, torso: torsoE, spine: [0.4, 1.7],
    topY: hipY + tcy + torsoE.ry * 0.62 + hr * 1.75,
  };
}

function buildSpectral(ctx: Ctx): HeadInfo {
  const { prof, body, rig, grad, kit, jit } = ctx;
  const R = 0.7 * prof.body;
  rig.hover = 0.32;
  const head = pivot('head', 0, 0.18, 0);
  body.add(head);
  rig.head = head;
  setBase(head);
  const torso = pivot('torso', 0, 0, 0);
  head.add(torso);
  rig.torso = torso;
  setBase(torso);
  // Ghostly teardrop silhouette via a lathe.
  const pts = [
    [0.0, -0.95], [0.16, -0.82], [0.3, -0.58], [0.5, -0.25], [0.66, 0.12],
    [0.7, 0.42], [0.6, 0.72], [0.38, 0.92], [0.0, 1.0],
  ].map(([x, y]) => new THREE.Vector2(x * R, y * R));
  const geo = new THREE.LatheGeometry(pts, 28);
  const bm = gradMesh(geo, grad, kit, 0.04);
  const mat = kit.std(0xffffff, { vertexColors: true, roughness: 0.42, emissive: ctx.art.glow ?? grad[2], emissiveIntensity: 0.22, transparent: true, opacity: 0.94 }, 0.85);
  bm.material = mat;
  const cy = R * 0.95;
  bm.position.y = cy;
  torso.add(bm);
  const e: Ell = { c: new THREE.Vector3(0, cy + R * 0.32, 0), rx: R * 0.68, ry: R * 0.62, rz: R * 0.68 };

  // Floating wisp hands.
  for (const s of [-1, 1]) {
    const p = pivot('arm', s * R * 0.95, cy + 0.15, 0.12);
    const hand = mesh(SPH(0.15 * prof.limb, 12, 10), kit.std(jit(grad[1]), { roughness: 0.4, emissive: ctx.art.glow ?? grad[2], emissiveIntensity: 0.3 }));
    hand.position.set(s * 0.12, -0.1, 0);
    addOutline(hand, kit, 0.1);
    p.add(hand);
    body.add(p);
    setBase(p);
    rig.arms.push(p);
  }
  // Trailing wisp tail under the body.
  addTail(ctx, body, new THREE.Vector3(0, 0.18 + cy - R * 0.85, -0.05), new THREE.Vector3(0, -0.12, -0.08), 3, 0.14, jit(grad[2]));
  return {
    parent: torso, e,
    faceY: 0, mouthY: -e.ry * 0.45,
    torsoParent: torso, torso: { c: new THREE.Vector3(0, cy, 0), rx: R * 0.68, ry: R, rz: R * 0.68 }, spine: [0.35, 1.2],
    topY: 0.18 + cy + R,
  };
}

// ===========================================================================
export function buildLowPolyMonster(spec: MonsterVisualSpec): THREE.Group {
  const rng = mulberry32(hashStr(spec.id));
  const art = artFor(spec);
  const prof = STAGE_PROFILES[spec.stage ?? 'Adult'];
  const jit = (hex: number) => shade(hex, (0.92 + rng() * 0.16) * prof.weather);
  const grad: [number, number, number] = [jit(art.grad[0]), jit(art.grad[1]), jit(art.grad[2])];

  const rim = new THREE.Color(mix(grad[0], 0xffffff, 0.55));
  const kit = new MatKit(rim, shade(mix(grad[2], 0x1a0a20, 0.45), 0.55));
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);

  const rig: Rig = {
    body, torso: null, head: null, eyes: [], mouth: null, arms: [], legs: [], wings: [], tail: [], flames: [],
    orbit: null, halo: null, aura: null, hover: 0, family: art.family,
    phase: rng() * Math.PI * 2, blink: { next: 1 + rng() * 3, t: 0 }, mats: kit.lit,
  };
  const fierce = spec.faction === 'Evil' || ['Demon', 'Combat', 'Darkness', 'Void'].includes(spec.element);
  const traits = speciesTraits(spec.id, grad, art.family, spec.faction);
  const ctx: Ctx = { spec, art, prof, rng, jit, grad, kit, rig, traits, body, fierce };

  const h = (art.family === 'biped' ? buildBiped
    : art.family === 'quadruped' ? buildQuadruped
    : art.family === 'aquatic' ? buildAquatic
    : art.family === 'avian' ? buildAvian
    : art.family === 'spectral' ? buildSpectral
    : buildCritter)(ctx);

  // Face.
  const eyeCount = rng() < 0.12 ? (rng() < 0.5 ? 1 : 3) : 2;
  const eyeR = h.e.rx * (0.27 + rng() * 0.05) * prof.eye * (eyeCount === 2 ? 1 : 0.9);
  const cheeksSeed = art.family !== 'spectral' && !fierce ? rng() < 0.75 : rng() < 0.2;
  decorateFace(ctx, h, {
    eyeCount, eyeR: Math.min(eyeR, h.e.rx * 0.36), iris: art.eye,
    cheeks: prof.key === 'Baby' || cheeksSeed,
    brows: traits.brows && prof.feature >= 2,
    fangs: traits.fangs && prof.feature >= 1,
    baby: prof.key === 'Baby',
  });

  // Crest on the crown — grows in with age (babies show only a soft bud).
  const crownY = h.e.c.y + h.e.ry * 0.82;
  if (prof.crest > 0.05) {
    const crest = buildCrest(ctx);
    crest.position.set(h.e.c.x, crownY, h.e.c.z - h.e.rz * 0.08);
    crest.scale.setScalar(h.e.rx * 1.55 * prof.crest);
    h.parent.add(crest);
  } else {
    const bud = mesh(SPH(h.e.rx * 0.2, 12, 10), kit.std(mix(grad[0], 0xffffff, 0.2), { roughness: 0.6 }));
    bud.position.set(h.e.c.x, crownY + h.e.rx * 0.08, h.e.c.z);
    h.parent.add(bud);
  }

  addEars(ctx, h);
  if (prof.feature >= 1) addBackRidge(ctx, h);
  addBelly(ctx, h);
  addSpots(ctx, h);

  // Wings for rare / seeded monsters (avians always have them).
  if (art.family !== 'avian' && prof.wings && (spec.rarityRank >= 4 || rng() < 0.16)) {
    root.updateMatrixWorld(true);
    const t = h.torso;
    const wp = spinePoint(t, 0.7);
    const wpos = wp.p.clone();
    h.torsoParent.localToWorld(wpos);
    body.worldToLocal(wpos);
    addWings(ctx, body, t.rx * 0.35, wpos.y, wpos.z - 0.05, 0.75 * prof.body);
  }

  // Elder-only ornaments.
  if (prof.mane) {
    const mm = kit.std(jit(shade(grad[2], 0.9)), { roughness: 0.9 }, 0.3);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const tuft = mesh(CONE(0.1, 0.36, 6), mm);
      tuft.position.set(h.e.c.x + Math.cos(a) * h.e.rx * 0.95, h.e.c.y - h.e.ry * 0.55, h.e.c.z + Math.sin(a) * h.e.rz * 0.8);
      tuft.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      h.parent.add(tuft);
    }
  }
  if (prof.extraHorns) {
    const hm = kit.std(0xf4ead2, { roughness: 0.4 }, 0.3);
    for (const s of [-1, 1]) {
      const horn = mesh(CONE(0.08, 0.5, 8), hm);
      horn.position.set(h.e.c.x + s * h.e.rx * 0.62, h.e.c.y + h.e.ry * 0.55, h.e.c.z - h.e.rz * 0.25);
      horn.rotation.set(-0.5, 0, s * -0.8);
      h.parent.add(horn);
    }
  }
  if (prof.scars) {
    const sm = kit.std(shade(grad[2], 0.45), { roughness: 0.8 }, 0);
    const r = mulberry32(hashStr(spec.id + '#scars'));
    for (let i = 0; i < 2; i++) {
      const { p, n } = frontPoint(h.torso, (r() - 0.5) * h.torso.rx * 0.9, (r() - 0.2) * h.torso.ry * 0.5);
      const scar = mesh(CAP(0.02, 0.22, 4), sm, false);
      scar.position.copy(p);
      alignZ(scar, n);
      scar.rotateZ((r() - 0.5) * 1.4);
      h.torsoParent.add(scar);
    }
  }

  // Faction design: Good → glowing halo, Evil → glowing demon horns.
  if (spec.faction === 'Good') {
    const halo = mesh(new THREE.TorusGeometry(h.e.rx * 0.72, 0.045, 8, 32), kit.std(0xffe066, { emissive: 0xffd24a, emissiveIntensity: 1.1, metalness: 0.3, roughness: 0.2 }, 0), false);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(h.e.c.x, h.e.c.y + h.e.ry + 0.32 + prof.crest * 0.25, h.e.c.z);
    h.parent.add(halo);
    rig.halo = halo;
    setBase(halo);
  } else if (spec.faction === 'Evil') {
    const glow = kit.std(0xff3b3b, { emissive: 0xc41818, emissiveIntensity: 0.8 + spec.rarityRank * 0.1, roughness: 0.4 }, 0.2);
    for (const s of [-1, 1]) {
      const horn = mesh(CONE(0.09, 0.5 + spec.rarityRank * 0.05, 8), glow);
      horn.position.set(h.e.c.x + s * h.e.rx * 0.58, h.e.c.y + h.e.ry * 0.62, h.e.c.z - 0.04);
      horn.rotation.z = s * -0.5;
      h.parent.add(horn);
    }
  }

  // Rarity: orbiting gems + a glowing ground aura for the top tiers.
  if (spec.rarityRank > 0) {
    const gemMat = kit.std(spec.accentColor, { emissive: spec.accentColor, emissiveIntensity: 0.6 + spec.rarityRank * 0.1, metalness: 0.4, roughness: 0.2, flatShading: true }, 0.4);
    const gemCount = Math.min(spec.rarityRank, 6);
    const orbit = new THREE.Group();
    orbit.name = 'rarityOrbit';
    const oy = h.topY * 0.55;
    for (let i = 0; i < gemCount; i++) {
      const a = (i / gemCount) * Math.PI * 2;
      const gem = mesh(new THREE.OctahedronGeometry(0.09, 0), gemMat, false);
      gem.position.set(Math.cos(a) * 1.05, oy, Math.sin(a) * 1.05);
      orbit.add(gem);
    }
    body.add(orbit);
    rig.orbit = orbit;
  }
  if (spec.rarityRank >= 4) {
    const auraMat = new THREE.MeshBasicMaterial({ color: spec.accentColor, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    const aura = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 40), auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.02;
    root.add(aura);
    rig.aura = aura;
  }

  // Soft contact shadow (stays on the ground when the body hops).
  const shadowColor = spec.faction === 'Good' ? 0x5a4a10 : spec.faction === 'Evil' ? 0x3a0808 : 0x000000;
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 20),
    new THREE.MeshBasicMaterial({ color: shadowColor, transparent: true, opacity: 0.26, depthWrite: false }),
  );
  shadow.name = 'contactShadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);

  setBase(body);
  root.userData.body = body;
  root.userData.rig = rig;
  root.userData.stage = prof.key;
  root.userData.topY = h.topY + (prof.crest > 0.05 ? 0.35 * prof.crest : 0.1);
  return root;
}

// ===========================================================================
// ANIMATION
// ===========================================================================
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
const bell = (k: number) => Math.sin(Math.PI * THREE.MathUtils.clamp(k, 0, 1));

function resetPose(o: THREE.Object3D): void {
  const r = o.userData.baseRot as THREE.Euler | undefined;
  const p = o.userData.basePos as THREE.Vector3 | undefined;
  const s = o.userData.baseScale as THREE.Vector3 | undefined;
  if (r) o.rotation.copy(r);
  if (p) o.position.copy(p);
  if (s) o.scale.copy(s);
}

/**
 * Advance a generated monster's procedural animation. Safe to call on any
 * object (no-op without a rig, e.g. for custom GLB models). `t` is the global
 * time in seconds, `dt` the frame delta.
 */
export function animateMonster(root: THREE.Object3D, t: number, dt: number, st: MonsterAnimState = {}): void {
  const rig = root.userData.rig as Rig | undefined;
  if (!rig) return;
  const ph = rig.phase;
  const walk = THREE.MathUtils.clamp(st.moving ?? 0, 0, 1);
  const energy = THREE.MathUtils.clamp(st.energy ?? 0, 0, 1);
  const action = st.action ?? null;
  const k = THREE.MathUtils.clamp(st.actionT ?? 0, 0, 1);
  const body = rig.body;

  // Reset all animated pivots to their bind pose, then layer motion on top.
  resetPose(body);
  if (rig.torso) resetPose(rig.torso);
  if (rig.head) resetPose(rig.head);
  rig.arms.forEach(resetPose);
  rig.legs.forEach(resetPose);
  rig.wings.forEach(resetPose);
  rig.tail.forEach(resetPose);

  const stepF = 7.5;
  const cyc = t * stepF + ph;
  const idleSpeed = 1 + energy * 0.8;

  // Body bob + hover.
  const hoverBob = rig.hover > 0 ? rig.hover + Math.sin(t * 1.7 + ph) * 0.1 : 0;
  body.position.y += hoverBob + Math.abs(Math.sin(cyc)) * 0.09 * walk + Math.sin(t * 2.2 * idleSpeed + ph) * 0.025 * (1 - walk);
  body.rotation.z += Math.sin(cyc) * 0.05 * walk;
  if (energy > 0) body.rotation.x += 0.06 * energy; // battle stance: lean in

  // Breathing.
  if (rig.torso) {
    const b = Math.sin(t * 2.4 * idleSpeed + ph) * 0.035;
    rig.torso.scale.y *= 1 + b;
    rig.torso.scale.x *= 1 - b * 0.45;
    rig.torso.scale.z *= 1 - b * 0.45;
  }
  // Head: idle look-around + bob with steps.
  if (rig.head) {
    rig.head.rotation.y += Math.sin(t * 0.6 + ph) * 0.22 * (1 - walk * 0.6) * (1 - energy * 0.6);
    rig.head.rotation.z += Math.sin(t * 0.9 + ph * 1.3) * 0.06;
    rig.head.rotation.x += Math.sin(cyc * 2) * 0.04 * walk;
  }
  // Limbs: walk cycle + idle sway.
  rig.legs.forEach((l, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const pair = rig.legs.length > 2 && i >= 2 ? -1 : 1;
    l.rotation.x += Math.sin(cyc) * 0.65 * walk * side * pair;
  });
  rig.arms.forEach((a, i) => {
    const side = i === 0 ? -1 : 1;
    a.rotation.x += -Math.sin(cyc) * 0.55 * walk * side + Math.sin(t * 1.8 * idleSpeed + ph + i) * 0.08;
    a.rotation.z += side * (Math.sin(t * 2 + ph) * 0.05);
    if (rig.family === 'aquatic') a.rotation.z += side * Math.sin(t * 4 + ph) * 0.25;
  });
  rig.wings.forEach((w, i) => {
    const side = i === 0 ? -1 : 1;
    const speed = rig.family === 'avian' ? (walk > 0.1 ? 9 : 3.2) : 2.6;
    const amp = rig.family === 'avian' ? 0.38 + walk * 0.3 : 0.22;
    w.rotation.z += side * Math.sin(t * speed + ph) * amp;
    w.rotation.y += -side * Math.sin(t * speed + ph) * amp * 0.4;
  });
  rig.tail.forEach((s, i) => {
    s.rotation.y += Math.sin(t * (3 + walk * 3) + ph - i * 0.7) * (0.22 + walk * 0.2);
    s.rotation.x += Math.sin(t * 2 + ph - i * 0.5) * 0.06;
  });
  rig.flames.forEach((f, i) => {
    const fl = 1 + Math.sin(t * 13 + i * 1.7) * 0.12 + Math.sin(t * 21 + i) * 0.06;
    const base = f.userData.baseScale as THREE.Vector3;
    f.scale.set(base.x * (1 - (fl - 1) * 0.6), base.y * fl, base.z);
  });
  if (rig.orbit) rig.orbit.rotation.y = t * 1.2;
  if (rig.halo) {
    const bs = rig.halo.userData.baseScale as THREE.Vector3;
    rig.halo.scale.copy(bs).multiplyScalar(1 + Math.sin(t * 2) * 0.06);
    rig.halo.position.y = (rig.halo.userData.basePos as THREE.Vector3).y + Math.sin(t * 1.5) * 0.04;
  }
  if (rig.aura) {
    const m = (rig.aura as THREE.Mesh).material as THREE.MeshBasicMaterial;
    m.opacity = 0.25 + Math.sin(t * 2.4) * 0.12;
    rig.aura.rotation.z = t * 0.5;
  }

  // Blinking.
  let eyeOpen = 1;
  rig.blink.next -= dt;
  if (rig.blink.next <= 0) {
    rig.blink.t += dt;
    if (rig.blink.t > 0.16) { rig.blink.t = 0; rig.blink.next = 1.8 + Math.random() * 3.2; }
    else eyeOpen = 0.08;
  }
  let mouthOpen = 0;

  // One-shot actions.
  if (action === 'attack') {
    // Wind-up (0–0.3) → lunge strike (0.3–0.55) → recover.
    const wind = k < 0.3 ? easeOut(k / 0.3) : Math.max(0, 1 - (k - 0.3) / 0.15);
    const strike = k < 0.3 ? 0 : bell((k - 0.3) / 0.5);
    body.rotation.x += -0.28 * wind + 0.42 * strike;
    body.position.z += -0.15 * wind + 0.55 * strike;
    body.position.y += 0.12 * strike;
    rig.arms.forEach((a) => { a.rotation.x += -0.9 * wind - 1.6 * strike; });
    rig.wings.forEach((w, i) => { w.rotation.z += (i === 0 ? -1 : 1) * 0.6 * strike; });
    if (rig.head) rig.head.rotation.x += 0.25 * strike - 0.15 * wind;
    mouthOpen = Math.max(wind * 0.5, strike);
  } else if (action === 'cast') {
    const up = bell(k);
    body.position.y += 0.25 * up;
    rig.arms.forEach((a, i) => { a.rotation.z += (i === 0 ? -1 : 1) * 1.6 * up; a.rotation.x += -0.4 * up; });
    rig.wings.forEach((w, i) => { w.rotation.z += (i === 0 ? -1 : 1) * 0.5 * up; });
    if (rig.head) rig.head.rotation.x += -0.3 * up;
    mouthOpen = up * 0.6;
  } else if (action === 'hit') {
    const r = bell(Math.min(1, k * 1.4));
    body.rotation.x += -0.45 * r;
    body.position.z += -0.35 * r;
    body.rotation.z += Math.sin(k * 40) * 0.06 * (1 - k);
    body.scale.set(1 + 0.12 * r, 1 - 0.14 * r, 1 + 0.12 * r);
    eyeOpen = Math.min(eyeOpen, 1 - r * 0.85);
    mouthOpen = r * 0.7;
  } else if (action === 'cheer') {
    const hop = Math.abs(Math.sin(k * Math.PI * 2));
    body.position.y += hop * 0.45;
    body.scale.set(1, 1 + hop * 0.06, 1);
    rig.arms.forEach((a, i) => { a.rotation.z += (i === 0 ? -1 : 1) * 2.3; a.rotation.x += Math.sin(k * 20) * 0.2; });
    rig.wings.forEach((w, i) => { w.rotation.z += (i === 0 ? -1 : 1) * Math.sin(t * 12) * 0.6; });
    mouthOpen = 0.8;
  } else if (action === 'faint') {
    const f = easeOut(k);
    body.rotation.z += 1.35 * f;
    body.position.y += -0.25 * f - hoverBob * f;
    body.position.x += 0.35 * f;
    eyeOpen = 1 - f * 0.92;
    rig.arms.forEach((a, i) => { a.rotation.z += (i === 0 ? 1 : -1) * 0.3 * f; });
  }

  rig.eyes.forEach((e) => {
    const bs = e.userData.baseScale as THREE.Vector3;
    e.scale.set(bs.x, bs.y * eyeOpen, bs.z);
  });
  if (rig.mouth) {
    rig.mouth.scale.y = Math.max(0.001, mouthOpen);
    const smile = rig.mouth.parent?.getObjectByName('smile');
    if (smile) smile.visible = mouthOpen < 0.35;
  }
}

/** Flash a monster white (0..1) — used for hit feedback. */
export function setMonsterFlash(root: THREE.Object3D, amount: number): void {
  const rig = root.userData.rig as Rig | undefined;
  if (!rig) return;
  const white = new THREE.Color(0xffffff);
  for (const m of rig.mats) {
    const base = m.userData.baseEmissive as THREE.Color | undefined;
    if (!base) continue;
    if (amount <= 0.001) {
      m.emissive.copy(base);
      m.emissiveIntensity = m.userData.baseEmissiveIntensity ?? 1;
    } else {
      m.emissive.copy(base).lerp(white, amount);
      m.emissiveIntensity = Math.max(m.userData.baseEmissiveIntensity ?? 1, amount * 0.9);
    }
  }
}

/** Approximate top of the monster in its own (unscaled) units. */
export function monsterTopY(root: THREE.Object3D): number {
  return (root.userData.topY as number | undefined) ?? 2.2;
}

export function countTriangles(obj: THREE.Object3D): number {
  let tris = 0;
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      const g = m.geometry as THREE.BufferGeometry;
      if (g.index) tris += g.index.count / 3; else if (g.attributes.position) tris += g.attributes.position.count / 3;
    }
  });
  return Math.round(tris);
}
