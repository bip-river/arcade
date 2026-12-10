// Klondike's koi and fry, feeding (Jack, 2026-12-10, picks a to e): handfuls of food dropped
// about the pond and every frame stepped by hand. Checks that the pellet reaches the lips, the
// koi slows to it and glides on (no dead stop), no koi circles a pellet, fry swim at their own
// scale. OFF=1 measures the old feeding (MOTION.feed off) without the checks.
//   N=40 node tools/browser/koifeed.mjs
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const N = +(process.env.N || 40), FRY = true, OFF = !!process.env.OFF;
const browser = await launch();
const { page, errors } = await phone(browser);
await page.addInitScript(() => { localStorage.setItem('arcade:pond:flat', 'true'); localStorage.setItem('arcade:pond:season', '"spring"'); });
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(800);
const r = await page.evaluate(async ({ N, FRY, OFF }) => {
  const P = window.arcade.game.pond; cancelAnimationFrame(P.raf); P.dead = true; const { MOTION } = await import('/js/games/pond.js'); MOTION.feed = !OFF; const brakes = [], frySp = [];
  if (FRY) P.spawnFry({ age: 0, n: 3 });
  const [W, H] = P.size(), dt = 1 / 60, top = P.openTop();
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const eats = [], hunts = [], steal = { n: 0 }, ep = [];
  const origEat = P.eat.bind(P);
  P.eat = (f, k) => { const mouth = [k.x + Math.cos(k.h) * k.L * 0.5, k.y + Math.sin(k.h) * k.L * 0.5];
    const st = k._hunt || {}; eats.push({ fry: !!k.fry, L: +k.L.toFixed(0), v: +k.v.toFixed(0), dNose: +Math.hypot(f.x - k.x, f.y - k.y).toFixed(0), dMouth: +Math.hypot(f.x - mouth[0], f.y - mouth[1]).toFixed(0), angle: +(Math.abs(wrap(Math.atan2(f.y - k.y, f.x - k.x) - k.h)) * 57.3).toFixed(0), depth: +(f.depth || 0).toFixed(2), z: +k.z.toFixed(2), took: +(t - (st.t0 || t)).toFixed(1), turned: +(st.turn || 0).toFixed(1), retargets: st.re || 0 }); return origEat(f, k); };
  let t = 0;
  for (let e = 0; e < N; e++) {
    // a handful at a random spot, as a tap drops them
    const x = 40 + Math.random() * (W - 80), y = top + 40 + Math.random() * (H - top - 100), n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) P.drop(x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 14);
    const end = t + 16;
    while (t < end) {
      const prev = new Map(P.koi.map(k => [k, { h: k.h, mode: k.mode, food: k.food, v: k.v }]));
      for (const k of P.koi) k.step(dt, t);
      P.settle && P.settle(); P.tend(dt);
      for (const k of P.koi) { const p = prev.get(k); if (!p) continue;
        if (k.mode === 'feed' && p.mode !== 'feed') { k._hunt = { t0: t, turn: 0, re: 0 }; hunts.push(k.fry ? 'fry' : 'koi'); }
        if (k.mode === 'feed' && k._hunt) { k._hunt.turn += Math.abs(wrap(k.h - p.h)); if (p.food && k.food !== p.food) k._hunt.re++; }
        if (p.mode === 'feed' && k.mode !== 'feed' && !(eats.length && eats[eats.length - 1].took >= 0 && k._hunt && t - k._hunt.t0 < 0)) { if (p.food && p.food.gone && !eats.some(x => false)) {} }
        if (p.mode === 'feed' && k.mode === 'rest') ep.push({ fry: !!k.fry, vAtStop: +p.v.toFixed(0) });
        if (p.mode === 'feed' && k.mode !== 'feed') k._left = { t, v: p.v };
        if (k._left && t - k._left.t >= 0.3) { brakes.push((k._left.v - k.v) / 0.3); k._left = null; }
        if (k.fry && k.mode === 'feed') frySp.push(k.v / k.L);
        // speed jump at the moment of eating
      }
      t += dt;
    }
  }
  const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * p)] : null; };
  const sum = (arr, key) => ({ p10: q(arr.map(x => x[key]), 0.1), p50: q(arr.map(x => x[key]), 0.5), p90: q(arr.map(x => x[key]), 0.9), max: q(arr.map(x => x[key]), 0.999) });
  const out = {};
  for (const who of [false, true]) { const a = eats.filter(x => x.fry === who); if (!a.length) continue; out[who ? 'fry' : 'koi'] = { n: a.length, ...Object.fromEntries(['v', 'dNose', 'dMouth', 'angle', 'took', 'turned', 'L', 'depth'].map(k => [k, sum(a, k)])), offAngle60: a.filter(x => x.angle > 60).length, mouthFar: a.filter(x => x.dMouth > 10).length }; }
  out.hunts = { koi: hunts.filter(x => x === 'koi').length, fry: hunts.filter(x => x === 'fry').length };
  out.brake = { p50: q(brakes, 0.5), p90: q(brakes, 0.9), max: q(brakes, 0.999), over60: brakes.filter(b => b > 60).length, n: brakes.length }; out.fryLengthsPerS = { p50: q(frySp, 0.5), p90: q(frySp, 0.9) };
  out.stops = { n: ep.length, fastStops: ep.filter(x => x.vAtStop > 25).length };
  return out;
}, { N, FRY, OFF });
console.log(JSON.stringify(r));
if (!OFF) {
  const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
  ok(r.koi.n >= 10 && r.koi.dNose.max <= 2, 'each pellet a koi eats reaches its lips (' + r.koi.n + ' eaten)');
  ok(r.koi.v.p90 <= 40, 'koi slow to the food (90% eat under 40 px/s: ' + r.koi.v.p90 + ')');
  ok(r.brake.over60 <= Math.max(2, r.brake.n * 0.02), 'after feeding they glide on, no dead stop (' + r.brake.over60 + ' of ' + r.brake.n + ' hard brakes)');
  ok(r.koi.turned.max <= Math.PI * 1.4, 'no koi circles a pellet (most turned ' + r.koi.turned.max.toFixed(1) + ' rad)');
  ok(r.fryLengthsPerS.p50 < 3, 'fry swim at their own scale (' + r.fryLengthsPerS.p50.toFixed(1) + ' lengths a second)');
  ok(!errors.length, 'no page errors');
}
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
await browser.close();
