import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { INK, THEMES } from '@/config/theme';
import { css, makeCanvas, mix, type Ctx } from '@/core/canvasTexture';
import { cameraZoomOffset, prefersReducedMotion } from '@/core/rendering';
import {
  cloud as paintCloud,
  floraFor,
  haze,
  island,
  paintMeadow,
  pine,
  waterfall,
} from '@/core/scenery';
import type { Flora } from '@/core/scenery';
import { seededRandom } from '@/utils/math';
import type { Theme, ThemeName } from '@/types';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;
const SUN_RADIUS = 130;

interface Layer {
  id: string;
  color: number;
  scroll: number;
  /** Ridge height above the bottom of the screen, then wave size. */
  base: number;
  wave: number;
  seed: number;
  props?: 'pines' | 'crystals';
  flora: Flora;
}

/** The painted meadow behind every menu, as one flat image. */
export function createMenuBackdrop(scene: Phaser.Scene, hero = false): void {
  const key = hero ? 'menu-title' : 'menu-meadow';
  makeCanvas(scene, key, W, H, (ctx) => paintMeadow(ctx, W, H, hero), GAME.RENDER_SCALE);
  scene.add.image(0, 0, key).setOrigin(0);
}

/**
 * Parallax backdrop for a level. It uses the same painted world as the menus,
 * faded toward the sky so it never competes with ground you can stand on.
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

  // A tiny gradient strip stretched over the screen: deep above, pale below.
  draw(`bg-sky-${id}`, 4, 128, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, css(theme.sky));
    gradient.addColorStop(1, css(mix(theme.sky, 0xffffff, backdrop === 'cave' ? 0.1 : 0.5)));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 8, 128);
  });
  place(`bg-sky-${id}`, 0, 0, 0, DEPTH.background).setDisplaySize(view.width, view.height);

  if (backdrop !== 'cave') {
    const size = SUN_RADIUS * 2;
    draw(`bg-sun-${id}`, size, size, (ctx) => {
      const sun = theme.sun ?? 0xfff1b8;
      const glow = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size / 2);
      glow.addColorStop(0, css(mix(sun, 0xffffff, 0.5)));
      glow.addColorStop(0.16, css(sun, 0.5));
      glow.addColorStop(0.5, css(sun, 0.14));
      glow.addColorStop(1, css(sun, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);
    });
    place(`bg-sun-${id}`, view.width - 330, -40, 0, DEPTH.background);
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

  const name = (Object.keys(THEMES) as ThemeName[]).find((key) => THEMES[key] === theme);
  const horizon = mix(theme.sky, 0xffffff, backdrop === 'cave' ? 0.05 : 0.3);
  const flora = floraFor(name ?? 'meadow');
  const props = backdrop === 'cave' ? 'crystals' : 'pines';
  const far = mix(theme.hillFar, horizon, 0.5);
  const distant = haze(flora, horizon, 0.62);
  const near = haze(
    { ...flora, leaf: theme.hillFar, leafDark: theme.hillNear, trunk: theme.hillFar },
    horizon,
    0.12,
  );
  const layers: Layer[] = [
    { id: 'far', color: far, scroll: 0.1, base: 190, wave: 44, seed: 5, flora: distant },
    {
      id: 'near',
      color: theme.hillFar,
      scroll: 0.22,
      base: 112,
      wave: 24,
      seed: 11,
      props,
      flora: near,
    },
    { id: 'front', color: theme.hillNear, scroll: 0.4, base: 62, wave: 12, seed: 23, flora: near },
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

  // Floating islands, as on the title screen.
  if (backdrop !== 'cave') {
    draw(`bg-island-${id}`, 170, 190, (ctx) => {
      [0.2, 0.42, 0.8].forEach((u, i) => pine(ctx, 10 + 150 * u, 62, 0.6 + i * 0.12, distant));
      island(ctx, 10, 62, 150, 92, distant);
      waterfall(ctx, 98, 60, 14, 112, distant);
    });
    const spots: [number, number, number][] = [
      [250, 96, 0.8],
      [640, 150, 0.5],
      [1010, 70, 1],
      [1420, 130, 0.65],
    ];
    for (const [x, y, size] of spots) {
      if (x > scrollX * 0.14 + W) break;
      place(`bg-island-${id}`, x, y, 0.14, DEPTH.hills - 1).setScale(size);
    }
  }

  if (backdrop === 'cave') {
    draw(`bg-roof-${id}`, W, 150, (ctx) => drawRoof(ctx, theme.hillFar));
    for (let x = 0; x < scrollX * 0.22 + W; x += W) {
      place(`bg-roof-${id}`, x, 0, 0.22, DEPTH.hills + 1);
    }
    return;
  }

  draw(`bg-cloud-${id}`, 170, 60, (ctx) => paintCloud(ctx, 2, 4, 1, theme.cloud));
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
    const size = 0.7 + rand() * 0.7;
    const y = tall - height(x) + 6;
    if (layer.props === 'pines') pine(ctx, x, y, size, layer.flora);
    else drawCrystal(ctx, x, y, size);
  }
}

function drawCrystal(ctx: Ctx, x: number, y: number, size: number): void {
  const spike = (cx: number, half: number, tall: number, lean: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.lineTo(cx + lean, y - tall);
    ctx.lineTo(cx + half, y);
    ctx.closePath();
    ctx.fill();
  };
  spike(x, 8 * size, 46 * size, 5 * size);
  spike(x - 11 * size, 6 * size, 26 * size, -6 * size);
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
