import { expect as baseExpect, test, type Page } from '@playwright/test';

// Software WebGL in CI can drop to ~8 fps, so give every tween room to land.
const expect = baseExpect.configure({ timeout: 15_000 });

/**
 * Every clickable thing grows while hovered and returns to exactly its
 * original size when the pointer leaves, including leaving the canvas.
 */

interface Target {
  index: number;
  x: number;
  y: number;
  width: number;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

/** Clickable objects in a scene, in page pixels, with their rendered width. */
async function targets(page: Page, sceneKey: string): Promise<Target[]> {
  const box = (await page.locator('canvas').boundingBox())!;
  return page.evaluate(
    ({ sceneKey, box }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene(sceneKey);
      // World units -> canvas pixels (camera zoom) -> page pixels (CSS scale).
      const camera = scene.cameras.main;
      const screen = (world: number, offset: number, origin: number, scroll: number) =>
        offset + origin + (world - scroll - origin) * camera.zoom;
      const ratio = box.width / game.scale.width;
      return (scene.input._list as any[])
        .filter((object) => object.visible && object.input?.cursor === 'pointer')
        .map((object, index) => {
          const bounds = object.getBounds();
          return {
            index,
            // Phaser zooms about the camera origin (top-left for menus, centre
            // for the level), after scrolling.
            x:
              box.x +
              screen(bounds.centerX, camera.x, camera.width * camera.originX, camera.scrollX) *
                ratio,
            y:
              box.y +
              screen(bounds.centerY, camera.y, camera.height * camera.originY, camera.scrollY) *
                ratio,
            width: bounds.width,
          };
        });
    },
    { sceneKey, box },
  );
}

async function widthOf(page: Page, sceneKey: string, index: number): Promise<number> {
  return page.evaluate(
    ({ sceneKey, index }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const list = (game.scene.getScene(sceneKey).input._list as any[]).filter(
        (object) => object.visible && object.input?.cursor === 'pointer',
      );
      return list[index].getBounds().width as number;
    },
    { sceneKey, index },
  );
}

/** Hover each target, then leave it by `leave`, checking size both times. */
async function checkScene(page: Page, sceneKey: string, leave: 'blank' | 'offCanvas') {
  const found = await targets(page, sceneKey);
  expect(found.length).toBeGreaterThan(0);
  const box = (await page.locator('canvas').boundingBox())!;

  // Headless WebGL can run at a few frames a second, so wait for the tween to
  // land rather than sleeping a fixed time.
  const ratio = (target: Target) =>
    widthOf(page, sceneKey, target.index).then((width) => width / target.width);

  for (const target of found) {
    const name = `${sceneKey} #${target.index}`;
    await page.mouse.move(target.x, target.y, { steps: 4 });
    await expect.poll(() => ratio(target), { message: `${name} grows` }).toBeGreaterThan(1.03);
    await page.waitForTimeout(300);
    expect(await ratio(target), `${name} stays subtle`).toBeLessThan(1.16);

    // The canvas is letterboxed, so the strip below it is off the game.
    if (leave === 'offCanvas') await page.mouse.move(target.x, box.y + box.height + 40);
    else await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6, { steps: 4 });
    await expect
      .poll(() => ratio(target), { message: `${name} returns to size` })
      .toBeCloseTo(1, 4);

    if (leave === 'offCanvas') {
      // Coming straight back onto the same button must zoom it again.
      await page.mouse.move(target.x, target.y);
      await page.mouse.move(target.x + 2, target.y + 2);
      await expect.poll(() => ratio(target), { message: `${name} re-zooms` }).toBeGreaterThan(1.03);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6, { steps: 4 });
      await expect.poll(() => ratio(target), { message: `${name} settles` }).toBeCloseTo(1, 4);
    }
  }
}

test.use({ viewport: { width: 1400, height: 900 } });
test.describe.configure({ timeout: 150_000 });

/** Boot to the title and record page errors; the caller asserts none happened. */
async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect.poll(() => activeScenes(page)).toContain('Title');
  await page.waitForTimeout(500);
  return errors;
}

const startScene = (page: Page, from: string, to: string, data?: object) =>
  page.evaluate(
    ({ from, to, data }) =>
      (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene(from).scene.start(to, data),
    { from, to, data },
  );

test('title screen: play button and hero zoom and settle', async ({ page }) => {
  const errors = await boot(page);
  await checkScene(page, 'Title', 'blank');
  await checkScene(page, 'Title', 'offCanvas');
  expect(errors).toEqual([]);
});

test('level select: back, AI and level cards zoom and settle', async ({ page }) => {
  const errors = await boot(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.waitForTimeout(400);
  await checkScene(page, 'LevelSelect', 'blank');
  await checkScene(page, 'LevelSelect', 'offCanvas');

  // Hovering many times in a row must never let the size creep.
  const [card] = await targets(page, 'LevelSelect');
  const canvas = (await page.locator('canvas').boundingBox())!;
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(card.x, card.y);
    await page.waitForTimeout(40);
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height - 6);
    await page.waitForTimeout(40);
  }
  await expect.poll(() => widthOf(page, 'LevelSelect', card.index)).toBeCloseTo(card.width, 3);
  expect(errors).toEqual([]);
});

test('in a level: HUD pause, Bit and the pause menu zoom and settle', async ({ page }) => {
  const errors = await boot(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('1');
  await expect.poll(() => activeScenes(page)).toContain('Hud');
  await page.waitForTimeout(600);
  // Freeze the world so a slow test machine cannot lose the run meanwhile.
  await page.evaluate(() =>
    (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Game').physics.pause(),
  );
  await checkScene(page, 'Hud', 'blank');
  // Bit, the companion, can be clicked for help, so it zooms too.
  await checkScene(page, 'Game', 'blank');

  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Pause');
  await page.waitForTimeout(400);
  await checkScene(page, 'Pause', 'blank');
  expect(errors).toEqual([]);
});

test('result screen: buttons zoom and settle', async ({ page }) => {
  const errors = await boot(page);
  await startScene(page, 'Title', 'Result', {
    outcome: 'complete',
    levelId: '1-1',
    coins: 3,
    levelCoins: 3,
    score: 30,
    lives: 3,
  });
  await expect.poll(() => activeScenes(page)).toContain('Result');
  await page.waitForTimeout(400);
  await checkScene(page, 'Result', 'blank');
  expect(errors).toEqual([]);
});
