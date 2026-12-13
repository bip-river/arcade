// Three drafts of Powder's own Score and sounds (round 1, 2026-12-13). Powder is not a conductor
// game: the player is riding, not playing notes. So the music keeps its own course (the harmony
// moves on by itself, a chord every bar or two, `onBar`, and the lead plays the Score's own theme
// over it, `tune`) and listens to the ride:
//   - how fast the rider is going (the game's new `flow` report, 0 to 1, four times a second)
//     sets how much of the music plays. Slow: the theme's long notes only, over held chords.
//     Picking up: the whole theme, and a pulse under it, through quarter notes to eighth notes.
//     Full speed: the theme's grace notes, the pulse doubled, the wind on top. The tempo never
//     changes: speed is heard as more motion inside the same pulse, and the theme is always the
//     same tune, so it can be learned and hummed.
//   - each new turn (carve) is a soft, short note of the chord, heard on the side it goes to, on
//     the next eighth note: a sound of the ride, under the theme, not a tune of the player's.
//     Which note follows `turnBy`: 'swing' (a left turn a note below the middle of the chord, a
//     right turn a note above it: the rider's rhythm is a pendulum inside the harmony), 'climb'
//     (a step up the chord at every turn, turning at the top) or 'one' (the same note every turn).
//   - a close pass by a tree or rock is a bright struck note on that side, climbing if they
//     come in a row; every 250 meters is a landmark (each draft has its own); a fall is the
//     music stumbling (two soft falling notes) while the pulse sits out and the theme keeps only
//     its long notes as the rider gets up; the finish of a set run (or a new best) is the win;
//     the third fall on the endless mountain is the lost game
//   - the run is the journey: three sections by how far down the hill (set runs by distance,
//     the endless mountain over its first 3 km), the chords changing faster on the steep part
// What the game reports (in the PR, powder.js): deal, carve { dir }, close { dir },
// milepost { n }, invalid (a fall), win, over, select (Hint), flow { f }, and progress.
import { roll, still } from '../../../js/core/score.js';
import { rec, hit } from '../../../js/scores/shared.js';

const pc = m => ((m % 12) + 12) % 12;
const within = (pcs, lo, hi) => { const out = []; for (let m = lo; m <= hi; m++) if (pcs.includes(pc(m))) out.push(m); return out; };
// A chord, built the same way in every draft from its root, its notes (semitones over the root)
// and its colors (notes the lead may also use: a ninth, a sixth). R: the draft's registers.
//   root  the phone's bass (45 to 56)   bed  the held chord: root, fifth, the true bass, the third
//   ladder  the turns' notes, low to high   high  the struck bells   pulse  the pulse's notes
//   tune  the theme over this chord, a bar at a time: [eighth note, note, length in eighths, level],
//         level 0 the long notes (always), 1 the rest of the tune (once moving), 2 grace notes (fast)
const chordOf = R => (root, ivs, colors = [], tune = [[]]) => {
  let b = root; while (b < 45) b += 12; while (b > 56) b -= 12;
  const pcs = ivs.map(i => pc(root + i)), lead = [...pcs, ...colors.map(i => pc(root + i))];
  const third = within([pcs[1]], 57, 68)[0], fifth = within([pcs[2]], b + 1, b + 12)[0];
  const ladder = within(lead, R.turn[0], R.turn[1]);
  return { root: b, bed: [b, fifth, b - 12, third], ladder, high: within(pcs, R.high, R.high + 16).slice(0, 3), pulse: within(pcs, R.pulse[0], R.pulse[1]),
    low: within(pcs, R.low[0], R.low[1]), tune, phrases: [ladder.slice(1, 5), ladder.slice(2, 6)] };
};

// The note of a turn (see turnBy at the head of the file).
function turnNote(S, me, x, dir) {
  const L = x.C.ladder, mid = Math.floor(L.length / 2), by = S.turnBy;
  if (me.turnC !== x.C) { me.turnC = x.C; me.li = 0; me.ri = 0; }
  if (by === 'one') return L[mid];
  if (by === 'climb') {
    let i = (me.ci ?? mid - 1) + (me.cdir ?? 1);
    if (i >= L.length) { me.cdir = -1; i = L.length - 2; } else if (i < 0) { me.cdir = 1; i = 1; }
    return L[(me.ci = Math.max(0, Math.min(L.length - 1, i)))];
  }
  // swing: left below the middle, right above it, widening (and folding back) as the chord lasts
  const span = Math.max(1, Math.min(3, mid));
  if (dir < 0) return L[Math.max(0, mid - 1 - (me.li++ % span))];
  return L[Math.min(L.length - 1, mid + 1 + (me.ri++ % span))];
}
// A turn: one soft, short note of the chord on the turn's side, a little stronger at speed.
function turn(S, me, x, part, vel, len) {
  const m = turnNote(S, me, x, (x.o && x.o.carve) || 1);
  return x.add(part, x.t, m, vel * (0.8 + 0.4 * (me.flow || 0)), len);
}
// Close passes in a row (within 2.5 s of each other) climb.
const streak = (me, x) => { me.streak = x.t - (me.lastClose ?? -9) < 2.5 ? (me.streak || 0) + 1 : 0; me.lastClose = x.t; return me.streak; };
const letGo = (me, x, after = 0.3) => { if (me.held && !me.held.gone) me.held.dur = Math.min(me.held.dur, x.t - me.held.t + after); me.held = null; };

