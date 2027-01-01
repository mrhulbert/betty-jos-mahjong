import type { Layout, Slot, SlotId } from '../engine/layout';
import { CELL_H, CELL_W, DEPTH, SHADOW, TILE_BOX } from './Tile';

const LARGEST_UNIT = 1.7;
const MAX_ZOOM = 4;
/** Any closer to 1 than this counts as the whole board. */
const WHOLE = 1.01;
/** Farther than this and a press is a pan, not a tap. */
const TAP_SLOP = 8;
/** Room left around a tile that is brought into sight, for its focus ring. */
const MARGIN = 12;

export type Direction = readonly [dx: number, dy: number];
const DIRECTIONS: readonly Direction[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Where a slot's tile is drawn, in tile units. Higher tiles lean up and to the left. */
export const spot = (slot: Slot) => ({
  x: (slot.x2 / 2) * CELL_W - slot.z * DEPTH,
  y: (slot.y2 / 2) * CELL_H - slot.z * DEPTH,
});

/** The box that holds every tile and its shadow, in tile units. A tall stack near the edge leans out past zero. */
export function extent(layout: Layout) {
  const spots = layout.slots.map(spot);
  const x = Math.min(...spots.map((s) => s.x));
  const y = Math.min(...spots.map((s) => s.y));
  return {
    x,
    y,
    w: Math.max(...spots.map((s) => s.x)) - x + CELL_W + DEPTH + SHADOW,
    h: Math.max(...spots.map((s) => s.y)) - y + CELL_H + DEPTH + SHADOW,
  };
}

/** Low to high, and within a layer from the upper left, so nearer edges cover farther ones. */
export function layersOf(layout: Layout): Slot[][] {
  const order = [...layout.slots].sort((a, b) => a.x2 + a.y2 - (b.x2 + b.y2) || a.x2 - b.x2);
  const heights = [...new Set(layout.slots.map((slot) => slot.z))].sort((a, b) => a - b);
  return heights.map((z) => order.filter((slot) => slot.z === z));
}

/** What the buttons and the tab stop need. A new object only when one of these changes, never for each step of a pan. */
export interface BoardViewState {
  cursor: SlotId;
  canZoomIn: boolean;
  /** Zoomed in, so Fit Board has something to do. */
  zoomed: boolean;
}

/**
 * Where the player is looking: the zoom, the position, and the cursor the
 * keyboard moves among free tiles. It knows nothing of the page or the rules.
 * Points and sizes are pixels from the upper left of the space the board fills.
 * It outlives the drawn board, so a pause comes back to the same place. Each layout has a view of its own.
 */
export class BoardView {
  private state: BoardViewState;
  private readonly box: ReturnType<typeof extent>;
  private listeners = new Set<() => void>();
  private w = 0;
  private h = 0;
  private scale = 1;
  private x = 0;
  private y = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private travelled = 0;
  private panned = false;

  constructor(private readonly layout: Layout) {
    this.state = { cursor: layout.slots.length - 1, canZoomIn: true, zoomed: false };
    this.box = extent(layout);
  }

  readonly getState = () => this.state;
  /** Hears every movement, including each step of a pan. */
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** How to draw the board: the size of a tile unit, the board's corner before zooming, then the zoom itself. */
  get frame() {
    const { box } = this;
    const unit = Math.min(this.w / box.w, this.h / box.h, LARGEST_UNIT);
    return {
      unit,
      left: (this.w - box.w * unit) / 2 - box.x * unit,
      top: (this.h - box.h * unit) / 2 - box.y * unit,
      scale: this.scale,
      x: this.x,
      y: this.y,
    };
  }

  resize(w: number, h: number) {
    if (!w || !h || (w === this.w && h === this.h)) return;
    if (this.w) {
      this.x *= w / this.w;
      this.y *= h / this.h;
    }
    this.w = w;
    this.h = h;
    this.settle();
  }

  zoomIn() {
    this.zoomAt(1.5, this.w / 2, this.h / 2);
    this.settle();
  }

  /** The whole board again. */
  fit() {
    this.scale = 1;
    this.settle();
  }

  /** Brings every one of these tiles fully into sight. Moves no farther than it must, and zooms out only if they cannot all fit. */
  show(slots: readonly SlotId[]) {
    if (!this.w || !slots.length || this.scale <= WHOLE) return;
    const { unit, left, top } = this.frame;
    const spots = slots.map((id) => spot(this.layout.slots[id]!));
    const x0 = left + unit * Math.min(...spots.map((s) => s.x));
    const y0 = top + unit * Math.min(...spots.map((s) => s.y));
    const x1 = left + unit * (Math.max(...spots.map((s) => s.x)) + TILE_BOX.w);
    const y1 = top + unit * (Math.max(...spots.map((s) => s.y)) + TILE_BOX.h);
    const fits = Math.max(1, Math.min((this.w - 2 * MARGIN) / (x1 - x0), (this.h - 2 * MARGIN) / (y1 - y0)));
    if (fits < this.scale) this.zoomAt(fits / this.scale, this.w / 2, this.h / 2);
    this.x = slide(this.x, x0 * this.scale, x1 * this.scale, this.w);
    this.y = slide(this.y, y0 * this.scale, y1 * this.scale, this.h);
    this.settle();
  }

  // The cursor

  /** The one tile that Tab reaches: the cursor, or the nearest free tile once the cursor's has gone. */
  tabStop(free: readonly SlotId[]): SlotId | null {
    const { cursor } = this.state;
    return free.includes(cursor) ? cursor : nearest(this.layout, cursor, free);
  }

  moveTo(slot: SlotId) {
    this.update({ cursor: slot });
  }

  /** Moves the cursor one tile over and into sight. null if there is nothing that way. */
  step(direction: Direction, free: readonly SlotId[]): SlotId | null {
    const from = this.tabStop(free);
    const next = from === null ? null : stepsAmong(this.layout, free).get(from)![directionIndex(direction)]!;
    if (next === null) return null;
    this.moveTo(next);
    this.show([next]);
    return next;
  }

  // Fingers and the mouse

  press(id: number, x: number, y: number) {
    if (this.pointers.size === 0) {
      this.travelled = 0;
      this.panned = false;
    }
    this.pointers.set(id, { x, y });
    if (this.pointers.size > 1) this.panned = true;
  }

  /** True if the board moved. */
  drag(id: number, x: number, y: number): boolean {
    const last = this.pointers.get(id);
    if (!last) return false;
    const before = this.pinch();
    this.pointers.set(id, { x, y });
    if (before) {
      const after = this.pinch()!;
      this.x += after.x - before.x;
      this.y += after.y - before.y;
      this.zoomAt(after.gap / Math.max(1, before.gap), after.x, after.y);
    } else {
      this.travelled += Math.hypot(x - last.x, y - last.y);
      if (!this.state.zoomed || this.travelled < TAP_SLOP) return false;
      this.panned = true;
      this.x += x - last.x;
      this.y += y - last.y;
    }
    this.settle();
    return true;
  }

  release(id: number) {
    this.pointers.delete(id);
  }

  /** The board has left the page, and a finger still down on it will not be heard from again. */
  releaseAll() {
    this.pointers.clear();
  }

  /** Whether the latest press moved the board, so it must not choose a tile as well. */
  get wasPan() {
    return this.panned;
  }

  private pinch() {
    const [a, b] = [...this.pointers.values()];
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) } : null;
  }

  /** Zooms while the given point stays where it is. */
  private zoomAt(factor: number, x: number, y: number) {
    const scale = Math.min(MAX_ZOOM, Math.max(1, this.scale * factor));
    const ratio = scale / this.scale;
    this.scale = scale;
    this.x = x - (x - this.x) * ratio;
    this.y = y - (y - this.y) * ratio;
  }

  /** Keeps the board's edges outside the space it fills, then tells everyone. */
  private settle() {
    this.x = Math.min(0, Math.max(this.w * (1 - this.scale), this.x));
    this.y = Math.min(0, Math.max(this.h * (1 - this.scale), this.y));
    this.update({ zoomed: this.scale > WHOLE, canZoomIn: this.scale < MAX_ZOOM });
  }

  private update(patch: Partial<BoardViewState>) {
    const next = { ...this.state, ...patch };
    const same = next.cursor === this.state.cursor && next.zoomed === this.state.zoomed && next.canZoomIn === this.state.canZoomIn;
    if (!same) this.state = next;
    this.listeners.forEach((listener) => listener());
  }
}

