// Shared flag between the React 3D battle stage and the Phaser battle scene.
//
// The 3D arena is the default battle presentation. It renders BEHIND the
// (transparent) Phaser canvas; the Phaser scene keeps all the fight logic and
// the 2D controls on top. If WebGL for the stage cannot be created — or the
// player opts out with ?battle3d=0 — the Phaser scene falls back to its own
// painted 2D arena.
let ready = false;

export function battle3dRequested(): boolean {
  if (typeof location === 'undefined') return false;
  return new URLSearchParams(location.search).get('battle3d') !== '0';
}

export function setBattle3DReady(v: boolean): void { ready = v; }

/** True when the 3D stage is mounted and able to render the next battle. */
export function isBattle3DActive(): boolean { return ready && battle3dRequested(); }
