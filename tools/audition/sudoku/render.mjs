// node tools/audition/sudoku/render.mjs OUT blueglaze,stillpoint careful|fast   (ids from sdrafts or SCORES; app-<id> takes the one in the app)
// Needs the draft banks first: SAMPLES=/tmp/arcade-samples tools/audition/fetch-samples.sh && node tools/audio/addbanks.mjs dantranh pluckpsaltery bowpsaltery vibesbow wineglass (do not commit them; packed at build)
// Serve the repo on 8080 first. Plays a real puzzle from the bank, solved in the order a
// person finds the digits (the Hint solver's order), with thinking pauses, quick runs, pencil
// notes, one clash taken back, a hint and Fill notes, through the app's own Score engine.
import { launch, phone, BASE } from '../../browser/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { parse, solve, candidates, clashes, nextStep, apply, UNITS, UNITS_OF, PEERS, bit } from '../../../js/solve/sudoku.js';
import { BANK } from '../../../js/games/sudokubank.js';
const OUT = process.argv[2], IDS = process.argv[3].split(','), TAKE = process.argv[4] || 'careful';
mkdirSync(OUT, { recursive: true });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const KIND = u => (u < 9 ? 'row' : u < 18 ? 'col' : 'box');
const panOf = i => +(((i % 9) / 8) * 2 - 1).toFixed(2);

function session(level, n, think, run, extras) {
  const g = parse(BANK[level][n - 1]), answer = solve(g), open = g.filter(v => !v).length, order = [];
  { const h = g.slice(), c = candidates(h); for (let k = 0; k < 400 && h.some(v => !v); k++) { const s = nextStep(h, c); if (!s) break; if (s.place) order.push(s.place); apply(h, c, s); } }
  const l = [[0, 'deal', {}]]; let right = 0, i0 = 0;
  const put = (gap, i, d) => {
    g[i] = d; right += d === answer[i] ? 1 : 0;
    const kinds = UNITS_OF[i].filter(u => UNITS[u].every(j => g[j]) && new Set(UNITS[u].map(j => g[j])).size === 9).map(KIND);
    const clash = PEERS[i].some(j => g[j] === d);
    const nine = !clash && g.filter(v => v === d).length === 9 && !clashes(g).size;
    l.push([gap, 'digit', { d, pan: panOf(i), kinds, units: kinds.length, clash, nine: nine ? d : undefined }, right / open]);
  };
  // pencil notes in the first box with many empties, early on
  const notesAt = (gap) => { const i = g.findIndex(v => !v); const c = candidates(g)[i]; let first = true; for (let d = 1; d <= 9; d++) if (c & bit(d)) { l.push([first ? gap : 0.5 + rnd() * 0.4, 'pencil', { d, on: true, pan: panOf(i) }]); first = false; } };
  for (const [i, d] of order) {
    i0++;
    if (i0 === 4 && extras) notesAt(3 + rnd() * 3);
    if (i0 === 9 && extras) l.push([4, 'select', { fill: true }]);
    if (i0 === 14 && extras) { const j = PEERS[i].find(k => g[k]); const wrong = g[j]; l.push([3, 'digit', { d: wrong, pan: panOf(i), kinds: [], units: 0, clash: true }]); l.push([1.4, 'undo', { d: wrong }]); }
    if (i0 === 22 && extras) l.push([9, 'select', { hint: true }]);
    const r = rnd(), gap = i0 === 1 ? 2.5 : r < 0.45 ? run[0] + rnd() * run[1] : think[0] + rnd() * think[1];
    put(gap, i, d);
  }
  l.push([0.4, 'win', { delay: 0.2 }]);
  return l;
}
const PLAYS = {
  careful: () => session('medium', 12, [3, 7], [0.6, 0.9], true),
  fast: () => { seed = 5; return session('easy', 30, [0.9, 1.2], [0.3, 0.3], false); },
};
const raw = PLAYS[TAKE](); let t = 0.6;
const play = raw.map(([g, name, o, p]) => { t += g; return [+t.toFixed(3), name, o || {}, p]; });
if (process.env.STATS) console.log(TAKE, 'seconds', t.toFixed(0), 'events', play.length, 'groups', play.filter(e => e[2].units).length, 'nines', play.filter(e => e[2].nine).length);
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
for (const id of IDS) {
  const seconds = play.at(-1)[0] + 12;
  const res = await page.evaluate(async ({ id, play, seconds, only, win }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { DRAFTS } = await import('/tools/audition/sudoku/sdrafts.js?' + Date.now()), rec = await import('/js/core/recordings.js'), { way, SCORES } = await import('/js/core/sound.js');
    const S0 = id.startsWith('app-') ? SCORES[id.slice(4)] : DRAFTS[id] || SCORES[id], S = { ...S0, parts: { ...S0.parts } }, rate = 44100;
    for (const p of Object.keys(S.parts)) if (only && !only.includes(p)) S.parts[p] = { ...S.parts[p], vel: 0 };
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1); self.WIN = win; { const rl = r.speaker.release; r.speaker.release = (n, at, fade, ...a) => { if (self.WIN && n.part === "bed" && at > self.WIN[0] && at < self.WIN[1]) errs.push("REL bed " + n.t.toFixed(2) + " at " + at.toFixed(2) + " fade " + fade + " " + new Error().stack.split("\n")[2].trim().slice(0, 60)); return rl(n, at, fade, ...a); }; }
    const counts = {}; const st = r.speaker.start; r.speaker.start = n => { if (n.vel > 0) counts[n.part] = (counts[n.part] || 0) + 1; if (self.WIN && n.t > self.WIN[0] && n.t < self.WIN[1]) errs.push([n.part, n.t.toFixed(2), n.len.toFixed(1), n.vel.toFixed(3), n.amb ? "amb" : ""].join(" ")); return st(n); };
    const q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q, IDLE = S.rest ?? 60;
    // the game's names to the Score's roles (as core/sound.js will in the PR)
    const route = (name, o) => name === 'pencil' ? ['flip', { ...o, pencil: true }] : name === 'select' ? ['flip', o] : way(name, o);
    let touched = 0, i = 0; const frames = new Set(), errs = [];
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of play) frames.add(Math.round(at(t) / q));
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < play.length && at(play[i][0]) <= t + 1e-6) { const [when, name, o, p] = play[i++]; touched = when; if (p != null) r.player.progress(p); r.player.event(...route(name, o)); }
      r.player.ambient(off.currentTime + 0.9, { rest: off.currentTime - touched > IDLE });
    } catch (e) { errs.push(String(e.stack || e)); } finally { off.resume(); } }, e => errs.push('suspend ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0, sum = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k]; out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    return { b64: btoa(bin), peak, rms: Math.sqrt(sum / L.length), errs: errs.slice(0, 80), counts };
  }, { id, play, seconds, only: process.env.ONLY ? process.env.ONLY.split(',') : null, win: process.env.WIN ? process.env.WIN.split(',').map(Number) : null });
  const data = Buffer.from(res.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8); head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(`${OUT}/${id}-${TAKE}.wav`, Buffer.concat([head, data]));
  console.log(id, TAKE, 'peak', res.peak.toFixed(3), 'rms', res.rms.toFixed(4), JSON.stringify(res.counts), res.errs.join(' | '));
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
