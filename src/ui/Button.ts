import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { UI, boxTexture, label, onPress } from '@/ui/kit';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  onClick: () => void;
}

/**
 * A chunky outlined button. The selected one turns yellow, lifts off its
 * shadow and gets a coin beside it, so selection never relies on colour alone.
 */
export class Button extends Phaser.GameObjects.Container {
  private face: Phaser.GameObjects.Container;
  private box: Phaser.GameObjects.Image;
  private marker: Phaser.GameObjects.Image;
  private textures: { idle: string; selected: string };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    private options: ButtonOptions,
  ) {
    super(scene, x, y);

    const { width = 270, height = 48, fontSize = 20 } = options;
    this.textures = {
      idle: boxTexture(scene, width, height, UI.paper, 4),
      selected: boxTexture(scene, width, height, UI.yellow, 7),
    };
    this.box = scene.add.image(0, 0, this.textures.idle);
    this.marker = scene.add.image(-width / 2 + 24, 0, TEX.coin).setVisible(false);
    const copy = label(scene, 0, 0, text, fontSize, { fontFamily: GAME.DISPLAY_FONT });
    this.face = scene.add.container(0, 0, [this.box, this.marker, copy]);

    this.add(this.face);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.activate());

    scene.add.existing(this as Phaser.GameObjects.Container);
  }

  activate(): void {
    this.options.onClick();
  }

  setSelected(selected: boolean): void {
    this.box.setTexture(selected ? this.textures.selected : this.textures.idle);
    this.marker.setVisible(selected);
    this.face.setPosition(selected ? -3 : 0, selected ? -3 : 0);
  }
}

/**
 * One selection shared by mouse and keyboard for a column of buttons: Up/Down
 * or W/S to move, Enter or Space to confirm. The first button starts selected.
 */
export function bindMenu(scene: Phaser.Scene, buttons: Button[]): void {
  let index = 0;
  const select = (next: number) => {
    index = (next + buttons.length) % buttons.length;
    buttons.forEach((button, i) => button.setSelected(i === index));
  };

  buttons.forEach((button, i) => button.on('pointerover', () => select(i)));
  // Jump and move keys are still being mashed when a level ends, so they only
  // count after a beat. Enter works at once.
  let armed = false;
  scene.time.delayedCall(450, () => (armed = true));
  onPress(scene, ['UP', 'W'], () => armed && select(index - 1));
  onPress(scene, ['DOWN', 'S'], () => armed && select(index + 1));
  onPress(scene, ['SPACE'], () => armed && buttons[index].activate());
  onPress(scene, ['ENTER'], () => buttons[index].activate());
  select(0);
}
