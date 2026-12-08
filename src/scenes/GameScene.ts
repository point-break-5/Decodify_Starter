import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground, createPitShade } from '@/core/background';
import { bus } from '@/core/EventBus';
import { prefersReducedMotion, shake } from '@/core/rendering';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import { PHASE_COLORS, type Phase } from '@/entities/PhasePlatform';
import type { PhaseSwitch } from '@/entities/PhaseSwitch';
import { CORE_COLOR, type RelayCore } from '@/entities/RelayCore';
import { PLAYER_EVENT, type Player } from '@/entities/Player';
import type { PursuitDrone } from '@/entities/PursuitDrone';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { UI, onPress, poster, bindMute, playCue } from '@/ui/kit';
import { AI_LEVEL_ID, directDialogue } from '@/ai/director';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  cores: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  enemies: Phaser.Physics.Arcade.Group;
  pursuers: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  phaseSwitches: Phaser.Physics.Arcade.StaticGroup;
}

/** How far the camera leads the player, in px. */
const LOOK_AHEAD = 70;

interface GameSceneData {
  levelId?: string;
  checkpoint?: CheckpointProgress;
}

interface CheckpointProgress {
  x: number;
  y: number;
  phase: Phase;
  coins: number;
  levelCoins: number;
  score: number;
  collectedCoins: ReadonlySet<number>;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  phase: Phase = 'A';

  private finished = false;
  private coreTotal = 0;
  private checkpoint?: CheckpointProgress;
  private collectedCoins = new Set<number>();
  private dying = false;
  /** One-way platforms are ignored until this time (Down or S). */
  private dropUntil = 0;
  private streak = 0;
  private lastCoinAt = -1000;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.dropUntil = 0;
    this.streak = 0;
    this.lastCoinAt = -1000;
    this.checkpoint = data.checkpoint;
    this.phase = this.checkpoint?.phase ?? 'A';
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    this.collectedCoins = new Set(this.checkpoint?.collectedCoins);
    if (this.checkpoint) {
      gameState.coins = this.checkpoint.coins;
      gameState.levelCoins = this.checkpoint.levelCoins;
      gameState.score = this.checkpoint.score;
    }
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    this.cameras.main.setZoom(GAME.RENDER_SCALE);
    const theme = resolveTheme(def.theme);
    this.groups = {
      cores: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      pursuers: this.physics.add.group({ allowGravity: false }),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      phaseSwitches: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def, this.collectedCoins);
    createBackground(this, theme, this.level.widthPx, this.level.heightPx);
    createPitShade(this, this.level.widthPx, this.level.heightPx);
    this.level.build();
    this.coreTotal = this.groups.cores.getLength();
    this.refreshCoreProgress();

    const spawn = this.checkpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    for (const child of this.groups.checkpoints.getChildren()) {
      const marker = child as Checkpoint;
      if (this.checkpoint && marker.x === this.checkpoint.x && marker.y === this.checkpoint.y) {
        marker.activate();
      }
    }
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();
    this.setupDust();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();
    bindMute(this);
    this.refreshDialogue();

