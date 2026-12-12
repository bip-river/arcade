// Rolling staff, the rules: tunes, the staff, the marble's path and the band's chords. Nothing
// here touches the screen or the audio, so Node can test it all.
//
// The idea (Jack's pick, 2026-12-12): a marble rolls left to right across a music staff. Across
// is time, up is pitch. Bells sit on the lines and spaces, and each rings as the marble reaches
// it, so laying bells is writing music. A new player first plays a ready-made tune, then
// changes it. Tracing a tune and starting from an empty staff come later in the game.
//
// Every tune is in the public domain (all first published before 1870). Each is written in
// its usual key and moved to C here, so every line and space is a plain note with no sharps or
// flats: what a player reads first. The bells use all seven notes of C; the band changes its
// chord to fit whatever the player lays, so no bell ever sounds wrong against it.

// ---- the staff ------------------------------------------------------------------------
// A step is a line or a space: 0 is middle C (C4), 2 is E4 (the bottom line), 10 is F5 (the
// top line). The staff runs from A3 (two ledger lines below) to A5 (one above).
export const S_LO = -2, S_HI = 12, LINES = [2, 4, 6, 8, 10];
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const DEG = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };
export const mod = (a, n) => ((a % n) + n) % n;
export const letterOf = s => LETTERS[mod(s, 7)];
export const nameOf = s => letterOf(s) + (4 + Math.floor(s / 7));
export const midiOfStep = s => 60 + 12 * Math.floor(s / 7) + MAJ[mod(s, 7)];
export function stepOfMidi(m) {
  const d = DEG[mod(m, 12)];
  if (d == null) return null;                        // a sharp or flat: not on this staff yet
  return 7 * (Math.floor(m / 12) - 5) + d;
}
// A line (true) or a space; ledger lines are the lines off the staff.
export const onLine = s => mod(s, 2) === 0;
export const ledgersFor = s => {
  const out = [];
  if (s <= 0) for (let l = 0; l >= s; l -= 2) out.push(l);
  if (s >= 12) for (let l = 12; l <= s; l += 2) out.push(l);
  return out;
};

// ---- tunes ------------------------------------------------------------------------------
// Notes are NOTE:length, the length in sixteenth notes (a beat is four); r is a rest. Chords
// are ROMAN:length on the same clock. pick: how long the lead-in before the first bar line is.
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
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
export const CHORDS = { I: [0, 4, 7], ii: [2, 5, 9], iii: [4, 7, 11], IV: [5, 9, 0], V: [7, 11, 2], vi: [9, 0, 4] };
export const CHORD_IDS = Object.keys(CHORDS);
export function parseChords(text) {
  const out = []; let t = 0;
  for (const tok of (text || '').split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, l] = tok.split(':'), len = Number(l);
    if (!CHORDS[n] || !(len > 0)) throw new Error(`Bad chord ${tok}`);
    out.push({ t, c: n, len });
    t += len;
  }
  return out;
}

