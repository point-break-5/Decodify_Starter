import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { THEMES } from '@/config/theme';
import { createMenuBackdrop } from '@/core/background';
import { makeCanvas } from '@/core/canvasTexture';
import { configureScreenCamera, shake } from '@/core/rendering';
import { paintLevelArt, type LevelMotif } from '@/core/scenery';
import { TEX } from '@/core/textures';
import { coinTotal } from '@/data/legend';
import { directLevel } from '@/ai/director';
import { WORLDS, registerLevel } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import {
  UI,
  bindMute,
  boxTexture,
  chamfer,
  footer,
  hoverZoom,
  label,
  onPress,
  poster,
  sign,
} from '@/ui/kit';
import type { LevelDef, ThemeName } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Image;
  locked: boolean;
}

const PER_ROW = 4;
const CARD = { width: 208, height: 288, gap: 18 } as const;
const ART = { width: 196, height: 146 } as const;
const HINT = 'Beat a level to unlock the next one';

/**
 * Level select. Each card is illustrated from what the level contains; locked
 * ones are greyed out with a padlock. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private designing = false;
  private request = 0;
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    configureScreenCamera(this);
    this.cards = [];
    createMenuBackdrop(this);

    sign(this, GAME.WIDTH / 2, 48, 'CHOOSE A LEVEL', 52);
    this.add.image(GAME.WIDTH / 2, 110, boxTexture(this, 430, 34, 'navy', 9));
    this.message = label(this, GAME.WIDTH / 2, 109, HINT, 17);
    this.createBackButton();
    this.createAiButton();

    // Extra rows shrink to fit, so adding levels never runs off the screen.
    const levels = WORLDS.flatMap((world) => world.levels);
    const rows = Math.ceil(levels.length / PER_ROW);
    const scale = Math.min(1, 340 / (rows * (CARD.height + CARD.gap)));
    levels.forEach((level, i) => {
      const row = Math.floor(i / PER_ROW);
      const inRow = Math.min(PER_ROW, levels.length - row * PER_ROW);
      const dx = ((i % PER_ROW) - (inRow - 1) / 2) * (CARD.width + CARD.gap);
      const dy = (row - (rows - 1) / 2) * (CARD.height + CARD.gap);
      this.createCard(level, GAME.WIDTH / 2 + dx * scale, 310 + dy * scale, scale, levels[i - 1]);
    });

    footer(this, [
      ['A / D', 'Select'],
      ['ENTER', 'Play'],
      ['1-9', 'Quick play'],
      ['G', 'AI level'],
      ['U', 'Unlock all'],
      ['ESC', 'Back'],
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
    onPress(this, ['G'], () => this.startAiLevel());
    bindMute(this);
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

  private createBackButton(): void {
    const box = this.add.image(0, 0, boxTexture(this, 64, 44, 'navy', 12));
    const arrow = this.add.graphics({ x: 0, y: -1 }).fillStyle(0xfff3d6);
    arrow.fillTriangle(-15, 0, 0, -12, 0, 12).fillRect(-1, -4, 15, 8);
    const button = this.add.container(48, 42, [box, arrow]);
    box
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.scene.start(SCENES.TITLE));
    hoverZoom(box, button, 1.1);
  }

  private createAiButton(): void {
    this.request += 1;
    this.designing = false;
    const box = this.add.image(0, 0, boxTexture(this, 144, 46, 'gold', 12));
    const text = poster(this, 0, -2, 'AI LEVEL', 21, UI.cream, UI.bark);
    const button = this.add.container(GAME.WIDTH - 88, 42, [box, text]);
    box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.startAiLevel());
    hoverZoom(box, button, 1.07);
  }

  /** The menu stays usable while the level is designed; leaving cancels it. */
  private startAiLevel(): void {
    if (this.designing) return;
    this.designing = true;
    this.message.setText('Bit is designing a level for you...');
    const request = ++this.request;
    void directLevel().then(({ level, byAi }) => {
      if (request !== this.request || !this.scene.isActive()) return;
      level.hint = `${byAi ? 'Designed live by AI' : 'AI offline, built-in director'}. ${level.hint}`;
      registerLevel(level);
      gameState.startRun(level.id);
      this.scene.start(SCENES.GAME, { levelId: level.id });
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

    let status = 'Not played yet';
    if (locked) status = `Beat ${previous?.id ?? 'the last level'} first`;
    else if (best) status = `${best.coins} of ${coinTotal(level)} coins · ${best.score} pts`;

    const frame = this.add.image(0, 0, boxTexture(this, CARD.width, CARD.height, 'navy', 16));
    const art = this.add.image(0, -CARD.height / 2 + 6 + ART.height / 2, this.artTexture(level));
    const badge = this.add.image(0, 10, boxTexture(this, 70, 28, 'navy', 8));
    const name = poster(this, 0, 46, level.name, 23, locked ? UI.muted : UI.cream);
    const action = poster(
      this,
      0,
      110,
      locked ? 'LOCKED' : 'PLAY',
      locked ? 19 : 25,
      locked ? '#ffb3a6' : UI.cream,
      locked ? UI.ink : UI.bark,
    );
    const container = this.add.container(x, y, [
      frame,
      art,
      badge,
      label(this, 0, 9, level.id, 16),
      name,
      label(this, 0, 73, status, 14, { color: UI.muted }),
      this.add.image(0, 112, boxTexture(this, 160, 42, locked ? 'stone' : 'gold', 11)),
      action,
    ]);
    if (locked) {
      art.setTint(0x6f86a3);
      container.add(this.add.image(0, art.y + 12, TEX.lock).setScale(2.1));
    }
    container.setScale(scale).setSize(CARD.width, CARD.height);
    container.setInteractive({ useHandCursor: true });
    hoverZoom(container, container, 1.04);

    const index = this.cards.length;
    container.on('pointerover', () => {
      // A grown card must sit above its neighbours, not under them.
      this.children.bringToTop(container);
      this.select(index);
    });
    container.on('pointerdown', () => {
      this.select(index);
      this.startSelected();
    });
    this.cards.push({ level, container, frame, badge, locked });
  }

  /** Picks the picture from the level's contents, so new levels get one too. */
  private artTexture(level: LevelDef): string {
    const has = (type: string) => level.objects?.some((object) => object.type.startsWith(type));
    let motif: LevelMotif = 'flag';
    if (has('relay.core')) motif = 'bridge';
    else if (has('checkpoint') || has('platform.phase')) motif = 'steps';
    else if (has('npc')) motif = 'toolbox';
    const theme: ThemeName = level.theme && level.theme in THEMES ? level.theme : 'meadow';

    const key = `card-${theme}-${motif}`;
    const { width, height } = ART;
    makeCanvas(this, key, width, height, (ctx) => {
      chamfer(ctx, 0, 0, width, height + 20, 12);
      ctx.clip();
      paintLevelArt(ctx, width, height, theme, motif);
      ctx.fillStyle = '#41708f';
      ctx.fillRect(0, height - 3, width, 3);
    });
    return key;
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const style = i === this.selected ? 'picked' : 'navy';
      card.frame.setTexture(boxTexture(this, CARD.width + 8, CARD.height + 8, style, 18));
      card.badge.setTexture(boxTexture(this, 70, 28, style, 8));
    });
    if (!this.designing) this.message.setText(HINT);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      shake(this, 120, 0.004);
      const before = this.cards[this.selected - 1]?.level.name ?? 'the last level';
      this.message.setText(`Locked. Beat ${before} first`);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
