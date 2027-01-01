import { beforeAll, describe, expect, it } from 'vitest';
import { fromBackup, InvalidSave, migrate, parseSaveData } from '../src/storage/schema';
import { REGULAR_MODES } from '../src/game/game';
import { World } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */
let text: string;
beforeAll(async () => {
  const w = new World('schema');
  await w.open();
  w.matchOne();
  w.session.shuffle();
  w.matchOne();
  w.session.openDaily('2027-01-10');
  w.matchOne();
  text = await w.session.exportBackup();
});
const broken = (change: (backup: any) => void) => {
  const backup = JSON.parse(text);
  change(backup);
  return () => fromBackup(JSON.stringify(backup));
};

describe('backups', () => {
  it('reads back what it wrote', () => {
    expect(fromBackup(text)).toEqual(JSON.parse(text).data);
  });

  it('keeps a Big Game beside the regular one, and refuses one in the wrong place', async () => {
    const w = new World('two sets');
    await w.open();
    w.matchOne();
    w.session.updateSettings({ futureLarge: 'great-pyramid', futureDeals: 'relaxed' });
    w.session.openGame('large');
    w.matchOne();
    w.session.shuffle();
    w.matchOne();
    const backup = JSON.parse(await w.session.exportBackup());
    expect(backup.data.games.large).toMatchObject({ layout: 'great-pyramid', mode: 'relaxed' });
    expect(backup.data.games.large.original).toHaveLength(288);
    expect(backup.data.meta.activeKey).toBe('large');
    expect(fromBackup(JSON.stringify(backup))).toEqual(backup.data);
    for (const change of [
      (b: any) => (b.data.games.large.layout = 'turtle'),
      (b: any) => (b.data.games = { regular: b.data.games.large }),
      (b: any) => (b.data.settings.futureLayout = 'great-turtle'),
      (b: any) => (b.data.settings.futureLarge = 'turtle'),
    ]) {
      const bad = structuredClone(backup);
      change(bad);
      expect(() => fromBackup(JSON.stringify(bad))).toThrow(InvalidSave);
    }
  });

  it.each<[string, (b: any) => void]>([
    ['another kind of file', (b) => (b.kind = 'other')],
    ['a newer version', (b) => (b.version = 99)],
    ['no version', (b) => delete b.version],
    ['a short board', (b) => b.data.games.regular.original.pop()],
    ['a repeated tile', (b) => (b.data.games.regular.original[0] = b.data.games.regular.original[1])],
    ['a tile that does not exist', (b) => (b.data.games.regular.original[0] = 144)],
    ['a missing move', (b) => b.data.games.regular.history.pop()],
    ['an unlawful move', (b) => (b.data.games.regular.history[0].slots = [70, 71])],
    ['a shuffle with different tiles', (b) => b.data.games.regular.history[1].before.reverse()],
    ['a game under the wrong date', (b) => (b.data.games['daily:2027-01-09'] = b.data.games['daily:2027-01-10'])],
    ['an impossible date', (b) => (b.data.games['daily:2027-01-10'].date = '2027-02-30')],
    ['a negative clock', (b) => (b.data.games.regular.elapsedMs = -1)],
    ['a false win', (b) => (b.data.games.regular.won = true)],
    ['a result under the wrong id', (b) => (b.data.ledger.nope = Object.values(b.data.ledger)[0])],
    ['lost statistics', (b) => (b.data.ledger = {})],
    ['an unknown tile set', (b) => (b.data.settings.tileSet = 'dominoes')],
    ['bird names that are neither on nor off', (b) => (b.data.settings.birdNames = 'yes')],
    ['an unknown tile material', (b) => (b.data.settings.material = 'marble')],
    ['an unknown table color', (b) => (b.data.settings.table = 'plaid')],
    ['an unknown level', (b) => (b.data.settings.futureDeals = 'impossible')],
    ['a game of an unknown level', (b) => (b.data.games.regular.mode = 'impossible')],
    ['an unknown layout', (b) => (b.data.settings.futureLayout = 'dragon')],
    ['a game on an unknown layout', (b) => (b.data.games.regular.layout = 'dragon')],
    ['moves made on another layout', (b) => (b.data.games.regular.layout = Object.values<any>(b.data.ledger).find((r) => r.date === null).layout = 'butterfly')],
    ['a daily board that is not a Turtle', (b) => (b.data.games['daily:2027-01-10'].layout = 'pyramid')],
    ['a result on a different layout from its game', (b) => (b.data.games.regular.layout = 'pyramid')],
    ['a volume out of range', (b) => (b.data.settings.volume = 7)],
    ['no games', (b) => delete b.data.games],
  ])('rejects %s', (_, change) => {
    expect(broken(change)).toThrow(InvalidSave);
  });

  it('rejects text that is not JSON', () => {
    expect(() => fromBackup('hello')).toThrow(InvalidSave);
    expect(() => fromBackup('null')).toThrow(InvalidSave);
  });
});

describe('migration', () => {
  it('runs each step in order, and refuses gaps and newer saves', () => {
    const steps = { 1: (d: object) => ({ ...d, a: 1 }), 2: (d: any) => ({ ...d, b: d.a + 1 }) };
    expect(migrate({}, 1, 3, steps)).toEqual({ a: 1, b: 2 });
    expect(() => migrate({}, 1, 3, { 2: steps[2] })).toThrow(/can no longer be read/);
    expect(() => migrate({}, 4, 3, steps)).toThrow(/newer version/);
  });
  it.each([1, 2])('reads a version %i backup as Turtle games, with Solvable carrying on as Classic', (version) => {
    const now = JSON.parse(text);
    expect(now.version).toBe(4);
    const old = structuredClone(now);
    for (const entry of [...Object.values<any>(old.data.games), ...Object.values<any>(old.data.ledger)]) delete entry.layout;
    delete old.data.settings.futureLayout;
    expect(() => fromBackup(JSON.stringify(old))).toThrow(InvalidSave);
    expect(fromBackup(JSON.stringify({ ...old, version }))).toEqual(now.data);
    expect(now.data.games.regular).toMatchObject({ mode: 'solvable', layout: 'turtle' });
  });
  it('keeps games and settings of every level', () => {
    for (const mode of REGULAR_MODES) {
      const data = JSON.parse(text).data;
      const { regular } = data.games;
      regular.mode = data.ledger[regular.id].mode = data.settings.futureDeals = mode;
      expect(parseSaveData(data).games.regular!.mode).toBe(mode);
    }
  });
  it('fills in settings added since the save was made', () => {
    const data = JSON.parse(text).data;
    delete data.settings.showTimer;
    delete data.settings.tileSet;
    delete data.settings.material;
    delete data.settings.birdNames;
    delete data.settings.table;
    expect(parseSaveData(data).settings).toMatchObject({ showTimer: true, tileSet: 'chinese', material: 'ivory', table: 'emerald', birdNames: false });
  });
});
