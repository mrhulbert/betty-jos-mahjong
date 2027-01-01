import { saveKeyOf, type Game } from '../game/game';
import type { AttemptRecord } from '../game/records';
import {
  DEFAULT_META, InvalidSave, migrate, parseSaveData, SCHEMA_VERSION, type Meta, type SaveData, type Settings,
} from './schema';

/** The parts of a save that changed. Written together or not at all. */
export interface SavePatch {
  settings?: Settings;
  meta?: Meta;
  games?: readonly Game[];
  records?: readonly AttemptRecord[];
}

export interface SaveStore {
  /** null means nothing has ever been saved here. */
  load(): Promise<SaveData | null>;
  save(patch: SavePatch): Promise<void>;
  /** Swaps in a whole save. If anything fails the old one stays. */
  replaceAll(data: SaveData): Promise<void>;
}

const DB_NAME = 'betty-jos-mahjong';
const STORES = ['meta', 'games', 'ledger'] as const;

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
        for (const name of STORES) request.result.createObjectStore(name);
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
  private async write(fill: (tx: IDBTransaction) => void): Promise<void> {
    const tx = (this.ready ?? (await this.open())).transaction(STORES, 'readwrite');
    const done = finished(tx);
    try {
      fill(tx);
      tx.commit?.();
    } catch (error) {
      done.catch(() => {});
      tx.abort();
      throw error;
    }
    await done;
  }

  async load(): Promise<SaveData | null> {
    const db = await this.open();
    const tx = db.transaction(STORES, 'readonly');
    const entries = async (name: (typeof STORES)[number]) => {
      const store = tx.objectStore(name);
      const [keys, values] = await Promise.all([result(store.getAllKeys()), result(store.getAll())]);
      return Object.fromEntries(keys.map((key, i) => [String(key), values[i] as unknown]));
    };
    const [meta, games, ledger] = await Promise.all([entries('meta'), entries('games'), entries('ledger')]);
    if (meta.version === undefined) return null;
    if (typeof meta.version !== 'number') throw new InvalidSave('The save on this device has no version number.');
    const raw = { settings: meta.settings ?? {}, meta: meta.progress ?? DEFAULT_META, games, ledger };
    const data = parseSaveData(migrate(raw, meta.version));
    if (meta.version < SCHEMA_VERSION) await this.replaceAll(data);
    return data;
  }

  save({ settings, meta, games = [], records = [] }: SavePatch): Promise<void> {
    return this.write((tx) => {
      const metaStore = tx.objectStore('meta');
      metaStore.put(SCHEMA_VERSION, 'version');
      if (settings) metaStore.put(settings, 'settings');
      if (meta) metaStore.put(meta, 'progress');
      for (const game of games) tx.objectStore('games').put(game, saveKeyOf(game));
      for (const record of records) tx.objectStore('ledger').put(record, record.id);
    });
  }

  replaceAll(data: SaveData): Promise<void> {
    return this.write((tx) => {
      for (const name of STORES) tx.objectStore(name).clear();
      const metaStore = tx.objectStore('meta');
      metaStore.put(SCHEMA_VERSION, 'version');
      metaStore.put(data.settings, 'settings');
      metaStore.put(data.meta, 'progress');
      for (const [key, game] of Object.entries(data.games)) tx.objectStore('games').put(game, key);
      for (const [id, record] of Object.entries(data.ledger)) tx.objectStore('ledger').put(record, id);
    });
  }
}
