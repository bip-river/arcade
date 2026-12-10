// Klondike's koi, recorded frame by frame for simulated minutes and checked for what a fish
// cannot do: a head that snaps round, a slide sideways, a glide out of the water, a shake of
// the head, a swim given up as it starts, a long wait behind another koi. Prints a count of
// each (Jack, 2026-12-10: "sometimes their movements and behaviors appear glitchy").
//   MIN=20 [STIM=none] node tools/browser/koiaudit.mjs
import { launch, phone, BASE } from './lib.mjs';
const MIN = +(process.env.MIN || 20), STIM = process.env.STIM || 'all';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.addInitScript(() => { localStorage.setItem('arcade:pond:flat', 'true'); localStorage.setItem('arcade:pond:season', '"spring"'); });
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
const r = await page.evaluate(async ({ MIN, STIM }) => {
  const P = window.arcade.game.pond; cancelAnimationFrame(P.raf); P.dead = true;
  const [W, H] = P.size(), dt = 1 / 60, top = P.openTop ? P.openTop() : 300;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const G = {}, ex = {}, hit = (name, k, val, t, extra) => { const g = G[name] || (G[name] = { frames: 0, events: 0, max: 0, byMode: {} }); g.frames++; g.max = Math.max(g.max, val); g.byMode[k.mode] = (g.byMode[k.mode] || 0) + 1; if (!k._g) k._g = {}; if (!(t - (k._g[name] ?? -9) < 1)) { g.events++; (ex[name] || (ex[name] = [])).length < 4 && ex[name].push({ t: +t.toFixed(1), kind: k.kind, mode: k.mode, was: k._mode, val: +val.toFixed(2), v: +k.v.toFixed(1), ...extra }); } k._g[name] = t; };
  const st = new Map(); let t = 0, next = { home: 4, tap: 9, food: 15, swipe: 23 }, legs = [], rests = [], modeChanges = 0;
  while (t < MIN * 60) {
    if (STIM !== 'none') {
      if (t >= next.home) { P.visit(Math.random() * W); next.home = t + 3 + Math.random() * 12; }
      if (t >= next.tap) { P.tap(Math.random() * W, top + Math.random() * (H - top)); next.tap = t + 6 + Math.random() * 20; }
      if (t >= next.food && P.drop) { try { P.drop(Math.random() * W, top + Math.random() * (H - top)); } catch (e) {} next.food = t + 25 + Math.random() * 40; }
    }
    for (const k of P.koi) { const s = st.get(k) || {}; s.x0 = k.x; s.y0 = k.y; s.h0 = k.h; s.v0 = k.v; s.z0 = k.z; s.m0 = k.mode; st.set(k, s); }
    for (const k of P.koi) k.step(dt, t);
    const mid = P.koi.map(k => [k.x, k.y]);
    P.settle && P.settle(); if (P.tend) try { P.tend(dt); } catch (e) {}
    P.koi.forEach((k, i) => {
      if (k.mode === 'dead' || k.fry || k.leap) return;
      const s = st.get(k); k._mode = s.m0;
      const dx = k.x - s.x0, dy = k.y - s.y0, c = Math.cos(k.h), sn = Math.sin(k.h), side = Math.abs(-sn * dx + c * dy), dh = wrap(k.h - s.h0);
      const push = Math.hypot(k.x - mid[i][0], k.y - mid[i][1]);
      if (side > 0.35) hit('sideways slide (px/frame)', k, side, t, { pushed: +push.toFixed(2) });
      if (Math.abs(dh) > 0.12) hit('snap turn (degrees in one frame)', k, Math.abs(dh) * 57.3, t, { h0: +s.h0.toFixed(2), h1: +k.h.toFixed(2), body: +Math.atan2(k.trail[0][1] - k.trail[Math.min(6, k.trail.length - 1)][1], k.trail[0][0] - k.trail[Math.min(6, k.trail.length - 1)][0]).toFixed(2), tl: k.trail.length, d06: +Math.hypot(k.trail[0][1] - k.trail[Math.min(6, k.trail.length - 1)][1], k.trail[0][0] - k.trail[Math.min(6, k.trail.length - 1)][0]).toFixed(1), restFor: +(t - (s.since || 0)).toFixed(2), wait: +k.wait.toFixed(1) });
      if (Math.abs(k.v - s.v0) / dt > 120) hit('speed jump (px/s2)', k, Math.abs(k.v - s.v0) / dt, t);
      if (Math.abs(dh) / dt > 0.25 && k.v < 3) { hit('pivot on the spot (rad/s)', k, Math.abs(dh) / dt, t); }
      if (Math.abs(k.z - s.z0) / dt > 1.5) hit('depth jump (/s)', k, Math.abs(k.z - s.z0) / dt, t);
      if (k.x < -5 || k.x > W + 5 || k.y > H + 5 || k.y < top - k.L) { if (k.mode !== 'leave' && !k.visitor) hit(k.y < top - k.L ? 'up under the cards (px above open water)' : 'off the edge of the screen (px)', k, Math.max(-k.x, k.x - W, k.y - H, top - k.y), t, { at: [Math.round(k.x), Math.round(k.y)], target: k.target && k.target.map(Math.round) }); }
      // wobble: the heading changing direction many times a second
      s.sg = s.sg || []; const sg = Math.abs(dh) > 0.008 ? Math.sign(dh) : 0; if (sg && sg !== s.last) { s.sg.push(t); s.last = sg; } while (s.sg.length && s.sg[0] < t - 1) s.sg.shift();
      if (s.sg.length >= 7) hit('heading wobble (flips/s)', k, s.sg.length, t);
      // orbit: more than a full turn in 6 s without getting anywhere
      s.win = s.win || []; s.win.push([t, dh, k.x, k.y]); while (s.win[0][0] < t - 6) s.win.shift();
      const tot = Math.abs(s.win.reduce((a, w) => a + w[1], 0)), net = Math.hypot(k.x - s.win[0][2], k.y - s.win[0][3]);
      if (tot > 6.3 && net < k.L * 1.2 && k.mode !== 'circle') hit('circling on the spot (turns)', k, tot / 6.28, t, { target: k.target && k.target.map(Math.round), at: [Math.round(k.x), Math.round(k.y)] });
      // mode changes
      if (k.mode !== s.m0) { modeChanges++; s.ch = s.ch || []; s.ch.push(t); while (s.ch[0] < t - 3) s.ch.shift(); if (s.ch.length >= 4) hit('mode flapping (changes/3 s)', k, s.ch.length, t);
        if (s.m0 === 'swim' && k.mode === 'rest') legs.push(t - (s.since || 0)); if (s.m0 === 'rest') rests.push(t - (s.since || 0)); s.since = t;
        if (s.m0 !== 'rest' && k.mode === 'rest' && s.v0 > 14) hit('stops while still fast (px/s)', k, s.v0, t); }
      if (k.y < top - 150 && !(k._ry > t - 30)) { k._ry = t; (ex.runaway || (ex.runaway = [])).push({ t: +t.toFixed(1), kind: k.kind, mode: k.mode, at: [Math.round(k.x), Math.round(k.y)], h: +k.h.toFixed(2), v: +k.v.toFixed(1), target: k.target && k.target.map(Math.round), want: k.target && +Math.atan2(k.target[1] - k.y, k.target[0] - k.x).toFixed(2), cruise: +k.cruise.toFixed(1), turn: +k.turn.toFixed(2), blocked: +(k.blocked || 0).toFixed(1), path: k.path && k.path.length, guide: k.guide, z: +k.z.toFixed(2), tr0: k.trail[0].map(Math.round), tr6: k.trail[6].map(Math.round), tl: k.trail.length, av: k.av, lean: +k.lean.toFixed(2) }); G.runaway = G.runaway || { frames: 0, events: 0, max: 0, byMode: {} }; G.runaway.events++; }
      // blocked a long time
      if ((k.blocked || 0) > 3) hit('blocked by another koi (s)', k, k.blocked, t);
      // moving but nearly stopped for long (creeping at a wall)
      if (k.mode !== 'rest' && k.v < 2.5) { s.creep = (s.creep || 0) + dt; if (s.creep > 4) hit('going nowhere, not resting (s)', k, s.creep, t, { target: k.target && k.target.map(Math.round), at: [Math.round(k.x), Math.round(k.y)] }); } else s.creep = 0;
    });
    t += dt;
  }
  const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? +a[Math.floor(a.length * p)].toFixed(1) : null; };
  return { koi: P.koi.map(k => k.kind + (k.visitor ? '*' : '')), W, H, top: Math.round(top), G, ex, swimLegs: { n: legs.length, p10: q(legs, 0.1), p50: q(legs, 0.5), p90: q(legs, 0.9), under1s: legs.filter(x => x < 1).length }, rests: { n: rests.length, p10: q(rests, 0.1), p50: q(rests, 0.5), p90: q(rests, 0.9) } };
}, { MIN, STIM });
console.log(JSON.stringify(r.koi), r.W, r.H, r.top, 'swim legs', JSON.stringify(r.swimLegs), 'rests', JSON.stringify(r.rests));
for (const [k, g] of Object.entries(r.G).sort((a, b) => b[1].events - a[1].events)) { console.log(`\n${k}: ${g.events} events, ${g.frames} frames, max ${g.max.toFixed(2)}  ${JSON.stringify(g.byMode)}`); for (const e of r.ex[k] || []) console.log('   ', JSON.stringify(e)); }
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
await browser.close();
