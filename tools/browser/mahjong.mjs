// Mahjong in the browser at phone size: each shape fits, a game can be played through
// by hints, and Undo, Shuffle and a saved game behave.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
await page.goto(BASE + '#/mahjong');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
for (const id of ['tower', 'steps', 'gate', 'castle']) {
  const fit = await page.evaluate(id => {
    const g = window.arcade.game; g.setLayout(id);
    const st = g.stage.getBoundingClientRect(), tiles = [...document.querySelectorAll('.mj-tile')].map(t => t.getBoundingClientRect());
    return { n: tiles.length, w: tiles[0].width, inside: tiles.every(r => r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom) };
  }, id);
  ok(fit.n === 84 && fit.inside, `${id}: ${JSON.stringify(fit)}`);
  console.log(id, 'tile width', fit.w);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/mahjong-${id}.png` });
}
// free tiles bright, blocked ones shaded; tapping a blocked tile outlines what holds it
const marks = await page.evaluate(() => {
  const g = window.arcade.game;
  const tiles = [...document.querySelectorAll('.mj-tile:not(.gone)')];
  const blocked = tiles.filter(t => t.classList.contains('blocked'));
  const covered = blocked.filter(t => t.classList.contains('covered')), held = blocked.find(t => !t.classList.contains('covered'));
  g.tap(+covered[0].dataset.i);
  return { mark: g.boardEl.dataset.mark, which: g.boardEl.dataset.which, free: tiles.filter(t => t.classList.contains('free')).length, blocked: blocked.length, holds: document.querySelectorAll('.mj-tile.holds').length,
    shade: getComputedStyle(covered[0], '::after').opacity, sideShade: held ? getComputedStyle(held, '::after').opacity : '0' };
});
// only tiles with a tile on top are shaded; a tile held in at the sides looks free
ok(marks.mark === 'dim' && marks.which === 'covered' && marks.free > 0 && marks.holds > 0 && +marks.shade > 0.3 && +marks.sideShade === 0, 'marking: ' + JSON.stringify(marks));
// tap a blocked tile, a free one, then its match
await page.click('.tool >> text=Hint');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/mahjong-hint.png` });
const hinted = await page.evaluate(() => [...document.querySelectorAll('.mj-tile.hint')].map(t => +t.dataset.i));
ok(hinted.length === 2, 'a hint rings two tiles');
console.log('hint says:', await page.evaluate(() => document.querySelector('.toast')?.textContent));
for (const i of hinted) await page.evaluate(i => window.arcade.game.tap(i), i);
ok(await page.evaluate(() => window.arcade.game.S.hist.length) === 1, 'the hinted pair was taken');
await page.click('.tool >> text=Undo');
ok(await page.evaluate(() => window.arcade.game.S.hist.length) === 0, 'undo puts it back');
// play through on hints, shuffling once on the way
let steps = 0, slow = 0;
while (await page.evaluate(() => !window.arcade.game.S.won) && steps < 60) {
  if (steps === 10) { await page.click('.tool >> text=Shuffle'); ok(await page.evaluate(() => window.arcade.game.S.shuffles) === 1, 'shuffle'); }
  if (steps === 20) { await page.reload(); await page.waitForFunction(() => window.arcade.game && window.arcade.game.S); ok(await page.evaluate(() => window.arcade.game.S.hist.length) === 21, 'the saved game came back'); await page.screenshot({ path: `${SHOTS}/mahjong-mid.png` }); }
  const t = Date.now();
  await page.click('.tool >> text=Hint');
  slow = Math.max(slow, Date.now() - t);
  const pair = await page.evaluate(() => window.arcade.game.hinted);
  if (!pair) { fail.push('no hint at step ' + steps + ': ' + await page.evaluate(() => document.querySelector('.toast')?.textContent)); break; }
  for (const i of pair) await page.locator(`.mj-tile[data-i="${i}"]`).click();
  steps++;
}
console.log('pairs taken', steps, 'slowest hint', slow, 'ms');
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOTS}/mahjong-won.png` });
ok(await page.evaluate(() => window.arcade.game.S.won), 'the board was cleared');
ok(await page.evaluate(() => !!document.querySelector('.dialog')), 'the win is announced');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
