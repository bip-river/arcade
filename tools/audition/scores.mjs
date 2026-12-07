// The Score auditions: twelve Scores, all set to the same stretch of play (session.mjs).
// Jack approved the first six (with Trio dropped and Overture in its place, then the
// other five reworked to Overture's depth) on 2026-12-06. Scores 7 to 12 followed: the
// kinds of music he said were missing. A Score is several instruments sharing the music the player makes:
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
import { SR, piano, epiano, mixdown, stats, writeWav } from './synth.mjs';
import { glass, guitar, shakuhachi } from './synth2.mjs';
import { chip, chipBass, chipThump, chipPad, musicbox, glock, banjo, mandolin, chop, bar, kettle, gong, synthPad, synthLead, synthPluck, synthSub } from './synth3.mjs';
import { recorded, struck } from './sampler.mjs';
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

// ============================== shared between Scores ==============================
// Every Score here follows the plan Jack approved in "Overture" (2026-12-06): three
// sections that move on as cards go home, the harmony moving by itself at the end of each
// four-note phrase, a line that is held and sings where the instruments allow it, and
// warmth placed where a phone's speaker can play it (bass notes sounded between about
// 130 and 260 Hz, with the true bass an octave under for headphones).
const THIRDS = homes => (homes >= 5 ? 2 : homes >= 2 ? 1 : 0);      // set for this short session; in a real game, by thirds of the cards home
function pad(x, state, part, list, vel, len = 7) {     // long soft chords; the old chord lets go as the new one starts
  if (state.chord === x.C && x.t < state.until - 2.5) return;
  for (const b of state.notes) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
  state.notes = list.map(m => x.add(part, x.t, m, vel, len));
  state.chord = x.C; state.until = x.t + len;
}
const still = () => ({ notes: [], chord: null, until: 0 });
const wind = (name, level) => recorded(name, { attack: 0.04, release: 0.3, level });
const harpR = recorded('harp', { release: 0.4, level: 1.5 });
const upright = recorded('bass', { release: 0.12, level: 1.6 });
const cpizz = recorded('cellopizz', { release: 0.15, level: 1.2 });
const strings = opt => (f, vel, dur) => recorded(f < 150 ? 'cellos' : f < 300 ? 'violas' : 'violins', opt)(f, vel, dur);
const section = strings({ attack: 0.7, release: 1.6, level: 0.5, soften: 3000 });       // a slow soft chord
const singing = strings({ attack: 0.12, release: 0.5, level: 0.9, soften: 2400 });      // a held line
const SCALE_UP = [57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86];   // D major, for a harp run

// ============================== Quiet rooms: Parlour ==============================
// 1  soft piano over low strings, a harp on the stock and the cards going home
// 2  to G: a cello sings the tune two octaves under the piano, the harp runs between the notes
// 3  back in D: violins and cello hold the tune around the piano, the piano doubles it
//    above, full strings, a glass armonica when a card goes home
const Parlour = {
  name: 'Parlour', auto: true, sectionAt: THIRDS, hall: { room: 0.86, damp: 0.5, wet: 0.3 },
  parts: {
    lead: { inst: piano, len: 2.6 }, top: { inst: piano, vel: 0.5, len: 2.2, pan: 0.2 }, orn: { inst: piano, vel: 0.8, len: 1.6, pan: 0.25 },
    line: { inst: singing, vel: 1.3, pan: -0.15 }, bed: { inst: section, len: 7 },
    bass: { inst: cpizz, len: 1.8, pan: -0.2 }, low: { inst: harpR, vel: 0.7, len: 4, pan: -0.25 },
    bells: { inst: harpR, vel: 0.8, len: 3, pan: 0.25 }, glass: { inst: glass, vel: 0.5, len: 4, pan: 0.1 },
  },
  sections: [
    [   // D, B minor, G, A
      { root: 50, bed: [50, 57, 62, 66], high: [78, 81, 86], phrases: [[66, 69, 74, 71], [74, 71, 69, 66]] },
      { root: 47, bed: [47, 54, 59, 62], high: [78, 83, 86], phrases: [[71, 74, 78, 74], [66, 71, 74, 71]] },
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[67, 71, 74, 71], [74, 71, 67, 69]] },
      { root: 57, bed: [52, 57, 61, 64], high: [76, 81, 85], phrases: [[69, 73, 76, 73], [76, 73, 69, 64]] },
    ],
    [   // G, E minor, C, D7
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[71, 74, 79, 78], [79, 74, 71, 74]] },
      { root: 52, bed: [52, 55, 59, 64], high: [76, 79, 83], phrases: [[76, 79, 83, 79], [71, 76, 79, 76]] },
      { root: 48, bed: [48, 55, 60, 64], high: [76, 79, 84], phrases: [[72, 76, 79, 76], [79, 76, 72, 74]] },
      { root: 50, bed: [50, 57, 60, 66], high: [78, 81, 84], phrases: [[74, 78, 81, 78], [81, 78, 74, 72]] },
    ],
    [   // D, G, B minor, A7
      { root: 50, bed: [50, 57, 62, 66], high: [78, 81, 86], phrases: [[78, 81, 86, 85], [81, 78, 74, 76]] },
      { root: 55, bed: [55, 59, 62, 67], high: [79, 83, 86], phrases: [[79, 83, 86, 83], [83, 79, 74, 76]] },
      { root: 47, bed: [47, 54, 59, 62], high: [78, 83, 86], phrases: [[78, 83, 86, 83], [83, 78, 74, 78]] },
      { root: 57, bed: [52, 57, 61, 67], high: [76, 81, 85], phrases: [[76, 81, 85, 81], [85, 81, 76, 79]] },
    ],
  ],
  under: still(),
  pads(x) { pad(x, this.under, 'bed', x.C.bed.slice(0, x.sec === 2 ? 4 : x.sec === 1 || x.moves >= 4 ? 3 : 2), x.sec === 2 ? 0.3 : 0.24); },
  intro(x) { pad(x, this.under, 'bed', [50, 57], 0.2); roll(x, 'lead', x.t, [62, 66, 69, 74], 0.11, 0.3, 3); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec === 1) x.add('line', x.t, note - 24, 0.32, held);
    if (x.sec === 2) { x.add('line', x.t, note - 12, 0.28, held); x.add('line', x.t, note - 24, 0.26, held); x.add('top', x.t + 0.02, note + 12 > 93 ? note : note + 12, 0.2); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('low', x.t, x.C.root - 12, 0.3); x.add('bells', x.t + 0.16, x.C.bed[1], 0.22); x.add('bells', x.t + 0.32, x.C.bed[2], 0.2); },
  answer(x, kind) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (x.sec === 0) { if (kind === 'place' && x.moves % 2 === 0 && x.room(x.t + G / 2)) x.add('bells', x.t + G / 2, C.high[x.moves % 3] - 12, 0.15); return; }
    [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12].slice(0, x.sec + 1).forEach((m, j, all) => { const when = x.t + (j + 1) * G / (all.length + 1); if (x.room(when)) x.add('bells', when, m, 0.15); });
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.09, tone, 0.24); if (x.sec === 2) x.add('glass', x.t, x.C.bed[2] + 12, 0.2); },
  flip(x, tone) { x.add('orn', x.t, tone, 0.2); x.add('orn', x.t + 0.07, x.C.high[1], 0.2); },
  invalid(x) { x.add('lead', x.t, x.C.root - 12, 0.3, 0.16); },
  win(x) {
    const t = x.t, home = t + 1.45;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.5);
    x.add('low', t, 45, 0.34); x.add('bass', t, 57, 0.3); for (const m of [52, 57, 61, 67]) x.add('bed', t, m, 0.26, 2.6);     // the dominant
    roll(x, 'lead', t + 0.05, [61, 64, 67, 69], 0.05, 0.26, 2);
    roll(x, 'bells', t + 0.55, SCALE_UP, 0.045, j => 0.14 + j * 0.008, 2.5);
    roll(x, 'lead', home, [38, 50, 57, 62, 66, 69, 74], 0.03, 0.3, 6);
    for (const m of [38, 50, 57, 62, 66, 74]) x.add('bed', home, m, 0.26, 7);
    x.add('line', home, 62, 0.26, 6); x.add('bass', home, 50, 0.34, 3);
    x.add('bells', home + 0.1, 86, 0.3, 5); x.add('bells', home + 0.3, 90, 0.22, 4);
    x.add('glass', home + 0.2, 81, 0.2, 6); x.add('glass', home + 0.2, 86, 0.14, 6);
  },
};

