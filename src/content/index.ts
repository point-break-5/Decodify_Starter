import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { Laser } from '@/entities/Laser';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { RelayCore } from '@/entities/RelayCore';
import Phaser from 'phaser';
import { PursuitDrone } from '@/entities/PursuitDrone';
import type { DroneLink } from '@/systems/droneRoute';
import type { TilePoint } from '@/types';
import { Npc } from '@/entities/Npc';
import { PhasePlatform } from '@/entities/PhasePlatform';
import { PhaseSwitch } from '@/entities/PhaseSwitch';
import { Walker } from '@/entities/enemies/Walker';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('relay.core', (scene, spec) => new RelayCore(scene, spec.x, spec.y));

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

registerEntity('platform.phase', (scene, spec) => {
  return new PhasePlatform(scene, spec.x, spec.y, spec.phase === 'B' ? 'B' : 'A');
});

registerEntity('switch.phase', (scene, spec) => {
  return new PhaseSwitch(scene, spec.x, spec.y, spec.phase === 'B' ? 'B' : 'A');
});

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import Phaser from 'phaser';
import { PursuitDrone } from '@/entities/PursuitDrone';
import type { DroneLink } from '@/systems/droneRoute';
import type { TilePoint } from '@/types';
import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.

registerEntity(
  'hazard.laser',
  (scene, spec) =>
    new Laser(
      scene,
      spec.x,
      spec.y,
      Number(spec.length ?? 4) * scene.level.tileSize,
      spec.axis !== 'horizontal',
      Number(spec.offset ?? 0),
      String(spec.bank ?? ''),
    ),
);

registerEntity('enemy.drone', (scene, spec) => {
  const rawPoints = (spec.waypoints ?? []) as TilePoint[];
  const rawLinks = (spec.links ?? []) as DroneLink[];
  const points = rawPoints.map(({ x, y }) => scene.level.tileToWorld(x, y));
  const links = rawLinks.filter(({ from, to }) => points[from] && points[to]);
  const hideouts = (spec.refuges ?? []) as {
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  const tileSize = scene.level.tileSize;
  const refuges = hideouts.map(
    ({ x, y, width, height }) =>
      new Phaser.Geom.Rectangle(x * tileSize, y * tileSize, width * tileSize, height * tileSize),
  );
  return new PursuitDrone(scene, spec.x, spec.y, points, links, refuges);
});
