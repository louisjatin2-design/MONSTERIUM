// ---------------------------------------------------------------------------
// Shared 3D environment — sky, sun/moon, lights, ocean, clouds and stars.
//
// Used by both the overworld (World3D) and the battle arena (Battle3DStage)
// so the whole game shares one bright, readable look:
//   • gradient sky dome with a soft sun glow, sun + moon discs
//   • animated ocean (procedural normal map → moving sun glints) over a seabed
//   • puffy low-poly clouds drifting around the scene
//   • a day/night cycle that follows the device clock — or is locked to day /
//     night via the settings menu (see getTimeMode / setTimeMode). Nights are
//     moonlit blue, never pitch black, so the island always stays readable.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

// ── Time-of-day mode (persisted per device, not in the save game) ──────────
export type TimeMode = 'auto' | 'day' | 'night';
const TIME_MODE_KEY = 'monsterium.timeMode';
export const TIME_MODE_EVENT = 'monsterium-time-mode';

export function getTimeMode(): TimeMode {
  try {
    const v = localStorage.getItem(TIME_MODE_KEY);
    if (v === 'auto' || v === 'day' || v === 'night') return v;
  } catch { /* storage blocked → default */ }
  return 'auto';
}
export function setTimeMode(mode: TimeMode): void {
  try { localStorage.setItem(TIME_MODE_KEY, mode); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(TIME_MODE_EVENT, { detail: mode }));
}

