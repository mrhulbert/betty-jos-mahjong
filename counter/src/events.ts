/** In the order the page lists them. Classic is stored as solvable, its name before there were levels. */
export const MODES = ['relaxed', 'solvable', 'challenging', 'random', 'daily'] as const;
export type Mode = (typeof MODES)[number];

/** Everything the game ever sends. Nothing in it says who is playing. */
export type PlayEvent =
  | { event: 'visit' }
  | { event: 'start'; mode: Mode }
  | { event: 'win'; mode: Mode; ms: number; helped: boolean };

/** Nobody clears 72 pairs faster than this, and a longer clock is not a real game. */
const SHORTEST_WIN = 20_000;
const LONGEST_WIN = 100 * 3_600_000;

export function readEvent(text: string): PlayEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { event, mode, ms, helped } = value as Record<string, unknown>;
  if (event === 'visit') return { event };
  const known = MODES.find((m) => m === mode);
  if (!known) return null;
  if (event === 'start') return { event, mode: known };
  if (event !== 'win' || typeof helped !== 'boolean') return null;
  if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < SHORTEST_WIN || ms > LONGEST_WIN) return null;
  return { event, mode: known, ms, helped };
}
