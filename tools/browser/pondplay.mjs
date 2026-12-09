// Klondike's pond, round four (Jack, 2026-12-08: "1b 2-all (and forgiving), 3ccbc, 4a,
// 5abcde f1 g3, 6: 1 through 10"): strokes leave a wake that moves what floats; each drawn
// shape is read and answered; a fast circle stirs a whirlpool; taps on pads, flowers, koi,
// the turtle and food; the dragonfly's flight; and the ten easter eggs. Shots go to
// /tmp/pondplay-<scheme>/.
//   node tools/browser/pondplay.mjs [light|dark]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const scheme = process.argv[2] || 'light', dir = '/tmp/pondplay-' + scheme;
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, recordVideo: process.env.VIDEO ? { dir, size: { width: 390, height: 664 } } : undefined });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('winter')); localStorage.setItem('arcade:pond:flat', 'true'); });   // (drawn rings: real water has its own check, pondwater.mjs)
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(1000);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const shot = name => page.screenshot({ path: `${dir}/${name}.png` });
const { mkdirSync } = await import('node:fs'); mkdirSync(dir, { recursive: true });

// which response a stroke got
await P(() => {
  const p = window.arcade.game.pond;
  for (const m of ['flick', 'drag', 'chop', 'spiral', 'eight', 'heart', 'leadKoi', 'bank', 'traced', 'whirlUp', 'fingertip']) {
    const f = p[m].bind(p);
    p[m] = (...a) => { window.__got = window.__got || []; window.__got.push(m === 'spiral' ? (a[1] ? 'spiral-in' : 'spiral-out') : m); return f(...a); };
  }
});
const geo = await P(() => { const p = window.arcade.game.pond, b = p.water.getBoundingClientRect(), [W, H] = p.size(); return { left: b.left, top: b.top, W, H, open: p.openTop() }; });
const mid = [geo.W / 2, (geo.open + geo.H) / 2];
// draws a path (pond coordinates) with the mouse, `ms` between points
const draw = async (pts, ms = 8, hold = 0) => {
  await P(() => { window.__got = []; });
  const at = ([x, y]) => [geo.left + x, geo.top + y];
  await page.mouse.move(...at(pts[0])); await page.mouse.down();
  if (hold) await page.waitForTimeout(hold);
  for (const p of pts.slice(1)) { await page.mouse.move(...at(p)); if (ms) await page.waitForTimeout(ms); }
  await page.mouse.up();
  await page.waitForTimeout(120);
  return P(() => window.__got || []);
};
const line = (x0, y0, x1, y1, n = 20) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
const circle = (cx, cy, r, loops, n = 24, grow = 0) => Array.from({ length: Math.round(n * loops) + 1 }, (_, i) => { const a = i / n * Math.PI * 2, rr = r * (1 + grow * i / (n * loops)); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]; });
// keep koi out of the way, at rest
const park = () => P(() => { const p = window.arcade.game.pond, [W, H] = p.size(); p.koi.forEach((k, i) => { k.release(999); k.zHold = null; k.wary = 0; k.scared = 0; k.shift(W * (0.15 + i * 0.3) - k.x, H - 30 - k.y); }); });
const [cx, cy] = mid, h = (geo.H - geo.open);

// 1b. a stroke leaves a V-shaped wake, and the water moves with it
await park();
const pad = await P(([x, y]) => { const p = window.arcade.game.pond.lilies.slice().sort((a, b) => b.r - a.r)[0]; p.ax = p.x = x; p.ay = p.y = y; p.vx = p.vy = 0; return { x: p.x, y: p.y, r: p.r }; }, [geo.W * 0.6, (geo.open + geo.H) / 2]);
const before = await P(() => { const p = window.arcade.game.pond.lilies.slice().sort((a, b) => b.r - a.r)[0]; return [p.x, p.y]; });
await P(() => { window.__w = 0; });
const at = ([x, y]) => [geo.left + x, geo.top + y];
await page.mouse.move(...at([pad.x - pad.r - 80, pad.y + pad.r * 0.3])); await page.mouse.down();
for (const q of line(pad.x - pad.r - 80, pad.y + pad.r * 0.3, pad.x + pad.r + 40, pad.y + pad.r * 0.3, 12).slice(1)) { await page.mouse.move(...at(q)); await page.waitForTimeout(12); }
const wake = await P(() => [...document.querySelectorAll('.wake .w-crest')].some(e => (e.getAttribute('d') || '').length > 20));
await shot('1-wake');
await page.mouse.up();
ok(wake, 'a stroke leaves a wake: crests spreading from a trough, not round ripples');
await page.waitForTimeout(400);
const moved = await P(([x, y]) => { const p = window.arcade.game.pond.lilies.slice().sort((a, b) => b.r - a.r)[0]; return Math.hypot(p.x - x, p.y - y); }, before);
ok(moved > 2, `the water moves the pad it passes (${moved.toFixed(1)} px)`);
await page.waitForTimeout(1500);
// pads out of the way of the shapes
await P(() => { const p = window.arcade.game.pond, [W, H] = p.size(); p.lilies.forEach((q, i) => { q.ax = q.x = i % 2 ? W - 12 : 12; q.ay = q.y = H - 40 - i * 30; q.vx = q.vy = 0; }); });

