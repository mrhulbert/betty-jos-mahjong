import { MODES, type Mode, type PlayEvent } from './events.ts';
import type { Count, Report } from './totals.ts';

/** Days listed one by one. */
const LISTED = 14;
/** How far back the page needs hourly counts, with a day to spare for time zones. */
export const REPORT_DAYS = 31;

const NAMES: Record<Mode, string> = { relaxed: 'Relaxed', solvable: 'Classic', challenging: 'Challenging', random: 'Random', daily: 'Daily' };
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const STYLE = `
:root { --felt: #155c46; --edge: #0b372c; --gold: #e0bf78; --cream: #faf4e4; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; padding: 28px 16px 48px; background: var(--felt); color: var(--cream); font: 17px/1.5 Verdana, sans-serif; }
main { max-width: 760px; margin: 0 auto; }
h1, h2 { font-family: Georgia, serif; font-weight: 700; line-height: 1.2; }
h1 { margin: 0 0 4px; font-size: 30px; }
h2 { margin: 0 0 8px; font-size: 21px; color: var(--gold); }
p { margin: 0 0 12px; }
section { margin-top: 22px; padding: 18px; background: var(--edge); border-radius: 10px; }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 8px 6px; text-align: right; border-top: 1px solid rgb(250 244 228 / .18); white-space: nowrap; }
thead th { border-top: 0; font-size: 14px; white-space: normal; vertical-align: bottom; }
th { font-weight: 400; }
th:first-child { text-align: left; }
.big td { font-size: 22px; }
.words td { text-align: left; }
.words thead th { text-align: left; }
input, button { font: inherit; min-height: 46px; padding: 8px 14px; border-radius: 8px; }
input { width: 100%; margin: 6px 0 14px; border: 2px solid var(--gold); background: #fff8e7; color: #2a2115; }
button { border: 0; background: var(--gold); color: #2a2115; cursor: pointer; }
:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.problem { font-weight: 700; }
@media (max-width: 480px) { section { padding: 14px 10px; } table { font-size: 15px; } th, td { padding: 8px 4px; } }
footer { margin-top: 24px; font-size: 15px; }
`;

const page = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body><main>${body}</main></body>
</html>`;

export const setupPage = () => page('Almost ready', `
<h1>Almost ready</h1>
<section><p>This page needs a password before it will show anything.</p>
<p>In Cloudflare, open this Worker, choose Settings, then Variables and Secrets, then Add. Pick the type Secret, name it SCOREBOARD_PASSWORD, type a long password as its value, and choose Deploy. Then reload this page.</p></section>`);

export const signInPage = (problem = '') => page('Scoreboard', `
<h1>Betty Jo's Mahjong</h1>
<section><h2>Scoreboard</h2>
<form method="post" action="/sign-in">
<label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label>
${problem && `<p class="problem" role="alert">${problem}</p>`}
<button>Sign In</button>
</form></section>`);

function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`;
}

const sum = (counts: readonly Count[], event: PlayEvent['event'], mode?: Mode) =>
  counts.filter((c) => c.event === event && (!mode || c.mode === mode)).reduce((total, c) => total + c.n, 0);

const row = (name: string, cells: readonly (string | number)[]) =>
  `<tr><th scope="row">${name}</th>${cells.map((cell) => `<td>${typeof cell === 'number' ? cell.toLocaleString('en-US') : cell}</td>`).join('')}</tr>`;
const table = (heads: readonly string[], rows: readonly string[], style = '') =>
  `<div class="scroll"><table class="${style}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

export function scoreboardPage({ all, recent, best }: Report, timeZone: string, now = Date.now()): string {
  const key = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const long = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' });
  const short = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });

  // Walk back by calendar day, not by 24 hours, so clock changes cannot skip or repeat one.
  const today = Date.parse(key.format(now));
  const dayBack = (n: number) => new Date(today - n * DAY).toISOString().slice(0, 10);
  const dated = recent.map((count) => ({ ...count, day: key.format(count.hour * HOUR) }));
  const since = (days: number) => dated.filter((count) => count.day >= dayBack(days - 1));
  const three = (counts: readonly Count[]) => [sum(counts, 'visit'), sum(counts, 'start'), sum(counts, 'win')];

  const totals = table(['', 'Visits', 'Started', 'Won'], [
    row('Today', three(since(1))),
    row('Last 7 days', three(since(7))),
    row('Last 30 days', three(since(30))),
    row('All time', three(all)),
  ], 'big');

  const kinds = table(['', 'Started', 'Won', 'Best time', 'Best, no help', 'Average win'], MODES.map((mode) => {
    const wins = sum(all, 'win', mode);
    const time = all.find((c) => c.event === 'win' && c.mode === mode)?.ms ?? 0;
    const fastest = best.find((b) => b.mode === mode);
    const alone = best.find((b) => b.mode === mode && !b.helped);
    return row(NAMES[mode], [
      sum(all, 'start', mode), wins,
      fastest ? clock(fastest.ms) : '–', alone ? clock(alone.ms) : '–', wins ? clock(time / wins) : '–',
    ]);
  }));

  const top = best.slice(0, 10).map((b, i) =>
    row(String(i + 1), [clock(b.ms), NAMES[b.mode], b.helped ? 'Yes' : 'No', long.format(b.hour * HOUR)]));

  const days = Array.from({ length: LISTED }, (_, n) => {
    const day = dayBack(n);
    return row(n === 0 ? 'Today' : short.format(Date.parse(day)), three(dated.filter((c) => c.day === day)));
  });

  const first = all.length ? `Counting since ${long.format(Math.min(...all.map((c) => c.hour)) * HOUR)}.` : 'Nothing counted yet.';
  return page('Scoreboard', `
<h1>Betty Jo's Mahjong</h1>
<p>${first}</p>
<section><h2>Totals</h2>${totals}</section>
<section><h2>By kind of game</h2>${kinds}</section>
<section><h2>Ten fastest wins</h2>${top.length ? table(['', 'Time', 'Game', 'Help', 'Date'], top, 'words') : '<p>No wins yet.</p>'}</section>
<section><h2>Day by day</h2>${table(['', 'Visits', 'Started', 'Won'], days)}</section>
<footer><p>Visits count times the game was opened, not separate people. Your own games are included. Games played offline are not counted. Help means a hint, an undo or a shuffle. Days follow ${timeZone.replaceAll('_', ' ')} time.</p>
<form method="post" action="/sign-out"><button>Sign Out</button></form></footer>`);
}
