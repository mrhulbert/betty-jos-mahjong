import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import type { Page } from '@playwright/test';
import { dealDaily } from '../src/engine/deal';
import { boardTiles, button, count, expect, open, openToday, playWitness, test } from './fixtures';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
};

/** A plain static host that can be switched off for real, or given a new version of the site. */
async function host(source: string, base: string) {
  const folder = await mkdtemp(join(tmpdir(), 'betty-'));
  await cp(source, folder, { recursive: true });
  const asked: string[] = [];
  const control = { hold: null as RegExp | null, slow: null as RegExp | null };
  const listener = createServer(async (request, response) => {
    const path = new URL(request.url!, 'http://localhost').pathname;
    asked.push(path.slice(base.length));
    if (control.hold?.test(path)) return; // Never answered.
    if (control.slow?.test(path)) await new Promise((done) => setTimeout(done, 1500));
    const file = path === base ? 'index.html' : path.slice(base.length);
    try {
      if (!path.startsWith(base)) throw new Error('outside');
      const body = await readFile(join(folder, file));
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  const listen = (port: number) => new Promise<void>((resolve) => listener.listen(port, 'localhost', resolve));
  await listen(0);
  const { port } = listener.address() as AddressInfo;
  return {
    url: `http://localhost:${port}${base}`,
    folder,
    /** Every address asked for, in order. */
    asked,
    control,
    stop: () => close(listener),
    start: () => listen(port),
    clean: async () => {
      await close(listener);
      await rm(folder, { recursive: true, force: true });
    },
  };
}
const close = (server: Server) =>
  new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });

/** Every picture on the board arrives and can be drawn. */
const picturesDrawn = (page: Page, set: string) =>
  page.evaluate(async (set) => {
    const wanted = [...new Set([...document.querySelectorAll('.tile[data-tile] image')].map((e) => e.getAttribute('href')!))];
    await Promise.all(wanted.map((href) => Object.assign(new Image(), { src: href }).decode()));
    return wanted.length > 30 && wanted.every((href) => href.includes(`/${set}-`));
  }, set);

async function offlineReady(page: Page) {
  await button(page, 'Settings').click();
  await expect(page.getByText('You can play without an internet connection.')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('.notice')).toHaveCount(0);
}

for (const [name, folder, base] of [['site root', 'dist', '/'], ['repository path', 'dist-sub', '/betty/']] as const) {
  test(`plays fully offline from a cold start at a ${name}`, async ({ page, context }) => {
    const site = await host(folder, base);
    try {
      await page.clock.setFixedTime(new Date(2027, 0, 10, 12));
      await open(page, site.url);
      await offlineReady(page);
      const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
      expect(scope).toBe(site.url);
      await openToday(page);
      await playWitness(page, '2027-01-10', 0, 2);
      await page.close();
      await site.stop();

      // A new day, with no network at all.
      const later = await context.newPage();
      await later.clock.setFixedTime(new Date(2027, 0, 11, 8));
      await open(later, site.url);
      await expect(count(later, 'Tiles')).toHaveText('140');
      await expect.poll(() => later.evaluate(() => document.fonts.check("20px 'Libre Caslon Text'"))).toBe(true);
      await later.getByRole('button', { name: /^Daily Game/ }).click();
      await later.locator('[data-date="2027-01-11"]').click();
      await button(later, "Play Today's Game").click();
      const expected = dealDaily('2027-01-11').board.map((tile, slot) => `${slot}:${tile}`).sort();
      expect(await boardTiles(later)).toEqual(expected);
      expect(await picturesDrawn(later, 'chinese')).toBe(true);
      // A set that has never been on screen was saved as well.
      await button(later, 'Settings').click();
      await later.getByLabel('American Road Signs').check();
      await later.keyboard.press('Escape');
      expect(await picturesDrawn(later, 'signs')).toBe(true);
      await button(later, 'Settings').click();
      await later.getByLabel('Backyard Birds').check();
      await later.keyboard.press('Escape');
      expect(await picturesDrawn(later, 'birds')).toBe(true);
      for (const wood of ['Oak', 'Walnut']) {
        await button(later, 'Settings').click();
        await later.getByRole('radio', { name: wood }).check();
        await later.keyboard.press('Escape');
        await expect(later.locator(`.tile[data-tile] image[href*="/birds-"]`).first()).toBeVisible();
        expect(await picturesDrawn(later, 'birds')).toBe(true);
      }
    } finally {
      await site.clean();
    }
  });
}

test('the board comes before offline saving, and the rest is picked up on a later visit', async ({ browser }) => {
  // Its own context, because losing the connection halfway rightly leaves errors in the console.
  const context = await browser.newContext();
  const page = await context.newPage();
  const site = await host('dist', '/');
  try {
    site.control.slow = /chinese-dots-1-/;
    site.control.hold = /(birds|signs)-/;
    await open(page, site.url);
    await expect.poll(() => site.asked.some((path) => /chinese-dots-1-/.test(path))).toBe(true);
    await page.waitForTimeout(500);
    expect(site.asked).not.toContain('sw.js');

    // The game and the tiles in use are saved, though the other sets never arrive.
    await page.evaluate(async () => void (await navigator.serviceWorker.ready));
    await button(page, 'Settings').click();
    await expect(page.getByText('The game is ready to play offline.')).toBeVisible();
    await page.close();
    await site.stop();
    const offline = await context.newPage();
    await open(offline, site.url);
    expect(await picturesDrawn(offline, 'chinese')).toBe(true);
    await offline.close();

    site.control.hold = null;
    await site.start();
    const later = await context.newPage();
    await open(later, site.url);
    await offlineReady(later);
    await site.stop();
    await button(later, 'Settings').click();
    await later.getByLabel('Backyard Birds').check();
    await later.keyboard.press('Escape');
    expect(await picturesDrawn(later, 'birds')).toBe(true);
  } finally {
    await context.close();
    await site.clean();
  }
});

test('an update waits for the player and keeps the game', async ({ page }) => {
  const site = await host('dist', '/');
  try {
    await open(page, site.url);
    await offlineReady(page);
    await openToday(page);
    const date = await page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    await playWitness(page, date, 0, 3);
    const board = await boardTiles(page);

    const index = join(site.folder, 'index.html');
    await writeFile(index, (await readFile(index, 'utf8')).replace('<html lang="en">', '<html lang="en" data-version="two">'));
    const worker = join(site.folder, 'sw.js');
    await writeFile(worker, (await readFile(worker, 'utf8')).replace(/PREFIX \+ "\w+"/, 'PREFIX + "version-two"'));
    site.asked.length = 0;
    await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));

    await expect(page.getByText('A newer version is ready.')).toBeVisible();
    // Pictures that have not changed are carried over, not downloaded again.
    expect(site.asked).toContain('');
    expect(site.asked.filter((path) => path.startsWith('assets/'))).toEqual([]);
    expect(await boardTiles(page)).toEqual(board);
    // The notice never covers a tile.
    const notice = (await page.locator('.notice').boundingBox())!;
    const highest = await page.locator('.tile').evaluateAll((all) => Math.min(...all.map((t) => t.getBoundingClientRect().top)));
    expect(notice.y + notice.height).toBeLessThanOrEqual(highest);
    await expect(page.locator('html')).not.toHaveAttribute('data-version', 'two');
    // If moves cannot be stored, updating would lose them, so it asks first.
    await page.evaluate(() => {
      const { put } = IDBObjectStore.prototype;
      (window as unknown as { mend: () => void }).mend = () => (IDBObjectStore.prototype.put = put);
      IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
    });
    await button(page, 'Shuffle').click();
    await expect(page.getByText('not being saved')).toBeVisible();
    await button(page, 'Update Now').click();
    await expect(page.getByRole('dialog')).toContainText('Update without saving?');
    await button(page, 'Not Now').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-version', 'two');
    await page.evaluate(() => (window as unknown as { mend: () => void }).mend());
    const shuffled = await boardTiles(page);
    await button(page, 'Update Now').click();
    await expect(page.locator('html')).toHaveAttribute('data-version', 'two');
    await expect(count(page, 'Tiles')).toHaveText('138');
    expect(await boardTiles(page)).toEqual(shuffled);
    const pictures = (await readdir(join(site.folder, 'assets'))).filter((name) => name.endsWith('.webp')).length;
    const saved = await page.evaluate(async () => (await (await caches.open((await caches.keys()).at(-1)!)).keys()).filter((r) => r.url.endsWith('.webp')).length);
    expect(saved).toBe(pictures);
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(1);
  } finally {
    await site.clean();
  }
});

test('the manifest and every icon resolve at both addresses', async ({ request }) => {
  for (const url of ['http://localhost:4173/', 'http://localhost:4174/betty/']) {
    const response = await request.get(`${url}manifest.webmanifest`);
    const manifest = await response.json();
    expect(manifest.name).toBe("Betty Jo's Mahjong");
    expect(new URL(manifest.start_url, response.url()).href).toBe(url);
    expect(new URL(manifest.scope, response.url()).href).toBe(url);
    expect(manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`)).toEqual([
      '192x192 any', '512x512 any', '512x512 maskable',
    ]);
    for (const path of [...manifest.icons.map((i: { src: string }) => i.src), 'icons/apple-touch-icon.png', 'icons/icon.svg']) {
      const icon = await request.get(new URL(path, url).href);
      expect(icon.status(), path).toBe(200);
      expect(icon.headers()['content-type']).toContain('image/');
    }
  }
});
