import type { Layout, SlotId } from './layout';
import { LAYOUTS, tilesOn, type LayoutId } from './layouts';
import { below, seededRng, shuffled, type Rng } from './random';
import { freeSlots, isLegalPair, removePair, tilesLeft, type Board, type Pair } from './rules';
import { matchGroup, TILE_COUNT, tilesMatch, type TileId } from './tiles';
import { VERIFIED_PATHS } from './verifiedPaths';

/** Names the exact algorithm below, for one layout. Never edit it in place: add turtle-v2 beside turtle-v1. */
export const generatorFor = (layout: LayoutId) => `${layout}-v1`;

/** Search steps allowed before falling back to a verified path. Counted, never timed. */
export const SEARCH_BUDGET = 4000;

const allTiles = (count: number): TileId[] => Array.from({ length: count }, (_, id) => id);

/** Any arrangement at all, including ones with no opening move. */
export function dealRandom(rng: Rng, count: number = TILE_COUNT): Board {
  return shuffled(rng, allTiles(count));
}

/**
 * Clears a full board by lifting two free slots at a time, backing out of dead ends.
 * Returns null when the budget runs out.
 */
export function findRemovalPath(layout: Layout, rng: Rng, budget: number): Pair[] | null {
  interface Step {
    board: Board;
    choices: Pair[];
  }
  const occupied: Board = layout.slots.map((slot) => slot.id);
  const choicesFor = (board: Board): Pair[] => {
    const free = freeSlots(layout, board);
    return shuffled(
      rng,
      free.flatMap((a, i) => free.slice(i + 1).map((b): Pair => [a, b])),
    );
  };
  const path: Pair[] = [];
  const steps: Step[] = [{ board: occupied, choices: choicesFor(occupied) }];
  for (let spent = 0; spent < budget; spent++) {
    const step = steps[steps.length - 1];
    if (!step) return null;
    const choice = step.choices.pop();
    if (!choice) {
      steps.pop();
      path.pop();
      continue;
    }
    path.push(choice);
    const board = removePair(step.board, choice[0], choice[1]);
    if (tilesLeft(board) === 0) return path;
    steps.push({ board, choices: choicesFor(board) });
  }
  return null;
}

/** Plays a path by the real rules. True only if it clears the board. */
export function pathClears(layout: Layout, deal: Board, path: readonly Pair[]): boolean {
  let board = deal;
  for (const [a, b] of path) {
    if (!isLegalPair(layout, board, a, b)) return false;
    board = removePair(board, a, b);
  }
  return tilesLeft(board) === 0;
}

export type TilePair = readonly [TileId, TileId];

/** Every pair of matching tiles, 72 to a full set. The pairs of each group sit side by side. */
export function pairUp(rng: Rng, count: number = TILE_COUNT): TilePair[] {
  const groups = new Map<string, TileId[]>();
  for (const tile of allTiles(count)) {
    const key = matchGroup(tile);
    const members = groups.get(key);
    if (members) members.push(tile);
    else groups.set(key, [tile]);
  }
  const pairs: TilePair[] = [];
  for (const members of groups.values()) {
    const mixed = shuffled(rng, members);
    for (let i = 0; i < mixed.length; i += 2) pairs.push([mixed[i]!, mixed[i + 1]!]);
  }
  return pairs;
}

/** Lays pairs along a path, so that lifting them in the same order clears the board. */
export function layPairs(order: readonly TilePair[], path: readonly Pair[]): Board {
  const board: (TileId | null)[] = Array.from({ length: path.length * 2 }, () => null);
  path.forEach(([a, b], i) => {
    board[a] = order[i]![0];
    board[b] = order[i]![1];
  });
  return board;
}

export interface SolvableDeal {
  board: Board;
  /** One complete way to clear it. Kept for tests, never shown to the player. */
  witness: readonly Pair[];
  usedFallback: boolean;
}

export function dealSolvable(id: LayoutId, rng: Rng, budget: number = SEARCH_BUDGET): SolvableDeal {
  const layout = LAYOUTS[id];
  const fallbacks = VERIFIED_PATHS[id];
  const found = findRemovalPath(layout, rng, budget);
  const witness = found ?? fallbacks[below(rng, fallbacks.length)]!;
  const board = layPairs(shuffled(rng, pairUp(rng, tilesOn(id))), witness);
  if (!pathClears(layout, board, witness)) throw new Error('The dealt board failed its own solution.');
  return { board, witness, usedFallback: !found };
}

/** date is a local calendar date, YYYY-MM-DD. */
export function dailySeed(date: string): string {
  return `${generatorFor('turtle')}|${date}`;
}

/** Every day is a Turtle, so that a date always means the same board. */
export function dealDaily(date: string): SolvableDeal {
  return dealSolvable('turtle', seededRng(dailySeed(date)));
}

/** A shuffle can only help while two tiles are free to become a pair. */
export function canShuffle(layout: Layout, board: Board): boolean {
  return freeSlots(layout, board).length >= 2;
}

/**
 * Rearranges the remaining tiles over the occupied slots and guarantees one
 * immediate move. Returns null, changing nothing, when no move can be made.
 */
export function shuffleBoard(layout: Layout, board: Board, rng: Rng): Board | null {
  const [slotA, slotB] = shuffled(rng, freeSlots(layout, board));
  if (slotA === undefined || slotB === undefined) return null;
  const tiles = shuffled(
    rng,
    board.filter((tile): tile is TileId => tile != null),
  );
  const first = tiles.find((tile, i) => tiles.some((other, j) => j > i && tilesMatch(tile, other)));
  const second = tiles.find((tile) => first !== undefined && tilesMatch(tile, first));
  if (first === undefined || second === undefined) return null;
  const rest = tiles.filter((tile) => tile !== first && tile !== second);
  const reserved = new Map<SlotId, TileId>([
    [slotA, first],
    [slotB, second],
  ]);
  return board.map((tile, slot) => (tile == null ? null : (reserved.get(slot) ?? rest.pop()!)));
}
