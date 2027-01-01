import type { ReactNode } from 'react';
import { TILE_FACES, type FaceId, type TileId } from '../engine/tiles';

/** Artwork and words for one face, drawn in a 60 by 80 box. */
export interface FaceArt {
  /** Spoken and written name, such as "3 of Dots". */
  name: string;
  /** Optional Western corner mark. */
  corner?: string;
  cornerColor?: string;
  /** The art reaches the upper left corner, so it makes more room for the mark. */
  fillsCorner?: boolean;
  /** A short word along the bottom edge, for families whose designs differ. */
  family?: string;
  art: ReactNode;
  /** The art's outline filled with currentColor, drawn twice behind it as the edges of the carving. */
  relief?: ReactNode;
}

/**
 * A theme only changes how the 42 faces look and read. Matching, positions,
 * saves and statistics never depend on it.
 */
export interface Theme {
  id: string;
  name: string;
  /** Shared gradients. Ids must be unique to the theme. */
  defs?: ReactNode;
  faces: Readonly<Record<FaceId, FaceArt>>;
}

export const faceSymbolId = (theme: Theme, face: FaceId) => `${theme.id}-${face}`;
export const tileName = (theme: Theme, tile: TileId) => theme.faces[TILE_FACES[tile]!].name;
