import { GROUND, THEMES } from '@/config/theme';
import { circle, css, mix, rounded, type Ctx } from '@/core/canvasTexture';
import { seededRandom } from '@/utils/math';
import type { ThemeName } from '@/types';

/**
 * Painters for the low-poly world: every shape is a few flat facets, lit from
 * the upper left. Menus, level cards and backdrops all share them, so the
 * whole game looks like one place.
 */

type Point = [x: number, y: number];

const WHITE = 0xffffff;
const SHADE = 0x10243a;

/** Colours for one theme's plants, rock and water. */
export interface Flora {
  leaf: number;
  leafDark: number;
  trunk: number;
  grass: number;
  grassDark: number;
  rock: number;
  rockLight: number;
  rockDark: number;
  water: number;
}

const LEAVES: Partial<Record<ThemeName, number>> = {
  meadow: 0x43a548,
  dusk: 0x7b56a8,
  cave: 0x3f9aa0,
};

export function floraFor(name: ThemeName): Flora {
  const ground = GROUND[name] ?? GROUND.meadow!;
  const leaf = LEAVES[name] ?? THEMES[name].accent;
  return {
    leaf,
    leafDark: mix(leaf, SHADE, 0.32),
    trunk: mix(0x7a4a2a, leaf, 0.2),
    grass: ground.turf,
    grassDark: mix(ground.turf, SHADE, 0.34),
    rock: ground.soil,
    rockLight: mix(ground.soil, WHITE, 0.28),
    rockDark: ground.mark,
    water: 0x9be8ff,
  };
}

/** Fade a palette toward the sky. Distance is what separates scenery from ground. */
export function haze(flora: Flora, sky: number, amount: number): Flora {
  const faded = { ...flora };
  for (const key of Object.keys(faded) as (keyof Flora)[]) {
    faded[key] = mix(faded[key], sky, amount);
  }
  return faded;
}

export function poly(ctx: Ctx, color: number, points: Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = css(color);
  ctx.fill();
}

export function pine(ctx: Ctx, x: number, y: number, size: number, flora: Flora): void {
  poly(ctx, flora.trunk, [
    [x - 3 * size, y],
    [x - 2.4 * size, y - 14 * size],
    [x + 2.4 * size, y - 14 * size],
    [x + 3 * size, y],
  ]);
  for (let i = 0; i < 3; i++) {
    const base = y - (10 + i * 15) * size;
    const half = (19 - i * 4.5) * size;
    const tip = base - 27 * size;
    const notch = base + 4 * size;
    poly(ctx, flora.leafDark, [
      [x - half, base],
      [x, tip],
      [x + half, base],
      [x + half * 0.35, notch],
      [x - half * 0.3, notch],
    ]);
    poly(ctx, flora.leaf, [
      [x - half, base],
      [x, tip],
      [x + half * 0.15, base - 2 * size],
      [x - half * 0.3, notch],
    ]);
  }
}

export function tuft(ctx: Ctx, x: number, y: number, size: number, flora: Flora): void {
  const blades: [lean: number, tall: number][] = [
    [-8, 13],
    [-3, 19],
    [3, 22],
    [9, 14],
  ];
  blades.forEach(([lean, tall], i) => {
    poly(ctx, i % 2 ? flora.leaf : flora.grassDark, [
      [x + (lean * 0.35 - 2.5) * size, y],
      [x + lean * size, y - tall * size],
      [x + (lean * 0.35 + 2.5) * size, y],
    ]);
  });
}

export function flower(ctx: Ctx, x: number, y: number, size: number, petal = 0xffffff): void {
  ctx.strokeStyle = css(0x3c8a34);
  ctx.lineWidth = 2 * size;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 11 * size);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    ctx.fillStyle = css(i > 0 && i < 3 ? mix(petal, SHADE, 0.14) : petal);
    circle(
      ctx,
      x + Math.cos(angle) * 4.6 * size,
      y - (13 - Math.sin(angle) * 3.6) * size,
      2.9 * size,
    );
    ctx.fill();
  }
  ctx.fillStyle = css(0xffb61e);
  circle(ctx, x, y - 13 * size, 2.8 * size);
  ctx.fill();
}

