import AxeBuilder from '@axe-core/playwright';
import { SCHEMA_VERSION } from '../src/storage/schema';
import { readFile } from 'node:fs/promises';
import { World } from '../tests/helpers';
import { boardTiles, button, count, expect, findPair, open, openToday, playWitness, restore, tap, test, tile } from './fixtures';

const DAY = new Date(2027, 0, 10, 12, 0, 0);

test('select, clear, transfer, ignore blocked tiles, match, undo', async ({ page }) => {
  await open(page);
  await expect(count(page, 'Tiles')).toHaveText('144');
  await expect(page.locator('.tile.free')).toHaveCount(35);
  const [a, b] = await findPair(page);
  await tap(page, a);
  await expect(tile(page, a)).toHaveAttribute('aria-pressed', 'true');
  await tap(page, a);
  await expect(page.locator('[aria-pressed=true].tile')).toHaveCount(0);
  await tap(page, a);
  const blocked = Number(await page.locator('.tile.blocked').first().getAttribute('data-slot'));
  await tap(page, blocked);
  await expect(tile(page, a)).toHaveAttribute('aria-pressed', 'true');

  // Hammer the second tile while the pair fades.
  const box = (await tile(page, b).boundingBox())!;
  const before = await boardTiles(page);
  await tap(page, b);
  for (let i = 0; i < 4; i++) await page.mouse.click(box.x + 8, box.y + 8);
  await expect(tile(page, a)).toHaveCount(0);
  await expect(count(page, 'Tiles')).toHaveText('142');
  await button(page, 'Undo').click();
  expect(await boardTiles(page)).toEqual(before);
});

test('hints cycle, highlight dims, and neither plays a move', async ({ page }) => {
  await open(page);
  const total = Number(await count(page, 'Matches').textContent());
  expect(total).toBeGreaterThan(0);
  const seen = new Set<string>();
  for (let i = 0; i < total; i++) {
    await button(page, 'Hint').click();
    await expect(page.locator('.tile-mark.hinted')).toHaveCount(2);
    seen.add((await page.locator('.tile:has(.hinted)').evaluateAll((t) => t.map((e) => e.getAttribute('data-slot')))).sort().join());
  }
  expect(seen.size).toBe(total);
  await expect(count(page, 'Tiles')).toHaveText('144');
  await button(page, 'Highlight').click();
  await expect(button(page, 'Highlight')).toHaveAttribute('aria-pressed', 'true');
  const dimmed = page.locator('.tile.blocked .tile-art').first();
  await expect(dimmed).toHaveCSS('filter', /brightness/);
  await page.reload();
  await expect(dimmed).toHaveCSS('filter', /brightness/);
});

test('a full daily game: one win, the calendar check, statistics and practice', async ({ page }) => {
  await page.clock.setFixedTime(DAY);
  await open(page);
  await openToday(page);
  await expect(page.locator('.mode')).toContainText('Daily, Jan 10');
  await playWitness(page, '2027-01-10');
  const dialog = page.getByRole('dialog', { name: 'Board Cleared' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.win-line')).not.toBeEmpty();
  await expect(dialog.locator('.figures div', { hasText: 'Hints' }).locator('dd')).toHaveText('0');
  await dialog.getByRole('button', { name: 'View Statistics' }).click();
  const daily = page.locator('table.stats').nth(1);
  await expect(daily.locator('tr', { hasText: 'Days completed' }).locator('td')).toHaveText('1');
  await expect(daily.locator('tr', { hasText: 'Current streak' }).locator('td')).toHaveText('1');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: /Board cleared in/ })).toBeVisible();
  await expect(page.locator('.daily .day-mark.completed')).toBeVisible();

  await page.reload();
  await expect(page.locator('.tile').first()).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /^Daily Game/ }).click();
  await expect(page.locator('.day.completed')).toHaveCount(1);
  await expect(page.locator('.figures div', { hasText: 'Days completed' }).locator('dd')).toHaveText('1');
  await expect(page.locator('[data-date="2027-01-11"]')).toBeDisabled();
  await button(page, 'Play Again for Practice').click();
  await expect(count(page, 'Tiles')).toHaveText('144');
  await playWitness(page, '2027-01-10');
  await expect(dialog).toContainText('practice round');
  await dialog.getByRole('button', { name: 'Play Again' }).click();
  await expect(count(page, 'Tiles')).toHaveText('144');
});

