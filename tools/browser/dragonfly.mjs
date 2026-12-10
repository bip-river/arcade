// Klondike's dragonfly (Jack, 2026-12-08): it lands only on the king of hearts, only while
// that card is face up with nothing on it; it flies off when the card moves, is covered,
// or is pressed (or the dragonfly is); each time it is sent off it waits longer, and may
// stay away for the rest of the deal. A new deal starts it fresh.
//   node tools/browser/dragonfly.mjs
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(BASE); await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(800);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const KH = 50;
// put the king of hearts face up on top of a column (or bury it face up under another card)
const place = (cover) => P(([KH, cover]) => {
  const g = window.arcade.game, S = g.state;
  for (const p of Object.values(S.piles)) { const i = p.findIndex(v => v >> 1 === KH); if (i >= 0) p.splice(i, 1); }
  S.piles.t3.push(KH << 1 | 1);
  if (cover) { const o = S.piles.stock.pop(); S.piles.t3.push(o | 1); }
  g.table.render();
}, [KH, cover]);
const tick = () => P(() => { const p = window.arcade.game.pond; p.watchKing(performance.now()); return !!p.fly; });
const quick = () => P(() => { const p = window.arcade.game.pond; p.shy = p.shy || { scares: 0, back: 0, gone: false }; p.shy.back = 300; p.shy.left = 0; p.shy.gone = false; });

await place(true); await quick(); await page.waitForTimeout(400);
ok(!(await tick()), 'a covered king of hearts gets no dragonfly');
await place(false); await quick(); await tick(); await page.waitForTimeout(400);
ok(await tick(), 'an exposed king of hearts, left alone, gets the dragonfly');
await page.waitForTimeout(2600);
await place(true); await page.waitForTimeout(50);
ok(!(await tick()), 'covering the king sends it off');
const s1 = await P(() => window.arcade.game.pond.shy.back);
ok(s1 > 90000, 'and it waits longer before it comes back: ' + Math.round(s1 / 1000) + ' s');

await place(false); await quick(); await tick(); await page.waitForTimeout(400); await tick();
ok(await P(() => !!window.arcade.game.pond.fly), 'it lands again');
await page.waitForTimeout(2600);
// a near miss: a press right beside it makes it hop up and settle again, no more shy for it
{
  await page.waitForFunction(() => window.arcade.game.pond.fly && window.arcade.game.pond.fly.mode === 'rest', null, { timeout: 20000 });
  const before = await P(() => window.arcade.game.pond.shy.scares);
  const near = await P(() => { const p = window.arcade.game.pond, F = p.fly, w = p.water.getBoundingClientRect(); return [w.left + F.x + p.table.L.cw * 1.1, w.top + F.y + 6, F.mode]; });
  ok(near[2] === 'rest', 'it is at rest on the king');
  await page.mouse.move(near[0], near[1]); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(120);
  ok(await P(() => window.arcade.game.pond.fly && window.arcade.game.pond.fly.mode === 'hop'), 'a press right beside it makes it hop up');
  await page.waitForTimeout(3500);
  ok(await P(n => { const p = window.arcade.game.pond; return p.fly && p.fly.mode === 'rest' && p.shy.scares === n; }, before), 'and it settles again, no more shy');
  // left in peace it lays its eggs, and the next to come brings a second
  await P(() => { const p = window.arcade.game.pond; p.fly.calm = 1e4; });
  await page.waitForTimeout(4000);
  ok(await P(() => JSON.parse(localStorage.getItem('arcade:pond:flyPair') || '0') === 3), 'left in peace, it lays its eggs (the next three visits come as a pair)');
  await page.waitForTimeout(2500);
}
// a press on the king itself
const at = await P(KH => { const r = window.arcade.game.table.cards.get(KH).el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.7]; }, KH);
await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.up();
await page.waitForTimeout(100);
ok(await P(() => !window.arcade.game.pond.fly), 'a press on the king sends it off');
// and it is seen to go: within a few seconds no dragonfly is left on the table (it used to
// stay on the card, still, once sent off: nothing moved it after `pond.fly` was cleared)
await page.waitForTimeout(3500);
ok(await P(() => document.querySelectorAll('.pond-fly').length === 0), 'and it is seen to fly away (none left on the table)');
ok(await P(() => window.arcade.game.pond.shy.scares === 2), 'it counts how often it was sent off');

// shy enough, it is gone for the deal; a new deal starts it fresh
await P(() => { const p = window.arcade.game.pond; p.shy.gone = true; p.shy.back = 300; p.shy.left = 0; });
await place(false); await tick(); await page.waitForTimeout(400);
ok(!(await tick()), 'once gone for the deal, it does not come back');
await P(() => window.arcade.game.newGame());
await page.waitForTimeout(500);
ok(await P(() => window.arcade.game.pond.shy === null), 'a new deal starts it fresh');
ok(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close();
