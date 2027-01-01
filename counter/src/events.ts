/** In the order the page lists them. Classic is stored as solvable, its name before there were levels. */
export const MODES = ['relaxed', 'solvable', 'challenging', 'random', 'daily'] as const;
export type Mode = (typeof MODES)[number];

/** Whole days since this browser last opened the game. Anything past LONG_AGO is sent as LONG_AGO. */
export type Away = number | 'new';
export const LONG_AGO = 31;

/**
 * Everything the game ever sends. Nothing in it says who is playing. "mine" marks the
 * owner's own devices, and is missing from copies of the game older than that.
 */
export type PlayEvent = { mine?: boolean } & (
  | { event: 'visit'; away?: Away }
  | { event: 'start'; mode: Mode }
  | { event: 'win'; mode: Mode; ms: number; helped: boolean }
  /** This device was counted as another player, and is really the owner's. */
  | { event: 'claim' }
);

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
  const { event, mode, ms, helped, mine, away } = value as Record<string, unknown>;
  if (mine !== undefined && typeof mine !== 'boolean') return null;
  const whose = mine === undefined ? {} : { mine };
  if (event === 'claim') return { event, mine: true };
  if (event === 'visit') {
    if (away === undefined) return { event, ...whose };
    const days = typeof away === 'number' && Number.isInteger(away) && away >= 0 && away <= LONG_AGO;
    return days || away === 'new' ? { event, ...whose, away } : null;
  }
  const known = MODES.find((m) => m === mode);
  if (!known) return null;
  if (event === 'start') return { event, ...whose, mode: known };
  if (event !== 'win' || typeof helped !== 'boolean') return null;
  if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < SHORTEST_WIN || ms > LONGEST_WIN) return null;
  return { event, ...whose, mode: known, ms, helped };
}
