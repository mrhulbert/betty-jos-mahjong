import type { Assistance } from '../game/game';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "1 hint and 2 undos". Empty when no help was used. */
export function helpUsed({ hints, undos, shuffles }: Assistance): string {
  const parts = [hints && count(hints, 'hint'), undos && count(undos, 'undo'), shuffles && count(shuffles, 'shuffle')].filter(Boolean);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

export const tileCount = (n: number) => count(n, 'tile');
export const matchCount = (n: number) => count(n, 'match', 'matches');