// key: the tonic's pitch class as written (0 C ... 11 B); beats: to a bar; speed: beats a
// minute; inst: its own instrument.
export const TUNES = [
  {
    id: 'ode', name: 'Ode to Joy', short: 'Ode to Joy', by: 'Beethoven, 1824', key: 2, beats: 4, bpm: 84, inst: 'bell',
    notes: `F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | F#4:6 E4:2 E4:8 |
            F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | E4:6 D4:2 D4:8 |
            E4:4 E4:4 F#4:4 D4:4 | E4:4 F#4:2 G4:2 F#4:4 D4:4 | E4:4 F#4:2 G4:2 F#4:4 E4:4 | D4:4 E4:4 A3:8 |
            F#4:4 F#4:4 G4:4 A4:4 | A4:4 G4:4 F#4:4 E4:4 | D4:4 D4:4 E4:4 F#4:4 | E4:6 D4:2 D4:8`,
    chords: `I:16 | V:16 | I:16 | I:8 V:8 | I:16 | V:16 | I:16 | V:8 I:8 |
             V:8 I:8 | V:8 I:8 | V:8 I:8 | I:8 V:8 | I:16 | V:16 | I:16 | V:8 I:8`,
  },
  {
    id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', short: 'Twinkle', by: 'French tune, 1761', key: 0, beats: 4, bpm: 84, inst: 'glass',
    notes: `C4:4 C4:4 G4:4 G4:4 | A4:4 A4:4 G4:8 | F4:4 F4:4 E4:4 E4:4 | D4:4 D4:4 C4:8 |
            G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8 | G4:4 G4:4 F4:4 F4:4 | E4:4 E4:4 D4:8 |
            C4:4 C4:4 G4:4 G4:4 | A4:4 A4:4 G4:8 | F4:4 F4:4 E4:4 E4:4 | D4:4 D4:4 C4:8`,
    chords: `I:16 | IV:8 I:8 | IV:8 I:8 | V:8 I:8 | I:8 IV:8 | I:8 V:8 | I:8 IV:8 | I:8 V:8 |
             I:16 | IV:8 I:8 | IV:8 I:8 | V:8 I:8`,
  },
  {
    id: 'grace', name: 'Amazing Grace', short: 'Amazing Grace', by: 'American hymn tune, 1829', key: 7, beats: 3, bpm: 66, inst: 'harp', pick: 4,
    notes: `D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | G4:8 E4:4 | D4:8 D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | D5:12 | D5:8 B4:4 |
            D5:8 B4:2 G4:2 | B4:8 A4:4 | G4:8 E4:4 | D4:8 D4:4 | G4:8 B4:2 G4:2 | B4:8 A4:4 | G4:8`,
    chords: `V:4 | I:12 | I:12 | IV:12 | I:12 | I:12 | I:8 V:4 | V:12 | V:12 |
             I:12 | I:12 | IV:12 | I:12 | I:12 | V:12 | I:8`,
  },
  {
    // Brahms's own notes (Wiegenlied, Op. 49 No. 4, as Mutopia has them).
    id: 'lullaby', name: 'Brahms’ Lullaby', short: 'Lullaby', by: 'Brahms, 1868', key: 3, beats: 3, bpm: 66, inst: 'harp', pick: 4,
    notes: `G4:2 G4:2 | Bb4:6 G4:2 G4:4 | Bb4:4 r:4 G4:2 Bb4:2 | Eb5:4 D5:6 C5:2 | C5:4 Bb4:4 F4:2 G4:2 |
            Ab4:4 F4:4 F4:2 G4:2 | Ab4:4 r:4 F4:2 Ab4:2 | D5:2 C5:2 Bb4:4 D5:4 | Eb5:4 r:4 Eb4:2 Eb4:2 |
            Eb5:8 C5:2 Ab4:2 | Bb4:8 G4:2 Eb4:2 | Ab4:4 Bb4:4 C5:4 | Bb4:8 Eb4:2 Eb4:2 |
            Eb5:8 C5:2 Ab4:2 | Bb4:8 G4:2 Eb4:2 | Ab4:4 G4:4 F4:4 | Eb4:8`,
    chords: `I:4 | I:12 | I:12 | V:12 | V:12 | V:12 | V:12 | V:12 | I:12 |
             IV:12 | I:12 | V:12 | I:12 | IV:12 | I:12 | V:12 | I:8`,
  },
  {
    id: 'frere', name: 'Frère Jacques', short: 'Frère Jacques', by: 'French round, 1700s', key: 0, beats: 4, bpm: 88, inst: 'marimba',
    notes: `C4:4 D4:4 E4:4 C4:4 | C4:4 D4:4 E4:4 C4:4 | E4:4 F4:4 G4:8 | E4:4 F4:4 G4:8 |
            G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | G4:2 A4:2 G4:2 F4:2 E4:4 C4:4 | C4:4 G3:4 C4:8 | C4:4 G3:4 C4:8`,
    chords: `I:16 | I:16 | I:16 | I:16 | I:16 | I:16 | I:4 V:4 I:8 | I:4 V:4 I:8`,
  },
  {
    id: 'auld', name: 'Auld Lang Syne', short: 'Auld Lang Syne', by: 'Scottish tune, 1799', key: 7, beats: 4, bpm: 72, inst: 'harp', pick: 4,
    notes: `D4:4 | G4:6 G4:2 G4:4 B4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 G4:2 B4:4 D5:4 | E5:12 E5:4 |
            D5:6 B4:2 B4:4 G4:4 | A4:6 G4:2 A4:4 B4:4 | G4:6 E4:2 E4:4 D4:4 | G4:12`,
    chords: `V:4 | I:16 | V:16 | I:16 | IV:16 | I:16 | V:16 | I:8 IV:4 I:4 | I:12`,
  },
  {
    id: 'jingle', name: 'Jingle Bells', short: 'Jingle Bells', by: 'James Lord Pierpont, 1857', key: 7, beats: 4, bpm: 108, inst: 'glass',
    notes: `B4:4 B4:4 B4:8 | B4:4 B4:4 B4:8 | B4:4 D5:4 G4:6 A4:2 | B4:16 | C5:4 C5:4 C5:6 C5:2 | C5:4 B4:4 B4:4 B4:2 B4:2 | B4:4 A4:4 A4:4 B4:4 | A4:8 D5:8 |
            B4:4 B4:4 B4:8 | B4:4 B4:4 B4:8 | B4:4 D5:4 G4:6 A4:2 | B4:16 | C5:4 C5:4 C5:6 C5:2 | C5:4 B4:4 B4:4 B4:2 B4:2 | D5:4 D5:4 C5:4 A4:4 | G4:16`,
    chords: `I:16 | I:16 | I:16 | I:16 | IV:16 | I:16 | V:16 | V:16 |
             I:16 | I:16 | I:16 | I:16 | IV:16 | I:16 | V:16 | I:16`,
  },
  {
    // The first line: a falling scale, the bells step down the staff.
    id: 'joy', name: 'Joy to the World', short: 'Joy to the World', by: 'Lowell Mason, after Handel, 1839', key: 2, beats: 2, bpm: 72, inst: 'bell',
    notes: `D5:4 C#5:3 B4:1 | A4:6 G4:2 | F#4:4 E4:4 | D4:6 A4:2 | B4:6 B4:2 | C#5:6 C#5:2 | D5:16`,
    chords: `I:4 V:4 | I:6 IV:2 | I:4 V:4 | I:8 | V:8 | V:8 | I:16`,
  },
  {
    // The hour: the four changes, then the hour bell (Westminster Quarters, 1793).
    id: 'chimes', name: 'Westminster Chimes', short: 'Big Ben', by: 'Cambridge, 1793', key: 4, beats: 3, bpm: 72, inst: 'bell',
    notes: `E4:4 G#4:4 F#4:4 | B3:12 | E4:4 F#4:4 G#4:4 | E4:12 | G#4:4 E4:4 F#4:4 | B3:12 | B3:4 F#4:4 G#4:4 | E4:12 |
            E3:12 | r:12 | E3:12 | r:12 | E3:12`,
    chords: '',
  },
];
export const TUNE_BY = Object.fromEntries(TUNES.map(t => [t.id, t]));

