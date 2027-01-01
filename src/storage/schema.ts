import { isLarge, LAYOUT_IDS, tilesOn, type LargeLayoutId, type LayoutId, type RegularLayoutId } from '../engine/layouts';
import type { Board } from '../engine/rules';
import { isDateKey, type DateKey } from '../game/dates';
import { historyIsConsistent, REGULAR_MODES, saveKeyOf, type Game, type HistoryEntry, type Mode, type RegularMode, type SaveKey } from '../game/game';
import type { AttemptRecord, Ledger } from '../game/records';

/** Raise this, and add a step to MIGRATIONS, whenever a stored shape changes. */
export const SCHEMA_VERSION = 4;
export const BACKUP_KIND = 'betty-jos-mahjong-backup';

export const TILE_SETS = ['chinese', 'signs', 'birds'] as const;
export type TileSet = (typeof TILE_SETS)[number];

export const MATERIALS = ['ivory', 'oak', 'walnut'] as const;
export type Material = (typeof MATERIALS)[number];

export const TABLES = ['emerald', 'navy', 'burgundy', 'charcoal'] as const;
export type Table = (typeof TABLES)[number];

export interface Settings {
  /** Only how the tiles look. Games and records never depend on it. */
  tileSet: TileSet;
  /** What the tiles are cut from, and the color of the felt. Only looks, like the tile set. */
  material: Material;
  table: Table;
  futureDeals: RegularMode;
  futureLayout: RegularLayoutId;
  /** The Big Game's own choice of layout. */
  futureLarge: LargeLayoutId;
  highlight: boolean;
  cornerLabels: boolean;
  /** Names on the bird tiles, and the chosen bird's full name by the board. */
  birdNames: boolean;
  showTimer: boolean;
  muted: boolean;
  /** 0 to 1. */
  volume: number;
  landscapeTipDismissed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  tileSet: 'chinese',
  material: 'ivory',
  table: 'emerald',
  futureDeals: 'solvable',
  futureLayout: 'turtle',
  futureLarge: 'great-turtle',
  highlight: false,
  cornerLabels: true,
  birdNames: false,
  showTimer: true,
  muted: false,
  volume: 0.6,
  landscapeTipDismissed: false,
};

export interface Meta {
  activeKey: SaveKey;
  nextSeq: number;
  lastWinLine: string | null;
}

export const DEFAULT_META: Meta = { activeKey: 'regular', nextSeq: 1, lastWinLine: null };

/** Everything the game keeps on this device. */
export interface SaveData {
  settings: Settings;
  meta: Meta;
  games: Readonly<Partial<Record<SaveKey, Game>>>;
  ledger: Ledger;
}

export const emptySave = (): SaveData => ({ settings: DEFAULT_SETTINGS, meta: DEFAULT_META, games: {}, ledger: {} });

export class InvalidSave extends Error {}

type Raw = Record<string, unknown>;

function need(condition: unknown, what: string): asserts condition {
  if (!condition) throw new InvalidSave(what);
}
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
const isBool = (value: unknown): value is boolean => typeof value === 'boolean';
const isRegularMode = (value: unknown): value is RegularMode => REGULAR_MODES.includes(value as RegularMode);
const isLayout = (value: unknown): value is LayoutId => LAYOUT_IDS.includes(value as LayoutId);
const isSlot = (size: number) => (value: unknown): value is number => isCount(value) && value < size;

function parseBoard(value: unknown, full: boolean, size: number): Board {
  need(Array.isArray(value) && value.length === size, 'A saved board has the wrong number of spaces.');
  const tiles = value.filter((tile) => tile !== null);
  need(tiles.every(isSlot(size)) && new Set(tiles).size === tiles.length, 'A saved board has missing or repeated tiles.');
  need(!full || tiles.length === size, 'A saved board has missing tiles.');
  return value as Board;
}

function parseHistory(value: unknown, size: number): HistoryEntry[] {
  need(Array.isArray(value), 'A saved game has no move history.');
  return value.map((entry): HistoryEntry => {
    need(isObject(entry), 'A saved move is damaged.');
    if (entry.type === 'shuffle') return { type: 'shuffle', before: parseBoard(entry.before, false, size) };
    const { slots, tiles } = entry;
    need(
      entry.type === 'match' &&
        [slots, tiles].every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(isSlot(size)) && pair[0] !== pair[1]),
      'A saved move is damaged.',
    );
    return { type: 'match', slots: slots as [number, number], tiles: tiles as [number, number] };
  });
}