/** A faceted boulder standing on (x, y). */
export function boulder(ctx: Ctx, x: number, y: number, w: number, h: number, flora: Flora): void {
  const at = (u: number, v: number): Point => [x + (u - 0.5) * w, y - v * h];
  poly(ctx, flora.rockDark, [
    at(0, 0),
    at(0.1, 0.55),
    at(0.36, 1),
    at(0.72, 0.92),
    at(1, 0.4),
    at(1, 0),
  ]);
  poly(ctx, flora.rock, [at(0, 0), at(0.1, 0.55), at(0.45, 0.62), at(0.56, 0)]);
  poly(ctx, flora.rockLight, [at(0.1, 0.55), at(0.36, 1), at(0.72, 0.92), at(0.45, 0.62)]);
  poly(ctx, mix(flora.rock, flora.rockDark, 0.5), [
    at(0.45, 0.62),
    at(0.72, 0.92),
    at(0.8, 0.35),
    at(0.56, 0),
  ]);
}

export function waterfall(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  flora: Flora,
): void {
  ctx.fillStyle = css(flora.water);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = css(mix(flora.water, WHITE, 0.65));
  ctx.fillRect(x + w * 0.16, y, w * 0.16, h * 0.8);
  ctx.fillRect(x + w * 0.58, y + h * 0.12, w * 0.12, h * 0.88);
  for (const [u, r] of [
    [0.05, 0.3],
    [0.5, 0.42],
    [0.95, 0.3],
  ]) {
    circle(ctx, x + w * u, y + h, w * r);
    ctx.fill();
  }
}

/**
 * Grass-topped rock with its surface at `y`. `taper` 0 gives a cliff face,
 * 1 a floating island that narrows to a point.
 */
export function island(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  flora: Flora,
  taper = 1,
): void {
  const columns = Math.max(3, Math.round(w / 34));
  const tones = [flora.rockLight, flora.rock, flora.rockDark, flora.rock];
  const rand = seededRandom(Math.round(w * 3 + h));
  rand();
  for (let i = 0; i < columns; i++) {
    const left = x + (w * i) / columns;
    const right = x + (w * (i + 1)) / columns;
    const middle = Math.abs((i + 0.5) / columns - 0.5) * 2;
    const deep = h * (1 - taper * middle * 0.8) * (1 - taper * rand() * 0.25);
    const pull = (px: number) => px + (x + w / 2 - px) * taper * 0.45;
    const knee = y + deep * 0.5;
    poly(ctx, tones[i % tones.length], [
      [left, y],
      [right + 0.6, y],
      [right + 0.6, knee],
      [pull(right), y + deep],
      [pull(left), y + deep * 0.94],
      [left, knee],
    ]);
    poly(ctx, mix(tones[i % tones.length], flora.rockDark, 0.45), [
      [left, knee],
      [right + 0.6, knee - deep * 0.12],
      [pull(right), y + deep],
      [pull(left), y + deep * 0.94],
    ]);
  }
  const lip = Math.min(13, h * 0.22);
  ctx.fillStyle = css(flora.grassDark);
  ctx.beginPath();
  ctx.moveTo(x - 3, y);
  const teeth = Math.max(4, Math.round(w / 12));
  for (let i = 0; i <= teeth; i++) {
    ctx.lineTo(x - 3 + ((w + 6) * i) / teeth, y + (i % 2 ? lip * 1.5 : lip * 0.9));
  }
  ctx.lineTo(x + w + 3, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(flora.grass);
  rounded(ctx, x - 4, y - lip * 0.55, w + 8, lip * 1.35, lip * 0.6);
  ctx.fill();
}

export function cloud(ctx: Ctx, x: number, y: number, size: number, color: number): void {
  const at = (px: number, py: number): Point => [x + px * size, y + py * size];
  poly(ctx, color, [
    at(0, 40),
    at(18, 22),
    at(44, 20),
    at(66, 0),
    at(100, 4),
    at(118, 22),
    at(146, 26),
    at(166, 42),
    at(120, 48),
    at(40, 48),
  ]);
  poly(ctx, mix(color, 0x9fd3ee, 0.3), [
    at(0, 40),
    at(44, 34),
    at(92, 38),
    at(130, 32),
    at(166, 42),
    at(120, 48),
    at(40, 48),
  ]);
}

export function starCoin(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = css(0xd98200);
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.fillStyle = css(0xffc21f);
  circle(ctx, x - r * 0.06, y - r * 0.06, r * 0.88);
  ctx.fill();
  ctx.fillStyle = css(0xf09c00);
  circle(ctx, x, y, r * 0.68);
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const reach = r * (i % 2 ? 0.26 : 0.58);
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = css(0xfff0a8);
  ctx.fill();
}

/** Orange toolbox standing on (x, y), with a wrench poking out. */
export function toolbox(ctx: Ctx, x: number, y: number, size: number): void {
  const box = (px: number, py: number, w: number, h: number, color: number, r = 2) => {
    ctx.fillStyle = css(color);
    rounded(ctx, x + px * size, y + py * size, w * size, h * size, r * size);
    ctx.fill();
  };
  ctx.strokeStyle = css(0xc9d6e2);
  ctx.lineWidth = 5 * size;
  ctx.beginPath();
  ctx.moveTo(x + 8 * size, y - 30 * size);
  ctx.lineTo(x + 18 * size, y - 48 * size);
  ctx.stroke();
  ctx.lineWidth = 4 * size;
  ctx.beginPath();
  ctx.arc(x + 21 * size, y - 53 * size, 6 * size, -0.4, 4.2);
  ctx.stroke();
  ctx.strokeStyle = css(0x24364a);
  ctx.strokeRect(x - 12 * size, y - 46 * size, 16 * size, 14 * size);
  box(-28, -38, 56, 14, 0xffa02e);
  box(-28, -27, 56, 27, 0xe9741c);
  box(-28, -7, 56, 7, 0xb9500f);
  box(-28, -27, 56, 3, 0x8f3c0c, 0);
  box(-20, -30, 7, 10, 0x24364a);
  box(13, -30, 7, 10, 0x24364a);
  ctx.strokeStyle = css(0xfff3d6);
  ctx.lineWidth = 3.4 * size;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x - 6 * side * size, y - 19 * size);
    ctx.lineTo(x + 6 * side * size, y - 8 * size);
    ctx.stroke();
  }
}

