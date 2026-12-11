// node render.mjs OUT draftA,draftB journey|long|loss|fast   (env ONLY=lead,violin or MUTE=..., STATS=1)
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'journey';
mkdirSync(OUT, { recursive: true });
const steps = list => { const out = []; let t = 0.6; for (const [gap, name, o] of list) { t += gap; out.push([+t.toFixed(3), name, o || {}]); } return out; };
function game(N, think, seed = 7) { const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [[0, 'deal']]; let home = 0;
  for (let i = 0; i < N; i++) { const r = rnd(); if (think && i === Math.floor(N * think[0])) list.push([think[1], 'card']);
    if (r < 0.5) { list.push([0.7 + rnd() * 0.6, 'card']); if (rnd() < 0.25) list.push([0.15, 'flip']); } else if (r < 0.72) list.push([0.8 + rnd() * 0.4, 'home', { rank: 1 + (home++ % 13) }]); else if (r < 0.93) list.push([0.6 + rnd() * 0.4, 'draw']); else list.push([1.5 + rnd() * 2, 'card']); }
  return list; }
const fly = l => { for (let k = 0; k < 8; k++) l.push([0.25, 'home', { rank: 6 + k }]); l.push([1, 'win']); return l; };
const PLAYS = {
  journey: () => steps(fly(game(62, [0.55, 9], 11))),
  long: () => steps(fly(game(170, [0.5, 14], 7))),
  loss: () => steps([...game(26, null, 5), [1.2, 'card'], [2.5, 'over']]),
  fast: () => steps([[0, 'deal'], [1.5, 'card'], [0.25, 'card'], [0.1, 'flip'], [0.2, 'card'], [0.3, 'card'], [0.22, 'home', { rank: 1 }], [0.3, 'card'], [0.1, 'flip'], [0.25, 'draw'], [0.2, 'draw'], [0.2, 'draw'], [0.25, 'card'], [0.3, 'home', { rank: 2 }], [0.35, 'home', { rank: 3 }], [0.3, 'card'], [0.2, 'card'], [0.1, 'flip'], [0.6, 'home', { rank: 2 }], [0.7, 'home', { rank: 3 }], [0.6, 'home', { rank: 4 }], [0.25, 'card'], [0.25, 'card'], [0.25, 'card'], [0.25, 'card'], [0.1, 'flip'], [1.2, 'card'], [0.9, 'card'], [0.4, 'invalid'], [0.3, 'card'], [0.2, 'undo'], [0.3, 'card'], [0.25, 'card'], [0.5, 'home', { rank: 5 }], [0.2, 'home', { rank: 6 }], [0.2, 'home', { rank: 7 }], [0.2, 'home', { rank: 8 }], [0.2, 'home', { rank: 9 }], [0.2, 'home', { rank: 10 }], [1.0, 'win']]),
};
const play = PLAYS[TAKE](), to = TAKE === 'loss' ? 0.5 : 1, ending = TAKE === 'loss' || TAKE === 'journey' || TAKE === 'long' || TAKE === 'fast' ? 0 : undefined;
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play[play.length - 1][0] + (TAKE === 'loss' ? 14 : 22);
  const res = await page.evaluate(async ({ id, play, seconds, to, ending, only, mute, from }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/heart/hdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { way } = await import('/js/core/sound.js');
    const S0 = DRAFTS[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100;
    for (const p of Object.keys(S.parts)) if ((only && !only.includes(p)) || (mute && mute.includes(p))) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; return st(n); };
    const last = play[play.length - 1][0], q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = S.rest ?? 12;
    let touched = 0, i = 0, wasSec = 0; const frames = new Set(), errs = [], marks = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) { const [when, name, o] = play[i++]; touched = when; r.player.progress(Math.min(1, from + (to - from) * when / last)); const w = way(name, o); if ((name === 'win' || name === 'over') && ending != null) w[1] = { ...(w[1] || {}), ending }; r.player.event(...w); }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > IDLE }); if (r.player.sec !== wasSec) { wasSec = r.player.sec; marks.push([wasSec, +off.currentTime.toFixed(1)]); }
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, errs: errs.slice(0, 3), counts, marks, end: last };
  }, { id, play, seconds, to, ending, only: process.env.ONLY ? process.env.ONLY.split(',') : null, mute: process.env.MUTE ? process.env.MUTE.split(',') : null, from: +(process.env.FROM || 0) });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${id}-${TAKE}${process.env.TAG || ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(name, seconds.toFixed(1) + ' s', 'peak', res.peak.toFixed(2), res.errs.join(' | '), process.env.STATS ? JSON.stringify(res.counts) : '', 'marks', JSON.stringify(res.marks), 'end', res.end);
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