// ============================== Roots: Barn Dance ==============================
// (Late night: Trio, a piano trio with brushes, was dropped on 2026-12-06. Jack found it
// harsh; the brushes, built from hiss, were the cause.)
// 1  a banjo leads and rolls; upright bass on root and fifth, a mandolin chops off the beat
// 2  to E minor: a fiddle (a real one) takes the tune, held and singing, over the banjo's
//    rolls; a guitar strums on the beat
// 3  back in G: banjo and fiddle together, guitar, mandolin, everyone in
const fiddle = recorded('fiddle', { attack: 0.05, release: 0.25, level: 1.1, soften: 2600 });
const G_SCALE = [55, 57, 59, 60, 62, 64, 66];
const BD = {
  G: (a, b) => ({ root: 43, fifth: 38, inner: [62, 59, 67], chop: [71, 74, 79], strum: [55, 59, 62, 67, 71], high: [71, 74, 79], phrases: [a, b] }),
  C: (a, b) => ({ root: 36, fifth: 43, inner: [64, 60, 67], chop: [72, 76, 79], strum: [48, 55, 60, 64, 67], high: [72, 76, 79], phrases: [a, b] }),
  D: (a, b) => ({ root: 38, fifth: 45, inner: [66, 62, 69], chop: [74, 78, 81], strum: [50, 57, 62, 66, 69], high: [69, 74, 78], phrases: [a, b] }),
  Em: (a, b) => ({ root: 40, fifth: 47, inner: [64, 59, 67], chop: [71, 76, 79], strum: [52, 59, 64, 67, 71], high: [71, 76, 79], phrases: [a, b] }),
};
const BarnDance = {
  name: 'Barn Dance', auto: true, sectionAt: THIRDS, hall: { room: 0.8, damp: 0.55, wet: 0.2 },
  parts: {
    lead: { inst: banjo, vel: 1.8, len: 1.4 }, roll: { inst: banjo, vel: 0.7, len: 0.8, pan: 0.15 }, orn: { inst: banjo, vel: 1.0, len: 0.6 },
    fiddle: { inst: fiddle, pan: -0.25 }, strum: { inst: guitar, vel: 0.22, len: 1.3, pan: 0.2 },
    bass: { inst: upright, vel: 0.55, len: 1.0, pan: -0.1 }, bass2: { inst: cpizz, vel: 0.75, len: 0.9, pan: -0.1 },
    chop: { inst: chop, pan: 0.3 }, bells: { inst: mandolin, vel: 0.7, len: 0.5, pan: 0.3 },
  },
  sections: [
    [BD.G([67, 71, 74, 71], [74, 71, 67, 64]), BD.C([72, 76, 79, 76], [67, 72, 76, 72]), BD.G([74, 71, 67, 71], [67, 64, 62, 67]), BD.D([74, 78, 81, 78], [69, 66, 62, 66])],
    [BD.Em([71, 76, 79, 76], [79, 76, 71, 74]), BD.C([72, 76, 79, 76], [79, 76, 72, 74]), BD.G([71, 74, 79, 74], [79, 74, 71, 74]), BD.D([69, 74, 78, 74], [78, 74, 69, 72])],
    [BD.G([74, 71, 67, 71], [67, 71, 74, 79]), BD.C([76, 72, 67, 72], [72, 76, 79, 76]), BD.G([67, 71, 74, 79], [79, 74, 71, 67]), BD.D([78, 74, 69, 74], [74, 78, 81, 78])],
  ],
  n: 0,
  boom(x, when, m, vel) { x.add('bass', when, m, vel); x.add('bass2', when, m + 12, vel); },       // the bass, and an octave up where a phone can sound it
  intro(x) { roll(x, 'lead', x.t, [55, 59, 62, 67], 0.1, 0.3); roll(x, 'strum', x.t + 0.5, [55, 59, 62, 67, 71], 0.012, 0.2); },
  lead(x, note, held) {
    if (x.sec === 1) x.add('fiddle', x.t, note, 0.5, held);
    else { x.add('lead', x.t, note, 0.42); if (x.sec === 2) x.add('fiddle', x.t, note, 0.34, held); }
  },
  stock(x) { x.add('bass2', x.t, x.C.root + 12, 0.36); },
  answer(x, kind) {
    const G = x.G, C = x.C, n = this.n++;
    if (kind !== 'stock') this.boom(x, x.t, n % 2 ? C.fifth : C.root, 0.32);
    if (x.sec >= 1) roll(x, 'strum', x.t, C.strum, 0.012, 0.2);
    if (x.room(x.t + G / 4)) x.add('roll', x.t + G / 4, C.inner[n % 3], 0.3);
    if (x.moves >= 3 && x.room(x.t + G / 2)) roll(x, 'chop', x.t + G / 2, C.chop, 0.006, 0.3);
    if ((x.sec >= 1 || x.homes >= 1) && x.room(x.t + 3 * G / 4)) x.add('roll', x.t + 3 * G / 4, x.sec === 1 ? C.inner[(n + 1) % 3] : 67, 0.26);
    if (x.room(x.t + G + 0.25)) { this.boom(x, x.t + G, n % 2 ? C.root : C.fifth, 0.24); if (x.room(x.t + 1.5 * G)) roll(x, 'chop', x.t + 1.5 * G, C.chop, 0.006, 0.2); }
  },
  home(x, tone) { const under = below(tone, x.C.chop); for (let j = 0; j < 7; j++) { x.add('bells', x.t + j * 0.055, tone, 0.3 - j * 0.015); if (j % 2 === 0) x.add('bells', x.t + j * 0.055, under, 0.18); } },
  flip(x, tone) { x.add('orn', x.t, below(tone - 12, G_SCALE), 0.2, 0.2); x.add('orn', x.t + 0.06, tone - 12, 0.28); },      // a hammer-on
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.1); x.add('bass2', x.t, x.C.root + 12, 0.3, 0.1); },
  win(x) {
    const t = x.t, home = t + 0.75;
    this.boom(x, t, 38, 0.34); roll(x, 'lead', t, [55, 57, 59, 62, 64, 67, 71, 74], 0.085, j => 0.3 + j * 0.01, 0.6);
    x.add('fiddle', t, 66, 0.3, 0.7); x.add('fiddle', t, 62, 0.26, 0.7);
    this.boom(x, home, 43, 0.4); roll(x, 'lead', home, [55, 62, 67, 71, 74, 79], 0.035, 0.34, 2.5); roll(x, 'strum', home, [55, 59, 62, 67, 71], 0.014, 0.3, 3);
    x.add('fiddle', home, 67, 0.36, 2.6); x.add('fiddle', home, 74, 0.3, 2.6);
    for (let j = 0; j < 20; j++) { x.add('bells', home + j * 0.055, 79, 0.28 - j * 0.008); if (j % 2 === 0) x.add('bells', home + j * 0.055, 74, 0.2 - j * 0.006); }
    this.boom(x, home + 1.3, 38, 0.3); roll(x, 'chop', home + 1.55, [71, 74, 79], 0.006, 0.3);
    this.boom(x, home + 1.8, 43, 0.36); roll(x, 'lead', home + 1.8, [55, 62, 67, 71], 0.02, 0.3, 2.5); roll(x, 'strum', home + 1.8, [55, 59, 62, 67, 71], 0.014, 0.26, 3);
  },
};

