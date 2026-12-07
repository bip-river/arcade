// Fourth audition: six Scores, all set to the same stretch of play (session.mjs).
// (Trio was dropped after Jack heard it; Overture, an orchestra, took its place.) A Score is several instruments sharing the music the player makes:
//   lead      a placed card plays the next note of a written phrase, the instant it lands
//   bass      the stock; it also moves the harmony to the next chord and starts a new phrase
//   bells     a card going home
//   ornament  a card turned over
//   answer    what the rest of the band does around a move. In Scores with a pulse the
//             band keeps time at the player's own pace (G, the usual gap between moves)
//             and stops a beat or two after the player does.
// The music fills out as cards go home (p runs from 0 to 1) and the win resolves it.
// A refused move is a short muted low note that leaves the tune where it was; undo steps
// the tune back a note.
//   node tools/audition/scores.mjs [name]      writes "Score N Name.m4a" into $OUT
// Recordings of real instruments are used where they sound better (sampler.mjs; run
// fetch-samples.sh first). Everything else is built in code.
import { SR, piano, mixdown, stats, writeWav } from './synth.mjs';
import { glass } from './synth2.mjs';
import { chip, chipBass, chipTick, musicbox, glock, banjo, mandolin, chop, bar, kettle, gong } from './synth3.mjs';
import { recorded } from './sampler.mjs';
import { play, LENGTH, HOMES } from './session.mjs';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/audition';
mkdirSync(OUT, { recursive: true });

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- playing a Score over the session ----
function perform(S) {
  const notes = [];
  const add = (part, t, pitch, vel = 0.4, dur) => {
    const P = S.parts[part];
    const f = typeof pitch === 'object' ? pitch.hz : (S.hz || hz)(pitch);
    const note = { part, t, f, vel: vel * (P.vel ?? 1), dur: dur ?? P.len ?? 2, pan: P.pan ?? 0, inst: P.inst };
    notes.push(note);
    return note;
  };
  // A Score may be in sections (S.sections, each a list of chords): the music moves to the
  // next section, at a change of chord, once enough cards are home (S.sectionAt).
  const sections = S.sections || [S.chords];
  let sec = 0, c = 0, k = 0, homes = 0, moves = 0, G = 0.9, last = null;
  const visits = new Map();
  const chord = () => sections[sec][c];
  const phrase = () => { const all = chord().phrases; return all[((visits.get(chord()) || 0) + Math.floor(k / all[0].length)) % all.length]; };
  const tune = j => { const ph = phrase(); return ph[((j % ph.length) + ph.length) % ph.length]; };
  const turn = () => {                                // on to the next chord, or the next section
    const want = Math.min(sections.length - 1, S.sectionAt ? S.sectionAt(homes) : 0);
    if (want > sec) { sec = want; c = 0; } else c = (c + 1) % sections[sec].length;
    visits.set(chord(), (visits.get(chord()) || 0) + 1); k = 0;
  };
  play.forEach(([t, what, rank], i) => {
    const later = play.slice(i + 1).find(e => e[1] !== 'flip');
    const nextT = later ? later[0] : t + 4;
    const nextLead = play.slice(i + 1).find(e => ['place', 'undo', 'win'].includes(e[1]));
    if (['place', 'home', 'draw'].includes(what)) {
      if (last != null && t - last > 0.3 && t - last < 1.7) G = 0.6 * G + 0.4 * clamp(t - last, 0.6, 1.1);
      last = t; moves++;
    }
    const x = { t, G, nextT, add, moves, homes, p: homes / HOMES, get C() { return chord(); }, get c() { return c; }, get sec() { return sec; }, room: when => when < nextT - 0.09 };
    if (what === 'deal') S.intro(x);
    else if (what === 'place') {
      if (S.auto && k >= chord().phrases[0].length) { turn(); S.change?.(x, 'phrase'); }      // the phrase is done: the harmony moves on by itself
      const note = tune(k++), held = clamp((nextLead ? nextLead[0] : t + 2.5) - t + 0.12, 0.6, 3.4);
      if (S.lead) S.lead(x, note, held); else add('lead', t, note, 0.42);
      S.answer?.(x, 'place', note);
    } else if (what === 'draw') {
      turn();
      x.wrapped = c === 0;
      S.change?.(x, 'stock');
      add('bass', t, x.C.root, 0.36);
      S.stock?.(x);
      S.answer?.(x, 'stock');
    } else if (what === 'home') {
      homes++; x.homes = homes; x.p = homes / HOMES;
      const tone = x.C.high[(rank - 1) % x.C.high.length];
      S.home(x, tone, rank);
      S.answer?.(x, 'home', tone);
    } else if (what === 'flip') S.flip(x, x.C.high[0]);
    else if (what === 'invalid') S.invalid(x);
    else if (what === 'undo') { k = Math.max(0, k - 1); add('lead', t, tune(k + 1), 0.15, 0.5); add('lead', t + 0.09, tune(k), 0.24); }
    else if (what === 'win') S.win(x);
  });
  return notes;
}

