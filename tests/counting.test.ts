import { afterEach, expect, it, vi } from 'vitest';
import { BIG_MODES, readEvent } from '../counter/src/events';
import { report, timeAway, type PlayEvent } from '../src/counting';
import { REGULAR_MODES } from '../src/game/game';
import { World } from './helpers';

const BOARD = 'https://scoreboard.example';
afterEach(() => vi.unstubAllGlobals());

function page(origin: string, onLine = true) {
  const fetch = vi.fn((_url: string, _init: RequestInit) => Promise.reject(new Error('down')));
  vi.stubGlobal('location', { origin });
  vi.stubGlobal('navigator', { onLine });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

it('reports each start and win once, in the form the scoreboard accepts', async () => {
  const world = new World();
  const session = await world.open();
  const plays: PlayEvent[] = [];
  session.onPlay = (play) => plays.push(play);
  session.openDaily('2027-01-10');
  expect(plays).toEqual([]);
  const { dealDaily } = await import('../src/engine/deal');
  const [first, ...rest] = dealDaily('2027-01-10').witness;
  session.select(first![0]);
  expect(plays).toEqual([{ event: 'start', mode: 'daily' }]);
  session.select(first![1]);
  session.hint();
  world.pass(90);
  for (const [a, b] of rest) {
    session.select(a);
    session.select(b);
  }
  expect(plays.slice(1)).toEqual([{ event: 'win', mode: 'daily', ms: 90_000, helped: true }]);
  for (const play of plays) expect(readEvent(JSON.stringify(play))).toEqual(play);
});

it('says when a game is a Big Game, at its start and its end', async () => {
  const world = new World();
  const session = await world.open();
  const plays: PlayEvent[] = [];
  session.onPlay = (play) => plays.push(play);
  session.newGame('large');
  for (let turn = 0; turn < 2_000 && !session.getState().game.won; turn++) {
    const [pair] = session.getState().pairs;
    if (pair) pair.forEach((slot) => session.select(slot));
    else {
      // A dead end: step back to where a shuffle can lead somewhere new.
      for (let back = 0; back < 8; back++) session.undo();
      session.shuffle();
    }
  }
  session.newGame('regular');
  session.select(session.getState().pairs[0]![0]);
  expect(plays).toMatchObject([{ event: 'start', big: true }, { event: 'win', big: true }, { event: 'start' }]);
  expect(plays[2]).not.toHaveProperty('big');
});

it('has every kind of game on the scoreboard', () => {
  for (const mode of [...REGULAR_MODES, 'daily'] as const) {
    const start: PlayEvent = { event: 'start', mode };
    expect(readEvent(JSON.stringify(start))).toEqual(start);
    const big: PlayEvent = { ...start, big: true };
    expect(readEvent(JSON.stringify(big))).toEqual(mode === 'daily' ? null : big);
  }
  expect([...BIG_MODES]).toEqual([...REGULAR_MODES]);
});

it('sends only from the published game, only online, and survives a failure', async () => {
  const sent = page('https://mrhulbert.github.io');
  report({ event: 'visit' }, BOARD);
  await Promise.resolve();
  expect(sent).toHaveBeenCalledOnce();
  expect(sent.mock.calls[0]![0]).toBe(`${BOARD}/count`);
  expect(sent.mock.calls[0]![1]).toMatchObject({ body: '{"event":"visit","mine":false}', credentials: 'omit' });

  for (const quiet of [page('http://localhost:4173'), page('https://mrhulbert.github.io', false)]) {
    report({ event: 'visit' }, BOARD);
    expect(quiet).not.toHaveBeenCalled();
  }
  const off = page('https://mrhulbert.github.io');
  report({ event: 'visit' }, '');
  expect(off).not.toHaveBeenCalled();
});

it('tells a new player from a returning one by days alone', () => {
  expect(timeAway(null, '2027-03-15')).toBe('new');
  expect(timeAway('nonsense', '2027-03-15')).toBe('new');
  expect(timeAway('2027-03-15', '2027-03-15')).toBe(0);
  expect(timeAway('2027-03-13', '2027-03-15')).toBe(2);
  expect(timeAway('2026-01-01', '2027-03-15')).toBe(31);
  expect(timeAway('2027-03-16', '2027-03-15')).toBe(0);
});
