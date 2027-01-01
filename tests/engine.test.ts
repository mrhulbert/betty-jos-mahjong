import { describe, expect, it } from 'vitest';
import {
  canShuffle, dailySeed, dealDaily, dealRandom, dealSolvable, findRemovalPath, layPairs, pairUp, pathClears, SEARCH_BUDGET, shuffleBoard,
} from '../src/engine/deal';
import { buildLayout, TURTLE, type Layout, type Slot } from '../src/engine/layout';
import { below, seededRng, shuffled } from '../src/engine/random';
import { freeSlots, isFree, isLegalPair, legalPairs, removePair, tilesLeft, type Board } from '../src/engine/rules';
import { FACES, matchGroup, TILE_COUNT, TILE_FACES, tilesMatch } from '../src/engine/tiles';
import { LAYOUT_IDS, LAYOUTS, tilesOn, type LayoutId } from '../src/engine/layouts';
import { VERIFIED_PATHS } from '../src/engine/verifiedPaths';
import { addDays } from '../src/game/dates';
import dailyFixtures from './fixtures/daily.json';

const FULL: Board = Array.from({ length: 144 }, (_, i) => i);
const fullBoard = (id: LayoutId): Board => Array.from({ length: tilesOn(id) }, (_, i) => i);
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

describe('the other layouts', () => {
  const shapes = [
    ['pyramid', [70, 40, 24, 8, 2], 10, 7, 38],
    ['fortress', [66, 58, 20], 14, 8, 46],
    ['butterfly', [92, 44, 8], 15, 8, 58],
  ] as const;

  it.each(shapes)('%s has 144 tiles in the right layers, all held up and none overlapping', (id, layers, columns, rows, free) => {
    const { slots, ...layout } = LAYOUTS[id];
    expect(layers.map((_, z) => slots.filter((s) => s.z === z).length)).toEqual(layers);
    expect(slots).toHaveLength(144);
    expect(layout).toMatchObject({ id, columns, rows });
    expect(freeSlots(LAYOUTS[id], FULL)).toHaveLength(free);
    const meet = (a: Slot, b: Slot) => Math.abs(a.x2 - b.x2) < 2 && Math.abs(a.y2 - b.y2) < 2;
    for (const slot of slots) {
      expect(slots.filter((other) => other.z === slot.z && meet(slot, other))).toEqual([slot]);
      // Every quarter of a raised tile rests on a tile below it.
      if (slot.z > 0) for (const dx of [0, 1]) for (const dy of [0, 1]) {
        const [x, y] = [slot.x2 + dx, slot.y2 + dy];
        expect(slots.some((s) => s.z === slot.z - 1 && x >= s.x2 && x < s.x2 + 2 && y >= s.y2 && y < s.y2 + 2)).toBe(true);
      }
    }
  });

  it.each(['pyramid', 'fortress', 'butterfly'] as const)('%s is the same on the left and the right', (id) => {
    const { slots, columns } = LAYOUTS[id];
    const places = (mirror: boolean) => slots.map((s) => [mirror ? (columns - 1) * 2 - s.x2 : s.x2, s.y2, s.z].join()).sort();
    expect(places(true)).toEqual(places(false));
  });

  it('keeps every slot where saved games expect it', () => {
    const digest = (id: LayoutId) => seededRng(LAYOUTS[id].slots.map((s) => [s.x2, s.y2, s.z].join()).join(' ')).next();
    expect(Object.fromEntries(LAYOUT_IDS.map((id) => [id, digest(id)]))).toMatchInlineSnapshot(`
      {
        "butterfly": 3978212337,
        "fortress": 820069245,
        "great-pyramid": 1144057383,
        "great-turtle": 588916207,
        "pyramid": 2969611331,
        "turtle": 765203107,
      }
    `);
  });
});

