import {
  Fragment, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useSyncExternalStore,
  type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref, type RefObject,
} from 'react';
import type { Layout, Slot, SlotId } from '../engine/layout';
import { freeSlots, type Board as Tiles, type Pair } from '../engine/rules';
import { faceOf, type TileId } from '../engine/tiles';
import type { Departure } from '../game/session';
import type { Material } from '../storage/schema';
import { tileName, type Theme } from '../themes/theme';
import { layersOf, spot, type BoardView, type Direction } from './boardView';
import { CELL_H, CELL_W, DEPTH, TILE_BOX, TileArt, type TileMark } from './Tile';

const ARROWS: Record<string, Direction> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export interface BoardHandle {
  /** Puts the keyboard back on the cursor without moving the board. */
  focus: () => void;
}

interface BoardProps {
  ref?: Ref<BoardHandle>;
  layout: Layout;
  /** Made for the same layout. */
  view: BoardView;
  theme: Theme;
  material: Material;
  labels: boolean;
  names: boolean;
  tiles: Tiles;
  selected: SlotId | null;
  hint: Pair | null;
  departure: Departure | null;
  highlight: boolean;
  onSelect: (slot: SlotId) => void;
}

export function Board({ ref, layout, view, theme, material, labels, names, tiles, selected, hint, departure, highlight, onSelect }: BoardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const handlers = useBoardView(view, viewport, surface);

  const layers = useMemo(() => layersOf(layout), [layout]);
  const tall = layers.length > 5;
  const free = useMemo(() => freeSlots(layout, tiles), [layout, tiles]);
  const freeSet = useMemo(() => new Set(free), [free]);

  // One tab stop for the whole board; arrows move it among free tiles.
  useSyncExternalStore(view.subscribe, view.getState, view.getState);
  const tabStop = view.tabStop(free);
  const hadFocus = useRef(false);
  const focusTile = (slot: SlotId | null) => {
    if (slot !== null) surface.current?.querySelector<HTMLElement>(`[data-slot="${slot}"]`)?.focus({ preventScroll: true });
  };
  const holdStill = useRef(false);
  useImperativeHandle(ref, () => ({
    focus: () => {
      holdStill.current = true;
      focusTile(tabStop);
      holdStill.current = false;
    },
  }), [tabStop]);

  useEffect(() => {
    // The focused tile may have just left the board. Carry on from its neighbour.
    if (hadFocus.current && document.activeElement === document.body) focusTile(tabStop);
  }, [tiles, tabStop]);

  useEffect(() => {
    if (hint && surface.current?.contains(document.activeElement)) focusTile(hint[0]);
  }, [hint]);

  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (!arrow || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    focusTile(view.step(arrow, free));
  };

  const choose = useCallback(
    (slot: SlotId) => {
      view.moveTo(slot);
      onSelect(slot);
    },
    [onSelect, view],
  );

  return (
    <div className="board-viewport" ref={viewport} {...handlers}>
      <div
        className={`board-surface${highlight ? ' highlight' : ''}`}
        ref={surface}
        role="group"
        aria-label="Mahjong board. Use the arrow keys to move between free tiles, and Enter or Space to choose one."
        onKeyDown={onKeyDown}
        onFocus={(event: FocusEvent<HTMLElement>) => {
          hadFocus.current = true;
          // Tab can arrive at a tile that was panned out of sight. A tap is already looking at its tile.
          if (!holdStill.current && event.target.matches(':focus-visible')) view.show([Number(event.target.dataset.slot)]);
        }}
        onBlur={(event) => {
          if (event.relatedTarget) hadFocus.current = false;
        }}
      >
        {/* A whole layer's shadows go down before its tiles, so they fall only on what is beneath. */}
        {layers.map((layer, z) => (
          <Fragment key={z}>
            <div className={`shadows shadows-${z}`} aria-hidden="true">
              {layer.map((slot) => tiles[slot.id] != null && <div key={slot.id} className="tile-shadow" style={shadowPlace(slot)} />)}
            </div>
          {layer.map((slot) => {
            const tile = tiles[slot.id];
            if (tile == null) {
              const leaving = departure?.slots.indexOf(slot.id) ?? -1;
              if (!departure || leaving < 0) return null;
              return <LeavingTile key={`gone-${departure.id}-${slot.id}`} slot={slot} theme={theme} material={material} labels={labels} names={names} tall={tall} tile={departure.tiles[leaving]!} />;
            }
            const mark: TileMark = selected === slot.id ? 'selected' : hint?.includes(slot.id) ? 'hinted' : null;
            return (
              <BoardTile
                key={slot.id}
                slot={slot}
                theme={theme}
                material={material}
                labels={labels}
                names={names}
                tall={tall}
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
  const { x, y } = spot(slot);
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
  material: Material;
  labels: boolean;
  names: boolean;
  tall: boolean;
  tile: TileId;
  free: boolean;
  mark: TileMark;
  tabStop: boolean;
  onChoose: (slot: SlotId) => void;
}

const BoardTile = memo(function BoardTile({ slot, theme, material, labels, names, tall, tile, free, mark, tabStop, onChoose }: BoardTileProps) {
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
      <TileArt theme={theme} material={material} face={faceOf(tile)} labels={labels} names={names} mark={mark} layer={slot.z} tall={tall} />
    </button>
  );
});

const LeavingTile = memo(function LeavingTile({ slot, theme, material, labels, names, tall, tile }: { slot: Slot; theme: Theme; material: Material; labels: boolean; names: boolean; tall: boolean; tile: TileId }) {
  return (
    <div className="tile leaving" style={place(slot)} aria-hidden="true">
      <TileArt theme={theme} material={material} face={faceOf(tile)} labels={labels} names={names} mark="selected" layer={slot.z} tall={tall} />
    </div>
  );
});

/** Joins the view to the page: measures, passes on what fingers do, and draws the result. */
function useBoardView(view: BoardView, viewport: RefObject<HTMLDivElement | null>, surface: RefObject<HTMLDivElement | null>) {
  const settle = useRef(0);

  /** While fingers move, slide and scale the finished picture. Once they rest, it is redrawn sharp. */
  const glide = () => {
    const element = surface.current;
    if (!element) return;
    element.style.willChange = 'transform';
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { element.style.willChange = ''; }, 180);
  };

  useLayoutEffect(() => {
    const element = viewport.current!;
    const { style } = surface.current!;
    const draw = () => {
      const { unit, left, top, scale, x, y } = view.frame;
      const { zoomed } = view.getState();
      style.setProperty('--u', String(unit));
      style.setProperty('--ox', `${left}px`);
      style.setProperty('--oy', `${top}px`);
      style.transform = zoomed ? `translate(${x}px, ${y}px) scale(${scale})` : 'none';
      element.classList.toggle('zoomed', zoomed);
    };
    const measure = () => view.resize(element.clientWidth, element.clientHeight);
    const unsubscribe = view.subscribe(draw);
    measure();
    draw();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // Older iPhones zoom the page from these even when touch-action says not to.
    const stop = (event: Event) => event.preventDefault();
    element.addEventListener('gesturestart', stop);
    return () => {
      unsubscribe();
      view.releaseAll();
      observer.disconnect();
      element.removeEventListener('gesturestart', stop);
    };
  }, [view, surface, viewport]);

  const at = (event: PointerEvent) => {
    const box = viewport.current!.getBoundingClientRect();
    return [event.pointerId, event.clientX - box.left, event.clientY - box.top] as const;
  };
  const release = (event: PointerEvent) => view.release(event.pointerId);

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button === 0) view.press(...at(event));
    },
    onPointerMove: (event: PointerEvent) => {
      if (!view.drag(...at(event))) return;
      glide();
      // Keep the drag alive outside the board. Not before it moves, or taps would miss their tile.
      if (!viewport.current!.hasPointerCapture(event.pointerId)) viewport.current!.setPointerCapture(event.pointerId);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: (event: PointerEvent) => {
      if (!viewport.current!.hasPointerCapture(event.pointerId)) release(event);
    },
    onClickCapture: (event: MouseEvent) => {
      // Keyboard clicks have no travel and always count.
      if (event.detail === 0 || !view.wasPan) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
