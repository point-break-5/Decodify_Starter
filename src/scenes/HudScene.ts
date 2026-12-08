import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { configureScreenCamera } from '@/core/rendering';
import { TEX } from '@/core/textures';
import { coinTotal } from '@/data/legend';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import { UI, boxTexture, hoverZoom, poster, sticker } from '@/ui/kit';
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

    const chip = (x: number, width: number) =>
      this.add.image(x + width / 2, BAR_Y, boxTexture(this, width, 40, 'navy', 11));
    chip(14, 112);
    chip(134, 112);
    const coin = this.add.image(40, BAR_Y, TEX.coin).setScale(HUD_ICON);
    this.coinsText = poster(this, 60, BAR_Y - 1, '', 22).setOrigin(0, 0.5);
    this.scoreText = poster(this, 190, BAR_Y - 1, '', 20, UI.yellow);

    chip(GAME.WIDTH - 178, 110);
    this.livesText = poster(this, GAME.WIDTH - 123, BAR_Y - 1, '', 26, UI.red);

    const pause = this.add.image(0, 0, boxTexture(this, 44, 40, 'navy', 11));
    const pauseButton = this.add.container(GAME.WIDTH - 40, BAR_Y, [
      pause,
      this.add.rectangle(-5, -1, 5, 15, 0xfff3d6),
      this.add.rectangle(5, -1, 5, 15, 0xfff3d6),
    ]);
    pause
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.scene.get(SCENES.GAME) as GameScene).pauseGame());
    hoverZoom(pause, pauseButton, 1.12);

    if (level) this.showTitleCard(`${level.id}  ${level.name}`);
    const numCores = level?.objects?.filter((spec) => spec.type === 'relay.core').length ?? 0;
    if (numCores > 0) {
      chip(GAME.WIDTH / 2 - 65, 130);
      const cores = poster(this, GAME.WIDTH / 2, BAR_Y - 1, `Cores 0/${numCores}`, 20, '#8affd8');
      this.unsubscribers.push(
        bus.on('cores:changed', ({ collected, total }) =>
          cores.setText(`Cores ${collected}/${total}`),
        ),
      );
    }

    this.refreshStats();

    let mission: Phaser.GameObjects.Container | undefined;
    this.unsubscribers.push(
      bus.on('mission:changed', ({ text, done }) => {
        mission?.destroy();
        mission = sticker(this, 0, 76, text, { size: 14, style: done ? 'stone' : 'navy' });
        mission.setX(14 + mission.width / 2);
      }),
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

    // Hints would show through behind the pause menu's key bar.
    const game = this.scene.get(SCENES.GAME).events;
    const hideToast = () => this.toast?.setVisible(false);
    const showToast = () => this.toast?.setVisible(true);
    game.on('pause', hideToast).on('resume', showToast);

    this.events.once('shutdown', () => {
      game.off('pause', hideToast).off('resume', showToast);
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
      style: 'wood',
      font: GAME.DISPLAY_FONT,
    });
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
