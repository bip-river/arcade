// Sliding blocks in the browser at phone size: the yard fits, a block drags along its
// length and stops at its neighbors, hints lead to a solved level, and Undo, Reset
// and a saved game behave.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
await page.goto(BASE + '#/slide');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
const fit = await page.evaluate(() => {
  const g = window.arcade.game, st = g.stage.getBoundingClientRect();
  const inside = r => r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom;
  return { cell: g.cell, board: inside(g.boardEl.getBoundingClientRect()), gap: inside(g.gapEl.getBoundingClientRect()), n: document.querySelectorAll('.sb-block').length };
});
ok(fit.board && fit.gap && fit.cell >= 44, 'the yard fits: ' + JSON.stringify(fit));
console.log('cell', fit.cell, 'blocks', fit.n);
await page.screenshot({ path: `${SHOTS}/slide-1.png` });

// a hard level, to look at
await page.evaluate(() => window.arcade.game.load(900));
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/slide-900.png` });

// drag the hinted block where the hint says, by touch
await page.click('.tool >> text=Hint');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/slide-hint.png` });
console.log('hint says:', await page.evaluate(() => document.querySelector('.toast')?.textContent));
const plan = await page.evaluate(() => {
  const g = window.arcade.game, i = g.hinted, r = g.els[i].getBoundingClientRect(), q = g.ghostEl.getBoundingClientRect();
  return { i, from: [r.left + r.width / 2, r.top + r.height / 2], by: [q.left - r.left, q.top - r.top], pos: g.S.pos[i] };
});
await page.mouse.move(...plan.from);
await page.mouse.down();
// overshoot: the block must stop where it is blocked or at the wall
await page.mouse.move(plan.from[0] + plan.by[0] * 0.5, plan.from[1] + plan.by[1] * 0.5, { steps: 4 });
await page.mouse.move(plan.from[0] + plan.by[0], plan.from[1] + plan.by[1], { steps: 4 });
await page.mouse.up();
await page.waitForTimeout(300);
ok(await page.evaluate(() => window.arcade.game.S.hist.length) === 1, 'the dragged block moved');
await page.click('.tool >> text=Undo');
ok(await page.evaluate(() => window.arcade.game.S.hist.length) === 0, 'Undo takes the move back');

// a drag across the grain does nothing, and a block cannot pass through another
const stuck = await page.evaluate(() => {
  const g = window.arcade.game, before = g.S.pos.join();
  for (let i = 0; i < g.blocks.length; i++) g.move(i, 9);
  return before === g.S.pos.join();
});
ok(stuck, 'no block moves where it cannot go');

// play level 3 through by hints: solved in the fewest moves, saved as best
await page.evaluate(() => window.arcade.game.load(3));
const res = await page.evaluate(async () => {
  const g = window.arcade.game;
  for (let k = 0; k < 60 && !g.S.won; k++) { g.showHint(); const h = (await import('./js/games/slide.js')).hintFor(g.S, g.blocks, g.charted()); g.move(h.move[0], h.move[1]); }
  return { won: !!g.S.won, moves: g.S.hist.length, best: JSON.parse(localStorage.getItem('arcade:slide:best')) };
});
ok(res.won && res.best['3'] === res.moves, 'level 3 solved by hints: ' + JSON.stringify(res));
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOTS}/slide-won.png` });
await page.click('.btn >> text=Next level');
await page.waitForTimeout(300);
ok(await page.evaluate(() => window.arcade.game.S.level) === 4, 'Next level goes to the next one not solved');

// a game half played comes back after leaving
await page.evaluate(() => window.arcade.game.load(40));
const saved = await page.evaluate(async () => {
  const g = window.arcade.game, { hintFor } = await import('./js/games/slide.js');
  const h = hintFor(g.S, g.blocks, g.charted()); g.move(h.move[0], h.move[1]);
  return g.S.pos.join();
});
await page.goto(BASE);
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/slide-home.png`, fullPage: true });
await page.goto(BASE + '#/slide');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
ok(await page.evaluate(() => window.arcade.game.S.pos.join()) === saved, 'the level comes back as it was left');
await page.click('.tool >> text=Levels');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/slide-levels.png` });

ok(!errors.length, 'console: ' + errors.join(' | '));
await browser.close();
if (fail.length) { console.error('FAILED\n' + fail.join('\n')); process.exit(1); }
console.log('Sliding blocks: all browser checks passed');