// The theme, one bar of it (from the Score's groove): what of it plays depends on the speed (see
// `tune` above). A note is held until the next note that plays, so at a slow pace the long notes
// fill the bar.
function theme({ add, t0, E, fresh, flow, swing }, me, C, part, vel, down) {
  me.bi = fresh || me.tuneC !== C ? 0 : (me.bi || 0) + 1; me.tuneC = C;
  const bar = C.tune[me.bi % C.tune.length] || [], tier = down ? 0 : flow < 0.22 ? 0 : flow < 0.6 ? 1 : 2;
  const at = k => t0 + (k - k % 2) * E + (k % 2 ? 2 * E * (swing || 0.5) : 0);
  const on = bar.filter(([, , , lv]) => lv <= tier);
  on.forEach(([k, m, len], j) => { const end = j + 1 < on.length ? on[j + 1][0] : 8; add(part, at(k), m, vel * (0.9 + 0.2 * flow), Math.max(len, end - k) * E + 0.12); });
}

const common = {
  game: 'powder', collection: 'Powder', onBar: 0, drop: 999, turnBy: 'swing', spread: 0.6,
  sectionAt: (homes, p) => (p >= 0.6 ? 2 : p >= 0.25 ? 1 : 0),
  amb: { level: 1, hold: 'bed', notes: 'bed', bars: 2, low: null, arp: null, holdVel: 0.2 },
};
// how much of the band: by speed (f, 0 to 1) and how far down the hill (s, 0 to 5)
const pulseOf = (f, s) => (f < 0.22 ? 0 : f < 0.45 ? 1 : f < 0.72 ? 2 : 3) + (s >= 4 && f >= 0.22 ? 1 : 0);

// ---------- A  Bluebird: a clear blue day after a snowfall ----------
// Exhilaration with awe in it: the whole valley below, the sun on new snow. A concert flute
// carries the turns (breath for the air rushing past; a held note for a flowing turn), the string
// orchestra under it, plucked violins for the pulse that builds with speed, a glockenspiel for the
// glint of a close pass, and a horn call at every landmark that the far side of the valley sends
// back (an echo, softer, from the other side). D major with the Lydian's G sharp for lift; the
// steep part turns to E major over D (flight) and the chords change every bar. 104 beats a minute.
const BR = { turn: [62, 81], high: [86], pulse: [62, 79], low: [43, 55] };
const B = chordOf(BR);
const FLUTE = rec('flute', { attack: 0.09, release: 0.6, level: 1.5 });
const VPIZZ = rec('violinpizz', { release: 0.25, level: 1.0 });
const CPIZZ = rec('cellopizz', { release: 0.3, level: 1.1 });
const CELLO = rec('cellos', { attack: 1.0, release: 2.2, level: 0.26, soften: 1800 });
const VIOLA = rec('violas', { attack: 1.0, release: 2.2, level: 0.2, soften: 2200 });
const VLN = rec('violins', { attack: 1.4, release: 2.4, level: 0.17, soften: 2600 });
const GLOCK = rec('glock', { release: 1.2, level: 0.5 });
const HORN = rec('horn', { attack: 0.12, release: 0.8, level: 0.9, soften: 2400 });