function render(S, number) {
  const notes = perform(S), share = {}, stems = {};
  const ev = notes.map(n => {
    const data = n.inst(n.f, n.vel, n.dur);
    let e = 0; for (let i = 0; i < data.length; i++) e += data[i] * data[i];
    share[n.part] = (share[n.part] || 0) + e;
    if (process.env.STEMS) {                         // each part on its own, to see where the brightness comes from
      const stem = stems[n.part] || (stems[n.part] = new Float32Array(Math.floor(LENGTH * SR))), at = Math.floor(n.t * SR);
      for (let i = 0; i < data.length && at + i < stem.length; i++) stem[at + i] += data[i];
    }
    return { t: n.t, data, pan: n.pan };
  });
  if (process.env.STEMS) {
    const rows = Object.entries(stems).map(([part, x]) => ({ part, ...above(x, 2000), harsh: above(x, 2500).hi - above(x, 5000).hi }));
    const allHi = rows.reduce((a, r) => a + r.hi, 0);
    for (const r of rows.sort((a, b) => b.hi - a.hi)) console.log('   ', r.part.padEnd(7), `${(r.hi / r.all * 100).toFixed(0)}% of its own sound is above 2 kHz;`, `it makes ${(r.hi / allHi * 100).toFixed(0)}% of the Score's sound up there`);
  }
  const mix = mixdown(LENGTH, ev, S.hall);
  // Jack listens on an iPhone's speaker, which plays very little below about 200 Hz. So
  // loudness is matched on what is left above that, and the printout shows where the
  // sound sits: low (lost on a phone), warm (200 to 600 Hz), middle, and bright (above 2 kHz).
  const s = stats(mix), cut = [200, 600, 2000].map(f => above(mix.L, f)), all = cut[0].all;
  const band = [1 - cut[0].hi / all, (cut[0].hi - cut[1].hi) / all, (cut[1].hi - cut[2].hi) / all, cut[2].hi / all];
  const gain = Math.min(0.89 / s.peak, 0.07 / (s.rms * Math.sqrt(1 - band[0])));
  const total = Object.values(share).reduce((a, b) => a + b, 0);
  const file = `Score ${number} ${S.name}`;
  console.log(file.padEnd(22), `${notes.length} notes, peak ${s.peak.toFixed(2)}, gain ${gain.toFixed(2)}, low ${Math.round(band[0] * 100)}% warm ${Math.round(band[1] * 100)}% middle ${Math.round(band[2] * 100)}% bright ${Math.round(band[3] * 100)}% |`, Object.entries(share).sort((a, b) => b[1] - a[1]).map(([part, e]) => `${part} ${Math.round(e / total * 100)}%`).join(', '));
  writeWav(`${OUT}/${file}.wav`, mix, gain);
  execSync(`ffmpeg -y -loglevel error -i "${OUT}/${file}.wav" -c:a aac -b:a 160k "${OUT}/${file}.m4a"`);
}

// Share of a sound's energy above a frequency, from its spectrum.
function above(x, hzCut) {
  const N = 1 << 21, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, x.length); i++) re[i] = x[i];
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  let hi = 0, all = 0; const cut = Math.floor(hzCut * N / SR);
  for (let i = 1; i < N / 2; i++) { const e = re[i] * re[i] + im[i] * im[i]; all += e; if (i >= cut) hi += e; }
  return { hi, all };
}

// The nearest note below `m` that belongs to a chord (given as any of its notes), or to a scale.
const below = (m, members) => { const pcs = new Set(members.map(v => v % 12)); let v = m - 1; while (!pcs.has(v % 12)) v--; return v; };
const roll = (x, part, t, list, step, vel, dur) => list.forEach((m, j) => x.add(part, t + j * step, m, typeof vel === 'function' ? vel(j) : vel, dur));

