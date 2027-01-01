import { findRemovalPath, layPairs, pairUp, pathClears, SEARCH_BUDGET, type SolvableDeal } from './deal';
import { LAYOUTS, type LayoutId } from './layouts';
import { LEVEL_PATTERNS } from './levelPatterns';
import { below, seededRng, shuffled, type Rng } from './random';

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

/**
 * Deals one numbered pattern. The number fixes where matching tiles lie, and so how
 * forgiving the board is. rng decides which tiles those are, so no two look alike.
 * Frozen, because the patterns in levelPatterns.ts were graded with this exact code.
 */
export function dealPattern(id: LayoutId, level: Level, pattern: number, rng: Rng): SolvableDeal {
  const layout = LAYOUTS[id];
  const fixed = seededRng(`${id}-${level}-v1|${pattern}`);
  const witness = findRemovalPath(layout, fixed, SEARCH_BUDGET);
  if (!witness) throw new Error(`Pattern ${pattern} has no solution.`);
  const pairs = pairUp(rng);
  const groups = shuffled(rng, Array.from({ length: GROUPS }, (_, i) => [pairs[i * 2]!, pairs[i * 2 + 1]!]));
  const board = layPairs(spacedGroups(level, fixed).map((group) => groups[group]!.pop()!), witness);
  if (!pathClears(layout, board, witness)) throw new Error('The dealt board failed its own solution.');
  return { board, witness, usedFallback: false };
}

/** Layouts with graded patterns. The large ones have none yet, so they deal only Classic and Random. */
export type LevelledLayoutId = Exclude<LayoutId, 'great-turtle' | 'great-pyramid'>;
export const hasLevels = (id: LayoutId): id is LevelledLayoutId => id in LEVEL_PATTERNS;

export function dealLevel(id: LevelledLayoutId, level: Level, rng: Rng): SolvableDeal {
  const patterns = LEVEL_PATTERNS[id][level];
  return dealPattern(id, level, patterns[below(rng, patterns.length)]!, rng);
}
