import Phaser from 'phaser';
import { EventBus, GameEvents } from '@game/EventBus';
import { setupFixedViewport, DESIGN_W, DESIGN_H } from '@game/scenes/viewport';
import { addDim, addMinigameHeader, addReadyPrompt, addResultBanner } from '@game/scenes/minigames/minigameUi';
import type { MoveDef } from '@gtypes/game';

interface SwipeData {
  moveDef: MoveDef;
  rarityRank: number;
}

// Drag the pointer through a sequence of nodes in order before time runs out.
// Score = nodes hit / total. Rarer moves add more nodes and shrink the window.
export class SwipePathScene extends Phaser.Scene {
  private moveDef!: MoveDef;
  private rarityRank = 0;
  private nodes: { x: number; y: number; hit: boolean; gfx: Phaser.GameObjects.Arc }[] = [];
  private nodeCount = 4;
  private nextIndex = 0;
  private completed = false;
  private armed = false;
  private timeLimitMs = 4000;
  private endTime = 0;
  private trail!: Phaser.GameObjects.Graphics;

  constructor() { super('SwipePathScene'); }

  init(data: SwipeData) {
    this.moveDef = data.moveDef;
    this.rarityRank = data.rarityRank ?? 0;
    this.nodes = [];
    this.nextIndex = 0;
    this.completed = false;
    this.armed = false;
  }

  create() {
    const width = DESIGN_W, height = DESIGN_H;
    this.nodeCount = 4 + this.rarityRank;
    this.timeLimitMs = Math.max(2500, 5000 - this.rarityRank * 250);

    // Fit to the live viewport (re-fits on orientation flip). Oversized overlay
    // so the dim covers any letterbox margin around the design space.
    setupFixedViewport(this);
    addDim(this);

    addMinigameHeader(this, this.moveDef.name, 'Ziehe der Reihe nach durch alle Knoten!');

    this.trail = this.add.graphics();

    // Lay out nodes along a gentle wave, using the full landscape width and a
    // taller amplitude so the path is open and easy to trace with a finger.
    const marginX = 150;
    const usableW = width - marginX * 2;
    for (let i = 0; i < this.nodeCount; i++) {
      const t = this.nodeCount === 1 ? 0.5 : i / (this.nodeCount - 1);
      const x = marginX + usableW * t;
      const y = height / 2 + 20 + Math.sin(t * Math.PI * 2) * 130;
      const gfx = this.add.circle(x, y, 42, i === 0 ? 0x44cc44 : 0x445588)
        .setStrokeStyle(5, 0xffffff);
      this.add.text(x, y, String(i + 1), {
        fontSize: '34px', color: '#fff', fontStyle: 'bold',
        stroke: '#000000', strokeThickness: 4,
      }).setOrigin(0.5);
      this.nodes.push({ x, y, hit: false, gfx });
    }

    // The camera is zoomed/letterboxed to fit, so convert the screen-space
    // pointer into design-space world coordinates before hit-testing nodes.
    const checkAt = (p: Phaser.Input.Pointer) => {
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      this.checkNode(wp.x, wp.y);
    };
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.armed || this.completed || !p.isDown) return;
      checkAt(p);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.armed || this.completed) return;
      checkAt(p);
    });

    const ready = addReadyPrompt(this, width / 2, height - 70, 'Bereit…');
    this.time.delayedCall(400, () => {
      this.armed = true;
      this.endTime = this.time.now + this.timeLimitMs;
      ready.destroy();
    });
  }

  private checkNode(px: number, py: number) {
    const node = this.nodes[this.nextIndex];
    if (!node) return;
    // Generous hit radius (bigger than the node) so a finger swipe reliably
    // catches each node in order.
    if (Phaser.Math.Distance.Between(px, py, node.x, node.y) <= 52) {
      node.hit = true;
      node.gfx.setFillStyle(0x44ff44);
      this.nextIndex++;
      this.redrawTrail();
      if (this.nextIndex < this.nodes.length) {
        this.nodes[this.nextIndex].gfx.setFillStyle(0x66aa66);
      } else {
        this.finish();
      }
    }
  }

  private redrawTrail() {
    this.trail.clear();
    this.trail.lineStyle(8, 0x66ddff, 0.85);
    for (let i = 1; i < this.nextIndex; i++) {
      this.trail.lineBetween(this.nodes[i - 1].x, this.nodes[i - 1].y, this.nodes[i].x, this.nodes[i].y);
    }
  }

  update() {
    if (!this.armed || this.completed) return;
    if (this.time.now >= this.endTime) this.finish();
  }

  private finish() {
    if (this.completed) return;
    this.completed = true;
    const hits = this.nodes.filter(n => n.hit).length;
    const score = Math.floor((hits / this.nodes.length) * 100);
    const width = DESIGN_W, height = DESIGN_H;
    const label = score >= 100 ? 'PERFEKT!' : score >= 60 ? 'SUPER!' : score >= 30 ? 'OK' : 'DANEBEN!';
    const color = score >= 80 ? '#5dff5d' : score >= 40 ? '#ffc23d' : '#ff5a5a';
    addResultBanner(this, width / 2, height - 64, `${label} (${score}%)`, color);
    this.time.delayedCall(700, () => {
      EventBus.emit(GameEvents.MINIGAME_COMPLETE, { score });
      this.scene.stop();
    });
  }
}