// ============================== Arcade: Cabinet ==============================
// The voices of a 1980s game machine, kept soft. No hiss: the beat is a falling tone.
// 1  a pulse-wave lead over a bouncing bass
// 2  to A minor: held chords come in underneath, a second voice shadows the tune, an echo follows it
// 3  up a step to D: quick arpeggios between the notes, the lead held longer
const pulse = (duty, o = {}) => (f, v, d) => chip(f, v, d, { duty, vib: duty === 0.25 ? 1 : 0, ...o });
const CH = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const Cabinet = {
  name: 'Cabinet', auto: true, sectionAt: THIRDS, hall: { room: 0.75, damp: 0.6, wet: 0.16 },
  parts: {
    lead: { inst: pulse(0.25, { tau: 0.8 }), vel: 1.3, len: 0.7 }, harm: { inst: pulse(0.5), vel: 0.5, len: 0.5, pan: -0.25 },
    echo: { inst: pulse(0.25), vel: 0.4, len: 0.3, pan: 0.4 }, arp: { inst: pulse(0.5), vel: 0.5, len: 0.11, pan: -0.35 },
    pad: { inst: chipPad, vel: 0.13, len: 3.2 }, bass: { inst: chipBass, vel: 0.26, len: 0.45 }, sub: { inst: chipBass, vel: 0.14, len: 0.45 },
    thump: { inst: (f, v) => chipThump(v), vel: 0.4 }, bells: { inst: pulse(0.125), len: 0.2, pan: 0.2 }, orn: { inst: pulse(0.125), vel: 0.7, len: 0.14, pan: -0.2 },
  },
  sections: [
    [CH(48, [60, 64, 67], [72, 76, 79], [72, 76, 79, 76], [79, 76, 72, 74]), CH(55, [59, 62, 67], [71, 74, 79], [71, 74, 79, 74], [79, 74, 71, 74]),
      CH(57, [60, 64, 69], [72, 76, 81], [72, 76, 81, 76], [81, 76, 72, 76]), CH(53, [60, 65, 69], [72, 77, 81], [72, 77, 81, 77], [81, 77, 72, 74])],
    [CH(57, [60, 64, 69], [72, 76, 81], [69, 72, 76, 72], [76, 72, 69, 71]), CH(53, [60, 65, 69], [72, 77, 81], [69, 72, 77, 72], [77, 72, 69, 72]),
      CH(50, [62, 65, 69], [74, 77, 81], [69, 74, 77, 74], [77, 74, 69, 72]), CH(52, [59, 64, 68], [71, 76, 80], [68, 71, 76, 71], [76, 71, 68, 71])],
    [CH(50, [62, 66, 69], [74, 78, 81], [74, 78, 81, 78], [81, 78, 74, 76]), CH(57, [61, 64, 69], [73, 76, 81], [73, 76, 81, 76], [81, 76, 73, 76]),
      CH(59, [62, 66, 71], [74, 78, 83], [74, 78, 83, 78], [83, 78, 74, 78]), CH(55, [62, 67, 71], [74, 79, 83], [74, 79, 83, 79], [83, 79, 74, 76])],
  ],
  held: still(),
  pads(x) { if (x.sec >= 1) pad(x, this.held, 'pad', x.C.arp, 0.3, 3.2); },
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 0.25); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42, x.sec === 2 ? Math.min(held, 1.4) : undefined);
    if (x.sec >= 1) x.add('harm', x.t, below(note, x.C.arp), 0.26);
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('sub', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('sub', x.t, C.root - 12, 0.3); }
    if (kind === 'place' && x.sec >= 1 && x.room(x.t + G / 4)) x.add('echo', x.t + G / 4, note, 0.3);
    if (x.room(x.t + G / 2)) {
      x.add('bass', x.t + G / 2, C.root + 12, 0.22);
      if (x.moves >= 3) x.add('thump', x.t + G / 2, 0, 0.3);
      if (x.sec === 2) roll(x, 'arp', x.t + G / 2, C.arp, 0.045, 0.3);
    }
    if (x.room(x.t + G + 0.25)) { x.add('bass', x.t + G, C.root, 0.2); if (x.room(x.t + 1.5 * G)) x.add('thump', x.t + 1.5 * G, 0, 0.2); }
  },
  home(x, tone, rank) { const h = x.C.high, s = (rank - 1) % 3; roll(x, 'bells', x.t, [h[s] - 12, h[(s + 1) % 3] - 12, h[(s + 2) % 3] - 12, h[s]], 0.055, 0.3); },
  flip(x, tone) { x.add('orn', x.t, tone - 12, 0.26); x.add('orn', x.t + 0.06, tone, 0.26); },
  invalid(x) { x.add('sub', x.t, x.C.root - 12, 0.5, 0.08); x.add('sub', x.t + 0.11, x.C.root - 12, 0.44, 0.08); },
  win(x) {
    const t = x.t, home = t + 1.25;
    for (const b of this.held.notes) b.dur = Math.min(b.dur, t - b.t + 0.6);
    x.add('bass', t, 50, 0.34); roll(x, 'lead', t, [62, 66, 69, 74, 78, 81, 86], 0.07, 0.3, 0.2);
    x.add('bass', t + 0.6, 55, 0.3); roll(x, 'lead', t + 0.6, [67, 71, 74, 79], 0.06, 0.3, 0.2);
    x.add('bass', t + 0.9, 57, 0.3); roll(x, 'lead', t + 0.9, [69, 73, 76, 81], 0.06, 0.3, 0.2);
    x.add('bass', home, 50, 0.4, 2); x.add('sub', home, 38, 0.4, 2); x.add('thump', home, 0, 0.4);
    for (const m of [62, 66, 69]) x.add('pad', home, m, 0.34, 3.5);
    for (let j = 0; j < 28; j++) x.add('lead', home + j * 0.05, [74, 78, 81, 86][j % 4], 0.32 * Math.exp(-j / 14), 0.12);
  },
};

// ============================== Chamber: Music Box ==============================
// 1  the box alone: the tune high up, the comb answering with two notes underneath
// 2  to F sharp minor: strings come in under the box, as if the room had filled
// 3  back in A: a flute holds the tune an octave under the box, the box doubles itself,
//    full strings. The win winds down like a spring running out, over a last string chord.
const MB = (root, bed, comb, high, a, b) => ({ root, bed, comb, high, phrases: [a, b] });
const MusicBox = {
  name: 'Music Box', auto: true, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.5, wet: 0.28 },
  parts: {
    lead: { inst: musicbox, len: 2.6 }, comb: { inst: musicbox, vel: 0.55, len: 1.8, pan: -0.25 }, orn: { inst: musicbox, vel: 0.7, len: 1, pan: 0.2 },
    bass: { inst: harpR, vel: 1.6, len: 3.5, pan: -0.2 }, bells: { inst: glock, vel: 0.6, len: 2.4, pan: 0.25 },
    bed: { inst: section, vel: 2.4, len: 7 }, line: { inst: wind('flute', 3.4), pan: 0.1 },
  },
  sections: [
    [MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [85, 88, 93, 88], [93, 88, 85, 81]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [86, 90, 93, 90], [90, 86, 81, 83]),
      MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [88, 85, 81, 85], [81, 85, 88, 93]), MB(52, [56, 59, 62, 64], [68, 71, 74], [83, 88, 92], [83, 86, 88, 86], [88, 86, 83, 80])],
    [MB(54, [54, 57, 61, 66], [66, 69, 73], [85, 90, 93], [81, 85, 90, 85], [90, 85, 81, 83]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [81, 86, 90, 86], [90, 86, 81, 85]),
      MB(59, [54, 59, 62, 66], [66, 71, 74], [86, 90, 95], [83, 86, 90, 86], [90, 86, 83, 81]), MB(61, [53, 56, 59, 61], [65, 68, 71], [85, 89, 92], [80, 85, 89, 85], [89, 85, 80, 83])],
    [MB(57, [57, 61, 64, 69], [69, 73, 76], [85, 88, 93], [85, 88, 93, 92], [88, 85, 81, 83]), MB(62, [57, 62, 66, 69], [66, 69, 74], [86, 90, 93], [86, 90, 93, 90], [93, 90, 86, 85]),
      MB(52, [52, 57, 61, 64], [64, 69, 73], [85, 88, 93], [88, 93, 88, 85], [81, 85, 88, 93]), MB(52, [56, 59, 62, 64], [68, 71, 74], [83, 88, 92], [86, 88, 92, 88], [92, 88, 86, 83])],
  ],
  under: still(),
  pads(x) { if (x.sec >= 1) pad(x, this.under, 'bed', x.C.bed.slice(0, x.sec === 2 ? 4 : 3), 0.22); },
  intro(x) { roll(x, 'lead', x.t, [69, 73, 76, 81, 85], 0.09, 0.3); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec === 2) { x.add('line', x.t, note - 12, 0.3, held); x.add('comb', x.t + 0.015, note - 12, 0.3); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('bass', x.t + 0.01, x.C.root - 12, 0.2); roll(x, 'comb', x.t + 0.12, x.C.comb, 0.12, 0.3); },
  answer(x, kind) {
    this.pads(x);
    if (kind === 'stock' || x.moves < 3) return;
    const C = x.C.comb, j = x.moves % 3;
    if (x.room(x.t + 0.2)) x.add('comb', x.t + 0.2, C[j], 0.26);
    if (x.homes >= 1 && x.room(x.t + 0.4)) x.add('comb', x.t + 0.4, C[(j + 1) % 3], 0.22);
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.36); x.add('lead', x.t + 0.03, tone - 12, 0.3); },
  flip(x) { const h = x.C.high; roll(x, 'orn', x.t, [h[2], h[1], h[0]], 0.05, 0.22); },
  invalid(x) { x.add('comb', x.t, x.C.root, 0.34, 0.1); },
  win(x) {
    const t = x.t;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.2);
    for (const m of [52, 56, 59, 62]) x.add('bed', t, m, 0.2, 2.4);
    roll(x, 'lead', t, [69, 73, 76, 81, 85, 88, 93], 0.08, j => 0.26 + j * 0.02);
    let when = t + 0.75, gap = 0.14;
    for (const m of [93, 92, 90, 88, 85, 88, 81]) { x.add('lead', when, m, 0.34); when += gap; gap *= 1.24; }      // slowing
    x.add('bass', when, 57, 0.36, 5); x.add('bass', when, 45, 0.26, 5); x.add('bells', when, 81, 0.3, 4);
    for (const m of [45, 57, 61, 64, 69]) x.add('bed', when - 0.5, m, 0.24, 6);
    x.add('line', when, 76, 0.22, 4);
    roll(x, 'comb', when + 0.3, [69, 73, 76, 81], 0.3, 0.3, 4);
  },
};

