// Tunes for Bell drops (Jack, 2026-12-11: "pre-designed machines that play actual recognizable
// tunes"). Every tune here is in the public domain: each was written and first published long
// ago (the newest, Jingle Bells, in 1857). Melodies come from published scores where one was to
// hand (Mutopia's Handel and Brahms; New Britain from a shape-note hymnal) and otherwise from the
// standard versions; the chords are our own simple ones.
//
// A tune machine is a V of bars and a tune card in the first spout. The card drops each marble
// above the bar for its note, early enough that the strike lands on the note's sixteenth. The
// bars are laid so a marble rings its one bar and leaves the room, so the tune comes out clean.
//
// Notes are written NOTE:length, the length in sixteenth notes (a beat is four); r is a rest.
// Chords are ROMAN:length under the same clock (I, ii, iii, IV, V, vi), for the band.

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
// 'D5:6 A4:2 | r:4' -> [{ t, midi, len }] and the tune's length, in sixteenths.
export function parseNotes(text) {
  const out = []; let t = 0;
  for (const tok of text.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, l] = tok.split(':'), len = Number(l);
    if (!(len > 0)) throw new Error(`Bad length in ${tok}`);
    if (n !== 'r') out.push({ t, midi: midiOf(n), len });
    t += len;
  }
  return { notes: out, len: t };
}
const ROMAN = { I: [0, 'M'], ii: [2, 'm'], iii: [4, 'm'], IV: [5, 'M'], V: [7, 'M'], vi: [9, 'm'] };
export function parseChords(text) {
  const out = []; let t = 0;
  for (const tok of (text || '').split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, l] = tok.split(':'), len = Number(l);
    if (!ROMAN[n] || !(len > 0)) throw new Error(`Bad chord ${tok}`);
    out.push({ t, root: ROMAN[n][0], minor: ROMAN[n][1] === 'm', len });
    t += len;
  }
  return out;
}
export const MAJOR = [0, 2, 4, 5, 7, 9, 11], PENTA = [0, 2, 4, 7, 9];

