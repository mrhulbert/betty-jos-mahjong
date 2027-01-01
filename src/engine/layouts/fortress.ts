import { block, buildLayout } from '../layout';

/** Four corner towers, walls two tiles high with a gate at the bottom, and a keep inside. */
export const FORTRESS = buildLayout('fortress', [
  ...[0, 1, 2].flatMap((z) => [0, 12].flatMap((x) => [0, 6].flatMap((y) => block(z, x, x + 1, y, y + 1)))),
  ...[0, 1].flatMap((z) => [
    ...block(z, 2, 11, 0.5, 0.5),
    ...block(z, 2, 5, 6.5, 6.5),
    ...block(z, 8, 11, 6.5, 6.5),
    ...block(z, 0.5, 0.5, 2, 5),
    ...block(z, 12.5, 12.5, 2, 5),
  ]),
  ...block(0, 4, 9, 2, 5),
  ...block(1, 5, 8, 2, 5),
  ...block(2, 6, 7, 3, 4),
]);
