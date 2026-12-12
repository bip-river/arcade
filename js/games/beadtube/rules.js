// Bead tube's rules: the tunes, the notes, the band's chords, where everything sits and where
// a marble is at any moment. Nothing here touches the screen or the sound, so Node can test it.
//
// The toy (Jack's pick, 2026-12-12, from the "build a tune with marbles alone" redesigns): the
// player strings colored marbles into a glass tube, in order, like beads. Each color is a note.
// On every beat the tube lets the front marble go; it drops down a chute onto a rail, and the
// gate of its own color opens to drop it into a cup above its bell. The cup tips on the beat
// and the marble strikes the bell. So the order of the beads spells the tune, and the sorting
// is there to watch. One note a beat; a clear bead is a rest; the tube's length caps the tune.
// A new player first plays a ready-made tune (public domain only), then changes it.

// ---- the bells: eight, one octave of the scale, low (warm) to high (cool) ----
export const LANES = 8;
// Each lane's color. Low notes warm, high notes cool, as in Bell drops, and close to the colors
// children's classroom bells use (do red, re orange, mi yellow, fa green, sol teal...), with the
// top do a rose so no two bells share a color.
export const COLORS = ['#e2483d', '#f08a2c', '#f2c831', '#5cb85c', '#2fb3a6', '#3f7fe0', '#8f5fd6', '#e86aa6'];
export const LIGHT = ['#ffb3a8', '#ffd2a1', '#fff0a6', '#c4efbf', '#a9ece3', '#b9d3ff', '#d8c3ff', '#ffc6e1'];
export const SOLFA = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti', 'do'];
export const REST = -1;

// Moods: the same beads in another mode. Every bead is a note of the scale, so nothing clashes;
// the band's chords come from the same scale.
export const MOODS = {
  bright: { name: 'Bright', scale: [0, 2, 4, 5, 7, 9, 11] },
  wistful: { name: 'Wistful', scale: [0, 2, 3, 5, 7, 8, 10] },
  celtic: { name: 'Celtic', scale: [0, 2, 3, 5, 7, 9, 10] },
};
export const MOOD_IDS = Object.keys(MOODS);
export const SPEEDS = { slow: { name: 'Slow', bpm: 66 }, walk: { name: 'Walk', bpm: 84 }, lively: { name: 'Lively', bpm: 104 } };
export const SPEED_IDS = Object.keys(SPEEDS);
export const ROW = 16, ROWS_MAX = 4, CAP_MAX = ROW * ROWS_MAX;

// The feel, in one place so the options page can set it live.
//   edit      'replace': a color replaces the bead at the cursor; 'insert': it slips in before it
//   advance   after a color, the cursor moves on to the next bead (stringing), or stays
//   marks     'none', 'numbers' (1 to 8) or 'solfa' (do re mi) on beads and bells
//   bars      gold rings between bars in the tube
//   loop      the tune plays again and again, or once
//   ring, bright, room, band   bell ring length and brightness, room echo, band level
//   half      in four, the band's chord changes every half bar (else every bar)
//   lead      beats from a marble leaving the tube to its strike (the sorting you see)
//   tips      the gentle first-time prompts
//   empty     when an empty tube is offered: 'start', 'kept' (after the first kept tune) or 'never'
//   look      the room: 'night', 'wood' or 'day'; inst: '' (each tune its own bells) or one for all
export const TUNE = {
  edit: 'replace', advance: true, marks: 'none', bars: true, loop: true,
  ring: 1, bright: 1, room: 0.24, band: 1, lead: 2, tips: true, half: true, empty: 'kept', look: 'night', inst: '',
};
export const TODAY = { ...TUNE };

// The pitch of lane `j` in a mood, with `doMidi` the low do.
export function pitchOf(j, mood, doMidi) {
  const s = (MOODS[mood] || MOODS.bright).scale;
  return doMidi + 12 * Math.floor(j / 7) + s[((j % 7) + 7) % 7];
}

