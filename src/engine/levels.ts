import { findRemovalPath, layPairs, pairUp, pathClears, SEARCH_BUDGET, type SolvableDeal, type TilePair } from './deal';
import type { Layout } from './layout';
import { isLarge, LAYOUTS, tilesOn, type LargeLayoutId, type LayoutId } from './layouts';
import { LEVEL_PATTERNS } from './levelPatterns';
import { below, seededRng, shuffled, type Rng } from './random';
import { freeSlots, removePair, tilesLeft, type Board, type Pair } from './rules';

/** The levels on either side of an ordinary solvable deal. Both can always be solved. */
export type Level = 'relaxed' | 'challenging';

/** In solution steps: how close together, or far apart, a group's two pairs are laid. */
const CLOSE = 6;
const APART = 25;
const GROUPS = 36;

/**
 * Which group each of the 72 solution steps lifts. When all four of a group come free
 * together, there are more matches to see and no wrong partner to pick. Kept apart,
 * the opposite is true.
 */
function spacedGroups(level: Level, rng: Rng): number[] {
  const steps: (number | null)[] = Array.from({ length: GROUPS * 2 }, () => null);
  for (let group = 0; group < GROUPS; group++) {
    const [first, ...later] = steps.flatMap((taken, step) => (taken === null ? [step] : []));
    const wanted = level === 'relaxed' ? later.slice(0, CLOSE) : later.filter((step) => step - first! >= APART);
    steps[first!] = group;
    steps[wanted.length ? wanted[below(rng, wanted.length)]! : later.at(-1)!] = group;
  }
  return steps as number[];
}

// The Big Game has eight of every tile, so each group has four pairs to lay.

const PAIRS_PER_GROUP = 4;
/** In solution steps, as above. Relaxed keeps a group's pairs near one another, Challenging puts each far past the last. */
const LARGE_CLOSE = 8;
const LARGE_APART = 30;
/** Thousandths of a round that chance may move a tile by, so neighbouring rounds mix a little. */
const LOOSE = 1500;

/** In which round each tile comes free, if everything free were lifted at once, round after round. */
function rounds(layout: Layout): number[] {
  const found: number[] = [];
  let board: Board = layout.slots.map((slot) => slot.id);
  for (let round = 0; tilesLeft(board) > 0; round++) {
    const free = new Set(freeSlots(layout, board));
    for (const slot of free) found[slot] = round;
    board = board.map((tile, slot) => (free.has(slot) ? null : tile));
  }
  return found;
}

/**
 * Clears the board from the outside in, more or less round by round. Tiles of one round come
 * free together, so a group laid within a round or two can hardly trap itself.
 */
function peel(layout: Layout, rng: Rng): Pair[] | null {
  const round = rounds(layout);
  for (let attempt = 0; attempt < 100; attempt++) {
    const path: Pair[] = [];
    let board: Board = layout.slots.map((slot) => slot.id);
    for (;;) {
      const [a, b] = freeSlots(layout, board)
        .map((slot) => ({ slot, turn: round[slot]! * 1000 + below(rng, LOOSE) }))
        .sort((x, y) => x.turn - y.turn || x.slot - y.slot);
      if (!a || !b) break;
      path.push([a.slot, b.slot]);
      board = removePair(board, a.slot, b.slot);
    }
    if (tilesLeft(board) === 0) return path;
  }
  return null;
}

/** Which group each of the 144 solution steps lifts. */
function largeGroups(level: Level, rng: Rng): number[] {
  const steps: (number | null)[] = Array.from({ length: GROUPS * PAIRS_PER_GROUP }, () => null);
  for (let group = 0; group < GROUPS; group++) {
    let last = -1;
    for (let pair = 0; pair < PAIRS_PER_GROUP; pair++) {
      const open = steps.flatMap((taken, step) => (taken === null ? [step] : []));
      const wanted = pair === 0 ? open.slice(0, 1) : level === 'relaxed' ? open.slice(0, LARGE_CLOSE) : open.filter((step) => step - last >= LARGE_APART);
      const step = wanted.length ? wanted[below(rng, wanted.length)]! : open.at(-1)!;
      steps[step] = group;
      last = Math.max(last, step);
    }
  }
  return steps as number[];
}

function regularPattern(id: LayoutId, level: Level, fixed: Rng) {
  return { witness: findRemovalPath(LAYOUTS[id], fixed, SEARCH_BUDGET), groups: () => spacedGroups(level, fixed) };
}

function largePattern(id: LargeLayoutId, level: Level, fixed: Rng) {
  const layout = LAYOUTS[id];
  return { witness: level === 'relaxed' ? peel(layout, fixed) : findRemovalPath(layout, fixed, SEARCH_BUDGET), groups: () => largeGroups(level, fixed) };
}

/**
 * Deals one numbered pattern. The number fixes where matching tiles lie, and so how
 * forgiving the board is. rng decides which tiles those are, so no two look alike.
 * Frozen, because the patterns in levelPatterns.ts were graded with this exact code.
 */
export function dealPattern(id: LayoutId, level: Level, pattern: number, rng: Rng): SolvableDeal {
  const fixed = seededRng(`${id}-${level}-v1|${pattern}`);
  const { witness, groups } = isLarge(id) ? largePattern(id, level, fixed) : regularPattern(id, level, fixed);
  if (!witness) throw new Error(`Pattern ${pattern} has no solution.`);
  const pairs = pairUp(rng, tilesOn(id));
  const each = pairs.length / GROUPS;
  const tiles: TilePair[][] = shuffled(rng, Array.from({ length: GROUPS }, (_, i) => pairs.slice(i * each, (i + 1) * each)));
  const board = layPairs(groups().map((group) => tiles[group]!.pop()!), witness);
  if (!pathClears(LAYOUTS[id], board, witness)) throw new Error('The dealt board failed its own solution.');
  return { board, witness, usedFallback: false };
}

export function dealLevel(id: LayoutId, level: Level, rng: Rng): SolvableDeal {
  const patterns = LEVEL_PATTERNS[id][level];
  return dealPattern(id, level, patterns[below(rng, patterns.length)]!, rng);
}