// ============================== Quiet rooms: Parlour ==============================
// Soft piano leads. A harp takes the stock and the cards going home. Bowed strings come
// in underneath as the game goes on, one voice at a time, and a glass armonica joins late.
const harpR = recorded('harp', { release: 0.4, level: 1.5 });
const section = (f, vel, dur) => recorded(f < 150 ? 'cellos' : f < 300 ? 'violas' : 'violins', { attack: 0.7, release: 1.6, level: 0.5, soften: 3000 })(f, vel, dur);
const Parlour = {
  name: 'Parlour', hall: { room: 0.86, damp: 0.5, wet: 0.28 },
  parts: {
    lead: { inst: piano, len: 2.6 }, orn: { inst: piano, vel: 0.8, len: 1.6, pan: 0.25 },
    bass: { inst: harpR, len: 4, pan: -0.25 }, bells: { inst: harpR, len: 3, pan: 0.25 },
    bed: { inst: section, len: 6.5 }, glass: { inst: glass, vel: 0.5, len: 4, pan: 0.1 },
  },
  chords: [   // D, B minor, G, A
    { root: 38, fifth: 45, high: [78, 81, 86, 90], bed: [57, 50, 66], phrases: [[66, 69, 74, 71, 69, 66, 64, 66], [74, 71, 69, 66, 69, 71, 74, 78]] },
    { root: 35, fifth: 42, high: [78, 83, 86, 90], bed: [54, 47, 62], phrases: [[71, 74, 78, 74, 71, 69, 66, 69], [66, 71, 74, 71, 69, 66, 62, 66]] },
    { root: 43, fifth: 50, high: [79, 83, 86, 91], bed: [50, 43, 59], phrases: [[67, 71, 74, 71, 69, 67, 64, 67], [74, 71, 67, 69, 71, 74, 76, 74]] },
    { root: 45, fifth: 52, high: [76, 81, 85, 88], bed: [52, 45, 61], phrases: [[69, 73, 76, 73, 71, 69, 64, 69], [76, 73, 69, 71, 73, 76, 78, 76]] },
  ],
  beds: [], bedChord: -1, bedUntil: 0,
  // the strings: started by a move whenever none are sounding or the chord has changed
  strings(x, voices = x.p >= 0.5 ? 3 : x.p >= 0.2 ? 2 : x.moves >= 4 ? 1 : 0) {
    if (!voices || (this.bedChord === x.c && x.t < this.bedUntil - 2.5)) return;
    for (const b of this.beds) b.dur = Math.min(b.dur, x.t - b.t + 1.7);       // the old chord lets go
    this.beds = x.C.bed.slice(0, voices).map(m => x.add('bed', x.t, m, 0.3));
    this.bedChord = x.c; this.bedUntil = x.t + 6.5;
  },
  intro(x) { roll(x, 'lead', x.t, [62, 66, 69, 74], 0.11, 0.3, 3); },
  stock(x) { x.add('bass', x.t + 0.16, x.C.fifth, 0.26); x.add('bass', x.t + 0.32, x.C.root + 12, 0.22); },
  answer(x, kind) {
    this.strings(x);
    if (kind === 'place' && x.p >= 0.3 && x.moves % 2 === 0 && x.room(x.t + x.G / 2)) x.add('bells', x.t + x.G / 2, x.C.high[x.moves % 3] - 12, 0.14);
  },
  home(x, tone) {
    x.add('bells', x.t, tone - 12, 0.32); x.add('bells', x.t + 0.09, tone, 0.26);
    if (x.p >= 0.5) x.add('glass', x.t, x.C.bed[0] + 24, 0.2);
  },
  flip(x, tone) { x.add('orn', x.t, tone, 0.2); x.add('orn', x.t + 0.07, x.C.high[1], 0.2); },
  invalid(x) { x.add('lead', x.t, x.C.root, 0.3, 0.16); },
  win(x) {
    const t = x.t;
    for (const b of this.beds) b.dur = Math.min(b.dur, t - b.t + 1.5);
    x.add('bass', t, 45, 0.34); roll(x, 'lead', t + 0.05, [61, 64, 67, 69], 0.05, 0.26, 2);          // the dominant
    roll(x, 'bells', t + 0.55, [57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86], 0.045, j => 0.14 + j * 0.008, 2.5);   // a harp run
    const home = t + 1.45;
    roll(x, 'lead', home, [38, 50, 57, 62, 66, 69, 74], 0.03, 0.3, 6);
    for (const m of [38, 50, 57, 66, 74]) x.add('bed', home, m, 0.26, 7);
    x.add('bells', home + 0.1, 86, 0.3, 5); x.add('bells', home + 0.3, 90, 0.22, 4);
    x.add('glass', home + 0.2, 81, 0.2, 6); x.add('glass', home + 0.2, 86, 0.14, 6);
  },
};

// (Late night: Trio, a piano trio with brushes, was dropped on 2026-12-06. Jack found it
// harsh; the brushes, built from hiss, were the cause. The upright bass is still used.)
const upright = recorded('bass', { release: 0.12, level: 1.6 });