// 2. the shapes, each read and answered
const cases = [
  ['flick', line(cx - 110, cy, cx + 110, cy, 8), 6],
  ['drag', line(cx - 120, cy - 10, cx + 120, cy + 10, 30), 45],
  ['chop', [[cx - 90, cy - 30], [cx - 60, cy + 30], [cx - 30, cy - 30], [cx, cy + 30], [cx + 30, cy - 30], [cx + 60, cy + 30], [cx + 90, cy - 30]].flatMap((p, i, a) => i ? line(...a[i - 1], ...p, 5).slice(1) : [p]), 10],
  ['spiral-in', circle(cx, cy, 70, 1.8, 24, -0.75), 25],
  ['spiral-out', circle(cx, cy, 22, 1.8, 24, 2.2), 25],
  ['eight', Array.from({ length: 49 }, (_, i) => { const s = i / 48 * Math.PI * 2; return [cx + 90 * Math.sin(s), cy + 40 * Math.sin(2 * s)]; }), 20],
  ['heart', (() => { const out = []; for (let i = 0; i <= 40; i++) { const t = Math.PI * 2 * i / 40; out.push([cx + 4 * 16 * Math.sin(t) ** 3, cy - 4 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.8]); } return out; })(), 20],
  ['traced', circle(cx, cy, 60, 1, 24), 30],
];
for (const [want, pts, ms] of cases) {
  await park();
  const got = await draw(pts, ms);
  ok(got.includes(want), `${want}: read as ${JSON.stringify(got)}`);
  if (['heart', 'eight', 'spiral-in'].includes(want)) { await page.waitForTimeout(2500); await shot('2-' + want); }
  await page.waitForTimeout(500);
}
// a line that starts on a koi leads it
await park();
const kp = await P(() => { const k = window.arcade.game.pond.koi[0]; return [k.x, k.y]; });
const led = await draw(line(kp[0], kp[1], kp[0] + 10, kp[1] - 120, 16), 30);
ok(led.includes('leadKoi') && await P(() => window.arcade.game.pond.koi[0].mode === 'visit'), 'a line from a koi leads it along: ' + JSON.stringify(led));
// along the bank
await park();
const bank = await draw(line(12, geo.open + 40, 12, geo.H - 20, 20), 20);
ok(bank.includes('bank'), 'a stroke along the bank: a current along the edge ' + JSON.stringify(bank));
// a fingertip held, then trailed
await park();
const tip = await draw(line(cx, cy, cx + 60, cy, 12), 60, 900);
ok(tip.includes('fingertip'), 'a fingertip held in the water, then trailed ' + JSON.stringify(tip));

// 3. the whirlpool: a fast circle, round and round
await park();
await P(() => { const p = window.arcade.game.pond, [W] = p.size(); p.drop(W / 2 + 40, p.openTop() + 60); });
const fast = circle(cx, cy, 55, 3.5, 16);
await page.mouse.move(...at(fast[0])); await page.mouse.down();
for (const q of fast.slice(1)) { await page.mouse.move(...at(q)); await page.waitForTimeout(9); }
const W1 = await P(() => { const w = window.arcade.game.pond.whirl; return w && { s: +w.s.toFixed(2), r: Math.round(w.r), met: w.met.size }; });
await shot('3-whirl');
ok(W1 && W1.s > 0.2, 'a fast circle stirs a whirlpool: ' + JSON.stringify(W1));
for (const q of circle(cx, cy, 55, 1.5, 16).slice(1)) { await page.mouse.move(...at(q)); await page.waitForTimeout(9); }
const W2 = await P(() => window.arcade.game.pond.whirl.s);
ok(W2 >= W1.s - 0.05, `it holds while the circling goes on (${W1.s} then ${W2.toFixed(2)})`);
await page.mouse.up();
await page.waitForTimeout(2500);
ok(await P(() => !!window.arcade.game.pond.whirl), 'and still turns a few seconds after the finger lifts');
await page.waitForTimeout(8000);
ok(await P(() => !window.arcade.game.pond.whirl), 'then slows and closes');