/** The smallest move that puts a span inside the space. None if it is already there. */
function slide(at: number, start: number, end: number, space: number) {
  if (at + start >= 0 && at + end <= space) return at;
  return at + start < 0 ? MARGIN - start : space - MARGIN - end;
}

const directionIndex = ([dx, dy]: Direction) => DIRECTIONS.findIndex(([x, y]) => x === dx && y === dy);

/** How far a tile is in a direction, with a heavy price for straying sideways. null if it is not that way at all. */
function cost(layout: Layout, from: SlotId, to: SlotId, [dx, dy]: Direction): number | null {
  const a = spot(layout.slots[from]!);
  const b = spot(layout.slots[to]!);
  const ahead = (b.x - a.x) * dx + (b.y - a.y) * dy;
  return ahead <= 1 ? null : ahead + 2.2 * Math.abs((b.x - a.x) * dy + (b.y - a.y) * dx);
}

function lowest(from: SlotId, candidates: readonly SlotId[], price: (to: SlotId) => number | null): SlotId | null {
  let winner: SlotId | null = null;
  let best = Infinity;
  for (const id of candidates) {
    const value = id === from ? null : price(id);
    if (value !== null && value < best) {
      best = value;
      winner = id;
    }
  }
  return winner;
}

const nearest = (layout: Layout, from: SlotId, candidates: readonly SlotId[]) =>
  lowest(from, candidates, (to) => {
    const a = spot(layout.slots[from]!);
    const b = spot(layout.slots[to]!);
    return Math.hypot(b.x - a.x, b.y - a.y);
  });