// ============================== Far places: Bronze ==============================
// Bronze bars, kettles and gongs in a five-note tuning that sits between the piano's notes.
// 1  the bars carry the tune, slowly; a deep bar an octave under marks each phrase, a
//    hanging gong the stock
// 2  a bamboo flute holds the tune over the bars; a smaller bar doubles it faster above
// 3  everything: the deep bar follows the tune, kettles fill between the notes
// The great gong sounds when the lines come round, and at the win.
const CENTS = [0, 231, 474, 717, 955];
const bronze = d => 146.83 * Math.pow(2, Math.floor(d / 5) + CENTS[((d % 5) + 5) % 5] / 1200);
const BR = (a, b) => ({ root: a[3] % 5, high: [a[0] + 5, a[2] + 5, a[3] + 5], phrases: [a, b] });
const LINES = {
  a1: BR([6, 5, 6, 4], [6, 7, 6, 4]), a2: BR([6, 5, 4, 3], [5, 6, 4, 3]), b1: BR([7, 8, 9, 8], [9, 8, 7, 8]), b2: BR([7, 6, 5, 6], [5, 6, 7, 6]),
  c1: BR([8, 9, 10, 9], [10, 9, 8, 9]), c2: BR([8, 7, 6, 7], [6, 7, 8, 7]), d1: BR([9, 8, 7, 6], [8, 9, 7, 6]), d2: BR([5, 6, 4, 5], [6, 5, 4, 5]),
};
const GREAT = { hz: 65 };
const Bronze = {
  name: 'Bronze', hz: bronze, auto: true, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.4, wet: 0.34 },
  parts: {
    lead: { inst: bar, len: 3 }, peking: { inst: bar, vel: 0.45, len: 1.2, pan: 0.3 }, deep: { inst: bar, vel: 0.9, len: 6, pan: -0.2 },
    flute: { inst: shakuhachi, vel: 0.8, pan: 0.1 },
    bass: { inst: gong, vel: 0.8, len: 5, pan: -0.15 }, big: { inst: gong, len: 9 },
    bells: { inst: kettle, len: 2, pan: 0.25 }, orn: { inst: kettle, vel: 0.6, len: 1, pan: -0.25 },
  },
  sections: [[LINES.a1, LINES.a2, LINES.d1, LINES.d2], [LINES.b1, LINES.b2, LINES.c1, LINES.c2], [LINES.c1, LINES.c2, LINES.d1, LINES.d2]],
  intro(x) { x.add('big', x.t, GREAT, 0.3); x.add('deep', x.t + 0.1, 0, 0.3); roll(x, 'bells', x.t + 0.3, [10, 11, 13], 0.14, 0.24); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec >= 1) x.add('flute', x.t, note, 0.4, held);
    if (x.sec === 2) x.add('deep', x.t, note - 5, 0.22, 3);
  },
  change(x) { x.add('deep', x.t, x.C.root, 0.34); },
  stock(x) { if (x.wrapped) x.add('big', x.t, GREAT, 0.36); },
  answer(x, kind, note) {
    if (kind !== 'place' || x.sec === 0) return;
    if (x.room(x.t + x.G / 4)) x.add('peking', x.t + x.G / 4, note + 5, 0.3);
    if (x.room(x.t + x.G / 2)) x.add('peking', x.t + x.G / 2, note + 5, 0.26);
    if (x.sec === 2 && x.room(x.t + 3 * x.G / 4)) x.add('orn', x.t + 3 * x.G / 4, x.C.high[x.moves % 3], 0.24);
  },
  home(x, tone) { x.add('bells', x.t, tone - 5, 0.34); x.add('bells', x.t + 0.03, tone, 0.2); x.add('deep', x.t, tone - 10, 0.22, 3); },
  flip(x, tone) { x.add('orn', x.t, tone + 1, 0.22); x.add('orn', x.t + 0.07, tone, 0.24); },
  invalid(x) { x.add('lead', x.t, x.C.root + 5, 0.34, 0.09); },
  win(x) {
    const t = x.t, home = t + 0.95;
    roll(x, 'peking', t, [14, 13, 12, 11, 10, 9, 8, 7, 6, 5], 0.075, j => 0.3 + j * 0.02);
    x.add('big', home, GREAT, 0.42, 9); x.add('bass', home, 0, 0.3, 7); x.add('deep', home, 0, 0.4, 7);
    x.add('lead', home, 5, 0.4, 5); x.add('lead', home + 0.02, 10, 0.3, 5); x.add('bells', home + 0.04, 5, 0.3, 4); x.add('bells', home + 0.06, 10, 0.2, 4);
    x.add('flute', home + 0.1, 5, 0.34, 4.5);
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
const Overture = {
  name: 'Overture', auto: true, hall: { room: 0.9, damp: 0.45, wet: 0.34 },
  sectionAt: THIRDS,
  parts: {
    lead: { inst: wind('clarinet', 1.8), pan: -0.1 }, flute: { inst: wind('flute', 1.6), pan: 0.15 },
    violins: { inst: recorded('violins', { attack: 0.09, release: 0.4, level: 1, soften: 2400 }), pan: -0.2 },
    celli: { inst: (f, v, d) => recorded(f < 150 ? 'cellos' : 'violas', { attack: 0.09, release: 0.4, level: 1, soften: 2400 })(f, v, d), pan: 0.1 },
    bed: { inst: section, len: 7 }, horn: { inst: recorded('horn', { attack: 0.15, release: 0.7, level: 1 }), len: 7, pan: 0.2 },
    bass: { inst: cpizz, len: 1.6, pan: 0.15 }, low: { inst: upright, vel: 0.5, len: 1.6 },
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
  strings: still(), horns: still(),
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

// ============================== more recorded instruments ==============================
const organ = (opt = {}) => recorded('organ', { attack: 0.06, release: 0.5, level: 0.5, ...opt });     // a pipe organ's quiet stop
const pedal = recorded('pedal', { attack: 0.06, release: 0.6, level: 0.7 });
const chimes = recorded('chimes', { release: 1.5, level: 0.5, soften: 3000 });                         // tubular bells
const folkharp = recorded('folkharp', { release: 0.4, level: 1.4 });
const whistle = recorded('recorder', { attack: 0.04, release: 0.25, level: 1.2, soften: 3000 });      // an alto recorder, standing in for a whistle
const handdrum = struck('framedrum', { level: 0.9 });      // 0: an open stroke, 1: muted, 2: a small muted tap
const sax = recorded('sax', { attack: 0.05, release: 0.3, level: 2, soften: 2600 });
const grand = recorded('grand', { release: 0.3, level: 1 });
const K = (root, bed, high, a, b) => ({ root, bed, high, phrases: [a, b] });

// ============================== Chamber: Cathedral ==============================
// A pipe organ in a very large room, with tubular bells. Nothing keeps time here.
// 1  one quiet line over held chords and a pedal note
// 2  to A minor: a second voice joins a third or more under the tune; bells for cards home
// 3  back in C: the tune doubled at the octave, four-part chords, bells between the notes
const Cathedral = {
  name: 'Cathedral', auto: true, sectionAt: THIRDS, hall: { room: 0.95, damp: 0.35, wet: 0.5 },
  parts: {
    lead: { inst: organ({ level: 0.9 }), pan: 0.1 }, second: { inst: organ({ level: 0.8 }), pan: -0.2 },
    bed: { inst: organ({ attack: 0.25, release: 1.2, level: 0.35 }), len: 7 },
    bass: { inst: pedal, len: 4 }, low: { inst: pedal, vel: 0.6, len: 4 },
    bells: { inst: chimes, len: 6, pan: 0.25 }, orn: { inst: organ({ level: 0.5, release: 0.15 }), len: 0.3, pan: 0.3 },
  },
  sections: [
    [K(48, [48, 55, 60, 64], [64, 67, 72], [67, 72, 76, 74], [76, 72, 67, 69]), K(53, [48, 53, 57, 65], [65, 69, 72], [69, 72, 77, 76], [77, 72, 69, 72]),
      K(57, [45, 52, 57, 60], [64, 69, 72], [69, 72, 76, 72], [76, 72, 69, 71]), K(55, [47, 55, 59, 62], [62, 67, 71], [67, 71, 74, 71], [74, 71, 67, 65])],
    [K(57, [45, 52, 57, 60], [64, 69, 72], [69, 72, 76, 74], [76, 72, 69, 71]), K(50, [50, 53, 57, 62], [62, 65, 69], [69, 74, 77, 74], [77, 74, 69, 72]),
      K(53, [48, 53, 57, 65], [65, 69, 72], [69, 72, 77, 76], [77, 72, 69, 67]), K(52, [47, 52, 56, 59], [64, 68, 71], [68, 71, 76, 71], [76, 71, 68, 71])],
    [K(48, [48, 55, 60, 64], [64, 67, 72], [72, 76, 79, 77], [79, 76, 72, 74]), K(57, [45, 52, 57, 60], [64, 69, 72], [72, 76, 81, 79], [81, 76, 72, 74]),
      K(53, [48, 53, 57, 65], [65, 69, 72], [72, 77, 81, 79], [81, 77, 72, 76]), K(55, [47, 55, 59, 62], [62, 67, 71], [74, 79, 83, 79], [83, 79, 74, 77])],
  ],
  under: still(),
  pads(x) { pad(x, this.under, 'bed', x.C.bed.slice(0, x.sec === 2 ? 4 : x.sec || x.moves >= 3 ? 3 : 2), 0.3); },
  intro(x) { pad(x, this.under, 'bed', [48, 55], 0.3); x.add('bass', x.t, 48, 0.3); x.add('bells', x.t + 0.4, 72, 0.24); },
  lead(x, note, held) {
    const d = held + 0.25;
    x.add('lead', x.t, note, 0.42, d);
    if (x.sec >= 1) x.add('second', x.t, below(note - 2, x.C.bed), 0.3, d);
    if (x.sec === 2) x.add('second', x.t, note + 12, 0.16, d);
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('low', x.t, x.C.root - 12, 0.34); },
  answer(x, kind) { this.pads(x); if (x.sec === 2 && kind === 'place' && x.moves % 3 === 0 && x.room(x.t + x.G / 2)) x.add('bells', x.t + x.G / 2, x.C.high[x.moves % 3], 0.16); },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); if (x.sec >= 1) x.add('bells', x.t + 0.12, below(tone, x.C.bed.map(m => m + 12)), 0.2); },
  flip(x, tone) { x.add('orn', x.t, tone + 12, 0.22); x.add('orn', x.t + 0.09, x.C.high[1] + 12, 0.22); },
  invalid(x) { x.add('bass', x.t, x.C.root - 12, 0.34, 0.25); },
  win(x) {
    const t = x.t, home = t + 1.5;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.0);
    x.add('low', t, 43, 0.4, 1.7); for (const m of [55, 59, 62, 65, 71]) x.add('bed', t, m, 0.34, 1.7);      // the dominant
    x.add('low', home, 36, 0.44, 8); x.add('bass', home, 48, 0.4, 8);
    for (const m of [48, 55, 60, 64, 67, 72]) x.add('bed', home, m, 0.36, 8);
    x.add('lead', home, 76, 0.36, 7); x.add('second', home, 84, 0.14, 7);
    [72, 67, 64, 60, 72, 76].forEach((m, j) => x.add('bells', home + 0.2 + j * 0.38, m, 0.3 - j * 0.02, 6));      // a peal
  },
};