// ── Day/night state ─────────────────────────────────────────────────────────
export interface DayNightState {
  sunDir: THREE.Vector3;    // normalised direction toward the sun
  altitude: number;         // -1 (deep night) … +1 (zenith)
  light: number;            // 0 = night, 1 = day (smooth)
  night: number;            // 1 - light
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  twilight: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

const PAL = {
  dayTop: 0x3f9bff, dayHorizon: 0xc8ecff,
  nightTop: 0x13205a, nightHorizon: 0x3a5196,
  sunset: 0xff9a52, sun: 0xfff1d8, moon: 0xc8d6ff,
};

export function getDayNightState(date: Date, mode: TimeMode = getTimeMode()): DayNightState {
  let hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  if (mode === 'day') hours = 11.5;
  else if (mode === 'night') hours = 23.5;
  // 6:00 sunrise · 12:00 zenith · 18:00 sunset · 0:00 deep night.
  const dayT = ((hours - 6) / 24) * Math.PI * 2;
  const altitude = Math.sin(dayT);
  // Sun travels east→west, tilted toward the camera side so shadows fall
  // nicely behind objects instead of straight down.
  const sunDir = new THREE.Vector3(-Math.cos(dayT), Math.max(0.12, Math.abs(altitude)), 0.55).normalize();

  const light = smoothstep(-0.16, 0.24, altitude);
  const night = 1 - light;
  const twilight = THREE.MathUtils.clamp(1 - Math.abs(altitude) / 0.3, 0, 1) * (altitude > -0.3 ? 1 : 0);

  const lerpC = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  const skyTop = lerpC(PAL.nightTop, PAL.dayTop, light);
  const skyHorizon = lerpC(PAL.nightHorizon, PAL.dayHorizon, light).lerp(new THREE.Color(PAL.sunset), twilight * 0.55);
  const keyColor = lerpC(PAL.moon, PAL.sun, light).lerp(new THREE.Color(PAL.sunset), twilight * 0.45);

  return {
    sunDir, altitude, light, night, twilight,
    keyColor,
    keyIntensity: 1.15 + light * 1.45,
    hemiSky: lerpC(0x8197dc, 0xd6ecff, light),
    hemiGround: lerpC(0x3a4670, 0x6f8a4e, light),
    hemiIntensity: 1.35 + light * 0.1,
    skyTop, skyHorizon,
    fog: skyHorizon.clone(),
  };
}

// ── Procedural textures ─────────────────────────────────────────────────────
// Tileable water normal map: a sum of sine waves with integer periods so it
// repeats seamlessly; normals come from finite differences of that height.
function makeWaterNormalMap(size = 256): THREE.DataTexture {
  const h = new Float32Array(size * size);
  const waves = [
    [3, 1, 1.0, 0.3], [1, 4, 0.8, 1.7], [5, -2, 0.5, 2.4], [-2, 7, 0.35, 0.9],
    [8, 3, 0.25, 4.1], [-7, 9, 0.18, 3.3], [11, -5, 0.12, 5.2],
  ];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2;
    let s = 0;
    for (const [kx, ky, a, p] of waves) s += a * Math.sin(kx * u + ky * v + p);
    h[y * size + x] = s;
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 0.9;
    const dy = (at(x, y + 1) - at(x, y - 1)) * 0.9;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize();
    const i = (y * size + x) * 4;
    data[i] = (n.x * 0.5 + 0.5) * 255;
    data[i + 1] = (n.y * 0.5 + 0.5) * 255;
    data[i + 2] = (n.z * 0.5 + 0.5) * 255;
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// ── Environment ─────────────────────────────────────────────────────────────
export interface EnvironmentOptions {
  oceanLevel?: number;       // y of the water surface
  seabedLevel?: number;      // y of the far seabed
  shadowExtent?: number;     // half-size of the sun's shadow frustum
  shadowMapSize?: number;
  cloudCount?: number;
  cloudRadius?: [number, number];
  cloudHeight?: [number, number];
}

export interface Environment {
  key: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ocean: THREE.Mesh;
  state: DayNightState;
  /** Re-evaluate the time of day (cheap; call ~2×/s). */
  applyDayNight(): void;
  /** Per-frame: drift clouds, scroll water, keep the sun's shadow on `focus`. */
  update(t: number, dt: number, focus: THREE.Vector3): void;
  dispose(): void;
}

export function createEnvironment(scene: THREE.Scene, opts: EnvironmentOptions = {}): Environment {
  const oceanLevel = opts.oceanLevel ?? -0.18;
  const seabedLevel = opts.seabedLevel ?? -1.6;
  const disposables: Array<{ dispose(): void }> = [];

  // Lights.
  const hemi = new THREE.HemisphereLight(0xd6ecff, 0x6f8a4e, 1.3);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1d8, 2.4);
  key.castShadow = true;
  const sms = opts.shadowMapSize ?? 2048;
  key.shadow.mapSize.set(sms, sms);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const ext = opts.shadowExtent ?? 26;
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.near = 1; sc.far = 160; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
  scene.add(key);
  scene.add(key.target);

  // Sky dome with a gradient + sun glow.
  const skyU = {
    topColor: { value: new THREE.Color(PAL.dayTop) },
    bottomColor: { value: new THREE.Color(PAL.dayHorizon) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(PAL.sun) },
    sunStrength: { value: 1 },
  };
  const skyGeo = new THREE.SphereGeometry(260, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyU,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunStrength;
      varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        float t = pow(clamp(h + 0.08, 0.0, 1.0), 0.55);
        vec3 col = mix(bottomColor, topColor, t);
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunColor * (pow(s, 64.0) * 0.9 + pow(s, 6.0) * 0.18) * sunStrength;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  disposables.push(skyGeo, skyMat);

  // Sun + moon discs.
  const orbGeo = new THREE.SphereGeometry(1, 20, 14);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false });
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xeaf0ff, fog: false });
  const sunOrb = new THREE.Mesh(orbGeo, sunMat); sunOrb.scale.setScalar(7);
  const moonOrb = new THREE.Mesh(orbGeo, moonMat); moonOrb.scale.setScalar(5);
  scene.add(sunOrb, moonOrb);
  disposables.push(orbGeo, sunMat, moonMat);

  // Stars (fade in at night).
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 700; i++) {
    const th = Math.random() * Math.PI * 2;
    const y = 0.08 + Math.random() * 0.92;
    const r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(th) * r * 230, y * 230, Math.sin(th) * r * 230);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);
  disposables.push(starGeo, starMat);

  // Ocean + seabed.
  const normalMap = makeWaterNormalMap();
  normalMap.repeat.set(64, 64);
  const oceanGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x1ea8d8, roughness: 0.14, metalness: 0.05,
    transparent: true, opacity: 0.74,
    normalMap, normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = oceanLevel;
  ocean.receiveShadow = true;
  ocean.renderOrder = 1;
  scene.add(ocean);
  const seabedGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
  const seabedMat = new THREE.MeshStandardMaterial({ color: 0x14627e, roughness: 1 });
  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = seabedLevel;
  scene.add(seabed);
  disposables.push(normalMap, oceanGeo, oceanMat, seabedGeo, seabedMat);

  // Puffy clouds — one instanced sphere mesh for every puff of every cloud.
  const cloudCount = opts.cloudCount ?? 12;
  const [rMin, rMax] = opts.cloudRadius ?? [38, 95];
  const [hMin, hMax] = opts.cloudHeight ?? [12, 30];
  const puffsPer = 6;
  const cloudGeo = new THREE.SphereGeometry(1, 14, 10);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x9fb4cc, emissiveIntensity: 0.35, flatShading: false });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount * puffsPer);
  clouds.frustumCulled = false;
  scene.add(clouds);
  disposables.push(cloudGeo, cloudMat);
  type Cloud = { x: number; y: number; z: number; speed: number; puffs: Array<[number, number, number, number]> };
  const cloudData: Cloud[] = [];
  for (let i = 0; i < cloudCount; i++) {
    const a = (i / cloudCount) * Math.PI * 2 + Math.random() * 0.4;
    const r = rMin + Math.random() * (rMax - rMin);
    const s = 2.4 + Math.random() * 2.6;
    const puffs: Array<[number, number, number, number]> = [];
    for (let p = 0; p < puffsPer; p++) {
      const t = p / (puffsPer - 1) - 0.5;
      puffs.push([t * s * 2.6, (1 - Math.abs(t) * 1.6) * s * 0.45 + Math.random() * 0.4, (Math.random() - 0.5) * s * 0.9, s * (0.75 + (1 - Math.abs(t) * 1.4) * 0.5)]);
    }
    cloudData.push({ x: Math.cos(a) * r, y: hMin + Math.random() * (hMax - hMin), z: Math.sin(a) * r, speed: 0.6 + Math.random() * 0.8, puffs });
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const writeClouds = () => {
    let k = 0;
    for (const c of cloudData) for (const [px, py, pz, ps] of c.puffs) {
      pv.set(c.x + px, c.y + py, c.z + pz);
      sv.set(ps, ps * 0.72, ps);
      m4.compose(pv, q, sv);
      clouds.setMatrixAt(k++, m4);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };
  writeClouds();

  const env: Environment = {
    key, hemi, ocean,
    state: getDayNightState(new Date()),
    applyDayNight() {
      const st = getDayNightState(new Date());
      env.state = st;
      key.color.copy(st.keyColor);
      key.intensity = st.keyIntensity;
      hemi.color.copy(st.hemiSky);
      hemi.groundColor.copy(st.hemiGround);
      hemi.intensity = st.hemiIntensity;
      skyU.topColor.value.copy(st.skyTop);
      skyU.bottomColor.value.copy(st.skyHorizon);
      skyU.sunDir.value.copy(st.light > 0.05 ? st.sunDir : st.sunDir.clone().setX(-st.sunDir.x));
      skyU.sunColor.value.copy(st.light > 0.05 ? new THREE.Color(PAL.sun).lerp(new THREE.Color(PAL.sunset), st.twilight) : new THREE.Color(PAL.moon));
      skyU.sunStrength.value = st.light > 0.05 ? 0.4 + st.light * 0.6 : 0.35;
      scene.background = st.skyHorizon.clone();
      if (scene.fog) (scene.fog as THREE.Fog).color.copy(st.fog);
      starMat.opacity = smoothstep(0.35, 0.95, st.night) * 0.95;
      sunOrb.visible = st.light > 0.05;
      moonOrb.visible = st.night > 0.5;
      cloudMat.color.setHex(0xffffff).lerp(new THREE.Color(0x7d8cc0), st.night * 0.7);
      cloudMat.emissive.setHex(0x9fb4cc).lerp(new THREE.Color(0x26305a), st.night);
      oceanMat.color.setHex(0x1ea8d8).lerp(new THREE.Color(0x1a3a78), st.night * 0.75);
      seabedMat.color.setHex(0x14627e).lerp(new THREE.Color(0x0a1a3a), st.night * 0.7);
    },
    update(t, dt, focus) {
      // Clouds drift and wrap around the scene.
      for (const c of cloudData) {
        c.x += c.speed * dt;
        if (c.x > rMax) c.x = -rMax;
      }
      writeClouds();
      // Water ripples.
      normalMap.offset.set(t * 0.006, t * 0.0045);
      // Keep the shadow frustum (and sun/moon discs) centred on the focus.
      const st = env.state;
      const lightDir = st.light > 0.05 ? st.sunDir : st.sunDir.clone().setX(-st.sunDir.x);
      key.position.copy(focus).addScaledVector(lightDir, 70);
      key.target.position.copy(focus);
      sunOrb.position.copy(focus).addScaledVector(st.sunDir, 190);
      moonOrb.position.copy(focus).addScaledVector(st.sunDir.clone().setX(-st.sunDir.x), 190);
      sky.position.set(focus.x, 0, focus.z);
      stars.position.set(focus.x, 0, focus.z);
    },
    dispose() {
      scene.remove(hemi, key, key.target, sky, sunOrb, moonOrb, stars, ocean, seabed, clouds);
      disposables.forEach((d) => d.dispose());
      clouds.dispose();
    },
  };
  env.applyDayNight();
  return env;
}
