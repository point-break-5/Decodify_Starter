import type { GroundPalette, Theme, ThemeName } from '@/types';

/** Outline colour shared by sprites, terrain and menus. */
export const INK = 0x12263b;

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x4cc0f2,
    hillFar: 0x82cf9c,
    hillNear: 0x93d67a,
    cloud: 0xffffff,
    accent: 0x3f8f4a,
    sun: 0xfff3b0,
  },
  cave: {
    sky: 0x2c2a52,
    hillFar: 0x3d3a6c,
    hillNear: 0x4a4782,
    cloud: 0x5a5796,
    accent: 0x8f7bd8,
    backdrop: 'cave',
  },
  dusk: {
    sky: 0xb7a0f2,
    hillFar: 0x9a80de,
    hillNear: 0x856ac9,
    cloud: 0xf7dcf2,
    accent: 0xe38f5c,
    sun: 0xffd0a6,
    backdrop: 'night',
  },
};

/** Terrain colours per theme. A theme without an entry uses the meadow ground. */
export const GROUND: Partial<Record<ThemeName, GroundPalette>> = {
  meadow: { turf: 0x7fce2c, soil: 0x9a8784, mark: 0x66555f },
  dusk: { turf: 0xf5ab36, soil: 0x7a5590, mark: 0x4b3163 },
  cave: { turf: 0x4fdcb9, soil: 0x6d7cba, mark: 0x444f86 },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
