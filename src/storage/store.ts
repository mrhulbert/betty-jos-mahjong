import { LARGE_TRIAL } from '../trial';

/** One entry on the device. Areas and keys are part of the save format, so they never change. */
export type Row = readonly [area: Area, key: string, value: unknown];
export type Area = (typeof AREAS)[number];
export type Entries = Record<Area, Record<string, unknown>>;

/** Somewhere to keep rows. It knows nothing of what they mean. */
export interface SaveStore {
  read(): Promise<Entries>;
  /** All of the rows or none, and in the order asked for. whole clears everything else in the same step. */
  write(rows: readonly Row[], whole: boolean): Promise<void>;
}

const AREAS = ['meta', 'games', 'ledger'] as const;
const DB_NAME = LARGE_TRIAL ? 'betty-jos-mahjong-288-trial' : 'betty-jos-mahjong';

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('The save was interrupted.'));
  });

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** IndexedDB holds the shape; SCHEMA_VERSION, stored beside the data, holds its meaning. */
export class BrowserSaveStore implements SaveStore {
  private db: Promise<IDBDatabase> | null = null;
  /** The same connection once open, so a write can begin in the very moment of a move. */
  private ready: IDBDatabase | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        for (const name of AREAS) request.result.createObjectStore(name);
      };
      request.onsuccess = () => {
        const db = request.result;
        this.ready = db;
        const forget = () => {
          this.db = this.ready = null;
        };
        db.onclose = forget;
        db.onversionchange = () => {
          db.close();
          forget();
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
      this.db = null;
      throw error;
    });
    return this.db;
  }

  /** Queues every request at once and commits, so closing the page cannot cut a save in half or drop it. */
  async write(rows: readonly Row[], whole: boolean): Promise<void> {
    const tx = (this.ready ?? (await this.open())).transaction(AREAS, 'readwrite');
    const done = finished(tx);
    try {
      if (whole) for (const area of AREAS) tx.objectStore(area).clear();
      for (const [area, key, value] of rows) tx.objectStore(area).put(value, key);
      tx.commit?.();
    } catch (error) {
      done.catch(() => {});
      tx.abort();
      throw error;
    }
    await done;
  }

  async read(): Promise<Entries> {
    const tx = (await this.open()).transaction(AREAS, 'readonly');
    const entries = async (area: Area) => {
      const store = tx.objectStore(area);
      const [keys, values] = await Promise.all([result(store.getAllKeys()), result(store.getAll())]);
      return Object.fromEntries(keys.map((key, i) => [String(key), values[i] as unknown]));
    };
    const [meta, games, ledger] = await Promise.all([entries('meta'), entries('games'), entries('ledger')]);
    return { meta, games, ledger };
  }
}
