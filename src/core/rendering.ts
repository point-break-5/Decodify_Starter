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

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Camera shake that respects the player's reduced-motion setting. */
export function shake(scene: Phaser.Scene, duration: number, intensity: number): void {
  if (!prefersReducedMotion()) scene.cameras.main.shake(duration, intensity);
}
