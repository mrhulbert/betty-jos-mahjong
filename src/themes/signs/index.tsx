import type { FaceId } from '../../engine/tiles';
import type { FaceArt, Theme } from '../theme';
import { SIGNS, type SignName } from './artwork';
import { METAL_DEFS, Sign, WARM_IVORY } from './metal';

/** Which sign stands in for which design. Similar signs are kept apart only by eye; the rules never look here. */
const ORDINARY: Record<Exclude<FaceId, `flower-${string}` | `season-${string}`>, [SignName, string]> = {
  'dots-1': ['stop', 'Stop'],
  'dots-2': ['yield', 'Yield'],
  'dots-3': ['doNotEnter', 'Do Not Enter'],
  'dots-4': ['wrongWay', 'Wrong Way'],
  'dots-5': ['speedLimit', 'Speed Limit 55'],
  'dots-6': ['noUTurn', 'No U-Turn'],
  'dots-7': ['noParking', 'No Parking'],
  'dots-8': ['noHitchhiking', 'No Hitchhiking'],
  'dots-9': ['oneWay', 'One Way'],
  'bamboo-1': ['tractor', 'Farm Tractor'],
  'bamboo-2': ['slippery', 'Slippery When Wet'],
  'bamboo-3': ['signalAhead', 'Traffic Signal Ahead'],
  'bamboo-4': ['windingRoad', 'Winding Road'],
  'bamboo-5': ['chevron', 'Sharp Curve Arrow'],
  'bamboo-6': ['hill', 'Steep Hill'],
  'bamboo-7': ['pedestrian', 'Pedestrian Crossing'],
  'bamboo-8': ['school', 'School Crossing'],
  'bamboo-9': ['lowClearance', 'Low Clearance'],
  'characters-1': ['usRoute', 'US Route 40'],
  'characters-2': ['countyRoute', 'County Route 16'],
  'characters-3': ['mile', 'Mile Marker 4'],
  'characters-4': ['exit', 'Exit 44'],
  'characters-5': ['hospital', 'Hospital'],
  'characters-6': ['gas', 'Gas Station'],
  'characters-7': ['food', 'Food'],
  'characters-8': ['phone', 'Telephone'],
  'characters-9': ['airport', 'Airport'],
  'wind-east': ['keepRight', 'Keep Right'],
  'wind-south': ['reservedParking', 'Reserved Parking'],
  'wind-west': ['noPassing', 'No Passing Zone'],
  'wind-north': ['detour', 'Detour'],
  'dragon-red': ['crossbuck', 'Railroad Crossing'],
  'dragon-green': ['railroadAhead', 'Railroad Crossing Ahead'],
  'dragon-white': ['roadWork', 'Road Work Ahead'],
};

/** Sheets whose middle line is not clear from top to bottom. */
const BOLTS: Partial<Record<SignName, readonly (readonly [number, number])[]>> = {
  noPassing: [[28, 30.5], [28, 49.5]], crossbuck: [], detour: [[7.6, 47.5], [52.4, 47.5]],
  exit: [[8, 33], [52, 33]], wrongWay: [[8, 46.5], [52, 46.5]], countyRoute: [[30, 18.5], [30, 62]],
};

/** Signs with small lettering get a shallower pressing, so the words stay crisp. */
const SHALLOW: readonly SignName[] = ['countyRoute', 'reservedParking', 'yield', 'roadWork', 'crossbuck'];

const faces = {} as Record<FaceId, FaceArt>;
for (const [face, [sign, name]] of Object.entries(ORDINARY) as [FaceId, [SignName, string]][]) {
  faces[face] = { name, art: <Sign art={SIGNS[sign]} bolts={BOLTS[sign]} shallow={SHALLOW.includes(sign)} /> };
}

/** Two families of four: any two in a family match, so each tile carries its family's name. */
const family = (sign: SignName, name: string, word: string, color: string): FaceArt => ({
  name, family: word, cornerColor: color, art: <Sign art={SIGNS[sign]} />,
});
const wildlife = (sign: SignName, name: string) => family(sign, `${name} (Wildlife)`, 'WILDLIFE', '#6b4a00');
const park = (sign: SignName, name: string) => family(sign, `${name} (Park)`, 'PARK', '#713d14');
faces['flower-plum'] = wildlife('deer', 'Deer Crossing');
faces['flower-orchid'] = wildlife('moose', 'Moose Crossing');
faces['flower-chrysanthemum'] = wildlife('bear', 'Bear Crossing');
faces['flower-bamboo'] = wildlife('bighorn', 'Bighorn Sheep Crossing');
faces['season-spring'] = park('fishing', 'Fishing');
faces['season-summer'] = park('canoeing', 'Canoeing');
faces['season-autumn'] = park('hiking', 'Hiking Trail');
faces['season-winter'] = park('campfire', 'Campfires');

export const ROAD_SIGNS: Theme = { id: 'signs', name: 'American Road Signs', defs: METAL_DEFS, ivory: WARM_IVORY, faces,
  preview: ['dots-1', 'flower-plum', 'dragon-red'],
  families: [
    {
      title: 'Any two wildlife signs match',
      text: 'Deer, moose, bear and bighorn sheep look different, and any two make a pair. Look for the word Wildlife. Other yellow signs still need an exact twin.',
      label: 'The four wildlife signs: deer, moose, bear and bighorn sheep. The deer and the bighorn sheep are outlined.',
      show: ['flower-plum', 'flower-orchid', 'flower-chrysanthemum', 'flower-bamboo'],
    },
    {
      title: 'Any two park signs match',
      text: 'The four brown park signs work the same way. A park sign never matches a wildlife sign.',
      label: 'The four park signs: fishing, canoeing, hiking and campfires. Fishing and campfires are outlined.',
      show: ['season-spring', 'season-summer', 'season-autumn', 'season-winter'],
    },
  ],
};