// A tune on the staff: moved to C, an octave chosen so it sits on the five lines with as few
// ledger lines as can be. Returns { notes: [{t, s}], len, bar, pick, chords }.
export function staffTune(tune) {
  const { notes, len } = parseNotes(tune.notes);
  let best = null;
  for (let o = -2; o <= 2; o++) {
    const sh = -tune.key + 12 * o, ss = notes.map(n => stepOfMidi(n.midi + sh));
    if (ss.some(s => s == null)) throw new Error(`${tune.id}: not all in its key`);
    const lo = Math.min(...ss), hi = Math.max(...ss);
    if (lo < S_LO || hi > S_HI) continue;
    // a ledger line costs one, a note just off the lines a little; nearer the middle line breaks a tie
    const cost = ss.reduce((a, s) => a + ledgersFor(s).length + (s < 2 || s > 10 ? 0.3 : 0), 0) + Math.abs((lo + hi) / 2 - 6) * 0.05;
    if (!best || cost < best.cost - 0.01) best = { cost, ss };       // a tie goes to the lower: nearer middle C
  }
  if (!best) throw new Error(`${tune.id} doesn't fit the staff`);
  return {
    notes: notes.map((n, i) => ({ t: n.t, s: best.ss[i] })),
    len, bar: tune.beats * 4, pick: tune.pick || 0, chords: parseChords(tune.chords),
  };
}

