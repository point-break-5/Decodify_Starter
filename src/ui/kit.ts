import type Phaser from 'phaser';
import { GAME } from '@/config/game';
import { INK } from '@/config/theme';
import { css, makeCanvas, rounded } from '@/core/canvasTexture';

/**
 * The whole interface is ink, paper and a few flat colours. Boxes get a thick
 * outline and a hard offset shadow; nothing is blurred, faded or see-through.
 */
export const UI = {
  ink: css(INK),
  paper: '#fff4dc',
  white: '#ffffff',
  yellow: '#ffc92e',
  red: '#ff5d4a',
  green: '#58cf7c',
  blue: '#7fd0f2',
  /** Locked or disabled surfaces. */
  stone: '#cfc6d6',
} as const;

/** Centred body text. Keep sizes at 14 or above so small windows stay legible. */
export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 16,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: GAME.FONT,
      resolution: GAME.TEXT_RESOLUTION,
      fontSize: `${size}px`,
      fontStyle: '700',
      color: UI.ink,
      ...style,
    })
    .setOrigin(0.5);
}

/** Display-font text in plain ink, left-aligned and vertically centred. */
export function display(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return label(scene, x, y, text, size, { fontFamily: GAME.DISPLAY_FONT, ...style }).setOrigin(
    0,
    0.5,
  );
}

/** Poster lettering: flat fill, heavy outline, hard drop. For headlines on art. */
export function poster(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color: string = UI.white,
): Phaser.GameObjects.Text {
  const drop = Math.round(size / 14);
  return display(scene, x, y, text, size, {
    color,
    stroke: UI.ink,
    strokeThickness: Math.round(size / 7),
    padding: { right: drop + 2, bottom: drop + 2 },
  }).setShadow(drop, drop, UI.ink, 0, true, false);
}

/** Texture key for an outlined box with a hard shadow, centred on the box. */
export function boxTexture(
  scene: Phaser.Scene,
  width: number,
  height: number,
  fill: string,
  shadow = 5,
): string {
  const key = `box-${width}x${height}-${fill}-${shadow}`;
  const line = 3;
  const pad = shadow + 1;
  const draw = (ctx: CanvasRenderingContext2D) => {
    const x = pad + line / 2;
    const w = width - line;
    const h = height - line;
    ctx.lineWidth = line;
    ctx.strokeStyle = UI.ink;
    ctx.fillStyle = UI.ink;
    rounded(ctx, x + shadow, x + shadow, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fill;
    rounded(ctx, x, x, w, h, 7);
    ctx.fill();
    ctx.stroke();
  };
  makeCanvas(scene, key, width + pad * 2, height + pad * 2, draw, GAME.RENDER_SCALE);
  return key;
}

export interface StickerOptions {
  size?: number;
  fill?: string;
  wrap?: number;
  font?: string;
}

/** A paper label sized to its text. Used for hints, speech and tags. */
export function sticker(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  { size = 16, fill = UI.paper, wrap = 860, font = GAME.FONT }: StickerOptions = {},
): Phaser.GameObjects.Container {
  const copy = label(scene, 0, 0, text, size, {
    fontFamily: font,
    align: 'center',
    wordWrap: { width: wrap },
  });
  const width = Math.ceil(copy.width / 2) * 2 + 28;
  const height = Math.ceil(copy.height / 2) * 2 + 14;
  const box = scene.add.image(0, 0, boxTexture(scene, width, height, fill, 4));
  return scene.add.container(x, y, [box, copy]).setSize(width, height);
}

/** Solid strip along the bottom of a menu listing its keys. */
export function footer(scene: Phaser.Scene, hints: [key: string, action: string][]): void {
  const height = 38;
  const y = GAME.HEIGHT - height / 2;
  scene.add.rectangle(0, GAME.HEIGHT, GAME.WIDTH, height, INK).setOrigin(0, 1);
  let x = 48;
  for (const [key, action] of hints) {
    const cap = label(scene, x, y, key, 15, { color: UI.yellow }).setOrigin(0, 0.5);
    const copy = label(scene, cap.x + cap.width + 7, y, action, 15, { color: UI.paper });
    copy.setOrigin(0, 0.5);
    x = copy.x + copy.width + 28;
  }
}

/**
 * Run `handler` once per physical press of any listed key. Auto-repeat is
 * ignored, so holding a key cannot skip screens or confirm a prompt by itself.
 */
export function onPress(scene: Phaser.Scene, keys: string[], handler: () => void): void {
  for (const key of keys) {
    scene.input.keyboard?.on(`keydown-${key}`, (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      handler();
    });
  }
}
