import { Blend, Glow } from '../chinese/paint';
import type { SignArt } from './artwork';

/** Sign colors as baked enamel on pressed steel: lit, middle, far corner. */
const COLORS = {
  red: ['#c9252b', '#b0171e', '#8a0d14'],
  yellow: ['#f7c22c', '#ecb010', '#cf9204'],
  lime: ['#d9ee3c', '#bedd12', '#98b800'],
  orange: ['#f28f2c', '#e0740c', '#b95800'],
  green: ['#148060', '#046849', '#004632'],
  blue: ['#2a66b2', '#164f97', '#0b356d'],
  brown: ['#87502a', '#693915', '#462408'],
  black: ['#2e2c2a', '#1a1817', '#0b0a09'],
  white: ['#fffef8', '#f6f3ea', '#dedacd'],
  lampRed: ['#ff5a4e', '#e6222a', '#c00f1d'],
  lampAmber: ['#ffe468', '#fbbf1c', '#e39400'],
  lampGreen: ['#4fe394', '#14b868', '#008a48'],
} as const;
export type Paint = keyof typeof COLORS;

const across = { gradientUnits: 'userSpaceOnUse', x1: 6, y1: 12, x2: 54, y2: 68 } as const;

/** Old, warm ivory for each layer of the stack, lowest first. */
export const WARM_IVORY = [
  ['#ecddb6', '#e1cea0', '#cdb380'],
  ['#f2e4c0', '#e8d6ab', '#d5bc86'],
  ['#f5e8c6', '#ecdaae', '#d9c088'],
  ['#faefd3', '#f2e2ba', '#e0c993'],
  ['#fdf4dd', '#f6e8c5', '#e6d19e'],
] as const;

export const METAL_DEFS = (
  <>
    {Object.entries(COLORS).map(([name, [lit, middle, far]]) => (
      <linearGradient key={name} id={`enamel-${name}`} {...across}>
        <stop offset="0" stopColor={lit} />
        <stop offset="0.5" stopColor={middle} />
        <stop offset="1" stopColor={far} />
      </linearGradient>
    ))}
    {/* A soft pool of light on the glaze, with the far side falling away. */}
    <radialGradient id="sign-sheen" gradientUnits="userSpaceOnUse" cx="22" cy="23" r="25">
      <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
      <stop offset="0.45" stopColor="#fff" stopOpacity="0.1" />
      <stop offset="1" stopColor="#fff" stopOpacity="0" />
    </radialGradient>
    {/* Bare steel where the enamel has worn off the edge. */}
    <linearGradient id="sign-rim" {...across}>
      <stop offset="0" stopColor="#d8d2c6" />
      <stop offset="0.25" stopColor="#8b8378" />
      <stop offset="0.6" stopColor="#4c443b" />
      <stop offset="1" stopColor="#8f877b" />
    </linearGradient>
    <Glow id="sign-dimple" list={[[0, '#1a0f04', 0.6], [0.55, '#1a0f04', 0.35], [1, '#1a0f04', 0]]} />
    <Blend id="sign-bolt" list={[[0, '#d9d4cc'], [0.35, '#7d766d'], [1, '#26211c']]} />
  </>
);

interface SignProps {
  art: SignArt;
  /** Where the bolts go, for sheets that are not a plain block around their middle. */
  bolts?: readonly (readonly [x: number, y: number])[];
  /** Press the lettering less deeply. */
  shallow?: boolean;
}

/** An enamel sign pressed from sheet steel and seated in a recess cut into the ivory. */
export function Sign({ art, bolts, shallow = false }: SignProps) {
  const [left, top, width, height] = art.box;
  const inset = Math.min(4, height * 0.11);
  const at = (x: number, y: number) => `${(left + width * x).toFixed(1)} ${(top + height * y).toFixed(1)}`;
  return (
    <>
      {/* The recess: its near wall is in shadow, and its far lip catches the light. */}
      <g fill="none" strokeLinejoin="round">
        <path d={art.plate} stroke="#fffbea" strokeWidth="1.500" transform="translate(.75 .85)" />
        <path d={art.plate} stroke="#6b4e1f" strokeWidth="2.600" opacity="0.28" transform="translate(-.5 -.6)" />
        <path d={art.plate} stroke="#3a2710" strokeWidth="2" opacity="0.75" transform="translate(-.15 -.2)" />
        <path d={art.plate} stroke="url(#sign-rim)" strokeWidth="1.100" />
      </g>
      {art.coats.map(([paint, d], i) => (
        <g key={i}>
          {/* Every coat after the first is pressed up from the sheet, with a lit and a shaded shoulder. */}
          {i > 0 && (
            <g fill="none" strokeLinejoin="round" opacity={shallow ? 0.55 : undefined}>
              <path d={d} stroke="#000" strokeWidth="0.9" opacity="0.26" transform="translate(.38 .42)" />
              <path d={d} stroke="#fff" strokeWidth="1" opacity="0.34" transform="translate(-.34 -.38)" />
              <path d={d} stroke="#1c1006" strokeWidth="0.3" opacity="0.5" />
            </g>
          )}
          <path d={d} fill={`url(#enamel-${paint})`} />
        </g>
      ))}
      <path d={art.plate} fill="url(#sign-sheen)" />
      {/* Fine scratches from a long life outdoors. */}
      <path d={`M${at(0.36, 0.3)}l4.500 -2.100M${at(0.6, 0.66)}l3.400 -3.700M${at(0.42, 0.7)}l2.300 -.7`} stroke="#fff" strokeWidth="0.16" opacity="0.4" fill="none" />
      {(bolts ?? [[30, top + inset], [30, top + height - inset]]).map(([x, y]) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
          <circle cx=".25" cy=".35" r="2.400" fill="url(#sign-dimple)" />
          <circle r="1.400" fill="url(#sign-bolt)" stroke="#1f1a15" strokeWidth="0.2" />
          <circle cx="-.15" cy="-.2" r=".55" fill="none" stroke="#e8e2d8" strokeWidth="0.15" opacity="0.6" />
        </g>
      ))}
    </>
  );
}
