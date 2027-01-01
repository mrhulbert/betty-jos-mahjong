import { block, buildLayout, type Position } from '../layout';

/** The left wing of each layer, as [layer, row, first column, last column]. */
const WING: readonly (readonly [z: number, y: number, from: number, to: number])[] = [
  [0, 0, 0, 3], [0, 1, 0, 5], [0, 2, 0, 6], [0, 3, 1, 6], [0, 4, 2, 6], [0, 5, 1, 6], [0, 6, 1, 5], [0, 7, 2, 4],
  [1, 1, 1, 4], [1, 2, 1, 5], [1, 3, 2, 5], [1, 5, 2, 5], [1, 6, 2, 4],
  [2, 2, 2, 3], [2, 5, 3, 3],
];
const ANTENNA: Position = { x: 6, y: 0, z: 0 };
const MIDDLE = 7;

const left = [...WING.flatMap(([z, y, from, to]) => block(z, from, to, y, y)), ANTENNA];

/** Two wings that mirror each other, a raised body between them, and two antennae. */
export const BUTTERFLY = buildLayout('butterfly', [
  ...left,
  ...left.map(({ x, y, z }) => ({ x: 2 * MIDDLE - x, y, z })),
  ...block(0, MIDDLE, MIDDLE, 1, 6),
  ...block(1, MIDDLE, MIDDLE, 2, 5),
  ...block(2, MIDDLE, MIDDLE, 3, 4),
]);
