// Checkers in the browser at phone size: the New game sheet, play by hints against the
// computer (its moves come from the worker), Undo, a saved game coming back, a game with
// a friend where the board turns each move, and the end of a game with its statistics.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
const mine = () => page.waitForFunction(() => { const g = window.arcade.game; return g.S.over || (g.turns.isHuman && !g.busy); }, null, { timeout: 15000 });
// Plays the hinted move by tapping the piece and then each dot.
async function byHint() {
  await page.click('.tool >> text=Hint');
  await page.waitForFunction(() => window.arcade.game.hinted, null, { timeout: 8000 });
  const h = await G(() => window.arcade.game.hinted);
  await page.locator(`.ck-pc[data-sq="${h.from}"]`).tap();
  for (let j = 0; j < 8; j++) {
    const d = await G(() => { const g = window.arcade.game; if (!g.sel) return null; const o = g.options(); return o.length ? o[0].path[g.sel.prefix.length] : null; });
    if (d == null) break;
    await page.locator(`.ck-dot[data-sq="${d}"]`).tap();
    await page.waitForTimeout(120);
  }
}
await page.goto(BASE + '#/checkers');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(500);
ok(await G(() => !!document.querySelector('.opp-setup')), 'a first visit shows the New game sheet');
await page.screenshot({ path: `${SHOTS}/checkers-setup.png` });
await page.click('.opp-start');
const fit = await G(() => { const s = document.querySelector('.ck-wrap').getBoundingClientRect(), b = document.querySelector('.ck-board').getBoundingClientRect(), p = document.querySelector('.ck-pc').getBoundingClientRect(); return { inside: b.left >= s.left && b.right <= s.right && b.top >= s.top && b.bottom <= s.bottom, square: p.width, n: document.querySelectorAll('.ck-pc').length }; });
console.log('square size', fit.square);
ok(fit.inside && fit.n === 24 && fit.square >= 44, 'the board fits: ' + JSON.stringify(fit));
for (let k = 0; k < 8; k++) { await mine(); if (await G(() => !!window.arcade.game.S.over)) break; await byHint(); }
await mine();
ok(await G(() => window.arcade.game.S.ply) >= 12, 'moves were played both ways');
ok(await G(() => !!window.arcade.game.worker), 'the computer thinks in a worker');
await page.screenshot({ path: `${SHOTS}/checkers-play.png` });
const ply = await G(() => window.arcade.game.S.ply);
await page.click('.tool >> text=Undo');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.S.ply) === ply - 2, 'Undo takes back your move and the reply');
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
ok(await G(() => window.arcade.game.S.ply) === ply - 2, 'the game comes back as it was');
// With a friend, the board turning each move.
await G(() => window.arcade.game.newGame({ mode: 'friend', level: 'medium', side: 'first', jumps: 'must', turn: 'turns' }));
await byHint();
await page.waitForTimeout(900);
ok(await G(() => document.querySelector('.ck-board').classList.contains('flip')), 'the board turns for the second player');
await page.screenshot({ path: `${SHOTS}/checkers-friend.png` });
// The end of a game: one jump takes the last piece.
await G(() => {
  const g = window.arcade.game;
  g.newGame({ mode: 'computer', level: 'easy', side: 'first', jumps: 'must', turn: 'still' });
  g.S.b.fill(0); g.S.b[44] = 1; g.S.b[35] = -1; g.S.seen = {}; g.render(); g.turn();
});
await byHint();
await page.waitForSelector('.dialog');
ok((await page.textContent('.dialog h2')) === 'You won!', 'a win is announced');
console.log('end:', await page.textContent('.dialog'));
await page.screenshot({ path: `${SHOTS}/checkers-won.png` });
ok(await G(() => JSON.parse(localStorage.getItem('arcade:stats:checkers-easy')).won === 1), 'the win is counted');
if (errors.length) fail.push('console: ' + errors.join(' | '));
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'checkers ok');
await browser.close();
process.exit(fail.length ? 1 : 0);