// ---- a piece: the bells on the staff ---------------------------------------------------------
// notes: [{t, s}], t in sixteenths from the start; at most one bell to a line or space at one
// moment. Kept sorted by time, then low to high.
export const sortNotes = ns => ns.slice().sort((a, b) => a.t - b.t || a.s - b.s);
export const keyOf = n => `${n.t}:${n.s}`;
export function sameNotes(a, b) {
  if (a.length !== b.length) return false;
  const A = sortNotes(a), B = sortNotes(b);
  return A.every((n, i) => n.t === B[i].t && n.s === B[i].s);
}
// The staff's length: the tune's own, or past the last bell, to a whole bar, and one bar more
// to write in.
export function staffLen(notes, len0, bar, pick) {
  const last = notes.reduce((m, n) => Math.max(m, n.t + 4), 0), end = Math.max(len0, last);
  return pick + Math.ceil((end - pick) / bar) * bar + bar;
}
// When the tune is over: just past its last bell's ring.
export const endOf = notes => notes.reduce((m, n) => Math.max(m, n.t), 0) + 8;

// The bells the marble lands on: the highest at each moment (the others ring with it).
export function leads(notes) {
  const by = new Map();
  for (const n of notes) { const o = by.get(n.t); if (o == null || n.s > o) by.set(n.t, n.s); }
  return [...by].map(([t, s]) => ({ t, s })).sort((a, b) => a.t - b.t);
}

// ---- the marble's path ----------------------------------------------------------------------
// Where the marble is at time `tau` (sixteenths), as { t, s, lift }: across, the step it is
// over (a fraction), and how far above that it is, in steps. It lands on each lead bell
// exactly when that bell rings.
//   'hop'    it bounces from bell to bell, higher when the gap is longer (a sing-along ball)
//   'roll'   it rolls along a smooth track that runs through the tops of the bells
//   'sweep'  it rolls along a rail under the staff; a light above it rings each bell it meets
export function marbleAt(ls, tau, motion = 'hop', arc = 1) {
  if (motion === 'sweep') return { t: tau, s: S_LO - 2.2, lift: 0 };
  if (!ls.length) return { t: tau, s: 6, lift: 3 };
  const first = ls[0], last = ls[ls.length - 1];
  if (tau <= first.t) {
    const u = clamp01(1 - (first.t - tau) / 4);
    // a hop: it waits on the first bell, hops up and lands as it rings; otherwise it rolls in
    if (motion === 'hop') return { t: first.t, s: first.s, lift: 4 * 1.8 * arc * u * (1 - u) };
    return { t: tau, s: first.s, lift: 0 };
  }
  if (tau >= last.t) {                                    // and hops off the last, down out of the staff
    const u = (tau - last.t) / 4;
    return { t: tau, s: last.s, lift: (motion === 'hop' ? 4 * arc * 1.4 * u * (1 - u) : 0) - (u > 1 ? (u - 1) * (u - 1) * 18 : 0) };
  }
  let i = 0;
  while (i < ls.length - 2 && ls[i + 1].t <= tau) i++;
  const a = ls[i], b = ls[i + 1], d = b.t - a.t, u = (tau - a.t) / d;
  if (motion === 'roll') {
    const p = ls[i - 1] || { t: a.t - d, s: a.s }, q = ls[i + 2] || { t: b.t + d, s: b.s };
    // a Catmull-Rom curve through the bells' tops, by time
    const m1 = (b.s - p.s) / (b.t - p.t) * d, m2 = (q.s - a.s) / (q.t - a.t) * d;
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { t: tau, s: h00 * a.s + h10 * m1 + h01 * b.s + h11 * m2, lift: 0 };
  }
  // a hop: higher for a longer gap, and always clears the higher bell
  const H = arc * (Math.min(4.5, 0.9 + 0.55 * Math.sqrt(d)) + Math.abs(b.s - a.s) * 0.35);
  return { t: tau, s: a.s + (b.s - a.s) * u, lift: 4 * H * u * (1 - u) };
}
const clamp01 = v => Math.max(0, Math.min(1, v));

