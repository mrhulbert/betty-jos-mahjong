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

  it('reads back a 288-tile game, and refuses one that is a set short', async () => {
    const w = new World('two sets');
    await w.open();
    w.session.updateSettings({ futureLayout: 'great-pyramid', futureDeals: 'relaxed' });
    w.session.newRegular();
    w.matchOne();
    w.session.shuffle();
    w.matchOne();
    const backup = JSON.parse(await w.session.exportBackup());
    const { regular } = backup.data.games;
    expect(regular.original).toHaveLength(288);
    // No graded patterns yet, so it is recorded as the Classic deal it really is.
    expect(regular.mode).toBe('solvable');
    expect(fromBackup(JSON.stringify(backup))).toEqual(backup.data);
    const old = structuredClone(backup);
    // As the trial page saved it, when this layout had the other's name.
    old.version = 3;
    for (const entry of [old.data.games.regular, ...Object.values<any>(old.data.ledger)]) if (entry.layout === 'great-pyramid') entry.layout = 'great-turtle';
    expect(fromBackup(JSON.stringify(old)).games.regular!.layout).toBe('great-pyramid');
    regular.layout = 'turtle';
    expect(() => fromBackup(JSON.stringify(backup))).toThrow(InvalidSave);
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
    expect(parseSaveData(data).settings).toMatchObject({ showTimer: true, tileSet: 'chinese' });
  });
});
