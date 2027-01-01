import type { TileSet } from '../storage/schema';
import { BACKYARD_BIRDS } from './birds';
import { CHINESE } from './chinese';
import { ROAD_SIGNS } from './signs';
import type { Theme } from './theme';

/** Every tile set the player can choose, in the order Settings lists them. */
export const THEMES: Readonly<Record<TileSet, Theme>> = { chinese: CHINESE, signs: ROAD_SIGNS, birds: BACKYARD_BIRDS };
