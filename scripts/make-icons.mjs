// Draws the PNG icons from public/icons/icon.svg. Run with: npm run icons
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const folder = new URL('../public/icons/', import.meta.url);
const svg = await readFile(new URL('icon.svg', folder), 'utf8');
// Masked and Apple icons are cropped by the system, so the felt must reach every edge.
const square = svg.replace('rx="96"', '');
const inset = square.replace('<g id="tile"', '<g id="tile" transform="translate(256 256) scale(.78) translate(-255 -253)"');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, source] of [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, inset],
  ['apple-touch-icon.png', 180, square],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`);
  await page.screenshot({ path: new URL(name, folder).pathname, omitBackground: true });
}
await browser.close();
