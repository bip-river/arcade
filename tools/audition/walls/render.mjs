// node tools/audition/walls/render.mjs OUT rosewindow,leadlight,vespers,starfield,=rosewindow run|lost|fast
// (=id: the Score as built in js/scores, not the draft of that name)
// Serve the repo on 8080 first. Plays a made-up Walls run (sim.mjs: a bot on the real rules)
// through the app's own engine in Chromium, each draft in turn. 'starfield' is Walls' Score
// today, heard with what Walls reports today (bounces silent, no wall sound but a select).
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { play } from './sim.mjs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'run';
mkdirSync(OUT, { recursive: true });
const RUNS = {
  run: () => play({ seed: 23 }),
  lost: () => play({ seed: 22, from: 4, careless: 0.7 }),
  fast: () => play({ seed: 3, boards: 2, from: 2, careless: 0.3, think: [0.7, 1] }),
};
const run = RUNS[TAKE](), events = run.events;
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = events.at(-1)[0] + (run.lost ? 10 : 6);
  const res = await page.evaluate(async ({ id, events, seconds, only, ending }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/walls/wdrafts.js?' + Date.now()), { WAY } = await import('/tools/audition/walls/sim.mjs?' + Date.now()), rec = await import('/js/core/recordings.js'), { SCORES } = await import('/js/core/sound.js');
    const OLD = { deal: o => ['deal', o], grow: () => ['flip', {}], set: () => ['place', {}], bounce: () => null, fence: o => ['home', { peal: Math.max(2, Math.min(8, Math.round(o.n / 5))) }], crack: () => ['invalid', {}], cleared: () => ['home', { peal: 8 }], board: () => null, over: o => ['over', o], win: o => ['win', o] };
    const built = id.startsWith('='), S0 = built ? SCORES[id.slice(1)] : DRAFTS[id] || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100, way = (!built && DRAFTS[id]) || S0.game === 'walls' ? WAY : OLD;
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = S.rest ?? 10;
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of events) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < events.length && at(events[i][0]) <= t + 1e-6) { let [when, name, o, p] = events[i++]; if (name === 'over' && ending) name = ending; touched = when; if (p != null) r.player.progress(p); const w = way[name](o); if (w) r.player.event(...w); }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > IDLE });
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0, sum = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k]; out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, rms: Math.sqrt(sum / L.length), errs: errs.slice(0, 3), counts };
  }, { id, events, seconds, only: process.env.ONLY ? process.env.ONLY.split(',') : null, ending: process.env.ENDING || null });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${id.replace('=', 'built-')}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(4), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '');
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
