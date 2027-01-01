import { canShuffle, dealDaily, dealRandom, dealSolvable, generatorFor, shuffleBoard } from '../engine/deal';
import type { SlotId } from '../engine/layout';
import { LAYOUTS, tilesOn, type LayoutId } from '../engine/layouts';
import { dealLevel, hasLevels } from '../engine/levels';
import type { Rng } from '../engine/random';
import { isLegalPair, legalPairs, removePair, tilesLeft, type Board, type Pair } from '../engine/rules';
import type { TileId } from '../engine/tiles';
import type { DateKey } from './dates';

/**
 * From easiest to hardest, then pure chance. Classic is stored as solvable, its name
 * before there were levels, so older saves and the scoreboard's counts carry on.
 */
export const REGULAR_MODES = ['relaxed', 'solvable', 'challenging', 'random'] as const;
export type RegularMode = (typeof REGULAR_MODES)[number];
export type Mode = RegularMode | 'daily';

/** One regular board, plus one board per calendar date. */
export type SaveKey = 'regular' | `daily:${DateKey}`;
export const dailyKey = (date: DateKey): SaveKey => `daily:${date}`;

export type HistoryEntry =
  | { type: 'match'; slots: Pair; tiles: readonly [TileId, TileId] }
  /** The whole board as it was before the shuffle. */
  | { type: 'shuffle'; before: Board };

export interface Assistance {
  hints: number;
  undos: number;
  shuffles: number;
}

/** One attempt at one deal. Plain data, safe to store as is. */
export interface Game extends Assistance {
  /** Identifies this attempt, and its record, for good. */
  id: string;
  mode: Mode;
  date: DateKey | null;
  /** The shape of the board. Daily boards are always the Turtle. */
  layout: LayoutId;
  generator: string;
  original: Board;
  current: Board;
  history: readonly HistoryEntry[];
  /** True from the first successful tile selection. */
  started: boolean;
  /** The player pressed Pause. Other pause reasons are never stored. */
  paused: boolean;
  won: boolean;
  elapsedMs: number;
  /** Successful removals, including any later undone. */
  pairsMatched: number;
}

function newAttempt(id: string, mode: Mode, date: DateKey | null, layout: LayoutId, original: Board): Game {
  return {
    id,
    mode,
    date,
    layout,
    generator: generatorFor(layout),
    original,
    current: original,
    history: [],
    started: false,
    paused: false,
    won: false,
    elapsedMs: 0,
    pairsMatched: 0,
    hints: 0,
    undos: 0,
    shuffles: 0,
  };
}

/** What a layout can really deal. Without graded patterns, the levels on either side of Classic become Classic. */
export const modeOn = (layout: LayoutId, mode: RegularMode): RegularMode => (hasLevels(layout) || mode === 'random' ? mode : 'solvable');

function dealRegular(mode: RegularMode, layout: LayoutId, rng: Rng): Board {
  if (mode === 'random') return dealRandom(rng, tilesOn(layout));
  return (mode === 'solvable' || !hasLevels(layout) ? dealSolvable(layout, rng) : dealLevel(layout, mode, rng)).board;
}

export function newRegularGame(id: string, mode: RegularMode, layout: LayoutId, rng: Rng): Game {
  const dealt = modeOn(layout, mode);
  return newAttempt(id, dealt, null, layout, dealRegular(dealt, layout, rng));
}

export function newDailyGame(id: string, date: DateKey): Game {
  return newAttempt(id, 'daily', date, 'turtle', dealDaily(date).board);
}

export const saveKeyOf = (game: Game): SaveKey => (game.date === null ? 'regular' : dailyKey(game.date));
export const isAssisted = (a: Assistance) => a.hints + a.undos + a.shuffles > 0;
/** Something the player would lose by leaving this deal. */
export const hasProgress = (game: Game) => !game.won && (game.started || game.history.length > 0);
export const availablePairs = (game: Game): Pair[] => legalPairs(LAYOUTS[game.layout], game.current);
export const shuffleCanHelp = (game: Game) => canShuffle(LAYOUTS[game.layout], game.current);

export function matchPair(game: Game, a: SlotId, b: SlotId): Game | null {
  if (game.won || !isLegalPair(LAYOUTS[game.layout], game.current, a, b)) return null;
  const current = removePair(game.current, a, b);
  return {
    ...game,
    current,
    history: [...game.history, { type: 'match', slots: [a, b], tiles: [game.current[a]!, game.current[b]!] }],
    pairsMatched: game.pairsMatched + 1,
    won: tilesLeft(current) === 0,
  };
}

function stepBack(current: Board, entry: HistoryEntry): Board {
  if (entry.type === 'shuffle') return entry.before;
  const board = current.slice();
  board[entry.slots[0]] = entry.tiles[0];
  board[entry.slots[1]] = entry.tiles[1];
  return board;
}

/** Steps back once. Time and usage counts only ever go up. */
export function undo(game: Game): Game | null {
  const last = game.history.at(-1);
  if (game.won || !last) return null;
  return {
    ...game,
    current: stepBack(game.current, last),
    history: game.history.slice(0, -1),
    undos: game.undos + 1,
  };
}

export function shuffleTiles(game: Game, rng: Rng): Game | null {
  if (game.won) return null;
  const current = shuffleBoard(LAYOUTS[game.layout], game.current, rng);
  if (!current) return null;
  return {
    ...game,
    current,
    history: [...game.history, { type: 'shuffle', before: game.current }],
    shuffles: game.shuffles + 1,
  };
}

/** A new attempt at the same deal, with a fresh clock, history and counters. */
export function restart(game: Game, id: string): Game {
  return { ...newAttempt(id, game.mode, game.date, game.layout, game.original), generator: game.generator };
}

/**
 * Walks the history backward by the real rules. True only when every step is
 * legal and the walk ends on the original deal. Used on imported saves.
 */
export function historyIsConsistent(game: Game): boolean {
  let board = game.current;
  for (let i = game.history.length - 1; i >= 0; i--) {
    const entry = game.history[i]!;
    if (entry.type === 'match') {
      const [a, b] = entry.slots;
      if (board[a] !== null || board[b] !== null) return false;
      const before = stepBack(board, entry);
      if (!isLegalPair(LAYOUTS[game.layout], before, a, b)) return false;
      board = before;
    } else {
      const sorted = (b: Board) => b.filter((t): t is TileId => t !== null).sort((x, y) => x - y).join();
      const now = board;
      if (entry.before.some((tile, slot) => (tile === null) !== (now[slot] === null))) return false;
      if (sorted(entry.before) !== sorted(now)) return false;
      board = entry.before;
    }
  }
  return board.every((tile, slot) => tile === game.original[slot]);
}
