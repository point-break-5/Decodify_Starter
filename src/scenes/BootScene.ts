import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { registerAnimations } from '@/core/animations';
import { createMenuBackdrop } from '@/core/background';
import { makeCanvas } from '@/core/canvasTexture';
import { HERO_SKINS, TEX, createGameTextures, setHeroSkin } from '@/core/textures';
import { configureScreenCamera, prefersReducedMotion } from '@/core/rendering';
import { toolbox } from '@/core/scenery';
import { WORLDS } from '@/levels/worlds';
import { PLAYER_SPEC, PORTRAIT_TEXTURE } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import {
  UI,
  bindMute,
  boxTexture,
  footer,
  hoverZoom,
  label,
  onPress,
  poster,
  sign,
  sticker,
} from '@/ui/kit';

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
    setHeroSkin(this, save.skin);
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
    for (const cue of ['coin', 'stomp', 'hurt', 'win']) this.load.audio(cue, `audio/${cue}.wav`);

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
    createMenuBackdrop(this, true);
    this.createHero();

    sign(this, 262, 100, 'DECODIFY', 78);
    sticker(this, 262, 182, 'Switch the signal. Cross the gap.', { size: 18 });
    const play = new Button(this, 262, 284, 'PLAY', {
      width: 280,
      height: 88,
      fontSize: 50,
      onClick: () => this.play(),
    }).setSelected(true);
    this.createSparks(play);

    const coins = WORLDS.flatMap((world) => world.levels).reduce(
      (sum, level) => sum + (save.bestFor(level.id)?.coins ?? 0),
      0,
    );
    this.add.image(GAME.WIDTH - 74, 38, boxTexture(this, 116, 44, 'navy', 13));
    this.add.image(GAME.WIDTH - 106, 37, TEX.coin).setScale(1.5);
    poster(this, GAME.WIDTH - 58, 37, String(coins), 24);

    this.footer = label(this, 262, 366, RESET_HINT, 15, {
      stroke: UI.ink,
      strokeThickness: 4,
    });
    footer(this, [
      ['ENTER', 'Play'],
      ['A / D', 'Move'],
      ['SPACE', 'Jump'],
      ['R', 'Restart'],
      ['ESC', 'Pause'],
      ['C', 'Hero colour'],
      ['M', 'Mute'],
    ]);

    onPress(this, ['ENTER', 'SPACE', 'Z', 'W', 'UP'], () => this.play());
    onPress(this, ['R'], () => this.resetProgress());
    onPress(this, ['C'], () => this.nextSkin());
    bindMute(this);
  }

  /** The hero on the rocks with a toolbox, and coins drifting around them. */
  private createHero(): void {
    makeCanvas(this, 'title-toolbox', 80, 70, (ctx) => toolbox(ctx, 38, 68, 1.1));
    this.add.image(548, 462, 'title-toolbox').setOrigin(0.5, 1).setScale(1.2);
    const hero = this.add
      .sprite(0, 0, PORTRAIT_TEXTURE, PLAYER_SPEC.anims.idle[0])
      .setOrigin(0.5, 30 / 32)
      .setScale(8)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.nextSkin());
    // The hero breathes by tweening its own scale, so hover zooms a wrapper
    // anchored at its feet instead: the two never fight over the same value.
    hoverZoom(hero, this.add.container(678, 408, [hero]), 1.05);
    const coins = [
      [484, 330, 1.5],
      [800, 250, 1.4],
      [884, 372, 2.2],
    ].map(([x, y, scale]) => this.add.image(x, y, TEX.coin).setScale(scale));
    if (prefersReducedMotion()) return;
    this.tweens.add({
      targets: hero,
      scaleY: 7.8,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    coins.forEach((coin, i) => {
      this.tweens.add({
        targets: coin,
        y: coin.y - 10,
        duration: 1300 + i * 220,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
  }

  /** Gold dashes either side of the play button. */
  private createSparks(button: Button): void {
    const sparks = this.add.graphics({ x: button.x, y: button.y });
    for (const side of [-1, 1]) {
      for (const [x, y, dx, dy] of [
        [162, -34, 16, -12],
        [168, 0, 22, 0],
        [162, 34, 16, 12],
      ]) {
        for (const [width, color] of [
          [11, 0x7c3f00],
          [6, 0xffd23d],
        ]) {
          sparks.lineStyle(width, color);
          sparks.lineBetween(side * x, y, side * (x + dx), y + dy);
        }
      }
    }
  }

  private nextSkin(): void {
    save.skin = (save.skin + 1) % HERO_SKINS.length;
    setHeroSkin(this, save.skin);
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
      this.footer.setText(RESET_HINT).setColor(UI.cream);
    });
  }
}
