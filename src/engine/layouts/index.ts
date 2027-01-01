import { TURTLE, type Layout } from '../layout';
import { BUTTERFLY } from './butterfly';
import { FORTRESS } from './fortress';
import { GREAT_PYRAMID } from './greatPyramid';
import { GREAT_TURTLE } from './greatTurtle';
import { PYRAMID } from './pyramid';

/** Stored in saves and deal names, so an id never changes. Nor may a layout's tiles move once it is released. */
export const REGULAR_LAYOUT_IDS = ['turtle', 'pyramid', 'fortress', 'butterfly'] as const;
/** For the Big Game: two full sets, 288 tiles. */
export const LARGE_LAYOUT_IDS = ['great-turtle', 'great-pyramid'] as const;
export const LAYOUT_IDS = [...REGULAR_LAYOUT_IDS, ...LARGE_LAYOUT_IDS] as const;
export type RegularLayoutId = (typeof REGULAR_LAYOUT_IDS)[number];
export type LargeLayoutId = (typeof LARGE_LAYOUT_IDS)[number];
export type LayoutId = (typeof LAYOUT_IDS)[number];

export const LAYOUTS: Readonly<Record<LayoutId, Layout>> = {
  turtle: TURTLE,
  pyramid: PYRAMID,
  fortress: FORTRESS,
  butterfly: BUTTERFLY,
  'great-turtle': GREAT_TURTLE,
  'great-pyramid': GREAT_PYRAMID,
};

export const isLarge = (id: LayoutId): id is LargeLayoutId => (LARGE_LAYOUT_IDS as readonly LayoutId[]).includes(id);

/** How many tiles a board on this layout has: one full set of 144, or two. */
export const tilesOn = (id: LayoutId): number => LAYOUTS[id].slots.length;
