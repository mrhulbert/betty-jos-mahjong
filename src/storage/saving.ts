import { DEFAULT_META, InvalidSave, migrate, parseSaveData, SCHEMA_VERSION, type SaveData } from './schema';
import type { Entries, Row, SaveStore } from './store';

/**
 * failed: the last write did not stick, and the next one will try again.
 * unreadable: the save here is damaged or newer, so it is left untouched.
 * unavailable: storage would not open, so nothing is written over what may be there.
 */
export type SaveProblem = 'failed' | 'unreadable' | 'unavailable' | null;

/** A save as it is laid out on the device. */
function rowsOf({ settings, meta, games, ledger }: SaveData): Row[] {
  return [
    ['meta', 'settings', settings],
    ['meta', 'progress', meta],
    ...Object.entries(games).map(([key, game]): Row => ['games', key, game]),
    ...Object.entries(ledger).map(([id, record]): Row => ['ledger', id, record]),
  ];
}

/** Reads that layout back, whatever version wrote it. null means nothing has ever been saved. */
export function readSave({ meta, games, ledger }: Entries): { data: SaveData; outdated: boolean } | null {
  const { version, settings = {}, progress = DEFAULT_META } = meta;
  if (version === undefined) return null;
  if (typeof version !== 'number') throw new InvalidSave('The save on this device has no version number.');
  const data = parseSaveData(migrate({ settings, meta: progress, games, ledger }, version));
  return { data, outdated: version < SCHEMA_VERSION };
}

/** The rows that differ, or null if something is gone and only a whole write will do. Saves are never changed in place, so identity is enough. */
function changedRows(before: SaveData, after: SaveData): Row[] | null {
  const missing = <T extends object>(from: T, to: T) => Object.keys(from).some((key) => !(key in to));
  if (missing(before.games, after.games) || missing(before.ledger, after.ledger)) return null;
  const old = new Map(rowsOf(before).map(([area, key, value]) => [`${area} ${key}`, value]));
  return rowsOf(after).filter(([area, key, value]) => old.get(`${area} ${key}`) !== value);
}

/**
 * Keeps the device's copy of the save the same as the one being played. Hand it
 * each new save and it works out what changed, makes up for any write that
 * failed, and can say whether everything is safely stored.
 */
export class Saving {
  /** The newest save handed over for writing. */
  private latest: SaveData | null = null;
  /** The device may be missing something, so the next write must hold everything. */
  private behind = true;
  private sent = 0;
  private lastFailure = 0;
  private writes: Promise<void> = Promise.resolve();
  private stopped = false;
  private problem: SaveProblem = null;

  constructor(
    private readonly store: SaveStore,
    private readonly onProblem: (problem: SaveProblem) => void,
  ) {}

  /** What is saved here, or null if there is nothing to use. A problem is reported, never thrown. */
  async open(): Promise<SaveData | null> {
    this.stopped = false;
    this.latest = null;
    this.behind = true;
    try {
      const found = readSave(await this.store.read());
      this.latest = found?.data ?? null;
      // A save from an older version is rewritten whole by the next write. Until that sticks, the old one stays.
      this.behind = !found || found.outdated;
      this.report(null);
    } catch (error) {
      this.report(error instanceof InvalidSave ? 'unreadable' : 'unavailable');
    }
    return this.latest;
  }

  /** Starts writing before it returns, so a page that closes right after a move still keeps it. */
  keep(save: SaveData) {
    if (this.stopped || this.problem === 'unreadable' || this.problem === 'unavailable') return;
    const rows = this.behind || !this.latest ? null : changedRows(this.latest, save);
    this.latest = save;
    if (rows?.length === 0) return;
    void this.write(rows ?? rowsOf(save), rows === null).catch(() => {
      // A later write may already have made up for it.
      if (this.behind) this.report('failed');
    });
  }

  /** Waits for every write, trying again if one was missed. True once the newest save is safely stored. */
  async settled(): Promise<boolean> {
    const retry = () => {
      if (this.behind && this.latest) this.keep(this.latest);
    };
    // Now, in case the page is closing, and again if a write still under way turns out to fail.
    retry();
    await this.writes;
    retry();
    await this.writes;
    return !this.stopped && !this.behind && this.problem === null;
  }

  /** Swaps in a different save, even over one that could not be read. Throws, with the old one still there, if it cannot be stored. */
  async replace(save: SaveData): Promise<void> {
    if (this.stopped) throw new Error('The game is open in another window.');
    const before = this.latest;
    this.latest = save;
    try {
      await this.write(rowsOf(save), true);
    } catch (error) {
      if (this.latest === save) this.latest = before;
      throw error;
    }
    this.report(null);
  }

  /** Another window has taken over. Nothing more may be written from here. */
  stop() {
    this.stopped = true;
  }

  private write(rows: Row[], whole: boolean): Promise<void> {
    const turn = ++this.sent;
    const write = this.store.write([['meta', 'version', SCHEMA_VERSION], ...rows], whole).then(
      () => {
        if (whole && turn > this.lastFailure) this.behind = false;
        if (!this.behind && this.problem === 'failed') this.report(null);
      },
      (error: unknown) => {
        this.lastFailure = Math.max(this.lastFailure, turn);
        this.behind = true;
        throw error;
      },
    );
    this.writes = Promise.allSettled([this.writes, write]).then(() => {});
    return write;
  }

  private report(problem: SaveProblem) {
    if (problem === this.problem) return;
    this.problem = problem;
    this.onProblem(problem);
  }
}
