import { describe, expect, it } from 'vitest';
import {
  canShuffle, dailySeed, dealDaily, dealRandom, dealSolvable, findRemovalPath, pathClears, SEARCH_BUDGET, shuffleBoard,
} from '../src/engine/deal';
import { buildLayout, TURTLE, type Layout } from '../src/engine/layout';
import { below, seededRng, shuffled } from '../src/engine/random';
import { freeSlots, isFree, isLegalPair, legalPairs, removePair, tilesLeft, type Board } from '../src/engine/rules';
import { FACES, matchGroup, TILE_COUNT, TILE_FACES, tilesMatch } from '../src/engine/tiles';
import { VERIFIED_TURTLE_PATHS } from '../src/engine/verifiedPaths';
import { addDays } from '../src/game/dates';
import dailyFixtures from './fixtures/daily.json';

const FULL: Board = Array.from({ length: 144 }, (_, i) => i);
const at = (layout: Layout, x: number, y: number, z: number) => {
  const slot = layout.slots.find((s) => s.x2 === x * 2 && s.y2 === y * 2 && s.z === z);
  if (!slot) throw new Error(`no slot at ${x},${y},${z}`);
  return slot.id;
};
const without = (board: Board, ...slots: number[]) => board.map((t, i) => (slots.includes(i) ? null : t));
const sortedTiles = (b: Board) => b.filter((t) => t !== null).sort((x, y) => x - y);

describe('inventory', () => {
  it('has 144 tiles, 42 faces and 36 match groups', () => {
    expect(TILE_COUNT).toBe(144);
    expect(new Set(TILE_FACES).size).toBe(42);
    expect(FACES).toHaveLength(42);
    expect(new Set(TILE_FACES.map((_, t) => matchGroup(t))).size).toBe(36);
    for (const face of FACES) {
      const copies = TILE_FACES.filter((f) => f === face).length;
      expect(copies).toBe(/^(flower|season)-/.test(face) ? 1 : 4);
    }
  });

  it('matches within families only', () => {
    const t = (face: string, copy = 0) => TILE_FACES.findIndex((f) => f === face) + copy;
    expect(tilesMatch(t('flower-plum'), t('flower-bamboo'))).toBe(true);
    expect(tilesMatch(t('season-spring'), t('season-winter'))).toBe(true);
    expect(tilesMatch(t('flower-plum'), t('season-spring'))).toBe(false);
    expect(tilesMatch(t('flower-bamboo'), t('bamboo-1'))).toBe(false);
    expect(tilesMatch(t('dots-3'), t('bamboo-3'))).toBe(false);
    expect(tilesMatch(t('dots-3'), t('dots-3', 1))).toBe(true);
    expect(tilesMatch(t('dots-3'), t('dots-3'))).toBe(false);
  });
});

describe('Turtle', () => {
  it('matches the written fixture slot by slot', () => {
    const expected: string[] = [];
    const first = [1, 3, 2, 1, 1, 2, 3, 1];
    const length = [12, 8, 10, 12, 12, 10, 8, 12];
    first.forEach((x, y) => { for (let i = 0; i < length[y]!; i++) expected.push(`${x + i},${y},0`); });
    expected.push('0,3.5,0', '13,3.5,0', '14,3.5,0');
    for (let x = 4; x <= 9; x++) for (let y = 1; y <= 6; y++) expected.push(`${x},${y},1`);
    for (let x = 5; x <= 8; x++) for (let y = 2; y <= 5; y++) expected.push(`${x},${y},2`);
    for (let x = 6; x <= 7; x++) for (let y = 3; y <= 4; y++) expected.push(`${x},${y},3`);
    expected.push('6.5,3.5,4');
    expect(TURTLE.slots.map((s) => `${s.x2 / 2},${s.y2 / 2},${s.z}`).sort()).toEqual(expected.sort());
    expect([0, 1, 2, 3, 4].map((z) => TURTLE.slots.filter((s) => s.z === z).length)).toEqual([87, 36, 16, 4, 1]);
    expect(TURTLE.slots.every((s, i) => s.id === i)).toBe(true);
  });

  it('opens with 35 free tiles, including the cap and the outermost extensions', () => {
    const free = freeSlots(TURTLE, FULL);
    expect(free).toHaveLength(35);
    for (const [x, y, z] of [[6.5, 3.5, 4], [0, 3.5, 0], [14, 3.5, 0]] as const) expect(free).toContain(at(TURTLE, x, y, z));
    expect(free).not.toContain(at(TURTLE, 13, 3.5, 0));
  });

  it('frees tiles as the cap and extensions leave', () => {
    const cap = at(TURTLE, 6.5, 3.5, 4);
    const under = [[6, 3], [7, 3], [6, 4], [7, 4]].map(([x, y]) => at(TURTLE, x!, y!, 3));
    for (const slot of under) {
      expect(TURTLE.above[slot]).toEqual([cap]);
      expect(isFree(TURTLE, FULL, slot)).toBe(false);
      expect(isFree(TURTLE, without(FULL, cap), slot)).toBe(true);
    }
    // The left extension blocks both middle rows at once.
    const left = at(TURTLE, 0, 3.5, 0);
    for (const y of [3, 4]) {
      expect(TURTLE.left[at(TURTLE, 1, y, 0)]).toEqual([left]);
      expect(isFree(TURTLE, FULL, at(TURTLE, 1, y, 0))).toBe(false);
      expect(isFree(TURTLE, without(FULL, left), at(TURTLE, 1, y, 0))).toBe(true);
    }
    expect(isFree(TURTLE, without(FULL, at(TURTLE, 14, 3.5, 0)), at(TURTLE, 13, 3.5, 0))).toBe(true);
  });
});