export const Bluebird = {
  ...common, id: 'bluebird', bpm: 104, barsPer: [2, 2, 1],
  name: 'Bluebird', players: 'flute, strings, horn, glockenspiel', leadName: 'Concert flute', leadIcon: 'flute', leads: ['concertflute', 'violins'],
  touch: { part: 'glint', vel: 0.05, len: 0.5 },
  crown: null,
  cast: { keys: [50, 50, 50], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['glint']], hold: [['wind', 12, 0.6]], top: 93, rolled: 0.04 },
  loud: 0.1, gain: 2.4, hall: { room: 0.9, damp: 0.45, wet: 0.3 }, most: 10,
  parts: {
    lead: { ...FLUTE, len: 1.8, most: 4, ring: false }, run: { ...FLUTE, vel: 0.9, len: 0.5, most: 6 },
    pulse: { ...VPIZZ, len: 0.8, most: 8 }, bass: { ...CPIZZ, len: 1.6, most: 3, pan: -0.15 },
    bed: { ...CELLO, len: 9, most: 4 }, viola: { ...VIOLA, len: 9, most: 4, pan: 0.15 }, wind: { ...VLN, len: 6, most: 3, pan: 0.2 },
    flick: { ...rec('harp', { release: 0.5, level: 0.8 }), len: 1.6, most: 6 },
    glint: { ...GLOCK, len: 3, most: 6 }, horn: { ...HORN, len: 2.2, most: 4, pan: -0.35 }, echo: { ...HORN, vel: 0.5, len: 2.4, most: 4, pan: 0.45, hall: 1 },
    timp: { ...hit('timpani', { level: 0.5, release: 0.6 }), len: 2 },
  },
  sections: [
    [B(50, [0, 4, 7], [2], [[[0, 74, 3, 0], [3, 76, 1, 2], [4, 78, 4, 1]], [[0, 81, 6, 0], [6, 79, 1, 2], [7, 78, 1, 2]]]),
      B(47, [0, 3, 7], [2], [[[0, 78, 3, 0], [3, 76, 1, 2], [4, 74, 2, 1], [6, 73, 2, 1]], [[0, 71, 6, 0], [6, 73, 2, 2]]]),
      B(43, [0, 4, 7], [2, 6], [[[0, 74, 2, 1], [2, 79, 4, 0], [6, 81, 2, 2]], [[0, 83, 4, 0], [4, 81, 2, 1], [6, 78, 2, 1]]]),
      B(45, [0, 4, 7], [2, 5], [[[0, 76, 3, 0], [3, 78, 1, 2], [4, 79, 2, 1], [6, 76, 2, 1]], [[0, 73, 4, 0], [4, 76, 4, 1]]])],
    [B(43, [0, 4, 7], [2, 6], [[[0, 79, 3, 0], [3, 81, 1, 2], [4, 83, 4, 1]], [[0, 86, 6, 0], [6, 85, 1, 2], [7, 83, 1, 2]]]),
      B(50, [0, 4, 7], [2, 9], [[[0, 81, 3, 0], [3, 79, 1, 2], [4, 78, 2, 1], [6, 76, 2, 1]], [[0, 74, 6, 0], [6, 76, 2, 2]]]),
      B(52, [0, 3, 7], [2], [[[0, 76, 2, 1], [2, 79, 4, 0], [6, 83, 2, 2]], [[0, 86, 4, 0], [4, 83, 2, 1], [6, 81, 2, 1]]]),
      B(45, [0, 4, 7], [2], [[[0, 81, 3, 0], [3, 79, 1, 2], [4, 78, 2, 1], [6, 76, 2, 1]], [[0, 73, 4, 0], [4, 69, 4, 1]]])],
    [B(50, [0, 4, 7], [2], [[[0, 81, 2, 0], [2, 78, 1, 1], [3, 81, 1, 2], [4, 86, 4, 1]]]),
      B(52, [0, 4, 7], [2], [[[0, 83, 2, 0], [2, 80, 1, 1], [3, 83, 1, 2], [4, 88, 4, 1]]]),
      B(43, [0, 4, 7], [2, 6], [[[0, 86, 3, 0], [3, 83, 1, 2], [4, 79, 2, 1], [6, 83, 2, 1]]]),
      B(45, [0, 4, 7], [2, 5], [[[0, 81, 4, 0], [4, 85, 2, 1], [6, 81, 2, 2]]])],
  ],
  state: () => ({ under: still(), held: null, downUntil: -9, windAt: -9 }),
  groove(g) {
    const { add, t0, E, s, n, C, flow, ended } = g;
    if (ended) return;
    const down = t0 < this.downUntil, k = down ? 0 : pulseOf(flow, s), P = C.pulse, v = 0.06 + 0.07 * flow;
    theme(g, this, C, 'lead', 0.13, down);
    if (s >= 1 || flow > 0.15) add('bass', t0, C.low[0], 0.15 + 0.04 * flow, 1.6);
    if (k >= 2 && !down) add('bass', t0 + 4 * E, C.low[1] || C.low[0] + 7, 0.12, 1.4);
    const slots = [[], [2, 6], [0, 2, 4, 6], [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]][Math.min(4, k)];
    slots.forEach((e, j) => add('pulse', t0 + e * E, P[(n * 2 + j) % P.length] + (k >= 4 && e % 2 ? 12 : 0), v * (e % 2 ? 0.7 : 1), 0.8));
    // the wind: at full speed the violins hold a high note of the chord over everything
    if (!down && flow > 0.72 && t0 - this.windAt > 4 * E * 4 - 0.1) { this.windAt = t0; add('wind', t0, C.ladder[C.ladder.length - 3] || C.high[0] - 12, 0.08 + 0.05 * flow, 8 * E * 2 + 1); }
    if (!down && s >= 4 && flow > 0.6 && n % 2 === 0) add('timp', t0, { which: 0 }, 0.12, 2);
  },
  arrive(x) { roll(x, 'run', x.t, x.C.ladder.slice(0, 4), 0.07, j => 0.06 + 0.01 * j, 0.6); },
  intro(x) {
    x.add('bed', x.t, 50, 0.18, 7); x.add('bed', x.t + 0.3, 57, 0.14, 7);
    x.add('lead', x.t + 0.4, 74, 0.12, 2.4); x.add('glint', x.t + 0.5, 90, 0.06, 3);
  },
  lead(x, note) { x.add('lead', x.t, note, 0.14, 1.6); },
  flip(x) {
    const o = x.o || {};
    if (o.carve) return turn(this, this, x, 'flick', 0.09, 1.6);
    x.add('glint', x.t, x.C.high[0], 0.08, 2.5);                  // Hint
  },
  home(x) {
    const o = x.o || {};
    if (o.close) { const k = streak(this, x), H = x.C.high; x.add('glint', x.t, H[k % H.length] + 12 * Math.floor(k / H.length), Math.min(0.2, 0.11 + 0.02 * k), 3); return; }
    if (o.mark) return this.call(x, o.mark);
  },
  // a landmark: a horn call up the chord, and the far side of the valley answers it
  call(x, n) {
    const b = x.C.root, call = [b, b + 7, b + 12].map(m => (m > 64 ? m - 12 : m));
    call.forEach((m, j) => x.add('horn', x.t + j * 0.22, m, 0.16 + 0.02 * j, j === 2 ? 2.4 : 0.6));
    call.forEach((m, j) => x.add('echo', x.t + 1.25 + j * 0.22, m, 0.1, j === 2 ? 2.6 : 0.6));
    x.add('timp', x.t, { which: 0 }, 0.18, 2); x.add('glint', x.t + 0.44, x.C.high[1], 0.1, 3);
    if (n % 2 === 0) x.add('wind', x.t + 0.4, x.C.high[0] - 12, 0.1, 5);
  },
  // a fall: two soft falling flute notes, the pulse sits out while the rider gets up
  invalid(x) {
    letGo(this, x); this.downUntil = x.t + 2.6;
    const L = x.C.ladder, m = L[Math.floor(L.length / 2)];
    x.add('run', x.t, m, 0.1, 0.5); x.add('run', x.t + 0.18, L[Math.max(0, L.indexOf(m) - 2)], 0.09, 1.2);
    x.add('bass', x.t + 0.2, x.C.low[0], 0.12, 1.4);
  },
  win(x) {
    const t = x.t, home = t + 1.3; letGo(this, x);
    roll(x, 'run', t, [62, 64, 66, 68, 69, 71, 73, 74, 76, 78], 0.1, j => 0.08 + 0.008 * j, 0.6);
    x.add('lead', home, 81, 0.18, 4.5);
    [50, 57, 38, 66].forEach(m => x.add('bed', home, m, 0.2, 8)); [62, 69].forEach(m => x.add('viola', home + 0.2, m, 0.16, 7));
    x.add('wind', home + 0.3, 74, 0.14, 6); x.add('wind', home + 0.3, 78, 0.12, 6);
    [50, 57, 62].forEach((m, j) => x.add('horn', home + 0.2 + j * 0.25, m, 0.2, j === 2 ? 3.5 : 0.7));
    [50, 57, 62].forEach((m, j) => x.add('echo', home + 1.6 + j * 0.25, m, 0.1, j === 2 ? 3 : 0.7));
    [0, 0.12, 0.24].forEach(d => x.add('timp', home + d, { which: 0 }, 0.16, 2));
    roll(x, 'glint', home + 0.5, [86, 90, 93], 0.18, 0.1, 4);
  },
  // the endless mountain's last fall: the flute comes down, the strings settle, the horn far away
  over(x) {
    const t = x.t; letGo(this, x);
    [76, 74, 71, 69].forEach((m, j) => x.add('lead', t + 0.3 + j * 0.62, m, 0.12 - 0.01 * j, j === 3 ? 3.5 : 0.9));
    [47, 54, 35, 62].forEach(m => x.add('bed', t + 0.2, m, 0.16, 5)); [43, 50, 31, 59].forEach(m => x.add('bed', t + 2.6, m, 0.16, 6));
    x.add('echo', t + 2.8, 50, 0.08, 3);
  },
};

