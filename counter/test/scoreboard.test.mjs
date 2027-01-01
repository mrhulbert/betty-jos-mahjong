import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createTestHarness } from 'wrangler';

const GAME = 'https://mrhulbert.github.io';
const PASSWORD = 'a test password';
const configPath = new URL('../wrangler.jsonc', import.meta.url).pathname;
const server = createTestHarness({ workers: [{ configPath, vars: { SCOREBOARD_PASSWORD: PASSWORD } }] });

before(() => server.listen());
beforeEach(() => server.reset());
after(() => server.close());

const count = (body, { origin = GAME, from = '192.0.2.1' } = {}) =>
  server.fetch('/count', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain', 'CF-Connecting-IP': from, ...(origin && { Origin: origin }) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const signIn = (password) =>
  server.fetch('/sign-in', { method: 'POST', body: new URLSearchParams({ password }), redirect: 'manual' });
const open = (cookie = '') => server.fetch('/', { headers: { Cookie: cookie } });
const cookieFrom = (response) => response.headers.get('Set-Cookie').split(';')[0];
/** Each table row as its cells' text, by its first cell. The first row of a name wins. */
async function rows() {
  const html = await (await open(cookieFrom(await signIn(PASSWORD)))).text();
  const found = {};
  for (const [, row] of html.matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)) {
    const [name, ...cells] = row.split(/<\/th>|<\/td>/).map((cell) => cell.replace(/<[^>]*>/g, ''));
    found[name] ??= cells.filter((cell) => cell !== '');
  }
  return found;
}

test('counts visits, starts and wins, and keeps best times by kind', async () => {
  const win = (mode, ms, helped) => ({ event: 'win', mode, ms, helped });
  const sent = [
    { event: 'visit' }, { event: 'visit' }, { event: 'start', mode: 'solvable' }, { event: 'start', mode: 'solvable' },
    { event: 'start', mode: 'daily' }, win('solvable', 300_000, true), win('solvable', 400_000, false), win('daily', 3_725_000, false),
  ];
  for (const play of sent) assert.equal((await count(play)).status, 204);
  const seen = await rows();
  for (const period of ['Today', 'Last 7 days', 'Last 30 days', 'All time']) assert.deepEqual(seen[period], ['2', '3', '3'], period);
  assert.deepEqual(seen.Classic, ['2', '2', '5:00', '6:40', '5:50']);
  assert.deepEqual(seen.Daily, ['1', '1', '1:02:05', '1:02:05', '1:02:05']);
  for (const kind of ['Relaxed', 'Challenging']) assert.deepEqual(seen[kind], ['0', '0', '–', '–', '–']);
  assert.deepEqual(seen.Random, ['0', '0', '–', '–', '–']);
  assert.deepEqual(seen['1'].slice(0, 3), ['5:00', 'Classic', 'Yes']);
});

test('counts every level the game can send', async () => {
  for (const mode of ['relaxed', 'challenging']) {
    assert.equal((await count({ event: 'start', mode })).status, 204);
    assert.equal((await count({ event: 'win', mode, ms: 240_000, helped: false })).status, 204);
  }
  const seen = await rows();
  for (const kind of ['Relaxed', 'Challenging']) assert.deepEqual(seen[kind], ['1', '1', '4:00', '4:00', '4:00']);
});

test('keeps only the ten fastest wins of each kind', async () => {
  for (let n = 12; n >= 1; n--) await count({ event: 'win', mode: 'random', ms: n * 60_000, helped: false });
  const seen = await rows();
  assert.equal(seen['10'][0], '10:00');
  assert.equal(seen['11'], undefined);
  assert.equal(seen.Random[1], '12');
});

test('refuses other sites and anything that is not a play event', async () => {
  assert.equal((await count({ event: 'visit' }, { origin: 'https://example.com' })).status, 403);
  assert.equal((await count({ event: 'visit' }, { origin: null })).status, 403);
  for (const body of ['', 'null', '{"event":"other"}', '{"event":"start","mode":"<b>"}', '{"event":"win","mode":"daily","ms":5,"helped":false}', '{"event":"win","mode":"daily","ms":"90000","helped":false}']) {
    assert.equal((await count(body)).status, 400, body);
  }
  assert.equal((await count(' '.repeat(300))).status, 413);
  assert.deepEqual((await rows())['All time'], ['0', '0', '0']);
});

test('lets the game page read the answer, so the browser logs no error', async () => {
  assert.equal((await count({ event: 'visit' })).headers.get('Access-Control-Allow-Origin'), GAME);
});

test('shows nothing without the password', async () => {
  const closed = await open();
  const text = await closed.text();
  assert.match(text, /type="password"/);
  assert.doesNotMatch(text, /Totals/);
  assert.equal((await signIn('wrong')).status, 401);
  const real = cookieFrom(await signIn(PASSWORD));
  assert.match(await (await open(real)).text(), /Totals/);
  const later = real.replace(/=(\d+)/, (_, expires) => `=${Number(expires) + 1}`);
  for (const forged of [later, '__Host-scoreboard=99999999999.' + '0'.repeat(64), '__Host-scoreboard=']) {
    assert.doesNotMatch(await (await open(forged)).text(), /Totals/);
  }
});

// The limits reset on the minute, so send enough to pass them even if one goes by midway.
test('slows down password guessing and floods', async () => {
  const guesses = [];
  for (let n = 0; n < 11; n++) guesses.push((await signIn('wrong')).status);
  assert.ok(guesses.includes(429));
  const flood = [];
  for (let n = 0; n < 121; n++) flood.push((await count({ event: 'visit' }, { from: '192.0.2.9' })).status);
  assert.ok(flood.includes(429));
});

test('stays closed until a password is set', async () => {
  const bare = createTestHarness({ workers: [{ configPath }] });
  await bare.listen();
  try {
    const response = await bare.fetch('/');
    assert.equal(response.status, 503);
    assert.match(await response.text(), /SCOREBOARD_PASSWORD/);
    assert.equal((await bare.fetch('/sign-in', { method: 'POST', body: new URLSearchParams({ password: '' }) })).status, 404);
  } finally {
    await bare.close();
  }
});
