// Finds board patterns for the Relaxed and Challenging levels and writes src/engine/levelPatterns.ts.
// Each is played by pretend players hundreds of times, which is too slow to do while someone waits.
//
//   npm run levels
import { writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';

const WANTED = 500;
const BLOCK = 100;
const WORKERS = 4;
const LEVELS = ['relaxed', 'challenging'];

if (isMainThread) {
  const found = {};
  for (const level of LEVELS) {
    const blocks = [];
    let next = 0;
    // Blocks are kept in order, so the list never depends on which worker was quicker.
    const enough = () => blocks.flat().length >= WANTED;
    await Promise.all(Array.from({ length: WORKERS }, () => new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: level });
      const give = () => {
        if (enough()) return worker.terminate().then(resolve);
        worker.postMessage(next++);
      };
      worker.on('error', reject);
      worker.on('message', (message) => {
        if (message.ready) return give();
        blocks[message.block] = message.patterns;
        give();
      });
    })));
    found[level] = blocks.flat().slice(0, WANTED);
    console.log(`${level}: ${WANTED} of the first ${found[level].at(-1) + 1} patterns`);
  }
  const rows = (numbers) => numbers.join(' ').match(/.{1,110}(?: |$)/g).map((row) => `    ${row.trim()}`).join('\n');
  await writeFile(new URL('../src/engine/levelPatterns.ts', import.meta.url), `import type { Level } from './levels';

/** Graded board patterns for each level. Written by scripts/grade-levels.mjs, not by hand. */
const PATTERNS: Readonly<Record<Level, string>> = {
${LEVELS.map((level) => `  ${level}: \`\n${rows(found[level])}\`,`).join('\n')}
};

const read = (list: string) => list.trim().split(/\\s+/).map(Number);
export const LEVEL_PATTERNS: Readonly<Record<Level, readonly number[]>> = {
  relaxed: read(PATTERNS.relaxed),
  challenging: read(PATTERNS.challenging),
};
`);
} else {
  const { module } = await runnerImport(new URL('./grading.ts', import.meta.url).pathname, { configFile: false, logLevel: 'error' });
  parentPort.on('message', (block) => {
    const numbers = Array.from({ length: BLOCK }, (_, i) => block * BLOCK + i);
    parentPort.postMessage({ block, patterns: numbers.filter((pattern) => module.belongs(workerData, pattern)) });
  });
  parentPort.postMessage({ ready: true });
}