// ---------- B  Hush: the quiet of falling snow ----------
// Serenity and quiet wonder, a calm Score under a fast game (a contrast pairing): the hush you
// hear riding through deep snow in a forest. An ocarina carries the turns (a small, pure,
// breathy voice, close by), low strings under it, so soft they are felt more than heard; a close
// pass shakes snow from a branch (mark trees running down, or up on the right); a landmark is a
// far-off chapel bell in the valley. Speed brings only flakes of light (a glockenspiel, high and
// soft) and at full speed a high violin breath. E flat, with the Lydian's A natural; slow
// chords, two bars each. 72 beats a minute.
const HR = { turn: [84, 98], high: [87], pulse: [84, 96], low: [43, 55] };
const H = chordOf(HR);
const OCA = rec('ocarina', { attack: 0.1, release: 0.7, level: 0.55, soften: 3200 });
const HCELLO = rec('cellos', { attack: 1.6, release: 2.8, level: 0.22, soften: 1400 });
const HVIOLA = rec('violas', { attack: 1.8, release: 2.8, level: 0.15, soften: 1800 });
const BELL = rec('chimes', { release: 2.5, level: 0.32, soften: 2600 });

export const Hush = {
  ...common, id: 'hush', bpm: 72, barsPer: [2, 2, 2],
  name: 'Hush', players: 'ocarina, low strings, mark trees, far bells', leadName: 'Ocarina', leadIcon: 'whistle', leads: ['concertflute', 'glass'],
  touch: { part: 'flake', vel: 0.05, len: 0.6 },
  crown: null,
  cast: { keys: [51, 51, 51], chord: [['bed'], ['viola', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['flake']], hold: [['breath', 12, 0.5]], top: 91, rolled: 0.06 },
  loud: 0.1, gain: 4.0, hall: { room: 0.94, damp: 0.6, wet: 0.36 }, most: 10,
  parts: {
    lead: { ...OCA, len: 2.2, most: 4, ring: false }, sigh: { ...OCA, vel: 0.8, len: 1.4, most: 4 },
    bass: { ...rec('cellos', { attack: 0.5, release: 2, level: 0.24, soften: 1200 }), len: 4, most: 2, pan: -0.1 },
    bed: { ...HCELLO, len: 10, most: 4 }, viola: { ...HVIOLA, len: 10, most: 3, pan: 0.15 },
    breath: { ...rec('violins', { attack: 2.0, release: 3, level: 0.12, soften: 2400 }), len: 8, most: 2, pan: 0.25 },
    flake: { ...GLOCK, opt: { ...GLOCK.opt, level: 0.32 }, len: 3, most: 6, pan: 0.3 },
    snow: { ...hit('marktrees', { level: 0.22, release: 1.2 }), len: 3.5, most: 2 },
    bell: { ...BELL, len: 7, most: 3, pan: -0.3, hall: 1 },
  },
  sections: [
    [H(51, [0, 4, 7], [2], [[[0, 79, 6, 0], [6, 77, 2, 1]], [[0, 75, 6, 0], [6, 72, 2, 2]]]),
      H(48, [0, 3, 7], [2], [[[0, 72, 4, 0], [4, 75, 4, 1]], [[0, 79, 6, 0], [6, 77, 2, 2]]]),
      H(44, [0, 4, 7], [2, 6], [[[0, 75, 3, 0], [3, 77, 1, 2], [4, 79, 4, 1]], [[0, 82, 4, 0], [4, 79, 4, 1]]]),
      H(46, [0, 5, 7], [2], [[[0, 77, 6, 0], [6, 75, 2, 1]], [[0, 77, 8, 0]]])],
    [H(44, [0, 4, 7], [2, 6], [[[0, 82, 4, 0], [4, 84, 4, 1]], [[0, 82, 6, 0], [6, 79, 2, 2]]]),
      H(51, [0, 4, 7], [2, 9], [[[0, 79, 4, 0], [4, 77, 2, 1], [6, 75, 2, 2]], [[0, 77, 6, 0], [6, 79, 2, 2]]]),
      H(53, [0, 3, 7], [2], [[[0, 80, 4, 0], [4, 79, 2, 1], [6, 77, 2, 1]], [[0, 72, 6, 0], [6, 75, 2, 2]]]),
      H(46, [0, 4, 7], [2], [[[0, 77, 4, 0], [4, 74, 4, 1]], [[0, 70, 8, 0]]])],
    [H(48, [0, 3, 7], [2], [[[0, 84, 4, 0], [4, 82, 2, 1], [6, 79, 2, 2]], [[0, 75, 6, 0], [6, 77, 2, 2]]]),
      H(44, [0, 4, 7], [2, 6], [[[0, 79, 4, 0], [4, 82, 4, 1]], [[0, 84, 8, 0]]]),
      H(51, [0, 4, 7], [2, 11], [[[0, 82, 4, 0], [4, 79, 2, 1], [6, 77, 2, 2]], [[0, 75, 8, 0]]]),
      H(46, [0, 5, 7], [2], [[[0, 77, 4, 0], [4, 75, 2, 1], [6, 72, 2, 2]], [[0, 70, 6, 0], [6, 72, 2, 1]]])],
  ],
  state: () => ({ held: null, downUntil: -9, breathAt: -9 }),
  groove(g) {
    const { add, t0, E, s, n, C, flow, ended } = g;
    if (ended) return;
    const down = t0 < this.downUntil;
    theme(g, this, C, 'lead', 0.12, down);
    if (n % 2 === 0 && (s >= 1 || flow > 0.3)) add('bass', t0, C.low[0], 0.12, 6);
    if (down) return;
    // flakes of light: none when slow, then one or two a bar, then a few, always high and soft
    const many = flow < 0.25 ? (n % 3 === 0 ? 1 : 0) : flow < 0.5 ? 1 : flow < 0.75 ? 2 : 3 + (s >= 4 ? 1 : 0);
    const spots = [3, 6, 1, 5][n % 4], P = C.pulse;
    for (let j = 0; j < many; j++) add('flake', t0 + ((spots + j * 3) % 8) * E, P[(n + j * 2) % P.length], 0.05 + 0.03 * flow, 3);
    if (flow > 0.7 && t0 - this.breathAt > 8 * E * 2 - 0.1) { this.breathAt = t0; add('breath', t0, C.ladder[C.ladder.length - 2] || 79, 0.07 + 0.05 * flow, 8 * E * 2 + 2); }
  },
  arrive(x) { x.add('snow', x.t, { which: 0 }, 0.12, 3.5); x.add('viola', x.t + 0.2, x.C.bed[3] + 12, 0.1, 7); },
  intro(x) {
    x.add('bed', x.t, 51, 0.16, 8); x.add('bed', x.t + 0.5, 58, 0.12, 8);
    x.add('lead', x.t + 0.8, 75, 0.11, 3); x.add('flake', x.t + 1.4, 87, 0.05, 3);
  },
  lead(x, note) { x.add('lead', x.t, note, 0.13, 2); },
  flip(x) {
    const o = x.o || {};
    if (o.carve) return turn(this, this, x, 'flake', 0.12, 2.5);
    x.add('flake', x.t, x.C.high[0], 0.07, 3);                     // Hint
  },
  home(x) {
    const o = x.o || {};
    // snow shaken from a branch: the mark trees run down (or up, on the right), a flake over them
    if (o.close) { const k = streak(this, x); x.add('snow', x.t, { which: o.close > 0 ? 2 : 3 }, Math.min(0.24, 0.13 + 0.03 * k), 3); x.add('flake', x.t + 0.25, x.C.high[k % 3], 0.06 + 0.01 * k, 3); return; }
    if (o.mark) {
      // a chapel bell far down in the valley: the bell and its fifth below, then (every other one) the octave
      const b = x.C.root + 12 > 72 ? x.C.root : x.C.root + 12;
      x.add('bell', x.t, b, 0.16, 7); x.add('bell', x.t + 0.9, b - 5, 0.12, 7);
      if (o.mark % 2 === 0) x.add('bell', x.t + 1.8, b + 12 > 76 ? b : b + 12, 0.1, 7);
      x.add('viola', x.t + 0.3, x.C.bed[3], 0.1, 8);
    }
  },
  invalid(x) {
    letGo(this, x, 0.5); this.downUntil = x.t + 3.2;
    const L = x.C.ladder, i = Math.floor(L.length / 2);
    x.add('sigh', x.t, L[i], 0.09, 0.9); x.add('sigh', x.t + 0.4, L[Math.max(0, i - 2)], 0.08, 1.6);
    x.add('snow', x.t + 0.1, { which: 1 }, 0.1, 3);
  },
  win(x) {
    const t = x.t, home = t + 1.6; letGo(this, x);
    [70, 72, 75, 77, 79, 82].forEach((m, j) => x.add('sigh', t + j * 0.26, m, 0.09 + 0.008 * j, 0.9));
    x.add('lead', home, 84, 0.14, 5);
    [51, 58, 39, 67].forEach(m => x.add('bed', home, m, 0.18, 9)); [63, 70].forEach(m => x.add('viola', home + 0.3, m, 0.12, 8));
    x.add('breath', home + 0.4, 79, 0.1, 7);
    x.add('snow', home, { which: 2 }, 0.16, 4);
    [63, 58, 70].forEach((m, j) => x.add('bell', home + 0.2 + j * 0.9, m, 0.14 - 0.02 * j, 7));
    roll(x, 'flake', home + 0.6, [87, 91, 94], 0.3, 0.06, 4);
  },
  over(x) {
    const t = x.t; letGo(this, x, 0.5);
    [79, 77, 75, 70, 67].forEach((m, j) => x.add('lead', t + 0.4 + j * 0.7, m, 0.11 - 0.008 * j, j === 4 ? 4 : 1));
    [44, 51, 32, 60].forEach(m => x.add('bed', t + 0.2, m, 0.14, 6)); [51, 58, 39, 67].forEach(m => x.add('bed', t + 3.4, m, 0.12, 7));
    x.add('bell', t + 3.5, 51, 0.1, 7); x.add('snow', t + 0.2, { which: 1 }, 0.1, 3);
  },
};

// ---------- C  Après: a cool-jazz ski film ----------
// Playful joy with a little nostalgia: a 1960s ski film, the kind the poster look of the game
// comes from. A saxello (a straight soprano saxophone, light and singing) carries the turns, a
// double bass walks under it (half notes when slow, walking quarter notes once the speed is up),
// a hi-hat swings with the speed, and a vibraphone comps the chords and rings for a close pass.
// A landmark is a band hit with a little sax lick. F major, ii-V-I, swung. 132 beats a minute.
const AR = { turn: [65, 81], high: [77], pulse: [57, 72], low: [40, 52] };
const A = chordOf(AR);
const SAX = rec('saxello', { attack: 0.05, release: 0.45, level: 2.8, soften: 2800 });
const UPRIGHT = rec('bass', { release: 0.15, level: 1.6 });
const VIBES = rec('vibraphone', { release: 0.8, level: 0.9 });

export const Apres = {
  ...common, id: 'apres', bpm: 132, swing: 0.62, barsPer: [2, 1, 1],
  name: 'Après', players: 'saxello, double bass, vibraphone, hi-hat', leadName: 'Saxello', leadIcon: 'sax', leads: ['sax', 'trumpet'],
  touch: { part: 'comp', vel: 0.05, len: 0.4 },
  crown: null,
  cast: { keys: [53, 53, 53], chord: [['comp']], bass: [['bass', 0]], sing: [['lead']], ring: [['ring']], hold: [['lead', 12, 0.5]], top: 88, rolled: 0.03 },
  loud: 0.1, gain: 1.9, hall: { room: 0.78, damp: 0.6, wet: 0.2 }, most: 10,
  parts: {
    lead: { ...SAX, len: 1.4, most: 4, ring: false }, lick: { ...SAX, vel: 0.9, len: 0.4, most: 6 },
    bass: { ...UPRIGHT, len: 1, most: 3, pan: -0.1 },
    bed: { ...VIBES, vel: 0.7, len: 4, most: 4 }, comp: { ...VIBES, len: 1.2, most: 8, pan: 0.15 }, tick: { ...VIBES, len: 1, most: 6 }, ring: { ...VIBES, len: 2.4, most: 6, pan: 0.2 },
    hat: { ...hit('hat', { level: 0.32, release: 0.08 }), len: 0.25, most: 4, pan: 0.25 },
    snare: { ...hit('snare', { level: 0.22, release: 0.1 }), len: 0.4, most: 2, pan: -0.05 },
  },
  sections: [
    [A(43, [0, 3, 7, 10], [], [[[1, 70, 1, 2], [2, 74, 2, 1], [4, 77, 4, 0]], [[0, 74, 3, 1], [3, 72, 1, 2], [4, 70, 3, 0], [7, 69, 1, 2]]]),
      A(48, [0, 4, 7, 10], [2], [[[0, 70, 2, 1], [2, 72, 2, 1], [4, 76, 4, 0]], [[0, 79, 3, 1], [3, 76, 1, 2], [4, 72, 3, 0], [7, 69, 1, 2]]]),
      A(53, [0, 4, 7, 11], [2, 9], [[[0, 69, 2, 1], [2, 72, 2, 2], [4, 76, 4, 0]], [[0, 76, 6, 0], [6, 74, 1, 2], [7, 72, 1, 1]]]),
      A(50, [0, 3, 7, 10], [2], [[[0, 74, 3, 0], [3, 72, 1, 2], [4, 69, 2, 1], [6, 65, 2, 1]], [[0, 67, 4, 0], [4, 69, 2, 1], [6, 70, 2, 2]]])],
    [A(46, [0, 4, 7, 11], [2], [[[0, 74, 2, 1], [2, 77, 2, 2], [4, 81, 3, 0], [7, 79, 1, 2]]]),
      A(51, [0, 4, 7, 10], [2], [[[0, 79, 3, 0], [3, 77, 1, 2], [4, 75, 2, 1], [6, 73, 2, 1]]]),
      A(45, [0, 3, 7, 10], [], [[[0, 72, 3, 0], [3, 76, 1, 2], [4, 79, 2, 1], [6, 81, 2, 1]]]),
      A(50, [0, 4, 7, 10], [2], [[[0, 78, 3, 0], [3, 76, 1, 2], [4, 74, 2, 1], [6, 72, 2, 1]]])],
    [A(43, [0, 3, 7, 10], [], [[[0, 77, 2, 0], [2, 74, 1, 1], [3, 77, 1, 2], [4, 82, 3, 1], [7, 81, 1, 2]]]),
      A(48, [0, 4, 7, 10], [2], [[[0, 79, 3, 0], [3, 76, 1, 2], [4, 72, 2, 1], [6, 70, 2, 1]]]),
      A(45, [0, 3, 7, 10], [], [[[0, 72, 2, 0], [2, 76, 1, 1], [3, 79, 1, 2], [4, 84, 4, 1]]]),
      A(50, [0, 4, 7, 10], [2], [[[0, 81, 3, 0], [3, 78, 1, 2], [4, 74, 2, 1], [6, 72, 2, 1]]])],
  ],
  state: () => ({ held: null, downUntil: -9, wi: 0 }),
  groove(g) {
    const { add, t0, E, s, n, C, c, sec, flow, ended, swing } = g;
    if (ended) return;
    theme(g, this, C, 'lead', 0.13, t0 < this.downUntil);
    const down = t0 < this.downUntil, at = k => t0 + (k - k % 2) * E + (k % 2 ? 2 * E * swing : 0);
    const next = this.sections[sec][(c + 1) % this.sections[sec].length], L = C.low;
    // the bass: half notes when slow, walking quarters at speed (the last a step from the next root)
    if (!down) {
      if (flow < 0.35) { add('bass', at(0), L[0], 0.17, 1.6); add('bass', at(4), L[2] || L[1] || L[0], 0.13, 1.6); }
      else { const walk = [L[0], L[1] || L[0] + 4, L[2] || L[0] + 7, next.root - 1 >= 40 ? next.root - 1 : next.root + 1]; walk.forEach((m, j) => add('bass', at(j * 2), m, 0.16 - 0.015 * j, 0.9)); }
    }
    // the hi-hat: on two and four, then swung eighths through the bar as the speed builds
    const hats = flow < 0.2 ? [] : flow < 0.5 ? [2, 6] : [0, 2, 3, 4, 6, 7];
    hats.forEach(k => add('hat', at(k), { which: k % 2 ? 0 : 1 }, (0.08 + 0.08 * flow) * (k % 2 ? 0.6 : 1), 0.25));
    // the vibraphone comps: a chord on the "and" of two, from the middle of the run on
    if (!down && (s >= 1 || flow > 0.45) && n % (flow > 0.7 ? 1 : 2) === 0) C.pulse.slice(0, 3).forEach(m => add('comp', at(3), m, 0.06 + 0.03 * flow, 1));
    if (!down && s >= 4 && flow > 0.6 && n % 2 === 1) add('snare', at(7), { which: 0 }, 0.08, 0.3);
  },
  arrive(x) { roll(x, 'ring', x.t, x.C.pulse.slice(0, 4).reverse(), 0.06, 0.07, 1.6); },
  intro(x) {
    x.add('bass', x.t, 53, 0.18, 1.6); x.add('bed', x.t, 57, 0.08, 4); x.add('bed', x.t, 64, 0.08, 4);
    x.add('lead', x.t + 0.5, 72, 0.12, 1.6);
  },
  lead(x, note) { x.add('lead', x.t, note, 0.14, 1.2); },
  flip(x) {
    const o = x.o || {};
    if (o.carve) return turn(this, this, x, 'tick', 0.14, 1);
    x.add('ring', x.t, x.C.high[0], 0.08, 2);                     // Hint
  },
  home(x) {
    const o = x.o || {};
    if (o.close) { const k = streak(this, x), h = x.C.high, m = h[k % h.length]; x.add('ring', x.t, m, Math.min(0.2, 0.11 + 0.02 * k), 2.4); x.add('ring', x.t + 0.04, x.C.pulse[(k + 2) % x.C.pulse.length] + 12, 0.08, 2); return; }
    if (o.mark) {
      // a band hit and a little lick: the snare, the bass, the vibraphone's chord, and three sax notes
      x.add('snare', x.t, { which: 1 }, 0.14, 0.4); x.add('bass', x.t, x.C.low[0], 0.2, 1.2);
      x.C.pulse.slice(0, 4).forEach(m => x.add('comp', x.t, m, 0.1, 1.4));
      const L = x.C.ladder, i = Math.floor(L.length / 2);
      [L[i], L[i + 1] || L[i], L[i + 2] || L[i]].forEach((m, j) => x.add('lick', x.t + 0.3 + j * 0.16, m, 0.12 + 0.01 * j, j === 2 ? 1.2 : 0.3));
    }
  },
  invalid(x) {
    letGo(this, x, 0.2); this.downUntil = x.t + 2.4;
    const L = x.C.ladder, i = Math.floor(L.length / 2);
    x.add('lick', x.t, L[i], 0.1, 0.3); x.add('lick', x.t + 0.2, L[Math.max(0, i - 3)], 0.09, 0.9);
    x.add('bass', x.t + 0.2, x.C.low[0] - 1 >= 40 ? x.C.low[0] - 1 : x.C.low[0], 0.12, 0.8);
  },
  win(x) {
    const t = x.t, home = t + 1.2; letGo(this, x);
    [69, 72, 74, 76, 77, 79, 81].forEach((m, j) => x.add('lick', t + j * 0.13, m, 0.1 + 0.008 * j, 0.3));
    x.add('lead', home, 84, 0.16, 3.5);
    x.add('bass', home, 41, 0.22, 2.4); [57, 64, 67, 69, 72].forEach(m => x.add('bed', home + 0.03, m, 0.1, 4.5));
    x.add('snare', home, { which: 1 }, 0.14, 0.4); x.add('hat', home + 0.45, { which: 1 }, 0.1, 0.25);
    roll(x, 'ring', home + 0.5, [81, 84, 88], 0.14, 0.08, 3);
  },
  over(x) {
    const t = x.t; letGo(this, x);
    [74, 72, 69, 67, 62].forEach((m, j) => x.add('lead', t + 0.3 + j * 0.45, m, 0.12 - 0.008 * j, j === 4 ? 3 : 0.6));
    x.add('bass', t + 0.3, 43, 0.16, 1.6); x.add('bass', t + 1.2, 48, 0.14, 1.6); x.add('bass', t + 2.6, 41, 0.16, 3);
    [57, 62, 64, 69].forEach(m => x.add('bed', t + 2.6, m, 0.09, 4));
  },
};

export const DRAFTS = { bluebird: Bluebird, hush: Hush, apres: Apres };

// What the game's reports become in the drafts: a turn is an ornament (Powder is not a conductor
// game: no turn moves a tune on), and comes from riding, not a touch (no touch sound before it);
// a close pass and a landmark are bells, a fall the refused move.
export const WAY = {
  deal: () => ['deal', {}],
  carve: o => ['flip', { carve: o.dir || 1, pan: (o.dir || 0) * 0.7, tapped: false }],
  close: o => ['home', { close: o.dir || 1, pan: (o.dir || 0) * 0.8, rank: 2, tapped: false }],
  milepost: o => ['home', { mark: o.n || 1, rank: 6, tapped: false }],
  invalid: () => ['invalid', {}],
  select: () => ['flip', { hint: true }],
  win: () => ['win', {}],
  over: () => ['over', {}],
};
// How the app plays these reports in a Score today (core/sound.js before this work).
export const TODAY = {
  deal: () => ['deal', {}], carve: o => ['place', { dir: o.dir }], close: o => ['home', { rank: 2 }], milepost: o => ['home', { rank: 6 }],
  invalid: () => ['invalid', {}], select: () => ['flip', {}], win: () => ['win', {}], over: () => ['over', {}],
};
