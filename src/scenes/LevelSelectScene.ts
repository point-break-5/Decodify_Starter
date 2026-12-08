import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { GROUND, INK, resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { css, makeCanvas } from '@/core/canvasTexture';
import { configureScreenCamera, shake } from '@/core/rendering';
import { TEX } from '@/core/textures';
import { coinTotal, kindForChar, levelHeight, levelWidth } from '@/data/legend';
import { WORLDS } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import { UI, boxTexture, display, footer, label, onPress, poster } from '@/ui/kit';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Image;
  locked: boolean;
  tilt: number;
  y: number;
}

const PER_ROW = 4;
const CARD = { width: 200, height: 226, gap: 20 } as const;
const PREVIEW = { width: 176, height: 112 } as const;
const HINT = 'Beat a level to open the next one.';
/** Snapshots laid out by hand: each card sits slightly crooked until picked. */
const TILTS = [-2, 1.4, -1.2, 2.2];

/**
 * Level select. Every level is a snapshot of its own map; locked ones are grey
 * with a padlock. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    configureScreenCamera(this);
    this.cards = [];
    createBackground(this, resolveTheme('meadow'), GAME.WIDTH);

    poster(this, 44, 66, 'Pick a level', 56);
    this.message = label(this, 52, 122, HINT, 18).setOrigin(0, 0.5);

    // Extra rows shrink to fit, so adding levels never runs off the screen.
    const levels = WORLDS.flatMap((world) => world.levels);
    const rows = Math.ceil(levels.length / PER_ROW);
    const scale = Math.min(1, 340 / (rows * (CARD.height + CARD.gap)));
    levels.forEach((level, i) => {
      const row = Math.floor(i / PER_ROW);
      const inRow = Math.min(PER_ROW, levels.length - row * PER_ROW);
      const dx = ((i % PER_ROW) - (inRow - 1) / 2) * (CARD.width + CARD.gap);
      const dy = (row - (rows - 1) / 2) * (CARD.height + CARD.gap);
      this.createCard(level, GAME.WIDTH / 2 + dx * scale, 312 + dy * scale, scale, levels[i - 1]);
    });

    footer(this, [
      ['A / D', 'choose'],
      ['Enter', 'play'],
      ['1-9', 'jump to level'],
      ['U', 'unlock all'],
      ['Esc', 'back'],
    ]);

    // Return to the last level played, otherwise the newest unlocked one.
    const last = this.cards.findIndex((card) => card.level.id === gameState.currentLevelId);
    const newest = this.cards.reduce((found, card, i) => (card.locked ? found : i), 0);
    this.select(last >= 0 ? last : newest);

    onPress(this, ['LEFT', 'A'], () => this.select(this.selected - 1));
    onPress(this, ['RIGHT', 'D'], () => this.select(this.selected + 1));
    onPress(this, ['ENTER', 'SPACE', 'Z', 'W', 'UP'], () => this.startSelected());
    onPress(this, ['U'], () => {
      save.unlockAll(levels.map((level) => level.id));
      this.scene.restart();
    });
    onPress(this, ['ESC'], () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
      if (!match || event.repeat) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(
    level: LevelDef,
    x: number,
    y: number,
    scale: number,
    previous?: LevelDef,
  ): void {
    const locked = !save.isUnlocked(level.id);
    const best = save.bestFor(level.id);
    const left = -PREVIEW.width / 2;

    let status = 'Not played yet';
    if (locked) status = `Beat ${previous?.id ?? 'the last level'} first`;
    else if (best) status = `Best: ${best.coins} of ${coinTotal(level)} coins`;

    const frame = this.add.image(0, 0, TEX.lock);
    const photo = this.add.image(0, -45, this.previewTexture(level));
    const container = this.add.container(x, y, [
      frame,
      photo,
      label(this, left, 30, level.id, 15).setOrigin(0, 0.5),
      display(this, left, 55, level.name, 23),
      label(this, left, 86, status, 15).setOrigin(0, 0.5),
    ]);
    if (locked) {
      photo.setTint(0x8d8499);
      container.add(this.add.image(0, photo.y, TEX.lock).setScale(2));
    }
    container.setScale(scale).setSize(CARD.width, CARD.height);
    container.setInteractive({ useHandCursor: true });

    const index = this.cards.length;
    container.on('pointerover', () => this.select(index));
    container.on('pointerdown', () => {
      this.select(index);
      this.startSelected();
    });
    this.cards.push({ level, container, frame, locked, tilt: TILTS[index % TILTS.length], y });
  }

  /** A thumbnail drawn from the real map, so new levels get one for free. */
  private previewTexture(level: LevelDef): string {
    const key = `preview-${level.id}`;
    const { width, height } = PREVIEW;
    const theme = resolveTheme(level.theme);
    const ground = GROUND[level.theme ?? 'meadow'] ?? GROUND.meadow!;
    const colors = {
      solid: ground.soil,
      platform: 0xe8a35c,
      oneway: 0xe8a35c,
      spike: 0xffffff,
      spring: 0xff5d4a,
    };

    makeCanvas(this, key, width, height, (ctx) => {
      ctx.fillStyle = css(theme.sky);
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = css(theme.hillFar);
      ctx.beginPath();
      ctx.ellipse(width * 0.7, height, width * 0.55, height * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Show the middle of the map at full height; that is where the ideas are.
      const size = Math.max(width / levelWidth(level), height / levelHeight(level));
      const left = (width - levelWidth(level) * size) / 2;
      const top = height - levelHeight(level) * size;
      const block = (x: number, y: number, w: number, h: number, color: number) => {
        ctx.fillStyle = css(color);
        ctx.fillRect(left + x * size, top + y * size, w * size, h * size);
      };

      level.map.forEach((row, y) => {
        [...row].forEach((char, x) => {
          const kind = kindForChar(level, char);
          if (!kind) return;
          const tall = kind === 'solid' ? 1 : 0.5;
          block(x, y + 1 - tall, 1.1, tall + 0.1, colors[kind]);
          const above = kindForChar(level, level.map[y - 1]?.[x] ?? '.');
          if (kind !== 'solid' || above === 'solid') return;
          block(x, y, 1.1, 0.6, ground.turf);
          block(x, y, 1.1, 0.25, INK);
        });
      });
      for (const object of level.objects ?? []) {
        if (object.type === 'coin') block(object.x + 0.2, object.y + 0.2, 0.6, 0.6, 0xffc92e);
        if (object.type === 'platform.phase') {
          block(object.x - 1, object.y + 0.2, 3, 0.6, object.phase === 'B' ? 0xff9a3d : 0x3fd0ff);
        }
      }
      ctx.strokeStyle = css(INK);
      ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, width, height);
    });
    return key;
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      const fill = active ? UI.yellow : card.locked ? UI.stone : UI.paper;
      card.frame.setTexture(boxTexture(this, CARD.width, CARD.height, fill, active ? 10 : 5));
      card.container.setAngle(active ? 0 : card.tilt).setY(card.y - (active ? 8 : 0));
    });
    this.message.setText(HINT);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      shake(this, 120, 0.004);
      this.message.setText(`${card.level.name} is locked. ${HINT}`);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
