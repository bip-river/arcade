// node tools/browser/overlap.mjs OUT [ids]   (MIX=1 full mix, SAMPLE=1 shorter takes, ROUGH=1 without the fast-play smoothing)
// Then: node tools/audition/overlap-report.mjs OUT   (or tools/audition/overlap-wav.mjs OUT WAVDIR label)
// Renders each Score's tune (lead hook + crown) and touch sounds through the app's own engine
// in headless Chromium, during slow, even, fast and merging tap runs, and logs every note
// start/release/cancel. Writes OUT/<id>-<early|late>.json (log + mono PCM as base64 f32).
import { launch, phone, BASE } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2] || '/tmp/audit'; mkdirSync(OUT, { recursive: true });
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const MIX = !!process.env.MIX;                 // full mix instead of stems
const PHASES = process.env.SAMPLE ? [['A', 6, 0.75], ['B', 10, 0.30], ['C', 16, 0.14], ['D', 6, 0.6]] : [['A', 8, 0.75], ['B', 16, 0.30], ['C', 24, 0.14], ['D', 12, 0.45]];
const ROUGH = !!process.env.ROUGH, PS = process.env.SAMPLE ? [['mid', 0.5], ['late', 0.92]] : [['early', 0.1], ['late', 0.92]];
const plan = []; let t = 0.6; plan.push([t, 'deal']); t += 2.0;
const phaseAt = {};
for (const [name, n, gap] of PHASES) { phaseAt[name] = [t, 0]; for (let i = 0; i < n; i++) { plan.push([+t.toFixed(3), 'card']); t += gap; } phaseAt[name][1] = t; t += 1.5; }
const seconds = t + 4;
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
const ids = await page.evaluate(async () => Object.keys((await import('/js/scores/index.js')).SCORES));
for (const id of ids) {
  if (ONLY && !ONLY.includes(id)) continue;
  for (const [tag, p] of PS) {
    const res = await page.evaluate(async ({ id, plan, seconds, p, MIX, ROUGH }) => {
      globalThis.ARCADE_ROUGH = ROUGH;
      const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js'), rec = await import('/js/core/recordings.js'), { way } = await import('/js/core/sound.js');
      const S = SCORES[id], rate = 44100;
      await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
      const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
      const P = r.player, log = [];
      let cur = null;
      const add0 = P.add.bind(P);
      P.add = function (now, t, part, when, pitch, vel, dur) {
        const prev = cur;
        cur = this.amb ? null : this.touching ? 'touch' : this.leading ? 'lead' : (this.kind === 'place' && !this.answering && S.crown && part === S.crown.part && this.far >= 0.85 && when - t < 0.06) ? 'crown' : (this.kind === 'undo' && part === 'lead') ? 'lead' : null;
        try { return add0(now, t, part, when, pitch, vel, dur); } finally { cur = prev; }
      };
      const sp = r.speaker, start0 = sp.start, rel0 = sp.release, can0 = sp.cancel;
      let idn = 0;
      sp.start = n => {
        if (!MIX && !cur) { n.skip = true; return; }
        n.id = ++idn; n.tag = cur || 'band';
        start0(n);
        if (n.h) log.push({ e: 's', id: n.id, tag: n.tag, part: n.part, t: n.h.t, len: n.h.len, f: n.f, lvl: n.h.level, voice: n.voice });
      };
      sp.release = (n, at, fade, exact) => { if (n.skip || !n.h) return; const before = n.h.end; rel0(n, at, fade, exact); log.push({ e: 'r', id: n.id, at, fade: fade || 0, from: n.h.let?.from, end: n.h.end, natural: before, lvl: n.h.let?.level }); };
      sp.cancel = n => { if (n.skip || !n.h) return; const tt = n.h.t; can0(n); log.push({ e: 'c', id: n.id, now: off.currentTime, t: tt }); };
      const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, frames = new Set();
      for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
      for (const [t] of plan) frames.add(Math.round(at(t) / q));
      let i = 0; const errs = [], taps = [];
      for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
        while (i < plan.length && at(plan[i][0]) <= t + 1e-6) { const [, name, o] = plan[i++]; P.progress(p); taps.push(off.currentTime); P.event(...way(name, o || {})); }
        if (MIX) P.ambient(off.currentTime + 0.9, { rest: false });
      } catch (e) { errs.push(String(e)); } finally { off.resume(); } });
      const buf = await off.startRendering();
      const L = buf.getChannelData(0), R = buf.getChannelData(1), m = new Float32Array(MIX ? 2 * L.length : L.length);
      if (MIX) for (let k = 0; k < L.length; k++) { m[2 * k] = L[k]; m[2 * k + 1] = R[k]; } else for (let k = 0; k < L.length; k++) m[k] = 0.5 * (L[k] + R[k]);
      const bytes = new Uint8Array(m.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
      return { b64: btoa(bin), log, errs, taps, bpm: S.bpm, name: S.name, E: 30 / (S.bpm || 108) };
    }, { id, plan, seconds, p, MIX, ROUGH });
    res.phaseAt = phaseAt; res.id = id; res.p = p;
    writeFileSync(`${OUT}/${id}-${tag}.json`, JSON.stringify(res));
    console.log(id, tag, res.log.length, res.errs.slice(0, 2).join('|'));
  }
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
