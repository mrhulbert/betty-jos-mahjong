import type { FC, ReactNode } from 'react';
import type { FaceId } from '../../engine/tiles';
import type { FaceArt } from '../theme';
import type { Glyph } from './glyphs';
import { around, Blend, brush, Glow, leaf, roundPetal, silhouette, WASH, wobble, type Point } from './paint';
import { BLUE, GREEN, RED } from './ink';

type CharProps = { of: Glyph; x: number; y: number; size: number; color: string; weight?: number };

/** Petals and leaves are drawn pointing up, so down a blend means from tip to base. */
export const BOTANICAL_DEFS = (
  <>
    <Blend id="leaf-a" to={[0, 1]} list={[[0, '#7fae4e'], [0.5, '#3c8246'], [1, '#14503a']]} />
    <Blend id="leaf-b" to={[0, 1]} list={[[0, '#4c8f5c'], [0.6, '#1d6547'], [1, '#0e4230']]} />
    <Blend id="blade" list={[[0, '#6ea356'], [0.5, '#2b7549'], [1, '#124a36']]} />
    <Blend id="plum-petal" to={[0, 1]} list={[[0, '#f7c3cd'], [0.45, '#e5738c'], [1, '#a81f45']]} />
    <Blend id="orchid-petal" to={[0, 1]} list={[[0, '#dcc0ea'], [0.5, '#a473c4'], [1, '#64348a']]} />
    <Blend id="mum-outer" to={[0, 1]} list={[[0, '#f5c95a'], [0.55, '#dd9320'], [1, '#98530c']]} />
    <Blend id="mum-inner" to={[0, 1]} list={[[0, '#fde79a'], [0.6, '#f0b335'], [1, '#bd7212']]} />
    <Blend id="lotus-petal" to={[0, 1]} list={[[0, '#e0557e'], [0.4, '#f09fb6'], [1, '#fdeae6']]} />
    <Blend id="pad" list={[[0, '#7cb26a'], [0.5, '#33805a'], [1, '#145040']]} />
    <Blend id="maple-a" to={[0, 1]} list={[[0, '#e46a2b'], [0.55, '#c23a1d'], [1, '#84180f']]} />
    <Blend id="maple-b" to={[0, 1]} list={[[0, '#f4bd4b'], [0.55, '#dd7f22'], [1, '#b04a14']]} />
    <Blend id="culm" to={[1, 0]} list={[[0, '#3b7c40'], [0.3, '#a5cb78'], [0.6, '#4f9250'], [1, '#1f5733']]} />
    <Blend id="pine" to={[0, 1]} list={[[0, '#3c7f63'], [1, '#0c3f33']]} />
    <Blend id="snow" to={[0, 1]} list={[[0, '#ffffff'], [1, '#c3d6e8']]} />
    <Glow id="wash-pink" list={[[0, '#f6c9d0', 0.75], [0.6, '#f6d5d3', 0.4], [1, '#f6d5d3', 0]]} />
    <Glow id="wash-sun" list={[[0, '#f59a3c', 0.85], [0.35, '#f7bd63', 0.55], [1, '#f9dc9a', 0]]} />
    <Glow id="wash-water" list={[[0, '#6db0c0', 0.6], [0.6, '#93c6cd', 0.35], [1, '#a5d0d2', 0]]} />
    <Glow id="wash-amber" list={[[0, '#f0b868', 0.55], [0.6, '#f3cd92', 0.3], [1, '#f3cd92', 0]]} />
    <Glow id="wash-frost" list={[[0, '#7fa3c8', 0.8], [0.6, '#a3bfd9', 0.5], [1, '#bdd2e4', 0]]} />
  </>
);

const Wash = ({ tint, x = 30, y = 42, rx = 28, ry = 30 }: { tint: string; x?: number; y?: number; rx?: number; ry?: number }) => (
  <ellipse className={WASH} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#wash-${tint})`} />
);

const Leaf = ({ x, y, a, l, w = l * 0.3, tone = 'a', bend = 0 }: { x: number; y: number; a: number; l: number; w?: number; tone?: 'a' | 'b'; bend?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a})`}>
    <path d={leaf(l, w, 0.42, bend)} fill={`url(#leaf-${tone})`} />
    <path d={`M0 -1Q${bend * 0.3} ${-l * 0.5} ${bend * 0.85} ${-l * 0.88}`} stroke="#d7e6ae" strokeWidth="0.4" fill="none" opacity="0.75" />
  </g>
);

