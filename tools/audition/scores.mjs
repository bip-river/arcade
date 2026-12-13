// Plays the app's own Scores (js/scores/) into recordings, through the app's own engine
// (js/core/score.js), so what Jack hears from here is what the app plays. The only
// difference is the loudspeaker: here every note is worked out as samples and mixed in
// plain arithmetic, where the app hands the same notes to the browser.
//   node tools/audition/scores.mjs [name]      "Score N Name.m4a" into $OUT: the 41-second
//                                              Klondike session the Scores were approved on
//   node tools/audition/scores.mjs endings <name>   "Endings Name.m4a": that Score's five
//                                              endings for a won game, then its five for a lost one
//   node tools/audition/scores.mjs fast <name>      "Fast play Name.m4a": moves in quick succession
//   node tools/audition/scores.mjs build            prints how each Score grows across a game
//   STEMS=1 ...                                also prints how bright each part is by itself
// Recordings of real instruments come from sampler.mjs (run fetch-samples.sh first).
import { SR, mixdown, stats, writeWav } from './synth.mjs';
import { recorded, struck } from './sampler.mjs';
import { play as SESSION, LENGTH } from './session.mjs';
import { ScorePlayer } from '../../js/core/score.js';
import { SCORES } from '../../js/scores/index.js';
import { VOICES } from '../../js/core/voices.js';
import { bankAt } from '../../js/core/recordings.js';
import { ENDINGS } from '../../js/scores/endings.js';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The numbers the Scores had when Jack approved them. (6 was Bronze, removed in 0.10.0.)
export const NUMBERED = ['parlour', 'cabinet', 'musicbox', 'barndance', 'overture', '', 'cathedral', 'harbour', 'sunday', 'veranda', 'neon', 'nocturne'];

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
    release(n, at, fade) { if (at < n.t + n.len) { n.end = Math.min(n.end ?? Infinity, Math.max(at, T.clock + 0.02)); if (fade) n.slow = Math.max(n.slow || 0, fade); } },
    cancel(n) { if (n.t <= T.clock - 0.011) { n.end = Math.min(n.end ?? Infinity, T.clock + 0.09); n.quick = true; } else n.dropped = true; } };
  return T;
}

// Plays a list of [seconds, what, rank, progress, which ending] through a Score. Returns the notes.
export function perform(S, events) {
  const T = tape(), player = new ScorePlayer(S, T, { endings: ENDINGS, rnd });
  // (the ambience runs too, a quarter second at a time as in the app, so a Score's own groove is heard)
  let amb = 0;
  for (const [t, what, rank, p, ending, more] of events) {
    for (; amb < t; amb += 0.25) { T.clock = amb; player.ambient?.(amb + 0.9); }
    T.clock = t; if (p != null) player.progress(p); player.event(what === 'draw' ? 'stock' : what, { rank, ending, ...more }); player.ambient?.(t + 0.9);
  }
  return T.notes.filter(n => !n.dropped);
}

