import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';
import { SCOREBOARD } from '../src/counting.ts';

/** Nothing may load from anywhere but this site. Only the private scoreboard may be sent to. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${SCOREBOARD}`.trim(),
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** The pictures a new player sees, from DEFAULT_SETTINGS: the Chinese tiles in ivory, with corner labels. */
const STARTING_TILES = /\/themes\/pictures\/chinese-(?!.*-plain\.webp$)/;

/**
 * Runs inside the browser as sw.js. Kept self-contained: the version and lists are
 * filled in below. Every path is relative to the worker, so any base works.
 *
 * A first visit installs FILES, which is the whole game with its starting tiles. The page
 * then asks for MORE, the other tile pictures, a few at a time. An update installs both
 * before it can take over, so nobody loses a tile set they could already use offline.
 */
const worker = (version: string, files: string[], more: string[]) => `// Written by scripts/offline-plugin.ts
const PREFIX = 'betty-jos-mahjong:' + self.registration.scope + ':';
const CACHE = PREFIX + ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
const MORE = ${JSON.stringify(more)};
const BATCH = 24;
const HOME = new URL('./', self.registration.scope).href;

const address = (file) => new URL(file, HOME).href;

/** Files in assets have their contents in their names, so an older version's copy is as good as new. */
async function save(files) {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.open(name)));
  const missing = [];
  await Promise.all(files.map(async (file) => {
    for (const old of file.startsWith('assets/') ? older : []) {
      const copy = await old.match(address(file), { ignoreVary: true });
      if (copy) return cache.put(address(file), copy);
    }
    missing.push(new Request(address(file), { cache: 'reload' }));
  }));
  await cache.addAll(missing);
}

self.addEventListener('install', (event) => {
  // All or nothing. A half-filled cache never takes over.
  event.waitUntil(save(self.registration.active ? [...FILES, ...MORE] : FILES));
});

/** Saves the next few missing pictures and says how many are still to come. */
async function saveMore() {
  const saved = new Set((await (await caches.open(CACHE)).keys()).map((request) => request.url));
  const missing = MORE.filter((file) => !saved.has(address(file)));
  await save(missing.slice(0, BATCH));
  return Math.max(0, missing.length - BATCH);
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// A new version waits until every window closes, or until the player asks for it.
self.addEventListener('message', (event) => {
  if (event.data === 'use-new-version') self.skipWaiting();
  if (event.data === 'save-more') {
    const [port] = event.ports;
    event.waitUntil(saveMore().then((left) => port.postMessage(left), () => port.postMessage(null)));
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return;
  const wanted = request.mode === 'navigate' ? HOME : request;
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(wanted, { ignoreSearch: true, ignoreVary: true })).then((hit) => hit || fetch(request)),
  );
});
`;

async function listFiles(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/** Adds the content policy and writes a service worker that knows every built file. */
export function offline(): Plugin {
  let outDir = 'dist';
  const later = new Set<string>();
  return {
    name: 'betty-jo-offline',
    apply: 'build',
    configResolved: (config) => void (outDir = join(config.root, config.build.outDir)),
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
    ],
    generateBundle(_, bundle) {
      later.clear();
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset') continue;
        const sources = file.originalFileNames.map((name) => `/${name}`);
        if (sources.length && sources.every((name) => name.includes('/themes/pictures/') && !STARTING_TILES.test(name))) later.add(file.fileName);
      }
    },
    async closeBundle() {
      const files = (await listFiles(outDir)).filter((file) => file !== 'sw.js' && !file.startsWith('.') && !file.startsWith('_'));
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(await readFile(join(outDir, file)));
      // The page is cached by its folder address, because some hosts redirect index.html.
      const first = files.filter((file) => !later.has(file)).map((file) => (file === 'index.html' ? './' : file));
      const more = files.filter((file) => later.has(file));
      await writeFile(join(outDir, 'sw.js'), worker(hash.digest('hex').slice(0, 16), first, more));
    },
  };
}
