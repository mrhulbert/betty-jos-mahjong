/** Offline support. The service worker itself is written by the build, in scripts/offline-plugin.ts. */
export type OfflineState = 'unsupported' | 'preparing' | 'saving' | 'ready' | 'update';

let state: OfflineState = import.meta.env.PROD && 'serviceWorker' in navigator ? 'preparing' : 'unsupported';
let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();

function set(next: OfflineState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const offline = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

function watch(worker: ServiceWorker, registration: ServiceWorkerRegistration) {
  const check = () => {
    // It is an update only if it waits behind an older active worker. Asking the page's
    // controller instead is not safe: on a first visit Firefox can set it before this runs.
    if (registration.waiting === worker && registration.active && registration.active !== worker) {
      waiting = worker;
      set('update');
    } else if (worker.state === 'activated') {
      void saveMore(worker);
    } else if (worker.state === 'redundant' && state === 'preparing') {
      set('unsupported');
    }
  };
  worker.addEventListener('statechange', check);
  check();
}

let asking = false;

/** The game already opens offline. This saves the other tile pictures, and a later visit picks up where it stopped. */
async function saveMore(worker: ServiceWorker) {
  if (asking || state === 'ready' || state === 'update') return;
  asking = true;
  set('saving');
  let left: number | null;
  do {
    left = await new Promise<number | null>((answer) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = (event: MessageEvent<number | null>) => answer(event.data);
      // A phone can stop the worker in the middle of its work, and then no answer comes.
      setTimeout(() => answer(null), 60_000);
      worker.postMessage('save-more', [port2]);
    });
    // An update that arrived meanwhile has saved everything itself.
    if ((state as OfflineState) !== 'update') set(left === 0 ? 'ready' : 'saving');
  } while (left);
  asking = false;
}

const PATIENCE = 20_000;

/** Saving for offline play shares the connection, so the board's own pictures go first. */
async function boardDrawn() {
  const pictures = new Set([...document.querySelectorAll('.tile image')].map((image) => image.getAttribute('href')!));
  const arrived = [...pictures].map((href) => new Promise<void>((done) => {
    const picture = new Image();
    picture.onload = picture.onerror = () => done();
    picture.src = href;
  }));
  await Promise.race([Promise.all(arrived), new Promise((done) => setTimeout(done, PATIENCE))]);
}

export async function startOffline() {
  if (state === 'unsupported') return;
  try {
    await boardDrawn();
    const base = import.meta.env.BASE_URL;
    const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
    for (const worker of [registration.active, registration.installing, registration.waiting]) if (worker) watch(worker, registration);
    registration.addEventListener('updatefound', () => registration.installing && watch(registration.installing, registration));
    const resume = () => void (registration.active && saveMore(registration.active));
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      void registration.update().catch(() => {});
      resume();
    });
  } catch {
    set('unsupported');
  }
}

/** Only ever called because the player asked. Save first. */
export function applyUpdate() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('use-new-version');
}
