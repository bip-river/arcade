// Measures every Score the same way, through the app's own engine, so which Score fits
// which game rests on numbers where numbers can be had. Writes $OUT/scores.json.
//   SAMPLES=/tmp/arcade-samples node tools/fit/measure.mjs [id ...]
// What it measures (all from the same made-up moves, played into each Score):
//   lead     the lead instrument's own note: how fast it speaks (attack, s) and how much
//            of it is still sounding 0.6 to 0.9 s in (hold, 0 to 1). Plucked and struck
//            notes fade (hold under ~0.3); bowed, blown and held ones stay (over ~0.6).
//   idle     notes a second the band plays by itself while the player thinks (8 s gaps),
//            and the share of those up in the tune's register (a line of its own).
//   steady   notes a second with a move every second.
//   build    how much more the band plays near the end of a game than near the start.
//   fast     moves 4 to 6 a second: how many tune notes ring at once (mean), how many pairs
//            ring a semitone or two apart (rough), and how much louder it gets than steady
//            play (dB, the 95th percentile of 50 ms loudness).
//   bright   share of the steady mix above 2 kHz.
import { SR, mixdown } from '../audition/synth.mjs';
import { sound, above } from '../audition/scores.mjs';
import { ScorePlayer } from '../../js/core/score.js';
import { SCORES } from '../../js/scores/index.js';
import { ENDINGS } from '../../js/scores/endings.js';
import { way } from '../../js/core/sound.js';
import { writeFileSync, mkdirSync } from 'node:fs';

let seed = 777;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function tape() {
  const T = { clock: 0, notes: [], now: () => T.clock,
    start(n) { T.notes.push(n); },
    release(n, at, fade) { if (at < n.t + n.len) { n.end = Math.min(n.end ?? Infinity, Math.max(at, T.clock + 0.02)); if (fade) n.slow = Math.max(n.slow || 0, fade); } },
    cancel(n) { if (n.t <= T.clock - 0.011) { n.end = Math.min(n.end ?? Infinity, T.clock + 0.09); n.quick = true; } else n.dropped = true; } };
  return T;
}

// Plays [seconds, game sound, options, progress] through a Score, each game sound turned
// into what the Score plays the way the app does it (way() in js/core/sound.js).
export function play(S, events) {
  seed = 777;
  const T = tape(), player = new ScorePlayer(S, T, { endings: ENDINGS, rnd });
  let amb = 0;
  for (const [t, name, o = {}, p] of events) {
    for (; amb < t; amb += 0.25) { T.clock = amb; player.ambient?.(amb + 0.9); }
    T.clock = t; if (p != null) player.progress(p);
    const [kind, opt] = way(name, o);
    player.event(kind || name, opt || {}); player.ambient?.(t + 0.9);
  }
  const end = events.length ? events[events.length - 1][0] + 4 : 0;
  for (; amb < end; amb += 0.25) { T.clock = amb; player.ambient?.(amb + 0.9); }
  return T.notes.filter(n => !n.dropped);
}

