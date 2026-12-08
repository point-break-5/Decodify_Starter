import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

export const CORE_COLOR = 0x8affd8;

export class RelayCore extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 23, 23, CORE_COLOR);
    scene.add.existing(this);
    scene.groups.cores.add(this);
    this.setDepth(DEPTH.items);

    const gem = scene.add
      .rectangle(x, y, 16, 16, CORE_COLOR)
      .setAngle(45)
      .setStrokeStyle(2, 0xe7fff7)
      .setDepth(DEPTH.items);
    this.setVisible(false);
    scene.tweens.add({ targets: gem, scale: 1.23, yoyo: true, repeat: -1, duration: 450 });
    this.once('destroy', () => {
      scene.tweens.killTweensOf(gem);
      gem.destroy();
    });
  }
}
