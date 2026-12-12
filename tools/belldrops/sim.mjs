// Drop one marble at x and record its rings.
import { step, mkBar, drop, TOP } from '../../js/games/belldrops.js';
export function dropAt(bars, x, H = 460, T = 3) {
  const world = { bars, balls: [drop(x, () => 0.5)], cupOpen: false };
  const rings = []; let t = 0; const dt = 1 / 120;
  while (t < T && world.balls.length) { step(world, dt, H, (i, b, v) => rings.push({ i, t, v }), t); t += dt; }
  return rings;
}
// For each bar: the runs of x where a drop rings that bar and nothing else, once.
export function columns(bars, H = 460, stepX = 2) {
  const res = bars.map(() => []);
  let run = null;
  const close = () => { if (run) { res[run.i].push(run); run = null; } };
  for (let x = 8; x <= 392; x += stepX) {
    const r = dropAt(bars, x, H);
    const ok = r.length === 1 ? r[0].i : -1;
    if (ok >= 0 && run && run.i === ok) { run.x2 = x; run.v = Math.min(run.v, r[0].v); run.t = r[0].t; }
    else { close(); if (ok >= 0) run = { i: ok, x1: x, x2: x, v: r[0].v, t: r[0].t }; }
  }
  close();
  return res;
}
