import { block, buildLayout } from '../layout';

/**
 * Two full sets, 288 tiles, in seven steps with a tile standing out at the left. As wide and
 * as tall as the Turtle, so its tiles are drawn just as large. Long rows make it a hard one.
 */
export const GREAT_PYRAMID = buildLayout('great-pyramid', [
  ...[14, 12, 14, 14, 14, 14, 12, 14].flatMap((length, y) => block(0, 8 - length / 2, 7 + length / 2, y, y)),
  { x: 0, y: 3.5, z: 0 },
  ...block(1, 2, 13, 1, 6),
  ...block(2, 3, 12, 1.5, 5.5),
  ...block(3, 4, 11, 2, 5),
  ...block(4, 5, 10, 2.5, 4.5),
  ...block(5, 5, 10, 3.5, 3.5),
  { x: 7.5, y: 3.5, z: 6 },
]);