/** For each free tile, where each of DIRECTIONS leads. */
type Steps = Map<SlotId, (SlotId | null)[]>;

let latest: { layout: Layout; free: readonly SlotId[]; steps: Steps } | null = null;

/**
 * An arrow goes to the closest free tile that way. On about one board in forty that
 * leaves a tile no arrow leads to, so a few arrows are turned toward it instead.
 */
function stepsAmong(layout: Layout, free: readonly SlotId[]): Steps {
  if (latest?.layout === layout && latest.free === free) return latest.steps;
  const steps: Steps = new Map(free.map((from) => [from, DIRECTIONS.map((way) => lowest(from, free, (to) => cost(layout, from, to, way)))]));
  for (let missed = firstMissed(steps); missed !== null; missed = firstMissed(steps)) {
    if (!turnToward(layout, steps, missed)) break;
  }
  latest = { layout, free, steps };
  return steps;
}

function reachedFrom(steps: Steps, start: SlotId): Set<SlotId> {
  const seen = new Set([start]);
  // A Set visits what is added while it is being read.
  for (const from of seen) for (const to of steps.get(from)!) if (to !== null) seen.add(to);
  return seen;
}

const reach = (steps: Steps) => [...steps.keys()].map((start) => reachedFrom(steps, start));

function firstMissed(steps: Steps): SlotId | null {
  for (const seen of reach(steps)) for (const id of steps.keys()) if (!seen.has(id)) return id;
  return null;
}

/** Turns the arrow that strays least, without cutting off any tile that could be reached before. */
function turnToward(layout: Layout, steps: Steps, target: SlotId): boolean {
  const before = reach(steps);
  const total = before.reduce((sum, seen) => sum + seen.size, 0);
  const turns = [...steps.keys()]
    .filter((from) => from !== target)
    .flatMap((from) => DIRECTIONS.map((way, arrow) => ({ from, arrow, price: cost(layout, from, target, way) })))
    // An arrow that leads the wrong way is the last resort, and only where it led nowhere.
    .filter(({ from, arrow, price }) => price !== null || steps.get(from)![arrow] === null)
    .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || 0);
  for (const { from, arrow } of turns) {
    const arrows = steps.get(from)!;
    const old = arrows[arrow]!;
    arrows[arrow] = target;
    const after = reach(steps);
    const kept = before.every((seen, i) => [...seen].every((id) => after[i]!.has(id)));
    if (kept && after.reduce((sum, seen) => sum + seen.size, 0) > total) return true;
    arrows[arrow] = old;
  }
  return false;
}