// ---- the band -------------------------------------------------------------------------------
// The chord for each bar: the tune's own while that bar's bells are still as written, and
// otherwise the chord that best fits the bells the player laid there (strong beats count
// most). An empty bar keeps the chord before it.
export function chordFits(c, notes, bar) {
  const tones = CHORDS[c];
  let sc = c === 'I' ? 0.35 : c === 'V' || c === 'IV' ? 0.2 : 0;
  for (const n of notes) {
    const pc = mod(midiOfStep(n.s), 12), at = n.t % bar;
    const w = at === 0 ? 2 : at % 4 === 0 ? 1.2 : 0.6;
    if (tones.includes(pc)) sc += w * (pc === tones[0] ? 1.15 : 1);
    else sc -= w * 0.8;
  }
  return sc;
}
export function bandChords(notes, piece) {
  const { len, bar, pick, chords, orig } = piece;
  const out = [];
  let prev = 'I';
  const barsAt = [];
  if (pick) barsAt.push([0, pick]);
  for (let t = pick; t < len; t += bar) barsAt.push([t, Math.min(len, t + bar)]);
  barsAt.forEach(([b0, b1], k) => {
    const mine = notes.filter(n => n.t >= b0 && n.t < b1);
    const was = orig ? orig.filter(n => n.t >= b0 && n.t < b1) : null;
    if (was && chords && chords.length && sameNotes(mine, was)) {
      const cs = chords.filter(c => c.t < b1 && c.t + c.len > b0);
      if (cs.length) {
        for (const c of cs) out.push({ t: Math.max(b0, c.t), c: c.c, len: Math.min(b1, c.t + c.len) - Math.max(b0, c.t) });
        prev = cs[cs.length - 1].c;
        return;
      }
    }
    if (!mine.length) { out.push({ t: b0, c: prev, len: b1 - b0, rest: true }); return; }
    const rel = mine.map(n => ({ s: n.s, t: n.t - b0 + (k === 0 && pick ? bar - pick : 0) }));
    let best = prev, bs = -1e9;
    const lastBar = b1 >= len - bar;
    for (const c of CHORD_IDS) { const v = chordFits(c, rel, bar) + (lastBar && c === 'I' ? 0.5 : 0); if (v > bs) { bs = v; best = c; } }
    out.push({ t: b0, c: best, len: b1 - b0 });
    prev = best;
  });
  return out;
}
// The chord's notes for the band: a soft pad in the middle (E3 to G4) and a bass root.
export function voicing(c) {
  const tones = CHORDS[c], root = 36 + tones[0];
  const pad = tones.map(pc => { let m = 48 + pc; if (m < 52) m += 12; return m; }).sort((a, b) => a - b);
  return { bass: root, pad };
}

// ---- keeping --------------------------------------------------------------------------------
export const validPiece = p => !!p && p.v === 1 && typeof p.tune === 'string' && !!TUNE_BY[p.tune] && Array.isArray(p.notes)
  && p.notes.every(n => Array.isArray(n) && n.length === 2 && Number.isInteger(n[0]) && n[0] >= 0 && n[0] < 4096 && Number.isInteger(n[1]) && n[1] >= S_LO && n[1] <= S_HI);
export const pieceOf = (tuneId, notes, extra = {}) => ({ v: 1, tune: tuneId, notes: sortNotes(notes).map(n => [n.t, n.s]), ...extra });
export const notesOf = p => p.notes.map(([t, s]) => ({ t, s }));
