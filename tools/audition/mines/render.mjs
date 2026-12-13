// node tools/audition/mines/render.mjs OUT walnut,lamplight careful|loss|fast   (env STATS=1, CABINET=1 to render the old Score)
// Serve the repo on 8080 first. Renders a made-up Mines game through the app's own engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'careful';
mkdirSync(OUT, { recursive: true });
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pan = () => +(rnd() * 2 - 1).toFixed(2), N = () => { const r = rnd(); return r < 0.45 ? 1 : r < 0.75 ? 2 : r < 0.9 ? 3 : r < 0.97 ? 4 : 5; };
// [gap seconds, name, options]; progress is worked out from squares opened
function careful(safe, think, endWith) {
  const l = [[0, 'deal'], [2.2, 'clear', { n: 34, pan: 0 }]]; let open = 34;
  while (open < safe) {
    const r = rnd();
    if (r < 0.3) l.push([think[0] + rnd() * think[1], 'dig', { num: N(), pan: pan() }]), open++;
    else if (r < 0.5) { const p = pan(); l.push([1 + rnd() * 3, 'flag', { pan: p }]); if (rnd() < 0.5) for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) l.push([0.35 + rnd() * 0.3, 'dig', { num: N(), pan: p + (rnd() - 0.5) * 0.2 }]), open++; }
    else if (r < 0.62) { const n = 6 + Math.floor(rnd() * 20); l.push([1.5 + rnd() * 4, 'clear', { n, pan: pan() }]); open += n; }
    else if (r < 0.66) l.push([0.6, 'flag', { pan: pan(), un: true }]);
    else { const p = pan(); for (let k = 0; k < 3 + Math.floor(rnd() * 4); k++) l.push([k ? 0.3 + rnd() * 0.35 : 2 + rnd() * 6, 'dig', { num: N(), pan: p + (rnd() - 0.5) * 0.3 }]), open++; }
    l.at(-1)[3] = Math.min(1, open / safe);
    if (endWith === 'boom' && open > safe * 0.3) { l.push([5, 'boom', { pan: pan() }]); return l; }
  }
  l.push([0.4, 'win', { delay: 0.15 }]); return l;
}
const PLAYS = {
  careful: () => careful(150, [2, 6]),
  long: () => careful(216, [2, 7]),
  loss: () => careful(216, [2, 5], 'boom'),
  fast: () => { seed = 3; const l = [[0, 'deal'], [1.2, 'clear', { n: 20, pan: -0.3 }]]; let open = 20; for (let i = 0; i < 44; i++) { const r = rnd(); if (r < 0.6) l.push([0.22 + rnd() * 0.2, 'dig', { num: N(), pan: pan() }]), open++; else if (r < 0.8) l.push([0.3, 'flag', { pan: pan() }]); else { const n = 6 + Math.floor(rnd() * 8); l.push([0.4, 'clear', { n, pan: pan() }]); open += n; } l.at(-1)[3] = Math.min(1, open / 71); } l.push([0.3, 'win', { delay: 0.15 }]); return l; },
};
const raw = PLAYS[TAKE](); let t = 0.6; const play = raw.map(([g, name, o, p]) => { t += g; return [+t.toFixed(3), name, o || {}, p]; });
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + (TAKE === 'loss' ? 9 : 12);
  const res = await page.evaluate(async ({ id, play, seconds, only }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/mines/mdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { way, SCORES } = await import('/js/core/sound.js');
    const S0 = DRAFTS[id] || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100;
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = S.rest ?? 30;
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) { const [when, name, o, p] = play[i++]; touched = when; if (p != null) r.player.progress(p); r.player.event(...way(name, o)); }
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
  const name = `${OUT}/${id}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
