// node tools/audition/mahjong/render.mjs OUT pavilion,moongate careful|stuck|fast   (env STATS=1; ids from jdrafts, or app:<id> for the app's own Score)
// Serve the repo on 8080 first. Renders a made-up Mahjong game (84 tiles, 42 pairs) through the app's own engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'careful';
mkdirSync(OUT, { recursive: true });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pan = () => +(rnd() * 2 - 1).toFixed(2);
const kind = () => { const r = rnd(); return r < 0.78 ? Math.floor(rnd() * 27) : r < 0.95 ? 27 + Math.floor(rnd() * 7) : 34 + Math.floor(rnd() * 2); };
// [gap seconds, name, options, progress]
function game(pairs, look, pick, endAt) {
  const l = [[0, 'deal']]; let layers = 0;
  for (let n = 1; n <= pairs; n++) {
    const k = kind(), a = pan(), z = Math.max(0, 3 - Math.floor(n / pairs * 4));
    if (rnd() < 0.15) l.push([look[0] + rnd() * look[1], 'select', { kind: kind(), pan: pan() }]);     // a tile picked, then thought better of
    l.push([l.length > 1 && l.at(-1)[1] === 'select' ? 1 + rnd() * 2 : look[0] + rnd() * look[1], 'select', { kind: k, pan: a }]);
    const o = { kind: k, pan: Math.max(-1, Math.min(1, a + (rnd() - 0.5) * 0.8)), z };
    if (k >= 34) o.bell = true;
    if ((n === Math.round(pairs * 0.3) || n === Math.round(pairs * 0.62) || n === Math.round(pairs * 0.85)) && n < pairs) o.layer = ++layers;
    l.push([pick[0] + rnd() * pick[1], 'match', o, n / 42]);
    if (rnd() < 0.04) l.push([2.5, 'undo', {}, (n - 1) / 42], [2 + rnd() * 3, 'select', { kind: k, pan: a }], [0.8, 'match', o, n / 42]);
    if (endAt && n >= endAt) { l.push([2.4, 'over', {}]); return l; }
  }
  l.push([0.5, 'win', { delay: 0.15 }]); return l;
}
const PLAYS = {
  careful: () => game(42, [2, 6], [0.6, 0.8]),
  stuck: () => { seed = 21; return game(42, [2, 5], [0.6, 0.8], 27); },
  fast: () => { seed = 3; return game(24, [0.5, 0.6], [0.3, 0.25]); },
};
const raw = PLAYS[TAKE](); let t = 0.6; const play = raw.map(([g, name, o, p]) => { t += g; return [+t.toFixed(3), name, o || {}, p]; });
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + (TAKE === 'stuck' ? 9 : 12);
  const res = await page.evaluate(async ({ id, play, seconds, only }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/mahjong/jdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { way, SCORES } = await import('/js/core/sound.js');
    const S0 = id.startsWith('app:') ? SCORES[id.slice(4)] : DRAFTS[id] || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100;
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = 60;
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
  const name = `${OUT}/${id.replace(':', '-')}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
