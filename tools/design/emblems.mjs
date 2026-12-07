// The Score drawings now live in the app (js/core/soundart.js); the tools use them from there.
export { EMBLEMS } from '../../js/core/soundart.js';
// The Scores Jack approved on 2026-12-06, by collection.
export const COLLECTIONS = [
  ['Quiet rooms', [['parlour', 'Parlour', 'piano, harp, strings']]],
  ['Concert hall', [['overture', 'Overture', 'orchestra'], ['nocturne', 'Nocturne', 'violin, harp, strings']]],
  ['Chamber', [['musicbox', 'Music Box', 'music box, strings, flute'], ['cathedral', 'Cathedral', 'organ, bells']]],
  ['Roots', [['barndance', 'Barn Dance', 'banjo, fiddle, mandolin'], ['harbour', 'Harbour', 'harp, whistle, fiddle']]],
  ['Late night', [['sunday', 'Sunday', 'electric piano, saxophone'], ['veranda', 'Veranda', 'guitar, bass, flute']]],
  ['Arcade', [['cabinet', 'Cabinet', 'game-chip voices'], ['neon', 'Neon', 'synthesizers']]],
  ['Far places', [['bronze', 'Bronze', 'bronze bars, gongs, flute']]],
];
export const SCORES = COLLECTIONS.flatMap(c => c[1]);
