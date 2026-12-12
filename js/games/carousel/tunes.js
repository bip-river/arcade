// Bell carousel: the tunes, the scales and the band's chords. Nothing here touches the
// screen or the sound, so Node can test it.
//
// A ring is a list of slots, one a beat. Each holds a bell (0 is do, the biggest; 7 is the
// high do, the smallest) or -1, an empty slot: a rest. Every tune here is in the public
// domain (traditional, or first published before 1870); none is newer.

export const BELLS = 8;                         // do re mi fa sol la ti do
export const SIZES = [8, 12, 16];
// Moods (the family's Q8a: switch at any time). The same bells, a new scale under them.
export const MOODS = {
  bright: { name: 'Bright', scale: [0, 2, 4, 5, 7, 9, 11] },     // major
  wistful: { name: 'Wistful', scale: [0, 2, 3, 5, 7, 8, 10] },   // natural minor
  celtic: { name: 'Celtic', scale: [0, 2, 4, 5, 7, 9, 10] },     // mixolydian
};
export const MOOD_IDS = Object.keys(MOODS);
// Beats a minute: the ring turns one slot a beat.
export const SPEEDS = { slow: { name: 'Slow', bpm: 66 }, walk: { name: 'Walk', bpm: 88 }, lively: { name: 'Lively', bpm: 112 } };
export const SPEED_IDS = Object.keys(SPEEDS);

// A bell's pitch: step `d` of the mood's scale, from `base` (do).
export function pitchOf(d, mood, base = 72) {
  const s = MOODS[mood].scale, o = Math.floor(d / 7);
  return base + 12 * o + s[((d % 7) + 7) % 7];
}
// What each bell is called, for the labels on the bells (an option).
export const LABELS = {
  none: () => '',
  numbers: d => String(d + 1),
  letters: d => 'CDEFGABC'[d] || '',
  solfa: d => ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti', 'do'][d] || '',
};

// Written as bells 1 to 8 (do to high do) and _ for a rest: easy to read and to check.
const ring = text => text.trim().split(/\s+/).map(c => (c === '_' ? -1 : Number(c) - 1));
export const TUNES = [
  { id: 'twinkle', name: 'Twinkle, Twinkle', by: 'French tune, 1761', slots: ring('1 1 5 5 6 6 5 _ 4 4 3 3 2 2 1 _') },
  { id: 'mary', name: 'Mary Had a Little Lamb', by: 'American tune, 1830s', slots: ring('3 2 1 2 3 3 3 _ 2 2 3 2 1 _ _ _') },
  { id: 'frere', name: 'Frère Jacques', by: 'French round, 1700s', slots: ring('1 2 3 1 1 2 3 1 3 4 5 _ 3 4 5 _') },
  { id: 'ode', name: 'Ode to Joy', by: 'Beethoven, 1824', slots: ring('3 3 4 5 5 4 3 2 1 1 2 3 2 1 1 _') },
  { id: 'buns', name: 'Hot Cross Buns', by: 'English street cry, 1700s', slots: ring('3 2 1 _ 3 2 1 _ 1 1 2 2 3 2 1 _') },
  { id: 'bridge', name: 'London Bridge', by: 'English rhyme, 1700s', slots: ring('5 6 5 4 3 4 5 _ 2 3 4 _ 3 4 5 _') },
];
export const TUNE_BY = Object.fromEntries(TUNES.map(t => [t.id, t]));

// The band's chord under each group of slots (a bar: four beats), chosen to fit the bells in
// it, the first beat counting double. Steps of the scale, so it fits every mood. An empty bar
// keeps the chord before it; a ring with no bells has none.
export const CHORDS = [
  { name: 'I', root: 0, tones: [0, 2, 4] },
  { name: 'V', root: 4, tones: [4, 6, 1] },
  { name: 'IV', root: 3, tones: [3, 5, 0] },
  { name: 'vi', root: 5, tones: [5, 0, 2] },
  { name: 'ii', root: 1, tones: [1, 3, 5] },
];
export function chordsFor(slots, group = 4) {
  const n = Math.ceil(slots.length / group), out = new Array(n).fill(null);
  if (!slots.some(d => d >= 0)) return out;
  for (let g = 0; g < n; g++) {
    const part = slots.slice(g * group, g * group + group);
    if (!part.some(d => d >= 0)) continue;
    let best = null, bestScore = -1;
    CHORDS.forEach((c, ci) => {
      let s = 0;
      part.forEach((d, k) => { if (d >= 0 && c.tones.includes(d % 7)) s += k === 0 ? 2 : 1; });
      // the last bar of the ring leans home, so the tune comes round to rest
      if (g === n - 1 && c.root === 0) s += 0.5;
      s -= ci * 0.01;
      if (s > bestScore) { bestScore = s; best = c; }
    });
    out[g] = best;
  }
  // an empty bar keeps the chord before it (round the ring)
  for (let pass = 0; pass < 2; pass++) for (let g = 0; g < n; g++) if (!out[g]) out[g] = out[(g + n - 1) % n];
  return out;
}

// A ring as saved (the one on screen, and each kept one).
export function ringSave(slots, mood, speed, name = '') {
  return { v: 1, slots: slots.map(d => (d >= 0 ? d : -1)), mood, speed, name };
}
export const validRing = r => !!r && r.v === 1 && Array.isArray(r.slots) && SIZES.includes(r.slots.length)
  && r.slots.every(d => Number.isInteger(d) && d >= -1 && d < BELLS) && !!MOODS[r.mood] && !!SPEEDS[r.speed];
export const tuneRing = t => ringSave(t.slots, 'bright', 'walk', t.name);
// A ring resized: bells past the new end are dropped; new slots are rests.
export function resized(slots, n) {
  const out = slots.slice(0, n);
  while (out.length < n) out.push(-1);
  return out;
}