describe('free tiles', () => {
  const free = (positions: { x: number; y: number; z: number }[], x: number, y: number, z: number) => {
    const layout = buildLayout('test', positions);
    return isFree(layout, layout.slots.map((s) => s.id), at(layout, x, y, z));
  };
  it('is blocked by partial cover but not by corner or edge contact', () => {
    expect(free([{ x: 1, y: 1, z: 0 }, { x: 1.5, y: 1.5, z: 1 }], 1, 1, 0)).toBe(false);
    expect(free([{ x: 1, y: 1, z: 0 }, { x: 2, y: 2, z: 1 }], 1, 1, 0)).toBe(true);
    expect(free([{ x: 1, y: 1, z: 0 }, { x: 2, y: 1, z: 1 }], 1, 1, 0)).toBe(true);
    expect(free([{ x: 1, y: 1, z: 0 }, { x: 1, y: 1, z: 2 }], 1, 1, 0)).toBe(false);
  });
  it('needs one side completely open', () => {
    const tile = { x: 1, y: 1, z: 0 };
    expect(free([tile, { x: 2, y: 1, z: 0 }], 1, 1, 0)).toBe(true);
    expect(free([tile, { x: 2, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }], 1, 1, 0)).toBe(false);
    expect(free([tile, { x: 2, y: 1, z: 0 }, { x: 0, y: 1.5, z: 0 }], 1, 1, 0)).toBe(false);
    expect(free([tile, { x: 2, y: 2, z: 0 }, { x: 0, y: 2, z: 0 }], 1, 1, 0)).toBe(true);
    expect(free([tile, { x: 1, y: 0, z: 0 }, { x: 1, y: 2, z: 0 }], 1, 1, 0)).toBe(true);
    expect(free([tile, { x: 2, y: 1, z: 1 }, { x: 0, y: 1, z: 1 }], 1, 1, 0)).toBe(true);
  });
});

describe('legal pairs', () => {
  const row = buildLayout('row', [0, 1, 2, 3].map((x) => ({ x: x * 3, y: 0, z: 0 })));
  it('counts six pairs for four free identical tiles, in a stable order', () => {
    expect(legalPairs(row, [0, 1, 2, 3])).toEqual([[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]);
  });
  it('rejects a tile with itself and a pair where one would free the other', () => {
    const stack = buildLayout('stack', [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }]);
    expect(isLegalPair(stack, [0, 1], 0, 1)).toBe(false);
    expect(isLegalPair(row, [0, 1, 2, 3], 0, 0)).toBe(false);
    expect(isLegalPair(row, [null, 1, 2, 3], 0, 1)).toBe(false);
  });
});

