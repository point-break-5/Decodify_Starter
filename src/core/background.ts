import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { INK } from '@/config/theme';
import { circle, css, makeCanvas, mix, type Ctx } from '@/core/canvasTexture';
import { cameraZoomOffset, prefersReducedMotion } from '@/core/rendering';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;
const SUN_RADIUS = 62;

interface Layer {
  id: string;
  color: number;
  scroll: number;
  /** Ridge height above the bottom of the screen, then wave size. */
  base: number;
  wave: number;
  seed: number;
  props?: 'trees' | 'pines' | 'crystals';
}

/**
 * Cut-paper backdrop: flat sky, flat sun, flat ridges.
 *
 * Nothing back here has an ink outline. Outlines are reserved for things the
 * player can touch, which is what keeps scenery from reading as ground.
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  heightPx: number = H,
): void {
  const camera = scene.cameras.main.setBackgroundColor(theme.sky);
  const offset = cameraZoomOffset(camera);
  const view = { width: camera.displayWidth, height: camera.displayHeight };
  const backdrop = theme.backdrop ?? 'day';
  const id = [theme.sky, theme.hillFar, theme.hillNear, theme.cloud, backdrop].join('-');

  /** Place an image so it lines up with the screen despite the camera zoom. */
  const place = (key: string, x: number, y: number, scroll: number, depth: number) =>
    scene.add
      .image(x + offset.x * (1 - scroll), y + offset.y * (1 - scroll), key)
      .setOrigin(0)
      .setScrollFactor(scroll)
      .setDepth(depth);
  const draw = (key: string, w: number, h: number, paint: (ctx: Ctx) => void) =>
    makeCanvas(scene, key, w, h, paint, GAME.RENDER_SCALE);

  // The sky itself is the camera's clear colour, so it costs nothing to draw.
  if (backdrop !== 'cave') {
    const size = SUN_RADIUS * 2;
    draw(`bg-sun-${id}`, size, size, (ctx) => {
      ctx.fillStyle = css(theme.sun ?? 0xfff1b8);
      circle(ctx, SUN_RADIUS, SUN_RADIUS, SUN_RADIUS - 1);
      ctx.fill();
    });
    place(`bg-sun-${id}`, view.width - 252, 88, 0, DEPTH.background);
  }
  if (backdrop === 'night') {
    draw(`bg-star-${id}`, 8, 8, (ctx) => {
      ctx.fillStyle = css(theme.cloud);
      ctx.fillRect(0, 3.25, 8, 1.5);
      ctx.fillRect(3.25, 0, 1.5, 8);
    });
    const spot = seededRandom(41);
    for (let i = 0; i < 26; i++) {
      const star = place(`bg-star-${id}`, spot() * W, spot() * 280, 0, DEPTH.background);
      star.setScale(0.4 + spot() * 0.6);
    }
  }

  const props = backdrop === 'night' ? 'pines' : backdrop === 'cave' ? 'crystals' : 'trees';
  const far = mix(theme.hillFar, theme.sky, 0.45);
  const layers: Layer[] = [
    { id: 'far', color: far, scroll: 0.1, base: 190, wave: 44, seed: 5 },
    { id: 'near', color: theme.hillFar, scroll: 0.22, base: 120, wave: 24, seed: 11, props },
    { id: 'front', color: theme.hillNear, scroll: 0.4, base: 66, wave: 12, seed: 23 },
  ];

  const scrollX = Math.max(0, widthPx - view.width);
  const scrollY = Math.max(0, heightPx - view.height);
  layers.forEach((layer, i) => {
    const key = `bg-${layer.id}-${id}`;
    // Only as tall as the art needs: empty pixels still cost fill rate.
    const tall = layer.base + layer.wave + (layer.props ? 70 : 0);
    draw(key, W, tall, (ctx) => drawRidge(ctx, layer, tall));
    // Ridges rest on the bottom of the screen when the camera is at its lowest.
    const y = view.height - tall + scrollY * layer.scroll;
    for (let x = 0; x < scrollX * layer.scroll + W; x += W) {
      place(key, x, y, layer.scroll, DEPTH.hills + i);
    }
  });

  if (backdrop === 'cave') {
    draw(`bg-roof-${id}`, W, 150, (ctx) => drawRoof(ctx, theme.hillFar));
    for (let x = 0; x < scrollX * 0.22 + W; x += W) {
      place(`bg-roof-${id}`, x, 0, 0.22, DEPTH.hills + 1);
    }
    return;
  }

  draw(`bg-cloud-${id}`, 170, 60, (ctx) => drawCloud(ctx, theme.cloud));
  const rand = seededRandom(9);
  for (let x = 30; x < scrollX * 0.07 + W; x += 310) {
    const cloud = place(
      `bg-cloud-${id}`,
      x + rand() * 80,
      70 + rand() * 130,
      0.07,
      DEPTH.hills - 1,
    );
    cloud.setScale(0.7 + rand() * 0.5);
    if (prefersReducedMotion()) continue;
    scene.tweens.add({
      targets: cloud,
      x: cloud.x + 46,
      duration: 16000 + rand() * 9000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

/** Two flat dark steps along the bottom of the world, so gaps read as a drop. */
export function createPitShade(scene: Phaser.Scene, widthPx: number, heightPx: number): void {
  for (const height of [60, 30]) {
    scene.add
      .rectangle(0, heightPx, widthPx, height, INK, 0.5)
      .setOrigin(0, 1)
      .setDepth(DEPTH.tiles - 1);
  }
}

function drawRidge(ctx: Ctx, layer: Layer, tall: number): void {
  // Whole-number frequencies make the ridge repeat seamlessly every W pixels.
  const height = (x: number) => {
    const t = (x / W) * Math.PI * 2;
    const slow = Math.sin(t * 2 + layer.seed);
    return layer.base + layer.wave * (0.65 * slow + 0.35 * Math.sin(t * 5 + layer.seed * 2));
  };

  ctx.fillStyle = css(layer.color);
  ctx.beginPath();
  ctx.moveTo(0, tall);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, tall - height(x));
  ctx.lineTo(W, tall);
  ctx.closePath();
  ctx.fill();

  if (!layer.props) return;
  const rand = seededRandom(layer.seed);
  rand();
  // Uneven clumps look planted by nature rather than by a loop.
  for (let x = 50; x < W - 60; x += rand() < 0.5 ? 24 + rand() * 16 : 90 + rand() * 110) {
    drawProp(ctx, layer.props, x, tall - height(x) + 6, 0.7 + rand() * 0.7);
  }
}

/** Silhouettes share the ridge colour, like one piece of cut paper. */
function drawProp(
  ctx: Ctx,
  kind: NonNullable<Layer['props']>,
  x: number,
  y: number,
  size: number,
): void {
  if (kind === 'trees') {
    ctx.fillRect(x - 2 * size, y - 26 * size, 4 * size, 28 * size);
    ctx.beginPath();
    ctx.ellipse(x, y - 34 * size, 12 * size, 17 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const triangle = (cx: number, baseY: number, halfWidth: number, tall: number, lean = 0) => {
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth, baseY);
    ctx.lineTo(cx + lean, baseY - tall);
    ctx.lineTo(cx + halfWidth, baseY);
    ctx.closePath();
    ctx.fill();
  };
  if (kind === 'pines') {
    for (let i = 0; i < 3; i++) triangle(x, y - i * 13 * size, (14 - i * 3) * size, 22 * size);
  } else {
    triangle(x, y, 8 * size, 46 * size, 5 * size);
    triangle(x - 11 * size, y, 6 * size, 26 * size, -6 * size);
  }
}

function drawRoof(ctx: Ctx, color: number): void {
  ctx.fillStyle = css(color);
  ctx.fillRect(0, 0, W, 34);
  const rand = seededRandom(77);
  rand();
  for (let x = 30; x < W - 40; x += 34 + rand() * 90) {
    const half = 12 + rand() * 18;
    ctx.beginPath();
    ctx.moveTo(x - half, 33);
    ctx.lineTo(x, 60 + rand() * 80);
    ctx.lineTo(x + half, 33);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCloud(ctx: Ctx, color: number): void {
  ctx.fillStyle = css(color);
  for (const [x, y, r] of [
    [38, 44, 18],
    [72, 32, 28],
    [110, 38, 22],
    [134, 46, 14],
  ]) {
    circle(ctx, x, y, r);
    ctx.fill();
  }
  ctx.clearRect(0, 48, 170, 12);
}
