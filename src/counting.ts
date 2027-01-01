import { LONG_AGO, type Away, type PlayEvent } from '../counter/src/events.ts';
import { dayNumber, isDateKey, localDate } from './game/dates.ts';

export type { PlayEvent };

/** Where the private scoreboard lives, from counter/README.md. Empty means nothing is ever counted. */
export const SCOREBOARD: string = 'https://betty-jos-scoreboard.mrhulbert.workers.dev';

/** Only the published game is counted, never a copy on a developer's computer. */
const HOME = 'https://mrhulbert.github.io';

/** Kept in this browser. The date itself is never sent. */
const LAST_VISIT = 'betty-jos-mahjong:last-visit';
const MINE = 'betty-jos-mahjong:mine';

export const isCounted = (scoreboard = SCOREBOARD) => scoreboard !== '' && location.origin === HOME;

/** True on a device the maker of the game has marked as their own, from the scoreboard page. */
export function isMine(): boolean {
  try {
    return localStorage.getItem(MINE) !== null;
  } catch {
    return false;
  }
}

/**
 * Sends one event. Play never waits for it, and a failure changes nothing.
 * Resolves to true only if the scoreboard counted it.
 */
export async function report(play: PlayEvent, scoreboard = SCOREBOARD): Promise<boolean> {
  if (!isCounted(scoreboard) || !navigator.onLine) return false;
  try {
    const answer = await fetch(`${scoreboard}/count`, {
      method: 'POST',
      body: JSON.stringify({ ...play, mine: isMine() }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
    });
    return answer.status === 200;
  } catch {
    return false;
  }
}

/** How long since this browser was last counted. This is how players are counted without naming them. */
export function timeAway(last: string | null, today: string): Away {
  if (!isDateKey(last)) return 'new';
  return Math.min(LONG_AGO, Math.max(0, dayNumber(today) - dayNumber(last)));
}

/** Follows the scoreboard's "This Device Is Mine" link, which ends in #mine. */
async function claimDevice() {
  if (location.hash !== '#mine') return;
  history.replaceState(null, '', location.pathname + location.search);
  if (isMine()) return;
  localStorage.setItem(MINE, 'yes');
  // It was counted as somebody else until now.
  if (localStorage.getItem(LAST_VISIT)) await report({ event: 'claim' });
}

/** Call once as the page opens. Reloading the page, or updating it, is still the same visit. */
export async function reportVisit() {
  if (!isCounted()) return;
  try {
    await claimDevice();
    if (sessionStorage.getItem('visited')) return;
    sessionStorage.setItem('visited', 'yes');
    const today = localDate();
    if (await report({ event: 'visit', away: timeAway(localStorage.getItem(LAST_VISIT), today) })) localStorage.setItem(LAST_VISIT, today);
  } catch {
    // Without storage there is no telling players apart, so count only the visit.
    await report({ event: 'visit' });
  }
}
