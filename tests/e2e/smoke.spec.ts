import { expect, test, type Page } from '@playwright/test';
import type { GameScene } from '../../src/scenes/GameScene';

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, completes
 * a level, unlocks the next one, and starts it — all without a runtime error.
 *
 *   npx playwright install chromium
 *   npm run test:e2e
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('boots, starts 1-1, and survives movement input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('the floating deck blocks jumps from underneath and supports landings', async ({ page }) => {
  await bootToLevel(page);

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    for (const enemy of scene.groups.enemies.getChildren()) enemy.destroy();
    const start = scene.level.tileToWorld(28, 14);
    scene.player.body.reset(start.x, start.y);

    // Record the ceiling hit during the physics step, before the flag clears.
    const observeJump = () => {
      if (!scene.player.body.blocked.up) return;
      scene.data.set('ceilingHitY', scene.player.body.top);
      scene.physics.world.off('worldstep', observeJump);
    };
    scene.physics.world.on('worldstep', observeJump);
  });

  const playerPosition = () =>
    page.evaluate(() => {
      const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      return {
        bottom: scene.player.body.bottom,
        grounded: scene.player.body.blocked.down,
        ceilingHitY: scene.data.get('ceilingHitY'),
      };
    });
  await expect.poll(playerPosition).toMatchObject({ bottom: 480, grounded: true });
  await page.keyboard.down('Space');
  try {
    await expect.poll(playerPosition).toMatchObject({ ceilingHitY: 398 });
  } finally {
    await page.keyboard.up('Space');
  }
  await expect.poll(playerPosition).toMatchObject({ bottom: 480, grounded: true });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const above = scene.level.tileToWorld(28, 10);
    scene.player.body.reset(above.x, above.y);
  });
  await expect.poll(playerPosition).toMatchObject({ bottom: 390, grounded: true });
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Move the player onto the goal instead of playing the whole level. This
  // tests the completion -> save -> next-level path without a long input
  // sequence that would be brittle.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

async function openCustomLevel(page: Page, number: 3 | 4): Promise<void> {
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('u');
  await page.waitForFunction((number) => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const menu = game.scene.getScene('LevelSelect');
    return menu.cards[number - 1]?.locked === false;
  }, number);
  await page.keyboard.press(String(number));
  await expect.poll(() => activeScenes(page)).toContain('Hud');
}

test('Relay Crossing swaps platform collisions and resets to phase A', async ({ page }) => {
  const errors = collectErrors(page);
  await openCustomLevel(page, 3);

  const phaseState = () =>
    page.evaluate(() => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      if (!game.scene.isActive('Game')) return null;
      const scene = game.scene.getScene('Game');
      return {
        level: scene.levelDef.id,
        phase: scene.phase,
        platforms: scene.level.oneways
          .getChildren()
          .filter((platform: Phaser.GameObjects.Rectangle) => platform.height === 16)
          .map((platform: { body: { enable: boolean } }) => platform.body.enable),
      };
    });
  const initial = {
    level: '1-3',
    phase: 'A',
    platforms: [false, false, true, true, true, true, true],
  };
  await expect.poll(phaseState).toEqual(initial);

  await page.keyboard.down('ArrowRight');
  try {
    await expect.poll(phaseState).toEqual({
      level: '1-3',
      phase: 'B',
      platforms: [true, true, false, false, false, false, false],
    });
  } finally {
    await page.keyboard.up('ArrowRight');
  }

  await page.keyboard.press('r');
  await expect.poll(phaseState).toEqual(initial);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Relay Crossing requires both cores before the exit opens', async ({ page }) => {
  await openCustomLevel(page, 3);
  const visit = (target: 'goal' | 'core') =>
    page.evaluate(async (target) => {
      const game = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      const item =
        target === 'goal'
          ? game.level.goal!
          : (game.groups.cores.getChildren()[0] as Phaser.GameObjects.Rectangle);
      game.player.body.reset(item.x, item.y - (target === 'goal' ? 30 : 0));
      await new Promise<void>((resolve) => game.physics.world.once('worldstep', () => resolve()));
      return game.player.body.enable;
    }, target);
  const cores = () =>
    page.evaluate(() => {
      const game = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      return game.groups.cores.getLength();
    });

  expect(await visit('goal')).toBe(true);
  await visit('core');
  await expect.poll(cores).toBe(1);
  await visit('core');
  await expect.poll(cores).toBe(0);
  await visit('goal');
  await expect.poll(() => activeScenes(page)).toContain('Result');
});