// key: the tonic's pitch class (0 C ... 11 B); scale: the steps the bars use (the five-note
// scale when the tune fits it, so a stray bar still sounds sweet); voices: start times of each
// voice, for a round; inst: the instrument its bars are.
export const TUNES = [
  {
    id: 'ode', name: 'Ode to Joy', by: 'Beethoven, 1824', key: 2, scale: MAJOR, beats: 4, speed: 'walk', inst: 'bell',
    notes: `F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | F#4:6 E4:2 E4:8 |
            F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | E4:6 D4:2 D4:8 |
            E4:4 E4:4 F#4:4 D4:4 | E4:4 F#4:2 G4:2 F#4:4 D4:4 | E4:4 F#4:2 G4:2 F#4:4 E4:4 | D4:4 E4:4 A3:8 |
            F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | E4:6 D4:2 D4:8`,
    chords: `I:16 | V:16 | I:16 | I:8 V:8 | I:16 | V:16 | I:16 | V:8 I:8 |
             V:8 I:8 | V:8 I:8 | V:8 I:8 | I:8 V:8 | I:16 | V:16 | I:16 | V:8 I:8`,
  },
  {
    id: 'grace', name: 'Amazing Grace', by: 'American hymn tune, 1829', key: 7, scale: PENTA, beats: 3, speed: 'slow', inst: 'harp',
    notes: `D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | G4:8 E4:4 | D4:8 D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | D5:12 | D5:8 B4:4 |
            D5:8 B4:2 G4:2 | B4:8 A4:4 | G4:8 E4:4 | D4:8 D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | G4:12 | r:8`,
    chords: `V:4 | I:12 | I:12 | IV:12 | I:12 | I:12 | I:8 V:4 | V:12 | V:12 |
             I:12 | I:12 | IV:12 | I:12 | I:12 | V:12 | I:12 | I:8`,
  },
  {
    // Soprano, bars 4 to 11 of the chorus (Handel's own notes, as Mutopia has them).
    id: 'hallelujah', name: 'Hallelujah', by: 'Handel, Messiah, 1741', key: 2, scale: MAJOR, beats: 4, speed: 'lively', inst: 'bell',
    notes: `D5:6 A4:2 B4:2 A4:2 r:4 | D5:6 A4:2 B4:2 A4:2 r:2 D5:1 D5:1 | D5:2 D5:2 r:2 D5:1 D5:1 D5:2 D5:2 r:2 D5:2 | C#5:2 D5:4 C#5:2 D5:4 r:4 |
            E5:6 A4:2 F#5:2 E5:2 r:4 | E5:6 A4:2 F#5:2 E5:2 r:2 E5:1 E5:1 | F#5:2 E5:2 r:2 E5:1 E5:1 F#5:2 E5:2 r:2 E5:2 | F#5:2 E5:2 D5:4 C#5:4 r:4`,
    chords: `I:16 | I:16 | I:16 | V:2 I:4 V:2 I:8 | V:16 | V:16 | V:16 | I:4 V:4 I:4 V:4`,
  },
  {
    // The hour: the four changes, then the hour bell (Westminster Quarters, 1793).
    id: 'chimes', name: 'Westminster Chimes', by: 'Cambridge, 1793', key: 4, scale: PENTA, beats: 3, speed: 'walk', inst: 'bell',
    notes: `E4:4 G#4:4 F#4:4 | B3:12 | E4:4 F#4:4 G#4:4 | E4:12 | G#4:4 E4:4 F#4:4 | B3:12 | B3:4 F#4:4 G#4:4 | E4:12 |
            r:12 | E3:12 | r:12 | E3:12 | r:12 | E3:12 | r:24`,
    chords: '',
  },
  {
    id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', by: 'French tune, 1761', key: 0, scale: MAJOR, beats: 4, speed: 'walk', inst: 'glass',
    notes: `C4:4 C4:4 G4:4 G4:4 | A4:4 A4:4 G4:8 | F4:4 F4:4 E4:4 E4:4 | D4:4 D4:4 C4:8 |
            G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8 | G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8 |
            C4:4 C4:4 G4:4 G4:4 | A4:4 A4:4 G4:8 | F4:4 F4:4 E4:4 E4:4 | D4:4 D4:4 C4:8 | r:16`,
    chords: `I:16 | IV:8 I:8 | IV:8 I:8 | V:8 I:8 | I:8 IV:8 | I:8 V:8 | I:8 IV:8 | I:8 V:8 |
             I:16 | IV:8 I:8 | IV:8 I:8 | V:8 I:8 | I:16`,
  },
  {
    // A round: each voice comes in two bars after the last, all on the same bars.
    id: 'frere', name: 'Frère Jacques (a round)', by: 'French round, 1700s', key: 0, scale: MAJOR, beats: 4, speed: 'walk', inst: 'marimba',
    voices: [0, 32, 64, 96],
    notes: `C4:4 D4:4 E4:4 C4:4 | C4:4 D4:4 E4:4 C4:4 | E4:4 F4:4 G4:8 | E4:4 F4:4 G4:8 |
            G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | C4:4 G3:4 C4:8 | C4:4 G3:4 C4:8`,
    chords: 'I:128',
  },
  {
    id: 'auld', name: 'Auld Lang Syne', by: 'Scottish tune, 1799', key: 7, scale: PENTA, beats: 4, speed: 'walk', inst: 'harp',
    notes: `D4:4 | G4:6 G4:2 G4:4 B4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 G4:2 B4:4 D5:4 | E5:12 E5:4 |
            D5:6 B4:2 B4:4 G4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 E4:2 E4:4 D4:4 | G4:12 E5:4 |
            D5:6 B4:2 B4:4 G4:4 | A4:6 G4:2 A4:4 E5:4 | D5:6 B4:2 B4:4 D5:4 | E5:12 G5:4 |
            D5:6 B4:2 B4:4 G4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 E4:2 E4:4 D4:4 | G4:12`,
    chords: `V:4 | I:16 | V:16 | I:16 | IV:16 | I:16 | V:16 | I:8 IV:4 I:4 | I:16 |
             I:16 | V:16 | I:16 | IV:16 | I:16 | V:16 | I:8 IV:4 I:4 | I:12`,
  },
  {
    // Brahms's own notes (Wiegenlied, Op. 49 No. 4, as Mutopia has them).
    id: 'lullaby', name: 'Brahms’ Lullaby', by: 'Brahms, 1868', key: 3, scale: MAJOR, beats: 3, speed: 'slow', inst: 'harp',
    notes: `G4:2 G4:2 | Bb4:6 G4:2 G4:4 | Bb4:4 r:4 G4:2 Bb4:2 | Eb5:4 D5:6 C5:2 | C5:4 Bb4:4 F4:2 G4:2 |
            Ab4:4 F4:4 F4:2 G4:2 | Ab4:4 r:4 F4:2 Ab4:2 | D5:2 C5:2 Bb4:4 D5:4 | Eb5:4 r:4 Eb4:2 Eb4:2 |
            Eb5:8 C5:2 Ab4:2 | Bb4:8 G4:2 Eb4:2 | Ab4:4 Bb4:4 C5:4 | Bb4:8 Eb4:2 Eb4:2 |
            Eb5:8 C5:2 Ab4:2 | Bb4:8 G4:2 Eb4:2 | Ab4:4 G4:4 F4:4 | Eb4:8`,
    chords: `I:4 | I:12 | I:12 | V:12 | V:12 | V:12 | V:12 | V:12 | I:12 |
             IV:12 | I:12 | V:12 | I:12 | IV:12 | I:12 | V:12 | I:8`,
  },
  {
    // The first line: a falling scale, bar by bar down the room.
    id: 'joy', name: 'Joy to the World', by: 'Lowell Mason, after Handel, 1839', key: 2, scale: MAJOR, beats: 2, speed: 'walk', inst: 'bell',
    notes: `D5:4 C#5:3 B4:1 | A4:6 G4:2 | F#4:4 E4:4 | D4:6 A4:2 | B4:6 B4:2 | C#5:6 C#5:2 | D5:16`,
    chords: `I:4 V:4 | I:6 IV:2 | I:4 V:4 | I:8 | V:8 | V:8 | I:16`,
  },
  {
    id: 'jingle', name: 'Jingle Bells', by: 'James Lord Pierpont, 1857', key: 7, scale: MAJOR, beats: 4, speed: 'lively', inst: 'glass',
    notes: `B4:4 B4:4 B4:8 | B4:4 B4:4 B4:8 | B4:4 D5:4 G4:6 A4:2 | B4:16 | C5:4 C5:4 C5:6 C5:2 | C5:4 B4:4 B4:4 B4:2 B4:2 | B4:4 A4:4 A4:4 B4:4 | A4:8 D5:8 |
            B4:4 B4:4 B4:8 | B4:4 B4:4 B4:8 | B4:4 D5:4 G4:6 A4:2 | B4:16 | C5:4 C5:4 C5:6 C5:2 | C5:4 B4:4 B4:4 B4:2 B4:2 | D5:4 D5:4 C5:4 A4:4 | G4:16`,
    chords: `I:16 | I:16 | I:16 | I:16 | IV:16 | I:16 | V:16 | V:16 |
             I:16 | I:16 | I:16 | I:16 | IV:16 | I:16 | V:16 | I:16`,
  },
];
export const TUNE_BY = Object.fromEntries(TUNES.map(t => [t.id, t]));

