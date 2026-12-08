import type Phaser from 'phaser';
import { GROUND, INK } from '@/config/theme';
import { css, makeCanvas, type Ctx } from '@/core/canvasTexture';
import type { GroundPalette, ThemeName } from '@/types';

/** Outline thickness for terrain, in logical pixels. */
const LINE = 3;

/** Small marks scattered through the soil. Most variants are plain on purpose. */
const MARKS: [x: number, y: number, width: number][][] = [
  [],
  [
    [8, 18, 9],
    [14, 23, 6],
  ],
  [],
  [[17, 20, 7]],
  [],
];

/** Which sides of a solid tile face open air. */
export interface Exposed {
  top?: boolean;
  left?: boolean;
  right?: boolean;
  bottom?: boolean;
}

/**
 * Texture for one solid tile, drawn the first time it is needed. The position
 * picks a variant, so maps look the same on every visit.
 */
export function groundTexture(
  scene: Phaser.Scene,
  theme: ThemeName,
  exposed: Exposed,
  x: number,
  y: number,
): string {
  const variant = (x * 7 + y * 13) % MARKS.length;
  const sides = (['top', 'left', 'right', 'bottom'] as const).filter((side) => exposed[side]);
  const key = `ground-${theme}-${variant}-${sides.join('-')}`;
  const palette = GROUND[theme] ?? GROUND.meadow!;
  makeCanvas(scene, key, 32, 32, (ctx) => drawGround(ctx, palette, MARKS[variant], exposed));
  return key;
}

function drawGround(
  ctx: Ctx,
  palette: GroundPalette,
  marks: [number, number, number][],
  exposed: Exposed,
): void {
  // Paint slightly past the edge so neighbouring tiles never show a seam.
  ctx.fillStyle = css(palette.soil);
  ctx.fillRect(0, 0, 34, 32);

  ctx.strokeStyle = css(palette.mark);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const [x, y, width] of marks) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
  }

  if (exposed.top) {
    // One flat scalloped band under the ink line the player stands on.
    ctx.fillStyle = css(palette.turf);
    ctx.fillRect(0, 0, 34, 8);
    for (let x = 0; x <= 32; x += 16) {
      ctx.beginPath();
      ctx.ellipse(x, 8, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = css(INK);
  if (exposed.top) ctx.fillRect(0, 0, 34, LINE);
  if (exposed.bottom) ctx.fillRect(0, 32 - LINE, 34, LINE);
  if (exposed.left) ctx.fillRect(0, 0, LINE, 32);
  if (exposed.right) ctx.fillRect(32 - LINE, 0, LINE + 2, 32);
}