// ============================== Roots: Harbour ==============================
// A folk harp, a whistle, a fiddle and a hand drum, over a drone that does not move.
// 1  the harp alone carries the tune over the drone
// 2  to the minor: the whistle takes the tune, held; the harp runs under it, the drum comes in softly
// 3  back home: fiddle and whistle together, harp, drum on and off the beat
const Harbour = {
  name: 'Harbour', auto: true, sectionAt: THIRDS, hall: { room: 0.84, damp: 0.5, wet: 0.26 },
  parts: {
    lead: { inst: folkharp, len: 3 }, arp: { inst: folkharp, vel: 0.6, len: 2, pan: 0.25 }, bass: { inst: folkharp, vel: 0.9, len: 3.5, pan: -0.2 },
    whistle: { inst: whistle, pan: 0.15 }, fiddle: { inst: fiddle, pan: -0.25 },
    drone: { inst: section, vel: 0.6, len: 7 }, drum: { inst: handdrum, pan: -0.05 },
    bells: { inst: folkharp, vel: 0.8, len: 2.5, pan: 0.25 }, orn: { inst: whistle, vel: 0.7, len: 0.16, pan: 0.2 },
  },
  sections: [
    [K(50, [50, 57, 62, 66], [74, 78, 81], [69, 74, 78, 76], [78, 74, 69, 71]), K(48, [48, 55, 60, 64], [72, 76, 79], [67, 72, 76, 72], [76, 72, 67, 69]),
      K(55, [55, 59, 62, 67], [74, 79, 83], [67, 71, 74, 71], [74, 71, 67, 69]), K(50, [50, 57, 62, 66], [74, 78, 81], [66, 69, 74, 69], [74, 69, 66, 64])],
    [K(52, [52, 59, 64, 67], [76, 79, 83], [71, 76, 79, 76], [79, 76, 71, 74]), K(50, [50, 57, 62, 66], [74, 78, 81], [69, 74, 78, 74], [78, 74, 69, 73]),
      K(57, [57, 61, 64, 69], [73, 76, 81], [69, 73, 76, 73], [76, 73, 69, 71]), K(52, [52, 59, 64, 67], [76, 79, 83], [67, 71, 76, 74], [76, 71, 67, 69])],
    [K(50, [50, 57, 62, 66], [74, 78, 81], [74, 78, 81, 78], [81, 78, 74, 76]), K(55, [55, 59, 62, 67], [74, 79, 83], [74, 79, 83, 79], [83, 79, 74, 78]),
      K(57, [57, 61, 64, 69], [73, 76, 81], [73, 76, 81, 76], [81, 76, 73, 76]), K(50, [50, 57, 62, 66], [74, 78, 81], [78, 74, 69, 74], [74, 78, 81, 86])],
  ],
  held: [], humSec: -1, until: 0,
  hum(x) {                                             // the drone: two notes, renewed while the player plays
    if (this.humSec === x.sec && x.t < this.until - 2.5) return;
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
    this.held = (x.sec === 1 ? [52, 59] : [50, 57]).map(m => x.add('drone', x.t, m, 0.3));
    this.humSec = x.sec; this.until = x.t + 7;
  },
  intro(x) { this.hum(x); roll(x, 'lead', x.t + 0.2, [50, 57, 62, 66, 69], 0.1, 0.3); },
  lead(x, note, held) {
    if (x.sec === 0) x.add('lead', x.t, note, 0.44);
    else if (x.sec === 1) { x.add('whistle', x.t, note, 0.46, held); x.add('lead', x.t, note - 12, 0.2); }
    else { x.add('fiddle', x.t, note - 12, 0.32, held); x.add('whistle', x.t, note, 0.34, held); x.add('lead', x.t, note - 12, 0.26); }
  },
  change(x) { this.hum(x); },
  stock(x) { x.add('bass', x.t, x.C.root - 12, 0.26); },
  answer(x, kind) {
    this.hum(x);
    const G = x.G, C = x.C, between = [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12];
    if (x.sec === 0) { if (kind === 'place' && x.moves % 2 === 0 && x.room(x.t + G / 2)) x.add('arp', x.t + G / 2, between[1], 0.24); return; }
    between.slice(0, x.sec + 1).forEach((m, j, all) => { const when = x.t + (j + 1) * G / (all.length + 1); if (x.room(when)) x.add('arp', when, m, 0.24); });
    if (kind === 'stock') return;
    x.add('drum', x.t, x.sec === 2 ? 0 : 1, 0.3);
    if (x.sec === 2 && x.room(x.t + G / 2)) x.add('drum', x.t + G / 2, 1, 0.2);
    if (x.room(x.t + G + 0.25)) x.add('drum', x.t + G, 1, 0.16);
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26); },
  flip(x, tone) { x.add('orn', x.t, x.C.high[1], 0.22); x.add('orn', x.t + 0.07, tone, 0.26, 0.22); },       // a quick grace note, as a whistle player cuts a note
  invalid(x) { x.add('drum', x.t, 2, 0.3); x.add('bass', x.t, x.C.root - 12, 0.26, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.0;
    roll(x, 'arp', t, SCALE_UP.slice(3), 0.05, j => 0.2 + j * 0.01, 2);
    roll(x, 'whistle', t + 0.3, [74, 76, 78, 81], 0.14, 0.3, 0.16);
    for (const b of this.held) b.dur = Math.min(b.dur, home - b.t + 1.0);
    for (const m of [50, 57, 62]) x.add('drone', home, m, 0.34, 7);
    roll(x, 'lead', home, [50, 57, 62, 66, 69, 74, 78], 0.04, 0.34, 5);
    x.add('fiddle', home, 62, 0.34, 4.5); x.add('fiddle', home, 69, 0.3, 4.5); x.add('whistle', home, 74, 0.3, 4);
    x.add('drum', home, 0, 0.4); x.add('bass', home, 38, 0.34, 5);
  },
};

