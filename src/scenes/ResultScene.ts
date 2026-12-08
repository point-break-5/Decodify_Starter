import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { PLAYER_SPEC, PORTRAIT_TEXTURE } from '@/content/player';
import { INK } from '@/config/theme';
import { AI_LEVEL_ID, directTip, localTip, reportRun } from '@/ai/director';
import { createMenuBackdrop } from '@/core/background';
import { configureScreenCamera } from '@/core/rendering';
import { coinTotal } from '@/data/legend';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button, bindMenu } from '@/ui/Button';
import { UI, bindMute, boxTexture, footer, label, onPress, poster, sign } from '@/ui/kit';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. Enter always runs the highlighted button. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    configureScreenCamera(this);
    this.result = data;
    const complete = data.outcome === 'complete';
    const next = complete ? nextLevel(data.levelId) : undefined;

    createMenuBackdrop(this);
    // Night falls over the meadow on a game over.
    if (!complete) this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, INK, 0.6).setOrigin(0);
    const ai = data.levelId === AI_LEVEL_ID;
    const title = !complete ? 'GAME OVER' : next || ai ? 'LEVEL COMPLETE!' : 'ALL LEVELS CLEAR!';
    sign(this, GAME.WIDTH / 2, 70, title, 64);

    const actions: [string, () => void][] = complete
      ? [
          ['LEVELS', () => this.toSelect()],
          ['PLAY AGAIN', () => this.retry()],
        ]
      : [
          ['TRY AGAIN', () => this.retry()],
          ['LEVELS', () => this.toSelect()],
        ];
    if (next) actions.unshift(['NEXT LEVEL', () => this.startNext(next.id)]);
    bindMenu(
      this,
      actions.map(
        ([text, onClick], i) =>
          new Button(this, 282, 250 + i * 72, text, {
            width: 290,
            height: 56,
            fontSize: 26,
            onClick,
          }),
      ),
    );

    this.createReceipt(complete);
    this.createTip();
    bindMute(this);
    footer(this, [
      ['W / S', 'Select'],
      ['ENTER', 'Confirm'],
      ['R', 'Retry'],
      ['ESC', 'Levels'],
    ]);
    onPress(this, ['ESC'], () => this.toSelect());
    onPress(this, ['R'], () => this.retry());
  }

  /** The run's numbers on a panel, with the hero standing on top. */
  private createReceipt(complete: boolean): void {
    const { coins: runCoins, levelCoins, levelId, lives, score } = this.result;
    const level = getLevel(levelId);
    const best = save.bestFor(levelId);
    const total = level ? coinTotal(level) : 0;
    const rows: [string, string][] = [
      ['Coins here', `${levelCoins} / ${total}`],
      ['Coins this run', String(runCoins)],
      ['Score', String(score)],
      ['Lives left', String(lives)],
    ];

    const paper = this.add.container(672, 352);
    paper.add([
      this.add
        .sprite(96, -118, PORTRAIT_TEXTURE, PLAYER_SPEC.anims[complete ? 'jump' : 'hurt'][0])
        .setOrigin(0.5, 30 / 32)
        .setScale(3.1),
      this.add.image(0, 0, boxTexture(this, 340, 244, 'navy', 18)),
      poster(this, -142, -86, level?.name ?? levelId, 27).setOrigin(0, 0.5),
    ]);
    rows.forEach(([name, value], i) => {
      const y = -42 + i * 29;
      paper.add([
        label(this, -142, y, name, 18, { color: UI.muted }).setOrigin(0, 0.5),
        label(this, 142, y, value, 19).setOrigin(1, 0.5),
      ]);
    });
    const record =
      levelId === AI_LEVEL_ID
        ? 'A one-off level, made for you'
        : best
          ? `Best here: ${best.coins} / ${total} coins, ${best.score} pts`
          : 'No best here yet';
    paper.add([
      this.add.image(0, 88, boxTexture(this, 300, 34, 'stone', 8)),
      label(this, 0, 87, record, 15, { color: UI.yellow }),
    ]);
  }

  /** Bit reacts to the run: a stock tip at once, then a live one if AI answers. */
  private createTip(): void {
    const { outcome, levelId, coins, lives } = this.result;
    const report = { outcome, level: getLevel(levelId)?.name ?? levelId, coins, lives };
    reportRun(report);
    this.add.image(372, 160, boxTexture(this, 560, 36, 'navy', 9));
    const tip = label(this, 372, 159, `Bit: ${localTip()}`, 16);
    void directTip(report).then((text) => {
      if (text && tip.active) tip.setText(`Bit: ${text}`).setScale(Math.min(1, 530 / tip.width));
    });
  }

  private startNext(levelId: string): void {
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
