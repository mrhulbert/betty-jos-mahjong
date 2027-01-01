import { expect, test as base, type Page } from '@playwright/test';
import { dealDaily } from '../src/engine/deal';

/** Every test also fails on a console error, a page error or a request to another site. */
export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on('request', (request) => {
        const url = new URL(request.url());
        if (url.hostname !== 'localhost' && !['data:', 'blob:'].includes(url.protocol)) problems.push(`outside request: ${request.url()}`);
      });
      context.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(`console: ${message.text()}`);
      });
      context.on('weberror', (error) => problems.push(`page error: ${error.error().message}`));
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const tile = (page: Page, slot: number) => page.locator(`.tile[data-slot="${slot}"]`);
export const count = (page: Page, label: 'Time' | 'Tiles' | 'Matches') =>
  page.locator('.counts div', { hasText: label }).locator('dd');
export const boardTiles = (page: Page) =>
  page.locator('.tile[data-tile]').evaluateAll((all) =>
    all.map((t) => `${t.getAttribute('data-slot')}:${t.getAttribute('data-tile')}`).sort(),
  );

export async function open(page: Page, path = './') {
  await page.goto(path);
  await expect(page.locator('.tile, .finished').first()).toBeVisible();
}

/** A point on the tile that no other tile covers. */
export async function tap(page: Page, slot: number) {
  const point = await tile(page, slot).evaluate((element) => {
    const box = element.getBoundingClientRect();
    for (const fx of [0.4, 0.15, 0.7, 0.05, 0.85]) for (const fy of [0.45, 0.15, 0.75, 0.05, 0.9]) {
      const x = box.left + box.width * fx;
      const y = box.top + box.height * fy;
      if (document.elementFromPoint(x, y) === element) return { x, y };
    }
    return null;
  });
  if (!point) throw new Error(`Tile ${slot} is completely covered.`);
  await page.mouse.click(point.x, point.y);
}

/** Two free slots that match, read from the board as a player would see it. */
export async function findPair(page: Page): Promise<[number, number]> {
  const pair = await page.locator('.tile.free').evaluateAll((all) => {
    const seen = new Map<string, number>();
    for (const t of all) {
      const name = t.getAttribute('aria-label')!.split(',')[0]!.replace(/^.*\((Flower|Season|Wildlife|Park)\)$/, '$1');
      const slot = Number(t.getAttribute('data-slot'));
      if (seen.has(name)) return [seen.get(name)!, slot];
      seen.set(name, slot);
    }
    return null;
  });
  if (!pair) throw new Error('No match on the board.');
  return pair as [number, number];
}

export async function playWitness(page: Page, date: string, from = 0, to = 72) {
  for (const [a, b] of dealDaily(date).witness.slice(from, to)) {
    await tap(page, a);
    await tap(page, b);
  }
}

export async function openToday(page: Page) {
  await page.getByRole('button', { name: /^Daily Game/ }).click();
  await button(page, "Play Today's Game").click();
}

export const restore = (page: Page, text: string) =>
  page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
