// node tools/audition/powder/render.mjs OUT bluebird,hush,apres,snowfall meadow|endless|chute
// The drafts (pdrafts.js) play through their own WAY; a Score of the app's own that names game
// 'powder' plays through core/sound.js's way(), as in the app; any other (today's Snowfall) through
// TODAY, the way the app plays Powder now (no speed report, a turn is the tune).
// env BUILT=1 plays the app's own Score of that name; ONLY=part,part mutes the rest; STATS=1 counts
// notes by part; TURN=swing|climb|one sets how turns choose their note; REST seconds (default 10).
// Serve the repo on 8080 first. Renders a made-up Powder run (ride.mjs) through the app's own engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { SESSIONS } from './ride.mjs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'meadow';
mkdirSync(OUT, { recursive: true });
const play = SESSIONS[TAKE]().events.map(([t, name, o, p]) => [+(t + 0.6).toFixed(3), name, o || {}, p]);
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + 10;
  const res = await page.evaluate(async ({ id, play, seconds, turnBy, rest, only, built }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), D = await import('/tools/audition/powder/pdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { SCORES, way } = await import('/js/core/sound.js');
    const draft = !built && D.DRAFTS[id], S0 = draft || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100;
    const today = !draft && S0.game !== 'powder', WAY = draft ? D.WAY : today ? D.TODAY : Object.fromEntries(Object.keys(D.WAY).map(k => [k, o => way(k, o)]));
    if (turnBy) S.turnBy = turnBy;
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q;
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) {
        const [when, name, o, p] = play[i++];
        if (p != null) r.player.progress(p);
        if (name === 'flow') { if (!today) { touched = when; r.player.flow(o.f); } continue; }
        touched = when; r.player.event(...WAY[name](o));
      }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > rest });
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0, sum = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k]; out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, rms: Math.sqrt(sum / L.length), errs: errs.slice(0, 3), counts };
  }, { id, play, seconds, turnBy: process.env.TURN || null, rest: +(process.env.REST || 10), only: process.env.ONLY ? process.env.ONLY.split(',') : null, built: !!process.env.BUILT });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${id}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
