/** Board geometry. Coordinates are doubled so half positions stay whole numbers. */
export type SlotId = number;

export interface Slot {
  readonly id: SlotId;
  /** Twice the horizontal position of the upper left corner. */
  readonly x2: number;
  /** Twice the vertical position of the upper left corner. */
  readonly y2: number;
  readonly z: number;
}

export interface Layout {
  readonly id: string;
  readonly slots: readonly Slot[];
  /** Slots that overlap this one in positive area from any higher layer. */
  readonly above: readonly (readonly SlotId[])[];
  readonly left: readonly (readonly SlotId[])[];
  readonly right: readonly (readonly SlotId[])[];
  /** Size in whole tiles. */
  readonly columns: number;
  readonly rows: number;
}

const TILE = 2;

export function buildLayout(id: string, positions: readonly { x: number; y: number; z: number }[]): Layout {
  const slots = positions
    .map(({ x, y, z }) => ({ x2: x * 2, y2: y * 2, z }))
    .sort((a, b) => a.z - b.z || a.y2 - b.y2 || a.x2 - b.x2)
    .map((slot, index): Slot => ({ id: index, ...slot }));

  const relate = (test: (self: Slot, other: Slot) => boolean) =>
    slots.map((self) => slots.filter((other) => other !== self && test(self, other)).map((other) => other.id));

  const rowsTouch = (a: Slot, b: Slot) => Math.abs(a.y2 - b.y2) < TILE;

  return {
    id,
    slots,
    above: relate((self, other) => other.z > self.z && rowsTouch(self, other) && Math.abs(self.x2 - other.x2) < TILE),
    left: relate((self, other) => other.z === self.z && rowsTouch(self, other) && other.x2 === self.x2 - TILE),
    right: relate((self, other) => other.z === self.z && rowsTouch(self, other) && other.x2 === self.x2 + TILE),
    columns: Math.max(...slots.map((s) => s.x2)) / 2 + 1,
    rows: Math.max(...slots.map((s) => s.y2)) / 2 + 1,
  };
}

function turtlePositions() {
  const positions: { x: number; y: number; z: number }[] = [];
  const firstX = [1, 3, 2, 1, 1, 2, 3, 1];
  const lengths = [12, 8, 10, 12, 12, 10, 8, 12];
  firstX.forEach((start, y) => {
    for (let i = 0; i < lengths[y]!; i++) positions.push({ x: start + i, y, z: 0 });
  });
  for (const x of [0, 13, 14]) positions.push({ x, y: 3.5, z: 0 });
  const block = (z: number, x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) positions.push({ x, y, z });
  };
  block(1, 4, 9, 1, 6);
  block(2, 5, 8, 2, 5);
  block(3, 6, 7, 3, 4);
  positions.push({ x: 6.5, y: 3.5, z: 4 });
  return positions;
}

export const TURTLE: Layout = buildLayout('turtle', turtlePositions());
