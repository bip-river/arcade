// Recordings of the close calls: for each game, about 20 seconds of that game's own
// rhythm of moves played into the last Score kept on its shortlist, then into the first
// left off (or the ones added and taken off by hand), then the calm contrast if it has one.
//   SAMPLES=/tmp/arcade-samples OUT=/tmp/fit node tools/fit/clips.mjs [game ...]
// Writes "$OUT/clips/<Game> - A vs B.m4a" and $OUT/clips.json (which file holds what).
import { mixdown, writeWav } from '../audition/synth.mjs';
import { sound } from '../audition/scores.mjs';
import { SCORES } from '../../js/scores/index.js';
import { GAMES, stretch } from './games.mjs';
import { play } from './measure.mjs';
import { grid, JUDGMENT } from './rate.mjs';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = process.env.OUT || '/tmp/fit', dir = `${OUT}/clips`, SEG = 20;
mkdirSync(dir, { recursive: true });
const G = grid(), only = process.argv.slice(2), made = {};
for (const g of Object.keys(GAMES)) {
  if (only.length && !only.includes(g)) continue;
  const x = G[g], J = JUDGMENT[g];
  const pair = J ? [J.add[0][0], J.drop[0][0]] : [x.edgeIn, x.edgeOut];
  const ids = [...pair, ...(x.contrast && !pair.includes(x.contrast) ? [x.contrast] : [])].filter(Boolean);
  const ev = stretch(g, SEG), L = [], R = [];
  for (const id of ids) {
    const S = SCORES[id], notes = play(S, ev);
    const m = mixdown(SEG + 3, notes.filter(n => n.t < SEG + 0.5).map(n => ({ t: n.t, data: sound(n), pan: n.pan })), S.hall);
    // a gentle fade over the last two seconds, then half a second of quiet
    const n = m.L.length, f = 2 * 44100;
    for (let i = 0; i < n; i++) { const k = i > n - f ? (n - i) / f : 1; L.push(m.L[i] * S.gain * k); R.push(m.R[i] * S.gain * k); }
    for (let i = 0; i < 22050; i++) { L.push(0); R.push(0); }
  }
  const name = `${GAMES[g].name.replace(/[’']/g, '')} - ${ids.map(id => SCORES[id].name).join(' then ')}`;
  writeWav(`${dir}/${name}.wav`, { L: Float32Array.from(L), R: Float32Array.from(R) }, 1);
  execSync(`ffmpeg -y -loglevel error -i "${dir}/${name}.wav" -c:a aac -b:a 128k "${dir}/${name}.m4a" && rm "${dir}/${name}.wav"`);
  made[g] = { file: `${name}.m4a`, ids, seg: SEG + 3.5 };
  console.log(name);
}
writeFileSync(`${OUT}/clips${only.length ? '-part' : ''}.json`, JSON.stringify(made, null, 1));
