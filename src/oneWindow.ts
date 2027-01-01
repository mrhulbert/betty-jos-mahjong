import { LARGE_TRIAL } from './trial';

const LOCK = LARGE_TRIAL ? 'betty-jos-mahjong-288-trial' : 'betty-jos-mahjong';

/**
 * Lets one tab or window play at a time. Resolves false if another has the
 * game. onLost runs if a different window later takes over.
 */
export function holdGame(takeOver: boolean, onLost: () => void): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    let held = false;
    const forever = () => {
      held = true;
      resolve(true);
      return new Promise<never>(() => {});
    };
    // Wait briefly, since a page being reloaded may not have let go yet.
    const patience = new AbortController();
    if (!takeOver) setTimeout(() => held || patience.abort(), 800);
    navigator.locks
      .request(LOCK, takeOver ? { steal: true } : { signal: patience.signal }, forever)
      .catch(() => (held ? onLost() : resolve(false)));
  });
}
