import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { TEX, createGameTextures } from '@/core/textures';
import { configureScreenCamera } from '@/core/rendering';
import { groundTexture } from '@/core/tiles';
import { PLAYER_SPEC, PORTRAIT_TEXTURE } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { UI, footer, label, onPress, poster, sticker } from '@/ui/kit';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    // Stop the page scrolling while still letting every scene see the keys.
    this.input.keyboard?.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * Load sound cues and any custom art before the title screen.
 * See docs/CHARACTERS.md for the sprite workflow.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    const preservePixelArt = (key: string, type: string) => {
      if (type === 'image' || type === 'spritesheet') {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    };
    this.load.on(Phaser.Loader.Events.FILE_COMPLETE, preservePixelArt);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.load.off(Phaser.Loader.Events.FILE_COMPLETE, preservePixelArt);
    });

    this.load.audio('jump', 'audio/jump.wav');
    this.load.audio('phase-A', 'audio/phase-a.wav');
    this.load.audio('phase-B', 'audio/phase-b.wav');
    this.load.audio('drone-alarm', 'audio/drone-alarm.wav');

    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

const RESET_HINT = 'R twice: erase progress';

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private resetTimer?: Phaser.Time.TimerEvent;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    // Scene instances are reused, so a half-finished reset must not carry over.
    this.resetArmed = false;
    this.resetTimer = undefined;
    configureScreenCamera(this);
    createBackground(this, resolveTheme('meadow'), GAME.WIDTH);
    this.createDiorama();

    poster(this, 44, 128, 'DECODIFY', 128, UI.yellow);
    sticker(this, 220, 226, 'Switch the signal. Cross the gap.', { size: 20 }).setAngle(-2);
    new Button(this, 162, 318, 'Play', {
      width: 220,
      height: 64,
      fontSize: 30,
      onClick: () => this.play(),
    }).setSelected(true);

    footer(this, [
      ['A / D', 'move'],
      ['Space', 'jump'],
      ['R', 'restart'],
      ['Esc', 'pause'],
      ['~', 'tuning'],
    ]);
    this.footer = label(this, GAME.WIDTH - 48, GAME.HEIGHT - 19, RESET_HINT, 15, {
      color: UI.paper,
    }).setOrigin(1, 0.5);

    onPress(this, ['ENTER', 'SPACE', 'Z', 'W', 'UP'], () => this.play());
    onPress(this, ['R'], () => this.resetProgress());
    this.input.once('pointerdown', () => this.play());
  }

  /** Real level art, so the title shows the game itself. */
  private createDiorama(): void {
    const top = 412;
    for (let x = 0; x < GAME.WIDTH / 32; x++) {
      for (let y = 0; y < 4; y++) {
        const key = groundTexture(this, 'meadow', { top: y === 0 }, x, y);
        this.add.image(x * 32, top + y * 32, key).setOrigin(0);
      }
    }
    // Feet sit 2 px above the bottom of a 32 px frame.
    const stand = (x: number, texture: string, scale: number) =>
      this.add.sprite(x, top + 2, texture).setOrigin(0.5, 30 / 32).setScale(scale);
    stand(730, PORTRAIT_TEXTURE, 6).play('portrait-run');
    stand(470, TEX.walker, 2.5).setFlipX(true).play('walker-walk');
    [866, 910].forEach((x) => this.add.image(x, top - 40, TEX.coin).setScale(1.5));
  }

  private play(): void {
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    this.resetTimer?.remove();
    if (this.resetArmed) {
      save.reset();
      this.footer.setText('Progress erased').setColor(UI.green);
    } else {
      this.footer.setText('Press R again to erase').setColor(UI.yellow);
    }
    this.resetArmed = !this.resetArmed;
    this.resetTimer = this.time.delayedCall(2500, () => {
      this.resetArmed = false;
      this.footer.setText(RESET_HINT).setColor(UI.paper);
    });
  }
}
