/** Writes every tile's flat drawing, as pages of SVG for raster.mjs. See art/README.md. */
import { mkdirSync, writeFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FACES } from '../../src/engine/tiles';
import { CHINESE } from '../chinese';
import { SIGN_FACES } from '../signs';
import { SIGNS, type Paint, type SignArt } from '../signs/artwork';

/** Enamel as it looks before the render lights it. */
const ENAMEL: Record<Paint, string> = {
  red: '#a90f16', yellow: '#e2a600', lime: '#a9cf00', orange: '#d85f00', green: '#045a3c', blue: '#0d4290', brown: '#5d2f0e',
  black: '#0c0b0a', white: '#f3efe4', lampRed: '#d8101c', lampAmber: '#f5b100', lampGreen: '#00a050',
};
const FONT = "font-family:'Atkinson Hyperlegible';font-weight:700";
const family = (word: string, color: string) => <text x="30" y="75.2" fill={color} textAnchor="middle" fontSize="8.8" letterSpacing=".5">{word}</text>;
const page = (inner: ReactNode) =>
  renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="1800" height="2400">{inner}</svg>).replace('<svg', `<svg style="${FONT}"`);

interface Job { out: string; seed: number; ink?: string; plate?: string; paint?: string; bolts?: number[][]; fine?: boolean; ridges?: boolean }
const jobs: Job[] = [];

FACES.forEach((face, i) => {
  const { art, corner, family: word, color = '#000', fillsCorner } = CHINESE.faces[face];
  const ridges = /^(dots-|bamboo-[2-9])/.test(face);
  const draw = (labels: boolean) => {
    const room = !labels ? 'translate(0 -2)' : word ? 'translate(2.1 0.5) scale(0.93 0.9)' : fillsCorner ? 'translate(7.6 9.5) scale(0.84)' : 'translate(2.9 3) scale(0.94)';
    return page(<><defs>{CHINESE.defs}</defs><g transform={room}>{art}</g>{labels && corner && <text x="4.6" y="15.2" fill={color} fontSize="14.5">{corner}</text>}{labels && word && family(word, color)}</>);
  };
  jobs.push({ out: `chinese/${face}`, seed: 100 + i, ink: draw(true), ridges }, { out: `chinese/${face}-plain`, seed: 100 + i, ink: draw(false), ridges });

  const { sign, bolts, fine, family: wild, color: tone = '#000' } = SIGN_FACES[face];
  const { plate, box, coats }: SignArt = SIGNS[sign];
  const [, top, , height] = box;
  const inset = Math.min(4, height * 0.11);
  const at = (labels: boolean) => {
    const [scale, y] = labels ? [0.93, 36 - 40 * 0.93] : [1, 0];
    const x = 30 * (1 - scale);
    const move = `translate(${x} ${y}) scale(${scale})`;
    return {
      seed: 200 + i, fine,
      plate: page(<path transform={move} d={plate} fill="#000" />),
      paint: page(<g transform={move}>{coats.map(([paint, d], n) => <path key={n} d={d} fill={ENAMEL[paint]} {...(n && { stroke: ENAMEL[paint], strokeWidth: 0.1 })} />)}</g>),
      bolts: (bolts ?? [[30, top + inset], [30, top + height - inset]]).map(([a, b]) => [x + a! * scale, y + b! * scale]),
      ...(labels && wild && { ink: page(family(wild, tone)) }),
    };
  };
  jobs.push({ out: `signs/${face}`, ...at(!!wild) });
  if (wild) jobs.push({ out: `signs/${face}-plain`, ...at(false) });
});

const out = process.argv[2]!;
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/jobs.json`, JSON.stringify(jobs));
console.log(`${jobs.length} pictures`);