test('Signal Ascent resets at the checkpoint after a laser hit', async ({ page }) => {
  await openCustomLevel(page, 4);

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const marker = scene.groups.checkpoints.getChildren()[0] as Phaser.GameObjects.Rectangle;
    scene.player.body.reset(marker.x, marker.y);
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.checkpointActive;
  });

  const exitBeamActive = () => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const beam = scene.groups.hazards
      .getChildren()
      .find(
        (item) => 'bank' in item && item.bank === 'roof',
      ) as import('../../src/entities/Laser').Laser;
    return beam.body.enable;
  };
  await page.waitForFunction(exitBeamActive);
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Pause');
  await page.waitForTimeout(3200);
  expect(await page.evaluate(exitBeamActive)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Game');

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const beam = scene.groups.hazards
      .getChildren()
      .find(
        (item) => 'bank' in item && item.bank === 'roof',
      ) as import('../../src/entities/Laser').Laser;
    scene.player.body.reset(beam.x, beam.y);
  });

  await page.waitForFunction(() => {
    const game = window.__DECODIFY__!;
    const scene = game.scene.getScene('Game') as GameScene;
    const marker = scene.groups.checkpoints.getChildren()[0] as Phaser.GameObjects.Rectangle;
    const hud = game.scene.getScene('Hud');
    return (
      scene.checkpointActive &&
      Math.abs(scene.player.x - marker.x) < 1 &&
      hud.children.list.some((item) => 'text' in item && item.text === '♥♥♡')
    );
  });
});

test('Signal Ascent releases the drone and routes it to the roof', async ({ page }) => {
  await openCustomLevel(page, 4);
  const readDrone = () =>
    page.evaluate(() => {
      const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      const drone =
        scene.groups.pursuers.getChildren()[0] as import('../../src/entities/PursuitDrone').PursuitDrone;
      return { mode: drone.mode, x: drone.x, y: drone.y, dangerous: drone.body.enable };
    });
  expect(await readDrone()).toMatchObject({ mode: 'patrol', dangerous: false });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const marker = scene.groups.checkpoints.getChildren()[0] as Phaser.GameObjects.Rectangle;
    scene.player.body.reset(marker.x, marker.y);
  });
  await expect.poll(readDrone).toMatchObject({ mode: 'alert', dangerous: false });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const pad = scene.level.tileToWorld(39, 17);
    scene.player.body.reset(pad.x, pad.y);
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.phase === 'B';
  });
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const landing = scene.level.tileToWorld(55, 16);
    scene.player.body.reset(landing.x, landing.y);
  });
  await expect
    .poll(readDrone, { timeout: 12_000, intervals: [100] })
    .toMatchObject({ mode: 'chase', dangerous: false });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const shelter = scene.level.tileToWorld(63, 15);
    scene.player.body.reset(shelter.x, shelter.y);
  });
  await expect.poll(readDrone).toMatchObject({ mode: 'search' });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const roof = scene.level.tileToWorld(98, 5);
    scene.player.body.reset(roof.x, roof.y);
  });

  await expect.poll(async () => (await readDrone()).x, { timeout: 30_000 }).toBeGreaterThan(2976);
  expect(await readDrone()).toMatchObject({ dangerous: true });
});

test('restart cannot dodge game over, and Enter retries from there', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);
  const lives = () =>
    page.evaluate(() => {
      const hud = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Hud');
      return hud.livesText.text.split('♥').length - 1;
    });
  const fall = () =>
    page.evaluate(() => {
      const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      scene.player.body.reset(scene.player.x, scene.level.heightPx + 60);
    });

  for (const left of [2, 1]) {
    await fall();
    await expect.poll(lives).toBe(left);
    await page.waitForFunction(() => {
      const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      return !scene.player.dead;
    });
  }
  await fall();
  await expect.poll(lives).toBe(0);
  await page.keyboard.press('r');
  await expect.poll(() => activeScenes(page)).toContain('Result');

  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('Hud');
  expect(await lives()).toBe(3);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('springs launch fully without jump held', async ({ page }) => {
  await bootToLevel(page);
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    for (const enemy of [...scene.groups.enemies.getChildren()]) enemy.destroy();
    const above = scene.level.tileToWorld(50, 12);
    scene.player.body.reset(above.x, above.y);
  });
  // The pad is at y 464; a clipped launch only reached about y 393.
  await expect
    .poll(
      () =>
        page.evaluate(
          () => (window.__DECODIFY__!.scene.getScene('Game') as GameScene).player.y,
        ),
      { intervals: [30] },
    )
    .toBeLessThan(300);
});

test('the AI level starts from the built-in director when AI is offline', async ({ page }) => {
  await page.route('**/api/v1/**', (route) => route.abort());
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('g');
  await expect.poll(() => activeScenes(page), { timeout: 12_000 }).toContain('Hud');

  await page.evaluate(() => {
    const game = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    game.player.body.reset(game.level.goal!.x, game.level.goal!.y - 30);
  });
  await expect.poll(() => activeScenes(page)).toContain('Result');
});

test('movement keys drive the menus', async ({ page }) => {
  await bootToTitle(page);
  await page.keyboard.press('Space');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  const selected = () =>
    page.evaluate(() => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return game.scene.getScene('LevelSelect').selected;
    });

  await expect.poll(selected).toBe(0);
  for (const [key, index] of [
    ['d', 1],
    ['ArrowRight', 2],
    ['a', 1],
    ['ArrowLeft', 0],
  ] as const) {
    await page.keyboard.press(key);
    await expect.poll(selected).toBe(index);
  }
  await page.keyboard.press('Space');
  await expect.poll(() => activeScenes(page)).toContain('Hud');
});
