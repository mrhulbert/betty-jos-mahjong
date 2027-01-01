import { beforeEach, describe, expect, it } from 'vitest';
import { freeSlots, isFree, type Board } from '../src/engine/rules';
import { dealDaily } from '../src/engine/deal';
import { TURTLE } from '../src/engine/layout';
import { tilesMatch } from '../src/engine/tiles';
import { dailyResults, dailyStats, regularStats } from '../src/game/records';
import { InvalidSave } from '../src/storage/schema';
import { World } from './helpers';

let w: World;
beforeEach(async () => {
  w = new World();
  await w.open();
});
const state = () => w.session.getState();

/** Clears a board along its witness, so no assistance is used. */
async function winUnassisted(seconds: number, witness: readonly (readonly [number, number])[]) {
  witness.forEach(([a, b], i) => {
    w.session.select(a);
    if (i === 0) w.pass(seconds);
    w.session.select(b);
  });
  expect(w.game.won).toBe(true);
}

describe('selection and matching', () => {
  it('selects, clears, transfers and ignores blocked taps', () => {
    const [a, b] = state().pairs[0]!;
    const other = freeSlots(TURTLE, w.game.current).find((s) => s !== a && !tilesMatch(w.game.current[s]!, w.game.current[a]!))!;
    const blocked = w.game.current.findIndex((_, s) => !isFree(TURTLE, w.game.current, s));
    w.session.select(blocked);
    expect(state().selected).toBeNull();
    expect(w.game.started).toBe(false);
    w.session.select(a);
    expect(state().selected).toBe(a);
    w.session.select(blocked);
    expect(state().selected).toBe(a);
    w.session.select(a);
    expect(state().selected).toBeNull();
    w.session.select(other);
    w.session.select(a);
    expect(state().selected).toBe(a);
    w.session.select(b);
    expect(w.game.history).toHaveLength(1);
    // Rapid extra taps on tiles that are still fading do nothing.
    w.session.select(b);
    w.session.select(a);
    expect(w.game.pairsMatched).toBe(1);
    expect(state().selected).toBeNull();
  });

  it('cycles hints through distinct pairs and never plays', () => {
    const pairs = state().pairs;
    expect(pairs.length).toBeGreaterThan(1);
    const seen = pairs.map(() => {
      w.session.hint();
      return state().hint;
    });
    expect(seen).toEqual(pairs);
    w.session.hint();
    expect(state().hint).toEqual(pairs[0]);
    expect(w.game.history).toHaveLength(0);
    expect(w.game.hints).toBe(pairs.length + 1);
    w.session.select(pairs[0]![0]);
    expect(state().hint).toBeNull();
  });
});

