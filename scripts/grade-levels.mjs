// Finds board patterns for the Relaxed and Challenging levels and writes src/engine/levelPatterns.ts.
// Each is played by pretend players hundreds of times, which is too slow to do while someone waits.
//
// Each layout is graded on its own. With no names given, every layout is graded.
//
//   npm run levels
//   npm run levels -- pyramid fortress
import { writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';

const WANTED = 500;
const BLOCK = 100;
const WORKERS = 4;
const LEVELS = ['relaxed', 'challenging'];
const OUTPUT = new URL('../src/engine/levelPatterns.ts', import.meta.url);
const load = async (path) => (await runnerImport(new URL(path, import.meta.url).pathname, { configFile: false, logLevel: 'error' })).module;

if (isMainThread) {
  const { LAYOUT_IDS } = await load('../src/engine/layouts/index.ts');
  const chosen = process.argv.length > 2 ? process.argv.slice(2) : LAYOUT_IDS;
  const unknown = chosen.filter((id) => !LAYOUT_IDS.includes(id));
  if (unknown.length) throw new Error(`No such layout: ${unknown.join(', ')}`);
  const { LEVEL_PATTERNS } = await load('../src/engine/levelPatterns.ts');
  const found = { ...LEVEL_PATTERNS };
  for (const layout of chosen) {
    found[layout] = {};
    for (const level of LEVELS) found[layout][level] = await grade(layout, level);
  }
  const rows = (numbers) => numbers.join(' ').match(/.{1,110}(?: |$)/g).map((row) => `      ${row.trim()}`).join('\n');
  const levels = (layout) => LEVELS.map((level) => `    ${level}: read(\`\n${rows(found[layout][level])}\`),`).join('\n');
  await writeFile(OUTPUT, `import type { LayoutId } from './layouts';
import type { Level } from './levels';

const read = (list: string) => list.trim().split(/\\s+/).map(Number);

/** Graded board patterns for each layout and level. Written by scripts/grade-levels.mjs, not by hand. */
export const LEVEL_PATTERNS: Readonly<Record<LayoutId, Readonly<Record<Level, readonly number[]>>>> = {
${LAYOUT_IDS.map((layout) => `  ${layout.includes('-') ? `'${layout}'` : layout}: {\n${levels(layout)}\n  },`).join('\n')}
};
`);
} else {
  const { layout, level } = workerData;
  const { belongs } = await load('./grading.ts');
  parentPort.on('message', (block) => {
    const numbers = Array.from({ length: BLOCK }, (_, i) => block * BLOCK + i);
    parentPort.postMessage({ block, patterns: numbers.filter((pattern) => belongs(layout, level, pattern)) });
  });
  parentPort.postMessage({ ready: true });
}

async function grade(layout, level) {
  const blocks = [];
  let next = 0;
  // Blocks are kept in order, so the list never depends on which worker was quicker.
  const enough = () => blocks.flat().length >= WANTED;
  await Promise.all(Array.from({ length: WORKERS }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { layout, level } });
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
  const patterns = blocks.flat().slice(0, WANTED);
  console.log(`${layout} ${level}: ${WANTED} of the first ${patterns.at(-1) + 1} patterns`);
  return patterns;
}