    // Losing focus drops held keys, so pause rather than leave the hero exposed.
    const pauseOnBlur = () => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.BLUR, pauseOnBlur);

    this.events.once('shutdown', () => {
      this.game.events.off(Phaser.Core.Events.BLUR, pauseOnBlur);
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    if (input.down) this.dropUntil = time + 180;
    this.player.update(time, delta);
    this.carryRiders();
    this.leadCamera(delta);

    if (this.player.y > this.level.heightPx + 48) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, cam.displayHeight));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(60, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  /** Ease the view toward where the player is heading. */
  private leadCamera(delta: number): void {
    if (Math.abs(this.player.body.velocity.x) < 60) return;
    const offset = this.cameras.main.followOffset;
    const target = -this.player.direction * LOOK_AHEAD;
    offset.x += (target - offset.x) * Math.min(1, delta / 450);
  }

  private setupDust(): void {
    this.player.on(PLAYER_EVENT.jump, () => this.dust(4));
    this.player.on(PLAYER_EVENT.land, (speed: number) => {
      if (speed > 250) this.dust(speed > 600 ? 10 : 6);
    });
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => this.time.now >= this.dropUntil,
    );
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies, (a, b) => {
      (a as Enemy).bump(b as Enemy);
      (b as Enemy).bump(a as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, marker) => {
      this.activateCheckpoint(marker as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.cores, (_p, object) => {
      if (this.finished || this.dying) return;
      const core = object as RelayCore;
      this.burst(core.x, core.y, CORE_COLOR, 12);
      core.destroy();
      gameState.addScore(100);
      this.refreshCoreProgress();
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.pursuers, (_p, enemy) => {
      const drone = enemy as PursuitDrone;
      if (this.hurtPlayer(drone.x)) drone.stagger();
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    this.physics.add.overlap(this.player, this.groups.phaseSwitches, (_p, object) => {
      const pad = object as PhaseSwitch;
      if (this.finished || this.dying || this.phase === pad.phase) return;
      this.phase = pad.phase;
      this.events.emit('phasechanged', this.phase);
      this.burst(pad.x, pad.y, PHASE_COLORS[this.phase], 10);
      bus.emit('toast', { text: `Phase ${this.phase} platforms are solid` });
      const cue = `phase-${this.phase}`;
      if (this.cache.audio.exists(cue)) this.sound.play(cue, { volume: 0.5 });
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        if (this.groups.cores.getLength() === 0) this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    onPress(this, ['ESC', 'P'], () => this.pauseGame());
    onPress(this, ['R'], () => {
      // Not while dying: that would dodge game over on the last life.
      if (!this.finished && !this.dying) this.scene.restart({ levelId: this.levelDef.id });
    });
    onPress(this, ['BACKTICK'], () => {
      // The HUD is not zoomed, so the panel always fits the screen there.
      this.tuning ??= new TuningPanel(this.scene.get(SCENES.HUD));
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  get checkpointActive(): boolean {
    return this.checkpoint !== undefined;
  }

  private activateCheckpoint(marker: Checkpoint): void {
    if (this.finished || this.dying) return;
    if (this.checkpoint?.x === marker.x && this.checkpoint.y === marker.y) return;
    this.checkpoint = {
      x: marker.x,
      y: marker.y,
      phase: this.phase,
      coins: gameState.coins,
      levelCoins: gameState.levelCoins,
      score: gameState.score,
      collectedCoins: new Set(this.collectedCoins),
    };
    marker.activate();
    bus.emit('toast', { text: 'Checkpoint active' });
  }

  private refreshCoreProgress(): void {
    if (this.coreTotal === 0) return;
    const remaining = this.groups.cores.getLength();
    this.level.goal?.setLocked(remaining);
    bus.emit('cores:changed', { collected: this.coreTotal - remaining, total: this.coreTotal });
  }

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    const index = coin.getData('spawnIndex');
    if (typeof index === 'number') this.collectedCoins.add(index);
    gameState.addCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
    // Coins taken in quick succession climb the scale.
    this.streak = this.time.now - this.lastCoinAt < 900 ? Math.min(this.streak + 1, 8) : 0;
    this.lastCoinAt = this.time.now;
    playCue(this, 'coin', 0.3, 1 + this.streak * 0.07);
    if (this.streak >= 2) this.floatText(coin.x, coin.y - 14, `x${this.streak + 1}`);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.dying) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0xff5d73, 8);
      this.floatText(enemy.x, enemy.y - 14, `+${enemy.points}`);
      shake(this, 70, 0.0035);
      playCue(this, 'stomp', 0.5);
      return;
    }

    this.hurtPlayer(enemy.x);
  }

  private hurtPlayer(fromX: number): boolean {
    if (this.finished || this.dying || !this.player.hurt(fromX, this.time.now)) return false;
    this.burst(this.player.x, this.player.y, 0xff6b6b, 5);
    playCue(this, 'hurt');
    if (!gameState.loseLife()) this.startDeath(false);
    return true;
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.startDeath(gameState.loseLife());
  }

  private startDeath(alive: boolean): void {
    this.dying = true;
    this.player.kill();
    playCue(this, 'hurt');
    shake(this, 140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, checkpoint: this.checkpoint });
      else this.finishRun('gameover');
    });
  }

  /** Ask for new lines in the background. The authored ones stay if it fails. */
  private refreshDialogue(): void {
    if (this.levelDef.id === AI_LEVEL_ID) return;
    const npc = this.groups.npcs.getChildren()[0] as Npc | undefined;
    if (!npc) return;
    void directDialogue(npc.npcName, this.levelDef.name).then((lines) => {
      if (lines && npc.active) npc.setLines(lines);
    });
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    playCue(this, 'win');
    // Every AI level is different, so a best score would mean nothing.
    if (this.levelDef.id !== AI_LEVEL_ID) {
      save.recordBest(this.levelDef.id, {
        coins: gameState.levelCoins,
        score: gameState.levelScore,
      });
    }

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    if (!prefersReducedMotion()) this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      levelCoins: gameState.levelCoins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  pauseGame(): void {
    if (this.finished || this.dying || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private dust(quantity: number): void {
    this.burst(this.player.x, this.player.body.bottom, 0xe9e2d2, quantity, 70);
  }

  private floatText(x: number, y: number, text: string): void {
    const popup = poster(this, x - 18, y, text, 20, UI.yellow).setDepth(DEPTH.effects);
    this.tweens.add({
      targets: popup,
      y: y - 34,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number, speed = 190): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: speed / 3, max: speed },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
