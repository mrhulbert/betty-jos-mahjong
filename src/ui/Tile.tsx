import { memo, type ReactNode } from 'react';
import { FACES, type FaceId } from '../engine/tiles';
import { faceSymbolId, type Theme } from '../themes/theme';

/**
 * One tile is drawn in tile units: a 60 by 80 cell plus DEPTH of thickness.
 * The base fills the cell and the face sits up and to the left of it, so
 * neighbours hide the sides they cover and only exposed edges show.
 */
export const CELL_W = 60;
export const CELL_H = 80;
export const DEPTH = 10;
/** How far shadows reach past the cell. Drawn outside the tile's own box, so they never catch a tap. */
export const SHADOW = 9;
const FACE_W = CELL_W - 1;
const FACE_H = CELL_H - 1;
const ROUND = 8.5;
const LAYERS = 5;
const GRAINS = 6;
export const TILE_BOX = { x: -DEPTH, y: -DEPTH, w: CELL_W + DEPTH, h: CELL_H + DEPTH };

/** Ivory for each layer: lit corner, middle, far corner. Lower layers sit deeper in the shade. */
const IVORY = [
  ['#f0e4c6', '#e6d6b2', '#d6c296'],
  ['#f7edd5', '#efe1c2', '#e0cea6'],
  ['#fdf6e5', '#f8eed6', '#ebdcb9'],
  ['#fffaec', '#fcf3de', '#f0e2c2'],
  ['#fffdf5', '#fff8e7', '#f5e9cc'],
] as const;

/** Long, faint growth lines like those in bone. Each pattern wanders its own way. */
const grainLines = (n: number, strong: boolean) =>
  Array.from({ length: strong ? 5 : 11 }, (_, i) => {
    const x = (strong ? 7 + i * 21 : 2 + i * 9) + Math.sin(i * 5.1 + n * 2.3) * 4;
    const sway = Math.sin(i * 2.7 + n * 1.9) * 5;
    return `M${x.toFixed(1)} -2C${(x + sway).toFixed(1)} 30 ${(x - sway).toFixed(1)} 66 ${x.toFixed(1)} 102`;
  }).join('');

const ivoryId = (theme: Theme, layer: number) => `${theme.id}-ivory-${layer}`;

/** Every face once, for tiles to reference, and the ivory they are cut from. Mount one per page. */
export const FaceSprites = memo(function FaceSprites({ theme, labels }: { theme: Theme; labels: boolean }) {
  return (
    <SpriteSheet theme={theme} labels={labels} faces={FACES}>
      {/* The rounded edge: bright where it turns to the light, tan where it turns away. */}
        <linearGradient id="tile-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.6" stopColor="#b79f6c" stopOpacity="0.15" />
          <stop offset="1" stopColor="#a48a55" stopOpacity="0.75" />
        </linearGradient>
        <radialGradient id="tile-sheen" cx="0.24" cy="0.14" r="0.62" gradientTransform="scale(1 0.8)">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tile-side" x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0" stopColor="#d9c79c" />
          <stop offset="0.86" stopColor="#dccba3" />
          <stop offset="1" stopColor="#bda878" />
        </linearGradient>
        <linearGradient id="tile-back" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b8a61" />
          <stop offset="1" stopColor="#0e4a33" />
        </linearGradient>
        {Array.from({ length: GRAINS }, (_, n) => (
          <pattern key={n} id={`grain-${n}`} width="100" height="100" patternUnits="userSpaceOnUse" patternTransform={`translate(${n * 17} ${n * 31}) rotate(${n * 2.4 - 6})`}>
            <path d={grainLines(n, false)} stroke="#b59a63" strokeWidth="0.5" fill="none" opacity="0.22" />
            <path d={grainLines(n + 3, true)} stroke="#a98a50" strokeWidth="1.5" fill="none" opacity="0.1" />
          </pattern>
        ))}
    </SpriteSheet>
  );
});

/** A few faces of a set that is not in play. It borrows the edges and grain from FaceSprites. */
export const PreviewSprites = memo(function PreviewSprites({ theme, labels }: { theme: Theme; labels: boolean }) {
  return <SpriteSheet theme={theme} labels={labels} faces={theme.preview} />;
});

function SpriteSheet({ theme, labels, faces, children }: { theme: Theme; labels: boolean; faces: readonly FaceId[]; children?: ReactNode }) {
  return (
    <svg className="sprites" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {(theme.ivory ?? IVORY).map(([lit, middle, far], z) => (
          <linearGradient key={z} id={ivoryId(theme, z)} x1="0.05" y1="0" x2="0.95" y2="1">
            <stop offset="0" stopColor={lit} />
            <stop offset="0.5" stopColor={middle} />
            <stop offset="1" stopColor={far} />
          </linearGradient>
        ))}
        {children}
        {theme.defs}
      </defs>
      {faces.map((face) => (
        <symbol key={face} id={faceSymbolId(theme, face)} viewBox="0 0 60 80">
          <FaceContent theme={theme} face={face} labels={labels} />
        </symbol>
      ))}
    </svg>
  );
}

