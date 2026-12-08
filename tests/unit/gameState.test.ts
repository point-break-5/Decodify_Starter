import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '../../src/systems/GameState';

describe('GameState', () => {
  beforeEach(() => gameState.startRun('1-1'));

  it('rolls coins and score back when a level restarts', () => {
    gameState.addCoin();
    gameState.addScore(100);
    gameState.loseLife();

    gameState.startLevel('1-1');

    expect(gameState).toMatchObject({ coins: 0, score: 0, levelCoins: 0, lives: 2 });
  });

  it('carries totals into the next level and restarts from there', () => {
    gameState.addCoin();
    gameState.startLevel('1-2');
    gameState.addCoin();
    expect(gameState).toMatchObject({ coins: 2, score: 20, levelCoins: 1, levelScore: 10 });

    gameState.startLevel('1-2');
    expect(gameState).toMatchObject({ coins: 1, score: 10, levelCoins: 0, levelScore: 0 });
  });

  it('starts a fresh run even on the same level', () => {
    gameState.addCoin();
    gameState.startLevel('1-2');
    gameState.startRun('1-2');
    expect(gameState).toMatchObject({ coins: 0, score: 0, lives: 3 });
  });
});
