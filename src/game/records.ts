import { dayNumber, type DateKey } from './dates';
import type { LayoutId } from '../engine/layouts';
import { isAssisted, type Assistance, type Game, type Mode, type RegularMode } from './game';

/**
 * One line in the ledger per started attempt, keyed by the attempt's own id.
 * Statistics are always worked out from the ledger, so saving the same result
 * twice can never count twice.
 */
export interface AttemptRecord extends Assistance {
  id: string;
  /** Order in which attempts began. */
  seq: number;
  mode: Mode;
  date: DateKey | null;
  layout: LayoutId;
  status: 'active' | 'won' | 'abandoned';
  elapsedMs: number;
  pairsMatched: number;
  /** The player's local date when the board was cleared. */
  finishedOn: DateKey | null;
}

export type Ledger = Readonly<Record<string, AttemptRecord>>;

export function recordFor(game: Game, seq: number, today: DateKey, previous?: AttemptRecord): AttemptRecord {
  return {
    id: game.id,
    seq,
    mode: game.mode,
    date: game.date,
    layout: game.layout,
    status: game.won ? 'won' : 'active',
    elapsedMs: game.elapsedMs,
    pairsMatched: game.pairsMatched,
    hints: game.hints,
    undos: game.undos,
    shuffles: game.shuffles,
    finishedOn: game.won ? (previous?.finishedOn ?? today) : null,
  };
}

const inOrder = (ledger: Ledger) => Object.values(ledger).sort((a, b) => a.seq - b.seq);
const best = (wins: readonly AttemptRecord[]) => (wins.length ? Math.min(...wins.map((w) => w.elapsedMs)) : null);

export interface RegularStats {
  starts: number;
  wins: number;
  winRate: number | null;
  bestMs: number | null;
  bestUnassistedMs: number | null;
  meanWinMs: number | null;
  totalMs: number;
  currentStreak: number;
  longestStreak: number;
  pairsMatched: number;
}

/** Each layout keeps its own records, because one can be quicker to clear than another. */
export function regularStats(ledger: Ledger, layout: LayoutId, mode: RegularMode): RegularStats {
  const attempts = inOrder(ledger).filter((r) => r.mode === mode && r.layout === layout);
  const wins = attempts.filter((r) => r.status === 'won');
  let streak = 0;
  let longest = 0;
  for (const attempt of attempts) {
    if (attempt.status === 'won') longest = Math.max(longest, ++streak);
    else if (attempt.status === 'abandoned') streak = 0;
  }
  const sum = (items: readonly AttemptRecord[], pick: (r: AttemptRecord) => number) =>
    items.reduce((total, item) => total + pick(item), 0);
  return {
    starts: attempts.length,
    wins: wins.length,
    winRate: attempts.length ? wins.length / attempts.length : null,
    bestMs: best(wins),
    bestUnassistedMs: best(wins.filter((w) => !isAssisted(w))),
    meanWinMs: wins.length ? sum(wins, (w) => w.elapsedMs) / wins.length : null,
    totalMs: sum(attempts, (r) => r.elapsedMs),
    currentStreak: streak,
    longestStreak: longest,
    pairsMatched: sum(attempts, (r) => r.pairsMatched),
  };
}

/** The first win for each date. Later wins on the same date are practice. */
export function dailyResults(ledger: Ledger): Map<DateKey, AttemptRecord> {
  const results = new Map<DateKey, AttemptRecord>();
  for (const record of inOrder(ledger)) {
    if (record.date !== null && record.status === 'won' && !results.has(record.date)) results.set(record.date, record);
  }
  return results;
}

export interface DailyStats {
  completed: number;
  currentStreak: number;
  longestStreak: number;
  bestMs: number | null;
  bestUnassistedMs: number | null;
}

export function dailyStats(ledger: Ledger, today: DateKey): DailyStats {
  const results = [...dailyResults(ledger).values()];
  const days = results
    .filter((r) => r.finishedOn === r.date)
    .map((r) => dayNumber(r.date!))
    .sort((a, b) => a - b);
  const now = dayNumber(today);
  let run = 0;
  let longest = 0;
  let current = 0;
  days.forEach((day, i) => {
    run = i > 0 && days[i - 1] === day - 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    if (day === now || day === now - 1) current = run;
  });
  return {
    completed: results.length,
    currentStreak: current,
    longestStreak: longest,
    bestMs: best(results),
    bestUnassistedMs: best(results.filter((r) => !isAssisted(r))),
  };
}

/**
 * True when this win beats an earlier one in the same mode, on the same
 * layout and in the same assistance category. A first finish, a tie or a daily replay never counts.
 */
export function isPersonalBest(ledger: Ledger, win: AttemptRecord): boolean {
  const field = win.mode === 'daily' ? [...dailyResults(ledger).values()] : Object.values(ledger);
  if (win.mode === 'daily' && !field.some((r) => r.id === win.id)) return false;
  const previous = best(
    field.filter(
      (r) => r.id !== win.id && r.status === 'won' && r.mode === win.mode && r.layout === win.layout && isAssisted(r) === isAssisted(win),
    ),
  );
  return previous !== null && win.elapsedMs < previous;
}