// ---- the tunes ----
// Every tune here is in the public domain (all published before 1870). Each is set one note a
// beat, as the tube plays, with '.' for a rest (a clear bead): a long note is a note and a rest.
// Lanes are written 1 to 8 (do to the high do) so the tunes read as scale degrees.
// A tune that needs the sol below do is moved up a fourth so it sits in the octave: the same
// tune, the same steps, with fa as its home (Westminster, Amazing Grace).
//   bpb: beats in a bar; pick: beats before the first bar line (an upbeat); home: its home step
//   key: the low do (MIDI); bpm; inst: its instrument
export const TUNES = [
  { id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', short: 'Twinkle', by: 'French tune, 1761', bpb: 4, pick: 0, key: 60, bpm: 88, inst: 'glass',
    beads: '1155 665. 4433 221. 5544 332. 5544 332. 1155 665. 4433 221.' },
  { id: 'ode', name: 'Ode to Joy', by: 'Beethoven, 1824', bpb: 4, pick: 0, key: 62, bpm: 96, inst: 'glass',
    beads: '3345 5432 1123 322. 3345 5432 1123 211.' },
  { id: 'chimes', name: 'Westminster Chimes', short: 'Big Ben', by: 'Cambridge, 1793', bpb: 3, pick: 0, home: 3, key: 59, bpm: 84, inst: 'chimes',
    beads: '645 1.. 456 4.. 645 1.. 156 4..' },
  { id: 'grace', name: 'Amazing Grace', by: 'American hymn tune, 1829', bpb: 3, pick: 1, home: 3, key: 62, bpm: 80, inst: 'celesta',
    beads: '1 4.6 6.5 4.2 1.1 4.6 6.5 8.. 8.6 8.6 6.5 4.2 1.1 4.6 6.5 4..' },
  { id: 'jingle', name: 'Jingle Bells', by: 'James Lord Pierpont, 1857', bpb: 4, pick: 0, key: 60, bpm: 112, inst: 'celesta',
    beads: '333. 333. 3512 3... 4444 4333 5542 1...' },
  { id: 'joy', name: 'Joy to the World', short: 'Joy', by: 'Lowell Mason, after Handel, 1839', bpb: 4, pick: 0, key: 62, bpm: 84, inst: 'chimes',
    beads: '8.76 5..4 3.2. 1..5 6..6 7..7 8...' },
];
export const TUNE_BY = Object.fromEntries(TUNES.map(t => [t.id, t]));
export const FIRST_TUNE = 'twinkle';

// '1155 66.' -> [0, 0, 4, 4, 5, 5, -1]
export function parseBeads(text) {
  const out = [];
  for (const ch of text) {
    if (ch === '.') out.push(REST);
    else if (ch >= '1' && ch <= '8') out.push(Number(ch) - 1);
    else if (!/\s/.test(ch)) throw new Error(`Bad bead ${ch}`);
  }
  return out;
}
export const beadsText = beads => beads.map(b => (b === REST ? '.' : String(b + 1))).join('');

// The fewest rows that hold `n` beads (at least one, at most four).
export const rowsFor = n => Math.max(1, Math.min(ROWS_MAX, Math.ceil(n / ROW)));

// ---- the band: one chord a bar, worked out from the beads ----
// It listens to the beads, so whatever the player strings, the band covers it (Jack's conductor
// rule: the player leads, the band follows and forgives). Chords are the scale's own triads:
// I ii iii IV V vi, by their root's step.
export const chordTones = r => [r % 7, (r + 2) % 7, (r + 4) % 7];
// The bars of a tune: [start, end) indices into the beads.
export function barsOf(n, bpb, pick = 0) {
  const out = [];
  let s = 0, e = pick > 0 ? Math.min(n, pick) : Math.min(n, bpb);
  while (s < n) { out.push([s, e]); s = e; e = Math.min(n, s + bpb); }
  return out;
}
// A triad whose fifth is diminished (ti's in major) never plays: it sounds unsettled.
const dim = (r, mood) => { const s = (MOODS[mood] || MOODS.bright).scale; return ((s[(r + 4) % 7] - s[r] + 12) % 12) !== 7; };
// `every`: beats a chord lasts (a bar, or half a bar in 4). `home`: the tune's home step
// (0 is do; a tune moved up a fourth has fa, 3, as its home).
export const chordBeats = (bpb, half = TUNE.half) => (half && bpb === 4 ? 2 : bpb);
export function harmonize(beads, bpb, pick = 0, { every = chordBeats(bpb), home = 0, mood = 'bright' } = {}) {
  const bars = barsOf(beads.length, every, pick % every), out = [];
  const five = (home + 4) % 7, four = (home + 3) % 7;
  const roots = [home, four, five, (home + 5) % 7, (home + 1) % 7, (home + 2) % 7].filter(r => !dim(r, mood));
  let prev = home;
  bars.forEach(([s, e], bi) => {
    const notes = [];
    for (let i = s; i < e; i++) if (beads[i] !== REST) notes.push({ d: beads[i] % 7, w: i === s ? 1.6 : (i - s) % 2 === 0 ? 1.2 : 0.9 });
    if (!notes.length) { out.push(prev); return; }
    let best = roots[0], bestScore = -1e9;
    for (const r of roots) {
      const tones = chordTones(r);
      let sc = 0;
      for (const n of notes) sc += tones.includes(n.d) ? (n.d === r ? 1.05 : 1) * n.w : -0.7 * n.w;
      sc += r === home ? 0.6 : r === four || r === five ? 0.5 : 0;  // I, IV, V a little preferred
      if (r === prev) sc += 0.15;                                     // stay put if it fits as well
      if ((bi === 0 || bi === bars.length - 1) && r === home) sc += 0.8;  // start and end at home
      if (bi === bars.length - 2 && r === five) sc += 0.3;             // V before the last
      if (sc > bestScore + 1e-9) { bestScore = sc; best = r; }
    }
    out.push(best); prev = best;
  });
  return out;
}
// The band's notes for a chord: a pad of three around the middle and a bass root.
export function chordNotes(r, mood, doMidi) {
  const pad = chordTones(r).map(d => {
    let m = pitchOf(d, mood, doMidi - 12);
    while (m < doMidi - 9) m += 12;
    while (m >= doMidi + 3) m -= 12;
    return m;
  }).sort((a, b) => a - b);
  let bass = pitchOf(r, mood, doMidi - 24);
  if (bass > doMidi - 14) bass -= 12;
  return { pad, bass };
}

