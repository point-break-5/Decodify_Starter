import Phaser from 'phaser';
import { GAME } from '@/config/game';

export type Ctx = CanvasRenderingContext2D;

/**
 * Create a canvas texture drawn in logical pixels but stored at a higher
 * resolution. A 32×32 tile still measures 32×32 to sprites and physics bodies;
 * it just has more detail behind it.
 */
export function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
  scale: number = GAME.ART_SCALE,
): void {
  if (scene.textures.exists(key)) return;
  // One spare column avoids a power-of-two size. WebGL repeats those textures,
  // which would bleed the bottom row of a sprite into its top edge.
  const texture = scene.textures.createCanvas(key, width * scale + 1, height * scale);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.scale(scale, scale);
  draw(ctx);
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  // The Canvas renderer divides by this; WebGL uses the frame size set below.
  texture.source[0].resolution = scale;
  const base = texture.get().setSize(width * scale, height * scale);
  useLogicalSize(base, width, height);
}

/** Slice a horizontal strip made by `makeCanvas` into square numbered frames. */
export function addStripFrames(
  scene: Phaser.Scene,
  key: string,
  count: number,
  size: number,
): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  const px = size * texture.source[0].resolution;
  for (let i = 0; i < count; i++) {
    const frame = texture.add(i, 0, i * px, 0, px, px);
    if (frame) useLogicalSize(frame, size, size);
  }
}

/** Report a logical size while keeping the UVs of the full-resolution cut. */
function useLogicalSize(frame: Phaser.Textures.Frame, width: number, height: number): void {
  const { u0, v0, u1, v1 } = frame;
  const {
    x,
    y,
    width: cutWidth,
    height: cutHeight,
  } = frame.canvasData as {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  frame.setSize(width, height);
  Object.assign(frame, { u0, v0, u1, v1 });
  Object.assign(frame.canvasData, { x, y, width: cutWidth, height: cutHeight });
}

export function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/** 0xrrggbb to a CSS colour. */
export function css(color: number, alpha = 1): string {
  return `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;
}

/** Blend two 0xrrggbb colours. `t` = 0 gives `a`, 1 gives `b`. */
export function mix(a: number, b: number, t: number): number {
  const channel = (shift: number) => {
    const from = (a >> shift) & 255;
    return Math.round(from + (((b >> shift) & 255) - from) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}