/** Signal beacon standing on (x, y): stone foot, orange tower, halo of light. */
export function beacon(ctx: Ctx, x: number, y: number, size: number, flora: Flora): void {
  const at = (px: number, py: number): Point => [x + px * size, y + py * size];
  poly(ctx, flora.rockDark, [at(-24, 0), at(-18, -16), at(18, -16), at(24, 0)]);
  poly(ctx, flora.rockLight, [at(-24, 0), at(-18, -16), at(4, -16), at(2, 0)]);
  poly(ctx, 0xb9500f, [at(-15, -16), at(-10, -58), at(10, -58), at(15, -16)]);
  poly(ctx, 0xf0822a, [at(-15, -16), at(-10, -58), at(4, -58), at(6, -16)]);
  poly(ctx, 0x24364a, [at(-13, -58), at(-10, -63), at(10, -63), at(13, -58)]);
  poly(ctx, 0xffd451, [at(-7, -63), at(-6, -75), at(6, -75), at(7, -63)]);
  poly(ctx, 0x24364a, [at(-10, -75), at(0, -84), at(10, -75)]);
  ctx.strokeStyle = css(0xfff3d6);
  ctx.lineWidth = 2.4 * size;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...at(-6, -30));
  ctx.lineTo(...at(0, -42));
  ctx.lineTo(...at(6, -30));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = css(0xffd451, 0.9);
  ctx.lineWidth = 3 * size;
  ctx.beginPath();
  ctx.ellipse(x, y - 69 * size, 27 * size, 7 * size, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function bridge(ctx: Ctx, x: number, y: number, w: number): void {
  const planks = Math.round(w / 11);
  const sag = (u: number) => Math.sin(u * Math.PI) * 9;
  for (let i = 0; i < planks; i++) {
    const u = (i + 0.5) / planks;
    ctx.fillStyle = css(i % 2 ? 0xc98445 : 0xdf9c58);
    ctx.fillRect(x + (w * i) / planks, y + sag(u), w / planks - 1, 7);
  }
  ctx.strokeStyle = css(0xe8c48c);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.quadraticCurveTo(x + w / 2, y + 4, x + w, y - 18);
  ctx.stroke();
  ctx.fillStyle = css(0x8f5a30);
  for (const px of [x - 3, x + w - 3]) ctx.fillRect(px, y - 22, 6, 28);
}

function flag(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = css(0xb9763c);
  ctx.fillRect(x - 2, y - 50, 4, 50);
  poly(ctx, 0x46b83a, [
    [x + 2, y - 49],
    [x + 34, y - 45],
    [x + 29, y - 35],
    [x + 34, y - 24],
    [x + 2, y - 26],
  ]);
  ctx.strokeStyle = css(WHITE);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 37);
  ctx.lineTo(x + 15, y - 32);
  ctx.lineTo(x + 24, y - 42);
  ctx.stroke();
}

