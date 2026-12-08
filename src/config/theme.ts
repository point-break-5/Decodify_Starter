import type { GroundPalette, Theme, ThemeName } from '@/types';

/** Outline colour shared by sprites, terrain and menus. */
export const INK = 0x1c1528;

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x8ed8f0,
    hillFar: 0xa5dfb8,
    hillNear: 0x86cfa0,
    cloud: 0xffffff,
    accent: 0x3f8f4a,
    sun: 0xffe27a,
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
  meadow: { turf: 0x58cf7c, soil: 0xd98e5b, mark: 0xb56c3f },
  dusk: { turf: 0xffc145, soil: 0x6b3a86, mark: 0x53296c },
  cave: { turf: 0x5fe3c3, soil: 0x7079c4, mark: 0x565fa8 },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
