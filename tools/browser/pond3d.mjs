// Klondike's pond in depth (Jack, 2026-12-08: "Respect 3D positions and movements for all
// objects and also collateral effects"): koi at depth, one water surface that carries what
// floats, lily pads a shallow koi bumps and a deep one passes under, the moon's light broken
// by waves and by a koi just under it, visitors gone on a new deal, and the dramatic bits
// (tail slap, gulp, bubbles). Screenshots and a video go to /tmp/pond3d-<scheme>/.
//   node tools/browser/pond3d.mjs [light|dark]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const scheme = process.argv[2] || 'light', dir = '/tmp/pond3d-' + scheme;
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, recordVideo: { dir, size: { width: 390, height: 664 } } });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('spring')); });   // no winter ice to catch taps
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(1200);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const shot = name => page.screenshot({ path: `${dir}/${name}.png` });

// park every koi out of the way, at rest, and keep them there
await P(() => { const p = window.arcade.game.pond; for (const k of p.koi) { k.mode = 'rest'; k.wait = 999; } });

// 1. depth: deep koi are drawn through the water (own filter, fainter), shallow ones are not
await P(() => { const p = window.arcade.game.pond, [a, b] = p.koi; a.depth = () => 0.05; b.depth = () => 0.92; a.z = 0.05; b.z = 0.92; });
await page.waitForTimeout(400);
const look = await P(() => window.arcade.game.pond.koi.slice(0, 2).map(k => ({ f: k.d.getAttribute('filter'), o: +k.d.style.opacity, sh: +k.shadow.style.opacity })));
ok(!look[0].f && look[1].f && look[1].o < look[0].o - 0.2, 'a deep koi is seen through the water, a shallow one clearly: ' + JSON.stringify(look));
ok(look[1].sh > look[0].sh, 'its shadow on the bottom is darker and closer when it swims deep');
const order = await P(() => { const p = window.arcade.game.pond; return [...p.school.children].indexOf(p.koi[1].g) < [...p.school.children].indexOf(p.koi[0].g); });
ok(order, 'the deeper koi is drawn under the shallower one');

// 2. a shallow koi swimming leaves a wake; a deep one does not
const wakes = async z => {
  await P(z => { const p = window.arcade.game.pond, k = p.koi[0], [W, H] = p.size(); k.depth = () => z; k.z = z; k.mode = 'swim'; k.cruise = 40; k.turn = 1; k.target = p.inWater(k, k.x < W / 2 ? W - 40 : 40, k.y); k.wakeAt = 0; window.__w = 0; const r = p.ring.bind(p); p.ring = (l, x, y, c) => { if (c === 'wake') window.__w++; return r(l, x, y, c); }; }, z);
  await page.waitForTimeout(2500);
  return P(() => { const p = window.arcade.game.pond; delete p.ring; const k = p.koi[0]; k.mode = 'rest'; k.wait = 999; return window.__w; });
};
const shallowWake = await wakes(0.05), deepWake = await wakes(0.9);
ok(shallowWake >= 3 && deepWake === 0, `a wake behind a koi just under the surface (${shallowWake} rings), none deep down (${deepWake})`);

// 3. lily pads: a shallow koi swimming through one shoves it and rocks it; a deep one passes
// under. (the pad is moved into open water first)
const through = async z => P(async z => {
  const p = window.arcade.game.pond, [W, H] = p.size(), top = p.openTop(), pad = p.lilies[0], k = p.koi[0];
  pad.ax = pad.x = W * 0.55; pad.ay = pad.y = top + (H - top) * 0.45; pad.vx = pad.vy = pad.va = pad.a = pad.dip = pad.dv = 0;
  for (const o of p.koi.slice(1)) { o.depth = () => 0.95; o.z = 0.95; }
  k.depth = () => z; k.z = z; k.mode = 'rest'; k.wait = 999;
  k.shift(W * 0.15 - k.x, pad.y - k.y); k.h = 0; k.trail = k.trail.map((q, i) => [k.x - i * 6, k.y]);
  await new Promise(r => setTimeout(r, 300));
  pad.ax = pad.x; pad.ay = pad.y;
  const hit0 = pad.hit;
  k.mode = 'visit'; k.guide = true; k.cruise = 55; k.turn = 0.4; k.target = [W * 0.95, pad.y]; k.after = 999;
  let most = 0, turn = 0, near = 1e9;
  for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 70)); most = Math.max(most, Math.hypot(pad.x - pad.ax, pad.y - pad.ay)); turn = Math.max(turn, Math.abs(pad.a)); near = Math.min(near, Math.hypot(k.x - pad.x, k.y - pad.y)); }
  k.guide = false; k.mode = 'rest'; k.wait = 999;
  return { most: +most.toFixed(1), turn: +turn.toFixed(1), rang: pad.hit !== hit0, near: Math.round(near), r: Math.round(pad.r), z: +k.z.toFixed(2) };
}, z);
const deepPass = await through(0.9);
await shot('pad-before');
const shallowPass = await through(0.04);
await shot('pad-bumped');
ok(shallowPass.most > 6 && shallowPass.rang, 'a koi just under the surface bumps the pad aside, with a ring: ' + JSON.stringify(shallowPass));
ok(deepPass.most < 6 && deepPass.most * 3 < shallowPass.most && !deepPass.rang, 'a deep koi passes under it: ' + JSON.stringify(deepPass));