// ============================== Roots: Barn Dance ==============================
// A banjo leads and rolls. An upright bass plays root and fifth on the beat, a mandolin
// chops on the off-beat and shakes a high note when a card goes home.
const BarnDance = {
  name: 'Barn Dance', hall: { room: 0.78, damp: 0.55, wet: 0.16 },
  parts: {
    lead: { inst: banjo, vel: 1.4, len: 1.4 }, roll: { inst: banjo, vel: 0.6, len: 0.8, pan: 0.15 }, orn: { inst: banjo, vel: 0.9, len: 0.6 },
    bass: { inst: upright, vel: 0.55, len: 1.0, pan: -0.1 }, chop: { inst: chop, pan: 0.3 }, bells: { inst: mandolin, vel: 0.7, len: 0.5, pan: 0.3 },
  },
  chords: [   // G, C, G, D
    { root: 43, fifth: 38, inner: [62, 59, 67], chop: [71, 74, 79], high: [79, 83, 86], phrases: [[67, 71, 74, 71, 67, 64, 62, 67], [74, 71, 67, 71, 74, 76, 79, 74]] },
    { root: 36, fifth: 43, inner: [64, 60, 67], chop: [72, 76, 79], high: [79, 84, 88], phrases: [[72, 76, 79, 76, 72, 69, 67, 72], [64, 67, 72, 76, 72, 67, 64, 67]] },
    { root: 43, fifth: 38, inner: [62, 59, 67], chop: [71, 74, 79], high: [79, 83, 86], phrases: [[74, 71, 67, 71, 74, 76, 79, 74], [67, 71, 74, 71, 67, 64, 62, 67]] },
    { root: 38, fifth: 45, inner: [66, 62, 69], chop: [74, 78, 81], high: [78, 81, 86], phrases: [[74, 78, 81, 78, 74, 72, 69, 66], [66, 69, 74, 72, 69, 66, 62, 66]] },
  ],
  n: 0,
  intro(x) { roll(x, 'lead', x.t, [55, 59, 62, 67], 0.1, 0.3); },
  answer(x, kind) {
    const G = x.G, C = x.C, n = this.n++;
    if (kind !== 'stock') x.add('bass', x.t, n % 2 ? C.fifth : C.root, 0.32);
    if (x.room(x.t + G / 4)) x.add('roll', x.t + G / 4, C.inner[n % 3], 0.3);
    if (x.moves >= 3 && x.room(x.t + G / 2)) roll(x, 'chop', x.t + G / 2, C.chop, 0.006, 0.3);
    if (x.p >= 0.2 && x.room(x.t + 3 * G / 4)) x.add('roll', x.t + 3 * G / 4, 67, 0.26);
    if (x.room(x.t + G + 0.25)) { x.add('bass', x.t + G, n % 2 ? C.root : C.fifth, 0.24); if (x.room(x.t + 1.5 * G)) roll(x, 'chop', x.t + 1.5 * G, C.chop, 0.006, 0.2); }
  },
  home(x, tone) { const under = below(tone, x.C.chop); for (let j = 0; j < 7; j++) { x.add('bells', x.t + j * 0.055, tone, 0.3 - j * 0.015); if (j % 2 === 0) x.add('bells', x.t + j * 0.055, under, 0.18); } },
  flip(x, tone) { x.add('orn', x.t, below(tone - 12, [55, 57, 59, 60, 62, 64, 66]), 0.2, 0.2); x.add('orn', x.t + 0.06, tone - 12, 0.28); },      // a hammer-on
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.1); },
  win(x) {
    const t = x.t;
    x.add('bass', t, 38, 0.34); roll(x, 'lead', t, [55, 57, 59, 62, 64, 67, 71, 74], 0.085, j => 0.3 + j * 0.01, 0.6);
    const home = t + 0.75;
    x.add('bass', home, 43, 0.4, 3); roll(x, 'lead', home, [55, 62, 67, 71, 74, 79], 0.035, 0.34, 2.5);
    for (let j = 0; j < 20; j++) { x.add('bells', home + j * 0.055, 83, 0.28 - j * 0.008); if (j % 2 === 0) x.add('bells', home + j * 0.055, 79, 0.2 - j * 0.006); }
    x.add('bass', home + 1.3, 38, 0.3); roll(x, 'chop', home + 1.55, [71, 74, 79], 0.006, 0.3);
    x.add('bass', home + 1.8, 43, 0.36, 2.5); roll(x, 'lead', home + 1.8, [55, 62, 67, 71], 0.02, 0.3, 2.5);
  },
};

