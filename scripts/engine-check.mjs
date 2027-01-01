// Plays the production build in other browser engines over plain WebDriver.
// For machines where Playwright's own Firefox and WebKit builds are not available.
//
//   npm run build
//   node scripts/engine-check.mjs firefox  <geckodriver> [firefox binary]
//   node scripts/engine-check.mjs webkit   <WebKitWebDriver> [MiniBrowser binary]
import { spawn } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { preview } from 'vite';

const [engine, driver, binary] = process.argv.slice(2);
const sitePort = engine === 'firefox' ? 4181 : 4182;
const driverPort = sitePort + 100;
const fixtures = JSON.parse(await readFile(new URL('../tests/fixtures/daily.json', import.meta.url), 'utf8'));
const url = `http://localhost:${sitePort}/`;
const server = await preview({ root: new URL('..', import.meta.url).pathname, preview: { port: sitePort, strictPort: true }, bypassLock: true });
const process_ = spawn(driver, [`--port=${driverPort}`], { stdio: 'ignore' });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let session = '';
async function send(method, path, body) {
  const response = await fetch(`http://127.0.0.1:${driverPort}${session}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${path}: ${value.error} ${value.message}`);
  return value;
}
const run = (script, ...args) => send('POST', '/execute/sync', { script, args });
async function until(what, script, ...args) {
  for (let i = 0; i < 100; i++) {
    if (await run(`return Boolean((() => { ${script} })())`, ...args)) return;
    await pause(100);
  }
  throw new Error(`Timed out: ${what}`);
}
const results = [];
function check(name, passed, detail = '') {
  results.push({ name, passed });
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}${passed ? '' : ` ${detail}`}`);
}
const press = (name) =>
  run(`const b = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === arguments[0] && b.offsetParent).at(-1);
       if (!b) throw new Error('No button ' + arguments[0]); b.focus(); b.click();`, name);
const board = () => run(`return [...document.querySelectorAll('.tile[data-tile]')].sort((a, b) => a.dataset.slot - b.dataset.slot).map((t) => t.dataset.tile).join(' ')`);
const tiles = () => run(`return [...document.querySelectorAll('.counts dd')].at(-2).textContent`);

/** Real pointer input at a spot where the tile is on top. */
async function tap(slot) {
  const at = await run(`const t = document.querySelector('.tile[data-slot="' + arguments[0] + '"]'); const r = t.getBoundingClientRect();
    for (const fx of [.4, .15, .7, .05, .85]) for (const fy of [.45, .15, .75, .05, .9]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (document.elementFromPoint(x, y) === t) return [Math.round(x), Math.round(y)];
    }`, slot);
  await send('POST', '/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
    { type: 'pointerMove', duration: 0, x: at[0], y: at[1], origin: 'viewport' }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 },
  ] }] });
}
const key = (value) => send('POST', '/actions', { actions: [{ type: 'key', id: 'keys', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] });
const pairs = () => run(`const seen = {}; for (const t of document.querySelectorAll('.tile.free')) {
  const n = t.getAttribute('aria-label').split(',')[0].replace(/^.*\\((Flower|Season)\\)$/, '$1');
  if (seen[n]) return [seen[n], t.dataset.slot]; seen[n] = t.dataset.slot; } return null`);

try {
  for (let i = 0; ; i++) {
    try {
      await fetch(`http://127.0.0.1:${driverPort}/status`);
      break;
    } catch (error) {
      if (i > 50) throw error;
      await pause(100);
    }
  }
  const options = engine === 'firefox'
    ? { 'moz:firefoxOptions': { ...(binary && { binary }), args: ['-headless'] } }
    : { ...(binary && { 'webkitgtk:browserOptions': { binary, args: ['--automation'] } }) };
  const created = await send('POST', '/session', { capabilities: { alwaysMatch: options } });
  session = `/session/${created.sessionId}`;
  console.log(`${created.capabilities.browserName} ${created.capabilities.browserVersion}`);
  await send('POST', '/window/rect', { width: 1280, height: 860 });
  await send('POST', '/url', { url });
  await until('board', `return document.querySelector('.tile')`);
  check('opens with 144 tiles, 35 free', (await run(`return document.querySelectorAll('.tile.free').length`)) === 35 && (await tiles()) === '144');

  const [a, b] = await pairs();
  await tap(a);
  check('selects with a pointer', await run(`return document.querySelector('.tile[data-slot="' + arguments[0] + '"]').getAttribute('aria-pressed') === 'true'`, a));
  await tap(b);
  await until('match', `return [...document.querySelectorAll('.counts dd')].at(-2).textContent === '142'`);
  await key('s');
  await key('h');
  await until('hint', `return document.querySelectorAll('.tile-mark.hinted').length === 2`);
  await key('\uE00C');
  check('matches, shuffles and hints', (await tiles()) === '142');
  await mkdir('docs/screenshots', { recursive: true });
  await writeFile(`docs/screenshots/engine-${engine}.png`, Buffer.from(await send('GET', '/screenshot'), 'base64'));

  const before = await board();
  await send('POST', '/refresh', {});
  await until('board', `return document.querySelector('.tile')`);
  check('restores the board after a reload', (await board()) === before);
  await key('u');
  await key('u');
  check('undoes through the shuffle after a reload', (await tiles()) === '144');

  // The same date must deal the same board here as the frozen fixture, which other engines also match.
  for (const date of ['2026-12-31', '2024-02-29']) {
    await press('Daily Game');
    await until('calendar', `return document.querySelector('dialog .month')`);
    for (let i = 0; i < 60 && !(await run(`return Boolean(document.querySelector('[data-date="' + arguments[0] + '"]'))`, date)); i++) {
      await run(`document.querySelector('[aria-label="Previous month"]').click()`);
      await pause(20);
    }
    await run(`document.querySelector('[data-date="' + arguments[0] + '"]').click()`, date);
    await run(`document.querySelector('dialog .button.gold').click()`);
    await until('daily board', `return !document.querySelector('dialog') && document.querySelector('.tile')`);
    check(`deals the frozen board for ${date}`, (await board()) === fixtures[date]);
  }

  for (const name of ['Statistics', 'Settings', 'How to Play', 'About']) {
    await press(name);
    await until(name, `return document.querySelector('dialog')?.open`);
    await key('\uE00C');
    await until(`${name} closed`, `return !document.querySelector('dialog')`);
    check(`${name} opens, and Escape returns focus`, await run(`return document.activeElement?.textContent.trim() === arguments[0]`, name));
  }

  check('makes no outside requests', (await run(`return performance.getEntriesByType('resource').filter((r) => !r.name.startsWith(location.origin) && !r.name.startsWith('data:')).length`)) === 0);
  if (await run(`return 'serviceWorker' in navigator`)) {
    await press('Settings');
    await until('offline ready', `return document.body.textContent.includes('You can play without an internet connection.')`);
    await key('\uE00C');
    check('does not offer an update on a first visit', !(await run(`return Boolean(document.querySelector('.notice'))`)));
    await server.close();
    // A fresh visit, because geckodriver's refresh is a forced one that skips service workers.
    await send('POST', '/url', { url });
    await until('offline board', `return document.querySelector('.tile')`);
    check('reopens with the server switched off', (await board()) === fixtures['2024-02-29']);
  } else {
    console.log('skip offline check: this build has no service workers');
  }
} catch (error) {
  check('finished', false, String(error));
} finally {
  if (session) await send('DELETE', '').catch(() => {});
  process_.kill();
  await server.close().catch(() => {});
}
process.exit(results.every((r) => r.passed) ? 0 : 1);
