import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  /** Run totals on entry to the current level. Restarting rolls back to these. */
  private entry = { coins: 0, score: 0 };

  startRun(levelId: string): void {
    this.reset();
    this.startLevel(levelId);
  }

  /**
   * Entering a new level keeps lives and totals. Re-entering the same level
   * (death or restart) rolls totals back, because its coins and enemies respawn.
   */
  startLevel(levelId: string): void {
    if (levelId === this.currentLevelId) {
      this.coins = this.entry.coins;
      this.score = this.entry.score;
    } else {
      this.currentLevelId = levelId;
      this.entry = { coins: this.coins, score: this.score };
    }
    this.levelCoins = 0;
  }

  /** Points earned in the current level only. */
  get levelScore(): number {
    return this.score - this.entry.score;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.entry = { coins: 0, score: 0 };
  }
}

export const gameState = new GameState();