// ============================== Late night: Sunday ==============================
// Gospel and soul, with no drums: the walking bass keeps the time, at the player's pace.
// 1  an electric piano leads over the bass
// 2  to F: a tenor saxophone sings the tune an octave under; an organ holds the chords
// 3  up a step to D: the saxophone stays, a grand piano answers off the beat and doubles the tune
const KS = (walk, bed, high, a, b) => ({ root: walk[0] + 12, walk, bed, high, phrases: [a, b] });
const Sunday = {
  name: 'Sunday', auto: true, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.5, wet: 0.22 },
  parts: {
    lead: { inst: epiano, len: 2.4 }, bells: { inst: epiano, vel: 0.7, len: 2.4, pan: 0.25 }, orn: { inst: epiano, vel: 0.7, len: 1, pan: 0.2 },
    sax: { inst: sax, pan: -0.2 }, bed: { inst: organ({ attack: 0.25, release: 1.2, level: 0.5 }), len: 7, pan: 0.15 },
    comp: { inst: grand, vel: 0.8, len: 1.2, pan: 0.2 }, bass: { inst: cpizz, vel: 0.8, len: 1.0, pan: -0.1 }, low: { inst: upright, vel: 0.55, len: 1.1, pan: -0.1 },
  },
  sections: [
    [KS([36, 40, 43, 45], [48, 55, 60, 64], [72, 76, 79], [67, 69, 72, 76], [76, 72, 69, 67]), KS([40, 44, 47, 50], [52, 56, 59, 62], [71, 76, 80], [68, 71, 74, 76], [76, 74, 71, 68]),
      KS([41, 45, 48, 50], [53, 57, 60, 65], [72, 77, 81], [69, 72, 77, 74], [77, 72, 69, 65]), KS([43, 47, 50, 41], [55, 59, 62, 65], [71, 74, 79], [67, 71, 74, 77], [77, 74, 71, 67])],
    [KS([41, 45, 48, 50], [53, 57, 60, 65], [72, 77, 81], [72, 74, 77, 81], [81, 77, 74, 72]), KS([45, 49, 52, 43], [57, 61, 64, 67], [73, 76, 81], [73, 76, 79, 81], [81, 79, 76, 73]),
      KS([46, 50, 53, 55], [53, 58, 62, 65], [74, 77, 82], [74, 77, 82, 79], [82, 77, 74, 70]), KS([36, 40, 43, 46], [48, 55, 58, 64], [72, 76, 82], [72, 76, 79, 82], [82, 79, 76, 72])],
    [KS([38, 42, 45, 47], [50, 57, 62, 66], [74, 78, 81], [69, 71, 74, 78], [78, 74, 71, 69]), KS([42, 46, 49, 40], [54, 58, 61, 64], [73, 78, 82], [70, 73, 76, 78], [78, 76, 73, 70]),
      KS([43, 47, 50, 52], [55, 59, 62, 67], [74, 79, 83], [71, 74, 79, 76], [79, 74, 71, 67]), KS([45, 49, 52, 43], [57, 61, 64, 67], [73, 76, 81], [69, 73, 76, 79], [79, 76, 73, 69])],
  ],
  under: still(), w: 0,
  pads(x) { if (x.sec || x.moves >= 4) pad(x, this.under, 'bed', x.sec === 2 ? x.C.bed : x.C.bed.slice(1, x.sec ? 4 : 3), 0.3); },
  step(x, when, vel, dur) { const m = x.C.walk[this.w++ % 4]; x.add('low', when, m, vel, dur); x.add('bass', when, m + 12, vel, dur); },
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 2.5); x.add('low', x.t, 36, 0.3, 2); x.add('bass', x.t, 48, 0.3, 2); },
  lead(x, note, held) {
    x.add('lead', x.t, note, 0.42);
    if (x.sec >= 1) x.add('sax', x.t, note - 12, 0.4, held);
    if (x.sec === 2) { x.add('comp', x.t, note, 0.3); x.add('comp', x.t + 0.015, note + 12, 0.2); }
  },
  change(x) { this.pads(x); },
  stock(x) { this.w = 1; x.add('low', x.t, x.C.walk[0], 0.36); },
  answer(x, kind) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (kind !== 'stock') this.step(x, x.t, 0.3);
    if (x.room(x.t + G / 2)) {
      this.step(x, x.t + G / 2, 0.24);
      if (x.sec === 2 || (x.sec === 1 && x.moves % 2 === 0)) roll(x, 'comp', x.t + G / 2, [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12], 0.015, x.sec === 2 ? 0.26 : 0.2);
    }
    if (x.room(x.t + G + 0.25)) this.step(x, x.t + G, 0.2);
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.02, tone + 12, 0.18); },
  flip(x, tone) { x.add('orn', x.t, tone - 1, 0.16, 0.14); x.add('orn', x.t + 0.07, tone, 0.24); },          // a blue note, sliding up
  invalid(x) { this.step(x, x.t, 0.3, 0.12); this.w--; },
  win(x) {
    const t = x.t, home = t + 1.35;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 0.8);
    x.add('low', t, 45, 0.36); x.add('bass', t, 57, 0.34); for (const m of [57, 61, 64, 67]) x.add('bed', t, m, 0.3, 0.9); roll(x, 'comp', t, [61, 64, 67, 73], 0.012, 0.44); x.add('sax', t, 64, 0.36, 0.6);
    x.add('low', t + 0.6, 43, 0.36); x.add('bass', t + 0.6, 55, 0.34); for (const m of [55, 59, 62, 67]) x.add('bed', t + 0.6, m, 0.3, 1.0); roll(x, 'comp', t + 0.6, [59, 62, 67, 71], 0.012, 0.44); x.add('sax', t + 0.6, 67, 0.36, 0.75);
    x.add('low', home, 38, 0.42, 4); x.add('bass', home, 50, 0.4, 4); for (const m of [50, 57, 62, 66, 69]) x.add('bed', home, m, 0.34, 7);
    roll(x, 'comp', home, [50, 57, 62, 66, 69, 74, 78], 0.03, 0.4, 5); roll(x, 'bells', home + 0.1, [74, 78, 81], 0.09, 0.3, 4);
    x.add('sax', home, 69, 0.4, 4.5);
  },
};

