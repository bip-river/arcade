// Chess in the browser at phone size: the New game sheet for a first-time player, the board
// fits, tap-tap and drag both move, the computer answers (through its worker), Hint marks a
// move and says why, Undo takes back a pair, a pawn asks what to become, a mate ends the
// game and is counted, a saved game comes back, and the three ways the board can sit for
// two players. Screenshots of each.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = (fn, a) => page.evaluate(fn, a);
const sqXY = name => G(n => {
  const g = window.arcade.game, r = document.querySelector('.ch-board').getBoundingClientRect(), s = g.size;
  const f = n.charCodeAt(0) - 97, k = n.charCodeAt(1) - 49;
  const [x, y] = g.flipped ? [7 - f, k] : [f, 7 - k];
  return [r.left + (x + 0.5) * s, r.top + (y + 0.5) * s];
}, name);
const tap = async name => { const [x, y] = await sqXY(name); await page.mouse.click(x, y); };
const count = () => G(() => window.arcade.game.pos.moveCount());

await page.goto(BASE + '#/chess');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.pos);
await page.waitForTimeout(400);
ok(await page.locator('.opp-setup').count() === 1, 'a first-time player gets the New game sheet');
await page.screenshot({ path: `${SHOTS}/chess-setup.png` });
await page.click('.opp-start');
await page.waitForTimeout(300);
const fit = await G(() => {
  const st = document.querySelector('.ch-wrap').getBoundingClientRect(), b = document.querySelector('.ch-board').getBoundingClientRect();
  return { cell: window.arcade.game.size, inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom, pieces: document.querySelectorAll('.ch-piece').length };
});
console.log('square size', fit.cell);
ok(fit.inside && fit.cell >= 40 && fit.pieces === 32, 'the board fits: ' + JSON.stringify(fit));
await page.screenshot({ path: `${SHOTS}/chess-start.png` });

// tap, tap
await tap('e2');
ok(await G(() => document.querySelectorAll('.ch-marks .dot').length) === 2, 'a picked-up pawn shows its two squares');
await page.screenshot({ path: `${SHOTS}/chess-select.png` });
await tap('e4');
ok(await count() >= 1, 'tap, tap moves');
await page.waitForFunction(() => window.arcade.game.pos.moveCount() === 2, null, { timeout: 8000 }).catch(() => {});
ok(await count() === 2, 'the computer answers');
ok(await G(() => !window.arcade.game.noWorker && !!window.arcade.game.worker), 'the computer thinks in a worker');
await page.waitForTimeout(500);

// drag
{
  const [x1, y1] = await sqXY('g1'), [x2, y2] = await sqXY('f3');
  await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 }); await page.mouse.move(x2, y2, { steps: 4 }); await page.mouse.up();
  ok(await G(() => (window.arcade.game.pos.b[0x25] & 7) === 2), 'dragging moves a knight');
  await page.waitForFunction(() => window.arcade.game.pos.moveCount() === 4, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
}
// hint
await page.click('.tool >> text=Hint');
await page.waitForFunction(() => window.arcade.game.hinted, null, { timeout: 5000 }).catch(() => {});
ok(await G(() => !!window.arcade.game.hinted && document.querySelectorAll('.ch-marks .hint').length === 2), 'Hint marks a move');
const said = await G(() => (document.querySelector('.toast') || {}).textContent);
console.log('hint:', said);
ok(said && said.length > 8, 'Hint says the move');
await page.screenshot({ path: `${SHOTS}/chess-hint.png` });
// undo takes back the pair
await page.click('.tool >> text=Undo');
ok(await count() === 2, 'Undo takes back your move and the answer');
// a saved game comes back
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.pos);
ok(await count() === 2, 'the game comes back after leaving');

// A pawn about to arrive, and a mate in one, set up directly.
const setPos = fen => G(f => { const g = window.arcade.game; g.turns.stop(); g.pos.load(f); g.over = null; g.begin(false); }, fen);
await setPos('8/4P1k1/8/8/8/8/6K1/8 w - - 0 1');
await tap('e7'); await tap('e8');
ok(await G(() => !document.querySelector('.ch-promo').hidden), 'a pawn at the far side asks what to become');
await page.screenshot({ path: `${SHOTS}/chess-promote.png` });
await page.locator('.ch-promo button').nth(3).dispatchEvent('pointerdown');
ok(await G(() => (window.arcade.game.pos.b[0x74] & 7) === 2), 'and becomes the piece chosen (a knight)');
await setPos('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
await tap('d1'); await tap('d8');
await page.waitForSelector('.dialog', { timeout: 4000 }).catch(() => {});
const title = await G(() => (document.querySelector('.dialog h2') || {}).textContent);
ok(title === 'You won!', 'checkmate ends the game: ' + title);
ok(await G(() => JSON.parse(localStorage.getItem('arcade:stats:chess-medium')).won === 1), 'and the win is counted');
await page.screenshot({ path: `${SHOTS}/chess-won.png` });
await page.click('.dialog .btn >> text=Close');

// Two players: the three ways the board can sit.
for (const view of ['fixed', 'turn', 'table']) {
  await G(v => window.arcade.game.newGame({ mode: 'friend', level: 'medium', side: 'white', view: v }), view);
  await tap('d2'); await tap('d4');
  await page.waitForTimeout(1100);
  const flipped = await G(() => window.arcade.game.flipped);
  ok(flipped === (view === 'turn'), `${view}: the board ${view === 'turn' ? 'turns' : 'stays'}`);
  if (view === 'table') ok(await G(() => document.querySelectorAll('.ch-piece.far').length) === 16, 'face to face: Black’s pieces face Black');
  await tap('d7'); await tap('d5');
  ok(await count() === 2, `${view}: Black moves by hand`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SHOTS}/chess-friend-${view}.png` });
}
// playing Black against the computer: the board faces Black and the computer opens
await G(() => window.arcade.game.newGame({ mode: 'computer', level: 'easy', side: 'black', view: 'fixed' }));
await page.waitForFunction(() => window.arcade.game.pos.moveCount() === 1, null, { timeout: 8000 }).catch(() => {});
ok(await G(() => window.arcade.game.flipped) && await count() === 1, 'as Black, the board faces you and the computer moves first');
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/chess-black.png` });
// the launcher
await page.goto(BASE + '#/');
await page.waitForTimeout(500);
await page.locator('text=Chess').first().scrollIntoViewIfNeeded();
await page.screenshot({ path: `${SHOTS}/chess-launcher.png` });

ok(!errors.length, 'console errors: ' + errors.join(' | '));
console.log(fail.length ? 'FAILED\n  ' + fail.join('\n  ') : 'chess: all good');
await browser.close();
process.exit(fail.length ? 1 : 0);
