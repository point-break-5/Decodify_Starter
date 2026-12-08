import { describe, expect, it } from 'vitest';
import { fitMission, isPlan, isStuck, localPlan, readFacts } from '../../src/ai/companion';
import { WORLDS } from '../../src/levels/worlds';

const levels = WORLDS.flatMap((world) => world.levels);
const facts = { name: 'T', coins: 10, walkers: 2, lasers: 0, phases: 0, drone: false };

describe('Bit', () => {
  it('has a valid offline plan with a possible mission for every level', () => {
    for (const level of levels) {
      const known = readFacts(level);
      const plan = localPlan(known);
      expect(isPlan(plan)).toBe(true);
      expect(plan.mission.count).toBeGreaterThan(0);
      expect(plan.mission.count).toBeLessThanOrEqual(
        plan.mission.kind === 'stomps' ? known.walkers : known.coins,
      );
    }
  });

  it('clamps missions to what the level contains', () => {
    expect(fitMission({ kind: 'stomps', count: 99 }, facts)).toEqual({ kind: 'stomps', count: 2 });
    expect(fitMission({ kind: 'stomps', count: 3 }, { ...facts, walkers: 0 }).kind).toBe('coins');
    expect(fitMission({ kind: 'coins', count: 500 }, facts)).toEqual({ kind: 'coins', count: 8 });
  });

  it('rejects malformed plans', () => {
    const plan = localPlan(facts);
    expect(isPlan({ ...plan, power: 'nuke' })).toBe(false);
    expect(isPlan({ ...plan, mission: null })).toBe(false);
    expect(isPlan({ ...plan, hello: 'x'.repeat(300) })).toBe(false);
    expect(isPlan(null)).toBe(false);
  });

  it('notices repeated deaths in one place', () => {
    expect(isStuck([100])).toBe(false);
    expect(isStuck([100, 900])).toBe(false);
    expect(isStuck([100, 900, 1000])).toBe(true);
  });
});
