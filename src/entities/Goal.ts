import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit. Its origin is at the bottom so it always stands on the floor of
 * the tile it was placed in.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private lockLabel?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.once('destroy', () => this.lockLabel?.destroy());

    scene.tweens.add({
      targets: this,
      scaleX: 1.04,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  setLocked(remaining: number): void {
    if (remaining === 0) {
      this.clearTint();
      this.lockLabel?.setText('Exit open').setColor('#8affd8');
      return;
    }

    this.setTint(0xff9e86);
    this.lockLabel ??= this.scene.add
      .text(this.x, this.y - 90, '', {
        fontFamily: GAME.FONT,
        resolution: GAME.TEXT_RESOLUTION,
        fontSize: '14px',
        color: '#ffffff',
        backgroundColor: '#182536',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);
    this.lockLabel.setText(`${remaining} ${remaining === 1 ? 'core' : 'cores'} needed`);
  }
}
