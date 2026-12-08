import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { INK } from '@/config/theme';
import { css, makeCanvas, rounded, type Ctx } from '@/core/canvasTexture';
import { prefersReducedMotion } from '@/core/rendering';

/** Navy panels, gold actions, cream lettering. */
export const UI = {
  ink: css(INK),
  cream: '#fff3d6',
  muted: '#b9cfe0',
  yellow: '#ffc21f',
  red: '#ff6b5a',
  green: '#8be36a',
  bark: '#5b2c0e',
} as const;

const BOXES = {
  navy: { edge: '#0b1c2e', rim: '#41708f', face: '#173450', lip: '#0f263c' },
  gold: { edge: '#7c3f00', rim: '#ffe886', face: '#ffc21f', lip: '#e28a00' },
  stone: { edge: '#16273a', rim: '#75879c', face: '#4b5d73', lip: '#39495d' },
  /** The navy panel again, ringed in gold: the selected card. */
  picked: { edge: '#a35c00', rim: '#ffd23d', face: '#173450', lip: '#0f263c' },
  wood: { edge: '#5b2c0e', rim: '#f2a14d', face: '#d97a2b', lip: '#a9551a' },
} as const;

export type BoxStyle = keyof typeof BOXES;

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
      color: UI.cream,
      ...style,
    })
    .setOrigin(0.5);
}

/** Chunky outlined lettering for headlines, buttons and numbers on art. */
export function poster(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color: string = UI.cream,
  stroke: string = UI.ink,
): Phaser.GameObjects.Text {
  const drop = Math.max(1, Math.round(size / 16));
  return label(scene, x, y, text, size, {
    fontFamily: GAME.DISPLAY_FONT,
    color,
    stroke,
    strokeThickness: Math.round(size / 5),
    padding: { right: drop + 2, bottom: drop + 2 },
  }).setShadow(0, drop, stroke, 0, true, false);
}

