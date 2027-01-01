import { describe, expect, it } from 'vitest';
import { addDays, dayNumber, daysInMonth, formatDuration, isDateKey, localDate, weekday } from '../src/game/dates';
import { ABOUT, CLEARED_LINES, nextLine } from '../src/game/messages';
import { dailyStats, isPersonalBest, regularStats, type AttemptRecord, type Ledger } from '../src/game/records';

let seq = 0;
const record = (patch: Partial<AttemptRecord>): AttemptRecord => {
  seq++;
  return {
    id: `r${seq}`, seq, mode: 'solvable', date: null, layout: 'turtle', status: 'won', elapsedMs: 60_000, pairsMatched: 72,
    hints: 0, undos: 0, shuffles: 0, finishedOn: '2027-01-01', ...patch,
  };
};
const ledger = (...records: AttemptRecord[]): Ledger => Object.fromEntries(records.map((r) => [r.id, r]));
const daily = (date: string, patch: Partial<AttemptRecord> = {}) => record({ mode: 'daily', date, finishedOn: date, ...patch });
const lost = { status: 'abandoned', finishedOn: null } as const;

describe('regular statistics', () => {
  it('shows nothing to divide before the first start', () => {
    expect(regularStats({}, 'turtle', 'random')).toMatchObject({ starts: 0, winRate: null, bestMs: null, meanWinMs: null });
  });
  it('works each mode out separately', () => {
    const all = ledger(
      record({ elapsedMs: 100 }), record({ elapsedMs: 50, hints: 1 }), record({ ...lost, elapsedMs: 10, pairsMatched: 4 }),
      record({ elapsedMs: 90 }), record({ status: 'active', finishedOn: null, elapsedMs: 5, pairsMatched: 2 }),
      record({ mode: 'random', elapsedMs: 1 }),
    );
    expect(regularStats(all, 'turtle', 'solvable')).toEqual({
      starts: 5, wins: 3, winRate: 0.6, bestMs: 50, bestUnassistedMs: 90, meanWinMs: 80, totalMs: 255,
      currentStreak: 1, longestStreak: 2, pairsMatched: 222,
    });
    expect(regularStats(all, 'turtle', 'random')).toMatchObject({ starts: 1, wins: 1, currentStreak: 1 });
  });
});

describe('layouts', () => {
  it('keep their own statistics, streaks and best times', () => {
    const turtle = record({ elapsedMs: 50 });
    const lostPyramid = record({ ...lost, layout: 'pyramid' });
    const pyramid = record({ elapsedMs: 100, layout: 'pyramid' });
    const faster = record({ elapsedMs: 90, layout: 'pyramid' });
    const all = ledger(turtle, lostPyramid, pyramid, faster);
    expect(regularStats(all, 'turtle', 'solvable')).toMatchObject({ starts: 1, wins: 1, bestMs: 50, currentStreak: 1 });
    expect(regularStats(all, 'pyramid', 'solvable')).toMatchObject({ starts: 3, wins: 2, bestMs: 90, currentStreak: 2 });
    expect(regularStats(all, 'butterfly', 'solvable').starts).toBe(0);
    expect(isPersonalBest(ledger(turtle, pyramid), pyramid)).toBe(false);
    expect(isPersonalBest(all, faster)).toBe(true);
  });
});

