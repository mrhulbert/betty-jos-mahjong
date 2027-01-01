import {
  Fragment, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref,
} from 'react';
import { TURTLE, type Slot, type SlotId } from '../engine/layout';
import { isFree, type Board as Tiles, type Pair } from '../engine/rules';
import { faceOf, type TileId } from '../engine/tiles';
import type { Departure } from '../game/session';
import { tileName, type Theme } from '../themes/theme';
import { CELL_H, CELL_W, DEPTH, SHADOW, TILE_BOX, TileArt, type TileMark } from './Tile';

const BOARD_W = TURTLE.columns * CELL_W + DEPTH + SHADOW;
const BOARD_H = TURTLE.rows * CELL_H + DEPTH + SHADOW;
const LARGEST_UNIT = 1.7;
const MAX_ZOOM = 4;
/** Farther than this and a press is a pan, not a tap. */
const TAP_SLOP = 8;

/** Low to high, and within a layer from the upper left, so nearer edges cover farther ones. */
const DRAW_ORDER = [...TURTLE.slots].sort((a, b) => a.z - b.z || a.x2 + a.y2 - (b.x2 + b.y2) || a.x2 - b.x2);

const LAYERS = [...new Set(DRAW_ORDER.map((slot) => slot.z))].map((z) => DRAW_ORDER.filter((slot) => slot.z === z));

const centre = (slot: Slot) => ({
  x: (slot.x2 / 2) * CELL_W - slot.z * DEPTH,
  y: (slot.y2 / 2) * CELL_H - slot.z * DEPTH,
});

