import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { INK } from '@/config/theme';
import { css, makeCanvas, rounded } from '@/core/canvasTexture';
import type { GameScene } from '@/scenes/GameScene';

export type Phase = 'A' | 'B';

export const PHASE_COLORS: Record<Phase, number> = { A: 0x3fd0ff, B: 0xff9a3d };

export class PhasePlatform extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number, phase: Phase) {
    super(scene, x, y, scene.level.tileSize * 3, 16);
    scene.add.existing(this);
    // The rectangle is only the collider; the deck art is drawn separately.
    this.setVisible(false);
    scene.level.oneways.add(this);

    // Keep the outline visible while the platform is intangible.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;

    const deck = scene.add.image(x, y, deckTexture(scene, phase, false)).setDepth(DEPTH.platforms);
    const label = scene.add
      .text(x, y, phase, { fontFamily: GAME.FONT, resolution: GAME.TEXT_RESOLUTION, fontSize: '14px', fontStyle: '700' })
      .setOrigin(0.5)
      .setDepth(DEPTH.platforms + 1);

    const updatePhase = (current: Phase) => {
      const solid = current === phase;
      this.body.enable = solid;
      deck.setTexture(deckTexture(scene, phase, solid));
      label.setColor(solid ? '#0b1a26' : '#ffffff');
    };

    updatePhase(scene.phase);
    scene.events.on('phasechanged', updatePhase);
    this.once('destroy', () => {
      scene.events.off('phasechanged', updatePhase);
      label.destroy();
      deck.destroy();
    });
  }
}

/** Solid decks are filled and outlined; inactive ones are only a dashed outline. */
function deckTexture(scene: GameScene, phase: Phase, solid: boolean): string {
  const key = `phase-deck-${phase}-${solid ? 'solid' : 'ghost'}`;
  makeCanvas(scene, key, 96, 16, (ctx) => {
    rounded(ctx, 1.25, 1.25, 93.5, 13.5, 4);
    ctx.lineWidth = 2.5;
    if (solid) {
      ctx.fillStyle = css(PHASE_COLORS[phase]);
      ctx.fill();
    } else {
      ctx.setLineDash([7, 5]);
    }
    ctx.strokeStyle = solid ? css(INK) : '#ffffff';
    ctx.stroke();
  });
  return key;
}
