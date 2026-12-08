import type { TilePoint } from '@/types';

export interface DroneLink {
  from: number;
  to: number;
  phase?: 'A' | 'B';
  bank?: string;
}

/** Maps each reachable waypoint to the first hop from the current waypoint. */
export function routeHops(
  start: number,
  links: readonly DroneLink[],
  isOpen: (link: DroneLink) => boolean,
): Map<number, number> {
  const hops = new Map([[start, start]]);
  const queue = [start];

  for (const node of queue) {
    for (const link of links) {
      const next = link.from === node ? link.to : link.to === node ? link.from : undefined;
      if (next === undefined || hops.has(next) || !isOpen(link)) continue;
      hops.set(next, node === start ? next : hops.get(node)!);
      queue.push(next);
    }
  }

  return hops;
}

export function nearestWaypoint(
  point: TilePoint,
  points: readonly TilePoint[],
  candidates: Iterable<number>,
): number {
  let closest = -1;
  let bestDistance = Infinity;
  for (const index of candidates) {
    const other = points[index];
    const distance = (other.x - point.x) ** 2 + (other.y - point.y) ** 2;
    if (distance >= bestDistance) continue;
    closest = index;
    bestDistance = distance;
  }
  return closest;
}