// Flowers: one cut stem each

function PlumBlossom({ x, y, s, turn = 0 }: { x: number; y: number; s: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      {around(5).map((a, i) => (
        <path key={a} d={roundPetal(8.4 + wobble(i + x) * 0.5, 8.6)} fill="url(#plum-petal)" stroke="#8f1f3a" strokeWidth="0.35" transform={`rotate(${a})`} />
      ))}
      <path d={around(10).map((a, i) => {
        const t = ((a + 18) * Math.PI) / 180;
        const l = 4.1 + wobble(i) * 0.7;
        return `M0 0L${(Math.sin(t) * l).toFixed(1)} ${(-Math.cos(t) * l).toFixed(1)}`;
      }).join('')} stroke="#fff0c4" strokeWidth="0.45" fill="none" />
      {around(10).map((a, i) => <circle key={a} cy={-4.3 - wobble(i) * 0.7} r="0.62" fill="#f2b932" transform={`rotate(${a + 18})`} />)}
      <circle r="1.1" fill="#d8e08a" />
    </g>
  );
}
const Bud = ({ x, y, a, s = 1 }: { x: number; y: number; a: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d={roundPetal(6, 5.6)} fill="url(#plum-petal)" stroke="#8f1f3a" strokeWidth="0.35" />
    <path d="M-2 -.3Q-2 -2.6 -.8 -2.600L0 -1.400L.8 -2.600Q2 -2.6 2 -.3Q0 1.4 -2 -.3Z" fill="#6f2b2e" />
  </g>
);

const plum = (
  <>
    <path d={brush([[6, 70, 4.6], [13, 61, 4], [17, 53, 3.2], [27, 47, 3], [34, 41, 2.4], [39, 30, 1.8], [44.5, 23, 1.1], [46.5, 18.5, 0.5]])} fill="url(#bark)" />
    <path d={brush([[18, 52, 2.3], [16, 42, 1.7], [18, 33, 1.3], [14, 24, 0.5]])} fill="url(#bark)" />
    <path d={brush([[33, 42, 1.8], [41, 44, 1.5], [50, 51, 0.9], [54, 52, 0.4]])} fill="url(#bark)" />
    <path d="M10 65.500q3 -2.6 4.5 -6M20 51q4 -1.6 7 -4M36 38q1.6 -4 3.5 -7.5" stroke="#d7b283" strokeWidth="0.5" fill="none" opacity="0.8" />
    <Bud x={14.5} y={25} a={-16} s={0.85} />
    <Bud x={46.5} y={19.5} a={10} s={0.85} />
    <Bud x={53} y={52} a={108} s={0.95} />
    <Bud x={43.5} y={25} a={78} s={0.8} />
    <PlumBlossom x={18} y={38} s={0.95} turn={14} />
    <PlumBlossom x={37} y={35} s={1.28} turn={-10} />
    <PlumBlossom x={25} y={54} s={1.1} turn={30} />
    <PlumBlossom x={44} y={55} s={0.78} turn={50} />
  </>
);

const OrchidBloom = ({ x, y, s, turn = 0 }: { x: number; y: number; s: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`} stroke="#4d2169">
    {[0, 122, 238].map((a) => <path key={a} d={leaf(13.5, 5.6, 0.55)} fill="url(#orchid-petal)" strokeWidth="0.35" transform={`rotate(${a})`} />)}
    {[62, -62].map((a) => <path key={a} d={leaf(11.8, 7.6, 0.6)} fill="url(#orchid-petal)" strokeWidth="0.35" transform={`rotate(${a})`} />)}
    {[0, 62, 122, 238, 298].map((a) => <path key={a} d="M-.8 -2L-1.2 -8.500M.8 -2L1.2 -8.500M0 -2V-9.5" stroke="#71409a" strokeWidth="0.28" fill="none" transform={`rotate(${a})`} />)}
    <path d="M-1.6 -.6C-4.6 2 -4.3 7 -1.5 8.300Q0 7.2 1.5 8.300C4.3 7 4.6 2 1.6 -.6Z" fill="#fbeef2" strokeWidth="0.4" />
    <path d="M-1.7 3.400h.1M1.7 3.400h.1M-1.9 5.400h.1M1.9 5.400h.1M0 4.600h.1M0 6.400h.1" stroke="#b02a5b" strokeWidth="1" strokeLinecap="round" fill="none" />
    <ellipse cy="0.2" rx="1.5" ry="1.9" fill="#f0bf3c" strokeWidth="0.3" />
  </g>
);

const blade = (...points: Point[]) => <path d={brush(points, 6)} fill="url(#blade)" />;
const orchid = (
  <>
    {blade([30, 71, 2.5], [25, 54, 3.2], [15, 41, 2.5], [3, 37, 0.3])}
    {blade([31, 71, 2.5], [35, 52, 3.2], [45, 38, 2.4], [56, 35, 0.3])}
    <path d={brush([[30, 70, 1.6], [30, 52, 1.5], [27, 38, 1.2], [24, 28, 0.9]])} fill="#6c9a45" />
    <path d={brush([[30, 54, 1.3], [36, 48, 1.1], [42, 45, 0.9]])} fill="#6c9a45" />
    {blade([29, 71, 2.5], [22, 60, 3], [13, 56, 2], [4, 59, 0.3])}
    {blade([32, 71, 2.5], [39, 61, 3], [47, 58, 2.1], [56, 62, 0.3])}
    {blade([31, 71, 2], [33, 62, 2.6], [39, 52, 0.3])}
    <path d="M29 66C25 54 17 43 8 39M32 66C36 53 44 42 52 37" stroke="#cfe2a2" strokeWidth="0.45" fill="none" opacity="0.8" />
    <OrchidBloom x={23} y={26} s={1.12} turn={-12} />
    <OrchidBloom x={43.5} y={43} s={0.84} turn={20} />
  </>
);

const petals = (count: number, length: number, width: number, fill: string, offset: number, line: string) =>
  around(count).map((a, i) => (
    <path
      key={`${count} ${a}`}
      d={leaf(length * (1 + wobble(i + count) * 0.07), width, 0.72, wobble(i * 3 + count) * 1.3)}
      fill={fill}
      stroke={line}
      strokeWidth="0.35"
      transform={`rotate(${a + offset + wobble(i) * 3})`}
    />
  ));
const LobedLeaf = ({ x, y, a, s }: { x: number; y: number; a: number; s: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d="M0 0C-3 -1.5 -6.5 -2.5 -6.5 -6C-4.8 -5.5 -4.5 -6 -4.8 -7.500C-7 -8.5 -7 -12 -5.5 -13.500C-4.3 -11.8 -3.3 -12.3 -3 -14C-3.4 -16.5 -1.5 -19 0 -20.500C1.5 -19 3.4 -16.5 3 -14C3.3 -12.3 4.3 -11.8 5.5 -13.500C7 -12 7 -8.5 4.8 -7.500C4.5 -6 4.8 -5.5 6.5 -6C6.5 -2.5 3 -1.5 0 0Z" fill="url(#leaf-b)" />
    <path d="M0 -1V-17.500M0 -5L-4.5 -5M0 -5L4.5 -5M0 -9.500L-4.5 -11.500M0 -9.500L4.5 -11.5" stroke="#bfd79b" strokeWidth="0.5" fill="none" opacity="0.8" />
  </g>
);
const chrysanthemum = (
  <>
    <path d={brush([[32, 40, 2.3], [32.5, 54, 2.2], [30, 71, 2.8]])} fill="url(#blade)" />
    <LobedLeaf x={31.5} y={65} a={-62} s={1.05} />
    <LobedLeaf x={32} y={60} a={58} s={1} />
    <g transform="translate(30 32)">
      {petals(20, 21.5, 5, 'url(#mum-outer)', 0, '#8a4a0a')}
      {petals(17, 16.5, 4.8, 'url(#mum-outer)', 9, '#8a4a0a')}
      {petals(14, 12, 4.4, 'url(#mum-inner)', 4, '#a5620f')}
      {petals(10, 7.8, 3.8, 'url(#mum-inner)', 15, '#a5620f')}
      {petals(6, 4.4, 3, 'url(#mum-inner)', 0, '#a5620f')}
      <circle r="1.3" fill="#c98a1c" />
    </g>
  </>
);

const Culm = ({ x, tilt, width, joints }: { x: number; tilt: number; width: number; joints: readonly number[] }) => (
  <g transform={`translate(${x} 71) rotate(${tilt})`}>
    {joints.slice(1).map((top, i) => {
      const base = joints[i]!;
      const w = width / 2;
      return (
        <g key={top}>
          <path d={`M${-w * 1.12} ${-base}C${-w * 0.86} ${-base - 3} ${-w * 0.86} ${-top + 3} ${-w * 1.12} ${-top + 0.7}H${w * 1.12}C${w * 0.86} ${-top + 3} ${w * 0.86} ${-base - 3} ${w * 1.12} ${-base}Z`} fill="url(#culm)" />
          <path d={`M${-w * 1.3} ${-top + 0.1}Q0 ${-top + 1.1} ${w * 1.3} ${-top + 0.1}`} stroke="#1a4a2c" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        </g>
      );
    })}
  </g>
);
const bambooPlant = (
  <>
    <Culm x={38} tilt={4} width={3.4} joints={[0, 11, 23, 35, 46, 55]} />
    <Culm x={24} tilt={-3} width={5.2} joints={[0, 14, 29, 43, 56, 61]} />
    <path d="M21.8 41Q16 38 12 39M23 27Q31 23 36 24M40 36Q46 32 50 33M39 47Q44 47 48 50" stroke="#3f7a45" strokeWidth="0.8" fill="none" />
    {([
      [13, 39, -112, 15, 'a'], [14, 39, -142, 15, 'b'], [16, 38.5, -72, 13, 'a'], [17, 39, -170, 12, 'b'],
      [35, 24, 72, 17, 'a'], [34, 24, 104, 17, 'b'], [32, 24, 136, 14, 'a'], [33, 24, 40, 12, 'b'],
      [49, 33, 128, 14, 'a'], [47, 33.5, 162, 15, 'b'], [47, 33, 84, 9, 'a'],
      [47, 50, 118, 12, 'a'], [46, 49.5, 150, 14, 'b'],
      [21, 14, -60, 14, 'a'], [21, 14, -95, 13, 'b'], [22, 13, 50, 11, 'a'],
    ] as const).map(([x, y, a, l, tone], i) => <Leaf key={i} x={x} y={y} a={a} l={l} w={4.3} tone={tone} bend={wobble(i) * 1.6} />)}
  </>
);

export function botanicals(Char: FC<CharProps>): Partial<Record<FaceId, FaceArt>> {
  const flower = (name: string, glyph: Glyph, drawing: ReactNode): FaceArt => {
    const art = (
      <>
        <g transform="translate(1 6) scale(0.89)">{drawing}</g>
        <Char of={glyph} x={52} y={10} size={12} color={RED} />
      </>
    );
    return { name: `${name} (Flower)`, family: 'FLOWER', cornerColor: RED, art, relief: silhouette(art) };
  };
  return {
    'flower-plum': flower('Plum', '梅', plum),
    'flower-orchid': flower('Orchid', '蘭', orchid),
    'flower-chrysanthemum': flower('Chrysanthemum', '菊', chrysanthemum),
    'flower-bamboo': flower('Bamboo Plant', '竹', bambooPlant),
  };
}

// Seasons: small painted scenes, open at the edges, so they never read as a cut stem

const BLOSSOM = Array.from({ length: 64 }, (_, i) => {
  const a = i * 2.39996;
  const d = Math.sqrt((i + 0.5) / 64);
  return { x: 30 + Math.cos(a) * d * 20 + wobble(i) * 1.2, y: 31 + Math.sin(a) * d * 14 + wobble(i + 9) * 1.2, r: 2.7 + wobble(i * 5) * 0.8, i };
}).sort((p, q) => q.y - p.y);

const spring = (
  <>
    <Wash tint="pink" y={38} />
    <path d="M2 65C14 56 27 58 36 61C45 63 52 60 58 61L56 70C40 73 18 73 4 70Z" fill="url(#leaf-a)" />
    <path d={brush([[28, 66, 6], [30, 57, 3.8], [29, 48, 3.2], [33, 38, 2], [36, 26, 0.8]])} fill="url(#bark)" />
    <path d={brush([[29.5, 51, 2.4], [22, 42, 1.7], [15, 33, 0.7]])} fill="url(#bark)" />
    <path d={brush([[30.5, 46, 2], [39, 40, 1.4], [45, 32, 0.6]])} fill="url(#bark)" />
    {BLOSSOM.map(({ x, y, r, i }) => (
      <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(1)} fill={['#f7cdd6', '#eea0b4', '#e07f9b', '#f3b7c6'][i % 4]} />
    ))}
    {BLOSSOM.filter(({ i }) => i % 3 === 0).map(({ x, y, i }) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="0.8" fill="#b43a62" />)}
    {([[12, 50, 20], [45, 51, -30], [50, 44, 50], [17, 57, 70], [40, 57, 10]] as const).map(([x, y, a]) => (
      <ellipse key={x} rx="1.7" ry="0.9" fill="#e07f9b" transform={`translate(${x} ${y}) rotate(${a})`} />
    ))}
    <path d="M9 64.500l-1 -4M11 64l.5 -4M47 65l-.6 -4M49.5 65l1 -3.6" stroke="#2f7443" strokeWidth="0.7" fill="none" strokeLinecap="round" />
  </>
);

const summer = (
  <>
    <Wash tint="sun" x={39} y={23} rx={19} ry={19} />
    <circle cx="39" cy="23" r="6" fill="#e2562a" />
    <Wash tint="water" y={60} ry={15} />
    <path d="M4 60q6 -1.8 12 0M42 66q6 -1.8 13 0M8 69q8 -1.8 15 0" stroke="#3f8796" strokeWidth="0.8" fill="none" strokeLinecap="round" />
    <path d={brush([[29, 68, 1.7], [30, 58, 1.7], [28, 48, 1.6]])} fill="#4f8a49" />
    <path d={brush([[13, 68, 1.3], [12, 52, 1.3], [14, 36, 1.1]])} fill="#4f8a49" />
    <ellipse cx="43" cy="59" rx="13.5" ry="5.2" fill="url(#pad)" />
    <ellipse cx="14" cy="63.5" rx="11.5" ry="4.3" fill="url(#pad)" />
    <path d="M43 59L31 57.500M43 59L36 55.200M43 59L48 54.600M43 59L55.5 57.500M43 59L53 62.500M43 59L40 63.800M14 63.500L4 62M14 63.500L11 59.600M14 63.500L23 61.500M14 63.500L19 67" stroke="#cfe5a8" strokeWidth="0.4" fill="none" opacity="0.8" />
    <g transform="translate(14 37)">
      {[-14, 14, 0].map((a) => <path key={a} d={leaf(12, 5.6, 0.45)} fill="url(#lotus-petal)" stroke="#a93560" strokeWidth="0.35" transform={`rotate(${a})`} />)}
    </g>
    <g transform="translate(28 51)">
      {[-78, 78, -56, 56, -34, 34].map((a) => <path key={a} d={leaf(18, 7.8, 0.55)} fill="url(#lotus-petal)" stroke="#a93560" strokeWidth="0.35" transform={`rotate(${a})`} />)}
      <ellipse cy="-7" rx="4" ry="2.8" fill="#eebf45" />
      {[-15, 15, 0].map((a) => <path key={a} d={leaf(17.5, 8.4, 0.5)} fill="url(#lotus-petal)" stroke="#a93560" strokeWidth="0.35" transform={`rotate(${a})`} />)}
      {[-48, 48].map((a) => <path key={a} d={leaf(12.5, 7.4, 0.5)} fill="url(#lotus-petal)" stroke="#a93560" strokeWidth="0.35" transform={`rotate(${a})`} />)}
      <path d="M0 -3V-14M-1.6 -4L-2.6 -12M1.6 -4L2.6 -12" stroke="#d9819c" strokeWidth="0.3" fill="none" />
    </g>
  </>
);

const MAPLE = 'M0 0C-.6 -1 -1.4 -1.6 -2.6 -1.500L-9 -.2L-7.6 -2.800L-13 -6.200L-10.6 -7.200L-11.8 -11.400L-7.6 -10.300L-6.6 -11.900L-3.9 -8.900L-5 -15L-2.6 -14L0 -20L2.6 -14L5 -15L3.9 -8.900L6.6 -11.900L7.6 -10.300L11.8 -11.400L10.6 -7.200L13 -6.200L7.6 -2.800L9 -.2L2.6 -1.500C1.4 -1.6 .6 -1 0 0Z';
const Maple = ({ x, y, a, s, tone }: { x: number; y: number; a: number; s: number; tone: 'a' | 'b' }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d="M0 -1Q.6 3 0 6.5" stroke="#7c2d12" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    <path d={MAPLE} fill={`url(#maple-${tone})`} stroke="#7c2210" strokeWidth="0.4" strokeLinejoin="round" />
    <path d="M0 -.5V-17M0 -1.500L-10 -6.600M0 -1.500L10 -6.600M0 -1L-7 -1.400M0 -1L7 -1.400M0 -7L-3 -11.500M0 -7L3 -11.500M-5 -4.100L-8.5 -9M5 -4.100L8.5 -9" stroke="#fbdba0" strokeWidth="0.45" fill="none" opacity="0.85" />
  </g>
);
const autumn = (
  <>
    <Wash tint="amber" y={40} />
    <g transform="translate(60 0) scale(-1 1)">
    <path d={brush([[56, 12, 3], [46, 17, 2.5], [35, 19, 1.9], [22, 15, 1.3], [8, 16, 0.5]])} fill="url(#bark)" />
    <path d={brush([[44, 17.5, 1.7], [43, 25, 1.2], [45, 31, 0.5]])} fill="url(#bark)" />
    <Maple x={13} y={17} a={196} s={0.82} tone="b" />
    <Maple x={45} y={27} a={166} s={0.98} tone="b" />
    <Maple x={28} y={22} a={184} s={1.42} tone="a" />
    </g>
    <Maple x={16} y={66} a={-38} s={0.72} tone="a" />
    <Maple x={45} y={68} a={24} s={0.6} tone="b" />
  </>
);

/** A bough of needles under a cap of snow. */
const Bough = ({ x, y, w, flip = 1 }: { x: number; y: number; w: number; flip?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${flip} 1)`}>
    <path d={Array.from({ length: 13 }, (_, i) => `M${((i / 12) * w).toFixed(1)} ${(Math.sin(i / 3) * 0.6).toFixed(1)}l${(1.6 + wobble(i) * 0.8).toFixed(1)} ${(5.6 + wobble(i + 4)).toFixed(1)}`).join('')} stroke="url(#pine)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <path d={`M-1 1Q${w * 0.3} 3.6 ${w * 0.6} 2.800T${w + 2} 3.600L${w} .5Q${w * 0.5} -3 -1 -1Z`} fill="#15503f" />
    <path d={`M-1.5 .8Q${w * 0.1} -3.8 ${w * 0.35} -3.400Q${w * 0.6} -3.8 ${w * 0.8} -1.600Q${w + 2} -1.2 ${w + 1.6} 1.400Q${w * 0.8} .4 ${w * 0.6} 1.500Q${w * 0.35} .6 ${w * 0.2} 1.600Z`} fill="url(#snow)" stroke="#8fabc6" strokeWidth="0.3" />
  </g>
);
const winter = (
  <>
    <Wash tint="frost" />
    <path d="M2 52L13 36L19 42L30 26L42 42L47 37L58 52V60H2Z" fill="#7f9dbf" opacity="0.75" />
    <path d="M30 26L23.5 35.500L27 34.500L29 38L32 34.500L36 35Z M13 36L9 42L13 41L16 41.500L16.5 39.600Z M47 37L44 40.300L47 40.500L50 42Z" fill="#f7fbff" />
    <path d="M2 62C14 55 26 58 36 60C46 61 52 58 58 60L56 70C40 73 18 73 4 70Z" fill="url(#snow)" stroke="#9db7cf" strokeWidth="0.35" />
    <path d={brush([[24, 66, 4.6], [26, 54, 3.3], [22, 42, 2.8], [26, 30, 2.1], [25, 20, 1]])} fill="url(#bark)" />
    <Bough x={25.5} y={53} w={21} />
    <Bough x={22.5} y={45} w={15} flip={-1} />
    <Bough x={24} y={37.5} w={18} />
    <Bough x={25.5} y={30} w={13} flip={-1} />
    <Bough x={25} y={23} w={11} />
    <Bough x={26.5} y={19} w={8} flip={-1} />
    {([[10, 22], [45, 20], [52, 33], [8, 56], [39, 27], [54, 50], [14, 12], [37, 12], [47, 46]] as const).map(([x, y], i) => (
      <circle key={x} cx={x} cy={y} r={i % 2 ? 1.2 : 0.8} fill="#fff" stroke="#7f9dbf" strokeWidth="0.25" />
    ))}
  </>
);

export function seasons(Char: FC<CharProps>): Partial<Record<FaceId, FaceArt>> {
  const season = (name: string, glyph: Glyph, color: string, drawing: ReactNode): FaceArt => {
    const art = (
      <>
        <g transform="translate(2.4 5.8) scale(0.92 0.91)">{drawing}</g>
        <Char of={glyph} x={52} y={10} size={12} color={color} />
      </>
    );
    return { name: `${name} (Season)`, family: 'SEASON', cornerColor: BLUE, art, relief: silhouette(art) };
  };
  return {
    'season-spring': season('Spring', '春', GREEN, spring),
    'season-summer': season('Summer', '夏', RED, summer),
    'season-autumn': season('Autumn', '秋', '#8a3d10', autumn),
    'season-winter': season('Winter', '冬', BLUE, winter),
  };
}
