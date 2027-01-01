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

/**
 * Runs inside the browser as sw.js. Kept self-contained: FILES and VERSION are
 * filled in below. Every path is relative to the worker, so any base works.
 */
const worker = (version: string, files: string[]) => `// Written by scripts/offline-plugin.ts
const PREFIX = 'betty-jos-mahjong:' + self.registration.scope + ':';
const CACHE = PREFIX + ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
const HOME = new URL('./', self.registration.scope).href;

self.addEventListener('install', (event) => {
  // All or nothing. A half-filled cache never takes over.
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(new URL(file, HOME), { cache: 'reload' })))),
  );
});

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
  return {
    name: 'betty-jo-offline',
    apply: 'build',
    configResolved: (config) => void (outDir = join(config.root, config.build.outDir)),
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
    ],
    async closeBundle() {
      const files = (await listFiles(outDir)).filter((file) => file !== 'sw.js' && !file.startsWith('.') && !file.startsWith('_'));
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(await readFile(join(outDir, file)));
      // The page is cached by its folder address, because some hosts redirect index.html.
      const cached = files.map((file) => (file === 'index.html' ? './' : file));
      await writeFile(join(outDir, 'sw.js'), worker(hash.digest('hex').slice(0, 16), cached));
    },
  };
}
