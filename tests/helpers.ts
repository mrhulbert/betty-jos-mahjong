import { seededRng } from '../src/engine/random';
import { Session, type SessionEvent } from '../src/game/session';
import type { SaveData } from '../src/storage/schema';
import { emptySave } from '../src/storage/schema';
import type { SavePatch, SaveStore } from '../src/storage/store';
import { saveKeyOf } from '../src/game/game';

/** Keeps a deep copy, as IndexedDB does, and can be told to fail. */
export class MemoryStore implements SaveStore {
  data: SaveData | null = null;
  failing = false;
  loadError: Error | null = null;

  async load() {
    if (this.loadError) throw this.loadError;
    return structuredClone(this.data);
  }
  async save({ settings, meta, games = [], records = [] }: SavePatch) {
    if (this.failing) throw new Error('disk full');
    const old = this.data ?? emptySave();
    this.data = structuredClone({
      settings: settings ?? old.settings,
      meta: meta ?? old.meta,
      games: { ...old.games, ...Object.fromEntries(games.map((g) => [saveKeyOf(g), g])) },
      ledger: { ...old.ledger, ...Object.fromEntries(records.map((r) => [r.id, r])) },
    });
  }
  async replaceAll(data: SaveData) {
    if (this.failing) throw new Error('disk full');
    this.data = structuredClone(data);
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
