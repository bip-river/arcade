// Escape in the browser at phone size: the room fits under the row of keys, it waits for
// a tap, the arrow keys walk the lantern, walls stop it, following Hint clears room 1,
// Undo takes a key back, and a room left half done comes back paused.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = (fn, arg) => page.evaluate(fn, arg);
await page.goto(BASE + '#/escape');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/escape-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.es-wrap').getBoundingClientRect(), b = document.querySelector('.es-board').getBoundingClientRect(), k = document.querySelector('.es-keys').getBoundingClientRect();
  return { cell: window.arcade.game.cell, inside: b.left >= st.left && b.right <= st.right && b.top >= k.bottom && b.bottom <= st.bottom };
});
console.log('square size', fit.cell);
ok(fit.inside && fit.cell >= 44, 'the room fits: ' + JSON.stringify(fit));
ok(await G(() => !document.querySelector('.es-banner').hidden && window.arcade.game.loop.held), 'the room waits for a tap');
await page.locator('.es-banner').click();
await page.waitForFunction(() => !window.arcade.game.loop.held, null, { timeout: 3000 });
ok(await G(() => window.arcade.game.input.mode) === 'touch', 'no tilt here, so touch and keys steer');

// Walk by the arrow keys toward the middle of each square on Hint's way.
const KEY = { '0,-1': 'ArrowUp', '1,0': 'ArrowRight', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft' };
async function walkTo(i) {
  for (let guard = 0; guard < 400; guard++) {
    const d = await G(i => { const g = window.arcade.game, c = g.room.cols; return { dx: (i % c) + 0.5 - g.p.x, dy: Math.floor(i / c) + 0.5 - g.p.y, done: g.S.st.done, held: g.loop.held }; }, i);
    if (d.done || d.held || Math.hypot(d.dx, d.dy) < 0.12) return;
    const k = Math.abs(d.dx) > Math.abs(d.dy) ? KEY[`${Math.sign(d.dx)},0`] : KEY[`0,${Math.sign(d.dy)}`];
    await page.keyboard.down(k); await page.waitForTimeout(40); await page.keyboard.up(k);
  }
}
async function followHint() {
  const h = await G(() => { const g = window.arcade.game; g.showHint(); const h = g.hintNow; return h && { kind: h.kind, path: h.path, e: h.e, cols: g.room.cols }; });
  if (!h || h.kind === 'stuck') return h;
  for (const i of h.path) await walkTo(i);
  if (h.kind === 'door') {
    const dir = h.e & 1 ? ((h.e >> 1) === h.path[h.path.length - 1] ? 'ArrowDown' : 'ArrowUp') : ((h.e >> 1) === h.path[h.path.length - 1] ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.down(dir); await page.waitForTimeout(900); await page.keyboard.up(dir);
  }
  return h;
}
const first = await followHint();
console.log('first hint:', first.kind, '|', await G(() => document.querySelector('.toast')?.textContent));
ok(first.kind === 'key' && await G(() => window.arcade.game.S.st.got) === 1, 'the key was picked up');
await page.screenshot({ path: `${SHOTS}/escape-key.png` });
// a wall stops the lantern
const stuckAt = await G(() => ({ x: window.arcade.game.p.x, y: window.arcade.game.p.y }));
for (const k of ['ArrowLeft', 'ArrowUp']) { await page.keyboard.down(k); await page.waitForTimeout(700); await page.keyboard.up(k); }
const inside = await G(() => { const g = window.arcade.game; return g.p.x > 0.3 && g.p.y > 0.3 && g.p.x < g.room.cols - 0.3 && g.p.y < g.room.rows - 0.3; });
ok(inside, 'the walls hold: ' + JSON.stringify(stuckAt));
// Undo puts the key back and pauses
await page.click('.tool >> text=Undo');
ok(await G(() => window.arcade.game.S.st.got === 0 && window.arcade.game.loop.held), 'Undo took the key back and paused');
// a reload brings the room back, paused
await page.locator('.es-banner').click();
await page.waitForTimeout(200);
await followHint();
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const back = await G(() => ({ got: window.arcade.game.S.st.got, held: window.arcade.game.loop.held, banner: document.querySelector('.es-banner').textContent }));
ok(back.got === 1 && back.held, 'the room came back paused: ' + JSON.stringify(back));
console.log('after reload:', back.banner);
await page.locator('.es-banner').click();
await page.waitForFunction(() => !window.arcade.game.loop.held);
for (let k = 0; k < 8 && !(await G(() => window.arcade.game.S.st.done)); k++) {
  const h = await followHint();
  console.log('hint:', h && h.kind);
  if (k === 0) await page.screenshot({ path: `${SHOTS}/escape-door.png` });
}
ok(await G(() => window.arcade.game.S.st.done), 'following Hint cleared room 1');
await page.waitForTimeout(300);
console.log('banner:', await G(() => document.querySelector('.es-banner').textContent));
await page.screenshot({ path: `${SHOTS}/escape-cleared.png` });
await page.locator('.es-banner').click();
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.room.n) === 2, 'the next room opened');
// a late room, to see the small squares
await G(() => window.arcade.game.open(24));
await page.waitForTimeout(300);
console.log('room 24 square size', await G(() => window.arcade.game.cell));
await page.screenshot({ path: `${SHOTS}/escape-room24.png` });
// tilt: a phone that reports its lean steers by it, from the way it was held at the tap
const tilt = await phone(browser);
await tilt.page.addInitScript(() => {
  window.__lean = { beta: 40, gamma: 0 };
  setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, ...window.__lean })), 16);
});
await tilt.page.goto(BASE + '#/escape');
await tilt.page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await tilt.page.evaluate(() => window.arcade.game.open(1));
await tilt.page.locator('.es-banner').click();
await tilt.page.waitForFunction(() => !window.arcade.game.loop.held, null, { timeout: 3000 });
ok(await tilt.page.evaluate(() => window.arcade.game.input.mode) === 'tilt', 'a phone that reports its lean steers by tilt');
const x0 = await tilt.page.evaluate(() => window.arcade.game.p.x);
await tilt.page.waitForTimeout(400);
ok(Math.abs(await tilt.page.evaluate(() => window.arcade.game.p.x) - x0) < 0.01, 'held as it was at the tap, the walker stands still');
await tilt.page.evaluate(() => { window.__lean = { beta: 40, gamma: 14 }; });
await tilt.page.waitForTimeout(700);
const x1 = await tilt.page.evaluate(() => window.arcade.game.p.x);
console.log('leaning right moved the walker', (x1 - x0).toFixed(2), 'squares');
ok(x1 - x0 > 0.3, 'leaning right walks right');
errors.push(...tilt.errors);
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
