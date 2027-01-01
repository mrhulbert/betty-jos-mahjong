import { TURTLE, type Layout } from '../layout';
import { BUTTERFLY } from './butterfly';
import { FORTRESS } from './fortress';
import { GREAT_TURTLE } from './greatTurtle';
import { PYRAMID } from './pyramid';

/** Stored in saves and deal names, so an id never changes. Nor may a layout's tiles move once it is released. */
export const LAYOUT_IDS = ['turtle', 'pyramid', 'fortress', 'butterfly', 'great-turtle'] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

export const LAYOUTS: Readonly<Record<LayoutId, Layout>> = {
  turtle: TURTLE,
  pyramid: PYRAMID,
  fortress: FORTRESS,
  butterfly: BUTTERFLY,
  'great-turtle': GREAT_TURTLE,
};

/** How many tiles a board on this layout has: one full set of 144, or two. */
export const tilesOn = (id: LayoutId): number => LAYOUTS[id].slots.length;
