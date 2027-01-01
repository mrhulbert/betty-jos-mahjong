import { beforeEach, describe, expect, it } from 'vitest';
import { below, seededRng } from '../src/engine/random';
import { Saving, type SaveProblem } from '../src/storage/saving';
import { DEFAULT_SETTINGS, emptySave, SCHEMA_VERSION, type SaveData } from '../src/storage/schema';
import { MemoryStore, World } from './helpers';

const withVolume = (volume: number): SaveData => ({ ...emptySave(), settings: { ...DEFAULT_SETTINGS, volume } });

describe('what is stored is always what is being played', () => {
  it('through every action, with writes failing now and then', async () => {
    for (const seed of ['one', 'two', 'three']) {
      const w = new World(seed);
      const rng = seededRng(`actions ${seed}`);
      await w.open();
      const actions = [
        () => w.matchOne(), () => w.matchOne(), () => w.matchOne(), () => w.pass(7),
        () => w.session.undo(), () => w.session.hint(), () => w.session.shuffle(), () => w.session.togglePause(),
        () => w.session.restart(), () => w.session.newGame('regular'), () => w.session.openGame('regular'), () => w.session.openGame('large'), () => w.session.newGame('large'),
        () => w.session.openDaily('2027-01-10'), () => w.session.openDaily('2027-01-08'),
        () => w.session.updateSettings({ volume: below(rng, 100) / 100 }),
        () => w.finish(),
      ];
      for (let i = 0; i < 80; i++) {
        w.store.failing = below(rng, 5) === 0;
        if (w.session.getState().pairs.length) actions[below(rng, actions.length)]!();
        else w.session.newGame('regular');
        if (w.store.failing) {
          if (below(rng, 2)) await w.session.flush();
          continue;
        }
        expect(await w.session.flush()).toBe(true);
        expect(w.store.data).toEqual(w.session.getState().save);
      }
    }
  });

  it('writes only what changed', async () => {
    const w = new World();
    await w.open();
    w.finish();
    await w.session.flush();
    w.session.newGame('regular');
    await w.session.flush();
    w.store.sizes = [];
    w.session.updateSettings({ muted: true });
    await w.session.flush();
    // The version and the settings.
    expect(w.store.sizes).toEqual([2]);
  });
});

describe('saying whether everything is safely stored', () => {
  let store: MemoryStore;
  let saving: Saving;
  let problem: SaveProblem;
  beforeEach(async () => {
    store = new MemoryStore();
    problem = null;
    saving = new Saving(store, (next) => (problem = next));
    await saving.open();
    saving.keep(withVolume(0.1));
    await saving.settled();
  });

  it('is false while writes fail, and tries again when asked', async () => {
    store.failing = true;
    saving.keep(withVolume(0.2));
    expect(await saving.settled()).toBe(false);
    expect(problem).toBe('failed');
    store.failing = false;
    expect(await saving.settled()).toBe(true);
    expect(problem).toBeNull();
    expect(store.data!.settings.volume).toBe(0.2);
  });

  it('is not fooled by a later write that lands after one that failed', async () => {
    store.failing = true;
    saving.keep(withVolume(0.2));
    store.failing = false;
    const { ledger, games, settings } = withVolume(0.2);
    saving.keep({ ledger, games, settings, meta: { activeKey: 'regular', nextSeq: 9, lastWinLine: null } });
    expect(await saving.settled()).toBe(true);
    expect(store.data).toMatchObject({ settings: { volume: 0.2 }, meta: { nextSeq: 9 } });
  });

  it('keeps the old save when a replacement cannot be stored', async () => {
    store.failing = true;
    await expect(saving.replace(withVolume(0.9))).rejects.toThrow();
    store.failing = false;
    expect(await saving.settled()).toBe(true);
    expect(store.data!.settings.volume).toBe(0.1);
  });

  it('writes nothing once another window has taken over', async () => {
    saving.stop();
    saving.keep(withVolume(0.5));
    expect(await saving.settled()).toBe(false);
    await expect(saving.replace(withVolume(0.5))).rejects.toThrow();
    expect(store.data!.settings.volume).toBe(0.1);
  });
});

describe('a save from an older version', () => {
  const older = async () => {
    const w = new World();
    await w.open();
    w.matchOne();
    await w.session.flush();
    w.store.entries.meta.version = 2;
    for (const area of ['games', 'ledger'] as const)
      for (const entry of Object.values(w.store.entries[area])) delete (entry as Record<string, unknown>).layout;
    return w;
  };

  it('is brought up to date on the device', async () => {
    const w = await older();
    await w.open();
    expect(await w.session.flush()).toBe(true);
    expect(w.store.entries.meta.version).toBe(SCHEMA_VERSION);
    expect(w.store.data).toEqual(w.session.getState().save);
  });

  it('still opens if the new copy cannot be stored, and the old one stays', async () => {
    const w = await older();
    const before = structuredClone(w.store.entries);
    w.store.failing = true;
    await w.open();
    expect(await w.session.flush()).toBe(false);
    expect(w.game.history).toHaveLength(1);
    expect(w.session.getState().saveProblem).toBe('failed');
    expect(w.store.entries).toEqual(before);
    w.store.failing = false;
    w.matchOne();
    expect(await w.session.flush()).toBe(true);
    expect(w.store.data!.games.regular!.history).toHaveLength(2);
  });
});