describe('undo, shuffle and restart', () => {
  it('undoes through a shuffle after a reload, to the exact deal', async () => {
    const original = w.game.original;
    w.matchOne();
    w.pass(3);
    w.matchOne();
    w.session.shuffle();
    w.matchOne();
    const boards: Board[] = [w.game.current];
    await w.session.flush();
    await w.open();
    expect(w.game.current).toEqual(boards[0]);
    const elapsed = w.session.elapsed();
    for (let i = 0; i < 4; i++) w.session.undo();
    expect(w.game.current).toEqual(original);
    expect(w.game).toMatchObject({ undos: 4, shuffles: 1, pairsMatched: 3 });
    expect(w.session.elapsed()).toBe(elapsed);
    expect(w.session.blocked('undo')).toMatch(/nothing to undo/);
  });

  it('restarts the original deal as a new attempt', () => {
    const { original, id } = w.game;
    w.matchOne();
    w.pass(4);
    w.session.shuffle();
    w.session.restart();
    expect(w.game).toMatchObject({ original, current: original, history: [], elapsedMs: 0, shuffles: 0, started: false });
    expect(w.game.id).not.toBe(id);
    expect(regularStats(state().save.ledger, 'turtle', 'solvable')).toMatchObject({ starts: 1, wins: 0, pairsMatched: 1, totalMs: 4000 });
  });

  it('flags a dead end and explains an impossible shuffle', async () => {
    // Two matching tiles, one stacked on the other, reached by lawful play.
    let found = false;
    for (let seed = 0; seed < 400 && !found; seed++) {
      w = new World(`stuck-${seed}`);
      await w.open();
      while (state().pairs.length > 0 && !w.game.won) w.matchOne();
      if (w.game.won) continue;
      expect(state().stuck).toBe(true);
      expect(w.events.at(-1)).toEqual({ type: 'stuck' });
      if (w.session.blocked('shuffle')) {
        found = true;
        const before = w.game;
        w.session.shuffle();
        expect(w.game).toBe(before);
        expect(w.session.blocked('shuffle')).toMatch(/Too few tiles are free/);
        expect(w.session.blocked('undo')).toBeNull();
      }
    }
    expect(found).toBe(true);
  }, 60_000);

  it('deals the chosen level next, and keeps its statistics apart', () => {
    w.matchOne();
    for (const mode of ['relaxed', 'challenging'] as const) {
      w.session.updateSettings({ futureDeals: mode });
      expect(w.game.mode).not.toBe(mode);
      w.session.newGame('regular');
      expect(w.game.mode).toBe(mode);
      w.matchOne();
      w.session.restart();
      expect(w.game.mode).toBe(mode);
    }
    for (const mode of ['relaxed', 'solvable', 'challenging'] as const) {
      expect(regularStats(state().save.ledger, 'turtle', mode)).toMatchObject({ starts: 1, wins: 0, pairsMatched: 1 });
    }
    expect(regularStats(state().save.ledger, 'turtle', 'random').starts).toBe(0);
  });

  it('accepts a random deal with no opening move', async () => {
    w.session.updateSettings({ futureDeals: 'random' });
    expect(w.game.mode).toBe('solvable');
    w.session.newGame('regular');
    expect(w.game.mode).toBe('random');
  });
});

describe('the clock', () => {
  it('starts on the first tile and waits for every pause reason to clear', () => {
    w.pass(10);
    expect(w.session.elapsed()).toBe(0);
    w.session.select(state().pairs[0]![0]);
    w.pass(3);
    expect(w.session.elapsed()).toBe(3000);
    w.session.setPauseReason('dialog', true);
    w.pass(5);
    w.session.setPauseReason('hidden', true);
    w.pass(5);
    w.session.setPauseReason('dialog', false);
    w.pass(5);
    w.session.togglePause();
    w.session.setPauseReason('hidden', false);
    w.pass(5);
    expect(w.session.elapsed()).toBe(3000);
    w.session.togglePause();
    w.pass(2);
    expect(w.session.elapsed()).toBe(5000);
  });

  it('ignores time asleep and time closed, and restores the clock', async () => {
    w.matchOne();
    w.pass(7);
    w.clock += 3_600_000;
    w.session.tick();
    await w.session.flush();
    w.clock += 3_600_000;
    await w.open();
    expect(w.session.elapsed()).toBe(7000);
    w.pass(1);
    expect(w.session.elapsed()).toBe(8000);
  });

  it('keeps a manual pause across a reload', async () => {
    w.matchOne();
    w.session.togglePause();
    await w.session.flush();
    await w.open();
    w.pass(5);
    expect(w.session.elapsed()).toBe(0);
    expect(w.session.blocked('undo')).toMatch(/paused/);
  });
});

describe('winning', () => {
  it('records exactly one win across reloads', async () => {
    w.finish(5);
    expect(state().win).not.toBeNull();
    await w.session.flush();
    const wonId = Object.keys(state().save.ledger)[0]!;
    for (let i = 0; i < 2; i++) {
      await w.open();
      expect(state().win).toBeNull();
      expect(w.game.won).toBe(false);
      expect(regularStats(state().save.ledger, 'turtle', 'solvable')).toMatchObject({ starts: 1, wins: 1, winRate: 1 });
    }
    expect(state().save.ledger[wonId]!.status).toBe('won');
  });

  it('never repeats a line twice in a row, even across sessions', async () => {
    let last = '';
    for (let i = 0; i < 12; i++) {
      w.finish(20);
      const line = state().win!.line;
      expect(line).not.toBe(last);
      last = line;
      w.session.newGame('regular');
      await w.session.flush();
      if (i % 3 === 0) await w.open();
    }
  }, 30_000);

  it('announces a best only against an earlier, slower, comparable win', () => {
    w.finish(50);
    expect(state().win!.personalBest).toBe(false);
    w.session.newGame('regular');
    w.finish(50);
    expect(state().win!.personalBest).toBe(false);
    w.session.newGame('regular');
    w.finish(20);
    expect(state().win!.personalBest).toBe(true);
  });

  it('keeps unassisted wins apart', async () => {
    const day = '2027-01-10';
    w.session.openDaily(day);
    await winUnassisted(30, dealDaily(day).witness);
    expect(state().win).toMatchObject({ hints: 0, undos: 0, shuffles: 0, personalBest: false, practice: false });
    expect(dailyStats(state().save.ledger, day)).toMatchObject({ bestUnassistedMs: 30_000, bestMs: 30_000 });
  });
});

