// Plays the app's own Scores (js/scores/) into recordings, through the app's own engine
// (js/core/score.js), so what Jack hears from here is what the app plays. The only
// difference is the loudspeaker: here every note is worked out as samples and mixed in
// plain arithmetic, where the app hands the same notes to the browser.
//   node tools/audition/scores.mjs [name]      "Score N Name.m4a" into $OUT: the 41-second
//                                              Klondike session the twelve were approved on
//   node tools/audition/scores.mjs endings     "Lost-game endings.m4a": a few moves of each
//                                              Score, then its ending for a lost game
//   STEMS=1 ...                                also prints how bright each part is by itself
// Recordings of real instruments come from sampler.mjs (run fetch-samples.sh first).
import { SR, mixdown, stats, writeWav } from './synth.mjs';
import { recorded, struck } from './sampler.mjs';
import { play as SESSION, LENGTH } from './session.mjs';
import { ScorePlayer } from '../../js/core/score.js';
import { SCORES } from '../../js/scores/index.js';
import { VOICES } from '../../js/core/voices.js';
import { bankAt } from '../../js/core/recordings.js';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The order the twelve were numbered in when Jack approved them.
export const NUMBERED = ['parlour', 'cabinet', 'musicbox', 'barndance', 'overture', 'bronze', 'cathedral', 'harbour', 'sunday', 'veranda', 'neon', 'nocturne'];

let seed = 4242;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// How long each kind of note takes to fade when it is let go early (as in core/scoresound.js).
const HELD_FADE = { synthPad: 1.6, chipPad: 0.8, synthLead: 0.35 };
const fadeOf = n => n.fade || HELD_FADE[n.voice] || (n.opt && n.opt.bank ? Math.max(0.05, n.opt.release ?? 0.12) : 0.15);

// A tape recorder in place of the loudspeaker: it keeps every note the engine starts,
// with when it was let go or dropped.
export function tape() {
  const T = { clock: 0, notes: [], now: () => T.clock,
    start(n) { T.notes.push(n); },
    release(n, at) { if (at < n.t + n.len) n.end = Math.min(n.end ?? Infinity, Math.max(at, T.clock + 0.02)); },
    cancel(n) { if (n.t <= T.clock) { n.end = Math.min(n.end ?? Infinity, T.clock + 0.09); n.quick = true; } else n.dropped = true; } };
  return T;
}

// Plays a list of [seconds, what, rank, progress] through a Score. Returns the notes.
export function perform(S, events) {
  const T = tape(), player = new ScorePlayer(S, T);
  for (const [t, what, rank, p] of events) { T.clock = t; if (p != null) player.progress(p); player.event(what === 'draw' ? 'stock' : what, { rank }); }
  return T.notes.filter(n => !n.dropped);
}

// One note as samples, with its early ending if it had one.
export function sound(n) {
  let data;
  if (n.voice === 'rec') data = recorded(bankAt(n.opt.bank, n.f), n.opt)(n.f, n.vel, n.len);
  else if (n.voice === 'hit') data = struck(n.opt.bank, n.opt)(n.which, n.vel, n.len);
  else data = VOICES[n.voice](n.f, n.vel, n.len, SR, rnd, n.opt);
  if (n.end != null && n.end < n.t + data.length / SR) {
    const stop = Math.max(0, Math.floor((n.end - n.t) * SR)), fade = Math.min(stop, Math.floor((n.quick ? 0.09 : fadeOf(n)) * SR));
    data = data.slice(0, stop);
    for (let i = 0; i < fade; i++) data[stop - 1 - i] *= i / fade;
  }
  return data;
}

