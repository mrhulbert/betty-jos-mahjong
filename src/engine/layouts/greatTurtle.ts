import { block, buildLayout } from '../layout';

const PLATES = [2.5, 6, 9.5] as const;
const MIDDLE = 6;

/** Three tiles wide, and half a tile apart, so the shell's rows are short and open at both ends. */
const plates = (z: number, xs: readonly number[], y0: number, y1: number) => xs.flatMap((x) => block(z, x, x + 2, y0, y1));
const pile = (height: number, x: number, y: number) => Array.from({ length: height }, (_, z) => ({ x, y, z }));

/** One flipper of four piles. The others mirror it. */
const FLIPPER = [[1, 0], [2, 0], [0, 1], [1, 1]] as const;

/** Two full sets, 288 tiles: a domed shell of three plates, four flippers, a raised head and a tail. */
export const GREAT_TURTLE = buildLayout('great-turtle', [
  ...FLIPPER.flatMap(([x, y]) => [x, 14 - x].flatMap((across) => [y, 7 - y].flatMap((down) => pile(3, across, down)))),
  ...[0, 1].flatMap((x) => pile(4, x, 3.5)),
  ...[13, 14].flatMap((x) => pile(2, x, 3.5)),
  ...[0, 1, 2].flatMap((z) => plates(z, PLATES, 1, 6)),
  ...[0, 1].flatMap((z) => [0, 7].flatMap((y) => plates(z, [MIDDLE], y, y))),
  ...plates(3, PLATES, 2, 5),
  ...[1, 6].flatMap((y) => plates(3, [MIDDLE], y, y)),
  ...plates(4, [MIDDLE], 2, 5),
]);
