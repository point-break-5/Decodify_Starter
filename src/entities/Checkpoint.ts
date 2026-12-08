import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

export class Checkpoint extends Phaser.GameObjects.Rectangle {
  private sign: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 24, 30, 0x223854);
    scene.add.existing(this);
    scene.groups.checkpoints.add(this);
    this.setDepth(DEPTH.items).setStrokeStyle(2, 0x8ed8ff);
    this.sign = scene.add
      .text(x, y - 25, 'CHECKPOINT', {
        fontFamily: GAME.FONT,
        resolution: GAME.TEXT_RESOLUTION,
        fontStyle: '700',
        fontSize: '12px',
        backgroundColor: '#142335',
        color: '#d8f7ff',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);
    this.once('destroy', () => this.sign.destroy());
  }

  activate(): void {
    this.setFillStyle(0x1a685b).setStrokeStyle(2, 0x8affd8);
    this.sign.setText('CHECKPOINT ACTIVE').setColor('#8affd8');
  }
}
