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
/** One table's rows as their cells' text, by first cell. A section's later tables have headings of their own. */
async function rows(section = 'Everyone', heading = '') {
  const html = await (await open(cookieFrom(await signIn(PASSWORD)))).text();
  const tables = html.split('<h2>').find((text) => text.startsWith(`${section}</h2>`)).split('<h3>');
  const part = heading ? tables.find((text) => text.startsWith(`${heading}</h3>`)) : tables[0];
  const found = {};
  for (const [, row] of part.matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)) {
    const [name, ...cells] = row.split(/<\/th>|<\/td>/).map((cell) => cell.replace(/<[^>]*>/g, ''));
    found[name] = cells.filter((cell) => cell !== '');
  }
  return found;
}

test('counts visits, starts and wins, and keeps best times by kind', async () => {
  const win = (mode, ms, helped) => ({ event: 'win', mode, ms, helped });
  const sent = [
    { event: 'visit' }, { event: 'visit' }, { event: 'start', mode: 'solvable' }, { event: 'start', mode: 'solvable' },
    { event: 'start', mode: 'daily' }, win('solvable', 300_000, true), win('solvable', 400_000, false), win('daily', 3_725_000, false),
  ];
  for (const play of sent) assert.equal((await count(play)).status, 200);
  const everyone = await rows();
  for (const period of ['Today', 'Last 7 days', 'Last 30 days', 'All time']) assert.deepEqual(everyone[period], ['0', '2', '3', '3'], period);
  const seen = await rows('Regular games');
  assert.deepEqual(seen.Classic, ['2', '2', '5:00', '6:40', '5:50']);
  assert.deepEqual(seen.Daily, ['1', '1', '1:02:05', '1:02:05', '1:02:05']);
  for (const kind of ['Relaxed', 'Challenging']) assert.deepEqual(seen[kind], ['0', '0', '–', '–', '–']);
  assert.deepEqual(seen.Random, ['0', '0', '–', '–', '–']);
  assert.deepEqual((await rows('Regular games', 'Ten fastest wins'))['1'].slice(0, 4), ['5:00', 'Not known', 'Classic', 'Yes']);
});

test('counts every level the game can send', async () => {
  for (const mode of ['relaxed', 'challenging']) {
    assert.equal((await count({ event: 'start', mode })).status, 200);
    assert.equal((await count({ event: 'win', mode, ms: 240_000, helped: false })).status, 200);
  }
  const seen = await rows('Regular games');
  for (const kind of ['Relaxed', 'Challenging']) assert.deepEqual(seen[kind], ['1', '1', '4:00', '4:00', '4:00']);
});

test('lists Big Games apart from regular ones, and counts both in the totals', async () => {
  const win = { event: 'win', mode: 'solvable', helped: false, mine: true };
  for (const play of [{ event: 'start', mode: 'solvable', big: true, mine: true }, { ...win, ms: 900_000, big: true }, { ...win, ms: 300_000 }]) {
    assert.equal((await count(play)).status, 200);
  }
  assert.deepEqual((await rows('Big Games')).Classic, ['1', '1', '15:00', '15:00', '15:00']);
  assert.deepEqual((await rows('Regular games')).Classic, ['0', '1', '5:00', '5:00', '5:00']);
  const fastest = await rows('Big Games', 'Ten fastest wins');
  assert.deepEqual(fastest['1'].slice(0, 4), ['15:00', 'You', 'Classic', 'No']);
  assert.equal(fastest['2'], undefined);
  assert.deepEqual((await rows())['All time'].slice(1), ['0', '1', '2']);
});

test('keeps only the ten fastest wins of each kind', async () => {
  for (let n = 12; n >= 1; n--) await count({ event: 'win', mode: 'random', ms: n * 60_000, helped: false });
  const seen = await rows('Regular games', 'Ten fastest wins');
  assert.equal(seen['10'][0], '10:00');
  assert.equal(seen['11'], undefined);
  assert.equal((await rows('Regular games')).Random[1], '12');
});

