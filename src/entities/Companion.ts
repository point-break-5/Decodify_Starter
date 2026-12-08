import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { Player } from '@/entities/Player';
import { sticker } from '@/ui/kit';

const TALK_MS = 4200;

/** Bit: a small robot that hovers behind the player's shoulder and talks. */
export class Companion extends Phaser.GameObjects.Image {
  private bubble?: Phaser.GameObjects.Container;
  private hideAt = 0;

  constructor(
    scene: Phaser.Scene,
    private player: Player,
  ) {
    super(scene, player.x - 40, player.y - 50, TEX.bit);
    scene.add.existing(this);
    this.setDepth(DEPTH.effects);
  }

  say(text: string): void {
    this.bubble?.destroy();
    this.bubble = sticker(this.scene, this.x, this.y, text, { size: 14, wrap: 230 });
    this.bubble.setDepth(DEPTH.effects + 1);
    this.hideAt = this.scene.time.now + TALK_MS;
    this.place();
  }

  follow(time: number, delta: number): void {
    const ease = Math.min(1, delta / 160);
    const x = this.player.x - this.player.direction * 36;
    const y = this.player.y - 40 + Math.sin(time / 260) * 4;
    this.setPosition(this.x + (x - this.x) * ease, this.y + (y - this.y) * ease);
    this.setFlipX(this.player.direction < 0);
    if (this.bubble && time > this.hideAt) {
      this.bubble.destroy();
      this.bubble = undefined;
    }
    this.place();
  }

  /** Hold the bubble above Bit, inside the screen and clear of the HUD. */
  private place(): void {
    if (!this.bubble) return;
    const view = this.scene.cameras.main.worldView;
    const half = this.bubble.width / 2 + 10;
    const tall = this.bubble.height / 2;
    this.bubble.setPosition(
      Phaser.Math.Clamp(this.x, view.left + half, Math.max(view.left + half, view.right - half)),
      Math.max(view.top + 110 + tall, this.y - 24 - tall),
    );
  }
}
