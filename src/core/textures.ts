import type Phaser from 'phaser';
import { GAME, PLATFORM_DECK } from '@/config/game';
import { INK } from '@/config/theme';
import { addStripFrames, circle, css, makeCanvas, rounded, type Ctx } from '@/core/canvasTexture';
import { starCoin } from '@/core/scenery';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  /** The same hero for menus: far more detail, and a finer outline. */
  heroLarge: 'hero-large',
  walker: 'walker',
  npc: 'npc',
  drone: 'drone',
  bit: 'bit',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileOneway: 'tile-oneway',
  lock: 'lock',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

/**
 * Wrap a drawing in a solid ink outline by stamping its silhouette around
 * itself. Leave about 2 px of margin in the art for the line to fit.
 */
export function inked(
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
  line = 1.8,
  scale: number = GAME.ART_SCALE,
): (ctx: Ctx) => void {
  return (ctx) => {
    const layer = (paint: (layerCtx: Ctx) => void) => {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const layerCtx = canvas.getContext('2d')!;
      layerCtx.scale(scale, scale);
      paint(layerCtx);
      return canvas;
    };
    const art = layer(draw);
    const silhouette = layer((c) => {
      c.drawImage(art, 0, 0, width, height);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = css(INK);
      c.fillRect(0, 0, width, height);
    });
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      ctx.drawImage(silhouette, Math.cos(angle) * line, Math.sin(angle) * line, width, height);
    }
    ctx.drawImage(art, 0, 0, width, height);
  };
}

/* ------------------------------------------------------------------ tiles */

