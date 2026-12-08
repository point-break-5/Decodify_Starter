import Phaser from 'phaser';
import { boxTexture, onPress, poster, UI } from '@/ui/kit';

export interface ButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  onClick: () => void;
}

/**
 * A bevelled button. The selected one turns gold and grows slightly, so
 * selection shows in size as well as colour.
 */
export class Button extends Phaser.GameObjects.Container {
  private face: Phaser.GameObjects.Container;
  private box: Phaser.GameObjects.Image;
  private copy: Phaser.GameObjects.Text;
  private textures: { idle: string; selected: string };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    private options: ButtonOptions,
  ) {
    super(scene, x, y);

    const { width = 270, height = 50, fontSize = 22 } = options;
    const cut = Math.round(height * 0.26);
    this.textures = {
      idle: boxTexture(scene, width, height, 'navy', cut),
      selected: boxTexture(scene, width, height, 'gold', cut),
    };
    this.box = scene.add.image(0, 0, this.textures.idle);
    this.copy = poster(scene, 0, -2, text, fontSize);
    this.face = scene.add.container(0, 0, [this.box, this.copy]);

    this.add(this.face);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.activate());

    scene.add.existing(this as Phaser.GameObjects.Container);
  }

  activate(): void {
    this.options.onClick();
  }

  setSelected(selected: boolean): this {
    const stroke = selected ? UI.bark : UI.ink;
    this.box.setTexture(selected ? this.textures.selected : this.textures.idle);
    this.copy.setStroke(stroke, this.copy.style.strokeThickness);
    this.copy.setShadowColor(stroke);
    this.face.setScale(selected ? 1.05 : 1);
    return this;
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
