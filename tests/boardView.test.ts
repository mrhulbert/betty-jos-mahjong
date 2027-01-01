import { describe, expect, test } from 'vitest';
import { dealSolvable } from '../src/engine/deal';
import { TURTLE, type Layout, type SlotId } from '../src/engine/layout';
import { LAYOUT_IDS, LAYOUTS, type LayoutId } from '../src/engine/layouts';
import { below, seededRng } from '../src/engine/random';
import { freeSlots, legalPairs, removePair, type Board } from '../src/engine/rules';
import { BoardView, spot, type Direction } from '../src/ui/boardView';
import { TILE_BOX } from '../src/ui/Tile';

const WAYS: Direction[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const SIZE = { w: 1000, h: 600 };

function viewAt(zooms = 0, layout = TURTLE) {
  const view = new BoardView(layout);
  view.resize(SIZE.w, SIZE.h);
  for (let i = 0; i < zooms; i++) view.zoomIn();
  return view;
}

/** Where a tile ends up on screen. */
function onScreen(view: BoardView, slot: SlotId, layout: Layout) {
  const { unit, left, top, scale, x, y } = view.frame;
  const at = spot(layout.slots[slot]!);
  const x0 = x + scale * (left + unit * at.x);
  const y0 = y + scale * (top + unit * at.y);
  return { x0, y0, x1: x0 + scale * unit * TILE_BOX.w, y1: y0 + scale * unit * TILE_BOX.h };
}
const inSight = (view: BoardView, slot: SlotId, layout: Layout = TURTLE) => {
  const { x0, y0, x1, y1 } = onScreen(view, slot, layout);
  return x0 >= -0.01 && y0 >= -0.01 && x1 <= SIZE.w + 0.01 && y1 <= SIZE.h + 0.01;
};

/** Every board met while clearing one at random. */
function* play(id: LayoutId, seed: string): Generator<Board> {
  const layout = LAYOUTS[id];
  const rng = seededRng(seed);
  let board = dealSolvable(id, rng).board;
  for (;;) {
    yield board;
    const pairs = legalPairs(layout, board);
    if (!pairs.length) return;
    board = removePair(board, ...pairs[below(rng, pairs.length)]!);
  }
}

const allFree = freeSlots(TURTLE, TURTLE.slots.map((s) => s.id));
const [west, east] = [0, 1].map((end) => {
  const byX = [...TURTLE.slots].sort((a, b) => a.x2 - b.x2);
  return (end ? byX.at(-1)! : byX[0]!).id;
}) as [SlotId, SlotId];

describe('the cursor', () => {
  test.each(LAYOUT_IDS)('arrows reach every free tile from every other, all through a game on the %s', (id) => {
    const layout = LAYOUTS[id];
    for (let game = 0; game < 25; game++) {
      for (const board of play(id, `reach ${game}`)) {
        const free = freeSlots(layout, board);
        const view = new BoardView(layout);
        const leads = new Map(free.map((from) => [from, WAYS.map((way) => {
          view.moveTo(from);
          return view.step(way, free);
        })]));
        for (const start of free) {
          const seen = new Set([start]);
          for (const from of seen) for (const to of leads.get(from)!) if (to !== null) seen.add(to);
          expect(seen.size, `game ${game} from ${start}`).toBe(free.length);
        }
      }
    }
  });

  test('moves to the nearest free tile once its own has gone', () => {
    const view = viewAt();
    view.moveTo(west);
    expect(view.tabStop(allFree)).toBe(west);
    const rest = allFree.filter((id) => id !== west);
    const stop = view.tabStop(rest)!;
    expect(rest).toContain(stop);
    expect(TURTLE.slots[stop]!.x2).toBeLessThan(8);
    expect(view.tabStop([])).toBeNull();
  });
});

describe('keeping tiles in sight', () => {
  test.each(LAYOUT_IDS)('the whole %s fits, however tall its edges', (id) => {
    const view = viewAt(0, LAYOUTS[id]);
    for (const slot of LAYOUTS[id].slots) expect(inSight(view, slot.id, LAYOUTS[id])).toBe(true);
  });


  test('every arrow lands in sight at every zoom', () => {
    for (let zooms = 1; zooms <= 4; zooms++) {
      const view = viewAt(zooms);
      const rng = seededRng(`walk ${zooms}`);
      for (let i = 0; i < 200; i++) {
        const { scale } = view.frame;
        const slot = view.step(WAYS[below(rng, 4)]!, allFree);
        if (slot !== null) expect(inSight(view, slot)).toBe(true);
        expect(view.frame.scale).toBe(scale);
      }
    }
  });

  test('stays still for a tile already in sight', () => {
    const view = viewAt(1);
    const before = view.frame;
    const slot = TURTLE.slots.find((s) => inSight(view, s.id))!.id;
    view.show([slot]);
    expect(view.frame).toEqual(before);
  });

  test('shows both tiles of a hint, zooming out only when they cannot both fit', () => {
    const near = viewAt(2);
    const { scale } = near.frame;
    const beside = TURTLE.right[TURTLE.slots.find((s) => TURTLE.right[s.id]!.length)!.id]![0]!;
    const pair = [TURTLE.left[beside]![0]!, beside];
    near.show(pair);
    expect(pair.every((id) => inSight(near, id))).toBe(true);
    expect(near.frame.scale).toBe(scale);

    const far = viewAt(4);
    far.show([west, east]);
    expect(inSight(far, west) && inSight(far, east)).toBe(true);
    expect(far.frame.scale).toBeLessThan(1.3);
  });
});

describe('zoom and pan', () => {
  test('reports what the zoom buttons can do', () => {
    const view = viewAt();
    expect(view.getState()).toMatchObject({ zoomed: false, canZoomIn: true });
    for (let i = 0; i < 4; i++) view.zoomIn();
    expect(view.getState()).toMatchObject({ zoomed: true, canZoomIn: false });
    view.fit();
    expect(view.getState()).toMatchObject({ zoomed: false, canZoomIn: true });
    expect(view.frame).toMatchObject({ scale: 1, x: 0, y: 0 });
  });

  test('a pan stops at the edge of the board and changes nothing the buttons need', () => {
    const view = viewAt(1);
    const state = view.getState();
    view.press(1, 500, 300);
    expect(view.drag(1, 503, 300)).toBe(false);
    expect(view.wasPan).toBe(false);
    expect(view.drag(1, 5000, 5000)).toBe(true);
    expect(view.wasPan).toBe(true);
    expect(view.frame).toMatchObject({ x: 0, y: 0 });
    expect(view.getState()).toBe(state);
  });

  test('a press on the whole board never pans', () => {
    const view = viewAt();
    view.press(1, 100, 100);
    expect(view.drag(1, 400, 400)).toBe(false);
    expect(view.wasPan).toBe(false);
  });

  test('a pinch keeps the point between the fingers in place', () => {
    const view = viewAt(1);
    const under = () => (500 - view.frame.x) / view.frame.scale;
    const before = under();
    view.press(1, 450, 300);
    view.press(2, 550, 300);
    view.drag(1, 400, 300);
    view.drag(2, 600, 300);
    expect(view.frame.scale).toBeCloseTo(3);
    expect(under()).toBeCloseTo(before);
    view.release(1);
    view.release(2);
    expect(view.wasPan).toBe(true);
    view.press(3, 10, 10);
    expect(view.wasPan).toBe(false);
  });
});
