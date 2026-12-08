import Phaser from 'phaser';
import { SCENES } from '@/config/game';
import { PLAYER_SPEC, PORTRAIT_TEXTURE } from '@/content/player';
import { configureScreenCamera } from '@/core/rendering';
import { coinTotal } from '@/data/legend';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button, bindMenu } from '@/ui/Button';
import { UI, boxTexture, display, footer, label, onPress, poster } from '@/ui/kit';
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

    // One flat colour says how it went before any text is read.
    this.cameras.main.setBackgroundColor(!complete ? UI.red : next ? UI.green : UI.blue);
    const title = !complete ? 'Game\nover' : next ? 'Level\ncomplete!' : 'You cleared\nthem all!';
    poster(this, 56, 132, title, 82).setLineSpacing(-22);

    const actions: [string, () => void][] = complete
      ? [
          ['Pick a level', () => this.toSelect()],
          ['Play it again', () => this.retry()],
        ]
      : [
          ['Try again', () => this.retry()],
          ['Pick a level', () => this.toSelect()],
        ];
    if (next) actions.unshift([`Next: ${next.name}`, () => this.startNext(next.id)]);
    bindMenu(
      this,
      actions.map(
        ([text, onClick], i) => new Button(this, 206, 290 + i * 66, text, { width: 300, onClick }),
      ),
    );

    this.createReceipt(complete);
    footer(this, [
      ['Up / Down', 'choose'],
      ['Enter', 'confirm'],
      ['R', 'retry'],
      ['Esc', 'levels'],
    ]);
    onPress(this, ['ESC'], () => this.toSelect());
    onPress(this, ['R'], () => this.retry());
  }

  /** The run written up on a slip of paper, with the hero standing on top. */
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

    const paper = this.add.container(706, 304).setAngle(complete ? 2 : -3);
    paper.add([
      this.add
        .sprite(64, -118, PORTRAIT_TEXTURE, PLAYER_SPEC.anims[complete ? 'jump' : 'hurt'][0])
        .setOrigin(0.5, 30 / 32)
        .setScale(4),
      this.add.image(0, 0, boxTexture(this, 330, 240, UI.paper, 8)),
      display(this, -140, -86, level?.name ?? levelId, 26),
    ]);
    rows.forEach(([name, value], i) => {
      const y = -42 + i * 29;
      paper.add([
        label(this, -140, y, name, 18).setOrigin(0, 0.5),
        label(this, 140, y, value, 18).setOrigin(1, 0.5),
      ]);
    });
    const record = best
      ? `Best here: ${best.coins} / ${total} coins, ${best.score} pts`
      : 'No best here yet';
    paper.add([
      this.add.image(0, 88, boxTexture(this, 290, 34, UI.yellow, 0)),
      label(this, 0, 88, record, 15),
    ]);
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
