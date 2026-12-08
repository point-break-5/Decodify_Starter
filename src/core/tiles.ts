import type Phaser from 'phaser';
import { GROUND, INK } from '@/config/theme';
import { css, makeCanvas, mix, type Ctx } from '@/core/canvasTexture';
import { floraFor, flower, poly, tuft } from '@/core/scenery';
import type { GroundPalette, ThemeName } from '@/types';

const VARIANTS = 6;
/** Where the four facets of each variant meet, and how light each one is. */
const FACETS: { x: number; y: number; tones: number[] }[] = [
  { x: 13, y: 14, tones: [0.2, 0.02, -0.28, -0.08] },
  { x: 20, y: 18, tones: [0.1, -0.16, -0.22, 0.08] },
  { x: 11, y: 20, tones: [0.16, -0.06, -0.14, 0.02] },
  { x: 21, y: 12, tones: [0.06, -0.24, -0.1, 0.14] },
  { x: 16, y: 21, tones: [0.12, 0.04, -0.3, -0.02] },
  { x: 18, y: 10, tones: [0.2, -0.12, -0.18, 0.04] },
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
  const variant = (x * 7 + y * 11 + ((x * y) % 5)) % VARIANTS;
  const sides = (['top', 'left', 'right', 'bottom'] as const).filter((side) => exposed[side]);
  const key = `ground-${theme}-${variant}-${sides.join('-')}`;
  const palette = GROUND[theme] ?? GROUND.meadow!;
  makeCanvas(scene, key, 32, 32, (ctx) => drawGround(ctx, palette, variant, exposed));
  return key;
}

/** Small plants for the top of the ground. Most tiles return nothing. */
export function plantTexture(
  scene: Phaser.Scene,
  theme: ThemeName,
  x: number,
  y: number,
): string | undefined {
  const kind = ['tuft', 'flower', 'tuft', 'bloom'][(x * 5 + y * 3) % 11];
  if (!kind || (theme === 'cave' && kind !== 'tuft')) return undefined;
  const key = `plant-${theme}-${kind}`;
  makeCanvas(scene, key, 32, 24, (ctx) => {
    const flora = floraFor(theme);
    tuft(ctx, kind === 'tuft' ? 16 : 22, 24, kind === 'tuft' ? 0.6 : 0.45, flora);
    if (kind === 'flower') flower(ctx, 12, 24, 0.75);
    if (kind === 'bloom') flower(ctx, 11, 24, 0.65, 0xff9a3d);
  });
  return key;
}

function drawGround(ctx: Ctx, palette: GroundPalette, variant: number, exposed: Exposed): void {
  // Facets meet at the tile corners, so neighbours join into one rock face.
  const { x: cx, y: cy, tones } = FACETS[variant];
  const corners: [number, number][] = [
    [0, 0],
    [34, 0],
    [34, 32],
    [0, 32],
  ];
  ctx.fillStyle = css(palette.soil);
  ctx.fillRect(0, 0, 34, 32);
  corners.forEach((corner, i) => {
    const tone = tones[i];
    const color = mix(
      palette.soil,
      tone > 0 ? 0xffffff : palette.mark,
      Math.abs(tone) * (tone > 0 ? 0.8 : 1.1),
    );
    poly(ctx, color, [corner, corners[(i + 1) % 4], [cx, cy]]);
  });

  const edge = css(mix(palette.mark, INK, 0.45));
  ctx.fillStyle = edge;
  if (exposed.bottom) ctx.fillRect(0, 29.5, 34, 2.5);
  if (exposed.left) ctx.fillRect(0, 0, 2.5, 32);
  if (exposed.right) ctx.fillRect(29.5, 0, 4.5, 32);
  if (!exposed.top) return;

  // Grass hangs over the rock in a ragged fringe, with a bright edge to land on.
  const fringe = (color: number, depth: number, points: number[]) => {
    ctx.fillStyle = css(color);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    points.forEach((drop, i) => ctx.lineTo((i / (points.length - 1)) * 32, depth + drop));
    ctx.lineTo(34, depth + points[points.length - 1]);
    ctx.lineTo(34, 0);
    ctx.closePath();
    ctx.fill();
  };
  fringe(mix(palette.turf, INK, 0.38), 9, [1, 6, 1, 4, 0, 7, 2, 5, 1]);
  fringe(palette.turf, 6, [1, 4, 0, 3, 1, 5, 0, 3, 1]);
  ctx.fillStyle = css(mix(palette.turf, 0xffffff, 0.42));
  ctx.fillRect(0, 0, 34, 2.5);
}
