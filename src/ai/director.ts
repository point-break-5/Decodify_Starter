import { ask, askJson, askLines } from './client';
import type { LevelDef, SpawnSpec, ThemeName } from '../types';

/**
 * The AI level director.
 *
 * The model decides which rooms appear, in what order, and how the level is
 * themed and narrated. The game decides what a room is. Every room below can
 * be cleared with a normal jump, so no reply can produce a broken level.
 */

export const AI_LEVEL_ID = 'AI';
const WAIT_MS = 9000;
const GROUND = 15;
const ROWS = 17;
const ROOM_WIDTH = 10;
const THEME_NAMES: ThemeName[] = ['meadow', 'dusk', 'cave'];

interface Room {
  /** Columns with no ground. */
  pit?: [from: number, to: number];
  /** Extra tiles as [column, row, character]. */
  tiles?: [number, number, string][];
  objects?: SpawnSpec[];
}

const coins = (y: number, ...columns: number[]): SpawnSpec[] =>
  columns.map((x) => ({ type: 'coin', x, y }));

export const ROOMS = {
  rest: { objects: coins(14, 3, 5, 7) },
  gap: { pit: [4, 6], objects: coins(12, 4, 5, 6) },
  island: {
    pit: [2, 8],
    tiles: [4, 5, 6].map((x): [number, number, string] => [x, 14, '=']),
    objects: coins(12, 4, 5, 6),
  },
  spikes: {
    tiles: [
      [4, 14, '^'],
      [5, 14, '^'],
    ],
    objects: coins(11, 4, 5),
  },
  walker: { objects: [{ type: 'enemy.walker', x: 6, y: 14 }, ...coins(14, 3, 8)] },
  spring: {
    tiles: [[2, 14, 'S'], ...[4, 5, 6, 7].map((x): [number, number, string] => [x, 9, '='])],
    objects: coins(8, 4, 5, 6, 7),
  },
  steps: {
    tiles: [
      [3, 14, '#'],
      [4, 14, '#'],
      [5, 14, '#'],
      [5, 13, '#'],
      [6, 14, '#'],
      [6, 13, '#'],
      [7, 14, '#'],
    ],
    objects: coins(12, 5, 6),
  },
  laser: {
    objects: [{ type: 'hazard.laser', x: 5, y: 11.5, length: 6 }, ...coins(14, 2, 8)],
  },
} satisfies Record<string, Room>;

export type RoomName = keyof typeof ROOMS;

export interface Recipe {
  name: string;
  theme: ThemeName;
  rooms: RoomName[];
  lines: string[];
}

/** How the last run went, so the next level can answer it. */
export interface RunReport {
  outcome: string;
  level: string;
  coins: number;
  lives: number;
}

let lastRun: RunReport | undefined;
export const reportRun = (report: RunReport): void => void (lastRun = report);

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= max;

export function isRecipe(value: unknown): value is Recipe {
  const recipe = value as Partial<Recipe> | null;
  return (
    typeof recipe === 'object' &&
    recipe !== null &&
    isText(recipe.name, 24) &&
    THEME_NAMES.includes(recipe.theme as ThemeName) &&
    Array.isArray(recipe.rooms) &&
    recipe.rooms.length >= 4 &&
    recipe.rooms.length <= 9 &&
    recipe.rooms.every((room) => typeof room === 'string' && Object.hasOwn(ROOMS, room)) &&
    Array.isArray(recipe.lines) &&
    recipe.lines.length > 0 &&
    recipe.lines.length <= 4 &&
    recipe.lines.every((line) => isText(line, 110))
  );
}

/** The built-in director, used whenever the model is slow, wrong or offline. */
export function localRecipe(random: () => number = Math.random): Recipe {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const struggling = lastRun?.outcome === 'gameover';
  const pool: RoomName[] = struggling
    ? ['rest', 'gap', 'spring', 'steps', 'walker']
    : ['gap', 'island', 'spikes', 'walker', 'spring', 'steps', 'laser'];
  const rooms: RoomName[] = [];
  while (rooms.length < (struggling ? 5 : 7)) {
    const room = pick(pool);
    if (room !== rooms[rooms.length - 1]) rooms.push(room);
  }
  return {
    name: `${pick(['Copper', 'Echo', 'Static', 'Lantern', 'Relay'])} ${pick(['Run', 'Hollow', 'Drift', 'Loop'])}`,
    theme: pick(THEME_NAMES),
    rooms,
    lines: struggling
      ? ['I built you an easier route. Take your time.', 'Springs launch you. Steer in the air.']
      : ['Fresh route, just for you.', 'Watch the emitters. They flash before they fire.'],
  };
}

