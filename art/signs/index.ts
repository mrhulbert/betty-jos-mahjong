import type { FaceId } from '../../src/engine/tiles';
import type { SignName } from './artwork';

type At = readonly (readonly [x: number, y: number])[];
export interface SignFace {
  sign: SignName;
  /** Where the bolts go, for sheets whose middle line is not clear from top to bottom. */
  bolts?: At;
  /** Small lettering gets a tighter pressing, so the words stay crisp. */
  fine?: boolean;
  family?: string;
  color?: string;
}
const wildlife = { family: 'WILDLIFE', color: '#5c3f00' };
const park = { family: 'PARK', color: '#5f3210' };

/** Which sign stands in for which design. Similar signs are kept apart only by eye; the rules never look here. */
export const SIGN_FACES: Record<FaceId, SignFace> = {
  'dots-1': { sign: 'stop' },
  'dots-2': { sign: 'yield', fine: true },
  'dots-3': { sign: 'doNotEnter', fine: true },
  'dots-4': { sign: 'wrongWay', bolts: [[8, 46.5], [52, 46.5]] },
  'dots-5': { sign: 'speedLimit', fine: true },
  'dots-6': { sign: 'noUTurn' },
  'dots-7': { sign: 'noParking' },
  'dots-8': { sign: 'noHitchhiking' },
  'dots-9': { sign: 'oneWay', fine: true },
  'bamboo-1': { sign: 'tractor' },
  'bamboo-2': { sign: 'slippery' },
  'bamboo-3': { sign: 'signalAhead' },
  'bamboo-4': { sign: 'windingRoad' },
  'bamboo-5': { sign: 'chevron' },
  'bamboo-6': { sign: 'bus' },
  'bamboo-7': { sign: 'advisory', fine: true },
  'bamboo-8': { sign: 'school' },
  'bamboo-9': { sign: 'lowClearance', fine: true },
  'characters-1': { sign: 'usRoute' },
  'characters-2': { sign: 'countyRoute', fine: true, bolts: [[30, 18.5], [30, 62]] },
  'characters-3': { sign: 'mile' },
  'characters-4': { sign: 'exit', bolts: [[8, 33], [52, 33]] },
  'characters-5': { sign: 'hospital' },
  'characters-6': { sign: 'gas' },
  'characters-7': { sign: 'food' },
  'characters-8': { sign: 'phone' },
  'characters-9': { sign: 'airport' },
  'wind-east': { sign: 'keepRight' },
  'wind-south': { sign: 'wheelchair', bolts: [[9.8, 19.8], [50.2, 60.2]] },
  'wind-west': { sign: 'noPassing', fine: true, bolts: [[28, 30.5], [28, 49.5]] },
  'wind-north': { sign: 'detour', fine: true, bolts: [[7.6, 47.5], [52.4, 47.5]] },
  'dragon-red': { sign: 'crossbuck', fine: true, bolts: [] },
  'dragon-green': { sign: 'railroadAhead' },
  'dragon-white': { sign: 'roadWork', fine: true },
  'flower-plum': { sign: 'deer', ...wildlife },
  'flower-orchid': { sign: 'moose', ...wildlife },
  'flower-chrysanthemum': { sign: 'bear', ...wildlife },
  'flower-bamboo': { sign: 'bighorn', ...wildlife },
  'season-spring': { sign: 'fishing', ...park },
  'season-summer': { sign: 'canoeing', ...park },
  'season-autumn': { sign: 'hiking', ...park },
  'season-winter': { sign: 'campfire', ...park },
};