test('regular, daily and earlier boards survive switching and reloads', async ({ page }) => {
  await page.clock.setFixedTime(DAY);
  await open(page);
  await tapPair(page);
  const regular = await boardTiles(page);
  await openToday(page);
  await playWitness(page, '2027-01-10', 0, 2);
  const today = await boardTiles(page);
  await page.getByRole('button', { name: /^Daily Game/ }).click();
  await page.locator('[data-date="2027-01-03"]').click();
  await button(page, 'Play This Day').click();
  await playWitness(page, '2027-01-03', 0, 3);
  const earlier = await boardTiles(page);

  await page.reload();
  await expect(page.locator('.mode')).toContainText('Daily, Jan 3');
  expect(await boardTiles(page)).toEqual(earlier);
  await button(page, 'Regular Game').click();
  await expect(count(page, 'Tiles')).toHaveText('142');
  expect(await boardTiles(page)).toEqual(regular);
  await page.getByRole('button', { name: /^Daily Game/ }).click();
  await expect(page.locator('.day.progress')).toHaveCount(2);
  await button(page, 'Continue').click();
  await expect(count(page, 'Tiles')).toHaveText('140');
  expect(await boardTiles(page)).toEqual(today);

  // New Game from a daily board never silently drops the regular one.
  await button(page, 'New Game').click();
  await expect(page.getByRole('dialog', { name: /regular game in progress/ })).toBeVisible();
  await button(page, 'Continue It').click();
  await expect(count(page, 'Tiles')).toHaveText('142');
  expect(await boardTiles(page)).toEqual(regular);
});

test('restart and new game ask first, and cancel changes nothing', async ({ page }) => {
  await open(page);
  const start = await boardTiles(page);
  await tapPair(page);
  const played = await boardTiles(page);
  for (const name of ['Restart', 'New Game']) {
    await button(page, name).click();
    await button(page, 'Keep Playing').click();
    expect(await boardTiles(page)).toEqual(played);
    await expect(button(page, name)).toBeFocused();
  }
  await button(page, 'Restart').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restart', exact: true }).click();
  await expect(count(page, 'Tiles')).toHaveText('144');
  expect(await boardTiles(page)).toEqual(start);
  await button(page, 'New Game').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => boardTiles(page)).not.toEqual(start);
  // Playwright will not click an unavailable control by itself, but a player can.
  await button(page, 'Undo').click({ force: true });
  await expect(page.locator('.toast')).toHaveText('There is nothing to undo yet.');
});

test('the clock waits in dialogs and while paused, and can be hidden', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(1300);
  await expect(count(page, 'Time')).toHaveText('0:00');
  await tap(page, (await findPair(page))[0]);
  await expect(count(page, 'Time')).toHaveText('0:02', { timeout: 5000 });
  await button(page, 'Statistics').click();
  const held = await count(page, 'Time').textContent();
  await page.waitForTimeout(1600);
  expect(await count(page, 'Time').textContent()).toBe(held);
  await page.keyboard.press('Escape');
  await button(page, 'Pause').click();
  await expect(page.locator('.tile')).toHaveCount(0);
  const paused = await count(page, 'Time').textContent();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.waitForTimeout(1200);
  expect(await count(page, 'Time').textContent()).toBe(paused);
  await button(page, 'Resume').first().click();
  await expect(count(page, 'Time')).not.toHaveText(paused!, { timeout: 5000 });
  await button(page, 'Settings').click();
  await page.getByLabel('Show the clock').click();
  await page.keyboard.press('Escape');
  await expect(count(page, 'Time')).toHaveCount(0);
});

/** Plays to a dead end in memory and returns it as a backup. */
async function deadEnd(shuffleHelps: boolean): Promise<string> {
  for (let seed = 0; seed < 500; seed++) {
    const world = new World(`dead-end-${seed}`);
    await world.open();
    while (world.session.getState().pairs.length > 0 && !world.game.won) world.matchOne();
    if (!world.game.won && (world.session.blocked('shuffle') === null) === shuffleHelps) return world.session.exportBackup();
  }
  throw new Error('No dead end found.');
}

test('a dead end offers only what can help', async ({ page }) => {
  await open(page);
  const load = async (text: string) => {
    await button(page, 'Settings').click();
    await restore(page, text);
    await button(page, 'Replace').click();
  };
  const dialog = page.getByRole('dialog', { name: 'No Matches Left' });
  const inside = (name: string) => dialog.getByRole('button', { name, exact: true });

  await load(await deadEnd(false));
  await expect(dialog).toContainText('Too few tiles are free');
  await expect(inside('Shuffle')).toBeDisabled();
  await inside('Undo').click();
  await expect(dialog).toHaveCount(0);
  await expect(count(page, 'Matches')).not.toHaveText('0');

  await load(await deadEnd(true));
  await expect(dialog).toContainText('Try undoing a move or shuffling the tiles.');
  await inside('Restart').click();
  await button(page, 'Keep Playing').click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await inside('New Game').click();
  await button(page, 'Keep Playing').click();
  await inside('Shuffle').click();
  await expect(dialog).toHaveCount(0);
  await expect(count(page, 'Matches')).not.toHaveText('0');
});

