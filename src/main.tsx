import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Rng } from './engine/random';
import { Session } from './game/session';
import { holdGame } from './oneWindow';
import { startOffline } from './pwa';
import { BrowserSaveStore } from './storage/store';
import { CHINESE } from './themes/chinese';
import { App } from './ui/App';
import './ui/styles.css';

const deviceRng: Rng = { next: () => crypto.getRandomValues(new Uint32Array(1))[0]! };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const session = new Session({
  store: new BrowserSaveStore(),
  rng: deviceRng,
  newId,
  now: () => performance.now(),
  date: () => new Date(),
});

async function open(takeOver: boolean) {
  if (await holdGame(takeOver, () => session.stop())) await session.load();
}

await open(false);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App session={session} theme={CHINESE} onTakeOver={() => void open(true)} />
  </StrictMode>,
);

void startOffline();

// An installed copy asks the browser not to clear its saves when space runs low.
if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => {});
