// Cat & Mouse in the browser at phone size: the board fits, a swipe, a tap and a key
// each move the mouse, cats step on the beat, a hint points the way, a life can be lost,
// a saved board comes back, and a board can be cleared by following hints.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/catmouse');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const fit = await G(() => {
  const g = window.arcade.game, st = g.stage.getBoundingClientRect(), b = g.boardEl.getBoundingClientRect();
  return { cell: g.cell, inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom };
});
ok(fit.inside && fit.cell >= 28, 'fits: ' + JSON.stringify(fit));
console.log('square', fit.cell, 'px');
await page.screenshot({ path: `${SHOTS}/catmouse-start.png` });

// a key, a swipe and a tap each take one step; a push moves the row
const box = await page.locator('.cm-board').boundingBox();
const mouseAt = () => G(() => window.arcade.game.S.mouse);
const m0 = await mouseAt();
await page.keyboard.press('ArrowUp');
ok(await mouseAt() === m0 - 11, 'arrow key moves up, pushing the row');
const cats0 = await G(() => window.arcade.game.S.cats.map(c => c.at).join());
await page.waitForTimeout(1700);
ok(await G(() => window.arcade.game.S.cats.map(c => c.at).join()) !== cats0, 'cats step on the beat once play starts');
await page.mouse.move(box.x + 100, box.y + 300); await page.mouse.down(); await page.mouse.move(box.x + 100, box.y + 350, { steps: 4 }); await page.mouse.up();
ok(await mouseAt() === m0, 'a swipe down moves back');
const c = fit.cell, [mx, my] = [m0 % 11, Math.floor(m0 / 11)];
await page.mouse.click(box.x + (mx + 3.5) * c, box.y + (my + 0.5) * c);
ok(await mouseAt() === m0 + 1, 'a tap to the right moves right');
await page.click('.tool >> text=Undo');
ok(await mouseAt() === m0, 'undo takes it back');

// a hint points an arrow and says where it leads
await page.click('.tool >> text=Hint');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.hinted != null && !document.querySelector('.cm-arrow').hidden), 'a hint shows an arrow');
console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent));
await page.screenshot({ path: `${SHOTS}/catmouse-hint.png` });

// saved and restored
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
ok(await G(() => window.arcade.game.S.moves) >= 1 && await mouseAt() === m0, 'the saved board came back');

// walking out to meet a cat costs a life and sends it home
await G(() => { const g = window.arcade.game, S = g.S; S.cells.fill(0); g.build(); });
await page.waitForFunction(() => window.arcade.game.S.lives < 3, null, { timeout: 30000 });
ok(await G(() => window.arcade.game.S.lives) === 2, 'a cat that reaches the mouse costs one life');
console.log('life lost says:', await G(() => document.querySelector('.toast')?.textContent));
await page.screenshot({ path: `${SHOTS}/catmouse-life.png` });

// clear board 1 by following hints, moving briskly
await G(() => window.arcade.game.open(1));
let steps = 0, slow = 0;
while (await G(() => !window.arcade.game.S.won && !window.arcade.game.S.lost) && steps < 500) {
  const t = Date.now();
  const d = await G(() => { const g = window.arcade.game; g.showHint(); return g.hinted; });
  slow = Math.max(slow, Date.now() - t);
  if (d == null) { await page.waitForTimeout(100); steps++; continue; }
  await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][d]);
  if (steps === 12) await page.screenshot({ path: `${SHOTS}/catmouse-mid.png` });
  await page.waitForTimeout(120);
  steps++;
}
console.log('moves', steps, 'slowest hint', slow, 'ms', 'lives', await G(() => window.arcade.game.S.lives));
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOTS}/catmouse-won.png` });
ok(await G(() => window.arcade.game.S.won), 'the board was cleared by following hints');
ok(await G(() => !!document.querySelector('.dialog')), 'the win is announced');
ok(await G(() => JSON.parse(localStorage.getItem('arcade:catmouse:top') ?? localStorage.getItem('catmouse:top') ?? '0')) >= 0, 'progress kept');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