/** Trace a box with its corners cut off. */
export function chamfer(ctx: Ctx, x: number, y: number, w: number, h: number, cut: number): void {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

/** Texture key for a bevelled panel with cut corners, centred on the panel. */
export function boxTexture(
  scene: Phaser.Scene,
  width: number,
  height: number,
  style: BoxStyle,
  cut = 10,
): string {
  const key = `box-${width}x${height}-${style}-${cut}`;
  const { edge, rim, face, lip } = BOXES[style];
  const pad = 6;
  const line = style === 'picked' ? 5 : 3;
  const layer = (ctx: Ctx, inset: number, color: string, dy = 0) => {
    const trim = Math.max(1, cut - inset * 0.6);
    chamfer(ctx, pad + inset, pad + inset + dy, width - inset * 2, height - inset * 2, trim);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const draw = (ctx: Ctx) => {
    layer(ctx, 0, css(INK, 0.45), 5);
    layer(ctx, 0, edge);
    layer(ctx, 2, rim);
    layer(ctx, 2 + line, lip);
    // The face stops short of the bottom, which leaves the bevel's dark lip.
    const inset = 2 + line;
    const lipHeight = Math.min(5, height * 0.1);
    const w = width - inset * 2;
    const h = height - inset * 2 - lipHeight;
    chamfer(ctx, pad + inset, pad + inset, w, h, Math.max(1, cut - inset * 0.6));
    ctx.fillStyle = face;
    ctx.fill();
  };
  makeCanvas(scene, key, width + pad * 2, height + pad * 2, draw, GAME.RENDER_SCALE);
  return key;
}

export interface StickerOptions {
  size?: number;
  style?: BoxStyle;
  wrap?: number;
  font?: string;
}

/** A panel sized to its text. Used for hints, speech and tags. */
export function sticker(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  { size = 16, style = 'navy', wrap = 860, font = GAME.FONT }: StickerOptions = {},
): Phaser.GameObjects.Container {
  const copy = label(scene, 0, -1, text, size, {
    fontFamily: font,
    align: 'center',
    wordWrap: { width: wrap },
  });
  const width = Math.ceil(copy.width / 2) * 2 + 36;
  const height = Math.ceil(copy.height / 2) * 2 + 16;
  const box = scene.add.image(0, 0, boxTexture(scene, width, height, style));
  return scene.add.container(x, y, [box, copy]).setSize(width, height);
}

/** Carved wooden sign with leaves at both ends: the heading of every menu. */
export function sign(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
): Phaser.GameObjects.Container {
  const copy = poster(scene, 0, -size * 0.06, text, size, UI.cream, UI.bark);
  const width = Math.ceil(copy.width / 2) * 2 + Math.round(size * 0.5);
  const height = Math.round(size * 0.5) * 2;
  const plank = scene.add.image(0, size * 0.16, boxTexture(scene, width, height, 'wood', 14));
  const leaves = [-1, 1].map((side) =>
    scene.add
      .image(side * (width / 2 - 4), size * 0.16, leafTexture(scene))
      .setScale((side * size) / 62, size / 62),
  );
  return scene.add.container(x, y, [...leaves, plank, copy]);
}

/** Three leaves fanning out to the right. */
function leafTexture(scene: Phaser.Scene): string {
  const key = 'ui-leaves';
  makeCanvas(scene, key, 84, 84, (ctx) => {
    for (const [angle, reach] of [
      [-0.75, 36],
      [0.75, 34],
      [0, 40],
    ]) {
      ctx.save();
      ctx.translate(38, 42);
      ctx.rotate(angle);
      const half = (bend: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(reach * 0.45, bend, reach, 0);
        ctx.closePath();
        ctx.fill();
      };
      ctx.strokeStyle = '#24602a';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(reach * 0.45, -26, reach, 0);
      ctx.quadraticCurveTo(reach * 0.45, 26, 0, 0);
      ctx.stroke();
      half(-26, '#8ddb3c');
      half(26, '#4fae35');
      ctx.restore();
    }
  });
  return key;
}

/** Rounded strip of key caps along the bottom of a menu. */
export function footer(scene: Phaser.Scene, hints: [key: string, action: string][]): void {
  const y = GAME.HEIGHT - 26;
  const height = 34;
  const items: Phaser.GameObjects.Text[] = [];
  let x = 26;
  const caps: { x: number; width: number }[] = [];
  for (const [key, action] of hints) {
    const cap = label(scene, x + 8, y, key, 14).setOrigin(0, 0.5);
    caps.push({ x, width: cap.width + 16 });
    const copy = label(scene, x + cap.width + 24, y, action, 15).setOrigin(0, 0.5);
    items.push(cap, copy);
    x = copy.x + copy.width + 28;
  }
  const width = Math.ceil(x);
  const left = (GAME.WIDTH - width) / 2;

  const key = `footer-${hints.flat().join('-')}`;
  const draw = (ctx: Ctx) => {
    ctx.fillStyle = css(0x12332f, 0.9);
    rounded(ctx, 0, 0, width, height, height / 2);
    ctx.fill();
    ctx.strokeStyle = UI.cream;
    ctx.lineWidth = 1.5;
    for (const cap of caps) {
      rounded(ctx, cap.x, 6, cap.width, height - 12, 5);
      ctx.stroke();
    }
  };
  makeCanvas(scene, key, width, height, draw, GAME.RENDER_SCALE);
  const bar = scene.add.image(GAME.WIDTH / 2, y, key);
  items.forEach((item) => {
    item.x += left;
    scene.children.moveAbove(item, bar);
  });
}

/** Play a cue if it loaded. A missing sound never stops the game. */
export function playCue(scene: Phaser.Scene, key: string, volume = 0.4, rate = 1): void {
  if (scene.cache.audio.exists(key)) scene.sound.play(key, { volume, rate });
}

type Scalable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;

/**
 * Hover feedback for anything clickable: it grows a little while the pointer
 * is over it, dips while pressed, and settles back to its exact original size
 * when the pointer leaves. `visual` is what scales, so a hit area can drive a
 * group (a box plus its icon) or a wrapper around an object that already has
 * its own animation.
 */
export function hoverZoom(
  hit: Phaser.GameObjects.GameObject,
  visual: Scalable,
  amount = 1.06,
): void {
  const scene = visual.scene;
  // Captured once, so repeated hovers can never drift the resting size.
  const rest = { x: visual.scaleX, y: visual.scaleY };
  let over = false;
  let tween: Phaser.Tweens.Tween | undefined;

  const scaleTo = (factor: number, duration: number) => {
    tween?.stop();
    tween = undefined;
    const scaleX = rest.x * factor;
    const scaleY = rest.y * factor;
    if (duration === 0 || prefersReducedMotion() || !visual.active) {
      visual.setScale(scaleX, scaleY);
      return;
    }
    tween = scene.tweens.add({ targets: visual, scaleX, scaleY, duration, ease: 'Quad.easeOut' });
  };

  const enter = () => {
    if (over) return;
    over = true;
    scaleTo(amount, 130);
  };
  const leave = () => {
    if (!over) return;
    over = false;
    scaleTo(1, 130);
  };

  hit.on('pointerover', enter);
  // Phaser sends no new "over" when the pointer re-enters the canvas straight
  // onto the same object, so any movement across it counts as entering too.
  hit.on('pointermove', enter);
  hit.on('pointerout', leave);
  hit.on('pointerdown', () => scaleTo(amount * 0.96, 60));
  hit.on('pointerup', () => scaleTo(over ? amount : 1, 90));
  // Leaving the canvas straight from a button fires no "out", so catch it here.
  scene.input.on(Phaser.Input.Events.GAME_OUT, leave);
  // A scene paused mid-hover stops getting input: never leave it stuck big.
  scene.events.on(Phaser.Scenes.Events.PAUSE, leave);
  // Scene emitters outlive restarts, so drop the listeners with the object.
  visual.once(Phaser.GameObjects.Events.DESTROY, () => {
    tween?.stop();
    scene.input.off(Phaser.Input.Events.GAME_OUT, leave);
    scene.events.off(Phaser.Scenes.Events.PAUSE, leave);
  });
}

/** M mutes or restores all sound. */
export function bindMute(scene: Phaser.Scene): void {
  onPress(scene, ['M'], () => scene.sound.setMute(!scene.sound.mute));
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
