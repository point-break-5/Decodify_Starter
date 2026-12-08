import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

export type Phase = 'A' | 'B';

export const PHASE_COLORS: Record<Phase, number> = { A: 0x63ebff, B: 0xffbd5c };

export class PhasePlatform extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number, phase: Phase) {
    const color = PHASE_COLORS[phase];
    super(scene, x, y, scene.level.tileSize * 3, 16, color);
    scene.add.existing(this);
    this.setDepth(DEPTH.platforms);
    scene.level.oneways.add(this);

    // Keep the outline visible while the platform is intangible.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;

    const label = scene.add
      .text(x, y, phase, { fontFamily: GAME.FONT, resolution: GAME.TEXT_RESOLUTION, fontSize: '12px', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(DEPTH.platforms + 1);

    const updatePhase = (current: Phase) => {
      const solid = current === phase;
      this.body.enable = solid;
      this.setFillStyle(0x142c3b, solid ? 1 : 0.2);
      this.setStrokeStyle(2, color, solid ? 1 : 0.38);
      label.setAlpha(solid ? 1 : 0.5);
    };

    updatePhase(scene.phase);
    scene.events.on('phasechanged', updatePhase);
    this.once('destroy', () => {
      scene.events.off('phasechanged', updatePhase);
      label.destroy();
    });
  }
}
