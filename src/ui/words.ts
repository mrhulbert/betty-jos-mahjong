import type { LayoutId } from '../engine/layouts';
import type { Assistance, Mode, Size } from '../game/game';
import type { Material, Table } from '../storage/schema';

/** What players call each kind of game. */
export const MODE_NAMES: Readonly<Record<Mode, string>> = {
  relaxed: 'Relaxed', solvable: 'Classic', challenging: 'Challenging', random: 'Random', daily: 'Daily Game',
};

export const LAYOUT_NAMES: Readonly<Record<LayoutId, string>> = {
  turtle: 'Turtle', pyramid: 'Pyramid', fortress: 'Fortress', butterfly: 'Butterfly', 'great-turtle': 'Great Turtle', 'great-pyramid': 'Great Pyramid',
};

export const SIZE_NAMES: Readonly<Record<Size, string>> = { regular: 'Regular Game', large: 'Big Game' };

export const MATERIAL_NAMES: Readonly<Record<Material, string>> = { ivory: 'Ivory', oak: 'Oak', walnut: 'Walnut' };

export const TABLE_NAMES: Readonly<Record<Table, string>> = {
  emerald: 'Emerald', navy: 'Navy', burgundy: 'Burgundy', charcoal: 'Charcoal',
};

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "1 hint and 2 undos". Empty when no help was used. */
export function helpUsed({ hints, undos, shuffles }: Assistance): string {
  const parts = [hints && count(hints, 'hint'), undos && count(undos, 'undo'), shuffles && count(shuffles, 'shuffle')].filter(Boolean);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

export const tileCount = (n: number) => count(n, 'tile');
export const matchCount = (n: number) => count(n, 'match', 'matches');
