import { Children, isValidElement, type ReactNode } from 'react';
import type { FaceId } from '../../engine/tiles';
import type { FaceArt, Theme } from '../theme';
import { BIRD, BIRD_DEFS } from './bird';
import { BOTANICAL_DEFS, botanicals, seasons } from './botanicals';
import { GLYPHS, type Glyph } from './glyphs';
import { BLUE, CANE, DEEP, GREEN, INK, INK_DEFS, RED, type Ink } from './ink';
import { silhouette } from './paint';

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** A brushed character centred on x, y. size is the height of its em box. weight thickens the strokes. */
function Char({ of, x, y, size, color, weight = 0, wide = 1 }: {
  of: Glyph; x: number; y: number; size: number; color: string; weight?: number; wide?: number;
}) {
  return (
    <path
      d={GLYPHS[of]}
      transform={`translate(${x} ${y}) scale(${(size / 100) * wide} ${size / 100})`}
      fill={INK[color as Ink] ?? color}
      stroke={weight ? color : undefined}
      strokeWidth={weight || undefined}
      strokeLinejoin="round"
    />
  );
}

// Dots

const spin = (count: number, draw: (angle: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => draw((360 / count) * i));

function Dot({ x, y, r, color }: { x: number; y: number; r: number; color: Ink }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <circle r="10" fill={INK[color]} />
      <circle r="8.2" fill="none" stroke="#fff4d8" strokeWidth="1" />
      {spin(8, (a) => (
        <path key={a} d="M0 -7C1.7 -5.9 1.7 -4.2 0 -3C-1.7 -4.2 -1.7 -5.9 0 -7Z" fill="#fff4d8" transform={`rotate(${a})`} />
      ))}
      <circle r="2.1" fill="#fff4d8" />
      <circle r="1.1" fill={DEEP[color]} />
    </g>
  );
}

const ONE_DOT = (
  <g transform="translate(30 42)">
    <circle r="25" fill={INK[GREEN]} />
    <circle r="22.9" fill="none" stroke="#fff4d8" strokeWidth="1.1" />
    {spin(20, (a) => <circle key={a} cy="-19.6" r="1.35" fill="#fff4d8" transform={`rotate(${a})`} />)}
    <circle r="16.6" fill="#fff4d8" />
    <circle r="15.6" fill={INK[BLUE]} />
    {spin(16, (a) => <path key={a} d="M0 -14.7C2 -13 1.9 -11 0 -9.500C-1.9 -11 -2 -13 0 -14.7Z" fill="#fff4d8" transform={`rotate(${a})`} />)}
    <circle r="9.6" fill="#fff4d8" />
    {spin(8, (a) => <path key={a} d="M0 -9C3.3 -6.6 3 -3.6 0 -2C-3 -3.6 -3.3 -6.6 0 -9Z" fill={INK[a % 90 === 0 ? RED : GREEN]} transform={`rotate(${a})`} />)}
    <circle r="2.7" fill="#fff4d8" />
    <circle r="1.7" fill={INK[RED]} />
  </g>
);

type Placed = readonly [x: number, y: number, color: Ink];
const DOTS: Record<(typeof RANKS)[number], { r: number; at: readonly Placed[] }> = {
  1: { r: 0, at: [] },
  2: { r: 13, at: [[30, 26, GREEN], [30, 58, BLUE]] },
  3: { r: 10.8, at: [[16, 20, BLUE], [30, 42, RED], [44, 64, GREEN]] },
  4: { r: 11.5, at: [[17, 27, BLUE], [43, 27, GREEN], [17, 59, GREEN], [43, 59, BLUE]] },
  5: { r: 10.4, at: [[15, 22, BLUE], [45, 22, GREEN], [30, 42, RED], [15, 62, GREEN], [45, 62, BLUE]] },
  6: { r: 9.9, at: [[18, 20, GREEN], [42, 20, GREEN], [18, 43, RED], [42, 43, RED], [18, 64, RED], [42, 64, RED]] },
  7: { r: 8.6, at: [[13, 17.5, GREEN], [30, 24, GREEN], [47, 30.5, GREEN], [19, 48, RED], [41, 48, RED], [19, 66, RED], [41, 66, RED]] },
  8: { r: 8.4, at: [16, 33.3, 50.6, 68].flatMap((y): Placed[] => [[19, y, BLUE], [41, y, BLUE]]) },
  9: { r: 8.6, at: ([[19, GREEN], [42, RED], [65, BLUE]] as const).flatMap(([y, c]): Placed[] => [[11, y, c], [30, y, c], [49, y, c]]) },
};