// ---- where things sit (a room 400 wide; height from the screen) ----
export const W = 400, PAL = 58;
export const BEAD_R = 9;
const SLOT_DX = 21.2, X0 = 54, CHUTE_X = 20, RAIL_END = 392;
export function layout(H, rows) {
  const tubeTop = 14, rowH = 26, tubeH = rows * rowH;
  const minH = tubeTop + tubeH + 40 + 18 + 34 + 96 + 34 + PAL;
  const extra = Math.max(0, H - minH);
  const gap = 40 + Math.min(90, extra * 0.35);
  const bellK = 1 + Math.min(0.7, extra * 0.4 / 96);
  const railY0 = tubeTop + tubeH + gap;
  const railY = x => railY0 + (x - CHUTE_X) / (RAIL_END - CHUTE_X) * 16;
  const gx = j => 66 + j * 43;
  const fallH = 30 + Math.min(20, extra * 0.08);
  const cupY = j => railY(gx(j)) + 18;
  const bellTop = j => cupY(j) + fallH;
  const bellLen = j => (96 - j * 6) * bellK;
  const trayY = Math.min(H - PAL - 12, bellTop(0) + bellLen(0) + 20);
  return {
    H, rows, tubeTop, rowH, rowY: r => tubeTop + 13 + r * rowH, chuteX: CHUTE_X, railY0, railY, railEnd: RAIL_END,
    gx, cupY, fallH, bellTop, bellLen, trayY, x0: X0, dx: SLOT_DX,
  };
}
// Slot `s` of the tube (0 is the front, at the exit): its place. The tube winds back and
// forth, row under row, so it reads left to right, then right to left, like a bead string.
export function slotXY(L, s) {
  const r = Math.floor(s / ROW), c = s % ROW, col = r % 2 === 0 ? c : ROW - 1 - c;
  return { x: L.x0 + col * L.dx, y: L.rowY(r) };
}
// A slot in between (s may be fractional, or -1 for the exit), for beads sliding along.
export function slotAt(L, s) {
  if (s <= 0) {
    const a = slotXY(L, 0);
    return { x: a.x + s * (a.x - L.chuteX), y: a.y };
  }
  const i = Math.floor(s), f = s - i;
  const a = slotXY(L, i), b = slotXY(L, i + 1);
  if (f === 0) return a;
  if (Math.floor(i / ROW) === Math.floor((i + 1) / ROW)) return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  // round the bend
  const right = Math.floor(i / ROW) % 2 === 0, cx = a.x, cy = (a.y + b.y) / 2, rr = (b.y - a.y) / 2;
  const ang = -Math.PI / 2 + Math.PI * f;
  return { x: cx + (right ? 1 : -1) * Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr };
}
// The nearest slot to a point in the tube, or -1.
export function slotNear(L, x, y, cap) {
  let best = -1, bd = 15 * 15;
  for (let s = 0; s < cap; s++) {
    const p = slotXY(L, s), d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// ---- a marble's journey, in beats from leaving the tube ----
// It leaves the front, drops down the chute, rolls along the rail, drops through its gate
// into its cup, waits, and the cup tips so it strikes the bell `lead` beats after it left: on
// the beat, whatever its lane. A clear bead (a rest) rolls the whole rail and off the end.
// The rail's speed is set so that even the first gate's cup is empty again within a beat
// (the same note twice in a row never piles up).
export const T_EXIT = 0.15, T_CHUTE = 0.55, FALL = 0.22, BOUNCE = 0.4;
export function timing(L, lead = TUNE.lead) {
  // a longer lead is spent in the chute, so the rail (and the wait in the cups) stays under a beat
  const tip = lead - FALL, railStart = Math.max(T_EXIT + T_CHUTE, tip - 1.07);
  const span = Math.max(0.5, Math.min(0.95, tip - railStart - 0.12)), v = (L.gx(LANES - 1) - L.chuteX) / span;
  return { railStart, tip, v, arrive: j => railStart + (L.gx(j) - L.chuteX) / v, offEnd: railStart + (L.railEnd - L.chuteX) / v };
}
const ease = f => f * f * (3 - 2 * f);
// Where a marble of lane `j` (or REST) is `u` beats after leaving. Returns
// { x, y, stage, done } where stage is 'exit' | 'chute' | 'rail' | 'cup' | 'fall' | 'bounce' | 'tray'.
export function marbleAt(L, Tm, j, u, dir = 1) {
  const r = BEAD_R - 2, front = slotXY(L, 0);
  if (u < T_EXIT) { const f = ease(u / T_EXIT); return { x: front.x + (L.chuteX - front.x) * f, y: front.y, stage: 'exit' }; }
  if (u < Tm.railStart) {
    const f = (u - T_EXIT) / (Tm.railStart - T_EXIT);
    return { x: L.chuteX, y: front.y + (L.railY0 - r - front.y) * f * f, stage: 'chute' };
  }
  const end = j === REST ? Tm.offEnd : Tm.arrive(j);
  if (u < end) { const x = L.chuteX + (u - Tm.railStart) * Tm.v; return { x, y: L.railY(x) - r, stage: 'rail' }; }
  if (j !== REST) {
    const gx = L.gx(j), cupFloor = L.cupY(j) + 4 - r;
    if (u < end + 0.08) { const f = (u - end) / 0.08; return { x: gx, y: L.railY(gx) - r + (cupFloor - L.railY(gx) + r) * f * f, stage: 'cup' }; }
    if (u < Tm.tip) return { x: gx, y: cupFloor, stage: 'cup' };
    const strike = Tm.tip + FALL;
    if (u < strike) { const f = (u - Tm.tip) / FALL; return { x: gx, y: cupFloor + (L.bellTop(j) - r - cupFloor) * f * f, stage: 'fall' }; }
    if (u < strike + BOUNCE) {
      const f = (u - strike) / BOUNCE;
      return { x: gx + dir * 20 * f, y: L.bellTop(j) - r - 16 * Math.sin(Math.PI * Math.min(1, f * 1.4)) + Math.max(0, f - 0.7) * 30, stage: 'bounce' };
    }
    return tray(L, gx + dir * 20, L.bellTop(j) - r + 9, u - strike - BOUNCE, r);
  }
  return tray(L, L.railEnd, L.railY(L.railEnd) - r, u - end, r);
}
// Falling to the tray, then rolling right and out through the hole at its end.
function tray(L, x0, y0, u, r) {
  const fallT = 0.3, ty = L.trayY - r;
  if (u < fallT) { const f = u / fallT; return { x: x0 + 6 * f, y: y0 + (ty - y0) * f * f, stage: 'tray' }; }
  const x = x0 + 6 + (u - fallT) * 260;
  return { x, y: ty, stage: 'tray', done: x > W + 10 };
}

// ---- saves ----
export function tuneFrom(t, mood = 'bright') {
  const beads = parseBeads(t.beads);
  return { v: 1, beads, bpb: t.bpb, pick: t.pick || 0, home: t.home || 0, key: t.key, bpm: t.bpm, inst: t.inst, mood, rows: rowsFor(beads.length), name: t.short || t.name, from: t.id };
}
export const INST_IDS = ['glass', 'celesta', 'chimes'];
export const INST_NAMES = { glass: 'Glass bells', celesta: 'Celesta', chimes: 'Chimes' };
export const validSave = m => !!m && m.v === 1 && Array.isArray(m.beads) && m.beads.length <= CAP_MAX
  && m.beads.every(b => Number.isInteger(b) && b >= REST && b < LANES)
  && [2, 3, 4].includes(m.bpb) && (m.home == null || (Number.isInteger(m.home) && m.home >= 0 && m.home < 7)) && Number.isInteger(m.pick) && m.pick >= 0 && m.pick < m.bpb
  && Number.isFinite(m.key) && m.key >= 48 && m.key <= 72 && Number.isFinite(m.bpm) && m.bpm >= 40 && m.bpm <= 160
  && !!MOODS[m.mood] && INST_IDS.includes(m.inst) && Number.isInteger(m.rows) && m.rows >= 1 && m.rows <= ROWS_MAX
  && m.beads.length <= m.rows * ROW;
export const sameTune = (a, b) => beadsText(a.beads) === beadsText(b.beads) && a.mood === b.mood && a.bpb === b.bpb;
