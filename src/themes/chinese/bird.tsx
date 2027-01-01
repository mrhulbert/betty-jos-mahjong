import { BLUE, GREEN, INK, RED } from './ink';
import { Blend, brush, leaf } from './paint';

export const BIRD_DEFS = (
  <>
    <Blend id="bird-plume" to={[0, 1]} list={[[0, '#3f9f78'], [0.5, '#1a7a55'], [1, '#0b4d35']]} />
    <Blend id="bird-plume-2" to={[0, 1]} list={[[0, '#4f86c4'], [0.5, '#245a9c'], [1, '#12315f']]} />
    <Blend id="bird-body" list={[[0, '#4a86c9'], [0.4, '#23559b'], [1, '#0f2a57']]} />
    <Blend id="bark" to={[0, 1]} list={[[0, '#a77a4c'], [0.5, '#7a4f2b'], [1, '#4b2e17']]} />
  </>
);

/** One tail feather: a tapering vane, its quill, fine barbs and an eye near the tip. */
function Plume({ x, y, turn, length, blue }: { x: number; y: number; turn: number; length: number; blue: boolean }) {
  const barbs = Array.from({ length: 8 }, (_, i) => {
    const at = -length * (0.3 + i * 0.065);
    return `M0 ${at.toFixed(1)}l-2.5 -2.6M0 ${at.toFixed(1)}l2.5 -2.6`;
  }).join('');
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d={leaf(length, 8.6, 0.72)} fill={blue ? 'url(#bird-plume-2)' : 'url(#bird-plume)'} />
      <path d={barbs} stroke="#e9f3d6" strokeWidth="0.42" opacity="0.6" fill="none" />
      <path d={`M0 -4V${-length * 0.94}`} stroke="#f3e3ae" strokeWidth="0.6" fill="none" />
      <g transform={`translate(0 ${-length * 0.8})`}>
        <ellipse rx="2.9" ry="3.7" fill="#d9a63c" />
        <ellipse cy="0.3" rx="2.1" ry="2.7" fill={RED} />
        <ellipse cy="0.7" rx="1.1" ry="1.5" fill="#12264d" />
      </g>
    </g>
  );
}

const scales = ([[17.2, 38, 4], [15.9, 42, 4], [16.3, 46, 4]] as const)
  .flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => `M${(x + i * 2.7).toFixed(1)} ${y}q1.35 2.1 2.7 0`))
  .join('');

/** A peacock on a branch stands for the one of bamboo. */
export const BIRD = (
  <g strokeLinecap="round" strokeLinejoin="round">
    {([[88, 29, false], [66, 33, true], [47, 36, false], [29, 38.5, true], [12, 38, false]] as const).map(([turn, length, blue]) => (
      <Plume key={turn} x={28} y={52} turn={turn} length={length} blue={blue} />
    ))}
    <path d={brush([[5, 71.5, 1.5], [16, 69.5, 3], [30, 70.5, 3.6], [44, 68.5, 2.8], [55, 66, 1]])} fill="url(#bark)" />
    <path d={leaf(8, 4)} transform="translate(46 68) rotate(62)" fill={INK[GREEN]} />
    <path d={leaf(7, 3.6)} transform="translate(13 69.5) rotate(-60)" fill={INK[GREEN]} />
    <g stroke="#b9771d" strokeWidth="1.3" fill="none">
      <path d="M23 58V67.5M27.5 58.5V67.8" />
      <path d="M20.6 68.6L23 67.3L25.2 68.7M25.4 69L27.5 67.6L29.9 69" strokeWidth="1" />
    </g>
    <path d="M14.2 27C12.6 34 9.8 42.5 14 50.5C18.4 58.8 29.5 62 36.5 54.5C39.6 51 36 45 30 41.8C24.5 39 21.9 34.5 22.9 28.4Z" fill="url(#bird-body)" />
    <path d={scales} stroke="#a9cbee" strokeWidth="0.6" fill="none" opacity="0.85" />
    {/* Wing: coverts over long flight feathers */}
    <g transform="translate(21 44.5)">
      {[112, 101, 90].map((a, i) => <path key={a} d={leaf(17.5 - i, 5)} transform={`rotate(${a})`} fill={INK[GREEN]} />)}
      {[118, 104, 90, 78].map((a) => <path key={a} d={leaf(12.5, 4.6, 0.6)} transform={`rotate(${a})`} fill={INK[RED]} />)}
      {[120, 104, 88, 74].map((a) => <path key={a} d={leaf(7.4, 4.2, 0.6)} transform={`rotate(${a})`} fill="#dba33a" />)}
      <path d="M4.5 1.2L15 4.4M4.8 -.3L15.6 .6M4 2.8L12.8 7.2" stroke="#fff3d2" strokeWidth="0.45" fill="none" opacity="0.8" />
    </g>
    {/* Head */}
    <path d="M17.5 21.3L14 13.6M19 20.8L18.3 12M20.6 21L22.9 13" stroke="#0f5c41" strokeWidth="0.7" fill="none" />
    <g fill={INK[RED]}><circle cx="13.8" cy="12.9" r="1.6" /><circle cx="18.2" cy="11.2" r="1.7" /><circle cx="23.2" cy="12.3" r="1.6" /></g>
    <circle cx="18.3" cy="25.4" r="5.1" fill="url(#bird-body)" />
    <path d="M14.1 23.6L7.4 27L14.4 28.2Z" fill="#d5902a" />
    <path d="M8.4 26.9L14 26" stroke="#7a4710" strokeWidth="0.5" fill="none" />
    <ellipse cx="17" cy="24.9" rx="2.2" ry="1.9" fill="#fff8e7" />
    <circle cx="16.7" cy="25" r="1.1" fill="#1d1a14" />
    <circle cx="16.3" cy="24.6" r="0.35" fill="#fff" />
    <path d="M14.8 29.4C16.4 31 19.8 31.3 22.2 29.8" stroke="#dba33a" strokeWidth="0.9" fill="none" />
    <path d="M21.3 24.6q1.6 1 1.4 3" stroke={BLUE} strokeWidth="0.5" fill="none" />
  </g>
);
