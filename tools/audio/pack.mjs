// Makes the pack of recordings the app would ship: plays all twelve approved Scores
// (tools/audition/scores.mjs) to find which recordings are used and how much of each,
// then cuts each one to that length, makes it mono, and compresses it (AAC in .m4a).
// Writes <out>/<bank>/<n>.m4a and <out>/manifest.json (each note's real pitch and the
// gain that brings it to a common loudness), and prints the size by instrument.
//   SAMPLES=/tmp/arcade-samples node tools/audio/pack.mjs [out folder] [kbit/s]
// Run tools/audition/fetch-samples.sh first. Nothing here is used by the app yet.
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
const out = process.argv[2] || '/tmp/arcade-audio', rate = process.argv[3] || '72';
process.env.OUT ||= '/tmp/pack-audition';
process.argv.length = 2;                                      // scores.mjs reads its own argument from here: give it none, so it plays them all
await import('../audition/scores.mjs');                       // renders every Score, which marks what is used
const { usage, SAMPLES } = await import('../audition/sampler.mjs');
rmSync(out, { recursive: true, force: true });
const manifest = {}, size = {};
for (const u of usage()) {
  const list = manifest[u.bank] || (manifest[u.bank] = []), n = list.length, len = Math.min(u.used + 0.3, 12);
  mkdirSync(`${out}/${u.bank}`, { recursive: true });
  const file = `${u.bank}/${n}.m4a`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', u.skip.toFixed(4), '-t', len.toFixed(3), '-i', `${SAMPLES}/${u.bank}/${u.file}`, '-ac', '1', '-ar', '44100',
    '-af', `afade=t=out:st=${Math.max(0, len - 0.25).toFixed(3)}:d=0.25`, '-c:a', 'aac', '-b:a', rate + 'k', `${out}/${file}`]);
  list.push({ file, hz: +u.hz.toFixed(2), gain: +(0.1 / u.rms).toFixed(3), seconds: +len.toFixed(2) });
  size[u.bank] = (size[u.bank] || 0) + statSync(`${out}/${file}`).size;
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest));
let total = 0;
for (const [bank, bytes] of Object.entries(size).sort((a, b) => b[1] - a[1])) { total += bytes; console.log(bank.padEnd(11), String(manifest[bank].length).padStart(3), 'notes', (bytes / 1e6).toFixed(2).padStart(6), 'MB'); }
console.log('total'.padEnd(11), String(Object.values(manifest).reduce((a, l) => a + l.length, 0)).padStart(3), 'notes', (total / 1e6).toFixed(2).padStart(6), 'MB at', rate, 'kbit/s');
