import Phaser from 'phaser';
import { GameConfig } from './GameConfig';

/** Default font for every Phaser text that doesn't name its own. */
export const GAME_FONT = '"Nunito", "Segoe UI", "Helvetica Neue", sans-serif';
export const TITLE_FONT = '"Lilita One", "Nunito", "Segoe UI", sans-serif';

let patched = false;
function patchTextFactory() {
  if (patched) return;
  patched = true;
  // Phaser falls back to "Courier" — inject the game font instead so every
  // scene (battle, minigames, 2D island) shares the same rounded look.
  const proto = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
    text: (x: number, y: number, text: string | string[], style?: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  };
  const orig = proto.text;
  proto.text = function (this: unknown, x, y, text, style) {
    return orig.call(this, x, y, text, { fontFamily: GAME_FONT, ...(style ?? {}) });
  };
}

/** Wait (briefly) for the bundled fonts so Phaser's canvas text uses them. */
export async function fontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const loads = Promise.all([
    document.fonts.load('700 20px "Nunito"'),
    document.fonts.load('800 20px "Nunito"'),
    document.fonts.load('400 20px "Lilita One"'),
  ]).then(() => undefined).catch(() => undefined);
  await Promise.race([loads, new Promise<void>((r) => setTimeout(r, 1500))]);
}

export function startPhaser(parentId: string): Phaser.Game {
  patchTextFactory();
  return new Phaser.Game({ ...GameConfig, parent: parentId });
}