export function buildLevel(recipe: Recipe): LevelDef {
  const start = 8;
  const width = start + recipe.rooms.length * ROOM_WIDTH + 10;
  const map = Array.from({ length: ROWS }, (_, y) =>
    Array<string>(width).fill(y >= GROUND ? '#' : '.'),
  );
  const objects: SpawnSpec[] = [
    { type: 'npc.keeper', x: 5, y: 14, name: 'Bit', lines: recipe.lines },
    { type: 'goal', x: width - 5, y: 14 },
  ];
  recipe.rooms.forEach((name, i) => {
    const room: Room = ROOMS[name];
    const left = start + i * ROOM_WIDTH;
    if (room.pit) {
      for (let x = room.pit[0]; x <= room.pit[1]; x++) {
        for (let y = GROUND; y < ROWS; y++) map[y][left + x] = '.';
      }
    }
    for (const [x, y, char] of room.tiles ?? []) map[y][left + x] = char;
    for (const object of room.objects ?? []) objects.push({ ...object, x: left + object.x });
  });
  return {
    id: AI_LEVEL_ID,
    world: 2,
    name: recipe.name,
    theme: recipe.theme,
    playerStart: { x: 2, y: 13 },
    legend: { '#': 'solid', '=': 'platform', '^': 'spike', S: 'spring' },
    hint: `Bit says: ${recipe.lines[0]}`,
    map: map.map((row) => row.join('')),
    objects,
  };
}

const withDeadline = <T>(work: Promise<T | null>): Promise<T | null> =>
  Promise.race([work, new Promise<null>((resolve) => setTimeout(resolve, WAIT_MS, null))]);

/** Always resolves with a playable level. `byAi` says who designed it. */
export async function directLevel(): Promise<{ level: LevelDef; byAi: boolean }> {
  const history = lastRun
    ? `Last run: ${lastRun.outcome} on "${lastRun.level}", ${lastRun.coins} coins, ${lastRun.lives} lives left.`
    : 'This is their first run.';
  const recipe = await withDeadline(
    askJson(
      `Design a level for the platformer Decodify. ${history}
If they got a game over, make it gentler; if they did well, make it harder.
Rooms, easy to hard: rest, spring, gap, steps, walker, spikes, island, laser.
Reply as {"name": string up to 22 characters, "theme": "meadow"|"dusk"|"cave", "rooms": 5 to 8 room names with no room twice in a row, "lines": 3 sentences of up to 12 words spoken by Bit, a witty robot guide, about these rooms}.
Variety seed: ${Math.floor(Math.random() * 1e6)}`,
      isRecipe,
      { temperature: 1 },
    ),
  );
  return { level: buildLevel(recipe ?? localRecipe()), byAi: recipe !== null };
}

/** Fresh lines for a character, or null to keep the authored ones. */
export async function directDialogue(name: string, level: string): Promise<string[] | null> {
  const lines = await withDeadline(
    askLines(
      `You are ${name}, a friendly robot in "${level}", a level of the platformer Decodify with springs, walkers and a moving platform. Write three lines of at most 12 words each: a greeting, a useful tip, a joke. No quotes or numbering.`,
    ),
  );
  const usable = lines?.filter((line) => line.length <= 110).slice(0, 3);
  return usable && usable.length > 0 ? usable : null;
}

const TIPS = [
  'Hold jump for height. Tap it for a short hop.',
  'You can still jump just after leaving a ledge.',
  'Emitters flash before a laser fires. Wait for dark.',
  'Press S to drop through phase platforms.',
];

export const localTip = (): string => TIPS[Math.floor(Math.random() * TIPS.length)];

/** One coaching line about the run that just ended, or null. */
export async function directTip(report: RunReport): Promise<string | null> {
  const tip = await withDeadline(
    ask(
      `You are Bit, a witty robot coach in the platformer Decodify. The player just had a ${report.outcome} on "${report.level}" with ${report.coins} coins. Controls: A/D move, Space jump (hold for height), S drops through platforms. Reply with one encouraging tip of at most 12 words. No quotes.`,
    ),
  );
  return tip && tip.length <= 90 ? tip : null;
}
