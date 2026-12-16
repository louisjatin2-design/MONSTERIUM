import Phaser from 'phaser';

// Glossy, tactile "game" button for Phaser scenes — the canvas counterpart of
// the React `.btn` style: rounded body, lighter gloss band, a darker base that
// the face sinks into when pressed, and a light rim. Drawn with one Graphics
// object plus an invisible hit Zone, so it is cheap and easy to restyle.
export interface GameButtonStyle {
  fill: number;          // face colour
  edge?: number;         // rim colour (defaults to a lighter face colour)
  radius?: number;
  disabled?: boolean;
  alpha?: number;
}

const shade = (c: number, amt: number) => {
  const col = Phaser.Display.Color.IntegerToColor(c);
  if (amt < 0) col.darken(Math.round(-amt * 100));
  else col.lighten(Math.round(amt * 100));
  return col.color;
};

export class GameButton {
  readonly g: Phaser.GameObjects.Graphics;
  readonly zone: Phaser.GameObjects.Zone;
  private hover = false;
  private down = false;
  private style: GameButtonStyle;

  constructor(
    scene: Phaser.Scene,
    private x: number,
    private y: number,
    private w: number,
    private h: number,
    style: GameButtonStyle,
  ) {
    this.style = { ...style };
    this.g = scene.add.graphics();
    this.zone = scene.add.zone(x, y, w, h);
    this.zone.on('pointerover', () => { this.hover = true; this.draw(); });
    this.zone.on('pointerout', () => { this.hover = false; this.down = false; this.draw(); });
    this.zone.on('pointerdown', () => { this.down = true; this.draw(); });
    this.zone.on('pointerup', () => { this.down = false; this.draw(); });
    this.applyInteractive();
    this.draw();
  }

  /** Both display objects, e.g. to add them to a container. */
  get objects(): Phaser.GameObjects.GameObject[] { return [this.g, this.zone]; }

  setStyle(partial: Partial<GameButtonStyle>) {
    this.style = { ...this.style, ...partial };
    this.applyInteractive();
    this.draw();
    return this;
  }

  setDepth(d: number) {
    this.g.setDepth(d);
    this.zone.setDepth(d);
    return this;
  }

  on(event: string, fn: () => void) {
    this.zone.on(event, fn);
    return this;
  }

  destroy() {
    this.g.destroy();
    this.zone.destroy();
  }

  private applyInteractive() {
    if (this.style.disabled) this.zone.disableInteractive();
    else this.zone.setInteractive({ useHandCursor: true });
  }

  private draw() {
    const { w, h, x, y } = this;
    const s = this.style;
    const r = Math.min(s.radius ?? 14, h / 2);
    const disabled = !!s.disabled;
    const face = disabled ? 0x3a3950 : (this.hover ? shade(s.fill, 0.1) : s.fill);
    const edge = disabled ? 0x5d5b78 : (s.edge ?? shade(s.fill, 0.35));
    const base = shade(face, -0.45);
    const depth = Math.max(3, Math.round(h * 0.08));
    const press = this.down && !disabled ? depth - 1 : 0;
    const left = x - w / 2;
    const top = y - h / 2 - depth / 2;
    const g = this.g;
    g.clear();
    g.setAlpha(s.alpha ?? 1);
    // soft drop shadow + darker base the face sits on
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(left + 1, top + depth + 4, w, h, r);
    g.fillStyle(base, 1);
    g.fillRoundedRect(left, top + depth, w, h, r);
    // face
    g.fillStyle(face, 1);
    g.fillRoundedRect(left, top + press, w, h, r);
    // gloss band on the upper half
    if (!disabled) {
      g.fillStyle(0xffffff, 0.18);
      const ir = Math.max(2, r - 3);
      g.fillRoundedRect(left + 4, top + press + 3, w - 8, h * 0.44, { tl: ir, tr: ir, bl: 6, br: 6 });
    }
    // rim
    g.lineStyle(2.5, edge, 1);
    g.strokeRoundedRect(left, top + press, w, h, r);
  }
}

// Rounded, glossy card backing with a restylable outline — a drop-in for the
// plain Rectangle the battle cards used (same x/y/width/height and
// setStrokeStyle API), with a Zone for input.
export class CardFrame {
  readonly g: Phaser.GameObjects.Graphics;
  readonly zone: Phaser.GameObjects.Zone;
  private strokeW = 2;
  private strokeC = 0xffffff;

  constructor(
    scene: Phaser.Scene,
    public readonly x: number,
    public readonly y: number,
    public readonly width: number,
    public readonly height: number,
    private fill: number,
    private fillAlpha = 0.92,
    private radius = 12,
    private shadow = true,
  ) {
    this.g = scene.add.graphics();
    this.zone = scene.add.zone(x, y, width, height);
    this.draw();
  }

  get objects(): Phaser.GameObjects.GameObject[] { return [this.g, this.zone]; }

  setStrokeStyle(width: number, color: number) {
    this.strokeW = width;
    this.strokeC = color;
    this.draw();
    return this;
  }

  setInteractive(cfg?: Phaser.Types.Input.InputConfiguration) {
    this.zone.setInteractive(cfg);
    return this;
  }

  setFill(color: number, alpha = this.fillAlpha) {
    this.fill = color;
    this.fillAlpha = alpha;
    this.draw();
    return this;
  }

  setDepth(d: number) {
    this.g.setDepth(d);
    this.zone.setDepth(d);
    return this;
  }

  on(event: string, fn: () => void) {
    this.zone.on(event, fn);
    return this;
  }

  private draw() {
    const { x, y, width: w, height: h, radius: r } = this;
    const left = x - w / 2, top = y - h / 2;
    const g = this.g;
    g.clear();
    if (this.shadow) {
      g.fillStyle(0x000000, 0.28);
      g.fillRoundedRect(left + 2, top + 4, w, h, r);
    }
    g.fillStyle(this.fill, this.fillAlpha);
    g.fillRoundedRect(left, top, w, h, r);
    g.fillStyle(0xffffff, 0.08);
    g.fillRoundedRect(left + 3, top + 3, w - 6, h * 0.42, { tl: r - 2, tr: r - 2, bl: 4, br: 4 });
    g.lineStyle(this.strokeW, this.strokeC, 1);
    g.strokeRoundedRect(left, top, w, h, r);
  }
}