// ============================== Arcade: Cabinet ==============================
// The voices of a 1980s game machine, kept soft: a pulse-wave lead with its echo, a
// bouncing triangle bass, a tick of noise on the off-beat, quick arpeggios for chords.
const pulse = duty => (f, v, d) => chip(f, v, d, { duty, vib: duty === 0.25 ? 1 : 0 });
const Cabinet = {
  name: 'Cabinet', hall: { room: 0.7, damp: 0.6, wet: 0.12 },
  parts: {
    lead: { inst: pulse(0.25), len: 0.5 }, echo: { inst: pulse(0.25), vel: 0.4, len: 0.3, pan: 0.4 },
    arp: { inst: pulse(0.5), vel: 0.5, len: 0.11, pan: -0.35 }, bass: { inst: chipBass, vel: 0.2, len: 0.45 },
    tick: { inst: (f, v) => chipTick(v), pan: 0.2 }, bells: { inst: pulse(0.125), len: 0.2, pan: 0.2 }, orn: { inst: pulse(0.125), vel: 0.7, len: 0.14, pan: -0.2 },
  },
  chords: [   // C, G, A minor, F
    { root: 48, arp: [60, 64, 67], high: [72, 76, 79, 84], phrases: [[72, 76, 79, 76, 72, 74, 76, 79], [84, 79, 76, 79, 84, 81, 79, 76]] },
    { root: 43, arp: [59, 62, 67], high: [74, 79, 83, 86], phrases: [[74, 79, 83, 79, 74, 71, 74, 79], [79, 74, 71, 74, 79, 81, 83, 79]] },
    { root: 45, arp: [60, 64, 69], high: [72, 76, 81, 84], phrases: [[76, 81, 84, 81, 76, 72, 76, 81], [69, 72, 76, 81, 76, 72, 69, 72]] },
    { root: 41, arp: [60, 65, 69], high: [72, 77, 81, 84], phrases: [[77, 81, 84, 81, 77, 72, 77, 81], [72, 77, 81, 77, 72, 69, 72, 77]] },
  ],
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 0.25); },
  answer(x, kind, note) {
    const G = x.G, C = x.C;
    if (kind !== 'stock') x.add('bass', x.t, C.root, 0.3);
    if (kind === 'place' && x.p >= 0.2 && x.room(x.t + G / 4)) x.add('echo', x.t + G / 4, note + 12, 0.3);
    if (x.room(x.t + G / 2)) {
      x.add('bass', x.t + G / 2, C.root + 12, 0.22);
      if (x.moves >= 3) x.add('tick', x.t + G / 2, 0, 0.3);
      if (x.p >= 0.45) roll(x, 'arp', x.t + G / 2, C.arp, 0.045, 0.3);
    }
    if (x.room(x.t + G + 0.25)) { x.add('bass', x.t + G, C.root, 0.2); if (x.room(x.t + 1.5 * G)) x.add('tick', x.t + 1.5 * G, 0, 0.2); }
  },
  home(x, tone, rank) { const h = x.C.high, s = (rank - 1) % 2; roll(x, 'bells', x.t, [h[s], h[s + 1], h[s + 2], h[s] + 12], 0.055, 0.3); },
  flip(x, tone) { x.add('orn', x.t, tone, 0.26); x.add('orn', x.t + 0.06, tone + 12, 0.26); },
  invalid(x) { x.add('bass', x.t, x.C.root - 12, 0.34, 0.08); x.add('bass', x.t + 0.11, x.C.root - 12, 0.3, 0.08); },
  win(x) {
    const t = x.t;
    x.add('bass', t, 48, 0.34); roll(x, 'lead', t, [60, 64, 67, 72, 76, 79, 84, 88, 91], 0.06, 0.3, 0.2);
    x.add('bass', t + 0.6, 41, 0.3); roll(x, 'lead', t + 0.6, [65, 69, 72, 77], 0.06, 0.3, 0.2);
    x.add('bass', t + 0.9, 43, 0.3); roll(x, 'lead', t + 0.9, [67, 71, 74, 79], 0.06, 0.3, 0.2);
    const home = t + 1.25;
    x.add('bass', home, 36, 0.4, 2); x.add('bass', home, 48, 0.3, 2);
    for (let j = 0; j < 28; j++) x.add('lead', home + j * 0.05, [72, 76, 79, 84][j % 4], 0.32 * Math.exp(-j / 14), 0.12);
    x.add('tick', home, 0, 0.4);
  },
};

