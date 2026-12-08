import { describe, expect, it } from 'vitest';
import { ROOMS, buildLevel, isRecipe, localRecipe, type RoomName } from '../../src/ai/director';
import { seededRandom } from '../../src/utils/math';
import { validateLevel } from '../../src/utils/validateLevel';

describe('AI level director', () => {
  it('builds a valid level from every room', () => {
    const rooms = Object.keys(ROOMS) as RoomName[];
    const level = buildLevel({ name: 'All', theme: 'cave', rooms, lines: ['Hi.'] });
    expect(validateLevel(level)).toEqual({ errors: [], warnings: [] });
  });

  it('always has a valid offline recipe', () => {
    const random = seededRandom(7);
    for (let i = 0; i < 50; i++) {
      const recipe = localRecipe(random);
      expect(isRecipe(recipe)).toBe(true);
      expect(validateLevel(buildLevel(recipe)).errors).toEqual([]);
    }
  });

  it('rejects replies that do not fit the recipe', () => {
    const good = {
      name: 'Ok',
      theme: 'dusk',
      rooms: ['gap', 'rest', 'gap', 'rest'],
      lines: ['Go.'],
    };
    expect(isRecipe(good)).toBe(true);
    for (const bad of [
      null,
      'text',
      [],
      { ...good, rooms: ['gap', 'lava', 'gap', 'rest'] },
      { ...good, rooms: ['gap', 'toString', 'gap', 'rest'] },
      { ...good, theme: 'space' },
      { ...good, lines: ['x'.repeat(200)] },
      { ...good, name: 5 },
    ]) {
      expect(isRecipe(bad)).toBe(false);
    }
  });
});
