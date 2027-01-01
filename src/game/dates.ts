/** Local calendar dates as YYYY-MM-DD. Day arithmetic never touches clock hours, so DST cannot bend it. */
export type DateKey = string;

const DAY_MS = 86_400_000;
const pad = (value: number, width: number) => String(value).padStart(width, '0');

export function makeDate(year: number, month: number, day: number): DateKey {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** The player's own date, from local date parts. */
export function localDate(now: Date = new Date()): DateKey {
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function splitDate(date: DateKey): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year: year!, month: month!, day: day! };
}

/** Whole days since 1970-01-01. */
export function dayNumber(date: DateKey): number {
  const { year, month, day } = splitDate(date);
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  return utc.getTime() / DAY_MS;
}

export function addDays(date: DateKey, days: number): DateKey {
  const utc = new Date((dayNumber(date) + days) * DAY_MS);
  return makeDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function isDateKey(value: unknown): value is DateKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value > '0001' && addDays(value, 0) === value;
}

export function daysInMonth(year: number, month: number): number {
  const utc = new Date(0);
  utc.setUTCFullYear(year, month, 0);
  return utc.getUTCDate();
}

/** 0 is Sunday. */
export function weekday(date: DateKey): number {
  return (((dayNumber(date) + 4) % 7) + 7) % 7;
}

export function formatDate(date: DateKey, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(dayNumber(date) * DAY_MS));
}

export const longDate = (date: DateKey) =>
  formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

/** 4:07 or 1:04:07. */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = pad(seconds % 60, 2);
  return h > 0 ? `${h}:${pad(m, 2)}:${s}` : `${m}:${s}`;
}
