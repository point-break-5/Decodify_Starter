import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { INK } from '@/config/theme';
import { css, makeCanvas, rounded } from '@/core/canvasTexture';
import { PHASE_COLORS, type Phase } from '@/entities/PhasePlatform';
import type { GameScene } from '@/scenes/GameScene';

export class PhaseSwitch extends Phaser.GameObjects.Rectangle {
  constructor(scene: GameScene, x: number, y: number, readonly phase: Phase) {
    super(scene, x, y + 4, 32, 22);
    scene.add.existing(this);
    // The rectangle is only the trigger; the pad art is drawn separately.
    this.setVisible(false);
    scene.groups.phaseSwitches.add(this);

    const pad = scene.add.image(x, y, padTexture(scene, phase, false)).setDepth(DEPTH.items);
    const label = scene.add
      .text(x, y + 2, phase, { fontFamily: GAME.FONT, resolution: GAME.TEXT_RESOLUTION, fontSize: '15px', fontStyle: 'bold', color: css(INK) })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);

    const updatePhase = (current: Phase) => {
      const active = current === phase;
      pad.setTexture(padTexture(scene, phase, active));
      label.setY(active ? y + 3 : y);
    };

    updatePhase(scene.phase);
    scene.events.on('phasechanged', updatePhase);
    this.once('destroy', () => {
      scene.events.off('phasechanged', updatePhase);
      label.destroy();
      pad.destroy();
    });
  }
}

/** A floor button: white and raised when idle, coloured and pressed when active. */
function padTexture(scene: GameScene, phase: Phase, active: boolean): string {
  const key = `phase-pad-${phase}-${active ? 'on' : 'off'}`;
  const color = css(PHASE_COLORS[phase]);
  makeCanvas(scene, key, 44, 32, (ctx) => {
    ctx.strokeStyle = css(INK);
    ctx.lineWidth = 2.5;
    ctx.fillStyle = active ? color : '#ffffff';
    rounded(ctx, 8, active ? 12 : 7, 28, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    rounded(ctx, 2, 26, 40, 8, 2);
    ctx.fill();
    ctx.stroke();
  });
  return key;
}