// How a tune sits on the bars: the steps of its scale from the tune's tonic, starting low enough
// that its highest note is the shortest bar (note 9). Returns the bars' scale (from note 0), how
// far note 0 sits from D4 (the mood's usual foot), and each tune note as a bar's note.
export function tuneScale(tune, degrees = 10) {
  const { notes } = parseNotes(tune.notes);
  const steps = tune.scale, n = steps.length;
  // every pitch of the scale, low to high, and the index of each tune note in it
  const pitchAt = i => tune.key + 12 * Math.floor(i / n) + steps[((i % n) + n) % n];
  const indexOf = midi => { for (let i = 0; i < 200; i++) if (pitchAt(i) === midi) return i; throw new Error(`${tune.id}: ${midi} is not in its scale`); };
  const idx = notes.map(nt => indexOf(nt.midi)), hi = Math.max(...idx), lo = Math.min(...idx);
  if (hi - lo > degrees - 1) throw new Error(`${tune.id} needs ${hi - lo + 1} notes`);
  const foot = hi - (degrees - 1);                         // the scale index of note 0
  const scale = Array.from({ length: n }, (_, k) => pitchAt(foot + k) - pitchAt(foot));
  return { scale, shift: pitchAt(foot) - 62, notes: notes.map((nt, k) => ({ ...nt, d: idx[k] - foot })) };
}

