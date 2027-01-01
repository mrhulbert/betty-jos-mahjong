import { faceOf, type FaceId, type TileId } from '../engine/tiles';
import type { Material, TileSet } from '../storage/schema';

/**
 * A theme only changes how the 42 faces look and read. Matching, positions,
 * saves and statistics never depend on it. The pictures are made from the
 * drawings in the art folder.
 */
export interface Theme {
  id: TileSet;
  name: string;
  /** The faces can carry their own names, which the Bird names setting shows. */
  named?: true;
  /** Spoken and written names, such as "3 of Dots". */
  faces: Readonly<Record<FaceId, string>>;
  /** Three faces that show what the set is like. */
  preview: readonly FaceId[];
  /** How to Play's lessons on the two families whose four designs all match one another. */
  families: readonly FamilyLesson[];
}

export interface FamilyLesson {
  title: string;
  text: string;
  /** What the picture shows, for anyone who cannot see it. */
  label: string;
  /** Two faces side by side, or all four in a square. The first and last are outlined. */
  show: readonly FaceId[];
}

const PICTURES = import.meta.glob<string>('./pictures/**/*.webp', { eager: true, query: '?url', import: 'default' });

/** A photograph of the whole tile, ivory or wood and all. Some faces look the same with corner labels or without.
    With names on, the birds that share a family name keep it, since any two of them match. */
export const tilePicture = (theme: Theme, material: Material, face: FaceId, labels: boolean, names: boolean): string => {
  const picture = `./pictures/${material === 'ivory' ? '' : `${material}/`}${theme.id}-${face}`;
  if (names && theme.named) return PICTURES[`${picture}-named.webp`] ?? PICTURES[`${picture}.webp`]!;
  return (!labels && PICTURES[`${picture}-plain.webp`]) || PICTURES[`${picture}.webp`]!;
};

export const tileName = (theme: Theme, tile: TileId) => theme.faces[faceOf(tile)];
