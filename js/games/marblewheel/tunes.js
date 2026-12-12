// Marble wheel: the ready-made tunes, and how a tune becomes marbles on the wheel.
//
// Every tune here is in the public domain: each was written and first published long ago
// (the newest, Jingle Bells, in 1857). The melodies are the ones the Bell drops tune machines
// checked (Mutopia's Handel and Brahms; New Britain from a shape-note hymnal; the standard
// versions of the rest), cut to one phrase that loops: one turn of the wheel is eight bars,
// and a tune's pickup is folded into the end of its last bar, so the turn runs round into
// the start again as a song does.
//
// Notes are written NOTE:length, the length in sixteenth notes (a beat is four); r is a rest.
// The wheel has one row of holes to each eighth note, so every length here is even.
// Chords are ROMAN:length under the same clock (I, ii, iii, IV, V, vi), for the band.

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
// 'D5:6 A4:2 | r:4' -> [{ t, midi, len }] and the tune's length, both in sixteenths.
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
export const ROMAN = { I: [0, 'M'], ii: [2, 'm'], iii: [4, 'm'], IV: [5, 'M'], V: [7, 'M'], vi: [9, 'm'] };
export function parseChords(text) {
  const out = []; let t = 0;
  for (const tok of (text || '').split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, l] = tok.split(':'), len = Number(l);
    if (!ROMAN[n] || !(len > 0)) throw new Error(`Bad chord ${tok}`);
    out.push({ t, name: n, len });
    t += len;
  }
  return out;
}
export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// The steps of the scale a five-note wheel lets the player add (the fourth and seventh left out).
export const FIVE = new Set([0, 1, 2, 4, 5]);

// key: the tonic as a MIDI note (D4 = 62); beats: to a bar; speed: beats a minute; need: the
// fewest bells the tune fits on (8 is one octave of its key).
export const TUNES = [
  {
    id: 'ode', name: 'Ode to Joy', by: 'Beethoven, 1824', key: 62, beats: 4, bpm: 84,
    notes: `F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | F#4:6 E4:2 E4:8 |
            F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | E4:6 D4:2 D4:8`,
    chords: `I:16 | V:8 I:8 | I:16 | I:8 V:8 | I:16 | V:8 I:8 | I:16 | V:8 I:8`,
  },
  {
    id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', by: 'French tune, 1761', key: 60, beats: 4, bpm: 80,
    notes: `C4:4 C4:4 G4:4 G4:4 | A4:4 A4:4 G4:8 | F4:4 F4:4 E4:4 E4:4 | D4:4 D4:4 C4:8 |
            G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8 | G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8`,
    chords: `I:16 | IV:8 I:8 | IV:8 I:8 | V:8 I:8 | I:8 IV:8 | I:8 V:8 | I:8 IV:8 | I:8 V:8`,
  },
  {
    // The first line ("…that saved a wretch like me"); the pickup D comes round at the end.
    id: 'grace', name: 'Amazing Grace', by: 'American hymn tune, 1829', key: 67, beats: 3, bpm: 72,
    notes: `G4:8 B4:2 G4:2 | B4:8 A4:4 | G4:8 E4:4 | D4:8 D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | D5:12 | D5:8 D4:4`,
    chords: `I:12 | I:12 | IV:12 | I:12 | I:12 | I:8 V:4 | V:12 | V:12`,
  },
  {
    // Brahms's own notes (Wiegenlied, Op. 49 No. 4); the pickup G G comes round at the end.
    id: 'lullaby', name: 'Brahms’ Lullaby', by: 'Brahms, 1868', key: 63, beats: 3, bpm: 66,
    notes: `Bb4:6 G4:2 G4:4 | Bb4:4 r:4 G4:2 Bb4:2 | Eb5:4 D5:6 C5:2 | C5:4 Bb4:4 F4:2 G4:2 |
            Ab4:4 F4:4 F4:2 G4:2 | Ab4:4 r:4 F4:2 Ab4:2 | D5:2 C5:2 Bb4:4 D5:4 | Eb5:4 r:4 G4:2 G4:2`,
    chords: `I:12 | I:12 | IV:12 | I:12 | V:12 | V:12 | V:12 | I:12`,
  },
  {
    id: 'jingle', name: 'Jingle Bells', by: 'James Lord Pierpont, 1857', key: 67, beats: 4, bpm: 100,
    notes: `B4:4 B4:4 B4:8 | B4:4 B4:4 B4:8 | B4:4 D5:4 G4:6 A4:2 | B4:16 |
            C5:4 C5:4 C5:6 C5:2 | C5:4 B4:4 B4:4 B4:2 B4:2 | B4:4 A4:4 A4:4 B4:4 | A4:8 D5:8`,
    chords: `I:16 | I:16 | I:16 | I:16 | IV:16 | I:16 | V:16 | V:16`,
  },
  {
    // The hour: the four changes (Westminster Quarters, 1793). Bells only, no band.
    id: 'chimes', name: 'Westminster Chimes', by: 'Cambridge, 1793', key: 64, beats: 3, bpm: 72,
    notes: `E4:4 G#4:4 F#4:4 | B3:12 | E4:4 F#4:4 G#4:4 | E4:12 | G#4:4 E4:4 F#4:4 | B3:12 | B3:4 F#4:4 G#4:4 | E4:12`,
    chords: '',
  },
  {
    // A round: the tune is laid four times, each voice two bars after the last.
    id: 'frere', name: 'Frère Jacques (a round)', by: 'French round, 1700s', key: 60, beats: 4, bpm: 88, voices: [0, 16, 32, 48], need: 10,
    notes: `C4:4 D4:4 E4:4 C4:4 | C4:4 D4:4 E4:4 C4:4 | E4:4 F4:4 G4:8 | E4:4 F4:4 G4:8 |
            G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | C4:4 G3:4 C4:8 | C4:4 G3:4 C4:8`,
    chords: 'I:128',
  },
  {
    // The first verse; its pickup D comes round at the end.
    id: 'auld', name: 'Auld Lang Syne', by: 'Scottish tune, 1799', key: 67, beats: 4, bpm: 76, need: 10,
    notes: `G4:6 G4:2 G4:4 B4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 G4:2 B4:4 D5:4 | E5:12 E5:4 |
            D5:6 B4:2 B4:4 G4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 E4:2 E4:4 D4:4 | G4:12 D4:4`,
    chords: `I:16 | V:16 | I:16 | IV:16 | I:16 | V:16 | I:8 IV:4 I:4 | I:12 V:4`,
  },
];
export const TUNE_BY = Object.fromEntries(TUNES.map(t => [t.id, t]));
export const needOf = t => t.need || 8;