// ============================== Late night: Veranda ==============================
// Guitar, built in code (neither library has one). No drums.
// 1  fingerstyle: the tune on top, the thumb on the bass, two inner notes between
// 2  to A minor, the Spanish way: strummed chords falling to E, down-strokes and up-strokes
// 3  back in D, bossa nova: seventh chords plucked off the beat, an upright bass, a flute
//    holding the tune over the guitar
const KV = (bed, high, a, b) => ({ root: bed[0] + 12, bed, high, phrases: [a, b] });
const Veranda = {
  name: 'Veranda', auto: true, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.5, wet: 0.24 },
  parts: {
    lead: { inst: guitar, len: 3 }, bass: { inst: guitar, vel: 0.8, len: 2.5, pan: -0.15 }, arp: { inst: guitar, vel: 0.55, len: 1.6, pan: 0.25 },
    strum: { inst: guitar, vel: 0.4, len: 1.6, pan: 0.15 }, bells: { inst: guitar, vel: 0.7, len: 2.5, pan: 0.3 }, orn: { inst: guitar, vel: 0.7, len: 1, pan: 0.2 },
    flute: { inst: wind('flute', 3), pan: 0.1 }, low: { inst: upright, vel: 0.5, len: 1.1 }, bass2: { inst: cpizz, vel: 0.7, len: 1 },
  },
  sections: [
    [KV([50, 57, 62, 66, 69], [74, 78, 81], [69, 74, 78, 76], [78, 74, 69, 71]), KV([43, 50, 55, 59, 67], [74, 79, 83], [71, 74, 79, 78], [79, 74, 71, 69]),
      KV([47, 54, 59, 62, 66], [74, 78, 83], [71, 74, 78, 74], [78, 74, 71, 73]), KV([45, 52, 57, 61, 67], [73, 76, 79], [69, 73, 76, 79], [79, 76, 73, 71])],
    [KV([45, 52, 57, 60, 64], [72, 76, 81], [69, 72, 76, 72], [76, 72, 69, 71]), KV([43, 50, 55, 59, 67], [71, 74, 79], [67, 71, 74, 71], [74, 71, 67, 69]),
      KV([41, 48, 53, 57, 65], [72, 77, 81], [65, 69, 72, 69], [72, 69, 65, 67]), KV([40, 47, 52, 56, 64], [71, 76, 80], [64, 68, 71, 68], [71, 68, 65, 64])],
    [KV([50, 57, 61, 66, 69], [73, 78, 81], [69, 73, 74, 78], [78, 74, 73, 69]), KV([47, 54, 57, 63, 66], [75, 78, 81], [71, 75, 78, 81], [81, 78, 75, 71]),
      KV([52, 59, 62, 67, 71], [74, 79, 83], [71, 74, 76, 79], [79, 76, 74, 71]), KV([45, 52, 57, 61, 67], [73, 76, 79], [73, 76, 79, 81], [81, 79, 76, 73])],
  ],
  intro(x) { roll(x, 'lead', x.t, [50, 57, 62, 66, 69], 0.06, 0.3); },
  lead(x, note, held) { x.add('lead', x.t, note, 0.44); if (x.sec === 2) x.add('flute', x.t, note, 0.26, held); },
  stock(x) { x.add('bass', x.t, x.C.bed[0], 0.3); if (x.sec === 2) x.add('low', x.t, x.C.bed[0], 0.34); },
  answer(x, kind) {
    const G = x.G, B = x.C.bed, at = (f, fn) => { if (x.room(x.t + f * G)) fn(x.t + f * G); };
    if (x.sec === 0) {
      if (kind !== 'stock') x.add('bass', x.t, B[0] + 12, 0.28);
      at(0.25, w => x.add('arp', w, B[2], 0.24)); at(0.5, w => x.add('arp', w, B[3], 0.24)); at(0.75, w => x.add('arp', w, B[2], 0.2));
    } else if (x.sec === 1) {
      if (kind !== 'stock') x.add('bass', x.t, B[0] + 12, 0.28);
      roll(x, 'strum', x.t, B, 0.016, 0.26);
      at(0.5, w => roll(x, 'strum', w, B.slice(1).reverse(), 0.012, 0.16));
    } else {
      if (kind !== 'stock') { x.add('low', x.t, B[0], 0.3); x.add('bass2', x.t, B[0] + 12, 0.3); }
      at(0.25, w => roll(x, 'strum', w, B.slice(2), 0.004, 0.22)); at(0.5, w => { x.add('low', w, B[1], 0.22); x.add('bass2', w, B[1] + 12, 0.2); });
      at(0.75, w => roll(x, 'strum', w, B.slice(2), 0.004, 0.18));
    }
    if (x.room(x.t + G + 0.25)) x.add('bass', x.t + G, B[0] + 12, 0.2);
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26); },
  flip(x, tone) { x.add('orn', x.t, x.C.high[1], 0.2, 0.3); x.add('orn', x.t + 0.06, tone, 0.26); },
  invalid(x) { x.add('bass', x.t, x.C.bed[0], 0.3, 0.1); },
  win(x) {
    const t = x.t, home = t + 1.25, A7 = [45, 52, 57, 61, 67];
    roll(x, 'strum', t, A7, 0.014, 0.3); roll(x, 'strum', t + 0.18, A7.slice(1).reverse(), 0.012, 0.22); roll(x, 'strum', t + 0.36, A7, 0.014, 0.32);
    roll(x, 'lead', t + 0.6, [62, 64, 66, 67, 69, 71, 73, 74], 0.065, j => 0.3 + j * 0.012, 0.6);
    roll(x, 'lead', home, [50, 57, 62, 66, 69, 73, 76], 0.05, 0.36, 5);
    x.add('low', home, 38, 0.36, 3); x.add('bass2', home, 50, 0.34, 3); x.add('flute', home, 78, 0.26, 4);
  },
};

// ============================== Arcade: Neon ==============================
// Soft synthesizers in a wide space. All built in code.
// 1  a bell-like lead with its own echo, over slow pads
// 2  a held voice joins the lead; plucked notes run between the moves, a low tone under them
// 3  the held voice takes the tune, the bells go up an octave, the plucked notes double
const KN = (bed, a, b) => ({ root: bed[0], bed, high: [bed[1] + 12, bed[2] + 12, bed[3] + 12], phrases: [a, b] });
const Neon = {
  name: 'Neon', auto: true, sectionAt: THIRDS, hall: { room: 0.93, damp: 0.4, wet: 0.42 },
  parts: {
    lead: { inst: epiano, vel: 1.3, len: 3 }, voice: { inst: synthLead, pan: 0.1 }, echo: { inst: epiano, vel: 0.5, len: 2, pan: 0.45 },
    pad: { inst: synthPad, len: 7 }, pluck: { inst: synthPluck, vel: 1, len: 0.6, pan: -0.3 },
    bass: { inst: synthSub, vel: 0.7, len: 1.6 }, deep: { inst: synthSub, vel: 0.35, len: 1.6 },
    bells: { inst: epiano, vel: 0.7, len: 3, pan: 0.3 }, orn: { inst: synthPluck, vel: 0.7, len: 0.5, pan: 0.3 },
  },
  sections: [
    [KN([52, 59, 62, 66], [67, 71, 74, 76], [76, 71, 67, 69]), KN([48, 55, 59, 64], [67, 72, 76, 74], [76, 72, 67, 71]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 69]), KN([50, 57, 62, 66], [66, 69, 74, 78], [78, 74, 69, 71])],
    [KN([57, 60, 64, 67], [69, 72, 76, 79], [79, 76, 72, 71]), KN([53, 57, 60, 64], [69, 72, 77, 76], [77, 72, 69, 67]), KN([48, 55, 60, 64], [67, 72, 76, 79], [79, 76, 72, 74]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 72])],
    [KN([48, 55, 59, 64], [72, 76, 79, 83], [83, 79, 76, 74]), KN([50, 57, 62, 66], [74, 78, 81, 78], [81, 78, 74, 76]), KN([52, 59, 64, 67], [76, 79, 83, 79], [83, 79, 76, 74]), KN([55, 62, 67, 71], [74, 79, 83, 86], [86, 83, 79, 78])],
  ],
  under: still(),
  pads(x) { pad(x, this.under, 'pad', x.C.bed.slice(0, x.sec === 2 ? 4 : x.sec || x.moves >= 3 ? 3 : 2), 0.3); },
  intro(x) { pad(x, this.under, 'pad', [52, 59], 0.3); roll(x, 'lead', x.t + 0.3, [64, 71, 74], 0.25, 0.26); },
  lead(x, note, held) {
    if (x.sec === 2) { x.add('voice', x.t, note, 0.42, held); x.add('lead', x.t, note + 12, 0.2); }
    else { x.add('lead', x.t, note, 0.42); if (x.sec === 1) x.add('voice', x.t, note, 0.28, held); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('deep', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const G = x.G, C = x.C, at = (f, fn) => { if (x.room(x.t + f * G)) fn(x.t + f * G); };
    if (x.sec === 0) { if (kind === 'place') at(0.5, w => x.add('echo', w, note, 0.3)); return; }
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('deep', x.t, C.root - 12, 0.3); }
    [0.25, 0.5, 0.75].forEach((f, j) => at(f, w => { x.add('pluck', w, C.high[j], 0.26); if (x.sec === 2) x.add('pluck', w + G / 8, C.high[(j + 1) % 3] + (j === 2 ? 12 : 0), 0.18); }));
    if (x.sec === 2) at(0.5, w => x.add('bass', w, C.root, 0.2));
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.1, tone + 12 > 95 ? tone : tone + 12, 0.2); },
  flip(x) { x.add('orn', x.t, x.C.high[1] + 12, 0.24); x.add('orn', x.t + 0.07, x.C.high[2] + 12, 0.24); },
  invalid(x) { x.add('deep', x.t, x.C.root - 12, 0.4, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.0);
    for (const m of [48, 55, 60, 64]) x.add('pad', t, m, 0.3, 1.6); roll(x, 'pluck', t, [60, 64, 67, 72, 76, 79], 0.09, 0.26);
    for (const m of [50, 57, 62, 66]) x.add('pad', t + 0.7, m, 0.3, 1.6); roll(x, 'pluck', t + 0.7, [62, 66, 69, 74, 78, 81], 0.09, 0.26);
    for (const m of [43, 55, 59, 62, 67, 71]) x.add('pad', home, m, 0.32, 8);
    x.add('voice', home, 74, 0.36, 5); x.add('voice', home, 67, 0.26, 5); x.add('bass', home, 55, 0.4, 3); x.add('deep', home, 43, 0.4, 3);
    roll(x, 'bells', home + 0.2, [91, 86, 83, 79, 74, 71], 0.17, j => 0.3 - j * 0.02, 4);
  },
};