// Bamboo

interface StalkProps {
  x: number;
  y: number;
  h: number;
  color: Ink;
  tilt?: number;
  w?: number;
}

const segment = (half: number) =>
  `M-2.7 1C-2 ${half * 0.35} -2 ${half * 0.62} -3.2 ${half - 1.5}Q0 ${half + 1.3} 3.2 ${half - 1.5}C2 ${half * 0.62} 2 ${half * 0.35} 2.7 1Z`;

/** A jointed stalk centred on x, y, rounded by light from the left. */
function Stalk({ x, y, h, color, tilt = 0, w = 1.55 }: StalkProps) {
  const half = h / 2;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${w} 1)`}>
      {[-1, 1].map((end) => (
        <g key={end} transform={`scale(1 ${end})`}>
          <path d={segment(half)} fill={CANE[color]} />
          <path d={`M-2.2 ${half - 2.3}Q0 ${half - 0.9} 2.2 ${half - 2.3}`} stroke="#fff4d8" strokeWidth="0.7" fill="none" opacity="0.85" />
          <path d={`M-.9 3.4V${half - 4}M.8 4.4V${half - 5}`} stroke="#fff4d8" strokeWidth="0.45" strokeLinecap="round" fill="none" opacity="0.6" />
        </g>
      ))}
      <rect x="-3.6" y="-1.6" width="7.2" height="3.2" rx="1.6" fill={CANE[color]} />
      <path d="M-2.7 0Q0 .9 2.7 0" stroke={DEEP[color]} strokeWidth="0.7" fill="none" />
    </g>
  );
}

const row = (y: number, h: number, ...stalks: [number, Ink][]) =>
  stalks.map(([x, color]) => <Stalk key={`${x} ${y}`} x={x} y={y} h={h} color={color} />);

const outline = ({ x, y, h, tilt = 0, w = 1.55 }: StalkProps) => (
  <path key={`${x} ${y}`} d={`${segment(h / 2)}M-3.6 -1.600h7.2v3.200h-7.2Z`} transform={`translate(${x} ${y}) rotate(${tilt}) scale(${w} 1)`} fill="currentColor" />
);
const mirrored = (props: StalkProps) => [outline(props), <g key="end">{outline({ ...props, tilt: (props.tilt ?? 0) + 180 })}</g>];
/** The bare shapes of every stalk in a drawing. */
function stalkOutlines(node: ReactNode): ReactNode {
  return Children.toArray(node).flatMap((child, i): ReactNode[] => {
    if (!isValidElement(child)) return [];
    if (child.type === Stalk) return [<g key={i}>{mirrored(child.props as StalkProps)}</g>];
    return [stalkOutlines((child.props as { children?: ReactNode }).children)];
  });
}

const BAMBOO: Record<(typeof RANKS)[number], ReactNode> = {
  1: BIRD,
  2: [...row(26, 29, [30, GREEN]), ...row(58, 29, [30, BLUE])],
  3: [...row(26, 28, [30, BLUE]), ...row(58, 28, [18, GREEN], [42, GREEN])],
  4: [...row(26, 28, [18, GREEN], [42, BLUE]), ...row(58, 28, [18, BLUE], [42, GREEN])],
  5: [...row(26, 28, [15, GREEN], [45, BLUE]), ...row(42, 30, [30, RED]), ...row(58, 28, [15, BLUE], [45, GREEN])],
  6: [...row(26, 28, [15, GREEN], [30, GREEN], [45, GREEN]), ...row(58, 28, [15, BLUE], [30, BLUE], [45, BLUE])],
  7: [...row(19, 19, [30, RED]), ...row(41, 20, [15, GREEN], [30, BLUE], [45, GREEN]), ...row(64, 20, [15, GREEN], [30, BLUE], [45, GREEN])],
  8: (
    <>
      {row(26, 28, [9, GREEN], [51, GREEN])}
      <Stalk x={23.5} y={26} h={27} w={1.25} color={GREEN} tilt={-27} />
      <Stalk x={36.5} y={26} h={27} w={1.25} color={GREEN} tilt={27} />
      {row(58, 28, [9, BLUE], [51, BLUE])}
      <Stalk x={23.5} y={58} h={27} w={1.25} color={BLUE} tilt={27} />
      <Stalk x={36.5} y={58} h={27} w={1.25} color={BLUE} tilt={-27} />
    </>
  ),
  9: [18, 41, 64].flatMap((y) => row(y, 21, [15, GREEN], [30, RED], [45, BLUE])),
};

// Putting the set together

/** Carving follows the outline of a dot or stalk, not every line inside it. */
const ring = (x: number, y: number, r: number) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill="currentColor" />;

const faces = {} as Record<FaceId, FaceArt>;

for (const n of RANKS) {
  faces[`dots-${n}`] = {
    name: `${n} of Dots`,
    corner: String(n),
    cornerColor: BLUE,
    fillsCorner: n === 3 || n >= 5,
    relief: n === 1 ? ring(30, 42, 25) : DOTS[n].at.map(([x, y]) => ring(x, y, DOTS[n].r)),
    art: n === 1 ? ONE_DOT : DOTS[n].at.map(([x, y, color]) => <Dot key={`${x} ${y}`} x={x} y={y} r={DOTS[n].r} color={color} />),
  };
  faces[`bamboo-${n}`] = { name: `${n} of Bamboo`, corner: String(n), cornerColor: GREEN, fillsCorner: n >= 4 && n !== 7, art: BAMBOO[n], relief: n === 1 ? silhouette(BIRD) : stalkOutlines(BAMBOO[n]) };
  faces[`characters-${n}`] = {
    name: `${n} of Characters`,
    corner: String(n),
    cornerColor: RED,
    art: (
      <>
        <Char of={NUMERALS[n - 1]!} x={32} y={22.5} size={33} color={BLUE} weight={1} />
        <Char of="萬" x={30} y={56} size={42} color={RED} weight={0.6} />
      </>
    ),
  };
}

const wind = (name: string, glyph: Glyph, corner: string): FaceArt => ({
  name,
  corner,
  cornerColor: RED,
  art: <Char of={glyph} x={30} y={43} size={58} color={BLUE} weight={0.8} />,
});
faces['wind-east'] = wind('East Wind', '東', 'E');
faces['wind-south'] = wind('South Wind', '南', 'S');
faces['wind-west'] = wind('West Wind', '西', 'W');
faces['wind-north'] = wind('North Wind', '北', 'N');

faces['dragon-red'] = {
  name: 'Red Dragon', corner: 'R', cornerColor: RED,
  art: <Char of="中" x={30} y={44} size={62} color={RED} weight={1.2} />,
};
faces['dragon-green'] = {
  name: 'Green Dragon', corner: 'G', cornerColor: GREEN,
  art: <Char of="發" x={30} y={44} size={58} color={GREEN} weight={0.8} />,
};
faces['dragon-white'] = {
  name: 'White Dragon', corner: 'Wh', cornerColor: BLUE,
  art: (
    <g fill="none" stroke={BLUE} strokeLinejoin="round">
      <rect x="11" y="20" width="38" height="48" rx="2.5" strokeWidth="3.4" />
      <rect x="17" y="26" width="26" height="36" rx="1.5" strokeWidth="1.3" />
      <path d="M11 30 h6 M11 58 h6 M43 30 h6 M43 58 h6 M21 20 v6 M39 20 v6 M21 62 v6 M39 62 v6" strokeWidth="1.6" />
    </g>
  ),
};

Object.assign(faces, botanicals(Char), seasons(Char));
for (const face of Object.values(faces)) face.relief ??= silhouette(face.art);

export const CHINESE: Theme = { id: 'chinese', name: 'Traditional Chinese', defs: <>{INK_DEFS}{BIRD_DEFS}{BOTANICAL_DEFS}</>, faces,
  preview: ['bamboo-1', 'flower-plum', 'dragon-red'],
  families: [
    {
      title: 'Any two flowers match',
      text: 'The four flowers all look different, and any two make a pair.',
      label: 'Plum flower and orchid flower, both outlined.',
      show: ['flower-plum', 'flower-orchid'],
    },
    {
      title: 'Any two seasons match',
      text: 'The four seasons work the same way. A flower never matches a season.',
      label: 'Spring and winter, both outlined.',
      show: ['season-spring', 'season-winter'],
    },
  ],
};