// One note as samples, with its early ending if it had one.
export function sound(n) {
  let data;
  if (n.voice === 'rec') data = recorded(bankAt(n.opt.bank, n.f), n.opt)(n.f, n.vel, n.len);
  else if (n.voice === 'hit') data = struck(n.opt.bank, n.opt)(n.which, n.vel, n.len);
  else data = VOICES[n.voice](n.f, n.vel, n.len, SR, rnd, n.opt);
  if (n.end != null && n.end < n.t + data.length / SR) {
    const stop = Math.max(0, Math.floor((n.end - n.t) * SR)), fade = Math.min(stop, Math.floor((n.quick ? 0.09 : Math.max(n.slow || 0, fadeOf(n))) * SR));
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
  [...NUMBERED, ...Object.keys(SCORES).filter(id => !NUMBERED.includes(id))].forEach((id, i) => {       // the Scores added later are numbered on from 13, in shelf order
    const S = SCORES[id];
    if (!S || (only && !S.name.toLowerCase().startsWith(only.toLowerCase()))) return;
    const notes = perform(S, session()), m = mix(S, notes, LENGTH, { stems: !!process.env.STEMS });
    const total = Object.values(m.share).reduce((a, b) => a + b, 0), file = `Score ${i + 1} ${S.name}`;
    console.log(file.padEnd(22), `${notes.length} notes, peak ${m.peak.toFixed(2)}, gain ${m.gain.toFixed(2)} (the app uses ${S.gain}), low ${Math.round(m.band[0] * 100)}% warm ${Math.round(m.band[1] * 100)}% middle ${Math.round(m.band[2] * 100)}% bright ${Math.round(m.band[3] * 100)}% |`,
      Object.entries(m.share).sort((a, b) => b[1] - a[1]).map(([part, e]) => `${part} ${Math.round(e / total * 100)}%`).join(', '));
    for (const r of m.bright) console.log('   ', r.part.padEnd(7), `${(r.hi / r.all * 100).toFixed(0)}% of its own sound is above 2 kHz`);
    save(m.out, S.gain, file);
  });
}

const named = name => Object.values(SCORES).find(S => S.name.toLowerCase().startsWith((name || '').toLowerCase())) || SCORES.overture;
const join = takes => { const L = [], R = []; for (const [out, gain] of takes) for (let i = 0; i < out.L.length; i++) { L.push(out.L[i] * gain); R.push(out.R[i] * gain); } return { L: Float32Array.from(L), R: Float32Array.from(R) }; };

// One Score's ten endings: a few moves late in a game and each of its five endings for a
// won game, then a few moves in the middle of a game and each of its five for a lost one.
function endings(name) {
  const S = named(name), takes = [], marks = [];
  for (const [kind, p] of [['win', 0.95], ['over', 0.5]]) for (let which = 0; which < 5; which++) {
    const ev = [[0.2, 'deal', 0, p]];
    for (let i = 0; i < 5; i++) ev.push([1.8 + i * 0.9, i === 2 ? 'home' : 'place', 3, p]);
    ev.push([6.4, kind, 0, p, which]);
    marks.push(`${Math.floor(takes.length * 15 / 60)}:${String(takes.length * 15 % 60).padStart(2, '0')} ${kind === 'win' ? 'won' : 'lost'} ${which + 1}`);
    takes.push([mix(S, perform(S, ev), 15).out, S.gain]);
  }
  console.log(S.name + ': ' + marks.join(', '));
  return save(join(takes), 1, `Endings ${S.name}`);
}

// Moves in quick succession: placed cards four or five a second, the stock turned fast,
// cards flying home, and then ordinary play again. For hearing how fast play flows.
export function fastSession(p = 0.6) {
  const ev = [[0.2, 'deal', 0, p]];
  let t = 1.6;
  const go = (n, gap, what) => { for (let i = 0; i < n; i++) { t += typeof gap === 'function' ? gap(i) : gap; ev.push([t, what, 1 + i % 13, p]); } };
  go(4, 0.9, 'place'); go(8, 0.22, 'place'); go(2, 0.9, 'place'); go(7, 0.2, 'stock'); go(2, 0.9, 'place'); go(9, 0.16, 'home'); go(3, i => 0.9 - i * 0.05, 'place'); go(6, i => (i % 2 ? 0.2 : 0.3), 'place'); go(2, 1.0, 'place');
  return { ev, seconds: t + 6 };
}
function fast(name) {
  const S = named(name), { ev, seconds } = fastSession(), m = mix(S, perform(S, ev), seconds);
  console.log(`${S.name}: ${ev.length} events in ${seconds.toFixed(1)} s, peak ${(m.peak * S.gain).toFixed(2)}`);
  return save(m.out, S.gain, `Fast play ${S.name}`);
}

// A whole game, as Klondike goes: 130 moves, the 21 face-down cards turned up through the
// first three quarters, most cards home in the last quarter. `how(i, n)` gives the progress
// reported at move i. Returns the events and their length in seconds.
export function wholeGame(how, n = 130) {
  const ev = [[0.3, 'deal', 0, 0]];
  let t = 1.5, seed2 = 99;
  const r = () => { seed2 = (seed2 * 16807) % 2147483647; return seed2 / 2147483647; };
  for (let i = 0; i < n; i++) {
    const late = i > n * 0.75, u = r(), what = late ? (u < 0.55 ? 'home' : u < 0.9 ? 'place' : 'stock') : (u < 0.6 ? 'place' : u < 0.88 ? 'stock' : u < 0.95 ? 'home' : 'flip');
    t += what === 'flip' ? 0.15 : 0.7 + r() * 0.5;
    ev.push([t, what, 1 + i % 13, how(i, n)]);
  }
  return { ev, seconds: t + 3 };
}
// What the app reports for a Klondike game since 0.10.0 (turned-up cards and cards home), and what it reported before (cards home alone).
export const klondikeNow = (i, n) => 0.55 * Math.min(1, i / (n * 0.75)) + 0.45 * (i < n * 0.75 ? 0.06 * i / (n * 0.75) : 0.06 + 0.94 * (i - n * 0.75) / (n * 0.25));
export const klondikeWas = (i, n) => (i < n * 0.75 ? 0.06 * i / (n * 0.75) : 0.06 + 0.94 * (i - n * 0.75) / (n * 0.25));
// A whole game from the deal to a win, about two minutes, for hearing the music build.
function game(name) {
  const S = named(name), { ev, seconds } = wholeGame(klondikeNow), end = seconds - 2;
  ev.push([end, 'win', 0, 1, 0]);
  const m = mix(S, perform(S, ev), end + 9);
  console.log(`${S.name}: ${ev.length} events in ${(end + 9).toFixed(0)} s, peak ${(m.peak * S.gain).toFixed(2)}`);
  return save(m.out, S.gain, `Whole game ${S.name}`);
}
function build() {
  for (const S of Object.values(SCORES)) {
    const { ev, seconds } = wholeGame(klondikeNow), notes = perform(S, ev), m = mix(S, notes, seconds), sixth = seconds / 6, rows = [];
    for (let k = 0; k < 6; k++) {
      let e = 0; const a = Math.floor(k * sixth * SR), b = Math.floor((k + 1) * sixth * SR);
      for (let i = a; i < b; i++) e += m.out.L[i] * m.out.L[i];
      rows.push(`${(20 * Math.log10(Math.sqrt(e / (b - a)) * S.gain / 0.07)).toFixed(1)} dB, ${new Set(notes.filter(x => x.t >= k * sixth && x.t < (k + 1) * sixth).map(x => x.part)).size} parts`);
    }
    console.log(S.name.padEnd(11), rows.join(' | '));
  }
}

// Every ending of every Score, early, midway and late in a game: how loud it is beside
// the play before it, its peak (the app's limiter begins at 0.71), how much of it is
// above 2 kHz, and whether anything is still sounding ten seconds on. One line per Score
// and kind, giving the range over its fifteen cases and naming the loudest.
function check(name) {
  const rms = (x, a, b) => { let e = 0; for (let i = Math.floor(a * SR); i < Math.floor(b * SR); i++) e += x[i] * x[i]; return Math.sqrt(e / ((b - a) * SR)); };
  for (const S of Object.values(SCORES)) {
    if (name && S !== named(name)) continue;
    for (const kind of ['win', 'over']) {
      const rel = [], peaks = [], bright = [], tails = []; let worst = ['', 0];
      for (let which = 0; which < 5; which++) for (const p of [0.1, 0.5, 0.95]) {
        const ev = [[0.3, 'deal', 0, p]]; let t = 1.4;
        for (let i = 0; i < 14; i++) { t += 0.9; ev.push([t, i % 5 === 4 ? 'home' : i % 7 === 6 ? 'stock' : 'place', 1 + i % 13, p]); }
        const at = t + 1.1; ev.push([at, kind, 0, p, which]);
        const L = mix(S, perform(S, ev), at + 11).out.L, end = L.subarray(Math.floor(at * SR)), hi = above(end.subarray(0, 6 * SR), 2000);
        let peak = 0; for (let i = 0; i < end.length; i++) peak = Math.max(peak, Math.abs(end[i]));
        peak *= S.gain; if (peak > worst[1]) worst = [`${kind} ${which + 1} at ${p}`, peak];
        rel.push(20 * Math.log10(rms(L, at, at + 4) / rms(L, at - 6, at))); peaks.push(peak); bright.push(hi.hi / hi.all * 100); tails.push(rms(L, at + 10, at + 11) * S.gain);
      }
      const span = (a, d = 1) => `${Math.min(...a).toFixed(d)} to ${Math.max(...a).toFixed(d)}`;
      console.log(S.name.padEnd(11), kind.padEnd(4), `| beside the play before: ${span(rel)} dB | peak ${span(peaks, 2)} (loudest: ${worst[0]}) | above 2 kHz ${span(bright, 0)}% | still sounding after 10 s: ${Math.max(...tails).toFixed(4)}`);
    }
  }
}

// What `level` each Score's cast needs, so that the four shared endings of each kind are,
// on average, as loud as the ending the Score wrote for itself (a lost game's a little
// under it). Loudness is of the ending's own notes, above 200 Hz, as a phone plays them.
// Prints the present level and the one to set; run again after setting it, to settle.
function level(name) {
  for (const S of Object.values(SCORES)) {
    if (name && S !== named(name)) continue;
    const row = [];
    ['win', 'over'].forEach((kind, ki) => {
      const p = kind === 'win' ? 0.95 : 0.5, db = [], peak = [];
      for (let which = 0; which < 5; which++) {
        const ev = [[0.3, 'deal', 0, p]]; let t = 1.4;
        for (let i = 0; i < 10; i++) { t += 0.9; ev.push([t, i % 5 === 4 ? 'home' : 'place', 1 + i % 13, p]); }
        const at = t + 1.1; ev.push([at, kind, 0, p, which]);
        const own = perform(S, ev).filter(n => n.t >= at - 1e-6 && !n.dropped), L = mix(S, own, at + 7).out.L.subarray(Math.floor(at * SR));
        let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]));
        db.push(10 * Math.log10(above(L, 200).hi)); peak.push(pk * S.gain);
      }
      const shared = db.slice(1), mean = shared.reduce((a, b) => a + b, 0) / 4, now = (S.cast.level || [1, 1])[ki];
      const want = db[0] - (kind === 'over' ? 1 : 0), to = Math.min(1.8, Math.max(0.7, now * 10 ** ((want - mean) / 20)));
      row.push(`${kind}: its own ${db[0].toFixed(1)} dB (peak ${peak[0].toFixed(2)}), the shared ${shared.map(d => (d - db[0]).toFixed(1)).join(' ')} beside it (peaks to ${Math.max(...peak.slice(1)).toFixed(2)}), level ${now} -> ${to.toFixed(2)}`);
    });
    console.log(S.name.padEnd(11), row.join(' | '));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , what, name] = process.argv;
  if (what === 'endings') endings(name); else if (what === 'fast') fast(name); else if (what === 'build') build(); else if (what === 'game') game(name); else if (what === 'check') check(name); else if (what === 'level') level(name); else auditions(what);
}