/** The closest candidate, or the closest one in a direction. */
function nearest(from: SlotId, candidates: readonly SlotId[], dx = 0, dy = 0): SlotId | null {
  const start = centre(TURTLE.slots[from]!);
  let winner: SlotId | null = null;
  let lowest = Infinity;
  for (const id of candidates) {
    if (id === from) continue;
    const point = centre(TURTLE.slots[id]!);
    const x = point.x - start.x;
    const y = point.y - start.y;
    const ahead = x * dx + y * dy;
    if ((dx || dy) && ahead <= 1) continue;
    const score = dx || dy ? ahead + 2.2 * Math.abs(x * dy + y * dx) : Math.hypot(x, y);
    if (score < lowest) {
      lowest = score;
      winner = id;
    }
  }
  return winner;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export interface BoardHandle {
  zoomIn: () => void;
  fit: () => void;
}

interface BoardProps {
  ref?: Ref<BoardHandle>;
  theme: Theme;
  labels: boolean;
  tiles: Tiles;
  selected: SlotId | null;
  hint: Pair | null;
  departure: Departure | null;
  highlight: boolean;
  onSelect: (slot: SlotId) => void;
  onZoomChange: (zoomed: boolean) => void;
}

export function Board({ ref, theme, labels, tiles, selected, hint, departure, highlight, onSelect, onZoomChange }: BoardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const view = usePanZoom(viewport, surface, onZoomChange);
  useImperativeHandle(ref, () => ({ zoomIn: view.zoomIn, fit: view.fit }), [view]);

  const free = useMemo(() => TURTLE.slots.filter((s) => isFree(TURTLE, tiles, s.id)).map((s) => s.id), [tiles]);
  const freeSet = useMemo(() => new Set(free), [free]);

  // One tab stop for the whole board; arrows move it among free tiles.
  const [cursor, setCursor] = useState<SlotId>(() => TURTLE.slots.length - 1);
  const tabStop = freeSet.has(cursor) ? cursor : nearest(cursor, free);
  const hadFocus = useRef(false);
  const focusTile = (slot: SlotId | null) => {
    if (slot !== null) surface.current?.querySelector<HTMLElement>(`[data-slot="${slot}"]`)?.focus({ preventScroll: true });
  };

  useEffect(() => {
    // The focused tile may have just left the board. Carry on from its neighbour.
    if (hadFocus.current && document.activeElement === document.body) focusTile(tabStop);
  }, [tiles, tabStop]);

  useEffect(() => {
    if (!hint) return;
    setCursor(hint[0]);
    if (surface.current?.contains(document.activeElement)) focusTile(hint[0]);
  }, [hint]);

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (!arrow || event.ctrlKey || event.metaKey || event.altKey || tabStop === null) return;
    event.preventDefault();
    const next = nearest(tabStop, free, ...arrow);
    if (next === null) return;
    setCursor(next);
    focusTile(next);
  };

  const choose = useCallback(
    (slot: SlotId) => {
      setCursor(slot);
      onSelect(slot);
    },
    [onSelect],
  );

  return (
    <div className="board-viewport" ref={viewport} {...view.handlers}>
      <div
        className={`board-surface${highlight ? ' highlight' : ''}`}
        ref={surface}
        role="group"
        aria-label="Mahjong board. Use the arrow keys to move between free tiles, and Enter or Space to choose one."
        onKeyDown={onKeyDown}
        onFocus={() => (hadFocus.current = true)}
        onBlur={(event) => {
          if (event.relatedTarget) hadFocus.current = false;
        }}
      >
        {/* A whole layer's shadows go down before its tiles, so they fall only on what is beneath. */}
        {LAYERS.map((layer, z) => (
          <Fragment key={z}>
            <div className={`shadows shadows-${z}`} aria-hidden="true">
              {layer.map((slot) => tiles[slot.id] != null && <div key={slot.id} className="tile-shadow" style={shadowPlace(slot)} />)}
            </div>
          {layer.map((slot) => {
            const tile = tiles[slot.id];
            if (tile == null) {
              const leaving = departure?.slots.indexOf(slot.id) ?? -1;
              if (!departure || leaving < 0) return null;
              return <LeavingTile key={`gone-${departure.id}-${slot.id}`} slot={slot} theme={theme} labels={labels} tile={departure.tiles[leaving]!} />;
            }
            const mark: TileMark = selected === slot.id ? 'selected' : hint?.includes(slot.id) ? 'hinted' : null;
            return (
              <BoardTile
                key={slot.id}
                slot={slot}
                theme={theme}
                labels={labels}
                tile={tile}
                free={freeSet.has(slot.id)}
                mark={mark}
                tabStop={tabStop === slot.id}
                onChoose={choose}
              />
            );
          })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** Positions scale with --u, so resizing never redraws a tile. */
function place(slot: Slot) {
  const x = (slot.x2 / 2) * CELL_W - slot.z * DEPTH;
  const y = (slot.y2 / 2) * CELL_H - slot.z * DEPTH;
  return {
    left: `calc(var(--ox) + var(--u) * ${x}px)`,
    top: `calc(var(--oy) + var(--u) * ${y}px)`,
    width: `calc(var(--u) * ${TILE_BOX.w}px)`,
    height: `calc(var(--u) * ${TILE_BOX.h}px)`,
  };
}

/** Where the tile's base touches whatever holds it up. */
function shadowPlace(slot: Slot) {
  const at = place(slot);
  return {
    left: at.left.replace(/\)$/, ` + var(--u) * ${DEPTH}px)`),
    top: at.top.replace(/\)$/, ` + var(--u) * ${DEPTH}px)`),
    width: `calc(var(--u) * ${CELL_W}px)`,
    height: `calc(var(--u) * ${CELL_H}px)`,
  };
}

interface BoardTileProps {
  slot: Slot;
  theme: Theme;
  labels: boolean;
  tile: TileId;
  free: boolean;
  mark: TileMark;
  tabStop: boolean;
  onChoose: (slot: SlotId) => void;
}

const BoardTile = memo(function BoardTile({ slot, theme, labels, tile, free, mark, tabStop, onChoose }: BoardTileProps) {
  const where = `row ${slot.y2 / 2 + 1}, column ${slot.x2 / 2 + 1}, layer ${slot.z + 1}`;
  const state = free ? 'free' : 'blocked';
  return (
    <button
      type="button"
      className={`tile ${state}`}
      style={place(slot)}
      data-slot={slot.id}
      data-tile={tile}
      tabIndex={tabStop ? 0 : -1}
      aria-label={`${tileName(theme, tile)}, ${state}${mark === 'hinted' ? ', hinted' : ''}, ${where}`}
      aria-pressed={mark === 'selected'}
      aria-disabled={!free}
      onClick={() => onChoose(slot.id)}
    >
      <TileArt theme={theme} face={faceOf(tile)} labels={labels} mark={mark} layer={slot.z} />
    </button>
  );
});

const LeavingTile = memo(function LeavingTile({ slot, theme, labels, tile }: { slot: Slot; theme: Theme; labels: boolean; tile: TileId }) {
  return (
    <div className="tile leaving" style={place(slot)} aria-hidden="true">
      <TileArt theme={theme} face={faceOf(tile)} labels={labels} mark="selected" layer={slot.z} />
    </div>
  );
});

/** Fits the board to its space, then lets touch or buttons zoom and pan from there. */
function usePanZoom(
  viewport: React.RefObject<HTMLDivElement | null>,
  surface: React.RefObject<HTMLDivElement | null>,
  onZoomChange: (zoomed: boolean) => void,
) {
  const view = useRef({ scale: 1, x: 0, y: 0 });
  const size = useRef({ w: 0, h: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);
  const panned = useRef(false);
  const settle = useRef(0);

  /** While fingers move, slide and scale the finished picture. Once they rest, it is redrawn sharp. */
  const glide = () => {
    const element = surface.current;
    if (!element) return;
    element.style.willChange = 'transform';
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { element.style.willChange = ''; }, 180);
  };

  const api = useMemo(() => {
    const apply = () => {
      const { w, h } = size.current;
      const v = view.current;
      v.scale = Math.min(MAX_ZOOM, Math.max(1, v.scale));
      v.x = Math.min(0, Math.max(w * (1 - v.scale), v.x));
      v.y = Math.min(0, Math.max(h * (1 - v.scale), v.y));
      const zoomed = v.scale > 1.01;
      if (surface.current) surface.current.style.transform = zoomed ? `translate(${v.x}px, ${v.y}px) scale(${v.scale})` : 'none';
      viewport.current?.classList.toggle('zoomed', zoomed);
      onZoomChange(zoomed);
    };
    const zoomAt = (factor: number, x: number, y: number) => {
      const v = view.current;
      const scale = Math.min(MAX_ZOOM, Math.max(1, v.scale * factor));
      const ratio = scale / v.scale;
      view.current = { scale, x: x - (x - v.x) * ratio, y: y - (y - v.y) * ratio };
      apply();
    };
    return {
      apply,
      zoomAt,
      zoomIn: () => zoomAt(1.5, size.current.w / 2, size.current.h / 2),
      fit: () => {
        view.current = { scale: 1, x: 0, y: 0 };
        apply();
      },
    };
  }, [onZoomChange, surface, viewport]);

  useLayoutEffect(() => {
    const element = viewport.current!;
    const measure = () => {
      const w = element.clientWidth;
      const h = element.clientHeight;
      const before = size.current;
      if (!w || !h || (w === before.w && h === before.h)) return;
      const unit = Math.min(w / BOARD_W, h / BOARD_H, LARGEST_UNIT);
      const style = surface.current!.style;
      style.setProperty('--u', String(unit));
      style.setProperty('--ox', `${(w - BOARD_W * unit) / 2}px`);
      style.setProperty('--oy', `${(h - BOARD_H * unit) / 2}px`);
      if (before.w) {
        view.current.x *= w / before.w;
        view.current.y *= h / before.h;
      }
      size.current = { w, h };
      api.apply();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // Older iPhones zoom the page from these even when touch-action says not to.
    const stop = (event: Event) => event.preventDefault();
    element.addEventListener('gesturestart', stop);
    return () => {
      observer.disconnect();
      element.removeEventListener('gesturestart', stop);
    };
  }, [api, surface, viewport]);

  const middle = () => {
    const points = [...pointers.current.values()];
    const box = viewport.current!.getBoundingClientRect();
    const [a, b] = points;
    if (!a || !b) return null;
    return { x: (a.x + b.x) / 2 - box.left, y: (a.y + b.y) / 2 - box.top, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  const release = (event: PointerEvent) => void pointers.current.delete(event.pointerId);

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (pointers.current.size === 0) {
        travelled.current = 0;
        panned.current = false;
      }
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size > 1) panned.current = true;
    },
    onPointerMove: (event: PointerEvent) => {
      const last = pointers.current.get(event.pointerId);
      if (!last) return;
      const before = middle();
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (before) {
        glide();
        const after = middle()!;
        view.current.x += after.x - before.x;
        view.current.y += after.y - before.y;
        api.zoomAt(after.gap / Math.max(1, before.gap), after.x, after.y);
        return;
      }
      travelled.current += Math.hypot(dx, dy);
      if (view.current.scale <= 1.01 || travelled.current < TAP_SLOP) return;
      if (!panned.current) {
        panned.current = true;
        // Keep the drag alive outside the board. Not before now, or taps would miss their tile.
        viewport.current!.setPointerCapture(event.pointerId);
      }
      glide();
      view.current.x += dx;
      view.current.y += dy;
      api.apply();
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: (event: PointerEvent) => {
      if (!viewport.current!.hasPointerCapture(event.pointerId)) release(event);
    },
    onClickCapture: (event: MouseEvent) => {
      // Keyboard clicks have no travel and always count.
      if (event.detail === 0 || !panned.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  return { ...api, handlers };
}