describe('personal bests', () => {
  it('needs a strictly faster time in the same category', () => {
    const first = record({ elapsedMs: 100 });
    expect(isPersonalBest(ledger(first), first)).toBe(false);
    const tie = record({ elapsedMs: 100 });
    expect(isPersonalBest(ledger(first, tie), tie)).toBe(false);
    const helped = record({ elapsedMs: 10, undos: 1 });
    expect(isPersonalBest(ledger(first, helped), helped)).toBe(false);
    const random = record({ elapsedMs: 10, mode: 'random' });
    expect(isPersonalBest(ledger(first, random), random)).toBe(false);
    const faster = record({ elapsedMs: 99 });
    expect(isPersonalBest(ledger(first, tie, helped, random, faster), faster)).toBe(true);
  });
  it('ignores daily replays', () => {
    const slow = daily('2027-01-01', { elapsedMs: 100 });
    const replay = daily('2027-01-01', { elapsedMs: 5 });
    const next = daily('2027-01-02', { elapsedMs: 50 });
    expect(isPersonalBest(ledger(slow, replay), replay)).toBe(false);
    expect(isPersonalBest(ledger(slow, replay, next), next)).toBe(true);
  });
});

describe('daily streaks', () => {
  it('stays alive through today, and ends after a missed day', () => {
    const all = ledger(daily('2027-03-12'), daily('2027-03-13'), daily('2027-03-14'));
    expect(dailyStats(all, '2027-03-14').currentStreak).toBe(3);
    expect(dailyStats(all, '2027-03-15').currentStreak).toBe(3);
    expect(dailyStats(all, '2027-03-16')).toMatchObject({ currentStreak: 0, longestStreak: 3 });
  });
  it('is not repaired by a late win', () => {
    const all = ledger(daily('2027-01-01'), daily('2027-01-03'), daily('2027-01-02', { finishedOn: '2027-01-03' }));
    expect(dailyStats(all, '2027-01-03')).toMatchObject({ completed: 3, currentStreak: 1, longestStreak: 1 });
  });
  it('crosses leap day and the new year', () => {
    const all = ledger(daily('2028-02-28'), daily('2028-02-29'), daily('2028-03-01'), daily('2027-12-31'), daily('2028-01-01'));
    expect(dailyStats(all, '2028-03-01')).toMatchObject({ currentStreak: 3, longestStreak: 3 });
  });
});

describe('dates', () => {
  it('counts calendar days across daylight saving changes', () => {
    for (const day of ['2027-03-13', '2027-03-14', '2027-11-06', '2027-11-07', '2028-02-28']) {
      expect(dayNumber(addDays(day, 1)) - dayNumber(day)).toBe(1);
    }
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(weekday('2027-01-01')).toBe(5);
    expect(weekday('1969-12-31')).toBe(3);
  });
  it('uses the local date in every time zone', () => {
    const before = process.env.TZ;
    const moment = Date.UTC(2027, 0, 1, 2, 0, 0);
    const seen = ['America/Los_Angeles', 'Asia/Tokyo', 'Pacific/Kiritimati'].map((zone) => {
      process.env.TZ = zone;
      return localDate(new Date(moment));
    });
    process.env.TZ = 'America/New_York';
    expect(localDate(new Date(2027, 2, 14, 23, 59, 59))).toBe('2027-03-14');
    expect(localDate(new Date(2027, 2, 15, 0, 0, 0))).toBe('2027-03-15');
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
    expect(seen).toEqual(['2026-12-31', '2027-01-01', '2027-01-01']);
  });
  it('accepts real dates only', () => {
    expect(['2028-02-29', '2027-02-29', '2027-13-01', '2027-1-1', 5].map(isDateKey)).toEqual([true, false, false, false, false]);
    expect([0, 247_999, 3_847_000].map(formatDuration)).toEqual(['0:00', '4:07', '1:04:07']);
  });
});

describe('words', () => {
  it('keeps the About text exactly', () => {
    expect(ABOUT.join('\n')).toBe(
      "Betty Jo's Mahjong\nMade to honor Betty Jo.\nOne pair at a time.\nRoad Signs Sue -- Road Signs!",
    );
  });
  it('can reach every line but the last one shown', () => {
    const last = CLEARED_LINES[2];
    const seen = new Set(Array.from({ length: 5 }, (_, i) => nextLine(CLEARED_LINES, last, () => i)));
    expect(seen.size).toBe(5);
    expect(seen.has(last)).toBe(false);
  });
});
