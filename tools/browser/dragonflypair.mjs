// Klondike's second dragonfly (Jack, 2026-12-10): it comes after eggs were laid in an earlier
// deal, keeps off the frog's lily pad, startles when the first one hops, now and then flies
// in tandem with the first, and touched it is gone for the deal.
//   node tools/browser/dragonflypair.mjs
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: 'light' });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => { localStorage.setItem('arcade:pond:flat', 'true'); localStorage.setItem('arcade:pond:flyPair', '2'); });
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
await page.waitForTimeout(1500);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const both = () => page.waitForFunction(() => { const p = window.arcade.game.pond; return p.fly && p.fly.mode === 'rest' && p.mate && p.mate.mode === 'rest'; }, null, { timeout: 40000 });
await P(() => { const p = window.arcade.game.pond, t = p.table; p.watchKing = () => {}; p.land([...t.cards.values()].find(c => c.up)); });
await both();
ok(await P(() => { const p = window.arcade.game.pond; return !(p.frog && p.frog.pad === p.mate.spot); }), 'the second dragonfly rests on a lily pad that is not the frog\'s');
ok(await P(async () => { const p = window.arcade.game.pond; p.flyHop(); await new Promise(r => setTimeout(r, 600)); return p.mate && p.mate.startled === 1 && p.mate.mode !== 'rest'; }), 'the first hops, and the second startles too, and stays');
await both();
ok(await P(() => { const p = window.arcade.game.pond; p.mate.next = 1e9; return p.mateTandem(); }), 'the second goes to join the first');
await page.waitForFunction(() => window.arcade.game.pond.mate.link, null, { timeout: 10000 });
let far = 0;
for (let i = 0; i < 10; i++) { await page.waitForTimeout(250); far = Math.max(far, await P(() => { const p = window.arcade.game.pond; return p.mate && p.mate.link ? Math.hypot(p.mate.x - p.fly.x, p.mate.y - p.fly.y) : 0; })); }
ok(far > 5 && far < 60, 'in tandem the second keeps close behind the first (at most ' + Math.round(far) + ' px)');
await page.waitForFunction(() => { const p = window.arcade.game.pond; return p.fly && p.fly.mode === 'rest' && p.mate && !p.mate.link; }, null, { timeout: 30000 });
ok(await P(() => document.querySelectorAll('.pond-fly').length === 2), 'then the first is back on the king and the second on its own again');
ok(await P(async () => { const p = window.arcade.game.pond, w = p.water.getBoundingClientRect(), M = p.mate; p.woke({ clientX: w.left + M.x, clientY: w.top + M.y, target: document.body }); await new Promise(r => setTimeout(r, 4500)); p.mateCome(); return !p.mate && p.mateGone && !!p.fly && document.querySelectorAll('.pond-fly').length === 1; }), 'touched, the second leaves and does not come back this deal; the first stays');
ok(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close();
