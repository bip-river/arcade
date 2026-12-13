// node tools/audition/dominoes/render.mjs OUT app:ivory,island match|loss|fast   (env STATS=1, ONLY=parts; app:ivory = the Score as built,
// a bare ivory/malecon/teahouse = the round 1 drafts, which need their audition recordings fetched and packed first)
// Serve the repo on 8080 first. Renders a made-up Dominoes match through the app's own engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { simulate } from './sim.mjs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'match';
mkdirSync(OUT, { recursive: true });
const PLAYS = {
  match: () => simulate({ seed: 27 }),                  // a whole match to 50, won 57 to 47 (5 hands)
  loss: () => simulate({ seed: 23, from: 1 }),          // the last hand of a match lost 31 to 55
  fast: () => simulate({ seed: 2, fast: true, maxHands: 2 }),
};
const sim = PLAYS[TAKE](); let t = 0.6;
const play = sim.rows.map(([g, name, o, p]) => { t += g; return [+t.toFixed(3), name, o || {}, p]; });
console.log(TAKE, sim.scores.join('-'), play.length, 'events', t.toFixed(0), 's');
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + 10;
  const res = await page.evaluate(async ({ id, play, seconds, only }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/dominoes/ddrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { wayFor, SCORES } = await import('/js/core/sound.js');
    // 'app:ivory' is the Score as built into the app; a bare id a round 1 draft where there is one
    const app = id.startsWith('app:'), key = id.replace('app:', ''), S0 = (!app && DRAFTS[key]) || SCORES[key], S = { ...S0, parts: { ...S0.parts } }, rate = 44100, draft = !app && !!DRAFTS[key];
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    // the drafts' own reading of what the game reports; a Score in the app hears it as the app sends it
    const ROLE = { deal: 'deal', domino: 'place', draw: 'stock', pass: 'flip', hand: 'home', win: 'win', over: 'over' };
    const ev = (name, o) => draft ? [ROLE[name], { ...o, ending: name === 'win' || name === 'over' ? 0 : undefined }] : wayFor(S0, name, name === 'win' || name === 'over' ? { ...o, ending: 0 } : o);
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = 30;
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) { const [when, name, o, p] = play[i++]; touched = when; if (p != null) r.player.progress(p); r.player.event(...ev(name, o)); }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > IDLE });
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0, sum = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k]; out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, rms: Math.sqrt(sum / L.length), errs: errs.slice(0, 3), counts };
  }, { id, play, seconds, only: process.env.ONLY ? process.env.ONLY.split(',') : null });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${id.replace(':', '-')}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
