import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { INK } from '@/config/theme';
import { bus } from '@/core/EventBus';
import { configureScreenCamera } from '@/core/rendering';
import { TEX } from '@/core/textures';
import { coinTotal } from '@/data/legend';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import { UI, boxTexture, label, poster, sticker } from '@/ui/kit';
import type { GameScene } from '@/scenes/GameScene';

const MAX_LIVES = 3;
const HUD_ICON = 1.3;
const BAR_Y = 34;

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus for game state. That keeps the HUD replaceable:
 * delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast?: Phaser.GameObjects.Container;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private totalCoins = 0;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    configureScreenCamera(this);
    const level = getLevel(data.levelId ?? gameState.currentLevelId);
    this.totalCoins = level ? coinTotal(level) : 0;

    const coin = this.add.image(36, BAR_Y, TEX.coin).setScale(HUD_ICON);
    this.coinsText = poster(this, 58, BAR_Y, '', 26);
    this.scoreText = poster(this, 154, BAR_Y, '', 26, UI.yellow);

    this.livesText = poster(this, GAME.WIDTH - 76, BAR_Y, '', 32, UI.red).setOrigin(1, 0.5);

    const pause = this.add.image(GAME.WIDTH - 40, BAR_Y, boxTexture(this, 40, 40, UI.paper, 3));
    this.add.rectangle(pause.x - 5, BAR_Y, 5, 16, INK);
    this.add.rectangle(pause.x + 5, BAR_Y, 5, 16, INK);
    pause
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.scene.get(SCENES.GAME) as GameScene).pauseGame());

    if (level) this.showTitleCard(`${level.id}  ${level.name}`);
    const numCores = level?.objects?.filter((spec) => spec.type === 'relay.core').length ?? 0;
    if (numCores > 0) {
      const cores = poster(this, GAME.WIDTH / 2 - 62, BAR_Y, `Cores 0/${numCores}`, 26, '#8affd8');
      this.unsubscribers.push(
        bus.on('cores:changed', ({ collected, total }) =>
          cores.setText(`Cores ${collected}/${total}`),
        ),
      );
    }

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => {
        this.refreshStats();
        this.pop(coin, HUD_ICON);
      }),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => {
        this.refreshStats();
        this.pop(this.livesText, 1);
      }),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.toastTimer = undefined;
      this.toast = undefined;
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.levelCoins}/${this.totalCoins}`);
    this.scoreText.setText(`${gameState.score} pts`);
    const { lives } = gameState;
    this.livesText.setText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, MAX_LIVES - lives)));
  }

  private pop(target: Phaser.GameObjects.Image | Phaser.GameObjects.Text, size: number): void {
    this.tweens.killTweensOf(target);
    target.setScale(size * 1.3);
    this.tweens.add({ targets: target, scale: size, duration: 220, ease: 'Back.easeOut' });
  }

  /** The level name drops in at the start, then leaves the view clear. */
  private showTitleCard(text: string): void {
    const card = sticker(this, GAME.WIDTH / 2, 120, text, {
      size: 30,
      fill: UI.yellow,
      font: GAME.DISPLAY_FONT,
    }).setAngle(-2);
    this.tweens.add({
      targets: card,
      y: { from: 90, to: 120 },
      duration: 260,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: card,
      y: -60,
      delay: 1700,
      duration: 260,
      ease: 'Back.easeIn',
      onComplete: () => card.destroy(),
    });
  }

  private showToast(text: string): void {
    // Cancel the previous hide timer, or it would cut this message short.
    this.toastTimer?.remove();
    this.toast?.destroy();
    const toast = sticker(this, GAME.WIDTH / 2, GAME.HEIGHT - 32, text, { size: 17 });
    this.toast = toast.setDepth(DEPTH.hud);
    this.tweens.add({ targets: toast, y: { from: GAME.HEIGHT + 30, to: toast.y }, duration: 180 });
    this.toastTimer = this.time.delayedCall(4400, () => {
      toast.destroy();
      this.toast = undefined;
    });
  }
}
