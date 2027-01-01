import type { Layout, SlotId } from './layout';
import { matchGroup, tilesMatch, type TileId } from './tiles';

/** One entry per slot. null is an empty slot. */
export type Board = readonly (TileId | null)[];
export type Pair = readonly [SlotId, SlotId];

export function isFree(layout: Layout, board: Board, slot: SlotId): boolean {
  if (board[slot] == null) return false;
  const empty = (other: SlotId) => board[other] == null;
  return layout.above[slot]!.every(empty) && (layout.left[slot]!.every(empty) || layout.right[slot]!.every(empty));
}

export function freeSlots(layout: Layout, board: Board): SlotId[] {
  return layout.slots.filter((slot) => isFree(layout, board, slot.id)).map((slot) => slot.id);
}

/** Both tiles must be free before either one leaves. */
export function isLegalPair(layout: Layout, board: Board, a: SlotId, b: SlotId): boolean {
  if (a === b || !isFree(layout, board, a) || !isFree(layout, board, b)) return false;
  return tilesMatch(board[a]!, board[b]!);
}

/** Every legal pair, in a stable order that hints can cycle through. */
export function legalPairs(layout: Layout, board: Board): Pair[] {
  const free = freeSlots(layout, board);
  const pairs: Pair[] = [];
  free.forEach((a, i) => {
    const group = matchGroup(board[a]!);
    for (const b of free.slice(i + 1)) if (matchGroup(board[b]!) === group) pairs.push([a, b]);
  });
  return pairs;
}

export function removePair(board: Board, a: SlotId, b: SlotId): Board {
  return board.map((tile, slot) => (slot === a || slot === b ? null : tile));
}

export function tilesLeft(board: Board): number {
  return board.reduce<number>((count, tile) => (tile == null ? count : count + 1), 0);
}
