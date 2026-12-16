// Time-of-day preference for the 3D scenes (persisted per device, not in the
// save game): follow the device clock, or lock the world to day or night.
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
