// Packs the new recordings the Walls drafts use into audio/ (as tools/audio/pack.mjs does with
// ADD=, but finding the notes by playing the drafts, which are not in SCORES), so the drafts
// can be heard in the browser and on the options page. Other banks in audio/ are kept.
//   SAMPLES=/tmp/arcade-samples node tools/audition/walls/pack-drafts.mjs wineglass,bowedvibes,...
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tape, sound } from '../scores.mjs';
import { usage, bank, SAMPLES } from '../sampler.mjs';
import { ScorePlayer } from '../../../js/core/score.js';
import { RECORDED } from '../../../js/core/recordings.js';
import { ENDINGS } from '../../../js/scores/endings.js';
import { DRAFTS } from './wdrafts.js';
import { play, WAY } from './sim.mjs';

const ADD = (process.argv[2] || 'wineglass,bowedvibes,belltree,psaltery,bowpsaltery,marktree').split(',');
const out = fileURLToPath(new URL('../../../audio', import.meta.url)), rate = '72';
let notes = 0;
const runs = [play({ seed: 23 }), play({ seed: 22, from: 4, careless: 0.7 }), play({ seed: 3, boards: 2, from: 2, careless: 0.3, think: [0.7, 1] }), play({ seed: 11 }), play({ seed: 29, boards: 6 })];
for (const S of Object.values(DRAFTS)) for (const run of runs) for (const ending of ['over', 'win']) {
  const T = tape(), player = new ScorePlayer(S, T, { endings: ENDINGS, rnd: Math.random });
  let amb = 0;
  const evs = run.events.map(e => (e[1] === 'over' ? [e[0], ending, e[2], e[3]] : e));
  for (const [t, name, o, p] of evs) {
    for (; amb < t; amb += 0.25) { T.clock = amb; player.ambient(amb + 0.9); }
    T.clock = t; player.progress(p); player.event(...WAY[name](o)); player.ambient(t + 0.9);
  }
  for (const n of T.notes) if (!n.dropped && RECORDED.has(n.voice) && ADD.includes(n.opt.bank)) { sound({ ...n, end: undefined }); notes++; }
}
const manifest = JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8')), used = usage().filter(u => ADD.includes(u.bank)), size = {};
for (const name of [...new Set(used.map(u => u.bank))].sort()) {
  const drum = bank(name).every(n => /^drum/.test(n.file));
  // a struck bank keeps every stroke, so the numbers the Scores use stay the same
  const list = drum ? bank(name).map(n => used.find(u => u.file === n.file) || { bank: name, file: n.file, hz: n.f, rms: n.rms, skip: n.skip, used: Math.min(4, n.seconds) }).sort((a, b) => (a.file < b.file ? -1 : 1)) : used.filter(u => u.bank === name).sort((a, b) => a.hz - b.hz);
  mkdirSync(`${out}/${name}`, { recursive: true });
  manifest.banks[name] = list.map((u, n) => {
    const len = Math.min(u.used + 0.3, 12), file = `${name}/${n}.m4a`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', u.skip.toFixed(4), '-t', len.toFixed(3), '-i', `${SAMPLES}/${name}/${u.file}`, '-ac', '1', '-ar', '44100',
      '-af', `afade=t=out:st=${Math.max(0, len - 0.25).toFixed(3)}:d=0.25`, '-c:a', 'aac', '-b:a', rate + 'k', `${out}/${file}`]);
    size[name] = (size[name] || 0) + statSync(`${out}/${file}`).size;
    return { file, hz: +u.hz.toFixed(2), gain: +(0.1 / u.rms).toFixed(3), seconds: +len.toFixed(2) };
  });
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest));
for (const [name, bytes] of Object.entries(size)) console.log(name.padEnd(12), String(manifest.banks[name].length).padStart(3), 'notes', (bytes / 1e6).toFixed(2), 'MB');
console.log(notes, 'notes played');
