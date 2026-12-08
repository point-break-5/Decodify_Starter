import { describe, expect, it } from 'vitest';
import { nearestWaypoint, routeHops } from '../../src/systems/droneRoute';

describe('drone route selection', () => {
  const links = [
    { from: 0, to: 1, bank: 'laser' },
    { from: 1, to: 3 },
    { from: 0, to: 2, phase: 'B' as const },
    { from: 2, to: 3 },
  ];

  it('reroutes when a bank or phase closes a branch', () => {
    expect(routeHops(0, links, (link) => link.bank !== 'laser').get(3)).toBe(2);
    expect(routeHops(0, links, (link) => link.phase !== 'B').get(3)).toBe(1);
    expect(routeHops(0, links, (link) => !link.bank && !link.phase).has(3)).toBe(false);
  });

  it('chooses the nearest waypoint among reachable candidates', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 35, y: 30 },
    ];
    expect(nearestWaypoint({ x: 40, y: 1 }, points, [0, 2])).toBe(2);
  });
});
