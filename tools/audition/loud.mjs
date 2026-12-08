// How loud is each instrument that can carry a Score's tune? Printed as the numbers the
// app keeps, so a swapped lead plays as loud as the one it replaces:
//   each Score's `loud`   its own lead, at the strength it is written at
//   LOUD in voices.js     each instrument a lead can be swapped for, at a written strength of 1
// Loudness here is the level of a note's loudest fifth of a second: for a plucked or struck
// note that is its start, for a held one its steady level, which is roughly how loud each
// seems. Measured on the notes of the Score's first section (for the swappable instruments,
// a spread of notes from D4 to A5).
//   SAMPLES=/tmp/arcade-samples node tools/audition/loud.mjs
import { SR } from './synth.mjs';
import { sound } from './scores.mjs';
import { SCORES } from '../../js/scores/index.js';
import { hz, HELD } from '../../js/core/score.js';
import { INSTRUMENTS } from '../../js/core/instruments.js';
import { LEADS } from '../../js/core/sound.js';
const level = d => {
  const win = Math.floor(0.2 * SR), hop = Math.floor(0.05 * SR), end = Math.min(d.length, Math.floor(1.5 * SR));
  let best = 0;
  for (let a = 0; a + win <= end; a += hop) { let s = 0; for (let i = a; i < a + win; i++) s += d[i] * d[i]; best = Math.max(best, Math.sqrt(s / win)); }
  return best;
};
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const out = {};
for (const S of Object.values(SCORES)) {
  const P = S.parts.lead, pitches = [...new Set(S.sections[0].flatMap(c => c.phrases.flat()))];
  out[S.id] = mean(pitches.map(m => level(sound({ t: 0, f: (S.hz || hz)(m), vel: 0.42 * (P.vel ?? 1), len: P.len ?? HELD, voice: P.voice, opt: P.opt }))));
}
console.log('each Score\'s own lead:  ' + Object.entries(out).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(', '));
const loud = {};
for (const id of Object.keys(INSTRUMENTS)) {
  if (!INSTRUMENTS[id].make) continue;
  loud[id] = mean([62, 67, 71, 74, 78, 81].map(m => level(sound({ t: 0, f: hz(m), vel: 0.42, len: 2.5, voice: id }))));
}
console.log('export const LOUD = { ' + Object.entries(loud).map(([k, v]) => `${k}: ${v.toFixed(4)}`).join(', ') + ' };');
// The other instruments a Score may offer in place of its lead, each as LEADS writes it.
const other = {};
for (const [id, L] of Object.entries(LEADS)) {
  if (INSTRUMENTS[id]) continue;
  const lo = L.part.opt && L.part.opt.bank === 'sax' ? [50, 53, 57, 60, 62, 65] : [62, 67, 71, 74, 78, 81];     // the saxophone's recordings stop at B flat above middle C
  other[id] = mean(lo.map(m => level(sound({ t: 0, f: hz(m), vel: 0.42, len: L.len || 2.5, voice: L.part.voice, opt: L.part.opt }))));
}
console.log('export const LEAD_LOUD = { ' + Object.entries(other).map(([k, v]) => `${k}: ${v.toFixed(4)}`).join(', ') + ' };');
