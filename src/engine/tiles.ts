/**
 * The 144 physical tiles of one full set. A large layout uses a second set, numbered 144 to 287
 * in the same order. A tile has three separate identities:
 *   TileId  which physical piece it is (0 to 143, or to 287 with two sets)
 *   FaceId  which of the 42 designs it carries
 *   match   which of the 36 groups it pairs within
 * Artwork and wording belong to themes, never to the rules.
 */
export type TileId = number;

export const DOTS = ['dots-1', 'dots-2', 'dots-3', 'dots-4', 'dots-5', 'dots-6', 'dots-7', 'dots-8', 'dots-9'] as const;
export const BAMBOO = ['bamboo-1', 'bamboo-2', 'bamboo-3', 'bamboo-4', 'bamboo-5', 'bamboo-6', 'bamboo-7', 'bamboo-8', 'bamboo-9'] as const;
export const CHARACTERS = ['characters-1', 'characters-2', 'characters-3', 'characters-4', 'characters-5', 'characters-6', 'characters-7', 'characters-8', 'characters-9'] as const;
export const WINDS = ['wind-east', 'wind-south', 'wind-west', 'wind-north'] as const;
export const DRAGONS = ['dragon-red', 'dragon-green', 'dragon-white'] as const;
export const FLOWERS = ['flower-plum', 'flower-orchid', 'flower-chrysanthemum', 'flower-bamboo'] as const;
export const SEASONS = ['season-spring', 'season-summer', 'season-autumn', 'season-winter'] as const;

const FOUR_OF_EACH = [...DOTS, ...BAMBOO, ...CHARACTERS, ...WINDS, ...DRAGONS] as const;

export type FaceId = (typeof FOUR_OF_EACH)[number] | (typeof FLOWERS)[number] | (typeof SEASONS)[number];

export const FACES: readonly FaceId[] = [...FOUR_OF_EACH, ...FLOWERS, ...SEASONS];

/** Canonical order. Frozen: daily deals depend on it. */
export const TILE_FACES: readonly FaceId[] = [
  ...FOUR_OF_EACH.flatMap((face) => [face, face, face, face]),
  ...FLOWERS,
  ...SEASONS,
];

/** Tiles in one full set. */
export const TILE_COUNT = TILE_FACES.length;

export function matchGroupOfFace(face: FaceId): string {
  if (face.startsWith('flower-')) return 'flowers';
  if (face.startsWith('season-')) return 'seasons';
  return face;
}

const TILE_GROUPS: readonly string[] = TILE_FACES.map(matchGroupOfFace);

export function faceOf(tile: TileId): FaceId {
  const face = TILE_FACES[tile % TILE_COUNT];
  if (!face) throw new RangeError(`No tile ${tile}`);
  return face;
}

export function matchGroup(tile: TileId): string {
  const group = TILE_GROUPS[tile % TILE_COUNT];
  if (!group) throw new RangeError(`No tile ${tile}`);
  return group;
}

/** Two different pieces of the same group. A tile never matches itself. */
export function tilesMatch(a: TileId, b: TileId): boolean {
  return a !== b && matchGroup(a) === matchGroup(b);
}
