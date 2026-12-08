import { describe, expect, it } from 'vitest';
import { laserState } from '../../src/systems/laserCycle';

describe('laser clock', () => {
  it('keeps a laser off for three seconds including its warning', () => {
    expect([0, 2999, 3000, 5499, 5500, 5999, 6000].map((time) => laserState(time))).toEqual([
      'active',
      'active',
      'idle',
      'idle',
      'warning',
      'warning',
      'active',
    ]);
  });

  it('staggers adjacent banks without changing the cycle duration', () => {
    expect(laserState(0, 3000)).toBe('idle');
    expect(laserState(3000, 3000)).toBe('active');
  });
});
