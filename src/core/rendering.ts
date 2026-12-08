import type Phaser from 'phaser';
import { GAME } from '@/config/game';

export function configureScreenCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(GAME.RENDER_SCALE).setOrigin(0, 0);
}

/** Offsets for keeping fixed and parallax layers aligned under camera zoom. */
export function cameraZoomOffset(
  camera: Phaser.Cameras.Scene2D.Camera,
): Phaser.Types.Math.Vector2Like {
  return {
    x: (camera.width - camera.displayWidth) * camera.originX,
    y: (camera.height - camera.displayHeight) * camera.originY,
  };
}