function drawOneway(ctx: Ctx): void {
  const top = PLATFORM_DECK.top * GAME.TILE_SIZE;
  const height = PLATFORM_DECK.height * GAME.TILE_SIZE;
  ctx.fillStyle = css(INK);
  ctx.fillRect(0, top, 32, height);
  ctx.fillStyle = '#d9924e';
  ctx.fillRect(0, top + 2, 32, height - 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = css(INK);
  ctx.fillStyle = '#ff5d4a';
  for (const x of [0, 16]) {
    ctx.beginPath();
    ctx.moveTo(x + 1, 33);
    ctx.lineTo(x + 8, 13);
    ctx.lineTo(x + 15, 33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.fillStyle = '#8d8499';
  ctx.fillRect(5, 27, 22, 5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(10, 26);
  ctx.lineTo(22, 23);
  ctx.lineTo(10, 20);
  ctx.lineTo(22, 17);
  ctx.stroke();
  ctx.fillStyle = '#ff5d4a';
  rounded(ctx, 4, 10, 24, 7, 3);
  ctx.fill();
}

function drawPlatform(ctx: Ctx): void {
  ctx.fillStyle = '#d9924e';
  ctx.strokeStyle = css(INK);
  ctx.lineWidth = 2.5;
  rounded(ctx, 1.25, 4.25, 93.5, 15.5, 4);
  ctx.fill();
  ctx.stroke();
  // Arrows on the deck say "this one moves".
  ctx.fillStyle = css(INK);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(48 + side * 34, 12);
    ctx.lineTo(48 + side * 26, 8);
    ctx.lineTo(48 + side * 26, 16);
    ctx.closePath();
    ctx.fill();
  }
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  starCoin(ctx, 12, 12, 9.8);
}

function drawLock(ctx: Ctx): void {
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(7.6, 13);
  ctx.lineTo(7.6, 9);
  ctx.arc(12, 9, 4.4, Math.PI, 0);
  ctx.lineTo(16.4, 13);
  ctx.stroke();
  ctx.fillStyle = '#ffc92e';
  rounded(ctx, 5, 11.5, 14, 9.5, 2);
  ctx.fill();
  ctx.fillStyle = css(INK);
  circle(ctx, 12, 16, 1.8);
  ctx.fill();
}

function drawGoal(ctx: Ctx): void {
  ctx.fillStyle = '#c98445';
  rounded(ctx, 5, 4, 5, 96, 2.5);
  ctx.fill();
  ctx.fillStyle = '#46b83a';
  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(30, 8);
  ctx.lineTo(27, 16);
  ctx.lineTo(30, 25);
  ctx.lineTo(10, 25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(14.5, 15.5);
  ctx.lineTo(18, 19);
  ctx.lineTo(24, 12);
  ctx.stroke();
}

/** Bit, the companion: a round floating robot with a propeller. */
function drawBit(ctx: Ctx): void {
  ctx.fillStyle = '#ffc21f';
  rounded(ctx, 5, 2.5, 16, 2.6, 1.3);
  ctx.fill();
  ctx.fillStyle = '#4a5a6c';
  ctx.fillRect(12, 4, 2, 4);
  ctx.fillStyle = '#dff6ff';
  circle(ctx, 13, 15, 8);
  ctx.fill();
  ctx.fillStyle = '#9fd0e6';
  ctx.beginPath();
  ctx.arc(13, 15, 8, 0.35, Math.PI - 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0f2233';
  rounded(ctx, 8, 11, 12, 6.6, 3.2);
  ctx.fill();
  ctx.fillStyle = '#ffd451';
  for (const x of [12, 16.6]) {
    circle(ctx, x, 14.2, 1.5);
    ctx.fill();
  }
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#ff5d73';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#8f2440';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

/** Suit colours for the hero. The first is the default. */
export const HERO_SKINS = [
  {
    name: 'Cobalt',
    suit: '#2f5be0',
    light: '#5b8bff',
    scarf: '#ffc21f',
    tail: '#e69a00',
    boot: '#ffc21f',
  },
  {
    name: 'Violet',
    suit: '#7a35c9',
    light: '#a463ee',
    scarf: '#4fe3c1',
    tail: '#22b394',
    boot: '#4fe3c1',
  },
  {
    name: 'Ruby',
    suit: '#c22746',
    light: '#ee5470',
    scarf: '#fff3d6',
    tail: '#d9c69c',
    boot: '#3a4656',
  },
  {
    name: 'Workshop',
    suit: '#1f9a8c',
    light: '#2fc2ae',
    scarf: '#ff7a1f',
    tail: '#e85f0c',
    boot: '#ff9a2e',
  },
] as const;

let skin: (typeof HERO_SKINS)[number] = HERO_SKINS[0];

/** Repaint both hero sheets in place, so every sprite using them follows. */
export function setHeroSkin(scene: Phaser.Scene, index: number): void {
  skin = HERO_SKINS[index] ?? HERO_SKINS[0];
  const width = HERO_FRAME_SIZE * HERO_FRAME_COUNT;
  for (const [key, line, scale] of [
    [TEX.hero, 1.8, GAME.ART_SCALE],
    [TEX.heroLarge, 0.9, 12],
  ] as const) {
    const texture = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, width + 1, HERO_FRAME_SIZE);
    inked(width, HERO_FRAME_SIZE, drawHero, line, scale)(ctx);
    texture.refresh();
  }
}

function drawHero(ctx: Ctx): void {
  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    const fill = (color: string, x: number, y: number, w: number, h: number, r: number) => {
      ctx.fillStyle = color;
      rounded(ctx, ox + x, y + bob, w, h, r);
      ctx.fill();
    };

    // boots
    for (const [off, foot] of [
      [offA, footA],
      [offB, footB],
    ]) {
      ctx.fillStyle = skin.boot;
      rounded(ctx, ox + 16 + off, foot, 7, 4, 2);
      ctx.fill();
      ctx.fillStyle = '#3a4656';
      ctx.fillRect(ox + 16.5 + off, foot - 1, 5, 2);
    }

    // overalls and tool belt
    fill(skin.suit, 10, 17, 13, 9.5, 3.5);
    fill(skin.light, 10.5, 17, 7, 6, 2.5);
    fill('#b9631f', 10, 22.4, 13, 2.2, 0.8);
    fill('#ffc21f', 15.4, 22, 2.6, 3, 0.8);

    // arms, with a raised back arm while jumping
    const raised = index === 5;
    fill('#dfe7ee', 6.6, raised ? 12 : 18, 3.6, 5, 1.8);
    fill('#3a4656', 6.4, raised ? 9.6 : 21.6, 4, 3.4, 1.7);
    fill('#dfe7ee', 22.6, 18, 3.6, 4.6, 1.8);
    fill('#3a4656', 22.6, 21.4, 4, 3.4, 1.7);

    // scarf, tail streaming behind
    fill(skin.scarf, 9.5, 15.6, 14, 3.4, 1.6);
    fill(skin.tail, 4.6, hurt || index === 6 ? 13.6 : 16.2, 6, 2.6, 1.2);

    // helmet with an orange crest
    fill('#f7efe0', 7.4, 3, 18, 13.6, 6);
    fill('#d8cdbb', 8.4, 13.4, 16, 3.2, 1.6);
    fill(skin.light, 9, 2.6, 13.6, 4.4, 2.2);

    // goggles pushed up on the brow
    for (const x of [14.8, 20.6]) {
      ctx.fillStyle = '#4a5a6c';
      circle(ctx, ox + x, 5.2 + bob, 2.8);
      ctx.fill();
      ctx.fillStyle = '#a9ecff';
      circle(ctx, ox + x, 5.2 + bob, 1.7);
      ctx.fill();
    }

    // visor and headset
    fill('#0f2233', 11.8, 8, 13, 7, 3);
    ctx.fillStyle = '#4a5a6c';
    circle(ctx, ox + 9, 11.2 + bob, 3.1);
    ctx.fill();
    ctx.fillStyle = '#4ff0e0';
    circle(ctx, ox + 9, 11.2 + bob, 1.6);
    ctx.fill();

    // eyes: happy arcs, or crosses when hurt
    ctx.strokeStyle = hurt ? '#ff7a6b' : '#5ff5ea';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (const x of [15.6, 21]) {
      const y = 11.6 + bob;
      ctx.beginPath();
      if (hurt) {
        ctx.moveTo(ox + x - 1.3, y - 1.3);
        ctx.lineTo(ox + x + 1.3, y + 1.3);
        ctx.moveTo(ox + x + 1.3, y - 1.3);
        ctx.lineTo(ox + x - 1.3, y + 1.3);
      } else {
        ctx.arc(ox + x, y + 0.6, 1.5, Math.PI, 0);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.lock, 24, 24, inked(24, 24, drawLock));
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, inked(32, 32, drawSpring));
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.bit, 26, 26, inked(26, 26, drawBit, 1.4));
  makeCanvas(scene, TEX.coin, 24, 24, inked(24, 24, drawCoin));
  makeCanvas(scene, TEX.goal, 32, 96, inked(32, 96, drawGoal));
  makeCanvas(scene, TEX.npc, 32, 32, inked(32, 32, drawNpc));
  makeCanvas(scene, TEX.walker, 64, 32, inked(64, 32, drawWalker));
  const drone = inked(32, 32, (ctx) => {
    ctx.fillStyle = '#142336';
    ctx.fillRect(3, 9, 26, 14);
    ctx.fillStyle = '#a5b8d3';
    ctx.fillRect(8, 10, 16, 12);
    ctx.fillRect(1, 7, 7, 4);
    ctx.fillRect(24, 7, 7, 4);
    ctx.fillStyle = '#293e58';
    ctx.fillRect(11, 12, 12, 8);
    ctx.fillStyle = '#fff2cf';
    ctx.fillRect(15, 14, 6, 4);
    ctx.fillStyle = '#59cce6';
    ctx.fillRect(5, 22, 4, 3);
    ctx.fillRect(23, 22, 4, 3);
  });
  makeCanvas(scene, TEX.drone, 32, 32, drone);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  const heroWidth = HERO_FRAME_SIZE * HERO_FRAME_COUNT;
  const hero = inked(heroWidth, HERO_FRAME_SIZE, drawHero);
  makeCanvas(scene, TEX.hero, heroWidth, HERO_FRAME_SIZE, hero);
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  const heroLarge = inked(heroWidth, HERO_FRAME_SIZE, drawHero, 0.9, 12);
  makeCanvas(scene, TEX.heroLarge, heroWidth, HERO_FRAME_SIZE, heroLarge, 12);
  addStripFrames(scene, TEX.heroLarge, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}