// ============================== Concert hall: Nocturne ==============================
// One violin, singing, over a harp and quiet strings. All recordings.
// 1  the violin alone carries the tune; the harp answers
// 2  to D minor: the cellos take the tune low, the violin an echo high above them
// 3  back in F: the violin again, a clarinet in harmony under it, horn and full strings
const violin = recorded('fiddle', { attack: 0.07, release: 0.4, level: 1.1, soften: 2400 });
const F_UP = [60, 62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84, 86];
const Nocturne = {
  name: 'Nocturne', auto: true, sectionAt: THIRDS, hall: { room: 0.9, damp: 0.45, wet: 0.36 },
  parts: {
    lead: { inst: violin, pan: -0.1 }, cello: { inst: singing, vel: 1.3, pan: 0.15 }, duet: { inst: wind('clarinet', 2.4), pan: 0.2 },
    bed: { inst: section, vel: 0.85, len: 7 }, horn: { inst: recorded('horn', { attack: 0.15, release: 0.7, level: 1 }), len: 7, pan: 0.2 },
    bass: { inst: cpizz, len: 1.8, pan: -0.15 }, low: { inst: harpR, vel: 0.7, len: 4, pan: -0.25 }, bells: { inst: harpR, vel: 0.8, len: 3, pan: 0.25 },
  },
  sections: [
    [K(53, [53, 57, 60, 65], [72, 77, 81], [69, 72, 77, 76], [77, 72, 69, 67]), K(50, [50, 53, 57, 62], [74, 77, 81], [69, 74, 77, 74], [77, 74, 69, 72]),
      K(58, [53, 58, 62, 65], [74, 77, 82], [70, 74, 77, 74], [77, 74, 70, 72]), K(48, [52, 55, 58, 64], [72, 76, 79], [70, 72, 76, 79], [79, 76, 72, 70])],
    [K(50, [50, 53, 57, 62], [74, 77, 81], [74, 77, 81, 77], [81, 77, 74, 76]), K(55, [55, 58, 62, 67], [74, 79, 82], [74, 79, 82, 79], [82, 79, 74, 77]),
      K(58, [53, 58, 62, 65], [74, 77, 82], [74, 77, 82, 81], [82, 77, 74, 70]), K(57, [57, 61, 64, 67], [73, 76, 81], [73, 76, 79, 76], [79, 76, 73, 69])],
    [K(53, [53, 57, 60, 65], [72, 77, 81], [77, 81, 84, 81], [81, 77, 72, 76]), K(58, [53, 58, 62, 65], [74, 77, 82], [74, 77, 82, 81], [82, 77, 74, 77]),
      K(48, [48, 53, 57, 65], [72, 77, 81], [72, 77, 81, 77], [81, 77, 72, 76]), K(48, [52, 55, 58, 64], [72, 76, 79], [76, 79, 82, 79], [82, 79, 76, 72])],
  ],
  under: still(), brass: still(),
  pads(x) {
    pad(x, this.under, 'bed', x.C.bed.slice(0, x.sec === 2 ? 4 : x.sec || x.moves >= 3 ? 3 : 2), x.sec === 2 ? 0.28 : 0.22);
    if (x.sec === 2) pad(x, this.brass, 'horn', [x.C.bed[0], x.C.bed[2]], 0.26);
  },
  intro(x) { pad(x, this.under, 'bed', [53, 60], 0.2); roll(x, 'bells', x.t + 0.2, [53, 57, 60, 65, 69], 0.1, 0.22); },
  lead(x, note, held) {
    if (x.sec === 1) { x.add('cello', x.t, note - 24, 0.42, held); x.add('lead', x.t, note, 0.18, held); }
    else { x.add('lead', x.t, note, 0.46, held); if (x.sec === 2) x.add('duet', x.t, below(note - 2, x.C.bed), 0.28, held); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('low', x.t, x.C.root - 12, 0.3); roll(x, 'bells', x.t + 0.1, x.C.bed.slice(1).map(m => m + 12), 0.07, 0.16); },
  answer(x, kind) {
    this.pads(x);
    const G = x.G, C = x.C, between = [C.bed[1] + 12, C.bed[2] + 12, C.bed[3] + 12];
    if (x.sec === 0) { if (kind === 'place' && x.moves % 2 === 0 && x.room(x.t + G / 2)) x.add('bells', x.t + G / 2, between[1], 0.16); return; }
    between.slice(0, x.sec + 1).forEach((m, j, all) => { const when = x.t + (j + 1) * G / (all.length + 1); if (x.room(when)) x.add('bells', when, m, 0.16); });
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.3); x.add('bells', x.t + 0.08, tone, 0.26); },
  flip(x, tone) { x.add('bells', x.t, tone, 0.16, 1.2); x.add('bells', x.t + 0.07, x.C.high[1], 0.18, 1.2); },
  invalid(x) { x.add('bass', x.t, x.C.root, 0.3, 0.12); x.add('low', x.t, x.C.root - 12, 0.24, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.45;
    for (const st of [this.under, this.brass]) for (const b of st.notes) b.dur = Math.min(b.dur, t - b.t + 1.2);
    for (const m of [48, 52, 55, 58, 64]) x.add('bed', t, m, 0.28, 2.6); x.add('horn', t, 55, 0.26, 2.4); x.add('horn', t, 58, 0.24, 2.4);      // the dominant
    roll(x, 'bells', t + 0.5, F_UP, 0.055, j => 0.14 + j * 0.008, 2.5);
    for (const m of [41, 53, 57, 60, 65, 72]) x.add('bed', home, m, 0.28, 7);
    for (const m of [53, 57, 60]) x.add('horn', home, m, 0.26, 6);
    x.add('lead', home, 77, 0.4, 6); x.add('lead', home, 81, 0.26, 6); x.add('duet', home, 69, 0.28, 5); x.add('cello', home, 53, 0.3, 6);
    roll(x, 'bells', home, [53, 57, 60, 65, 69, 72, 77], 0.04, 0.3, 5); x.add('bass', home, 53, 0.34, 3); x.add('low', home, 41, 0.3, 5);
  },
};

const ALL = [Parlour, Cabinet, MusicBox, BarnDance, Overture, Bronze, Cathedral, Harbour, Sunday, Veranda, Neon, Nocturne];
const only = process.argv[2];
ALL.forEach((S, i) => { if (!only || S.name.toLowerCase().startsWith(only.toLowerCase())) render(S, i + 1); });
