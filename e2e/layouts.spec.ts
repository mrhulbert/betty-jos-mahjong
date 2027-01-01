import type { Page } from '@playwright/test';
import { boardTiles, button, count, expect, findPair, open, tap, test } from './fixtures';

const LAYOUTS = ['Pyramid', 'Fortress', 'Butterfly', 'Great Turtle', 'Great Pyramid'];
const isLarge = (layout: string) => layout.startsWith('Great');
const tiles = (layout: string) => (isLarge(layout) ? 288 : 144);

async function choose(page: Page, layout: string) {
  if (await button(page, 'Menu').isVisible()) await button(page, 'Menu').click();
  await button(page, 'Settings').click();
  await page.getByRole('radio', { name: new RegExp(`^${layout}`) }).check();
  await page.keyboard.press('Escape');
}
/** Deals a new board of the right size. */
async function deal(page: Page, layout: string) {
  const other = button(page, isLarge(layout) ? 'Big Game' : 'Regular Game');
  if (await other.isVisible()) await other.click();
  await button(page, 'New Game').click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'New Game', exact: true });
  if (await confirm.isVisible()) await confirm.click();
}

test('each layout is chosen in Settings, dealt next, kept through a reload and counted on its own', async ({ page }) => {
  await open(page);
  const name = page.locator('.layout-name');
  await expect(name).toHaveText('Turtle');
  for (const layout of LAYOUTS) {
    const before = await boardTiles(page);
    await choose(page, layout);
    expect(await boardTiles(page)).toEqual(before);
    await deal(page, layout);
    await expect(name).toHaveText(layout);
    await expect(count(page, 'Tiles')).toHaveText(String(tiles(layout)));
    for (const slot of await findPair(page)) await tap(page, slot);
    await expect(count(page, 'Tiles')).toHaveText(String(tiles(layout) - 2));
  }
  const board = await boardTiles(page);
  await page.reload();
  await expect(name).toHaveText(LAYOUTS.at(-1)!);
  expect(await boardTiles(page)).toEqual(board);
  await button(page, 'Statistics').click();
  const started = page.getByRole('row', { name: /^Games started/ });
  for (const layout of LAYOUTS) {
    await button(page, layout).click();
    await expect(started).toHaveText('Games started0100');
  }
  await button(page, 'Turtle').click();
  await expect(started).toHaveText('Games started0000');
});

test('every layout fits, and every free tile can be tapped, at every size', async ({ page }) => {
  await open(page);
  // The longest name a level has, beside the longest a layout has.
  await choose(page, 'Challenging');
  for (const layout of LAYOUTS) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await choose(page, layout);
    await deal(page, layout);
    await expect(page.locator('.layout-name')).toHaveText(layout);
    for (const [width, height] of [[1440, 900], [1024, 700], [844, 390], [390, 844], [360, 740], [320, 568]] as const) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.evaluate(() => {
        const board = document.querySelector('.board-viewport')!.getBoundingClientRect();
        const problems: string[] = [];
        for (const tile of document.querySelectorAll('.tile')) {
          const box = tile.getBoundingClientRect();
          if (box.left < board.left || box.top < board.top || box.right > board.right || box.bottom > board.bottom) problems.push(`outside: ${tile.getAttribute('aria-label')}`);
          const middle = document.elementFromPoint(box.left + box.width * 0.4, box.top + box.height * 0.45);
          if (tile.classList.contains('free') && middle !== tile) problems.push(`covered: ${tile.getAttribute('aria-label')}`);
        }
        const mode = document.querySelector('.mode')!;
        if (mode.scrollWidth > mode.clientWidth) problems.push('the name of the game is cut off');
        if (document.documentElement.scrollWidth > innerWidth) problems.push('the page scrolls sideways');
        return problems;
      }), { message: `${layout} at ${width} by ${height}` }).toEqual([]);
    }
  }
});

test('the Big Game and the regular game each wait where they were left', async ({ page }) => {
  await open(page);
  for (const slot of await findPair(page)) await tap(page, slot);
  const regular = await boardTiles(page);
  await button(page, 'Big Game').click();
  await expect(page.locator('.mode')).toHaveText('ClassicGreat TurtleRegular Game');
  await expect(count(page, 'Tiles')).toHaveText('288');
  for (const slot of await findPair(page)) await tap(page, slot);
  const large = await boardTiles(page);
  await button(page, 'New Game').click();
  await expect(page.getByRole('dialog')).toContainText('Your Regular Game stays as you left it.');
  await button(page, 'Keep Playing').click();
  await page.reload();
  await expect(count(page, 'Tiles')).toHaveText('286');
  expect(await boardTiles(page)).toEqual(large);
  await button(page, 'Regular Game').click();
  expect(await boardTiles(page)).toEqual(regular);
  await button(page, 'Big Game').click();
  expect(await boardTiles(page)).toEqual(large);
});
