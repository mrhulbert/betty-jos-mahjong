import { memo } from 'react';
import type { FaceId } from '../engine/tiles';
import { tilePicture, type Theme } from '../themes/theme';

/**
 * One tile is measured in tile units: a 60 by 80 cell plus DEPTH of thickness.
 * The base fills the cell and the face sits up and to the left of it, so
 * neighbours hide the sides they cover and only exposed edges show.
 */
export const CELL_W = 60;
export const CELL_H = 80;
export const DEPTH = 10;
/** How far shadows reach past the cell. Drawn outside the tile's own box, so they never catch a tap. */
export const SHADOW = 9;
export const TILE_BOX = { x: -DEPTH, y: -DEPTH, w: CELL_W + DEPTH, h: CELL_H + DEPTH };

/** Lower layers sit a little deeper in the shade. */
const SHADE = [0.1, 0.065, 0.035, 0.01, 0];
/** The same range, spread over seven layers. */
const TALL_SHADE = [0.15, 0.115, 0.08, 0.05, 0.025, 0.01, 0];

export type TileMark = 'selected' | 'hinted' | null;

interface TileArtProps {
  theme: Theme;
  face: FaceId;
  /** Show corner marks and family names. */
  labels: boolean;
  mark?: TileMark;
  /** Height in the stack, from 0. */
  layer?: number;
  /** On a board taller than five layers. */
  tall?: boolean;
}

const faceBox = { x: 0.5 - DEPTH, y: 0.5 - DEPTH, width: CELL_W - 3, height: CELL_H - 3, rx: 8 };
/** The tile's outline: its face, its base, and the sides between them. */
const SOLID = 'M-2 -9H42Q49 -9 49 -2L59 8V72Q59 79 52 79H8L-9 62V-2Q-9 -9 -2 -9Z';

export const TileArt = memo(function TileArt({ theme, face, labels, mark = null, layer = SHADE.length - 1, tall = false }: TileArtProps) {
  const { x, y, w, h } = TILE_BOX;
  const shades = tall ? TALL_SHADE : SHADE;
  const shade = shades[Math.min(layer, shades.length - 1)];
  return (
    <svg className="tile-art" viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true" focusable="false">
      {/* Plain ivory holds the place until the picture arrives. */}
      <path d={SOLID} fill="#d9c39b" />
      <image href={tilePicture(theme, face, labels)} x={x} y={y} width={w} height={h} />
      {!!shade && <path d={SOLID} fill="#1f1502" opacity={shade} />}
      <rect className="tile-face" {...faceBox} />
      {mark && (
        <g className={`tile-mark ${mark}`}>
          <rect className="outer" {...faceBox} />
          <rect className="inner" {...faceBox} />
        </g>
      )}
    </svg>
  );
});
