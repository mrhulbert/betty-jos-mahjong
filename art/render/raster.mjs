// Turns each flat drawing into a color picture, a picture of which shape is on top, and its soft washes.
// node art/render/raster.mjs <work folder> [name ...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [work, ...wanted] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(`${work}/jobs.json`));
const font = readFileSync(new URL('../../src/fonts/atkinson-hyperlegible-latin-700-normal.woff2', import.meta.url)).toString('base64');
const browser = await chromium.launch();
const queue = jobs.filter((job) => !wanted.length || wanted.includes(job.out));
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1800, height: 2400 } });
  for (let job; (job = queue.shift()); ) {
    const base = `${work}/${job.out}`;
    mkdirSync(base.slice(0, base.lastIndexOf('/')), { recursive: true });
    const show = async (svg) => {
      await page.setContent(`<style>@font-face{font-family:'Atkinson Hyperlegible';font-weight:700;src:url(data:font/woff2;base64,${font})}*{margin:0;background:transparent}svg{display:block}</style>${svg}`);
      await page.evaluate(() => document.fonts.ready);
    };
    const shoot = (name) => page.screenshot({ path: `${base}.${name}.png`, omitBackground: true });
    if (job.plate) {
      await show(job.plate); await shoot('plate');
      await show(job.paint); await shoot('paint');
    }
    if (!job.ink) continue;
    await show(job.ink);
    const washed = await page.evaluate(() => {
      const all = [...document.querySelectorAll('svg *')].filter((e) => !e.closest('defs') && !e.children.length);
      if (!document.querySelector('.wash')) return false;
      for (const e of all) if (!e.matches('.wash')) e.style.visibility = 'hidden';
      return true;
    });
    if (washed) {
      await shoot('wash');
      await page.evaluate(() => document.querySelectorAll('svg *').forEach((e) => { if (e.matches('.wash')) e.remove(); else e.style.visibility = ''; }));
    }
    await shoot('ink');
    const kinds = await page.evaluate(() => [...document.querySelectorAll('svg :is(path,circle,ellipse,rect,text)')].filter((e) => !e.closest('defs')).map((e, n) => {
      const look = getComputedStyle(e);
      const fill = look.fill !== 'none';
      const id = n + 1;
      const color = `rgb(${id >> 8},${id & 255},${(id * 91) % 256})`;
      if (look.stroke !== 'none') e.style.stroke = color;
      if (fill) e.style.fill = color;
      e.style.shapeRendering = 'crispEdges';
      for (let up = e; up?.style; up = up.parentElement) up.style.opacity = 1;
      return fill ? 'fill' : 'line';
    }));
    await shoot('shape');
    writeFileSync(`${base}.kinds.json`, JSON.stringify(kinds));
  }
}));
await browser.close();
