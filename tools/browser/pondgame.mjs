// Klondike's pond as a small game (Jack, 2026-12-08): taps on the water ripple and now and
// then drop food the koi swim up to eat; three quick taps on one koi kill it, and it comes
// back after a reload; a lost game kills them all; a win brings them back. Records a video
// of it all into /tmp/pondgame-<scheme>/.
//   node tools/browser/pondgame.mjs [light|dark]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const scheme = process.argv[2] || 'light', dir = '/tmp/pondgame-' + scheme;
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, recordVideo: { dir, size: { width: 390, height: 664 } } });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('spring')); });   // no winter ice to catch taps
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
const info = () => page.evaluate(() => { const P = window.arcade.game.pond, b = P.water.getBoundingClientRect(); return { b: [b.left, b.top], top: P.openTop(), size: P.size(), koi: P.koi.map(k => ({ kind: k.kind, x: k.x, y: k.y, mode: k.stunUntil ? 'stunned' : k.mode })), food: P.food.length }; });
await page.waitForTimeout(1500);
let I = await info();
const [W, H] = I.size, tap = (x, y) => page.touchscreen.tap(I.b[0] + x, I.b[1] + y);
// 1. taps on open water, food forced on the second
await tap(W * 0.3, I.top + (H - I.top) * 0.5); await page.waitForTimeout(1200);
await page.evaluate(() => { window.arcade.game.pond.chance = 1; });
await tap(W * 0.62, I.top + (H - I.top) * 0.4); await page.waitForTimeout(300);
const fed = (await info()).food; console.log('pellets dropped', fed);
await page.waitForTimeout(5500);
I = await info(); console.log('after feeding', I.food, 'pellets left;', I.koi.map(k => k.mode).join(','));
// 2. three quick taps on one koi
await page.evaluate(() => { window.arcade.game.pond.chance = 0; });
I = await info(); const k = I.koi.find(k => k.y > I.top + 20 && k.x > 30 && k.x < W - 30) || I.koi[0];
for (let i = 0; i < 3; i++) { const cur = (await info()).koi.find(q => q.kind === k.kind); await tap(cur.x, cur.y); await page.waitForTimeout(250); }
await page.waitForTimeout(2500);
I = await info(); console.log('after three taps on', k.kind, I.koi.map(q => q.kind + ':' + q.mode).join(' '));
assert.equal(I.koi.find(q => q.kind === k.kind).mode, 'stunned');
// 3. back after a reload (Jack: revive on reloads too)
await page.reload(); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond); await page.waitForTimeout(800);
I = await info(); console.log('after reload', I.koi.map(q => q.kind + ':' + q.mode).join(' '));
assert.notEqual(I.koi.find(q => q.kind === k.kind).mode, 'stunned');
// 4. a lost game: all die
await page.evaluate(() => window.arcade.game.gameOver('No winning moves left'));
await page.waitForTimeout(3000);
I = await info(); console.log('after a loss', I.koi.map(q => q.kind + ':' + q.mode).join(' '));
assert.ok(I.koi.every(q => q.mode === 'stunned'));
await page.evaluate(() => document.querySelector('.dialog button') && document.querySelector('.dialog button').click());
await page.waitForTimeout(800);
// 5. a win: all come back
await page.evaluate(() => { const g = window.arcade.game, P = g.state.piles; g.state.over = false; for (const k of Object.keys(P)) P[k] = []; for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) P['f' + s].push((r * 4 + s) * 2 + 1); g.table.render({ instant: true }); g.refresh(); g.win(); });
await page.waitForTimeout(4000);
I = await info(); console.log('after a win', I.koi.map(q => q.kind + ':' + q.mode).join(' '));
assert.ok(I.koi.every(q => q.mode !== 'stunned'));
console.log('stored dead:', await page.evaluate(() => localStorage.getItem('arcade:pond:dead')));
await page.waitForTimeout(4000);
await ctx.close(); await browser.close();
console.log(errors.join('\n') || 'no console errors');