test('backups move to a fresh profile, and bad files change nothing', async ({ page, browser }) => {
  await open(page);
  await tapPair(page);
  await button(page, 'Shuffle').click();
  await tapPair(page);
  const board = await boardTiles(page);
  await button(page, 'Settings').click();
  await page.getByLabel('Corner labels').click();
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a Backup').click()]);
  const text = await readFile(await download.path(), 'utf8');

  const fresh = await (await browser.newContext()).newPage();
  await open(fresh);
  const untouched = await boardTiles(fresh);
  await button(fresh, 'Settings').click();
  const broken = JSON.parse(text);
  broken.data.games.regular.history.pop();
  for (const bad of ['not a backup', '{}', JSON.stringify(broken), text.replace(`"version":${SCHEMA_VERSION}`, '"version":99')]) {
    await restore(fresh, bad);
    await expect(fresh.getByRole('alert')).toContainText('Nothing was changed.');
  }
  expect(await boardTiles(fresh)).toEqual(untouched);
  await restore(fresh, text);
  await button(fresh, 'Replace').click();
  await expect(fresh.getByRole('dialog')).toHaveCount(0);
  expect(await boardTiles(fresh)).toEqual(board);
  await expect(fresh.locator('.tile[data-tile] image:not([href*="-plain"])')).toHaveCount(0);
  for (let i = 0; i < 3; i++) await button(fresh, 'Undo').click();
  await expect(count(fresh, 'Tiles')).toHaveText('144');
  await fresh.context().close();
});

test('a backup that fails says so inside Settings', async ({ page }) => {
  await open(page);
  const board = await boardTiles(page);
  await button(page, 'Settings').click();
  const problem = page.getByRole('dialog', { name: 'Settings' }).getByRole('alert');
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a Backup').click()]);
  const text = await readFile(await download.path(), 'utf8');

  await page.evaluate(() => {
    URL.createObjectURL = () => { throw new Error('refused'); };
    IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await button(page, 'Save a Backup').click();
  await expect(problem).toContainText('could not be saved');
  await expect(problem).toBeInViewport({ ratio: 1 });

  await restore(page, text);
  await expect(problem).toHaveCount(0);
  await button(page, 'Replace').click();
  await expect(problem).toContainText('could not be stored, so nothing was changed');
  await expect(problem).toBeInViewport({ ratio: 1 });
  await button(page, 'Close Settings').click();
  expect(await boardTiles(page)).toEqual(board);

  // With Settings closed, the message goes back to the page.
  await tapPair(page);
  await button(page, 'Save a Backup').click();
  await expect(page.locator('.toast')).toContainText('could not be saved');
  await button(page, 'Settings').click();
  await expect(problem).toHaveCount(0);
});

test('a failed save warns, offers a backup, and recovers', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if ((window as unknown as { full?: boolean }).full) throw new DOMException('full', 'QuotaExceededError');
      return put.apply(this, args as Parameters<typeof put>);
    };
  });
  await open(page);
  await page.evaluate(() => ((window as unknown as { full?: boolean }).full = true));
  await tapPair(page);
  const notice = page.getByRole('alert');
  await expect(notice).toContainText('not being saved');
  const [download] = await Promise.all([page.waitForEvent('download'), notice.getByRole('button').click()]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8')).data.games.regular.history).toHaveLength(1);
  await page.evaluate(() => ((window as unknown as { full?: boolean }).full = false));
  await tapPair(page);
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(count(page, 'Tiles')).toHaveText('140');
});

test('only one window plays at a time', async ({ page, context }) => {
  await open(page);
  await tapPair(page);
  const second = await context.newPage();
  await second.goto('./');
  await expect(second.getByText('open in another tab')).toBeVisible();
  await button(second, 'Play Here Instead').click();
  await expect(count(second, 'Tiles')).toHaveText('142');
  await expect(page.getByText('open in another tab')).toBeVisible();
});

async function tapPair(page: Parameters<typeof tap>[0]) {
  const before = Number(await count(page, 'Tiles').textContent());
  const [a, b] = await findPair(page);
  await tap(page, a);
  await tap(page, b);
  await expect(count(page, 'Tiles')).toHaveText(String(before - 2));
}

