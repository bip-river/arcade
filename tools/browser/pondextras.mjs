// Klondike's pond, round two (Jack, 2026-12-08): pressure, revival on a new deal, food per
// deal, koi as hints, growth, the learned spot, rain, petals, a koi following a card, the
// ghost koi, golden koi, a drawn circle, the turtle, name and age, the dragonfly, and the
// five wins and five losses. Screenshots and a video go to /tmp/pondextras-<scheme>/.
//   node tools/browser/pondextras.mjs [light|dark] [endings]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const scheme = process.argv[2] || 'light', dir = '/tmp/pondextras-' + scheme, onlyEndings = process.argv[3] === 'endings';
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, recordVideo: { dir, size: { width: 390, height: 664 } } });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('spring')); });   // no winter ice to catch taps
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(1200);
const info = () => page.evaluate(() => { const P = window.arcade.game.pond, b = P.water.getBoundingClientRect(); return { b: [b.left, b.top], top: P.openTop(), size: P.size(), koi: P.koi.map(k => ({ kind: k.kind, x: k.x, y: k.y, mode: k.stunUntil ? 'stunned' : k.mode, L: k.L, base: k.base })), food: P.food.length, pellets: P.pellets }; });
let I = await info();
const [W, H] = I.size, tap = (x, y) => page.touchscreen.tap(I.b[0] + x, I.b[1] + y);
const shot = name => page.screenshot({ path: `${dir}/${name}.png` });
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };

