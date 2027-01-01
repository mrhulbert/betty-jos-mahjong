import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { offline } from './scripts/offline-plugin.ts';

// BASE_PATH is "/" for a root address, or "/repository-name/" for project Pages.
// "vite build --mode trial", or trial-288 for the 288-tile layout, makes the copy for a claude.ai preview page. Those pages bring
// their own content policy, refuse service workers, and save files through their own call.
export default defineConfig(({ mode }) => {
  const trial = mode.startsWith('trial');
  return {
    base: trial ? './' : process.env.BASE_PATH || '/',
    plugins: [react(), trial ? trialPage(mode === 'trial-288') : offline()],
    resolve: { alias: trial ? [{ find: '../deliver', replacement: fileURLToPath(new URL('./scripts/trial-deliver.ts', import.meta.url)) }] : [] },
    build: { assetsInlineLimit: 0, outDir: trial ? `dist-${mode}` : 'dist' },
    // Some tests play hundreds of games, which takes a slow computer more than the usual 5 seconds.
    test: { include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 60_000 },
  };
});

function trialPage(large: boolean): Plugin {
  const about = large
    ? 'A trial of a larger Mahjong Solitaire board on green felt: 288 tiles, two full sets, stacked seven layers high. Match free tiles in pairs to clear it, with hints, undo and shuffle. Also known as Shanghai solitaire or tile matching.'
    : 'A Mahjong Solitaire game on green felt. Match free tiles in pairs to clear a classic Turtle board, with a daily board and calendar, hints, undo, shuffle and statistics. Also known as Shanghai solitaire or tile matching.';
  return {
    name: 'trial-page',
    transformIndexHtml: (html) =>
      html.replace('</title>', `${large ? ': 288-tile trial' : ''}</title>\n    <meta name="claude:search" content="${about}" />`).replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, ''),
  };
}