describe('switching boards', () => {
  it('keeps regular, today and an earlier date apart across reloads', async () => {
    w.matchOne();
    const regular = w.game.current;
    w.session.openDaily('2027-01-10');
    w.matchOne();
    w.matchOne();
    const today = w.game.current;
    w.session.openDaily('2027-01-03');
    w.matchOne();
    const prior = w.game.current;
    await w.session.flush();
    await w.open();
    expect(w.game.date).toBe('2027-01-03');
    expect(w.game.current).toEqual(prior);
    w.session.openGame('regular');
    expect(w.game.current).toEqual(regular);
    w.session.openDaily('2027-01-10');
    expect(w.game.current).toEqual(today);
    expect(regularStats(state().save.ledger, 'turtle', 'solvable')).toMatchObject({ starts: 1, pairsMatched: 1, currentStreak: 0 });
  });

  it('never opens a future date', () => {
    const before = w.game;
    w.session.openDaily('2027-01-11');
    expect(w.game).toBe(before);
  });

  it('moves to the new day at midnight without replacing the open board', () => {
    w.session.openDaily('2027-01-10');
    w.matchOne();
    const board = w.game.current;
    w.date = new Date(2027, 0, 11, 0, 0, 1);
    w.session.tick();
    expect(state().today).toBe('2027-01-11');
    expect(w.game.date).toBe('2027-01-10');
    expect(w.game.current).toBe(board);
    w.finish();
    const { ledger } = state().save;
    expect(dailyResults(ledger).get('2027-01-10')!.finishedOn).toBe('2027-01-11');
    expect(dailyStats(ledger, '2027-01-11')).toMatchObject({ completed: 1, currentStreak: 0, longestStreak: 0 });
  });

  it('treats a repeat daily win as practice', () => {
    w.session.openDaily('2027-01-10');
    w.finish(40);
    w.session.restart();
    w.finish(10);
    expect(state().win).toMatchObject({ practice: true, personalBest: false });
    expect(dailyStats(state().save.ledger, '2027-01-10')).toMatchObject({ completed: 1, bestMs: 40_000, currentStreak: 1 });
  });
});

describe('backups and failures', () => {
  it('moves everything to a fresh device', async () => {
    w.session.updateSettings({ volume: 0.25, cornerLabels: false });
    w.matchOne();
    w.pass(12);
    w.session.shuffle();
    w.session.openDaily('2027-01-10');
    w.finish();
    w.session.openGame('regular');
    const text = await w.session.exportBackup();
    const before = state().save;
    const other = new World('other');
    await other.open();
    await other.session.importBackup(text);
    expect(other.session.getState().save).toEqual(before);
    await other.open();
    expect(other.session.getState().save.settings.volume).toBe(0.25);
    other.session.undo();
    other.session.undo();
    expect(other.game.current).toEqual(other.game.original);
  });

  it('changes nothing when an import cannot be stored', async () => {
    w.matchOne();
    const text = await w.session.exportBackup();
    const other = new World('other');
    await other.open();
    other.matchOne();
    await other.session.flush();
    const before = other.session.getState().save;
    other.store.failing = true;
    await expect(other.session.importBackup(text)).rejects.toThrow('disk full');
    expect(other.session.getState().save.games).toEqual(before.games);
  });

  it('reports a failed save and catches up once saving works again', async () => {
    w.store.failing = true;
    w.matchOne();
    await w.session.flush();
    expect(state().saveProblem).toBe('failed');
    w.store.failing = false;
    w.matchOne();
    await w.session.flush();
    expect(state().saveProblem).toBeNull();
    expect(w.store.data!.games.regular!.history).toHaveLength(2);
  });

  it('never writes over a save it could not read', async () => {
    w.matchOne();
    await w.session.flush();
    const kept = structuredClone(w.store.data);
    for (const [error, problem] of [[new InvalidSave('bad'), 'unreadable'], [new Error('no storage'), 'unavailable']] as const) {
      w.store.loadError = error;
      await w.open();
      w.matchOne();
      await w.session.flush();
      expect(state().saveProblem).toBe(problem);
      expect(w.store.data).toEqual(kept);
    }
    await w.session.eraseUnreadable();
    expect(state().saveProblem).toBeNull();
    expect(w.store.data!.ledger).toEqual({});
  });
});

