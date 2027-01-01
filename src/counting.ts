import type { Mode } from './game/game';

/** Where the private scoreboard lives, from counter/README.md. Empty means nothing is ever counted. */
export const SCOREBOARD: string = 'https://betty-jos-scoreboard.mrhulbert.workers.dev';

/** Only the published game is counted, never a copy on a developer's computer. */
const HOME = 'https://mrhulbert.github.io';

/** Everything that is ever sent. It must never say who is playing, or link one game to another. */
export type PlayEvent =
  | { event: 'visit' }
  | { event: 'start'; mode: Mode }
  | { event: 'win'; mode: Mode; ms: number; helped: boolean };

export const isCounted = (scoreboard = SCOREBOARD) => scoreboard !== '' && location.origin === HOME;

/** Sends one event and forgets it. Play never waits for it, and a failure changes nothing. */
export function report(play: PlayEvent, scoreboard = SCOREBOARD) {
  if (!isCounted(scoreboard) || !navigator.onLine) return;
  void fetch(`${scoreboard}/count`, {
    method: 'POST',
    body: JSON.stringify(play),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  }).catch(() => {});
}

/** Reloading the page, or updating it, is still the same visit. */
export function reportVisit() {
  if (!isCounted()) return;
  try {
    if (sessionStorage.getItem('visited')) return;
    sessionStorage.setItem('visited', 'yes');
  } catch {
    // Without storage, a reload counts again.
  }
  report({ event: 'visit' });
}
