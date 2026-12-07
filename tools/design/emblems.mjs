// A small drawing for each Score: the scene its name calls up. Same hand as the instrument
// drawings in icons.mjs (line only, in a 48 by 48 box; draw with svg() from there).
// First drafts, shown to Jack with the sound-menu mock-ups (tools/browser/scoremenu.mjs).
const thin = 'stroke-width="1.100"';
export const EMBLEMS = {
  parlour: `<path d="M17 9h14l5 14H12z"/><path d="M24 23v12"/><path d="M18 40c0-3 2.500-5 6-5s6 2 6 5z"/>`,
  cabinet: `<path d="M13 42V8c0-1.500 1-2.500 2.500-2.500h17c1.500 0 2.500 1 2.500 2.500v34"/><rect x="17" y="10" width="14" height="11" rx="1.500"/><path d="M13 26h22M11 42h26"/><path d="M20 26v-2.500"/><circle cx="20" cy="22.500" r="1"/><circle cx="27" cy="30" r="0.900"/><circle cx="30.500" cy="30" r="0.900"/>`,
  musicbox: `<rect x="8" y="25" width="30" height="14" rx="1.500"/><path d="M8 25l4-13h26v13"/><path d="M38 32h5v-5"/><circle cx="43" cy="25.500" r="1.300"/><path d="M22 20.500v-5.500l5-1.200v5" ${thin}/><ellipse cx="20.400" cy="20.500" rx="1.700" ry="1.300" ${thin}/><ellipse cx="25.400" cy="19" rx="1.700" ry="1.300" ${thin}/>`,
  barndance: `<path d="M9 41V22l6-9 9-5 9 5 6 9v19z"/><path d="M18 41V28h12v13"/><path d="M18 28l12 13M30 28 18 41" ${thin}/><path d="M21.500 19.500h5"/>`,
  overture: `<path d="M8 41V16c0-6 7-10 16-10s16 4 16 10v25"/><path d="M8 16c4 6 5 14 5 25M40 16c-4 6-5 14-5 25"/><path d="M12 11.500c4 5 20 5 24 0" ${thin}/><path d="M5 41h38"/>`,
  bronze: `<path d="M10 42V9h28v33"/><path d="M7 42h8M33 42h8"/><path d="M19 9v6.500M29 9v6.500" ${thin}/><circle cx="24" cy="26.500" r="11"/><circle cx="24" cy="26.500" r="3.500"/>`,
  cathedral: `<path d="M12 42V22C12 13 18 8 24 5c6 3 12 8 12 17v20z"/><path d="M24 21v21"/><path d="M12 25c6-1 10-3.500 12-7.500 2 4 6 6.500 12 7.500" ${thin}/><circle cx="24" cy="12.500" r="2.500" ${thin}/>`,
  harbour: `<path d="M23 7v25"/><path d="M23 9c7 5 11 12 12 21H23"/><path d="M20 13c-4 5-7 10-8 17h8z"/><path d="M9 34h30c-1.500 4-5 6-9 6H17c-4 0-6.500-2-8-6z"/><path d="M5 44.500c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0 3-1 5-1" ${thin}/>`,
  sunday: `<path d="M10 33a14 14 0 0 1 28 0"/><path d="M4 33h40"/><path d="M24 13V7.500M12.500 19 9 15.500M35.500 19l3.500-3.500M7 27l-4-1.500M41 27l4-1.500"/><path d="M12 38h24M17 42.500h14" ${thin}/>`,
  veranda: `<path d="M10 6v36M6 8h36"/><path d="M10 32h32M10 42h32"/><path d="M17 32v10M24 32v10M31 32v10M38 32v10" ${thin}/><path d="M29 8v5"/><path d="M25.500 13h7l1.500 8h-10z"/><path d="M26.500 21v2.500h5V21"/>`,
  neon: `<rect x="6" y="14" width="36" height="22" rx="11"/><path d="M13 25c2.500-6 5-6 7.500 0s5 6 7.500 0 4-4.500 7-2"/><path d="M16 14V7M32 14V7" ${thin}/>`,
  nocturne: `<path d="M30 7a17.500 17.500 0 1 0 11 27A15 15 0 0 1 30 7z"/><path d="M38 12.500v5M35.500 15h5M33.500 22v3.400M31.800 23.700h3.400" ${thin}/>`,
};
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