test('changing the tile set mid-game changes only the pictures', async ({ page }) => {
  await open(page);
  const pair = await findPair(page);
  await tap(page, pair[0]);
  await tap(page, pair[1]);
  await expect(count(page, 'Tiles')).toHaveText('142');
  const [chosen] = await findPair(page);
  await tap(page, chosen);
  const before = await boardTiles(page);
  const matches = await count(page, 'Matches').innerText();

  await button(page, 'Settings').click();
  await page.getByLabel('American Road Signs').check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tile[data-tile] image[href*="/signs-"]')).toHaveCount(142);
  expect(await boardTiles(page)).toEqual(before);
  await expect(count(page, 'Matches')).toHaveText(matches);
  await expect(tile(page, chosen)).toHaveAttribute('aria-pressed', 'true');
  await expect(tile(page, pair[0])).toHaveCount(0);

  // It is remembered, and the move made with the other tiles can still be taken back.
  await page.reload();
  await expect(page.locator('.tile[data-tile] image[href*="/signs-"]')).toHaveCount(142);
  await button(page, 'Undo').click();
  await expect(count(page, 'Tiles')).toHaveText('144');

  await button(page, 'How to Play').click();
  await expect(page.getByText('Any two wildlife signs match')).toBeVisible();
  await page.keyboard.press('Escape');

  await button(page, 'Settings').click();
  await page.getByLabel('Backyard Birds').check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tile[data-tile] image[href*="/birds-"]')).toHaveCount(144);
  await button(page, 'How to Play').click();
  await expect(page.getByText('Any two hummingbirds match')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('bird names can be turned on, and the chosen name is easy to read', async ({ page }) => {
  await open(page);
  await button(page, 'Settings').click();
  await expect(page.getByLabel('Bird names')).toHaveCount(0);
  await page.getByLabel('Backyard Birds').check();
  await page.getByLabel('Bird names').click();
  await page.getByLabel('Walnut').check();
  await page.keyboard.press('Escape');
  const named = page.locator('.tile[data-tile] image[href*="/birds-"][href*="-named"]');
  await expect(named).toHaveCount(136);

  const [chosen] = await findPair(page);
  await tap(page, chosen);
  const caption = page.locator('.chosen-name');
  const spoken = await tile(page, chosen).getAttribute('aria-label');
  expect(spoken).toContain(`${await caption.textContent()},`);
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    await expect(caption).toBeInViewport({ ratio: 1 });
    await expect(tile(page, chosen)).toBeInViewport({ ratio: 1 });
    expect(await caption.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  }
  await page.keyboard.press('Escape');
  await expect(caption).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(named).toHaveCount(136);
  await button(page, 'Settings').click();
  await page.getByLabel('Bird names').click();
  await page.keyboard.press('Escape');
  await expect(named).toHaveCount(0);
});

test('wood tiles and table colors change only the looks', async ({ page }) => {
  await open(page);
  const [first, second] = await findPair(page);
  await tap(page, first);
  await tap(page, second);
  await expect(count(page, 'Tiles')).toHaveText('142');
  const before = await boardTiles(page);
  const felt = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const seen = new Set([await felt()]);

  for (const [wood, color] of [['Oak', 'Navy'], ['Walnut', 'Burgundy'], ['Ivory', 'Charcoal']] as const) {
    await button(page, 'Settings').click();
    await page.getByRole('radio', { name: wood }).check();
    await page.getByRole('radio', { name: color }).check();
    // Every label on the new table, and on the card above it, can still be read.
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('data-table', color.toLowerCase());
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    expect(await boardTiles(page)).toEqual(before);
    seen.add(await felt());
  }
  expect(seen.size).toBe(4);

  // Both are remembered, and the address bar on a phone follows the table.
  await button(page, 'Settings').click();
  await page.getByRole('radio', { name: 'Walnut' }).check();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-table', 'charcoal');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1c1f22');
  const drawn = page.locator('.tile[data-tile] image');
  await expect(drawn).toHaveCount(142);
  const broken = await drawn.evaluateAll(async (all) => {
    const sizes = await Promise.all([...new Set(all.map((i) => i.getAttribute('href')!))].map(async (src) => {
      const picture = new Image();
      picture.src = src;
      await picture.decode().catch(() => {});
      return picture.naturalWidth;
    }));
    return sizes.filter((width) => width !== 350).length;
  });
  expect(broken).toBe(0);
  await button(page, 'Undo').click();
  await expect(count(page, 'Tiles')).toHaveText('144');
});