function FaceContent({ theme, face, labels }: { theme: Theme; face: FaceId; labels: boolean }) {
  const { art, relief, corner, cornerColor, family, fillsCorner } = theme.faces[face];
  const marked = labels && (corner || family);
  const room = !marked ? 'translate(0 -2)'
    : family ? 'translate(2.1 0.5) scale(0.93 0.9)'
    : fillsCorner ? 'translate(7.6 9.5) scale(0.84)'
    : 'translate(2.9 3) scale(0.94)';
  return (
    <>
      <g transform={room}>
        {/* Cut into the ivory: the near wall is in shadow, and the far lip catches the light. */}
        {relief && <g color="#fffef8" transform="translate(0.9 1)">{relief}</g>}
        {relief && <g color="#5d4a22" opacity="0.5" transform="translate(-0.7 -0.8)">{relief}</g>}
        {art}
      </g>
      {marked && corner && (
        <text className="corner" x="4.5" y="14.5" fill={cornerColor}>{corner}</text>
      )}
      {marked && family && (
        <text className="family" x="30" y="75" fill={cornerColor} textAnchor="middle">{family}</text>
      )}
    </>
  );
}

export type TileMark = 'selected' | 'hinted' | null;

interface TileArtProps {
  theme: Theme;
  face: FaceId;
  mark?: TileMark;
  /** Height in the stack, from 0. */
  layer?: number;
  /** Any whole number that belongs to this piece, so its grain is its own. */
  piece?: number;
}

const faceBox = { x: 0.5 - DEPTH, y: 0.5 - DEPTH, width: FACE_W, height: FACE_H, rx: ROUND };
const rimBox = { x: 1.9 - DEPTH, y: 1.9 - DEPTH, width: FACE_W - 2.8, height: FACE_H - 2.8, rx: ROUND - 1.4 };

export const TileArt = memo(function TileArt({ theme, face, mark = null, layer = LAYERS - 1, piece = 0 }: TileArtProps) {
  const box = TILE_BOX;
  return (
    <svg className="tile-art" viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} aria-hidden="true" focusable="false">
      {/* Jade back, then ivory, then the face. */}
      <path className="tile-back" d={slab(0, 3.5)} fill="url(#tile-back)" />
      <path className="tile-side" d={slab(3.5, DEPTH)} fill="url(#tile-side)" />
      <path className="tile-under" d={underside(3.5, DEPTH)} />
      <rect className="tile-face" {...faceBox} fill={`url(#${ivoryId(theme, Math.min(layer, LAYERS - 1))})`} />
      <rect {...faceBox} fill={`url(#grain-${piece % GRAINS})`} />
      <rect {...faceBox} fill="url(#tile-sheen)" />
      <rect className="tile-rim" {...rimBox} stroke="url(#tile-rim)" />
      <use href={`#${faceSymbolId(theme, face)}`} x={-DEPTH} y={-DEPTH} width={CELL_W} height={CELL_H} />
      {mark && (
        <g className={`tile-mark ${mark}`}>
          <rect className="outer" {...faceBox} />
          <rect className="inner" {...faceBox} />
        </g>
      )}
    </svg>
  );
});

/** The solid between two heights, seen from straight above with a slight lean. */
function slab(from: number, to: number): string {
  const r = ROUND;
  const w = FACE_W;
  const h = FACE_H;
  const a = 0.5 - from;
  const b = 0.5 - to;
  return [
    `M${b + w - r * 0.3} ${b + r * 0.3}`,
    `L${a + w - r * 0.3} ${a + r * 0.3}`,
    `Q${a + w} ${a + r * 0.7} ${a + w} ${a + r}`,
    `V${a + h - r}`,
    `Q${a + w} ${a + h} ${a + w - r} ${a + h}`,
    `H${a + r}`,
    `Q${a + r * 0.7} ${a + h} ${a + r * 0.3} ${a + h - r * 0.3}`,
    `L${b + r * 0.3} ${b + h - r * 0.3}`,
    `L${b + w / 2} ${b + h / 2}Z`,
  ].join('');
}

/** The side that faces down the table, away from the light. */
function underside(from: number, to: number): string {
  const r = ROUND;
  const a = 0.5 - from;
  const b = 0.5 - to;
  const right = FACE_W - r * 0.3;
  const low = FACE_H - r * 0.3;
  return [
    `M${b + r * 0.3} ${b + low}`,
    `L${a + r * 0.3} ${a + low}`,
    `Q${a + r * 0.7} ${a + FACE_H} ${a + r} ${a + FACE_H}`,
    `H${a + FACE_W - r}`,
    `Q${a + FACE_W - r * 0.6} ${a + FACE_H} ${a + right} ${a + low}`,
    `L${b + right} ${b + low}`,
    `Q${b + FACE_W - r * 0.6} ${b + FACE_H} ${b + FACE_W - r} ${b + FACE_H}`,
    `H${b + r}Q${b + r * 0.6} ${b + FACE_H} ${b + r * 0.3} ${b + low}Z`,
  ].join('');
}
