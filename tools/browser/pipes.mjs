// Pipes in the browser at phone size: the board fits under the row of pieces, the board
// waits for a tap, pieces go down where tapped, Hint rings a square, the water runs and a
// board ends and a saved game comes back held.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/pipes');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/pipes-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.pp-wrap').getBoundingClientRect(), cells = [...document.querySelectorAll('.pp-cell')].map(c => c.getBoundingClientRect());
  const q = document.querySelector('.pp-queue').getBoundingClientRect();
  return { n: cells.length, w: cells[0].width, inside: cells.every(r => r.left >= st.left && r.right <= st.right && r.top >= q.bottom && r.bottom <= st.bottom) };
});
console.log('square size', fit.w);
ok(fit.n === 63 && fit.inside && fit.w >= 44, 'the board fits: ' + JSON.stringify(fit));
ok(await G(() => !document.querySelector('.pp-banner').hidden), 'the board waits for a tap');
// the first tap starts the board; then lay by hints for a while
await page.locator('.pp-banner').click();
ok(await G(() => !window.arcade.game.S.held), 'tap to go');
for (let k = 0; k < 6; k++) {
  await page.click('.tool >> text=Hint');
  const i = await G(() => window.arcade.game.hinted);
  if (i < 0) break;
  await page.locator(`.pp-cell[data-i="${i}"]`).click();
  await page.waitForTimeout(150);
}
ok(await G(() => window.arcade.game.S.laid) >= 4, 'pieces were laid');
await page.click('.tool >> text=Hint');
await page.waitForTimeout(300);
console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent));
await page.screenshot({ path: `${SHOTS}/pipes-hint.png` });
// Flow: water starts now
await page.click('.tool >> text=Flow');
await page.waitForTimeout(2600);
ok(await G(() => window.arcade.game.S.wait === 0 && window.arcade.game.S.head.f > 0 || window.arcade.game.S.filled > 0), 'the water is running');
await page.screenshot({ path: `${SHOTS}/pipes-flowing.png` });
// a reload holds the water
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const back = await G(() => ({ held: window.arcade.game.S.held, laid: window.arcade.game.S.laid, banner: document.querySelector('.pp-banner').textContent }));
ok(back.held && back.laid >= 4, 'the saved game came back held: ' + JSON.stringify(back));
console.log('after reload:', back.banner);
// hurry it to the end
await page.locator('.pp-banner').click();
await page.click('.tool >> text=Flow');
await page.waitForFunction(() => window.arcade.game.S.ended || window.arcade.game.S.board > 1, null, { timeout: 15000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${SHOTS}/pipes-end.png` });
console.log('board ended; filled', await G(() => window.arcade.game.S.filled), 'dialog', await G(() => document.querySelector('.dialog h2')?.textContent || 'none'));
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
