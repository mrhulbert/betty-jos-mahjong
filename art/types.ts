import type { ReactNode } from 'react';

/** The drawing for one tile, in a 60 by 80 box. Only the render uses it; the game ships the finished pictures. */
export interface FaceDrawing {
  art: ReactNode;
  /** Western corner mark. */
  corner?: string;
  /** The word along the bottom edge of a family tile. */
  family?: string;
  color?: string;
  /** The art reaches the upper left corner, so it makes more room for the mark. */
  fillsCorner?: boolean;
}
