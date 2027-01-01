import { seededRng } from '../src/engine/random';
import { Session, type SessionEvent } from '../src/game/session';
import { readSave } from '../src/storage/saving';
import type { SaveData } from '../src/storage/schema';
import type { Entries, Row, SaveStore } from '../src/storage/store';

/** Keeps a deep copy, as IndexedDB does, and can be told to fail. */
export class MemoryStore implements SaveStore {
  entries: Entries = { meta: {}, games: {}, ledger: {} };
  failing = false;
  loadError: Error | null = null;
  /** How many rows each successful write held. */
  sizes: number[] = [];

  async read() {
    if (this.loadError) throw this.loadError;
    return structuredClone(this.entries);
  }
  async write(rows: readonly Row[], whole: boolean) {
    if (this.failing) throw new Error('disk full');
    if (whole) this.entries = { meta: {}, games: {}, ledger: {} };
    for (const [area, key, value] of rows) this.entries[area][key] = structuredClone(value);
    this.sizes.push(rows.length);
  }
  /** What the next page load would find, checked as it would be then. */
  get data(): SaveData | null {
    return readSave(structuredClone(this.entries))?.data ?? null;
  }
}

export class World {
  store = new MemoryStore();
  clock = 1_000;
  date = new Date(2027, 0, 10, 12, 0, 0);
  ids = 0;
  events: SessionEvent[] = [];
  session!: Session;

  constructor(private readonly seed = 'world') {}

  /** A new page load on the same device. */
  async open() {
    const load = ++this.ids;
    this.session = new Session({
      store: this.store,
      rng: seededRng(`${this.seed}-${load}`),
      newId: () => `id-${++this.ids}`,
      now: () => this.clock,
      date: () => this.date,
    });
    this.session.onEvent = (event) => this.events.push(event);
    await this.session.load();
    return this.session;
  }

  /** Lets seconds pass with a tick each second. */
  pass(seconds: number) {
    for (let i = 0; i < seconds; i++) {
      this.clock += 1000;
      this.session.tick();
    }
  }

  get game() {
    return this.session.getState().game;
  }

  matchOne() {
    const [a, b] = this.session.getState().pairs[0]!;
    this.session.select(a);
    this.session.select(b);
  }

  /** Plays to an empty board along the deal's known solution or by shuffling and undoing. */
  finish(seconds = 1) {
    if (this.game.paused) this.session.togglePause();
    this.pass(0);
    let guard = 0;
    while (!this.game.won) {
      if (++guard > 3000) throw new Error('could not finish');
      if (this.session.getState().pairs.length > 0) {
        this.matchOne();
        if (guard === 1) this.pass(seconds);
        continue;
      }
      if (this.session.blocked('shuffle')) for (let i = 0; i < 12 && !this.session.blocked('undo'); i++) this.session.undo();
      this.session.shuffle();
    }
  }
}