// Each tune's bars, laid out ahead by tools/belldrops/tunelayout.mjs: [x1, y1, x2, y2, note].
// A V of slanted bars, low notes on the left, high on the right, none above another, so a
// marble rings its one bar and runs off the low end out of the room.
export const TUNE_LAYOUTS = {
  ode: [
    [105, 190, 10, 298.2, 2],
    [176.3, 245, 107, 323.9, 5],
    [239.1, 300, 178.3, 369.1, 6],
    [355, 190, 390, 229.8, 9],
    [309.5, 245, 353, 294.6, 8],
    [255.3, 300, 307.5, 359.4, 7],
  ],
  grace: [
    [87.9, 190, 10, 278.7, 4],
    [159.2, 215, 89.9, 293.9, 5],
    [221.9, 240, 161.2, 309.1, 6],
    [355, 190, 390, 229.8, 9],
    [309.5, 215, 353, 264.6, 8],
    [255.3, 240, 307.5, 299.4, 7],
  ],
  hallelujah: [
    [87.9, 190, 10, 278.7, 4],
    [159.2, 230, 89.9, 308.9, 5],
    [221.9, 270, 161.2, 339.1, 6],
    [355, 190, 390, 229.8, 9],
    [309.5, 230, 353, 279.6, 8],
    [255.3, 270, 307.5, 329.4, 7],
  ],
  chimes: [
    [115.4, 190, 10, 288.2, 2],
    [200.2, 215, 123.4, 286.6, 5],
    [351.2, 190, 390, 226.1, 9],
    [294.9, 215, 343.2, 260, 8],
    [229.1, 240, 286.9, 293.8, 7],
  ],
  twinkle: [
    [78.6, 190, 10, 286, 4],
    [147.7, 245, 86.6, 330.4, 5],
    [209.2, 300, 155.7, 374.8, 6],
    [359.2, 190, 390, 233.1, 9],
    [312.8, 245, 351.2, 298.7, 8],
    [258.8, 300, 304.8, 364.3, 7],
  ],
  frere: [
    [74.1, 190, 10, 333.3, 1],
    [136.3, 230, 88.1, 337.7, 4],
    [193.2, 270, 150.3, 365.8, 5],
    [368.4, 190, 390, 238.4, 9],
    [327.4, 230, 354.4, 290.2, 8],
    [281.1, 270, 313.4, 342.1, 7],
    [229.5, 310, 267.1, 394, 6],
  ],
  auld: [
    [55.4, 190, 10, 326.7, 2],
    [110.7, 215, 69.4, 339.3, 3],
    [161.9, 240, 124.7, 352, 4],
    [209, 265, 175.9, 364.6, 5],
    [373.3, 190, 390, 240.3, 9],
    [338.5, 215, 359.3, 277.6, 8],
    [299.6, 240, 324.5, 315, 7],
    [256.6, 265, 285.6, 352.3, 6],
  ],
  lullaby: [
    [55.4, 140, 10, 276.7, 2],
    [110.7, 195, 69.4, 319.3, 3],
    [161.9, 250, 124.7, 362, 4],
    [209, 305, 175.9, 404.6, 5],
    [373.3, 140, 390, 190.3, 9],
    [338.5, 195, 359.3, 257.6, 8],
    [299.6, 250, 324.5, 325, 7],
    [256.6, 305, 285.6, 392.3, 6],
  ],
  joy: [
    [55.4, 140, 10, 276.7, 2],
    [110.7, 180, 69.4, 304.3, 3],
    [161.9, 220, 124.7, 332, 4],
    [209, 260, 175.9, 359.6, 5],
    [373.3, 140, 390, 190.3, 9],
    [338.5, 180, 359.3, 242.6, 8],
    [299.6, 220, 324.5, 295, 7],
    [256.6, 260, 285.6, 347.3, 6],
  ],
  jingle: [
    [86.8, 190, 10, 261.6, 5],
    [168.1, 200, 100.8, 262.7, 6],
    [351.2, 190, 390, 226.1, 9],
    [288.9, 200, 337.2, 245, 8],
    [217.1, 210, 274.9, 263.8, 7],
  ],
};
