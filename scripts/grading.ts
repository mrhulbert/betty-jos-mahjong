import type { Layout, SlotId } from '../src/engine/layout';
import { LAYOUTS, type LayoutId } from '../src/engine/layouts';
import { dealPattern, type Level } from '../src/engine/levels';
import { below, seededRng, type Rng } from '../src/engine/random';
import type { Board } from '../src/engine/rules';
import { matchGroup, TILE_COUNT } from '../src/engine/tiles';

/**
 * Two pretend players, used to find out how forgiving a board is.
 * hasty takes any match at random. careful first takes tiles whose every remaining
 * copy is free, which can never do harm, then the match that opens up the most.
 * Neither looks ahead, undoes, or knows the solution.
 */
export type Player = 'hasty' | 'careful';

const TILE_GROUPS = Array.from({ length: TILE_COUNT }, (_, tile) => matchGroup(tile));
const GROUPS = [...new Set(TILE_GROUPS)];
const GROUP_OF = TILE_GROUPS.map((group) => GROUPS.indexOf(group));

const COVER = 0;
const LEFT = 1;
const RIGHT = 2;

/** The same rules as rules.ts, kept as running counts so a whole game takes microseconds. */
export function makeTable(layout: Layout) {
  const size = layout.slots.length;
  /** For each slot, the slots it holds back, as slot * 3 + the side it closes. */
  const holds: number[][] = layout.slots.map(() => []);
  const closed = new Uint8Array(size * 3);
  [layout.above, layout.left, layout.right].forEach((side, kind) =>
    side.forEach((others, slot) => {
      closed[slot * 3 + kind] = others.length;
      for (const other of others) holds[other]!.push(slot * 3 + kind);
    }),
  );

  /** Plays a full board once by the real rules. True if it was cleared. */
  return function play(board: Board, player: Player, rng: Rng): boolean {
    const count = closed.slice();
    const isOpen = (slot: SlotId) => count[slot * 3 + COVER] === 0 && (count[slot * 3 + LEFT] === 0 || count[slot * 3 + RIGHT] === 0);
    const groupOf = board.map((tile) => GROUP_OF[tile! % TILE_COUNT]!);
    const free: SlotId[][] = Array.from({ length: GROUPS.length }, () => []);
    const remaining: number[] = Array.from({ length: GROUPS.length }, () => 0);
    groupOf.forEach((group, slot) => {
      remaining[group]!++;
      if (isOpen(slot)) free[group]!.push(slot);
    });

    /** How much lifting this tile opens up: two for a tile set free, one for cover taken off. */
    const opens = (slot: SlotId) => {
      let gain = 0;
      for (const held of holds[slot]!) {
        const other = Math.floor(held / 3);
        if (held % 3 === COVER) gain++;
        if (isOpen(other)) continue;
        count[held]!--;
        if (isOpen(other)) gain += 2;
        count[held]!++;
      }
      return gain;
    };
    const lift = (slot: SlotId) => {
      for (const held of holds[slot]!) {
        const other = Math.floor(held / 3);
        const before = isOpen(other);
        count[held]!--;
        if (!before && isOpen(other)) free[groupOf[other]!]!.push(other);
      }
    };

    for (let left = board.length; left > 0; left -= 2) {
      let a = -1;
      let b = -1;
      let best = -1;
      let ties = 0;
      for (let group = 0; group < free.length; group++) {
        const slots = free[group]!;
        if (slots.length < 2) continue;
        const safe = slots.length === remaining[group] ? 100 : 0;
        const gains = player === 'careful' ? slots.map(opens) : null;
        for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
          const score = gains ? gains[i]! + gains[j]! + safe : 0;
          if (score < best) continue;
          if (score > best) ties = 0;
          best = score;
          // Every match that ties for best is equally likely.
          if (below(rng, ++ties) === 0) {
            a = slots[i]!;
            b = slots[j]!;
          }
        }
      }
      if (a < 0) return false;
      const group = groupOf[a]!;
      free[group] = free[group]!.filter((slot) => slot !== a && slot !== b);
      remaining[group]! -= 2;
      lift(a);
      lift(b);
    }
    return true;
  };
}

const tables = new Map<Layout, ReturnType<typeof makeTable>>();
function tableFor(layout: Layout) {
  const table = tables.get(layout) ?? makeTable(layout);
  tables.set(layout, table);
  return table;
}

/** The share of pretend games that clear this board, from 0 to 1. Half are hasty and half careful. */
export function forgiveness(layout: Layout, board: Board, rng: Rng, games: number): number {
  const play = tableFor(layout);
  let cleared = 0;
  for (let i = 0; i < games; i++) if (play(board, i % 2 ? 'careful' : 'hasty', rng)) cleared++;
  return cleared / games;
}

/** What each level asks of a board. A middling Classic board is cleared a little under half the time. */
export const BANDS: Readonly<Record<Level, readonly [least: number, most: number]>> = {
  relaxed: [0.85, 1],
  // Never so hard that only the one solution will do.
  challenging: [0.03, 0.15],
};
/** A Classic Great Pyramid is as hard as Challenging elsewhere, so its own Challenging goes further. */
export const bandFor = (id: LayoutId, level: Level) => (id === 'great-pyramid' && level === 'challenging' ? ([0.01, 0.06] as const) : BANDS[level]);

/** Judges a pattern, giving up early on one that is nowhere near. */
export function belongs(id: LayoutId, level: Level, pattern: number): boolean {
  const layout = LAYOUTS[id];
  const rng = seededRng(`grade|${id === 'turtle' ? '' : `${id}|`}${level}|${pattern}`);
  const { board } = dealPattern(id, level, pattern, rng);
  const [least, most] = bandFor(id, level);
  const look = (games: number, slack: number) => {
    const share = forgiveness(layout, board, rng, games);
    return share >= least - slack && share <= most + slack;
  };
  return look(20, 0.1) && look(300, 0);
}