describe('the 288-tile layouts', () => {
  const shapes = [
    ['great-turtle', [80, 80, 72, 44, 12], 60],
    ['great-pyramid', [109, 72, 50, 32, 18, 6, 1], 48],
  ] as const;
  it.each(shapes)('%s holds two full sets in the space of one Turtle', (id, layers, free) => {
    const layout = LAYOUTS[id];
    expect(layers.map((_, z) => layout.slots.filter((s) => s.z === z).length)).toEqual(layers);
    expect(layout.slots).toHaveLength(288);
    expect(layout).toMatchObject({ id, columns: TURTLE.columns, rows: TURTLE.rows });
    expect(freeSlots(layout, fullBoard(id))).toHaveLength(free);
    const meet = (a: Slot, b: Slot) => Math.abs(a.x2 - b.x2) < 2 && Math.abs(a.y2 - b.y2) < 2;
    for (const slot of layout.slots) {
      expect(layout.slots.some((s) => s.id !== slot.id && s.z === slot.z && meet(s, slot))).toBe(false);
      const under = layout.slots.filter((s) => s.z === slot.z - 1);
      const held = under.reduce((area, s) => area + Math.max(0, 2 - Math.abs(s.x2 - slot.x2)) * Math.max(0, 2 - Math.abs(s.y2 - slot.y2)), 0);
      expect(slot.z === 0 || held === 4).toBe(true);
    }
  });
  it('have eight of every ordinary tile, and eight in each family', () => {
    const all = fullBoard('great-turtle');
    for (const group of new Set(all.map((t) => matchGroup(t!)))) expect(all.filter((t) => matchGroup(t!) === group)).toHaveLength(8);
    expect(tilesMatch(0, 144)).toBe(true);
    expect(sortedTiles(dealRandom(seededRng('two sets'), 288))).toEqual(all);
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
  const expectSolved = (deal: ReturnType<typeof dealSolvable>, id: LayoutId = 'turtle') => {
    expect(sortedTiles(deal.board)).toEqual(fullBoard(id));
    expect(deal.witness).toHaveLength(tilesOn(id) / 2);
    expect(pathClears(LAYOUTS[id], deal.board, deal.witness)).toBe(true);
  };

  it.each(LAYOUT_IDS)('solves 1,000 solvable seeds on the %s', (id) => {
    for (let i = 0; i < 1000; i++) expectSolved(dealSolvable(id, seededRng(`solvable-${i}`)), id);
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

  it.each(LAYOUT_IDS)('falls back to verified paths on the %s when the search budget runs out', (id) => {
    expect(findRemovalPath(LAYOUTS[id], seededRng('x'), 10)).toBeNull();
    expect(VERIFIED_PATHS[id]).toHaveLength(4);
    for (const path of VERIFIED_PATHS[id]) {
      expect(new Set(path.flat()).size).toBe(tilesOn(id));
      expect(pathClears(LAYOUTS[id], layPairs(pairUp(seededRng('tiles'), tilesOn(id)), path), path)).toBe(true);
    }
    for (let i = 0; i < 40; i++) {
      const deal = dealSolvable(id, seededRng(`fallback-${i}`), 0);
      expect(deal.usedFallback).toBe(true);
      expectSolved(deal, id);
      expect(deal.board).toEqual(dealSolvable(id, seededRng(`fallback-${i}`), 0).board);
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
  it.each(LAYOUT_IDS)('keeps holes and tiles, and always offers a move on the %s', (id) => {
    const layout = LAYOUTS[id];
    for (let i = 0; i < 200; i++) {
      const rng = seededRng(`shuffle-${i}`);
      const { board, witness } = dealSolvable(id, rng);
      let partial = board;
      for (const [a, b] of witness.slice(0, below(rng, 71))) partial = removePair(partial, a, b);
      if (!canShuffle(layout, partial)) continue;
      const mixed = shuffleBoard(layout, partial, rng)!;
      expect(mixed.map((t) => t === null)).toEqual(partial.map((t) => t === null));
      expect(sortedTiles(mixed)).toEqual(sortedTiles(partial));
      expect(legalPairs(layout, mixed).length).toBeGreaterThan(0);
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
