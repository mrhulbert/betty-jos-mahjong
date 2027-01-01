import { BIG_MODES, MODES, type Mode } from './events.ts';
import type { BestTime, Count, Kind, Report, Who } from './totals.ts';

/** Days listed one by one. */
const LISTED = 14;
/** How far back the page needs hourly counts, with a day to spare for time zones. */
export const REPORT_DAYS = 31;

const NAMES: Record<Mode, string> = { relaxed: 'Relaxed', solvable: 'Classic', challenging: 'Challenging', random: 'Random', daily: 'Daily' };
const WHO: Record<Who, string> = { me: 'You', other: 'Other', early: 'Not known' };
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const STYLE = `
:root { --felt: #155c46; --edge: #0b372c; --gold: #e0bf78; --cream: #faf4e4; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; padding: 28px 16px 48px; background: var(--felt); color: var(--cream); font: 17px/1.5 Verdana, sans-serif; }
main { max-width: 760px; margin: 0 auto; }
h1, h2, h3 { font-family: Georgia, serif; font-weight: 700; line-height: 1.2; }
h1 { margin: 0 0 4px; font-size: 30px; }
h2 { margin: 0 0 8px; font-size: 21px; color: var(--gold); }
h3 { margin: 20px 0 6px; font-size: 18px; }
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
section p:last-child { margin: 12px 0 0; }
input, button, .button { font: inherit; min-height: 46px; padding: 8px 14px; border-radius: 8px; }
input { width: 100%; margin: 6px 0 14px; border: 2px solid var(--gold); background: #fff8e7; color: #2a2115; }
button, .button { display: inline-block; border: 0; background: var(--gold); color: #2a2115; cursor: pointer; text-decoration: none; }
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

const sum = (counts: readonly Count[], event: Count['event'], mode?: Kind) =>
  counts.filter((c) => c.event === event && (!mode || c.mode === mode)).reduce((total, c) => total + c.n, 0);

const row = (name: string, cells: readonly (string | number)[]) =>
  `<tr><th scope="row">${name}</th>${cells.map((cell) => `<td>${typeof cell === 'number' ? cell.toLocaleString('en-US') : cell}</td>`).join('')}</tr>`;
const table = (heads: readonly string[], rows: readonly string[], style = '') =>
  `<div class="scroll"><table class="${style}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

