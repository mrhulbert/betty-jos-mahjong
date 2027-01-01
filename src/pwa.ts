/** Offline support. The service worker itself is written by the build, in scripts/offline-plugin.ts. */
export type OfflineState = 'unsupported' | 'preparing' | 'ready' | 'update';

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
      if (state !== 'update') set('ready');
    } else if (worker.state === 'redundant' && state === 'preparing') {
      set('unsupported');
    }
  };
  worker.addEventListener('statechange', check);
  check();
}

export async function startOffline() {
  if (state === 'unsupported') return;
  try {
    const base = import.meta.env.BASE_URL;
    const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
    for (const worker of [registration.active, registration.installing, registration.waiting]) if (worker) watch(worker, registration);
    registration.addEventListener('updatefound', () => registration.installing && watch(registration.installing, registration));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void registration.update().catch(() => {});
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
