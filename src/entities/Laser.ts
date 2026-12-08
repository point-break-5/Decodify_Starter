import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { laserState } from '@/systems/laserCycle';
import type { GameScene } from '@/scenes/GameScene';

export class Laser extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private elapsed = 0;
  private guide: Phaser.GameObjects.Graphics;
  private vertical: boolean;
  private length: number;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    length: number,
    vertical: boolean,
    private offset: number,
    readonly bank: string,
  ) {
    super(scene, x, y, vertical ? 10 : length, vertical ? length : 10, 0xff4563);
    this.vertical = vertical;
    this.length = length;
    scene.add.existing(this);
    scene.groups.hazards.add(this);
    this.setDepth(DEPTH.hazards);
    this.guide = scene.add.graphics({ x, y }).setDepth(DEPTH.hazards + 1);

    this.tick(0, 0);
    scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.tick);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.tick);
      this.guide.destroy();
    });
  }

  private tick = (_time: number, delta: number): void => {
    this.elapsed += delta;
    const state = laserState(this.elapsed, this.offset);
    const active = state === 'active';
    this.body.enable = active;
    this.setVisible(active);

    this.guide.clear();
    const length = this.length / 2;
    const flashing = state === 'warning' && Math.floor(this.elapsed / 80) % 2 === 0;
    if (active) {
      this.guide.fillStyle(0xffd7dc);
      if (this.vertical) this.guide.fillRect(-1, -length, 2, this.length);
      else this.guide.fillRect(-length, -1, this.length, 2);
    } else {
      this.guide.fillStyle(0xffab83, flashing ? 0.9 : 0.42);
      for (let point = -length + 10; point < length - 4; point += 12) {
        this.guide.fillCircle(this.vertical ? 0 : point, this.vertical ? point : 0, 2);
      }
    }

    for (const end of [-length, length]) {
      const x = this.vertical ? 0 : end;
      const y = this.vertical ? end : 0;
      this.guide.fillStyle(0x182536);
      this.guide.fillRoundedRect(x - 8, y - 8, 16, 16, 3);
      this.guide.fillStyle(active ? 0xff4563 : flashing ? 0xfff1a1 : 0xffab83);
      this.guide.fillCircle(x, y, 4);
    }
  };
}