const rmsAt = (x, a, b) => { let s = 0; a = Math.max(0, Math.floor(a * SR)); b = Math.min(x.length, Math.floor(b * SR)); for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const p95 = (x, a, b) => { const v = []; for (let t = a; t + 0.05 <= b; t += 0.025) v.push(rmsAt(x, t, t + 0.05)); v.sort((p, q) => p - q); return v[Math.floor(v.length * 0.95)] || 1e-9; };
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
const st = n => 12 * Math.log2(n.f / 440) + 69;

function lead(S) {
  const notes = play(S, [[0.2, 'deal', {}, 0.3], [4, 'card', {}, 0.3]]);
  const n = notes.find(m => m.part === 'lead' && m.t >= 3.9) || notes.find(m => m.part === 'lead');
  if (!n) return { attack: 0, hold: 0 };
  const x = sound({ ...n, end: undefined });
  const env = []; for (let t = 0; t + 0.02 < Math.min(1.5, x.length / SR); t += 0.01) env.push(rmsAt(x, t, t + 0.02));
  const peak = Math.max(...env), at = env.findIndex(v => v >= 0.9 * peak);
  const later = env.slice(60, 90), hold = later.length ? later.reduce((a, b) => a + b, 0) / later.length / peak : 0;
  return { attack: +(at * 0.01).toFixed(2), hold: +hold.toFixed(2), voice: n.voice === 'rec' ? n.opt.bank : n.voice };
}

function idle(S) {
  const ev = [[0.2, 'deal', {}, 0.5]];
  for (let i = 0; i < 8; i++) ev.push([4 + i * 8, 'card', {}, 0.5]);
  const notes = play(S, ev);
  let n = 0, high = 0, energy = 0, span = 0;
  for (let i = 0; i < 7; i++) {
    const a = 4 + i * 8 + 1.5, b = 4 + (i + 1) * 8; span += b - a;
    for (const m of notes) if (m.t >= a && m.t < b) { n++; energy += m.vel * m.vel; if (st(m) >= 72) high++; }
  }
  return { perSec: +(n / span).toFixed(2), high: +(high / Math.max(1, n)).toFixed(2), energy: +(energy / span).toFixed(3) };
}

function steadyAt(S, p) {
  const ev = [[0.2, 'deal', {}, p]];
  for (let i = 0; i < 24; i++) ev.push([2 + i, i % 5 === 4 ? 'home' : 'card', { rank: 1 + i % 13 }, p]);
  return { ev, notes: play(S, ev), seconds: 28 };
}

function measure(S) {
  const L = lead(S), I = idle(S);
  const lo = steadyAt(S, 0.1), hi = steadyAt(S, 0.9);
  const count = r => r.notes.filter(m => m.t > 2 && m.t < 26).length / 24;
  const vel = r => r.notes.filter(m => m.t > 2 && m.t < 26).reduce((a, m) => a + m.vel * m.vel, 0) / 24;
  const steadyMix = mixdown(28, lo.notes.map(n => ({ t: n.t, data: sound(n), pan: n.pan })), S.hall);
  const b2 = above(steadyMix.L, 2000);
  // fast: one second of steady moves, then 5 a second for 4 s, then steady again
  const ev = [[0.2, 'deal', {}, 0.6]]; let t = 2;
  for (let i = 0; i < 6; i++) ev.push([t += 1, 'card', { rank: 3 }, 0.6]);
  const f0 = t + 0.5;
  for (let i = 0; i < 22; i++) ev.push([t += (i % 2 ? 0.16 : 0.22), i % 4 === 3 ? 'home' : 'card', { rank: 1 + i % 13 }, 0.6]);
  const f1 = t + 0.5;
  for (let i = 0; i < 4; i++) ev.push([t += 1, 'card', { rank: 4 }, 0.6]);
  const notes = play(S, ev), mix = mixdown(t + 4, notes.map(n => ({ t: n.t, data: sound(n), pan: n.pan })), S.hall);
  const tune = notes.filter(n => n.part === 'lead' || n.part === (S.crown && S.crown.part));
  const endOf = n => Math.min(n.end ?? Infinity, n.t + n.len);
  let poly = 0, k = 0, rough = 0;
  for (let u = f0; u < f1; u += 0.01) { poly += tune.filter(n => n.t <= u && endOf(n) > u && u - n.t < 1.2).length; k++; }
  for (let i = 0; i < tune.length; i++) for (let j = i + 1; j < tune.length; j++) {
    const a = tune[i], b = tune[j]; if (b.t < f0 || b.t > f1) continue;
    const d = Math.abs(st(a) - st(b)); if (d >= 0.5 && d <= 2.5 && a.t <= b.t && endOf(a) > b.t + 0.15 && b.t - a.t < 0.8) rough++;
  }
  return {
    id: S.id, name: S.name, bpm: S.bpm, swing: S.swing || 0, beats: S.beats || 4, collection: S.collection, game: S.game || '', players: S.players, leadName: S.leadName,
    lead: L, idle: I,
    steady: +count(lo).toFixed(2), build: +(vel(hi) / Math.max(1e-6, vel(lo))).toFixed(2), buildNotes: +(count(hi) / Math.max(1e-6, count(lo))).toFixed(2),
    fast: { poly: +(poly / k).toFixed(2), rough, lift: +(db(p95(mix.L, f0, f1)) - db(p95(mix.L, 2, f0))).toFixed(1) },
    bright: +(b2.hi / b2.all).toFixed(3),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2), out = process.env.OUT || '/tmp/fit';
  mkdirSync(out, { recursive: true });
  const rows = [];
  for (const S of Object.values(SCORES)) {
    if (only.length && !only.includes(S.id)) continue;
    const t0 = Date.now(); const r = measure(S); rows.push(r);
    console.log(`${S.name.padEnd(16)} lead ${r.lead.voice} atk ${r.lead.attack} hold ${r.lead.hold} | idle ${r.idle.perSec}/s high ${r.idle.high} | steady ${r.steady}/s build x${r.build} | fast poly ${r.fast.poly} rough ${r.fast.rough} lift ${r.fast.lift} dB | bright ${r.bright} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  writeFileSync(`${out}/scores${only.length ? '-' + only.join('-') : ''}.json`, JSON.stringify(rows, null, 1));
}