export function parseGame(raw: unknown): Game {
  need(isObject(raw), 'A saved game is damaged.');
  const { id, mode, date, layout, generator, started, paused, won, elapsedMs, pairsMatched, hints, undos, shuffles } = raw;
  need(isId(id) && typeof generator === 'string' && generator.length <= 40, 'A saved game is missing its identity.');
  need(mode === 'daily' ? isDateKey(date) : isRegularMode(mode) && date === null, 'A saved game has an unknown kind or date.');
  need(isLayout(layout) && (mode !== 'daily' || layout === 'turtle'), 'A saved game has an unknown layout.');
  need(isBool(started) && isBool(paused) && isBool(won) && isTime(elapsedMs), 'A saved game is damaged.');
  need([pairsMatched, hints, undos, shuffles].every(isCount), 'A saved game has impossible counts.');
  const game: Game = {
    id,
    mode: mode as Mode,
    date: date as DateKey | null,
    layout,
    generator,
    original: parseBoard(raw.original, true, tilesOn(layout)),
    current: parseBoard(raw.current, false, tilesOn(layout)),
    history: parseHistory(raw.history, tilesOn(layout)),
    started,
    paused,
    won,
    elapsedMs,
    pairsMatched: pairsMatched as number,
    hints: hints as number,
    undos: undos as number,
    shuffles: shuffles as number,
  };
  need(historyIsConsistent(game), 'A saved game has moves that do not add up.');
  need(won === game.current.every((tile) => tile === null), 'A saved game disagrees about being finished.');
  need(started || game.pairsMatched === 0, 'A saved game has moves before it began.');
  return game;
}

export function parseRecord(raw: unknown): AttemptRecord {
  need(isObject(raw), 'A saved result is damaged.');
  const { id, seq, mode, date, layout, status, elapsedMs, pairsMatched, hints, undos, shuffles, finishedOn } = raw;
  need(isId(id) && [seq, pairsMatched, hints, undos, shuffles].every(isCount) && isTime(elapsedMs), 'A saved result is damaged.');
  need(mode === 'daily' ? isDateKey(date) : isRegularMode(mode) && date === null, 'A saved result has an unknown kind or date.');
  need(isLayout(layout) && (mode !== 'daily' || layout === 'turtle'), 'A saved result has an unknown layout.');
  need(status === 'active' || status === 'won' || status === 'abandoned', 'A saved result has an unknown status.');
  need(status === 'won' ? isDateKey(finishedOn) : finishedOn === null, 'A saved result has the wrong finish date.');
  return {
    id,
    mode: mode as Mode,
    status,
    elapsedMs,
    seq: seq as number,
    date: date as DateKey | null,
    layout,
    pairsMatched: pairsMatched as number,
    hints: hints as number,
    undos: undos as number,
    shuffles: shuffles as number,
    finishedOn: finishedOn as DateKey | null,
  };
}

export function parseSettings(raw: unknown): Settings {
  need(isObject(raw), 'The saved settings are damaged.');
  const merged = { ...DEFAULT_SETTINGS, ...raw } as Raw;
  const { tileSet, material, table, futureDeals, futureLayout, futureLarge, highlight, cornerLabels, birdNames, showTimer, muted, volume, landscapeTipDismissed } = merged;
  need(TILE_SETS.includes(tileSet as TileSet), 'The saved settings are damaged.');
  need(MATERIALS.includes(material as Material) && TABLES.includes(table as Table), 'The saved settings are damaged.');
  need(isRegularMode(futureDeals) && isLayout(futureLayout) && !isLarge(futureLayout) && isLayout(futureLarge) && isLarge(futureLarge), 'The saved settings are damaged.');
  need(isBool(highlight) && isBool(cornerLabels) && isBool(birdNames) && isBool(showTimer) && isBool(muted) && isBool(landscapeTipDismissed), 'The saved settings are damaged.');
  need(isTime(volume) && volume <= 1, 'The saved settings are damaged.');
  return {
    tileSet: tileSet as TileSet, material: material as Material, table: table as Table,
    futureDeals, futureLayout, futureLarge, highlight, cornerLabels, birdNames, showTimer, muted, volume, landscapeTipDismissed,
  };
}

