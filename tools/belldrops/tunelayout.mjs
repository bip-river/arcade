import { mkBar, barLen } from '../../js/games/belldrops.js';
import { TUNES, tuneScale } from '../../js/games/belltunes.js';
import { columns } from './sim.mjs';
import fs from 'fs';
function V(L, R, th, top, dy, gap) {
  const bars = []; let xl = 10, xr = 390, yl = top, yr = top;
  for (const d of L) { const l = barLen(d), ex = Math.cos(th) * l, ey = Math.sin(th) * l; bars.push(mkBar(xl + ex / 2, yl + ey / 2, Math.PI - th, d)); xl += ex + gap; yl += dy; }
  for (const d of R) { const l = barLen(d), ex = Math.cos(th) * l, ey = Math.sin(th) * l; bars.push(mkBar(xr - ex / 2, yr + ey / 2, th, d)); xr -= ex + gap; yr += dy; }
  return { bars, room: xr - xl, low: Math.max(...bars.map(b => Math.max(b.y1, b.y2))) };
}
const out = {}; const used = new Set();
const only = process.argv[2];
for (const t of TUNES) {
  if (only && t.id !== only) continue;
  const ds = [...new Set(tuneScale(t).notes.map(n => n.d))].sort((a, b) => a - b), n = ds.length;
  let best = null; const cands = [];
  // low notes on the left (outer = lowest), high notes on the right (outer = highest): a piano, folded
  for (const split of [Math.floor(n / 2), Math.ceil(n / 2)]) {
    const L = ds.slice(0, split), R = ds.slice(split).reverse();
    for (const th of [0.75, 0.85, 0.95, 1.05, 1.15, 1.25]) for (const dy of [10, 25, 40, 55]) for (const gap of [2, 8, 14]) for (const top of [90, 140, 190]) {
      const v = V(L, R, th, top, dy, gap);
      if (v.room < 6 || v.low > 405) continue;
      const c = columns(v.bars, 460, 2);
      const ws = c.map(r => r.length ? Math.max(...r.map(q => q.x2 - q.x1 + 2)) : 0);
      const vs = c.map(r => r.length ? r.reduce((p, q) => (q.x2 - q.x1 > p.x2 - p.x1 ? q : p)).v : 0);
      if (Math.min(...ws) === 0) continue;
      const sc = Math.min(Math.min(...ws), 30) * 2 + Math.min(...vs) * 60 + ws.reduce((a, w) => a + Math.min(w, 40), 0) * 0.1;
      cands.push({ sc, th, dy, gap, top, split, ws, vs: vs.map(x => +x.toFixed(2)), low: Math.round(v.low), bars: v.bars });
      if (!best || sc > best.sc) best = { sc, th, dy, gap, top, split, ws, vs: vs.map(x => +x.toFixed(2)), low: Math.round(v.low), bars: v.bars };
    }
  }
  if (!best) { console.log(t.id, 'NO LAYOUT', ds); continue; }
  cands.sort((a, b) => b.sc - a.sc);
  const key = c => `${c.th}|${c.top}|${c.dy}`;
  best = cands.find(c => c.sc >= best.sc * 0.8 && !used.has(key(c))) || best; used.add(key(best));
  console.log(t.id.padEnd(10), 'th', best.th, 'dy', best.dy, 'gap', best.gap, 'top', best.top, 'low', best.low, 'ws', best.ws.join(','), 'vs', best.vs.join(','));
  out[t.id] = best.bars.map(b => [b.x1, b.y1, b.x2, b.y2].map(z => Math.round(z * 10) / 10).concat(b.d));
}
fs.writeFileSync(new URL('layouts.json', import.meta.url), JSON.stringify(out));