// ============================== Chamber: Music Box ==============================
// One small machine: the tune high up, the comb answering with two notes underneath, a
// glockenspiel when a card goes home. The win winds down like a spring running out.
const MusicBox = {
  name: 'Music Box', hall: { room: 0.8, damp: 0.5, wet: 0.24 },
  parts: {
    lead: { inst: musicbox, len: 2.6 }, comb: { inst: musicbox, vel: 0.55, len: 1.8, pan: -0.25 }, bass: { inst: musicbox, len: 3, pan: -0.15 },
    bells: { inst: glock, vel: 0.6, len: 2.4, pan: 0.25 }, orn: { inst: musicbox, vel: 0.7, len: 1, pan: 0.2 },
  },
  chords: [   // A, D, A, E7
    { root: 57, comb: [69, 73, 76], high: [85, 88, 93], phrases: [[85, 88, 93, 88, 85, 81, 85, 88], [93, 92, 90, 88, 85, 83, 81, 85]] },
    { root: 62, comb: [66, 69, 74], high: [86, 90, 93], phrases: [[86, 90, 93, 90, 86, 81, 86, 90], [90, 86, 81, 78, 81, 86, 90, 86]] },
    { root: 57, comb: [69, 73, 76], high: [85, 88, 93], phrases: [[93, 92, 90, 88, 85, 83, 81, 85], [85, 88, 93, 88, 85, 81, 85, 88]] },
    { root: 64, comb: [68, 71, 74], high: [83, 88, 92], phrases: [[88, 92, 95, 92, 88, 86, 83, 80], [83, 86, 88, 92, 88, 86, 83, 86]] },
  ],
  intro(x) { roll(x, 'lead', x.t, [69, 73, 76, 81, 85], 0.09, 0.3); },
  stock(x) { roll(x, 'comb', x.t + 0.12, x.C.comb, 0.12, 0.3); },
  answer(x, kind) {
    if (kind === 'stock' || x.moves < 3) return;
    const C = x.C.comb, j = x.moves % 3;
    if (x.room(x.t + 0.2)) x.add('comb', x.t + 0.2, C[j], 0.26);
    if (x.p >= 0.3 && x.room(x.t + 0.4)) x.add('comb', x.t + 0.4, C[(j + 1) % 3], 0.22);
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.36); x.add('lead', x.t + 0.03, tone - 12, 0.3); },
  flip(x) { const h = x.C.high; roll(x, 'orn', x.t, [h[2], h[1], h[0]], 0.05, 0.22); },
  invalid(x) { x.add('bass', x.t, x.C.root - 12, 0.3, 0.1); },
  win(x) {
    const t = x.t;
    roll(x, 'lead', t, [69, 73, 76, 81, 85, 88, 93], 0.08, j => 0.26 + j * 0.02);
    let when = t + 0.75, gap = 0.14;
    for (const m of [93, 92, 90, 88, 85, 88, 81]) { x.add('lead', when, m, 0.34); when += gap; gap *= 1.24; }      // slowing
    x.add('bass', when, 57, 0.36, 5); x.add('bells', when, 81, 0.3, 4);
    roll(x, 'comb', when + 0.3, [69, 73, 76, 81], 0.3, 0.3, 4);
  },
};

// ============================== Far places: Bronze ==============================
// Bronze bars, kettles and gongs in a five-note tuning that sits between the piano's
// notes. The bars carry the tune, a smaller bar doubles it faster above, a hanging gong
// marks the stock, and the great gong sounds when the four lines come round.
const CENTS = [0, 231, 474, 717, 955];
const bronze = d => 146.83 * Math.pow(2, Math.floor(d / 5) + CENTS[((d % 5) + 5) % 5] / 1200);
const Bronze = {
  name: 'Bronze', hz: bronze, hall: { room: 0.9, damp: 0.4, wet: 0.34 },
  parts: {
    lead: { inst: bar, len: 3 }, peking: { inst: bar, vel: 0.45, len: 1.2, pan: 0.3 },
    bass: { inst: gong, vel: 0.8, len: 5, pan: -0.15 }, big: { inst: gong, len: 9 },
    bells: { inst: kettle, len: 2, pan: 0.25 }, orn: { inst: kettle, vel: 0.6, len: 1, pan: -0.25 },
  },
  chords: [
    { root: 3, high: [11, 10, 14], phrases: [[6, 5, 6, 4, 6, 5, 4, 3]] },
    { root: 1, high: [12, 13, 14], phrases: [[7, 8, 9, 8, 7, 6, 5, 6]] },
    { root: 2, high: [13, 14, 15], phrases: [[8, 9, 10, 9, 8, 7, 6, 7]] },
    { root: 0, high: [10, 11, 12], phrases: [[9, 8, 7, 6, 5, 6, 4, 5]] },
  ],
  intro(x) { x.add('big', x.t, { hz: 58 }, 0.3); roll(x, 'bells', x.t + 0.3, [10, 11, 13], 0.14, 0.24); },
  stock(x) { if (x.wrapped) x.add('big', x.t, { hz: 58 }, 0.36); },
  answer(x, kind, note) {
    if (kind !== 'place' || x.p < 0.2) return;
    if (x.room(x.t + x.G / 4)) x.add('peking', x.t + x.G / 4, note + 5, 0.3);
    if (x.room(x.t + x.G / 2)) x.add('peking', x.t + x.G / 2, note + 5, 0.26);
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.03, tone + 5, 0.22); x.add('lead', x.t, tone - 5, 0.26); },
  flip(x, tone) { x.add('orn', x.t, tone + 1, 0.22); x.add('orn', x.t + 0.07, tone, 0.24); },
  invalid(x) { x.add('lead', x.t, x.C.root + 5, 0.34, 0.09); },
  win(x) {
    const t = x.t;
    roll(x, 'peking', t, [14, 13, 12, 11, 10, 9, 8, 7, 6, 5], 0.075, j => 0.3 + j * 0.02);
    const home = t + 0.95;
    x.add('big', home, { hz: 58 }, 0.42, 9); x.add('bass', home, 0, 0.3, 7);
    x.add('lead', home, 5, 0.4, 5); x.add('lead', home + 0.02, 10, 0.3, 5); x.add('bells', home + 0.04, 10, 0.3, 4); x.add('bells', home + 0.06, 15, 0.2, 4);
  },
};

