import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { button, count, expect, findPair, open, tap, test, tile } from './fixtures';

const DIALOGS = ['Daily Game', 'Statistics', 'Settings', 'How to Play', 'About'];

test('no accessibility violations on the board or in any dialog', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
  };
  await check('board');
  for (const name of DIALOGS) {
    await page.locator('nav').getByRole('button', { name }).click();
    await check(name);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('nav').getByRole('button', { name })).toBeFocused();
  }
});

test('the whole game works from the keyboard', async ({ page }) => {
  await open(page);
  // The board is a single tab stop.
  await page.locator('.tools button').last().focus();
  await page.keyboard.press('Tab');
  const focused = () => page.evaluate(() => Number(document.activeElement?.getAttribute('data-slot') ?? -1));
  expect(await focused()).toBeGreaterThanOrEqual(0);

  // Arrows travel the board. tests/boardView.test.ts proves they can reach every free tile.
  const reached = new Set([await focused()]);
  const queue = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
  for (let i = 0; i < 400 && reached.size < 35; i++) {
    await page.keyboard.press(queue[Math.floor(i / (3 + (i % 5))) % 4]!);
    reached.add(await focused());
  }
  expect(reached.size).toBeGreaterThan(25);

  const [a, b] = await findPair(page);
  await tile(page, a).focus();
  await page.keyboard.press('Enter');
  await expect(tile(page, a)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(tile(page, a)).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Space');
  await tile(page, b).focus();
  await page.keyboard.press('Space');
  await expect(count(page, 'Tiles')).toHaveText('142');
  // Focus carries on from a neighbour instead of falling off the board.
  await expect.poll(focused).toBeGreaterThanOrEqual(0);

  await page.keyboard.press('u');
  await expect(count(page, 'Tiles')).toHaveText('144');
  await page.keyboard.press('h');
  await expect(page.locator('.tile-mark.hinted')).toHaveCount(2);
  await expect(page.locator('.sr[role=status]')).toContainText('Hint:');
  await page.keyboard.press('s');
  await expect(page.locator('.sr[role=status]')).toContainText('Shuffled.');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('p');
  await page.keyboard.press('m');
  await expect(button(page, 'Sound Off')).toBeVisible();
  await page.keyboard.press('m');

  // Browser shortcuts, dialogs and inputs are left alone.
  await page.keyboard.press('Control+u');
  await page.keyboard.press('Alt+s');
  await expect(page.locator('.sr[role=status]')).not.toContainText('Undone');
  await button(page, 'Settings').click();
  const before = await page.locator('.tile[data-tile]').evaluateAll((t) => t.map((e) => e.getAttribute('data-tile')).join());
  await page.getByLabel('Volume').focus();
  for (const key of ['u', 's', 'h', 'p']) await page.keyboard.press(key);
  await page.keyboard.press('Escape');
  expect(await page.locator('.tile[data-tile]').evaluateAll((t) => t.map((e) => e.getAttribute('data-tile')).join())).toBe(before);
  await expect(button(page, 'Settings')).toBeFocused();
});

test('About shows the dedication exactly', async ({ page }) => {
  await open(page);
  await button(page, 'About').click();
  const words = page.locator('.dedication');
  expect((await words.innerText()).split('\n').filter(Boolean)).toEqual([
    "Betty Jo's Mahjong",
    'Made to honor Betty Jo.',
    'One pair at a time.',
    'Road Signs Sue -- Road Signs!',
  ]);
  await expect(words.locator('em')).toHaveText('One pair at a time.');
  await expect(words.locator('strong')).toHaveText('Road Signs Sue -- Road Signs!');
});

test('the calendar moves by keyboard and never past today', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2028, 2, 2, 9));
  await open(page);
  await page.getByRole('button', { name: /^Daily Game/ }).click();
  await page.locator('[data-date="2028-03-02"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-date="2028-03-02"]')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-date="2028-02-29"]')).toBeFocused();
  await page.keyboard.press('PageUp');
  await expect(page.getByRole('heading', { name: 'January 2028' })).toBeVisible();
});

test('sounds play for a tap, a match, an undo and a shuffle, and mute silences them', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { started: number };
    w.started = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...args) {
      w.started++;
      return start.apply(this, args);
    };
    for (const type of [AudioBufferSourceNode, OscillatorNode]) {
      const own = type.prototype.start;
      if (own === AudioScheduledSourceNode.prototype.start) continue;
      type.prototype.start = function (...args: [number?]) {
        w.started++;
        return own.apply(this, args);
      };
    }
  });
  await open(page);
  const heard = async (act: () => Promise<unknown>) => {
    await page.evaluate(() => ((window as unknown as { started: number }).started = 0));
    await act();
    return page.evaluate(() => (window as unknown as { started: number }).started);
  };
  const [a, b] = await findPair(page);
  const tapCount = await heard(() => tap(page, a));
  const matchCount = await heard(() => tap(page, b));
  const undoCount = await heard(() => page.keyboard.press('u'));
  const shuffleCount = await heard(() => page.keyboard.press('s'));
  expect([tapCount > 0, matchCount === tapCount * 2, undoCount === tapCount, shuffleCount > matchCount]).toEqual([true, true, true, true]);
  await page.keyboard.press('m');
  expect(await heard(() => page.keyboard.press('s'))).toBe(0);
});

test('reduced motion removes matched tiles at once', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page);
  const [a, b] = await findPair(page);
  await tap(page, a);
  await tap(page, b);
  await expect(count(page, 'Tiles')).toHaveText('142');
  expect(await page.locator('.tile.leaving').evaluateAll((t) => t.every((e) => getComputedStyle(e).display === 'none'))).toBe(true);
  await context.close();
});

