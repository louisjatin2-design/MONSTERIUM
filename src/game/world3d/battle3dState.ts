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

/** Screen rectangle (CSS pixels, viewport coordinates) of a unit in the 3D arena. */
export interface Battle3DRect { x: number; y: number; w: number; h: number }

let picker: ((id: string) => Battle3DRect | null) | null = null;

/** Registered by the 3D stage so the Phaser scene can make monsters tappable. */
export function setBattle3DPicker(fn: ((id: string) => Battle3DRect | null) | null): void { picker = fn; }

/** Where a unit currently is on screen, or null when unknown / not shown. */
export function battle3DUnitRect(id: string): Battle3DRect | null { return picker ? picker(id) : null; }
