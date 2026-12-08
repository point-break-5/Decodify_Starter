/** Global game configuration. Change these and the whole game follows. */

export const GAME = {
  /** Logical scene dimensions. The canvas is scaled to fit the window. */
  WIDTH: 960,
  HEIGHT: 540,
  /** Render pixels per logical unit. */
  RENDER_SCALE: 2,
  /** Rasterize glyphs above the canvas resolution for smoother curves. */
  TEXT_RESOLUTION: 4,
  /** Texture pixels per logical unit for generated art. */
  ART_SCALE: 4,
  /** Size of one tile, in pixels. */
  TILE_SIZE: 32,
  /** Physics steps per second. */
  FPS: 60,
  FONT: '"Nunito", system-ui, sans-serif',
  DISPLAY_FONT: '"Fredoka", "Nunito", system-ui, sans-serif',
  MONO: 'ui-monospace, "Cascadia Mono", Menlo, monospace',
} as const;

/** Visible deck bounds, as fractions of a tile. */
export const PLATFORM_DECK = { top: 6 / 32, height: 8 / 32 } as const;

/** Draw order. Higher numbers render on top. */
export const DEPTH = {
  background: -100,
  hills: -50,
  clouds: -40,
  tiles: 0,
  oneway: 1,
  hazards: 5,
  items: 10,
  platforms: 15,
  enemies: 20,
  npcs: 25,
  player: 30,
  effects: 40,
  hud: 100,
  overlay: 200,
} as const;

export const SCENES = {
  BOOT: 'Boot',
  PRELOAD: 'Preload',
  TITLE: 'Title',
  LEVEL_SELECT: 'LevelSelect',
  GAME: 'Game',
  HUD: 'Hud',
  PAUSE: 'Pause',
  RESULT: 'Result',
} as const;

export const SAVE_KEY = 'decodify.save.v1';
export const TUNING_KEY = 'decodify.tuning.v1';