function isSaveKey(value: unknown): value is SaveKey {
  return value === 'regular' || value === 'large' || (typeof value === 'string' && value.startsWith('daily:') && isDateKey(value.slice(6)));
}

export function parseMeta(raw: unknown): Meta {
  need(isObject(raw), 'The saved progress is damaged.');
  const { activeKey, nextSeq, lastWinLine } = raw;
  need(isSaveKey(activeKey) && isCount(nextSeq) && (lastWinLine === null || typeof lastWinLine === 'string'), 'The saved progress is damaged.');
  return { activeKey, nextSeq, lastWinLine };
}

/** Checks a whole save, including that its parts agree with one another. */
export function parseSaveData(raw: unknown): SaveData {
  need(isObject(raw) && isObject(raw.games) && isObject(raw.ledger), 'This save is missing its games or statistics.');
  const meta = parseMeta(raw.meta);
  const games: Partial<Record<SaveKey, Game>> = {};
  for (const [key, value] of Object.entries(raw.games)) {
    const game = parseGame(value);
    need(saveKeyOf(game) === key, 'A saved game is filed under the wrong date.');
    games[key as SaveKey] = game;
  }
  const ledger: Record<string, AttemptRecord> = {};
  for (const [id, value] of Object.entries(raw.ledger)) {
    const record = parseRecord(value);
    need(record.id === id && record.seq < meta.nextSeq, 'A saved result is filed in the wrong place.');
    ledger[id] = record;
  }
  need(new Set(Object.values(ledger).map((r) => r.seq)).size === Object.keys(ledger).length, 'Two saved results share one place.');
  for (const game of Object.values(games) as Game[]) {
    const record = ledger[game.id];
    need(!game.started || (record && record.mode === game.mode && record.date === game.date && record.layout === game.layout), 'A saved game has no matching statistics.');
    need(!record || (record.status === 'won') === game.won, 'A saved game disagrees with its statistics.');
  }
  return { settings: parseSettings(raw.settings), meta, games, ledger };
}

/** Leaves anything damaged as it is, for the checks that follow to refuse. */
const onTurtle = (entries: unknown) =>
  isObject(entries)
    ? Object.fromEntries(Object.entries(entries).map(([key, entry]) => [key, isObject(entry) ? { ...entry, layout: 'turtle' } : entry]))
    : entries;

export type Migration = (data: Raw) => Raw;
/** MIGRATIONS[n] turns version n data into version n + 1. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // Version 2 added the relaxed and challenging kinds of game. Everything older reads the same.
  1: (data) => data,
  // Version 3 added layouts. Every board before then was a Turtle.
  2: (data) => ({ ...data, games: onTurtle(data.games), ledger: onTurtle(data.ledger) }),
  // Version 4 added the Big Game. An older copy of the game could not read one, so it must not try.
  3: (data) => data,
};

export function migrate(data: Raw, from: number, to: number = SCHEMA_VERSION, steps = MIGRATIONS): Raw {
  need(Number.isSafeInteger(from) && from >= 1, 'This save has no version number.');
  need(from <= to, 'This save was made by a newer version of the game. Update the game, then try again.');
  let current = data;
  for (let version = from; version < to; version++) {
    const step = steps[version];
    need(step, `Saves from version ${version} can no longer be read.`);
    current = step(current);
  }
  return current;
}

export function toBackup(data: SaveData, exportedAt: Date): string {
  return JSON.stringify({ kind: BACKUP_KIND, version: SCHEMA_VERSION, exportedAt: exportedAt.toISOString(), data });
}

export function fromBackup(text: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new InvalidSave('This file is not a readable backup.');
  }
  need(isObject(raw) && raw.kind === BACKUP_KIND && isObject(raw.data), "This file is not a Betty Jo's Mahjong backup.");
  return parseSaveData(migrate(raw.data, raw.version as number));
}
