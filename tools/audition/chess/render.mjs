// node tools/audition/chess/render.mjs OUT study,court,vigil,invention won|lost|friends
// (the drafts in cdrafts.js; any other id is an app Score, played through core/sound.js's way(), as in the app)
// env: BUILT=1 plays the app's own Score of that name; ONLY=part,part mutes the rest; STATS=1 counts notes by part;
// SET=key:value,key:value overrides a draft's choices (voiceBy, pitchBy, takeBy, checkBy, journey, pickBy); REST seconds (60)
// Serve the repo on 8080 first. Renders a made-up Chess session (play.mjs) through the app's own engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { SESSIONS } from './play.mjs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'won';
mkdirSync(OUT, { recursive: true });
let t = 0.6; const play = SESSIONS[TAKE]().map(([g, name, o, p]) => { t += g; return [+t.toFixed(3), name, o || {}, p]; });
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + 10;
  const res = await page.evaluate(async ({ id, play, seconds, set, rest, only, built }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), D = await import('/tools/audition/chess/cdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { SCORES, way } = await import('/js/core/sound.js');
    const draft = !built && D.DRAFTS[id], S0 = draft || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, WAY = draft ? D.WAY : Object.fromEntries(Object.keys(D.WAY).map(k => [k, o => way(k, o)])), rate = 44100;
    for (const [k, v] of set) { S[k] = v; if (k === 'journey') S.amb = D.ambFor(v, { level: S.amb.level ?? 1 }); }
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = rest;
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) { const [when, name, o, p] = play[i++]; touched = when; if (p != null) r.player.progress(p); r.player.event(...WAY[name](o)); }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > IDLE });
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0, sum = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k]; out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, rms: Math.sqrt(sum / L.length), errs: errs.slice(0, 3), counts };
  }, { id, play, seconds, set: (process.env.SET || '').split(',').filter(Boolean).map(kv => kv.split(':')), rest: +(process.env.REST || 60), only: process.env.ONLY ? process.env.ONLY.split(',') : null, built: !!process.env.BUILT });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${id}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
