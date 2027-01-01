import { World } from '../tests/helpers';
import { SCHEMA_VERSION } from '../src/storage/schema';
import { boardTiles, button, count, expect, findPair, open, restore, tap, test } from './fixtures';

test('each level is chosen in Settings, dealt next, and counted on its own', async ({ page }) => {
  await open(page);
  const mode = page.locator('.kind > span').first();
  await expect(mode).toHaveText('Classic');
  for (const level of ['Relaxed', 'Challenging']) {
    await button(page, 'Settings').click();
    await page.getByRole('radio', { name: level }).check();
    await page.keyboard.press('Escape');
    const before = await boardTiles(page);
    await button(page, 'New Game').click();
    if (level === 'Challenging') await page.getByRole('dialog').getByRole('button', { name: 'New Game', exact: true }).click();
    await expect(mode).toHaveText(level);
    expect(await boardTiles(page)).not.toEqual(before);
    const [a, b] = await findPair(page);
    await tap(page, a);
    await tap(page, b);
    await expect(count(page, 'Tiles')).toHaveText('142');
  }
  const board = await boardTiles(page);
  await page.reload();
  await expect(mode).toHaveText('Challenging');
  expect(await boardTiles(page)).toEqual(board);
  await button(page, 'Statistics').click();
  await expect(page.getByRole('row', { name: /^Games started/ })).toHaveText('Games started1010');
});

test('statistics fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  await button(page, 'Menu').click();
  await button(page, 'Statistics').click();
  const dialog = page.getByRole('dialog', { name: 'Statistics' });
  await expect(dialog.getByRole('columnheader')).toHaveText(['Relaxed', 'Classic', 'Challenging', 'Random']);
  const spills = await dialog.locator('.kinds th, .kinds td, .dialog-content').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
  expect(spills).toEqual([]);
});

test('a save from before levels opens as Classic with its board and records', async ({ page }) => {
  const world = new World('older');
  await world.open();
  world.finish(30);
  world.session.newGame('regular');
  world.matchOne();
  const backup = await world.session.exportBackup();
  await open(page);
  await button(page, 'Settings').click();
  await restore(page, backup.replace(`"version":${SCHEMA_VERSION}`, '"version":1').replaceAll('"layout":"turtle",', ''));
  await button(page, 'Replace').click();
  await expect(count(page, 'Tiles')).toHaveText('142');
  const board = await boardTiles(page);

  // The same again for the save kept in the browser.
  const version = (set?: number) => page.evaluate((value) => new Promise<number>((resolve, reject) => {
    const request = indexedDB.open('betty-jos-mahjong');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const tx = request.result.transaction('meta', 'readwrite');
      if (value !== undefined) tx.objectStore('meta').put(value, 'version');
      const read = tx.objectStore('meta').get('version');
      tx.oncomplete = () => {
        request.result.close();
        resolve(read.result);
      };
    };
  }), set);
  // Leave the game first, so its last save cannot land after this.
  await page.goto('icon.svg');
  expect(await version(1)).toBe(1);
  await open(page);
  await expect(page.locator('.mode')).toHaveText('ClassicTurtleBig Game');
  expect(await boardTiles(page)).toEqual(board);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await version()).toBe(SCHEMA_VERSION);
  await button(page, 'Statistics').click();
  await expect(page.getByRole('row', { name: /^Games started/ })).toHaveText('Games started0200');
  await expect(page.getByRole('row', { name: /^Games won/ })).toHaveText('Games won0100');
});
