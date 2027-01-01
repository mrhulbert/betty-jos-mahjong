import { block, buildLayout } from '../layout';

/** Five even steps, 70, 40, 24, 8 and 2 tiles, seen from straight above. */
export const PYRAMID = buildLayout('pyramid', [
  ...block(0, 0, 9, 0, 6),
  ...block(1, 1, 8, 1, 5),
  ...block(2, 2, 7, 1.5, 4.5),
  ...block(3, 3, 6, 2.5, 3.5),
  ...block(4, 4, 5, 3, 3),
]);