if (!onlyEndings) {
  // 1. food: a small handful per deal
  ok(I.pellets >= 8 && I.pellets <= 12, `a handful of food this deal: ${I.pellets}`);
  await page.evaluate(() => { const P = window.arcade.game.pond; P.chance = 1; });
  for (let i = 0; i < 12; i++) { await page.evaluate(() => { window.arcade.game.pond.chance = 1; }); await tap(W * (0.2 + 0.05 * i), I.top + (H - I.top) * 0.5); await page.waitForTimeout(120); }
  I = await info(); ok(I.pellets === 0, 'the handful runs out');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const P = window.arcade.game.pond; for (const k of P.koi) { k.mode = 'rest'; k.wait = 5; const [x, y] = P.inWater(k, k.x + Math.cos(k.h) * 60, k.y + Math.sin(k.h) * 60); P.drop(x, y); } });
  await page.waitForTimeout(5000);
  const grown = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade:pond:fed') || '{}'));
  I = await info(); ok(Object.values(grown).some(n => n > 0) && I.koi.some(k => k.L > k.base), 'koi grow with what they eat: ' + JSON.stringify(grown));
  const spot = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade:pond:spot')));
  ok(spot && spot.n >= 5, 'the pond learns where you tap: ' + JSON.stringify(spot));

  // 2. pressure (an App Store build): soft presses do not hurt, three hard ones do
  await page.evaluate(() => { window.__p = 0.3; window.ArcadeNative = { pressure: () => window.__p }; });
  const target = async () => (await info()).koi.find(k => k.mode !== 'stunned' && k.y > I.top + 10 && k.x > 30 && k.x < W - 30) || (await info()).koi[0];
  let k = await target();
  for (let i = 0; i < 4; i++) { const c = (await info()).koi.find(q => q.kind === k.kind); await tap(c.x, c.y); await page.waitForTimeout(250); }
  ok((await info()).koi.find(q => q.kind === k.kind).mode !== 'stunned', 'four soft presses: ' + k.kind + ' lives');
  await page.evaluate(() => { window.__p = 0.95; });
  for (let i = 0; i < 3; i++) { const c = (await info()).koi.find(q => q.kind === k.kind); await tap(c.x, c.y); await page.waitForTimeout(300); }
  await page.waitForTimeout(1200);
  ok((await info()).koi.find(q => q.kind === k.kind).mode === 'stunned', 'three hard presses: ' + k.kind + ' is stunned (koi die only of old age)');
  await page.evaluate(() => { delete window.ArcadeNative; });

  // 3. a new deal wakes the stunned, and ages the rest
  await page.evaluate(() => window.arcade.game.newGame()); await page.waitForTimeout(1200);
  I = await info(); ok(I.koi.every(q => q.mode !== 'stunned'), 'a new deal brings them back');
  const ages = await page.evaluate(() => localStorage.getItem('arcade:pond:age')); console.log('  ages', ages);

  // 4. Hint: a koi swims under the card to move
  await page.evaluate(() => { const P = window.arcade.game.pond; for (const k of P.koi) { k.mode = 'rest'; k.wait = 99; } });
  for (let i = 0; i < 6 && !(await page.evaluate(() => { const g = window.arcade.game, h = g.hint(); return !!(h && h.lift && h.lift.length); })); i++) { await page.evaluate(() => window.arcade.game.newGame()); await page.waitForTimeout(900); }
  const h = await page.evaluate(() => { const g = window.arcade.game; g.showHint(); const t = g.table.hinted; if (!t || !t.lift || !t.lift.length) return null; const [p, i] = t.lift[0], v = g.state.piles[p][Math.max(0, i)], c = g.table.cards.get(v >> 1); return { x: c.x + g.table.L.cw / 2 }; });
  if (h) {
    await page.waitForTimeout(5000); await shot('hint');
    I = await info(); const near = Math.min(...I.koi.map(q => Math.abs(q.x - h.x)));
    ok(near < 40, `a koi waits under the hinted card (${near.toFixed(0)} px off)`);
  } else console.log('  (no hint this deal)');
  await page.evaluate(() => { const P = window.arcade.game.pond; for (const k of P.koi) { k.wait = 1; } });

  // 5. a koi follows a carried card
  const fol = await page.evaluate(() => { const g = window.arcade.game, P = g.pond, c = [...g.table.cards.values()].find(c => c.up); const r = Math.random; Math.random = () => 0.1; P.carried(c, 0, 40); Math.random = r; for (let i = 1; i <= 20; i++) setTimeout(() => P.carried(c, i * 6, 40 + i * 12), i * 100); return P.follower && P.follower.kind; });
  await page.waitForTimeout(1500); await shot('follow');
  ok(fol && (await info()).koi.find(q => q.kind === fol).mode === 'follow', 'a koi follows the card: ' + fol);
  await page.evaluate(() => window.arcade.game.pond.carried(null));

  // 6. a circle drawn on the water
  await page.waitForTimeout(1500);
  I = await info();
  const cx = W / 2, cy = I.top + (H - I.top) * 0.5, r = Math.min(70, (H - I.top) * 0.3);
  await page.mouse.move(I.b[0] + cx + r, I.b[1] + cy); await page.mouse.down();
  for (let i = 1; i <= 40; i++) { const a = i / 40 * Math.PI * 2.05; await page.mouse.move(I.b[0] + cx + Math.cos(a) * r, I.b[1] + cy + Math.sin(a) * r); await page.waitForTimeout(16); }
  await page.mouse.up(); await page.waitForTimeout(2500); await shot('circle');
  ok((await info()).koi.filter(q => q.mode === 'circle').length >= 2, 'the koi swim the drawn circle');
  await page.waitForTimeout(7000);

  // 7. press and hold a koi: its name and age
  await page.evaluate(() => { const P = window.arcade.game.pond; for (const k of P.koi) { k.mode = 'rest'; k.wait = 99; k.v = 0; } });
  await page.waitForTimeout(1500);
  k = await target();
  await page.mouse.move(I.b[0] + k.x, I.b[1] + k.y); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
  await page.waitForTimeout(300); await shot('name');
  const tagText = await page.evaluate(() => (document.querySelector('.pond-tag') || {}).textContent);
  ok(/·/.test(tagText || ''), 'name and age: ' + tagText);
  await page.evaluate(() => { const P = window.arcade.game.pond; for (const k of P.koi) k.wait = 2; });

  // 8. rain on a long pause, gone on a touch
  await page.evaluate(() => { window.arcade.game.pond.idleAt = performance.now() - 41000; });
  await page.waitForTimeout(6000); await shot('rain');
  ok(await page.evaluate(() => !!window.arcade.game.pond.raining && document.querySelectorAll('.ring.rain').length > 0), 'rain after a long pause');
  await tap(W * 0.5, H - 40); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !window.arcade.game.pond.raining), 'a touch stops it');

  // 9. petals on a streak
  await page.evaluate(() => { const P = window.arcade.game.pond; P.streak = 3; for (let i = 0; i < 5; i++) P.petal(); });
  await page.waitForTimeout(2000); await shot('petals');
  ok(await page.evaluate(() => document.querySelectorAll('.petal').length >= 5), 'petals drift by');

  // 10. the turtle
  await page.evaluate(() => window.arcade.game.pond.turtle()); await page.waitForTimeout(3500); await shot('turtle');
  ok(await page.evaluate(() => !!document.querySelector('.turtle')), 'the turtle comes up');

  // 11. golden koi on the 52nd pellet
  await page.evaluate(() => { localStorage.setItem('arcade:pond:eaten', '51'); const P = window.arcade.game.pond; for (const k of P.koi) { k.mode = 'rest'; k.wait = 5; const [x, y] = P.inWater(k, k.x + 30, k.y); P.drop(x, y); } });
  await page.waitForFunction(() => window.arcade.game.pond.koi.some(k => k.kind === 'golden'), null, { timeout: 15000 }).catch(async e => { console.log(await page.evaluate(() => { const P = window.arcade.game.pond; return localStorage.getItem('arcade:pond:eaten') + ' ' + JSON.stringify(P.food.map(f => [f.x, f.y])) + ' ' + P.koi.map(k => k.kind + ':' + k.mode + ':' + k.x.toFixed(0) + ',' + k.y.toFixed(0)).join(' '); })); throw e; });
  await page.waitForTimeout(4000); await shot('golden');
  ok(true, 'the golden koi visits');

  // 12. the dragonfly on the king of hearts
  // (it lands only on an exposed king: face up, with nothing on it; see dragonfly.mjs)
  await page.evaluate(() => { const g = window.arcade.game, P = g.state.piles; for (const p of Object.keys(P)) { const i = P[p].findIndex(v => v >> 1 === 50); if (i >= 0) { P[p].splice(i, 1); P.t6.push(50 * 2 + 1); } } g.table.render({ instant: true }); });
  await page.evaluate(() => { const P = window.arcade.game.pond; P.king = null; P.watchKing(performance.now() - 61000); P.king.since = performance.now() - 61000; });
  await page.waitForTimeout(3500); await shot('dragonfly');
  if (scheme === 'dark') ok(await page.evaluate(() => !document.querySelector('.pond-fly')), 'at night no dragonfly comes (fireflies instead)');
  else ok(await page.evaluate(() => !!document.querySelector('.pond-fly')), 'a dragonfly lands on the king of hearts');

  // 13. ghost koi: seven taps on the moon (night only)
  if (scheme === 'dark') {
    const m = await page.evaluate(() => { const P = window.arcade.game.pond, b = P.moon.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    for (let i = 0; i < 7; i++) { await page.touchscreen.tap(m[0], m[1]); await page.waitForTimeout(200); }
    await page.waitForTimeout(2500); await shot('ghost');
    ok((await info()).koi.some(q => q.kind === 'ghost'), 'the ghost koi comes');
  }
}

// 14. the five wins and the five losses
const winNow = way => page.evaluate(w => { const g = window.arcade.game, P = g.state.piles; g.pond.pickWay = () => w; g.state.over = false; for (const k of Object.keys(P)) P[k] = []; for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) P['f' + s].push((r * 4 + s) * 2 + 1); g.table.render({ instant: true }); g.refresh(); g.win(); }, way);
const closeDialog = () => page.evaluate(() => { const b = [...document.querySelectorAll('.dialog button')].find(b => /Deal again|New game/.test(b.textContent)) || document.querySelector('.dialog button'); if (b) b.click(); });
for (const way of ['circle', 'leap', 'lotus', 'lanterns', 'spiral']) {
  await winNow(way); await page.waitForTimeout(3200); await shot('win-' + way); await page.waitForTimeout(4500);
  await closeDialog(); await page.waitForTimeout(1500);
}
for (const way of ['still', 'ink', 'rain', 'slow', 'fog']) {
  await page.evaluate(w => { const g = window.arcade.game; g.pond.pickWay = () => w; g.gameOver('No winning moves left'); }, way);
  await page.waitForTimeout(1800); await shot('lose-' + way); await page.waitForTimeout(1700);
  ok((await info()).koi.filter(q => !['ghost', 'golden', 'fry'].includes(q.kind)).every(q => q.mode === 'stunned'), 'loss "' + way + '": all are stunned within 3.5 s');
  await page.waitForTimeout(1200);
  await closeDialog(); await page.waitForTimeout(1500);
  ok((await info()).koi.every(q => q.mode !== 'stunned'), 'and come back on the next deal');
}
await ctx.close(); await browser.close();
console.log(errors.join('\n') || 'no console errors');
