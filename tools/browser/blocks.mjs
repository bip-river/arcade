// Blocks in the browser at phone size: the well fits, the game waits for a tap, a drag
// slides, a tap turns, a swipe drops, Hint outlines a place, Keep sets a shape aside,
// a menu pauses it, and a saved game comes back paused.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/blocks');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/blocks-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.bk-wrap').getBoundingClientRect(), w = document.querySelector('.bk-well').getBoundingClientRect(), top = document.querySelector('.bk-top').getBoundingClientRect();
  return { cell: window.arcade.game.cell, inside: w.left >= st.left && w.right <= st.right && w.top >= top.bottom && w.bottom <= st.bottom, w: w.width, h: w.height };
});
console.log('square size', fit.cell);
ok(fit.inside && fit.cell >= 26, 'the well fits: ' + JSON.stringify(fit));
ok(await G(() => window.arcade.game.loop.held && window.arcade.game.banner.shown), 'the game waits for a tap');
await page.locator('.rt-banner').click();
ok(await G(() => !window.arcade.game.loop.held), 'tap to go');
const box = await page.locator('.bk-well').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
const touch = async (pts, gap = 16) => {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await send('touchStart', ...pts[0]);
  for (const p of pts.slice(1)) { await page.waitForTimeout(gap); await send('touchMove', ...p); }
  await page.waitForTimeout(gap); await send('touchEnd');
  await cdp.detach();
};
// a drag right by about three squares
const x0 = await G(() => window.arcade.game.S.cur.x);
await touch(Array.from({ length: 12 }, (_, i) => [cx + i * fit.cell * 0.3, cy]));
const x1 = await G(() => window.arcade.game.S.cur.x);
ok(x1 > x0, `a drag slides the shape: ${x0} to ${x1}`);
// a tap turns (unless it is the square)
const before = await G(() => ({ p: window.arcade.game.S.cur.p, o: window.arcade.game.S.cur.o }));
await touch([[cx, cy]]);
const after = await G(() => window.arcade.game.S.cur.o);
ok(before.p === 4 || after !== before.o, 'a tap turns the shape');
// Hint outlines a place
await page.click('.tool >> text=Hint');
await page.waitForTimeout(250);
console.log('hint says:', await G(() => document.querySelector('.bk-say')?.textContent));
ok(await G(() => !!window.arcade.game.hinted), 'Hint outlines a place');
await page.screenshot({ path: `${SHOTS}/blocks-hint.png` });
// a swipe down drops
await touch([[cx, cy - 60], [cx, cy - 30], [cx, cy + 10], [cx, cy + 60], [cx, cy + 110]], 12);
await page.waitForTimeout(200);
ok(await G(() => window.arcade.game.S.pieces) === 1, 'a swipe down drops the shape');
// Keep
const cur = await G(() => window.arcade.game.S.cur.p);
await page.click('.tool >> text=Keep');
ok(await G(() => window.arcade.game.S.kept) === cur, 'Keep sets the shape aside');
// play on by hints for a while
for (let k = 0; k < 14; k++) {
  await page.click('.tool >> text=Hint');
  await G(() => { const g = window.arcade.game, S = g.S, h = g.hinted; if (h && S.cur) { S.cur.o = h.o; S.cur.x = h.x; g.dropNow(); } });
  await page.waitForTimeout(380);
}
await page.screenshot({ path: `${SHOTS}/blocks-play.png` });
ok(await G(() => window.arcade.game.S.pieces) >= 10, 'shapes were set down');
// the menu pauses; closing it leaves the game waiting
await page.click('#btn-menu');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.loop.held), 'the menu pauses the game');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/blocks-paused.png` });
ok(await G(() => window.arcade.game.loop.held && window.arcade.game.banner.shown && document.querySelector('.rt-banner b').textContent === 'Paused'), 'it stays paused until a tap');
// a reload brings the game back paused
const pieces = await G(() => window.arcade.game.S.pieces);
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const back = await page.evaluate(() => ({ pieces: window.arcade.game.S.pieces, held: window.arcade.game.loop.held }));
ok(back.pieces === pieces && back.held, 'the saved game came back paused: ' + JSON.stringify(back) + ' was ' + pieces);
// fill the well: the game ends
await page.locator('.rt-banner').click();
await G(() => { const g = window.arcade.game; for (let i = 0; i < 80 && !g.S.over; i++) { if (g.S.cur) g.dropNow(); else g.tick(0.4); } });
await page.waitForTimeout(1300);
await page.screenshot({ path: `${SHOTS}/blocks-over.png` });
console.log('ended:', await G(() => window.arcade.game.S.over), 'dialog:', await G(() => document.querySelector('.dialog h2')?.textContent || 'none'));
ok(await G(() => window.arcade.game.S.over && !!document.querySelector('.dialog')), 'the game ends when the well is full');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
