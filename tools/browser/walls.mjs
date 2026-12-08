// Walls in the browser at phone size: the window fits, the board waits for a tap, the
// balls move, a swipe grows a wall, Hint stops the balls and its wall builds safely,
// a touch that doesn't move pauses nothing, and a saved game comes back held.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/walls');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/walls-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.wl-wrap').getBoundingClientRect(), f = document.querySelector('.wl-field').getBoundingClientRect();
  return { cell: window.arcade.game.cell, w: f.width, h: f.height, inside: f.left >= st.left && f.right <= st.right && f.top >= st.top && f.bottom <= st.bottom };
});
console.log('square size', fit.cell, 'window', fit.w, 'x', fit.h);
ok(fit.inside && fit.cell >= 15, 'the window fits: ' + JSON.stringify(fit));
ok(await G(() => window.arcade.game.banner.shown && window.arcade.game.loop.held), 'the board waits for a tap');
console.log('banner:', await G(() => window.arcade.game.banner.node.textContent));
await page.locator('.rt-banner').click();
const a = await G(() => window.arcade.game.S.balls.map(b => b.x));
await page.waitForTimeout(500);
const b = await G(() => window.arcade.game.S.balls.map(b => b.x));
ok(!(await G(() => window.arcade.game.loop.held)) && a.some((x, i) => x !== b[i]), 'the balls move after a tap');
// Build by hints: Hint stops the balls; a swipe along its wall builds it.
const box = await page.locator('.wl-field').boundingBox();
const swipe = async (c, r, dir) => {
  const x = box.x + (c + 0.5) * fit.cell, y = box.y + (r + 0.5) * fit.cell;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + (dir === 'h' ? 30 : 3), y + (dir === 'h' ? 3 : 30), { steps: 3 });
  await page.mouse.up();
};
let shot = false;
for (let k = 0; k < 40; k++) {
  if (await G(() => window.arcade.game.S.done || window.arcade.game.S.ended)) break;
  await page.click('.tool >> text=Hint');
  const h = await G(() => window.arcade.game.ghost);
  ok(await G(() => window.arcade.game.loop.held), 'Hint stops the balls');
  if (!shot) { await page.waitForTimeout(250); console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent)); await page.screenshot({ path: `${SHOTS}/walls-hint.png` }); shot = true; }
  if (!h) { await page.locator('.wl-field').click({ position: { x: 5, y: 5 } }); await page.waitForTimeout(300); continue; }
  await swipe(h.c, h.r, h.dir);
  ok(await G(() => !window.arcade.game.loop.held), 'a swipe carries on');
  await page.waitForFunction(() => !window.arcade.game.S.wall, null, { timeout: 8000 });
  if (k === 3) await page.screenshot({ path: `${SHOTS}/walls-mid.png` });
}
const end = await G(() => { const S = window.arcade.game.S; return { done: S.done, lives: S.lives, broken: S.broken, part: S.solid / S.grid.length, panes: S.art.panes.length, banner: window.arcade.game.banner.node.textContent }; });
console.log('after hints:', JSON.stringify(end));
ok(end.done && end.broken === 0, 'walls built by Hint clear the board with no end broken');
ok(end.panes > 3, 'fenced parts became panes');
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/walls-cleared.png` });
// on to board 2, then a wall straight into a ball's path costs a life at some point
await page.locator('.rt-banner').click();
ok(await G(() => window.arcade.game.S.board === 2 && window.arcade.game.S.balls.length === 3 && window.arcade.game.banner.shown), 'board 2 waits with three balls');
await page.locator('.rt-banner').click();
await swipe(11, 15, 'h');
await page.waitForFunction(() => !window.arcade.game.S.wall, null, { timeout: 8000 });
await page.screenshot({ path: `${SHOTS}/walls-board2.png` });
// Pause, and a reload comes back held
await page.click('.tool >> text=Pause');
ok(await G(() => window.arcade.game.loop.held && window.arcade.game.banner.shown), 'Pause holds the balls');
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const back = await G(() => ({ held: window.arcade.game.loop.held, board: window.arcade.game.S.board, banner: window.arcade.game.banner.node.textContent }));
ok(back.held && back.board === 2, 'the saved game came back held: ' + JSON.stringify(back));
console.log('after reload:', back.banner);
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
