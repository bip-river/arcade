// Bubbles in the browser at phone size: the field fits, dragging shows the aim line and
// letting go shoots, Hint draws a whole path and the shot does what it says, Swap trades
// the two bubbles, a cleared board waits for a tap, and a saved game comes back.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/bubbles');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/bubbles-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.bb-wrap').getBoundingClientRect(), f = document.querySelector('.bb-field').getBoundingClientRect();
  const b = [...document.querySelectorAll('.bb-field > .bb-b:not(.bb-cur):not(.bb-next):not(.bb-fly)')].map(n => n.getBoundingClientRect());
  return { n: b.length, w: b[0].width, inside: f.left >= st.left && f.right <= st.right && f.top >= st.top && f.bottom <= st.bottom && b.every(r => r.left >= st.left - 1 && r.right <= st.right + 1) };
});
console.log('bubble size', fit.w);
ok(fit.n === 38 && fit.inside && fit.w >= 40, 'the field fits: ' + JSON.stringify(fit));
// drag: the aim line shows; let go: the shot is fired and lands
const box = await page.locator('.bb-field').boundingBox();
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.6);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5, { steps: 4 });
ok(await G(() => !document.querySelector('.bb-aim').hidden), 'dragging shows the aim line');
await page.screenshot({ path: `${SHOTS}/bubbles-aim.png` });
await page.mouse.up();
ok(await G(() => window.arcade.game.S.shots) === 1, 'letting go shoots');
await page.waitForFunction(() => !window.arcade.game.fly, null, { timeout: 4000 });
ok(await G(() => document.querySelector('.bb-fly').hidden && window.arcade.game.loop.held), 'the shot landed and the loop rests');
// follow the hint for a while: what it says is what happens
let swaps = 0;
for (let k = 0; k < 14; k++) {
  if (await G(() => window.arcade.game.S.ended)) break;
  await page.click('.tool >> text=Hint');
  const h = await G(() => { const g = window.arcade.game; return { shown: g.shown && { angle: g.shown.angle, popped: g.shown.popped || 0, why: g.shown.why }, swap: document.querySelector('.bb-next').classList.contains('hint') }; });
  if (k === 0) { await page.waitForTimeout(200); console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent)); await page.screenshot({ path: `${SHOTS}/bubbles-hint.png` }); }
  if (h.swap) { await page.click('.tool >> text=Swap'); swaps++; continue; }
  const before = await G(() => window.arcade.game.S.grid.filter(Boolean).length);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !window.arcade.game.fly, null, { timeout: 4000 });
  const after = await G(() => window.arcade.game.S.grid.filter(Boolean).length);
  if (h.shown.popped) ok(after < before, 'the hinted shot popped');
  await page.waitForTimeout(120);
}
await page.waitForTimeout(700);
ok(await G(() => { const g = window.arcade.game; return document.querySelectorAll('.bb-field > .bb-b:not(.bb-cur):not(.bb-next):not(.bb-fly):not(.bb-gone)').length === g.S.grid.filter(Boolean).length; }), 'the screen shows the bubbles the rules hold');
await page.screenshot({ path: `${SHOTS}/bubbles-play.png` });
// the whole aim line, from the menu's option
await G(() => window.arcade.game.setAimMode('full'));
await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.55);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.93, box.y + box.height * 0.52, { steps: 3 });
ok(await G(() => document.querySelector('.bb-aim circle').style.display !== 'none'), 'the whole line shows where it lands');
await page.screenshot({ path: `${SHOTS}/bubbles-full.png` });
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.99, { steps: 3 });
const shotsBefore = await G(() => window.arcade.game.S.shots);
await page.mouse.up();
ok(await G(() => window.arcade.game.S.shots) === shotsBefore, 'letting go below the launcher does not shoot');
await G(() => window.arcade.game.setAimMode('short'));
// a reload brings the game back
const saved = await G(() => ({ score: window.arcade.game.S.score, shots: window.arcade.game.S.shots }));
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
ok(await G(() => window.arcade.game.S.shots) === saved.shots, 'the saved game came back');
// misses lower the ceiling
await G(() => { const g = window.arcade.game; g.S.miss = g.S.allow - 1; g.S.grid.fill(0); g.S.grid[0] = 1; g.S.grid[7] = 2; g.S.cur = 3; g.S.next = 3; g.build(); });
await page.keyboard.press('Space');
await page.waitForFunction(() => !window.arcade.game.fly, null, { timeout: 4000 });
await page.waitForTimeout(450);
ok(await G(() => window.arcade.game.S.drop === 1 && document.querySelector('.bb-ceil').getBoundingClientRect().height > 30), 'the ceiling came down');
await page.screenshot({ path: `${SHOTS}/bubbles-lowered.png` });
// clear a board: it waits for a tap, then the next board is set
await G(() => { const g = window.arcade.game; g.S.grid.fill(0); g.S.grid[3] = 1; g.S.grid[4] = 1; g.S.cur = 1; g.S.next = 1; g.S.drop = 0; g.build(); });
await page.keyboard.press('Space');
await page.waitForSelector('.rt-banner:not([hidden])', { timeout: 5000 });
console.log('banner:', await G(() => document.querySelector('.rt-banner').textContent));
await page.screenshot({ path: `${SHOTS}/bubbles-cleared.png` });
const was = await G(() => window.arcade.game.S.board);
await page.locator('.rt-banner').click();
ok(await G(() => window.arcade.game.S.board) === was + 1 && await G(() => !window.arcade.game.S.ended), 'the next board is set');
// the end: a bubble at the line
await G(() => { const g = window.arcade.game; g.S.grid.fill(0); for (let r = 0; r < 12; r++) g.S.grid[r * 8 + 3] = 1 + (r % 2); g.S.grid[0] = 4; g.S.cur = 4; g.S.next = 4; g.S.miss = g.S.allow - 1; g.build(); });
await page.screenshot({ path: `${SHOTS}/bubbles-near.png` });
await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.3);
await page.waitForSelector('.dialog', { timeout: 5000 });
console.log('dialog:', await G(() => document.querySelector('.dialog h2')?.textContent), '|', await G(() => document.querySelector('.dialog p')?.textContent));
await page.screenshot({ path: `${SHOTS}/bubbles-over.png` });
console.log('swaps', swaps, errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
