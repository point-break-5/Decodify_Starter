import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { INK } from '@/config/theme';
import { configureScreenCamera } from '@/core/rendering';
import { Button, bindMenu } from '@/ui/Button';
import { boxTexture, footer, onPress, sign } from '@/ui/kit';
import { input } from '@/systems/InputManager';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    configureScreenCamera(this);
    // The HUD's hint and level card would otherwise cover the menu.
    this.scene.bringToTop();
    this.levelId = data.levelId ?? '1-1';

    const x = GAME.WIDTH / 2;
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, INK, 0.55).setOrigin(0);
    this.add.image(x, 268, boxTexture(this, 350, 290, 'navy', 20));
    sign(this, x, 128, 'PAUSED', 54);

    bindMenu(this, [
      new Button(this, x, 212, 'RESUME', { onClick: () => this.resume() }),
      new Button(this, x, 278, 'RESTART LEVEL', { onClick: () => this.restart() }),
      new Button(this, x, 344, 'QUIT TO LEVELS', { onClick: () => this.quit() }),
    ]);

    footer(this, [
      ['ESC', 'Resume'],
      ['R', 'Restart'],
      ['Q', 'Quit'],
    ]);

    onPress(this, ['ESC', 'P'], () => this.resume());
    onPress(this, ['R'], () => this.restart());
    onPress(this, ['Q'], () => this.quit());
  }

  private resume(): void {
    // A jump key pressed on this menu must not fire when play resumes.
    input.clearTransient();
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    this.leaveGame();
    this.scene.manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    this.leaveGame();
    this.scene.manager.start(SCENES.LEVEL_SELECT);
  }

  private leaveGame(): void {
    for (const key of [SCENES.PAUSE, SCENES.HUD, SCENES.GAME]) this.scene.manager.stop(key);
  }
}
