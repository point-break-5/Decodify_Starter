import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { INK } from '@/config/theme';
import { configureScreenCamera } from '@/core/rendering';
import { Button, bindMenu } from '@/ui/Button';
import { UI, boxTexture, display, footer, onPress } from '@/ui/kit';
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
    this.add.image(x, 258, boxTexture(this, 350, 316, UI.blue, 9));
    display(this, x - 135, 148, 'Paused', 46);

    bindMenu(this, [
      new Button(this, x, 218, 'Resume', { onClick: () => this.resume() }),
      new Button(this, x, 282, 'Restart level', { onClick: () => this.restart() }),
      new Button(this, x, 346, 'Quit to levels', { onClick: () => this.quit() }),
    ]);

    footer(this, [
      ['Esc or P', 'resume'],
      ['R', 'restart'],
      ['Q', 'quit'],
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
