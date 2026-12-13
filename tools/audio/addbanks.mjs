// Adds new banks of recordings to audio/ without repacking the rest (for drafts):
//   SAMPLES=/tmp/arcade-samples node tools/audio/addbanks.mjs marimba handchimes ...
// Each note is kept whole (up to SECS seconds), made mono, AAC. The full pack.mjs run
// later trims them to what the Scores use.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { bank, SAMPLES } from '../audition/sampler.mjs';
const out = new URL('../../audio/', import.meta.url).pathname, SECS = +(process.env.SECS || 6);
const manifest = JSON.parse(readFileSync(out + 'manifest.json', 'utf8'));
for (const name of process.argv.slice(2)) {
  rmSync(out + name, { recursive: true, force: true }); mkdirSync(out + name, { recursive: true });
  const notes = bank(name), drum = notes.every(n => /^drum/.test(n.file));
  if (drum) notes.sort((a, b) => (a.file < b.file ? -1 : 1));
  manifest.banks[name] = notes.map((u, n) => {
    const len = Math.min(u.seconds, SECS), file = `${name}/${n}.m4a`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', u.skip.toFixed(4), '-t', len.toFixed(3), '-i', `${SAMPLES}/${name}/${u.file}`, '-ac', '1', '-ar', '44100',
      '-af', `afade=t=out:st=${Math.max(0, len - 0.25).toFixed(3)}:d=0.25`, '-c:a', 'aac', '-b:a', '72k', out + file]);
    console.log(name, u.file, u.f.toFixed(1), 'Hz', len.toFixed(2), 's');
    return { file, hz: +u.f.toFixed(2), gain: +(0.1 / u.rms).toFixed(3), seconds: +len.toFixed(2) };
  });
}
writeFileSync(out + 'manifest.json', JSON.stringify(manifest));
