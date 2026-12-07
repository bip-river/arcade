// The Scores as they are now beside an earlier release, each played by its own engine.
// First used for 0.10.0 against 0.9.0 (fast play, and how the music builds); the figures
// in the project handoff come from here.
//
//   git worktree add /tmp/arcade-was <commit or tag>          a checkout of the earlier release
//   node tools/audition/versus.mjs /tmp/arcade-was cut [ids]   notes cut short in a run of quick moves
//   node tools/audition/versus.mjs /tmp/arcade-was build [ids] loudness and instruments through a whole game, and peaks
//   node tools/audition/versus.mjs /tmp/arcade-was fast [ids]  records "Fast play <Name> - before then after.m4a" into $OUT
//   git worktree remove /tmp/arcade-was --force               before committing anything
//
// ids are Score ids separated by commas (overture,neon); all Scores both releases have, if
// none are given. The earlier release must have tools/audition/scores.mjs exporting perform,
// mix and save (0.9.0 and later). `build` and `fast` need the recordings: fetch-samples.sh.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as now from './scores.mjs';
import { SCORES as NEW } from '../../js/scores/index.js';

const [, , where, what, ids] = process.argv;
if (!where || !['cut', 'build', 'fast'].includes(what)) { console.log('usage: node tools/audition/versus.mjs <earlier checkout> cut|build|fast [ids]'); process.exit(1); }
const old = resolve(where), was = await import(old + '/tools/audition/scores.mjs'), { SCORES: OLD } = await import(old + '/js/scores/index.js');
const both = (ids ? ids.split(',') : Object.keys(NEW)).filter(id => NEW[id] && OLD[id]);
const SR = 44100;

// A note counts as cut short if it was ended before six tenths of its length and either
// within 0.3 s of starting or with a fade under 0.2 s. (A one-voice part handing over from
// note to note is counted too when its own fade is not passed on: Neon's bass.)
if (what === 'cut') {
  const { ev } = now.fastSession();
  const tally = notes => {
    let early = 0, cut = 0;
    for (const n of notes) { if (n.end == null) continue; const fade = n.quick ? 0.09 : Math.max(n.slow || 0, 0.15); if ((n.end - n.t) / n.len < 0.6) { early++; if (n.end - n.t < 0.3 || fade < 0.2) cut++; } }
    return `${String(notes.length).padStart(4)} notes, ${String(early).padStart(3)} ended early, ${String(cut).padStart(3)} cut short`;
  };
  for (const id of both) console.log(id.padEnd(10), 'then:', tally(was.perform(OLD[id], ev)), '| now:', tally(now.perform(NEW[id], ev)));
}

// What Klondike reported to the music in the earlier release: cards home alone until 0.10.0.
const reported = lib => /\n  progress\(\)/.test(readFileSync((lib === was ? old : resolve(new URL('../..', import.meta.url).pathname)) + '/js/games/klondike.js', 'utf8')) ? now.klondikeNow : now.klondikeWas;

if (what === 'build') {
  const row = (lib, S) => {
    const { ev, seconds } = now.wholeGame(reported(lib)), notes = lib.perform(S, ev), L = lib.mix(S, notes, seconds).out.L, sixth = seconds / 6, out = [];
    let peak = 0, over = 0;
    for (let i = 0; i < L.length; i++) { const v = Math.abs(L[i]) * S.gain; if (v > peak) peak = v; if (v > 0.71) over++; }
    for (let k = 0; k < 6; k++) {
      let e = 0; const a = Math.floor(k * sixth * SR), b = Math.floor((k + 1) * sixth * SR);
      for (let i = a; i < b; i++) e += L[i] * L[i];
      out.push(`${(20 * Math.log10(Math.sqrt(e / (b - a)) * S.gain / 0.07)).toFixed(1).padStart(5)} dB ${String(new Set(notes.filter(x => x.t >= k * sixth && x.t < (k + 1) * sixth).map(x => x.part)).size).padStart(2)}`);
    }
    return `${out.join(' | ')} | peak ${peak.toFixed(2)}, ${(over / SR * 1000).toFixed(0)} ms above 0.71`;
  };
  console.log('each sixth of a Klondike-shaped game: loudness (0 dB is where the single instruments sit) and instruments playing');
  for (const id of both) { console.log(id.padEnd(10), 'then:', row(was, OLD[id])); console.log(''.padEnd(10), 'now: ', row(now, NEW[id])); }
}

if (what === 'fast') {
  const { ev, seconds } = now.fastSession();
  for (const id of both) {
    const a = was.mix(OLD[id], was.perform(OLD[id], ev), seconds).out, b = now.mix(NEW[id], now.perform(NEW[id], ev), seconds).out;
    const L = new Float32Array(a.L.length + SR + b.L.length), R = new Float32Array(L.length);
    for (let i = 0; i < a.L.length; i++) { L[i] = a.L[i] * OLD[id].gain; R[i] = a.R[i] * OLD[id].gain; }
    for (let i = 0; i < b.L.length; i++) { L[a.L.length + SR + i] = b.L[i] * NEW[id].gain; R[a.L.length + SR + i] = b.R[i] * NEW[id].gain; }
    console.log(`${NEW[id].name}: the earlier release from 0:00, the present one from ${((a.L.length + SR) / SR).toFixed(0)} s;`, now.save({ L, R }, 1, `Fast play ${NEW[id].name} - before then after`));
  }
}