function sky(ctx: Ctx, w: number, h: number, top: number, low: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, css(top));
  gradient.addColorStop(1, css(low));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

export type LevelMotif = 'flag' | 'toolbox' | 'bridge' | 'steps';

/** Card illustration, painted in the level's own theme colours. */
export function paintLevelArt(
  ctx: Ctx,
  w: number,
  h: number,
  theme: ThemeName,
  motif: LevelMotif,
): void {
  const top = THEMES[theme].sky;
  const flora = floraFor(theme);
  const back = haze(flora, top, 0.5);
  sky(ctx, w, h, top, mix(top, WHITE, theme === 'cave' ? 0.12 : 0.45));
  if (theme !== 'cave') cloud(ctx, w * 0.42, 14, 0.42, THEMES[theme].cloud);
  [0.05, 0.2, 0.52, 0.94].forEach((u, i) => pine(ctx, w * u, h * 0.8, 1 + (i % 2) * 0.35, back));
  island(ctx, w * 0.6, h * 0.4, w * 0.5, h, back, 0);
  waterfall(ctx, w * 0.66, h * 0.42, 13, h * 0.5, back);

  if (motif === 'flag') {
    island(ctx, -10, h * 0.66, w * 0.44, h, flora, 0);
    island(ctx, w * 0.42, h * 0.8, w * 0.7, h, flora, 0);
    pine(ctx, w * 0.13, h * 0.66, 1.15, flora);
    [0.38, 0.5, 0.62].forEach((u, i) => starCoin(ctx, w * u, h * (0.46 - i * 0.07), 8));
    flag(ctx, w * 0.7, h * 0.78);
  } else if (motif === 'toolbox') {
    island(ctx, -10, h * 0.76, w * 0.62, h, flora, 0);
    island(ctx, w * 0.74, h * 0.6, w * 0.4, h, flora, 0);
    toolbox(ctx, w * 0.3, h * 0.75, 1.15);
    starCoin(ctx, w * 0.66, h * 0.4, 8);
    boulder(ctx, w * 0.9, h * 0.6, 34, 30, flora);
  } else if (motif === 'bridge') {
    island(ctx, -10, h * 0.66, w * 0.34, h, flora, 0);
    island(ctx, w * 0.68, h * 0.66, w * 0.4, h, flora, 0);
    bridge(ctx, w * 0.29, h * 0.64, w * 0.4);
    beacon(ctx, w * 0.84, h * 0.64, 0.85, flora);
    pine(ctx, w * 0.1, h * 0.66, 1, flora);
  } else {
    [0.86, 0.71, 0.56].forEach((v, i) => {
      island(ctx, w * (i * 0.27 - 0.06), h * v, w * 0.34 + (i === 2 ? 60 : 0), h, flora, 0);
    });
    beacon(ctx, w * 0.8, h * 0.55, 0.75, flora);
    starCoin(ctx, w * 0.12, h * 0.66, 8);
    starCoin(ctx, w * 0.38, h * 0.5, 8);
  }
  tuft(ctx, w * 0.06, h, 0.9, flora);
  if (theme === 'cave') return;
  flower(ctx, w * 0.16, h - 2, 0.9);
  flower(ctx, w * 0.93, h - 2, 1);
}