// 4. taps
const tapAt = async (x, y) => { await page.mouse.click(geo.left + x, geo.top + y); await page.waitForTimeout(60); };
await park();
const pd = await P(([x, y]) => { const p = window.arcade.game.pond.lilies.slice().sort((a, b) => b.r - a.r)[0]; p.ax = p.x = x; p.ay = p.y = y; p.vx = p.vy = 0; return { x: p.x, y: p.y, r: p.r }; }, [geo.W * 0.45, (geo.open + geo.H) / 2]);
await page.waitForTimeout(300);
await tapAt(pd.x + pd.r * 0.8, pd.y);
ok(await P(() => window.arcade.game.pond.lilies.some(p => Math.abs(p.tl) > 0.2)), 'a tap at a pad\'s edge tips it');
await page.waitForTimeout(100); await shot('4-pad-tipped');
await page.waitForTimeout(1500);
await tapAt(pd.x, pd.y); await page.waitForTimeout(150); await tapAt(pd.x, pd.y);
ok(await P(() => window.arcade.game.pond.lilies.some(p => p.spinT > 0)), 'two quick taps turn it on its stem');
// koi answers vary
const answers = await P(async () => {
  const p = window.arcade.game.pond, k = p.koi[0], seen = new Set();
  for (let i = 0; i < 40; i++) {
    k.release(999); k.zHold = null; k.rollT = 0; k.pokes = []; k.scared = 0;
    const before = k.mode;
    p.tapKoi(k, k.x + 5, k.y);
    seen.add(k.rollT > 0 ? 'roll' : k.zHold && k.zHold.z === 0.5 ? 'hide' : k.zHold && k.zHold.z === 0.02 ? 'beg' : k.zHold && k.zHold.z === 0.08 ? 'curious' : k.mode);
  }
  return [...seen];
});
ok(answers.length >= 3, 'a koi answers taps in more than one way: ' + answers.join(', '));

// 5. the dragonfly: day only, darts and hovers, looks the king over, then settles
await P(() => { const g = window.arcade.game, S = g.state.piles; for (const p of Object.keys(S)) { const i = S[p].findIndex(v => v >> 1 === 50); if (i >= 0) S[p].splice(i, 1); } S.t6.push(50 * 2 + 1); g.table.render({ instant: true }); const p = window.arcade.game.pond; p.shy = null; p.king = null; p.watchKing(performance.now() - 61000); p.king.since = performance.now() - 61000; p.watchKing(performance.now()); });
const flew = await P(() => !!window.arcade.game.pond.fly);
if (scheme === 'dark') ok(!flew, 'at night the dragonfly does not come');
else {
  ok(flew, 'by day the dragonfly comes to the king of hearts');
  const path = [];
  for (let i = 0; i < 70; i++) { await page.waitForTimeout(150); path.push(await P(() => { const F = window.arcade.game.pond.fly; return F && [Math.round(F.x), Math.round(F.y), F.mode]; })); if (i === 6) await shot('5-dragonfly-flying'); }
  const still = path.filter((p, i) => i && p && path[i - 1] && Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) < 2).length;
  ok(still >= 3, `it darts and hovers (${still} of 70 frames still)`);
  ok(path[path.length - 1] && path[path.length - 1][2] === 'rest', 'and settles on the king: ' + JSON.stringify(path[path.length - 1]));
  await shot('5-dragonfly-resting');
  await P(() => { const p = window.arcade.game.pond; p.flyEggs(p.fly); });
  await page.waitForTimeout(2500);
  await shot('5-dragonfly-dipping');
}

