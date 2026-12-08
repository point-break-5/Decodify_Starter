import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Laser } from '@/entities/Laser';
import { nearestWaypoint, routeHops, type DroneLink } from '@/systems/droneRoute';
import type { GameScene } from '@/scenes/GameScene';
import type { TilePoint } from '@/types';

const SPEED = 205;
const ALERT_MS = 1200;
const SEARCH_MS = 1100;
const EYE_COLORS = { patrol: 0x80d8ff, alert: 0xffd17d, chase: 0xff5877, search: 0xffa565 };

type DroneMode = keyof typeof EYE_COLORS;

export class PursuitDrone extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  mode: DroneMode = 'patrol';

  private display: Phaser.GameObjects.Graphics;
  private alertElapsed = 0;
  private searchElapsed = 0;
  private staggerRemaining = 0;
  private patrolTarget = 1;
  private node = 0;
  private hop?: number;
  private lastSeen?: TilePoint;

  constructor(
    private game: GameScene,
    x: number,
    y: number,
    private points: readonly TilePoint[],
    private links: readonly DroneLink[],
    private refuges: readonly Phaser.Geom.Rectangle[],
  ) {
    super(game, x, y, TEX.drone);
    game.add.existing(this);
    game.groups.pursuers.add(this);
    this.setDepth(DEPTH.enemies);
    this.body.setSize(20, 16).setOffset(6, 8);
    this.body.moves = false;
    this.body.enable = false;

    this.display = game.add.graphics().setDepth(DEPTH.enemies - 1);
    for (const refuge of refuges) {
      game.add
        .rectangle(refuge.centerX, refuge.centerY, refuge.width, refuge.height, 0x6ff2cb, 0.12)
        .setStrokeStyle(1, 0x6ff2cb, 0.8)
        .setDepth(DEPTH.items);
      game.add
        .text(refuge.centerX, refuge.top - 4, 'SHELTER', {
          fontFamily: GAME.FONT,
          resolution: GAME.TEXT_RESOLUTION,
          fontStyle: '700',
          fontSize: '12px',
          color: '#a6ffe4',
          backgroundColor: '#142335',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.items);
    }
    game.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.tick);
    this.once('destroy', () => {
      game.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.tick);
      this.display.destroy();
    });
  }

  stagger(): void {
    this.staggerRemaining = 1050;
    this.body.enable = false;
    this.setAlpha(0.65);
  }

  private tick = (_time: number, delta: number): void => {
    const player = this.game.player;
    if (!player?.body?.enable || player.dead) return;

    if (!this.game.checkpointActive) {
      const point = this.points[this.patrolTarget];
      if (point && this.flyTo(point, delta, 48)) this.patrolTarget = 1 - this.patrolTarget;
    } else if (this.alertElapsed < ALERT_MS) {
      if (this.mode !== 'alert') {
        this.mode = 'alert';
        bus.emit('toast', { text: 'Drone released. Use the laser breaks to stay ahead.' });
        if (this.game.cache.audio.exists('drone-alarm')) {
          this.game.sound.play('drone-alarm', { volume: 0.48 });
        }
      }
      this.alertElapsed += delta;
      this.lastSeen = { x: player.x, y: player.y };
      this.node = nearestWaypoint(this, this.points, [0, 1]);
    } else {
      this.staggerRemaining = Math.max(0, this.staggerRemaining - delta);
      this.body.enable = this.staggerRemaining === 0;
      if (this.body.enable) {
        this.setAlpha(1);
        this.follow(player, delta);
      }
    }

    this.drawSignal();
  };

  private follow(player: TilePoint, delta: number): void {
    const hidden = this.refuges.some((refuge) => refuge.contains(player.x, player.y));
    const visible =
      !hidden &&
      Phaser.Math.Distance.BetweenPoints(this, player) < 360 &&
      this.clearOfTerrain(this, player);
    this.mode = visible ? 'chase' : 'search';

    if (visible) {
      this.lastSeen = { x: player.x, y: player.y };
      this.searchElapsed = 0;
    } else {
      this.searchElapsed += delta;
      if (!hidden && this.searchElapsed >= SEARCH_MS) {
        // The checkpoint alarm reports a coarse sector when line of sight is lost.
        const sector = nearestWaypoint(player, this.points, this.points.keys());
        this.lastSeen = this.points[sector] ?? this.lastSeen;
        this.searchElapsed = 0;
      }
    }

    // Close-range intercepts make the drone a threat on shared landings.
    if (
      visible &&
      Phaser.Math.Distance.BetweenPoints(this, player) < 58 &&
      this.canFly(this, player)
    ) {
      this.flyTo(player, delta, SPEED);
      this.hop = undefined;
      const connected = [...this.points.keys()].filter((index) => {
        return this.clearOfTerrain(this, this.points[index], 8);
      });
      const closest = nearestWaypoint(this, this.points, connected);
      if (closest >= 0) this.node = closest;
      return;
    }

    if (!this.lastSeen || !this.points[this.node]) return;
    if (this.hop === undefined) {
      const anchor = this.points[this.node];
      if (Phaser.Math.Distance.BetweenPoints(this, anchor) > 1) {
        if (this.canFly(this, anchor)) this.flyTo(anchor, delta, SPEED);
        return;
      }

      const routes = routeHops(this.node, this.links, (link) => {
        const phaseOpen = !link.phase || link.phase === this.game.phase;
        const bankOpen = !link.bank || !this.lasers.some((laser) => laser.bank === link.bank);
        return phaseOpen && bankOpen && this.canFly(this.points[link.from], this.points[link.to]);
      });
      const destination = nearestWaypoint(this.lastSeen, this.points, routes.keys());
      const firstHop = routes.get(destination);
      if (firstHop !== undefined && firstHop !== this.node) this.hop = firstHop;
    }

    const next = this.hop ?? this.node;
    if (this.canFly(this, this.points[next]) && this.flyTo(this.points[next], delta, SPEED)) {
      this.node = next;
      this.hop = undefined;
    }
  }

  private get lasers(): Laser[] {
    return this.game.groups.hazards
      .getChildren()
      .filter((hazard): hazard is Laser => hazard instanceof Laser && hazard.body.enable);
  }

  private canFly(from: TilePoint, to: TilePoint): boolean {
    const line = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
    return (
      this.clearOfTerrain(from, to, 8) &&
      !this.lasers.some(({ body }) => {
        const bounds = new Phaser.Geom.Rectangle(
          body.x - 9,
          body.y - 8,
          body.width + 18,
          body.height + 16,
        );
        return Phaser.Geom.Intersects.LineToRectangle(line, bounds);
      })
    );
  }

  private clearOfTerrain(from: TilePoint, to: TilePoint, margin = 0): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let i = 0; i <= steps; i++) {
      const x = from.x + dx * (i / steps);
      const y = from.y + dy * (i / steps);
      if (this.game.level.isSolidAt(x, y)) return false;
      if (
        margin > 0 &&
        (this.game.level.isSolidAt(x - margin, y - margin) ||
          this.game.level.isSolidAt(x - margin, y + margin) ||
          this.game.level.isSolidAt(x + margin, y - margin) ||
          this.game.level.isSolidAt(x + margin, y + margin))
      )
        return false;
    }
    return true;
  }

  private flyTo(point: TilePoint, delta: number, speed: number): boolean {
    const dx = point.x - this.x;
    const dy = point.y - this.y;
    const distance = Math.hypot(dx, dy);
    const step = (Math.min(delta, 40) * speed) / 1000;
    if (distance <= step) {
      this.body.reset(point.x, point.y);
      return true;
    }
    if (Math.abs(dx) > 0.5) this.setFlipX(dx < 0);
    this.body.reset(this.x + (dx * step) / distance, this.y + (dy * step) / distance);
    return false;
  }

  private drawSignal(): void {
    const color = EYE_COLORS[this.mode];
    this.display.clear().setPosition(this.x, this.y);
    const direction = this.flipX ? -1 : 1;
    this.display.fillStyle(color, this.mode === 'chase' ? 0.24 : 0.13);
    this.display.fillTriangle(0, 0, direction * 95, -28, direction * 95, 28);
    this.display.fillStyle(color, 0.92);
    this.display.fillCircle(0, 0, 19);
  }
}