describe('layouts', () => {
  it('deal the chosen layout next, and come back to it after a reload, an undo and a restart', async () => {
    for (const layout of ['pyramid', 'fortress', 'butterfly'] as const) {
      const w = new World(layout);
      await w.open();
      const before = w.game;
      w.session.updateSettings({ futureLayout: layout });
      expect(w.game).toBe(before);
      w.session.newGame('regular');
      const { original } = w.game;
      expect(w.game.layout).toBe(layout);
      w.matchOne();
      w.session.shuffle();
      w.matchOne();
      await w.session.flush();
      await w.open();
      expect(w.game).toMatchObject({ layout, original });
      for (let i = 0; i < 3; i++) w.session.undo();
      expect(w.game.current).toEqual(original);
      w.matchOne();
      w.session.restart();
      expect(w.game).toMatchObject({ layout, current: original });
      w.finish();
      expect(w.session.getState().win).toMatchObject({ layout, mode: 'solvable' });
      const { ledger } = w.session.getState().save;
      expect(regularStats(ledger, layout, 'solvable')).toMatchObject({ starts: 2, wins: 1 });
      expect(regularStats(ledger, 'turtle', 'solvable').starts).toBe(0);
    }
  });

  it('leave the Daily Game a Turtle', async () => {
    const w = new World('daily-layout');
    await w.open();
    w.session.updateSettings({ futureLayout: 'butterfly' });
    w.session.openDaily('2027-01-10');
    expect(w.game.layout).toBe('turtle');
    w.session.openGame('regular');
    expect(w.game.layout).toBe('turtle');
    w.session.newGame('regular');
    expect(w.game.layout).toBe('butterfly');
  });
});

describe('the Big Game', () => {
  it('has its own place, and leaves the regular game and its streak alone', async () => {
    const w = new World('big');
    await w.open();
    w.matchOne();
    const regular = w.game;
    w.session.openGame('large');
    expect(w.game).toMatchObject({ layout: 'great-turtle', mode: 'solvable' });
    expect(w.game.current).toHaveLength(288);
    w.matchOne();
    const large = w.game;
    w.session.openGame('regular');
    expect(w.game.current).toEqual(regular.current);
    await w.session.flush();
    await w.open();
    expect(w.game.id).toBe(regular.id);
    w.session.openGame('large');
    expect(w.game.current).toEqual(large.current);
    await w.session.flush();
    await w.open();
    expect(w.game.id).toBe(large.id);

    w.session.updateSettings({ futureLarge: 'great-pyramid' });
    w.session.newGame('large');
    expect(w.game.layout).toBe('great-pyramid');
    const { games, ledger } = w.session.getState().save;
    expect(ledger[large.id]!.status).toBe('abandoned');
    expect(ledger[regular.id]!.status).toBe('active');
    expect(games.regular!.id).toBe(regular.id);
  });

  it('can be won, counted under its own layout and dealt again', async () => {
    const w = new World('big win');
    await w.open();
    w.session.updateSettings({ futureDeals: 'relaxed' });
    w.session.openGame('large');
    const { id } = w.game;
    w.finish();
    expect(w.session.getState().win).toMatchObject({ layout: 'great-turtle', mode: 'relaxed' });
    expect(w.session.getState().save.ledger[id]!.pairsMatched).toBeGreaterThanOrEqual(144);
    w.session.openGame('large');
    expect(w.game.id).not.toBe(id);
    expect(w.game.won).toBe(false);
  });
});