// 4. the water carries what floats: a ring pushes food outward
const pushed = await P(async () => {
  const p = window.arcade.game.pond, [W, H] = p.size(), top = p.openTop(), x = W * 0.3, y = top + (H - top) * 0.75;
  p.drop(x + 14, y); const f = p.food[p.food.length - 1]; f.vx = f.vy = 0; f.float = 99;
  p.ring(p.water, x, y);
  await new Promise(r => setTimeout(r, 1500));
  const moved = f.x - (x + 14); f.gone = true; f.el.remove(); return +moved.toFixed(1);
});
ok(pushed > 3, `a ring pushes floating food outward (${pushed} px)`);

// 5. the moon's light: whole on still water, broken by a ring, by a koi just under it, not by one deep
const spread = async () => P(async () => {
  const p = window.arcade.game.pond; if (!p.slivers) return null;
  let s = 0; for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 60)); s += p.slivers.reduce((a, S) => a + Math.abs(+S.e.getAttribute('cx') - S.cx), 0) / p.slivers.length; }
  return +(s / 12).toFixed(2);
});
if (scheme === 'dark') {
  await P(() => { const p = window.arcade.game.pond; p.waves = []; for (const k of p.koi) { k.depth = () => 0.95; k.z = 0.95; } });
  await page.waitForTimeout(3000);
  const calm = await spread();
  await P(() => { const p = window.arcade.game.pond; p.ring(p.water, p.mx, p.my); });
  const ringed = await spread();
  await page.waitForTimeout(3500);
  await P(() => { const p = window.arcade.game.pond, k = p.koi[0]; k.depth = () => 0.9; k.z = 0.9; k.shift(p.mx - k.x, p.my - k.y); k.mode = 'rest'; k.wait = 999; });
  await page.waitForTimeout(400);
  const deepUnder = await spread();
  await P(() => { const p = window.arcade.game.pond, k = p.koi[0]; k.depth = () => 0.04; k.z = 0.04; k.v = 30; });
  await page.waitForTimeout(200);
  const shallowUnder = await spread();
  await shot('moon-stirred');
  ok(ringed > calm * 2 && shallowUnder > calm * 1.6 && deepUnder < calm * 1.4, `the moon's light breaks up: calm ${calm}, a ring ${ringed}, a koi just under ${shallowUnder}, one deep ${deepUnder}`);
}

// 6. drama: a shallow koi startled slaps the water with its tail; one eating at the surface
// gulps; a deep one breathes out bubbles
const drama = await P(async () => {
  const p = window.arcade.game.pond, k = p.koi[1], out = {};
  for (const o of p.koi) { delete o.depth; }
  const n0 = p.air.querySelectorAll('.drop').length;
  k.z = 0.05; k.mode = 'rest'; k.sp = k.spine(); k.startle(k.x + 20, k.y);
  out.slap = p.air.querySelectorAll('.drop').length - n0;
  await new Promise(r => setTimeout(r, 1200)); out.dived = +k.z.toFixed(2);
  p.bubbles(k.x, k.y, 0.8, 3); await new Promise(r => setTimeout(r, 700)); out.bubbles = p.bub.querySelectorAll('.bubble').length;
  const g = p.koi[2]; p.drop(g.x, g.y); const f = p.food[p.food.length - 1]; const d0 = p.air.querySelectorAll('.drop').length; p.eat(f, g);
  out.gulp = p.air.querySelectorAll('.drop').length - d0;
  return out;
});
ok(drama.slap >= 6 && drama.dived > 0.5, `startled near the surface, a tail slap (${drama.slap} drops) and a dive (to ${drama.dived})`);
ok(drama.bubbles >= 1 && drama.gulp >= 4, `bubbles rise (${drama.bubbles}); a gulp at the surface (${drama.gulp} drops)`);

// 7. a ghost koi and the golden koi do not stay past the deal
await P(() => { const p = window.arcade.game.pond; p.ghost(true); p.golden(); });
await page.waitForTimeout(1500);
ok(await P(() => window.arcade.game.pond.koi.filter(k => k.visitor).length === 2), 'the ghost and the golden koi visit');
await shot('visitors');
await P(() => window.arcade.game.newGame());
await page.waitForTimeout(3500);
const left = await P(() => window.arcade.game.pond.koi.map(k => k.kind + ':' + k.mode + (k.sinking ? ':sinking' : '')));
ok(!left.some(s => s.startsWith('ghost')), 'on a new deal the ghost sinks away: ' + left.join(' '));
ok(left.some(s => s === 'golden:leave') || !left.some(s => s.startsWith('golden')), 'and the golden koi swims off');
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(800);
ok(await P(() => !window.arcade.game.pond.koi.some(k => k.kind === 'ghost')), 'nor does a ghost come back on a reload');

await shot('end');
ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await ctx.close(); await browser.close();