// ============================== Concert hall: Overture ==============================
// An orchestra, all of it real recordings, that the player conducts by playing. Every
// placed card is the next note of the tune, held until the next one, so the line sings.
// The piece is in three sections and moves on as cards go home:
//   1  the theme, on a solo clarinet over low strings, a harp answering
//   2  to the minor: a flute takes the tune, plucked strings keep time at the player's
//      pace, a horn comes in underneath
//   3  the return: violins and clarinet carry the tune in the warm middle, cellos an
//      octave under them and a flute an octave over, with full strings and horns, the
//      harp running between the notes, and timpani under the stock
// The win is a drum roll on the dominant, a harp run, and the whole orchestra on the home chord.
// Written for a phone's speaker: the warmth is in cellos, violas, horn and low clarinet
// (200 to 600 Hz), and bass notes are played where a phone can sound them, with the true
// bass an octave under for headphones.
function pad(x, state, part, list, vel, len = 7) {     // long soft chords; the old chord lets go as the new one starts
  if (state.chord === x.C && x.t < state.until - 2.5) return;
  for (const b of state.notes) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
  state.notes = list.map(m => x.add(part, x.t, m, vel, len));
  state.chord = x.C; state.until = x.t + len;
}
const wind = (name, level) => recorded(name, { attack: 0.04, release: 0.3, level });
const Overture = {
  name: 'Overture', auto: true, hall: { room: 0.9, damp: 0.45, wet: 0.34 },
  sectionAt: homes => (homes >= 5 ? 2 : homes >= 2 ? 1 : 0),      // set for this short session; in a real game, by thirds of the cards home
  parts: {
    lead: { inst: wind('clarinet', 1.8), pan: -0.1 }, flute: { inst: wind('flute', 1.6), pan: 0.15 },
    violins: { inst: recorded('violins', { attack: 0.09, release: 0.4, level: 1, soften: 2400 }), pan: -0.2 },
    celli: { inst: (f, v, d) => recorded(f < 150 ? 'cellos' : 'violas', { attack: 0.09, release: 0.4, level: 1, soften: 2400 })(f, v, d), pan: 0.1 },
    bed: { inst: section, len: 7 }, horn: { inst: recorded('horn', { attack: 0.15, release: 0.7, level: 1 }), len: 7, pan: 0.2 },
    bass: { inst: recorded('cellopizz', { release: 0.15, level: 1.2 }), len: 1.6, pan: 0.15 }, low: { inst: upright, vel: 0.5, len: 1.6 },
    pizz: { inst: recorded('violinpizz', { release: 0.1, level: 1 }), len: 0.8, pan: -0.25 },
    bells: { inst: harpR, vel: 0.75, len: 3, pan: 0.25 }, glock: { inst: recorded('glock', { release: 0.3, level: 0.3, soften: 3500 }), len: 2.5, pan: 0.3 },
    timp: { inst: recorded('timpani', { release: 0.6, level: 1 }), len: 3 },
  },
  sections: [
    [   // D, F sharp minor, G, A7
      { root: 50, bed: [50, 57, 62, 66], high: [74, 78, 81], phrases: [[66, 69, 74, 73], [69, 66, 62, 64]] },
      { root: 54, bed: [49, 57, 61, 66], high: [73, 78, 81], phrases: [[73, 69, 66, 69], [66, 69, 73, 71]] },
      { root: 55, bed: [55, 59, 62, 67], high: [74, 79, 83], phrases: [[71, 74, 71, 67], [67, 71, 74, 76]] },
      { root: 57, bed: [52, 57, 61, 67], high: [73, 76, 81], phrases: [[69, 73, 76, 73], [76, 73, 69, 67]] },
    ],
    [   // B minor, F sharp 7, G, E minor
      { root: 47, bed: [47, 54, 59, 62], high: [74, 78, 83], phrases: [[78, 83, 86, 83], [83, 78, 74, 78]] },
      { root: 54, bed: [54, 58, 61, 64], high: [73, 78, 82], phrases: [[78, 82, 85, 82], [85, 82, 78, 76]] },
      { root: 55, bed: [55, 59, 62, 67], high: [74, 79, 83], phrases: [[79, 83, 86, 83], [86, 83, 79, 78]] },
      { root: 52, bed: [52, 55, 59, 64], high: [76, 79, 83], phrases: [[76, 79, 83, 79], [83, 79, 76, 78]] },
    ],
    [   // D, G, D over A, A7
      { root: 50, bed: [50, 57, 62, 66], high: [78, 81, 86], phrases: [[78, 81, 86, 85], [81, 78, 74, 76]] },
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[83, 86, 83, 79], [79, 83, 86, 88]] },
      { root: 57, bed: [57, 62, 66, 69], high: [78, 81, 86], phrases: [[81, 78, 74, 78], [74, 78, 81, 86]] },
      { root: 57, bed: [52, 57, 61, 67], high: [76, 81, 85], phrases: [[81, 85, 88, 85], [88, 85, 81, 79]] },
    ],
  ],
  strings: { notes: [], chord: null, until: 0 }, horns: { notes: [], chord: null, until: 0 },
  pads(x) {
    const C = x.C, sec = x.sec;
    pad(x, this.strings, 'bed', C.bed.slice(0, sec === 2 ? 4 : x.moves >= 2 ? 3 : 2), sec === 2 ? 0.26 : 0.2);
    if (sec >= 1) pad(x, this.horns, 'horn', sec === 2 ? [C.bed[0], C.bed[2]] : [C.bed[1]], 0.3);
  },
  intro(x) { pad(x, this.strings, 'bed', [50, 57], 0.2); roll(x, 'bells', x.t + 0.2, [50, 57, 62, 66, 74], 0.09, 0.22); },
  lead(x, note, held) {
    if (x.sec === 0) x.add('lead', x.t, note, 0.5, held);
    else if (x.sec === 1) x.add('flute', x.t, note, 0.46, held);
    else { x.add('violins', x.t, note - 12, 0.46, held); x.add('lead', x.t, note - 12, 0.34, held); x.add('celli', x.t, note - 24, 0.4, held); x.add('flute', x.t, note, 0.22, held); }
  },
  change(x) { this.pads(x); },
  stock(x) {
    x.add('low', x.t, x.C.root - 12, 0.3);
    roll(x, 'bells', x.t + 0.1, x.C.bed.slice(1).map(m => m + 12), 0.07, 0.16);
    if (x.sec === 2) x.add('timp', x.t, x.C.root - 12, 0.2);
  },
  answer(x, kind) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (x.sec === 0) { if (kind === 'place' && x.moves % 2 === 0 && x.room(x.t + G / 2)) x.add('bells', x.t + G / 2, C.high[x.moves % 3] - 12, 0.16); return; }
    if (kind !== 'stock') x.add('bass', x.t, C.root, 0.26);
    if (x.sec === 1) {
      if (x.room(x.t + G / 2)) { x.add('pizz', x.t + G / 2, C.bed[2] + 12, 0.24); x.add('pizz', x.t + G / 2, C.bed[3] + 12, 0.2); }
      if (x.room(x.t + G + 0.25)) { x.add('bass', x.t + G, C.root, 0.18); if (x.room(x.t + 1.5 * G)) x.add('pizz', x.t + 1.5 * G, C.bed[2] + 12, 0.16); }
    } else [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12].forEach((m, j) => { const when = x.t + (j + 1) * G / 4; if (x.room(when)) x.add('bells', when, m, 0.17); });
  },
  home(x, tone) {
    x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26);
    if (x.sec >= 1) x.add('glock', x.t + 0.08, tone + 12, 0.3);
  },
  flip(x, tone) { x.add('pizz', x.t, tone - 12, 0.24); x.add('pizz', x.t + 0.08, x.C.high[1] - 12, 0.26); },
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.12); x.add('low', x.t, x.C.root - 12, 0.3, 0.12); },
  win(x) {
    const t = x.t;
    for (const st of [this.strings, this.horns]) for (const b of st.notes) b.dur = Math.min(b.dur, t - b.t + 1.2);
    for (const m of [45, 52, 57, 61, 67]) x.add('bed', t, m, 0.3, 2.6);                       // the dominant, swelling
    x.add('horn', t, 57, 0.3, 2.4); x.add('horn', t, 61, 0.26, 2.4);
    [0, 0.22, 0.4, 0.55, 0.68, 0.79, 0.89, 0.98, 1.06, 1.13, 1.2, 1.27, 1.34].forEach((d, j) => x.add('timp', t + d, 45, 0.1 + j * 0.022, 1.2));   // a roll, gathering
    roll(x, 'bells', t + 0.5, [57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86], 0.048, j => 0.14 + j * 0.008, 2.5);
    const home = t + 1.45;
    x.add('timp', home, 38, 0.5, 4); x.add('low', home, 38, 0.4, 3); x.add('bass', home, 50, 0.36, 3);
    for (const m of [38, 50, 57, 62, 66, 74]) x.add('bed', home, m, 0.28, 7);
    for (const m of [50, 57, 62, 66]) x.add('horn', home, m, 0.28, 6);
    x.add('lead', home, 66, 0.3, 5); x.add('flute', home, 86, 0.2, 5); x.add('violins', home, 74, 0.34, 6); x.add('violins', home, 78, 0.3, 6); x.add('celli', home, 62, 0.3, 6);
    roll(x, 'bells', home, [50, 57, 62, 66, 74, 78, 86], 0.035, 0.3, 5);
    x.add('glock', home + 0.1, 86, 0.3); x.add('glock', home + 0.35, 93, 0.24);
  },
};

const ALL = [Parlour, Cabinet, MusicBox, BarnDance, Overture, Bronze];
const only = process.argv[2];
ALL.forEach((S, i) => { if (!only || S.name.toLowerCase().startsWith(only.toLowerCase())) render(S, i + 1); });
