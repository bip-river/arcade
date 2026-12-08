// Reads tools/browser/overlap.mjs output: loudness build in fast runs, notes ringing at once, close-pitch and same-pitch overlaps, cut-offs, clicks, dips between held notes.
import { readFileSync, readdirSync } from 'node:fs';
const DIR = process.argv[2] || '/tmp/audit', rate = 44100;
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
function load(f) {
  const r = JSON.parse(readFileSync(f)); const b = Buffer.from(r.b64, 'base64');
  r.x = new Float32Array(b.buffer, b.byteOffset, b.length / 4); return r;
}
function rms(x, a, b) { let s = 0; a = Math.max(0, Math.floor(a * rate)); b = Math.min(x.length, Math.floor(b * rate)); for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); }
// short-term loudness envelope (50 ms windows), 95th percentile in a span
function p95(x, a, b, w = 0.05) { const v = []; for (let t = a; t + w <= b; t += w / 2) v.push(rms(x, t, t + w)); v.sort((p, q) => p - q); return v[Math.floor(v.length * 0.95)] || 0; }
function clicks(x, a, b, starts) {
  // second difference energy in 1.5 ms frames vs the median of the 30 ms before; skip 10 ms after any note start
  const F = Math.round(0.0015 * rate), out = [];
  const e = []; const A = Math.floor(a * rate), B = Math.floor(b * rate);
  for (let i = A; i + F < B; i += F) { let s = 0; for (let k = i; k < i + F; k++) { const d = x[k] - 2 * x[k - 1] + x[k - 2]; s += d * d; } e.push([i / rate, s / F]); }
  for (let j = 20; j < e.length; j++) {
    const prev = e.slice(j - 20, j).map(v => v[1]).sort((p, q) => p - q)[10];
    const t = e[j][0];
    if (e[j][1] > 30 * prev && e[j][1] > 1e-7 && !starts.some(s => t >= s - 0.003 && t < s + 0.05) && !(out.length && t - out[out.length - 1] < 0.02)) out.push(t);
  }
  return out;
}
const rows = [];
for (const f of readdirSync(DIR).filter(f => f.endsWith('.json')).sort()) {
  const r = load(DIR + '/' + f), notes = new Map();
  for (const e of r.log) if (e.e === 's') notes.set(e.id, { ...e, end: e.t + e.len, natural: e.t + e.len });
  for (const e of r.log) { const n = notes.get(e.id); if (!n) continue; if (e.e === 'r') { n.end = Math.min(n.end, e.end); n.relFrom = e.from; n.relLvl = e.lvl; } if (e.e === 'c') { if (e.now < n.t - 0.001) { notes.delete(e.id); continue; } n.cancelled = true; n.end = Math.min(n.end, e.now + 0.06); } }
  const all = [...notes.values()], tune = all.filter(n => n.tag === 'lead' || n.tag === 'crown'), touch = all.filter(n => n.tag === 'touch');
  const out = { score: r.id, p: r.p, name: r.name };
  const A = r.phaseAt.A, C = r.phaseAt.C, B = r.phaseAt.B;
  // loudness of the fast run vs the slow phrase (tune + touch stem)
  out.slow = db(p95(r.x, A[0], A[1])); out.fast = db(p95(r.x, C[0], C[1])); out.even = db(p95(r.x, B[0], B[1]));
  out.build = out.fast - out.slow;
  // polyphony: tune notes started within the last 0.8 s and not yet ended, sampled every 10 ms in C
  const poly = span => { let mx = 0, sum = 0, k = 0; for (let t = span[0]; t < span[1]; t += 0.01) { const c = tune.filter(n => n.t <= t && n.end > t && t - n.t < 1.2).length; mx = Math.max(mx, c); sum += c; k++; } return [mx, sum / k]; };
  [out.polyMax, out.polyMean] = poly(C);
  // rough overlaps: tune notes 1-2 semitones apart sounding together (within 0.6 s of the later one)
  const st = n => 12 * Math.log2(n.f / 440) + 69;
  let rough = 0, same = 0;
  for (const a of tune) for (const b of tune) if (b.t > a.t && b.t < a.end && b.t - a.t < 1.5 && a.f && b.f) {
    const d = Math.abs(st(a) - st(b)), ov = Math.min(a.end, b.t + 0.6) - b.t;
    if (d > 0.5 && d < 2.5) rough += ov; if (d < 0.5) same += ov;
  }
  const dur = C[1] - C[0] + B[1] - B[0];
  out.rough = rough / dur; out.same = same / dur;
  // cut-offs: tune notes let go with more than 40% of their length left and a fade under 0.2 s, or cancelled after they began
  let cut = 0, early = 0, relN = 0;
  for (const n of tune) { if (n.end < n.natural - 0.05) { relN++; const fade = n.end - (n.relFrom ?? n.end); const left = (n.natural - n.end) / n.len; if (left > 0.4) early++; if (fade < 0.2 || n.cancelled) cut++; } }
  out.notes = tune.length; out.touches = touch.length; out.hardCuts = cut; out.early = early;
  const ck = clicks(r.x, A[0], r.phaseAt.D[1] + 2, all.map(n => n.t)); out.clicks = ck.length;
  if (process.env.DEBUG) for (const t of ck.slice(0, 8)) { const near = r.log.filter(e => Math.abs((e.e==='s'?e.t:e.e==='r'?e.end:e.now) - t) < 0.03).map(e => e.e + (e.e==='s'?e.voice+':'+(e.t-t).toFixed(3):e.e==='r'?':end'+(e.end-t).toFixed(3)+' fade'+(e.end-e.from).toFixed(2):':'+(e.now-t).toFixed(3))); console.error(r.id, t.toFixed(3), near.join(' ')); }
  // dips between consecutive tune notes in phase A (held leads): min 20 ms rms between onsets vs the peak after
  const on = tune.filter(n => n.tag === 'lead' && n.t >= A[0] && n.t < A[1]).map(n => n.t).sort((a, b) => a - b);
  let dip = 0; for (let i = 1; i < on.length; i++) { if (on[i] - on[i - 1] < 0.2) continue; let mn = 9, pk = 0; for (let t = on[i - 1] + 0.15; t < on[i] + 0.02; t += 0.01) mn = Math.min(mn, rms(r.x, t, t + 0.02)); for (let t = on[i]; t < on[i] + 0.3; t += 0.01) pk = Math.max(pk, rms(r.x, t, t + 0.02)); dip = Math.max(dip, db(pk) - db(mn)); }
  out.gapDb = dip;
  rows.push(out);
}
console.log(JSON.stringify(rows));