test('keeps the owner apart from other players, and counts players', async () => {
  const win = (mine, ms) => ({ event: 'win', mode: 'daily', ms, helped: false, mine });
  for (const play of [
    { event: 'visit', mine: true, away: 'new' }, { event: 'visit', mine: true, away: 'new' }, { event: 'visit', mine: true, away: 0 }, win(true, 500_000),
    { event: 'visit', mine: false, away: 'new' }, { event: 'visit', mine: false, away: 3 }, { event: 'visit', mine: false, away: 0 }, win(false, 400_000),
  ]) assert.equal((await count(play)).status, 200);
  // Two people came today, one of them for the first time. The owner's two devices are one more person.
  const others = await rows('Other players');
  assert.deepEqual(others.Today, ['2', '3', '0', '1']);
  assert.deepEqual(others['All time'], ['1', '3', '0', '1']);
  assert.deepEqual((await rows('You'))['All time'], ['3', '0', '1']);
  assert.deepEqual((await rows('Everyone')).Today, ['3', '6', '0', '2']);
  assert.deepEqual((await rows('Regular games', 'Best times')).Daily, ['8:20', '6:40']);
});

test('a device claimed after its first visit stops counting as another player', async () => {
  await count({ event: 'visit', mine: false, away: 'new' });
  await count({ event: 'claim', mine: true });
  await count({ event: 'claim', mine: true });
  assert.equal((await rows('Other players'))['All time'][0], '0');
  assert.equal((await rows('Everyone'))['All time'][0], '1');
});

test('keeps the totals from the first version', async () => {
  const worker = server.getWorker();
  const hour = Math.floor(Date.now() / 3_600_000);
  await count({ event: 'visit' });
  const old = await worker.getDurableObjectStorage('TOTALS', { name: 'totals' });
  for (const table of ['plays', 'wins', 'arrivals']) await old.exec(`DROP TABLE ${table}`);
  await old.exec('CREATE TABLE counts (hour INTEGER, event TEXT, mode TEXT, n INTEGER NOT NULL, ms INTEGER NOT NULL, PRIMARY KEY (hour, event, mode)) WITHOUT ROWID');
  await old.exec('CREATE TABLE best (mode TEXT, helped INTEGER, ms INTEGER, hour INTEGER)');
  await old.exec("INSERT INTO counts VALUES (?, 'visit', '', 6, 0), (?, 'start', 'solvable', 2, 0), (?, 'win', 'solvable', 2, 1316000)", hour, hour, hour);
  await old.exec("INSERT INTO best VALUES ('solvable', 1, 588000, ?), ('solvable', 1, 728000, ?)", hour, hour);
  for (const visit of [1, 2]) {
    await worker.evictDurableObject('TOTALS', { name: 'totals' });
    assert.deepEqual((await rows())['All time'], ['0', '6', '2', '2'], `restart ${visit}`);
  }
  assert.deepEqual((await rows('Regular games')).Classic, ['2', '2', '9:48', '–', '10:58']);
});

test('refuses other sites and anything that is not a play event', async () => {
  assert.equal((await count({ event: 'visit' }, { origin: 'https://example.com' })).status, 403);
  assert.equal((await count({ event: 'visit' }, { origin: null })).status, 403);
  for (const body of ['', 'null', '{"event":"other"}', '{"event":"visit","mine":"yes"}', '{"event":"start","mode":"daily","big":true}', '{"event":"start","mode":"random","big":1}', '{"event":"visit","away":32}', '{"event":"visit","away":"<b>"}', '{"event":"start","mode":"<b>"}', '{"event":"win","mode":"daily","ms":5,"helped":false}', '{"event":"win","mode":"daily","ms":"90000","helped":false}']) {
    assert.equal((await count(body)).status, 400, body);
  }
  assert.equal((await count(' '.repeat(300))).status, 413);
  assert.deepEqual((await rows())['All time'], ['0', '0', '0', '0']);
});

test('lets the game page read the answer, so the browser logs no error', async () => {
  assert.equal((await count({ event: 'visit' })).headers.get('Access-Control-Allow-Origin'), GAME);
});

test('shows nothing without the password', async () => {
  const closed = await open();
  const text = await closed.text();
  assert.match(text, /type="password"/);
  assert.doesNotMatch(text, /Everyone/);
  assert.equal((await signIn('wrong')).status, 401);
  const real = cookieFrom(await signIn(PASSWORD));
  assert.match(await (await open(real)).text(), /Everyone/);
  const later = real.replace(/=(\d+)/, (_, expires) => `=${Number(expires) + 1}`);
  for (const forged of [later, '__Host-scoreboard=99999999999.' + '0'.repeat(64), '__Host-scoreboard=']) {
    assert.doesNotMatch(await (await open(forged)).text(), /Everyone/);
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
