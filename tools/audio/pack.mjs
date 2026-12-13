// Makes the recordings the app ships (audio/): works out which recorded notes the
// Scores can ever ask for and how much of each, then cuts each one to that length, makes
// it mono, and compresses it (AAC in .m4a).
//
// "Can ever ask for" is found by playing each Score (js/scores/, through the app's own
// engine) for several long made-up games that visit every section, with wins and losses,
// and noting each recorded note used. The audition tool's sampler does the choosing, from
// the full set of recordings fetched by tools/audition/fetch-samples.sh, so the app's
// nearest recorded note is the same one the auditions used.
//
// Writes audio/<bank>/<n>.m4a (in order of pitch; drums in name order) and
// audio/manifest.json: { pack, banks: { name: [{ file, hz, gain, seconds }] } }, where gain
// brings every note to a common loudness. Prints the size by instrument.
//   SAMPLES=/tmp/arcade-samples node tools/audio/pack.mjs [out folder] [kbit/s]
// ADD=marimba,handchimes,... packs only those banks (for the Scores that use them) and keeps
// every other bank in audio/ as it is: for a new Score, without every library on hand.
// When the recordings change, raise PACK here and AUDIO in sw.js together (a test checks).
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { perform, sound } from '../audition/scores.mjs';
import { usage, bank, SAMPLES } from '../audition/sampler.mjs';
import { SCORES } from '../../js/scores/index.js';
import { RECORDED } from '../../js/core/recordings.js';
import { LEADS, dress } from '../../js/core/sound.js';

export const PACK = 10;
const out = process.argv[2] || fileURLToPath(new URL('../../audio', import.meta.url)), rate = process.argv[3] || '72';

// Long made-up games: every section, every chord, every kind of move, both endings.
let seed = 20261206;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function game(n, ending) {
  const ev = [[0.4, 'deal', 0, 0]];
  let t = 0.4;
  for (let i = 0; i < n; i++) {
    const r = rnd(), kind = r < 0.5 ? 'place' : r < 0.68 ? 'home' : r < 0.82 ? 'stock' : r < 0.9 ? 'flip' : r < 0.95 ? 'invalid' : 'undo';
    t += kind === 'flip' ? 0.15 : 0.5 + rnd() * 2.6;            // slow moves too, so held notes are needed at full length
    ev.push([t, kind, 1 + Math.floor(rnd() * 13), Math.min(1, i / n * 1.1)]);
  }
  ev.push([t + 4.5, ending, 0, 1]);
  return ev;
}
function reported(kind) {
  const d = 1 + Math.floor(rnd() * 9), r = rnd(), o = { d, num: d - 1, pan: rnd() * 2 - 1 };
  if (kind === 'place' || kind === 'home') {
    if (r < 0.1) o.clash = true;
    else if (r < 0.3) o.kinds = [['row', 'col', 'box'][Math.floor(rnd() * 3)], ...(r < 0.18 ? ['box', 'col'] : [])];
    if (kind === 'home') o.nine = d;
  }
  if (kind === 'flip') { if (r < 0.5) o.pencil = true; else if (r < 0.65) o.fill = true; else if (r < 0.8) o.hint = true; }
  return o;
}
let notes = 0;
const ADD = process.env.ADD ? process.env.ADD.split(',') : null;
for (const S of Object.values(SCORES)) {
  if (!Object.values(S.parts).some(P => RECORDED.has(P.voice))) continue;
  if (ADD && !Object.values(S.parts).some(P => RECORDED.has(P.voice) && ADD.includes(P.opt.bank))) continue;
  const games = [[420, 'win'], [420, 'over'], [260, 'win']].map(([n, ending]) => game(n, ending));
  // a Score whose pitch follows what the game reports (a Sudoku digit, a Mines number) gets games
  // that report it, so every note it can play is heard: digits and numbers, finished groups,
  // clashes, pencil notes, Fill notes and hints
  if (S.pitchBy) for (const n of [420, 260]) games.push(game(n, 'win').map(e => [...e, undefined, reported(e[1])]));
  // every ending, in every section it can be heard in
  for (let which = 0; which < 5; which++) for (const p of [0.1, 0.5, 0.95]) for (const kind of ['win', 'over']) games.push([[0.4, 'deal', 0, p], [2, 'place', 0, p], [3, 'place', 0, p], [4, 'stock', 0, p], [5, 'place', 0, p], [7, kind, 0, p, which]]);
  for (const ev of games) for (const note of perform(S, ev)) if (RECORDED.has(note.voice)) { sound({ ...note, end: undefined }); notes++; }      // working the note out marks the recording it came from
  // and with each of the other leads it offers that is a recording (a saxophone an octave down, a section of violins)
  for (const v of S.leads || []) if (RECORDED.has(LEADS[v].part.voice)) for (const ev of games.slice(0, 2)) for (const note of perform(dress(S, v), ev)) if (note.part === 'lead') { sound({ ...note, end: undefined }); notes++; }
}

if (!ADD) rmSync(out, { recursive: true, force: true });
const manifest = ADD ? JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8')) : { pack: PACK, banks: {} }, size = {}, used = usage().filter(u => !ADD || ADD.includes(u.bank));
manifest.pack = PACK;
// banks struck by number (a part with voice 'hit'): every stroke must be played, or the numbers shift
const struckBanks = new Set(Object.values(SCORES).flatMap(S => Object.values(S.parts)).filter(P => P.voice === 'hit').map(P => P.opt.bank));
for (const name of [...new Set(used.map(u => u.bank))].sort()) {
  const drum = bank(name).every(n => /^drum/.test(n.file));
  const list = used.filter(u => u.bank === name).sort((a, b) => (drum ? (a.file < b.file ? -1 : 1) : a.hz - b.hz));
  if (drum && list.length !== readdirSync(`${SAMPLES}/${name}`).filter(f => f.endsWith('.wav')).length && struckBanks.has(name)) throw new Error(`${name}: a drum stroke was never played, so the numbering in the Scores would be off`);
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
let total = 0, secs = 0;
for (const [name, bytes] of Object.entries(size).sort((a, b) => b[1] - a[1])) {
  const s = manifest.banks[name].reduce((a, n) => a + n.seconds, 0); total += bytes; secs += s;
  console.log(name.padEnd(11), String(manifest.banks[name].length).padStart(3), 'notes', s.toFixed(0).padStart(5), 's', (bytes / 1e6).toFixed(2).padStart(6), 'MB');
}
console.log('total'.padEnd(11), String(Object.values(manifest.banks).reduce((a, l) => a + l.length, 0)).padStart(3), 'notes', secs.toFixed(0).padStart(5), 's', (total / 1e6).toFixed(2).padStart(6), 'MB at', rate, 'kbit/s;', notes, 'recorded notes played to find them');