// 6. easter eggs
// winter ice cracks into plates
const ice = await P(() => { const p = window.arcade.game.pond; return p.ice && p.ice.length ? { n: p.ice.length, x: p.ice[3].cx, y: p.ice[3].cy } : null; });
ok(ice && ice.n > 6, 'winter: a rim of ice at the bank');
await tapAt(ice.x, ice.y);
ok(await P(() => (window.arcade.game.pond.shards || []).length >= 3), 'a tap cracks it into plates that float off');
await page.waitForTimeout(800); await shot('6-ice');
// frog
await P(() => window.arcade.game.pond.frogCome());
const fr = await P(() => { const p = window.arcade.game.pond, F = p.frog, q = F.pad; return [q.x + F.u * q.r, q.y + F.v * q.r * 0.58, q]; });
await page.waitForTimeout(300); await shot('6-frog');
const padBefore = await P(() => { const p = window.arcade.game.pond; p.frog.bold = 0.5; return p.lilies.indexOf(p.frog.pad); });   // (an ordinary frog: a bold one stays, a shy one swims)
await tapAt(fr[0], fr[1]);
await page.waitForTimeout(1300);
ok(await P(i => window.arcade.game.pond.frog && window.arcade.game.pond.lilies.indexOf(window.arcade.game.pond.frog.pad) !== i, padBefore), 'the frog leaps to another pad');
// striders, then scattered
await park();
await P(() => { const p = window.arcade.game.pond; p.striderStart(); });
await page.waitForTimeout(1800); await shot('6-striders');
ok(await P(() => window.arcade.game.pond.striders.length >= 3), 'water striders skate on calm water');
const sxy = await P(() => { const s = window.arcade.game.pond.striders[0]; return [s.x + 25, s.y]; });
const d0 = await P(([x, y]) => Math.hypot(window.arcade.game.pond.striders[0].x - x, window.arcade.game.pond.striders[0].y - y), sxy);
await tapAt(...sxy);
await page.waitForTimeout(1200);
const d1 = await P(([x, y]) => Math.hypot(window.arcade.game.pond.striders[0].x - x, window.arcade.game.pond.striders[0].y - y), sxy);
ok(d1 > d0 + 20, 'a ripple close by sends them off (' + Math.round(d0) + ' to ' + Math.round(d1) + ' px), and they settle again');
// kingfisher
await P(() => { const p = window.arcade.game.pond; p.kingfisher(p.koi[1]); });
await page.waitForTimeout(500); await shot('6-kingfisher');
await page.waitForTimeout(400);
ok(await P(() => { const k = window.arcade.game.pond.koi[1]; return k.zHold && k.zHold.z > 0.9; }), 'the kingfisher misses; the koi bolts deep');
// fry after three wins, growing each deal into a koi
await P(() => { const p = window.arcade.game.pond; localStorage.setItem('arcade:pond:wins', '2'); p.fryWin(); });
await page.waitForTimeout(7600);
ok(await P(() => window.arcade.game.pond.fry.length >= 3), 'three wins bring fry');
await shot('6-fry');
await P(() => { localStorage.setItem('arcade:pond:fry', JSON.stringify({ age: 29, n: 3 })); window.arcade.game.pond.fryDeal(); });
ok(await P(() => window.arcade.game.pond.koi.some(k => k.kind === 'shusui') && JSON.parse(localStorage.getItem('arcade:pond:extra')).includes('shusui')), 'grown, a fry becomes Sora, a koi of the pond, kept between visits');
// a wish (night): a coin, one a day
if (scheme === 'dark') {
  const m = await P(() => { const p = window.arcade.game.pond, b = p.moon.getBoundingClientRect(), w = p.water.getBoundingClientRect(); return [b.left - w.left + b.width / 2, b.top - w.top + b.height / 2]; });
  await page.mouse.move(geo.left + m[0], geo.top + m[1]); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
  await page.waitForTimeout(3000);
  ok(await P(() => JSON.parse(localStorage.getItem('arcade:pond:coins') || '[]').length === 1 && document.querySelectorAll('.pond-coins .coin').length === 1), 'a long press on the moon drops a coin that stays on the bottom');
  await P(() => window.arcade.game.pond.fireflyStart());
  await page.waitForTimeout(2500); await shot('6-fireflies');
  ok(await P(() => window.arcade.game.pond.fireflies.length >= 4), 'fireflies at night');
  await P(() => window.arcade.game.pond.shootingStar()); await page.waitForTimeout(350); await shot('6-shooting-star');
} else {
  await P(() => { const p = window.arcade.game.pond; p.raining = { t0: performance.now() - 9000, heavy: 0 }; p.wake(); });
  await page.waitForTimeout(1600); await shot('6-rainbow');
  ok(await P(() => !!document.querySelector('.rainbow')), 'a rainbow when the rain stops');
}
// an old koi greets the first tap of a new deal
await P(() => { const p = window.arcade.game.pond; p.ages.kohaku = 30; p.playDeal(); });
ok(await P(() => window.arcade.game.pond.greet && window.arcade.game.pond.greet.kind === 'kohaku'), 'after many deals the oldest koi waits to greet the first tap');
// autumn leaves, spring petals
await P(() => { const p = window.arcade.game.pond; p.leaf(); p.leaf(); });
await page.waitForTimeout(1600); await shot('6-leaves');
ok(await P(() => document.querySelectorAll('.leaf').length === 2), 'autumn leaves float on the water');

// frame time
const ms = await P(() => { const a = window.arcade.game.pond.frameMs; return a.reduce((x, y) => x + y, 0) / a.length; });
console.log('pond script per frame:', ms.toFixed(2), 'ms');
ok(!errors.length, 'no page errors ' + errors.join('; '));
await ctx.close(); await browser.close();