const SIZES = [
  ['desktop', 1920, 1080], ['laptop', 1280, 720], ['narrow laptop', 1024, 700], ['tablet', 768, 1024],
  ['phone upright', 390, 844], ['small phone upright', 320, 568], ['phone sideways', 844, 390], ['small phone sideways', 667, 375],
] as const;

for (const size of ['regular board', 'Big Game']) test(`the whole ${size} and every control fit at common sizes`, async ({ page }) => {
  await open(page);
  if (size === 'Big Game') await button(page, 'Big Game').click();
  for (const [name, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(120);
    const found = await page.evaluate(() => {
      const visible = (e: Element) => (e as HTMLElement).offsetParent !== null;
      const inside = (e: Element) => {
        const r = e.getBoundingClientRect();
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      };
      const controls = [...document.querySelectorAll('button:not(.tile)')].filter(visible);
      const tiles = [...document.querySelectorAll('.tile')];
      const covered = controls.filter((c) => {
        const r = c.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !top || !c.contains(top);
      });
      return {
        outside: [...controls, ...tiles].filter((e) => !inside(e)).map((e) => e.textContent || e.getAttribute('data-slot')),
        small: controls.filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5).map((e) => e.textContent),
        covered: covered.map((e) => e.textContent),
        scrolls: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(found, name).toEqual({ outside: [], small: [], covered: [], scrolls: false });
  }
});

test('zoomed in, the keyboard, a hint and a pause all keep their place', async ({ page }) => {
  await open(page);
  const surface = page.locator('.board-surface');
  const transform = () => surface.evaluate((e) => e.style.transform);
  /** How much of the tile shows, from 0 to 1. */
  const shown = (slot: number) =>
    tile(page, slot).evaluate((element) => {
      const t = element.getBoundingClientRect();
      const v = element.closest('.board-viewport')!.getBoundingClientRect();
      const w = Math.min(t.right, v.right) - Math.max(t.left, v.left);
      const h = Math.min(t.bottom, v.bottom) - Math.max(t.top, v.top);
      return Math.max(0, w) * Math.max(0, h) / (t.width * t.height);
    });
  const focused = () => page.evaluate(() => Number(document.activeElement?.getAttribute('data-slot') ?? -1));

  for (let i = 0; i < 3; i++) await button(page, 'Zoom In').click();
  await page.locator('.tools button').last().focus();
  await page.keyboard.press('Tab');
  expect(await shown(await focused())).toBeGreaterThan(0.99);
  for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.press(key);
    expect(await shown(await focused())).toBeGreaterThan(0.99);
  }

  await page.keyboard.press('h');
  const pair = await page.locator('.tile[aria-label*=hinted]').evaluateAll((all) => all.map((t) => Number(t.getAttribute('data-slot'))));
  expect(pair).toHaveLength(2);
  for (const slot of pair) expect(await shown(slot)).toBeGreaterThan(0.99);

  // The hint puts the keyboard on one of its two tiles, and not always the one drawn first.
  const hinted = await focused();
  expect(pair).toContain(hinted);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 6; i++) if (await button(page, 'Zoom In').getAttribute('aria-disabled') === 'false') await button(page, 'Zoom In').click();
  await expect(button(page, 'Zoom In')).toHaveAttribute('aria-disabled', 'true');
  await tile(page, hinted).focus();
  const before = await transform();
  await page.keyboard.press('p');
  await expect(button(page, 'Zoom In')).toHaveAttribute('aria-disabled', 'true');
  await expect(button(page, 'Fit Board')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(tile(page, hinted)).toBeFocused();
  expect(await transform()).toBe(before);
  await expect(button(page, 'Fit Board')).toHaveAttribute('aria-disabled', 'false');
});

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('pinch zooms, a drag pans without choosing, a tap chooses, Fit Board returns', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Synthetic multi-touch needs the Chromium protocol.');
    await open(page);
    const client = await page.context().newCDPSession(page);
    const touch = (type: string, ...points: [number, number][]) =>
      client.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const scale = (p: Page) =>
      p.locator('.board-surface').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);

    await touch('touchStart', [180, 400], [210, 400]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [180 - i * 8, 400], [210 + i * 8, 400]);
    await touch('touchEnd');
    expect(await scale(page)).toBeGreaterThan(2);
    await expect(page.locator('.tile[aria-pressed=true]')).toHaveCount(0);

    const x = () => page.locator('.board-surface').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
    const before = await x();
    await touch('touchStart', [200, 400]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [200 + i * 12, 400]);
    await touch('touchEnd');
    expect(await x()).toBeGreaterThan(before + 30);
    await expect(page.locator('.tile[aria-pressed=true]')).toHaveCount(0);

    // Chromium swallows a tap that lands within moments of a fast drag.
    await page.waitForTimeout(600);
    const slot = await page.evaluate(() => {
      for (const t of document.querySelectorAll('.tile.free')) {
        const r = t.getBoundingClientRect();
        const cx = r.left + r.width * 0.4;
        const cy = r.top + r.height * 0.4;
        if (document.elementFromPoint(cx, cy) === t) return { id: t.getAttribute('data-slot'), cx, cy };
      }
      return null;
    });
    await page.touchscreen.tap(slot!.cx, slot!.cy);
    await expect(tile(page, Number(slot!.id))).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'Fit Board').click();
    expect(await scale(page)).toBe(1);
  });
});