/** Full-screen meadow behind the menus. `hero` adds the title's rocky stage. */
export function paintMeadow(ctx: Ctx, w: number, h: number, hero: boolean): void {
  const blue = 0x2fb4f0;
  const low = 0xc4f1fb;
  const flora = floraFor('meadow');
  const far = haze(flora, 0x8fdcf5, 0.72);
  const mid = haze(flora, 0x8fdcf5, 0.4);
  sky(ctx, w, h * 0.8, blue, low);

  const sun = { x: w * 0.8, y: 18 };
  const glow = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 240);
  glow.addColorStop(0, css(0xfffbe0));
  glow.addColorStop(0.16, css(0xfff3b0, 0.8));
  glow.addColorStop(0.5, css(0xfff3b0, 0.2));
  glow.addColorStop(1, css(0xfff3b0, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, 280);

  cloud(ctx, 20, 60, 0.8, WHITE);
  cloud(ctx, w * 0.46, 34, 0.9, WHITE);
  cloud(ctx, w * 0.86, 96, 0.75, WHITE);

  // Distant peaks, one lit side each.
  for (let i = 0; i < 9; i++) {
    const x = i * 128 - 30;
    const tall = 90 + ((i * 53) % 70);
    poly(ctx, mix(far.rock, low, 0.35), [
      [x - 100, 380],
      [x, 380 - tall],
      [x + 100, 380],
    ]);
    poly(ctx, mix(far.rockLight, low, 0.35), [
      [x - 100, 380],
      [x, 380 - tall],
      [x - 14, 380],
    ]);
  }

  const float = (x: number, y: number, width: number, palette: Flora, trees: number) => {
    for (let i = 0; i < trees; i++) {
      pine(ctx, x + width * ((i + 0.7) / (trees + 0.4)), y, 0.45 + (i % 2) * 0.16, palette);
    }
    island(ctx, x, y, width, width * 0.62, palette);
  };
  float(w * 0.63, 108, 96, mid, 4);
  float(w * 0.53, 158, 34, far, 1);
  float(w * 0.91, 170, 62, far, 2);

  // Terraced falls: the valley the levels climb through.
  const terrace = (x: number, y: number, width: number, palette: Flora) => {
    for (let i = 0; i < width / 46; i++) {
      pine(ctx, x + 18 + i * 44, y + 2, 0.62 + ((i * 7) % 3) * 0.14, palette);
    }
    island(ctx, x, y, width, 400 - y, palette, 0);
  };
  const shift = hero ? w * 0.42 : w * 0.02;
  terrace(shift + 20, 218, 170, far);
  waterfall(ctx, shift + 120, 222, 24, 150, far);
  terrace(shift - 20, 292, 150, mid);
  waterfall(ctx, shift + 76, 297, 26, 92, mid);
  if (!hero) {
    terrace(w * 0.8, 250, 220, far);
    waterfall(ctx, w * 0.85, 255, 22, 120, far);
  }

  // Meadow floor.
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 12) ctx.lineTo(x, 382 + Math.sin(x / 150) * 9);
  ctx.lineTo(w, h);
  ctx.closePath();
  const field = ctx.createLinearGradient(0, 372, 0, h);
  field.addColorStop(0, css(0xb5e24a));
  field.addColorStop(1, css(0x4ea32c));
  ctx.fillStyle = field;
  ctx.fill();

  const rand = seededRandom(17);
  for (let i = 0; i < 70; i++) {
    const depth = rand();
    tuft(ctx, rand() * w, 398 + depth * 130, 0.3 + depth * 0.5, flora);
  }

  // Trees frame the sides and leave the middle for the menu.
  pine(ctx, 26, 452, 3.1, flora);
  pine(ctx, -8, 490, 3.6, flora);
  pine(ctx, w - 18, 446, 3, flora);
  if (hero) {
    island(ctx, w * 0.83, 296, 220, 200, flora, 0);
    beacon(ctx, w * 0.9, 294, 1.45, flora);
    boulder(ctx, w * 0.72, 520, 360, 124, flora);
    boulder(ctx, w * 0.92, 540, 200, 112, flora);
  } else {
    boulder(ctx, w - 50, 556, 170, 84, flora);
    boulder(ctx, 40, 556, 130, 62, flora);
  }
  for (let i = 0; i < 18; i++) {
    const depth = rand();
    const x = i % 2 ? w - rand() * 250 : rand() * 250;
    flower(ctx, x, 452 + depth * 90, 0.7 + depth * 0.8, i % 4 === 0 ? 0xff9a3d : WHITE);
  }
  for (const x of [70, 150, w - 190, w - 100, w - 20]) tuft(ctx, x, h + 6, 2.1, flora);
}
