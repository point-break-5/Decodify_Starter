import Phaser from 'phaser';
import { DEPTH, GAME, PLATFORM_DECK } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { groundTexture, plantTexture } from '@/core/tiles';
import { INK, THEMES } from '@/config/theme';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import type { LevelDef, ThemeName, TileKind } from '@/types';

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid tiles and platform runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
    private collectedCoins: ReadonlySet<number>,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    if (this.solidGrid.has(`${col},${row}`)) return true;
    const tileY = py / this.tileSize - row;
    return (
      this.kindAt(col, row) === 'platform' &&
      tileY >= PLATFORM_DECK.top &&
      tileY < PLATFORM_DECK.top + PLATFORM_DECK.height
    );
  }

  /** Is there a spike tile at this world position? */
  isSpikeAt(px: number, py: number): boolean {
    return this.kindAt(Math.floor(px / this.tileSize), Math.floor(py / this.tileSize)) === 'spike';
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            this.drawSolid(x, y, px, py);
            break;
          }
          case 'platform':
          case 'oneway':
            this.scene.add
              .image(px, py, TEX.tileOneway)
              .setDisplaySize(this.tileSize, this.tileSize)
              .setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /** One terrain tile: themed art, with an ink line wherever it is exposed. */
  private drawSolid(x: number, y: number, px: number, py: number): void {
    const name = this.def.theme;
    const theme: ThemeName = name && name in THEMES ? name : 'meadow';
    const open = (tx: number, ty: number) => this.kindAt(tx, ty) !== 'solid';
    // The map border is not an exposed edge: the world just stops there.
    const exposed = {
      top: open(x, y - 1),
      left: x > 0 && open(x - 1, y),
      right: x < this.widthTiles - 1 && open(x + 1, y),
      bottom: y < this.heightTiles - 1 && open(x, y + 1),
    };
    this.scene.add
      .image(px, py, groundTexture(this.scene, theme, exposed, x, y))
      .setDisplaySize(this.tileSize, this.tileSize)
      .setDepth(DEPTH.tiles);

    if (!exposed.top || y === 0 || this.kindAt(x, y - 1)) return;
    const plant = plantTexture(this.scene, theme, x, y);
    if (plant) {
      this.scene.add
        .image(px, py - this.tileSize / 2 + 1, plant)
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.tiles - 1);
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid');
      this.buildRunsInRow(y, 'platform');
      this.buildRunsInRow(y, 'oneway');
    }
  }

  private buildRunsInRow(y: number, kind: 'solid' | 'platform' | 'oneway'): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const height = kind === 'platform' ? this.tileSize * PLATFORM_DECK.height : this.tileSize;
      const top = this.tileSize * (y + (kind === 'platform' ? PLATFORM_DECK.top : 0));
      const cy = top + height / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, height, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (kind !== 'solid') {
        // Cap both ends of the deck, so the outline closes.
        const deckY = this.tileSize * (y + PLATFORM_DECK.top);
        for (const end of [cx - width / 2, cx + width / 2 - 2]) {
          this.scene.add
            .rectangle(end, deckY, 2, this.tileSize * PLATFORM_DECK.height, INK)
            .setOrigin(0)
            .setDepth(DEPTH.oneway);
        }
      }
      if (kind === 'oneway') {
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const [index, spec] of (this.def.objects ?? []).entries()) {
      if (spec.type === 'coin' && this.collectedCoins.has(index)) continue;
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);
      if (spec.type === 'coin') object.setData('spawnIndex', index);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}