describe('random numbers', () => {
  it('is frozen', () => {
    const rng = seededRng('turtle-v1|2027-01-01');
    expect([rng.next(), rng.next(), rng.next()]).toMatchInlineSnapshot(`
      [
        2521050808,
        2002271927,
        1862038190,
      ]
    `);
  });
  it('shuffles evenly', () => {
    const rng = seededRng('even');
    const seen = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const key = shuffled(rng, [0, 1, 2]).join('');
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    expect(seen.size).toBe(6);
    for (const count of seen.values()) expect(Math.abs(count - 1000)).toBeLessThan(150);
    for (let i = 0; i < 100; i++) expect(below(rng, 3)).toBeLessThan(3);
  });
});

describe('deals', () => {
  const expectSolved = (deal: ReturnType<typeof dealSolvable>) => {
    expect(sortedTiles(deal.board)).toEqual([...FULL]);
    expect(deal.witness).toHaveLength(72);
    expect(pathClears(TURTLE, deal.board, deal.witness)).toBe(true);
  };

  it('solves 1,000 solvable seeds', () => {
    for (let i = 0; i < 1000; i++) expectSolved(dealSolvable(seededRng(`solvable-${i}`)));
  }, 120_000);

  it('solves every daily date of leap year 2028', () => {
    const boards = new Set<string>();
    for (let date = '2028-01-01'; date < '2029'; date = addDays(date, 1)) {
      const deal = dealDaily(date);
      expectSolved(deal);
      boards.add(deal.board.join());
    }
    expect(boards.size).toBe(366);
  }, 120_000);

  it('keeps known daily dates frozen', () => {
    for (const [date, board] of Object.entries(dailyFixtures)) expect(dealDaily(date).board.join(' ')).toBe(board);
    expect(dailySeed('2028-02-29')).toBe('turtle-v1|2028-02-29');
  });

  it('falls back to verified paths when the search budget runs out', () => {
    expect(findRemovalPath(TURTLE, seededRng('x'), 10)).toBeNull();
    for (const path of VERIFIED_TURTLE_PATHS) expect(new Set(path.flat()).size).toBe(144);
    for (let i = 0; i < 40; i++) {
      const deal = dealSolvable(seededRng(`fallback-${i}`), 0);
      expect(deal.usedFallback).toBe(true);
      expectSolved(deal);
      expect(deal.board).toEqual(dealSolvable(seededRng(`fallback-${i}`), 0).board);
    }
    expect(SEARCH_BUDGET).toBe(4000);
  });

  it('lets random deals be stuck from the start', () => {
    for (let i = 0; i < 100; i++) {
      const board = dealRandom(seededRng(`random-${i}`));
      expect(sortedTiles(board)).toEqual([...FULL]);
      expect(board).toEqual(dealRandom(seededRng(`random-${i}`)));
    }
    // A hand-built stuck opening: 35 free slots holding 35 different groups.
    const free = freeSlots(TURTLE, FULL);
    const firsts = [...new Map(FULL.map((t) => [matchGroup(t!), t!])).values()].slice(0, 35);
    const rest = FULL.filter((t) => !firsts.includes(t!));
    const fixture: Board = FULL.map((_, slot) => (free.includes(slot) ? firsts.pop()! : rest.pop()!));
    expect(legalPairs(TURTLE, fixture)).toEqual([]);
    expect(sortedTiles(fixture)).toEqual([...FULL]);
  });
});

describe('shuffle', () => {
  it('keeps holes and tiles, and always offers a move', () => {
    for (let i = 0; i < 200; i++) {
      const rng = seededRng(`shuffle-${i}`);
      const { board, witness } = dealSolvable(rng);
      let partial = board;
      for (const [a, b] of witness.slice(0, below(rng, 71))) partial = removePair(partial, a, b);
      if (!canShuffle(TURTLE, partial)) continue;
      const mixed = shuffleBoard(TURTLE, partial, rng)!;
      expect(mixed.map((t) => t === null)).toEqual(partial.map((t) => t === null));
      expect(sortedTiles(mixed)).toEqual(sortedTiles(partial));
      expect(legalPairs(TURTLE, mixed).length).toBeGreaterThan(0);
    }
  }, 60_000);

  it('refuses when only one tile is free', () => {
    const cap = at(TURTLE, 6.5, 3.5, 4);
    const board: Board = FULL.map((_, slot) => (slot === cap ? 0 : slot === at(TURTLE, 6, 3, 3) ? 1 : null));
    expect(tilesLeft(board)).toBe(2);
    expect(canShuffle(TURTLE, board)).toBe(false);
    expect(shuffleBoard(TURTLE, board, seededRng('x'))).toBeNull();
  });
});