// Share of a sound's energy above a frequency, from its spectrum.
export function above(x, hzCut) {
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

// Mixes a performance. Returns the mix with what was measured of it.
export function mix(S, notes, seconds, { stems = false } = {}) {
  const share = {}, parts = {};
  const ev = notes.map(n => {
    const data = sound(n);
    let e = 0; for (let i = 0; i < data.length; i++) e += data[i] * data[i];
    share[n.part] = (share[n.part] || 0) + e;
    if (stems) {                                       // each part on its own, to see where the brightness comes from
      const stem = parts[n.part] || (parts[n.part] = new Float32Array(Math.floor(seconds * SR))), at = Math.floor(n.t * SR);
      for (let i = 0; i < data.length && at + i < stem.length; i++) stem[at + i] += data[i];
    }
    return { t: n.t, data, pan: n.pan };
  });
  const out = mixdown(seconds, ev, S.hall), s = stats(out);
  // Jack listens on an iPhone's speaker, which plays very little below about 200 Hz. So
  // loudness is matched on what is left above that.
  const cut = [200, 600, 2000].map(f => above(out.L, f)), all = cut[0].all;
  const band = [1 - cut[0].hi / all, (cut[0].hi - cut[1].hi) / all, (cut[1].hi - cut[2].hi) / all, cut[2].hi / all];
  const bright = Object.entries(parts).map(([part, x]) => ({ part, ...above(x, 2000) })).sort((a, b) => b.hi - a.hi);
  return { out, peak: s.peak, rms: s.rms, band, gain: Math.min(0.89 / s.peak, 0.07 / (s.rms * Math.sqrt(1 - band[0]))), share, bright };
}

export function save(out, gain, file) {
  const dir = process.env.OUT || '/tmp/audition';
  mkdirSync(dir, { recursive: true });
  writeWav(`${dir}/${file}.wav`, out, gain);
  execSync(`ffmpeg -y -loglevel error -i "${dir}/${file}.wav" -c:a aac -b:a 160k "${dir}/${file}.m4a"`);
  return `${dir}/${file}.m4a`;
}

// The approval session, with how far along the game is at each moment: its nine cards
// home were heard as three thirds (two, then three more, then the rest).
export function session() {
  let homes = 0;
  return SESSION.map(([t, what, rank]) => { if (what === 'home') homes++; return [t, what, rank, homes >= 5 ? 0.7 : homes >= 2 ? 0.4 : 0.1]; });
}

function auditions(only) {
  NUMBERED.forEach((id, i) => {
    const S = SCORES[id];
    if (only && !S.name.toLowerCase().startsWith(only.toLowerCase())) return;
    const notes = perform(S, session()), m = mix(S, notes, LENGTH, { stems: !!process.env.STEMS });
    const total = Object.values(m.share).reduce((a, b) => a + b, 0), file = `Score ${i + 1} ${S.name}`;
    console.log(file.padEnd(22), `${notes.length} notes, peak ${m.peak.toFixed(2)}, gain ${m.gain.toFixed(2)} (the app uses ${S.gain}), low ${Math.round(m.band[0] * 100)}% warm ${Math.round(m.band[1] * 100)}% middle ${Math.round(m.band[2] * 100)}% bright ${Math.round(m.band[3] * 100)}% |`,
      Object.entries(m.share).sort((a, b) => b[1] - a[1]).map(([part, e]) => `${part} ${Math.round(e / total * 100)}%`).join(', '));
    for (const r of m.bright) console.log('   ', r.part.padEnd(7), `${(r.hi / r.all * 100).toFixed(0)}% of its own sound is above 2 kHz`);
    save(m.out, S.gain, file);
  });
}

// A few moves of each Score, then its ending for a lost game, one Score after another in
// the order the sound menu shelves them. Each is heard in its first section, and the ones
// whose ending changes later in the game a second time in the last.
function endings() {
  const takes = [];
  for (const S of Object.values(SCORES)) takes.push([S, 0.1]);
  let at = 0;
  const L = [], R = [], marks = [];
  for (const [S, p] of takes) {
    const ev = [[0.3, 'deal', 0, p], [2.2, 'place', 0, p], [3.1, 'place', 0, p], [4.0, 'home', 1, p], [4.9, 'place', 0, p], [5.8, 'place', 0, p], [7.2, 'over', 0, p]];
    const seconds = 15.5, m = mix(S, perform(S, ev), seconds);
    marks.push(`${Math.floor(at / 60)}:${String(Math.round(at % 60)).padStart(2, '0')} ${S.name} (its ending begins ${7.2} s in)`);
    for (let i = 0; i < m.out.L.length; i++) { L.push(m.out.L[i] * S.gain); R.push(m.out.R[i] * S.gain); }
    at += seconds;
  }
  console.log(marks.join('\n'));
  return save({ L: Float32Array.from(L), R: Float32Array.from(R) }, 1, 'Lost-game endings');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'endings') endings(); else auditions(process.argv[2]);
}
