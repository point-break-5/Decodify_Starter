import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { PHASE_COLORS, type Phase } from '@/entities/PhasePlatform';
import type { GameScene } from '@/scenes/GameScene';

export class PhaseSwitch extends Phaser.GameObjects.Rectangle {
  constructor(scene: GameScene, x: number, y: number, readonly phase: Phase) {
    super(scene, x, y + 4, 32, 22, PHASE_COLORS[phase]);
    scene.add.existing(this);
    this.setDepth(DEPTH.items);
    this.setStrokeStyle(2, PHASE_COLORS[phase]);
    scene.groups.phaseSwitches.add(this);

    const label = scene.add
      .text(x, y + 4, phase, { fontFamily: GAME.FONT, resolution: GAME.TEXT_RESOLUTION, fontSize: '15px', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);

    const updatePhase = (current: Phase) => {
      this.setFillStyle(current === phase ? PHASE_COLORS[phase] : 0x142c3b);
      label.setColor(current === phase ? '#142c3b' : '#ffffff');
    };

    updatePhase(scene.phase);
    scene.events.on('phasechanged', updatePhase);
    this.once('destroy', () => {
      scene.events.off('phasechanged', updatePhase);
      label.destroy();
    });
  }
}