export function scoreboardPage({ all, recent, best, arrivals, players }: Report, gameUrl: string, timeZone: string, now = Date.now()): string {
  const key = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const long = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' });
  const short = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });

  // Count in calendar days, not by 24 hours, so clock changes cannot skip or repeat one.
  const dayOf = (time: number) => Date.parse(key.format(time)) / DAY;
  const today = dayOf(now);
  const dated = recent.map((count) => ({ ...count, day: dayOf(count.hour * HOUR) }));
  const landed = arrivals.map((arrival) => ({ ...arrival, day: dayOf(arrival.hour * HOUR) }));

  const three = (counts: readonly Count[]) => [sum(counts, 'visit'), sum(counts, 'start'), sum(counts, 'win')];
  /**
   * Separate players from one day through another. Each is counted once, on the first visit
   * in the period, which is the one whose time away reaches back before the period began.
   */
  const playersIn = (from: number, to: number, who: Who) =>
    landed.filter((a) => a.who === who && a.day >= from && a.day <= to && a.day - a.away < from).reduce((total, a) => total + a.n, 0);
  const everPlayed = (who: Who) => players.find((p) => p.who === who)?.n ?? 0;
  // However many devices the owner has, they are one person.
  const people = (count: (who: Who) => number) => count('other') + Math.min(1, count('me'));

  const periods = (who: Who | null) => {
    const pick = <T extends { who: Who }>(items: readonly T[]) => items.filter((item) => who === null || item.who === who);
    const line = (name: string, count: (who: Who) => number, counts: readonly Count[]) =>
      row(name, [...(who === 'me' ? [] : [who ? count(who) : people(count)]), ...three(counts)]);
    const last = (name: string, days: number) => {
      const from = today - days + 1;
      return line(name, (w) => playersIn(from, today, w), pick(dated).filter((c) => c.day >= from));
    };
    return table(['', ...(who === 'me' ? [] : ['Players']), 'Visits', 'Started', 'Won'], [
      last('Today', 1), last('Last 7 days', 7), last('Last 30 days', 30), line('All time', everPlayed, pick(all)),
    ], 'big');
  };

  const fastest = (mode: Kind, test: (b: BestTime) => boolean = () => true) => {
    const found = best.find((b) => b.mode === mode && test(b));
    return found ? clock(found.ms) : '–';
  };
  const tables = (kinds: readonly { kind: Kind; name: string }[]) => {
    const names = new Map(kinds.map(({ kind, name }) => [kind, name]));
    const top = best.filter((b) => names.has(b.mode)).slice(0, 10);
    return {
      kinds: table(['', 'Started', 'Won', 'Best time', 'Best, no help', 'Average win'], kinds.map(({ kind, name }) => {
        const wins = sum(all, 'win', kind);
        const time = all.filter((c) => c.event === 'win' && c.mode === kind).reduce((total, c) => total + c.ms, 0);
        return row(name, [sum(all, 'start', kind), wins, fastest(kind), fastest(kind, (b) => !b.helped), wins ? clock(time / wins) : '–']);
      })),
      versus: table(['', 'You', 'Other players'], kinds.map(({ kind, name }) =>
        row(name, [fastest(kind, (b) => b.who === 'me'), fastest(kind, (b) => b.who === 'other')]))),
      top: top.length
        ? table(['', 'Time', 'Who', 'Game', 'Help', 'Date'], top.map((b, i) =>
            row(String(i + 1), [clock(b.ms), WHO[b.who], names.get(b.mode)!, b.helped ? 'Yes' : 'No', long.format(b.hour * HOUR)])), 'words')
        : '<p>No wins yet.</p>',
    };
  };
  const regular = tables(MODES.map((mode) => ({ kind: mode, name: NAMES[mode] })));
  const big = tables(BIG_MODES.map((mode) => ({ kind: `big ${mode}` as const, name: NAMES[mode] })));

  const days = Array.from({ length: LISTED }, (_, n) => {
    const day = today - n;
    return row(n === 0 ? 'Today' : short.format(day * DAY), [people((who) => playersIn(day, day, who)), ...three(dated.filter((c) => c.day === day))]);
  });

  const first = all.length ? `Counting since ${long.format(Math.min(...all.map((c) => c.hour)) * HOUR)}.` : 'Nothing counted yet.';
  const early = three(all.filter((c) => c.who === 'early'));
  const earlyNote = early.some(Boolean)
    ? `<p>Everyone also includes ${early[0]} visits, ${early[1]} starts and ${early[2]} wins from before the game could tell you apart.</p>` : '';
  return page('Scoreboard', `
<h1>Betty Jo's Mahjong</h1>
<p>${first}</p>
<section><h2>Everyone</h2>${periods(null)}${earlyNote}</section>
<section><h2>Other players</h2>${periods('other')}</section>
<section><h2>You</h2>${periods('me')}
<p>Open this on each device you play on, once, so its games count as yours.</p>
<p><a class="button" href="${gameUrl}#mine" target="_blank" rel="noopener">This Device Is Mine</a></p></section>
<section><h2>Regular games</h2>${regular.kinds}
<h3>Best times</h3>${regular.versus}
<h3>Ten fastest wins</h3>${regular.top}</section>
<section><h2>Big Games</h2>${big.kinds}
<h3>Best times</h3>${big.versus}
<h3>Ten fastest wins</h3>${big.top}</section>
<section><h2>Day by day</h2>${table(['', 'Players', 'Visits', 'Started', 'Won'], days)}</section>
<footer><p>A player is one browser on one device, so someone who plays on a phone and a computer counts twice, and clearing a browser's data makes it new again. Your own devices count as one. Visits count times the game was opened. Games played offline are not counted. Everyone, Other players, You and Day by day count both sizes together. Big Games played before they had their own list are under Regular games. Help means a hint, an undo or a shuffle. Days follow ${timeZone.replaceAll('_', ' ')} time.</p>
<form method="post" action="/sign-out"><button>Sign Out</button></form></footer>`);
}