// The scale step (from the tonic, counting on through the octaves) of a MIDI note in a key.
export function stepOf(midi, key) {
  const d = midi - key, o = Math.floor(d / 12), pc = ((d % 12) + 12) % 12, i = MAJOR.indexOf(pc);
  return i < 0 ? null : o * 7 + i;
}
// The note of scale step i in a key.
export const midiAt = (i, key) => key + 12 * Math.floor(i / 7) + MAJOR[((i % 7) + 7) % 7];

// Where a wheel's lowest bell sits (its scale step from the tonic), for a span of steps lo..hi
// on `cols` bells: as low as the tune's lowest note, as high as its highest allows, and on the
// tonic (or failing that the fifth) when there is a choice, so the bells read do, re, mi.
export function footFor(lo, hi, cols) {
  if (hi - lo > cols - 1) return null;
  let best = lo;
  for (let f = lo; f >= hi - (cols - 1); f--) {
    const deg = ((f % 7) + 7) % 7;
    if (deg === 0) return f;
    if (deg === 4 && ((best % 7) + 7) % 7 !== 4) best = f;
  }
  return best;
}

// A tune laid on a wheel: { tune, key, beats, bpm, rows, cols, foot, cells: ['row:col', …], chords }.
// Rows are eighth notes; a wheel turn is the whole tune. Null when it needs more bells.
export function tuneWheel(tune, cols = 8) {
  const { notes, len } = parseNotes(tune.notes);
  if (len % 2) throw new Error(`${tune.id}: odd length`);
  const rows = len / 2, steps = notes.map(n => {
    const s = stepOf(n.midi, tune.key);
    if (s == null) throw new Error(`${tune.id}: ${n.midi} is out of the key`);
    if (n.t % 2) throw new Error(`${tune.id}: a note off the eighths`);
    return s;
  });
  const foot = footFor(Math.min(...steps), Math.max(...steps), cols);
  if (foot == null) return null;
  const cells = new Set();
  for (const v of tune.voices || [0]) notes.forEach((n, k) => cells.add(`${(n.t / 2 + v) % rows}:${steps[k] - foot}`));
  const chords = parseChords(tune.chords).map(c => ({ row: c.t / 2, name: c.name }));
  return { tune: tune.id, key: tune.key, beats: tune.beats, bpm: tune.bpm, rows, cols, foot, cells: [...cells], chords };
}

// ---- the band: a chord to each half bar (a whole bar in three), worked out from the marbles ----
// It looks at every marble in the half bar (a marble on the beat counts more) and picks the
// chord that holds the most of them, leaning toward I, V and IV, so whatever the player lays
// gets chords that fit it (Jack's conductor rule: the player leads and the band follows).
const CHORD_TONES = { I: [0, 2, 4], ii: [1, 3, 5], iii: [2, 4, 6], IV: [3, 5, 0], V: [4, 6, 1], vi: [5, 0, 2] };
const LEAN = { I: 0.5, V: 0.35, IV: 0.3, vi: 0.15, ii: 0.1, iii: -0.2 };
export function harmonize(wheel, cells = wheel.cells) {
  const span = wheel.beats === 3 ? 6 : 4, parts = wheel.rows / span, byRow = new Map();
  for (const c of cells) { const [r, col] = c.split(':').map(Number); if (!byRow.has(r)) byRow.set(r, []); byRow.get(r).push(wheel.foot + col); }
  const out = [];
  let last = 'I';
  for (let p = 0; p < parts; p++) {
    let best = last, bestS = -Infinity;
    for (const name of Object.keys(CHORD_TONES)) {
      let s = LEAN[name] + (name === last ? 0.25 : 0);
      if (p === 0 && name === 'I') s += 0.8;
      if (p === parts - 1 && (name === 'V' || name === 'I')) s += 0.3;
      for (let r = p * span; r < (p + 1) * span; r++) for (const st of byRow.get(r) || []) {
        const w = r % 2 === 0 ? 1 : 0.5, deg = ((st % 7) + 7) % 7;
        s += CHORD_TONES[name].includes(deg) ? w : -0.7 * w;
      }
      if (s > bestS) { bestS = s; best = name; }
    }
    out.push({ row: p * span, name: best });
    last = best;
  }
  return out;
}
// The chord sounding at a row, from a list of { row, name }.
export function chordAt(list, row) {
  let c = null;
  for (const x of list) if (x.row <= row) c = x;
  return c ? c.name : (list.length ? list[list.length - 1].name : 'I');
}
// The notes of a chord in a key: { root, tones } as MIDI notes, the root in the bass's octave.
export function chordNotes(name, key) {
  const t = CHORD_TONES[name] || CHORD_TONES.I;
  return { root: midiAt(t[0] - 14, key), tones: t.map(s => midiAt(s - 7, key)) };
}
