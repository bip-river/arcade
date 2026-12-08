// Go in the real app at iPhone size: the New game sheet, placing stones, the computer
// answering, a refused move, Hint, Undo, passing, counting, the result and the statistics;
// then the full board with a friend and its magnifier; then the guide's pictures.
// Run from the repo root with the app served on :8080. Screenshots go to $SHOTS.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE + '#/go');
await page.waitForSelector('.opp-setup');
await page.screenshot({ path: `${SHOTS}/go-setup.png` });
await page.click('.opp-start');
await page.waitForSelector('.go-board svg');
const game = () => page.evaluate(() => { const g = window.arcade.game; return { n: g.S.n, moves: g.S.moves.slice(), phase: g.S.phase, done: g.S.done, human: g.turns.isHuman, dead: g.S.dead.length }; });
const spot = async (c, r) => {
  const box = await page.locator('.go-board').boundingBox();
  const n = (await game()).n, s = (n - 1) * 100 + 124;
  return { x: box.x + ((62 + c * 100) / s) * box.width, y: box.y + ((62 + r * 100) / s) * box.height };
};
const tapPoint = async (c, r) => { const p = await spot(c, r); await page.touchscreen.tap(p.x, p.y); };
const myTurn = () => page.waitForFunction(() => { const g = window.arcade.game; return g.turns.isHuman && !g.turns.thinking; }, null, { timeout: 15000 });

// A stone, and the computer's answer.
await tapPoint(4, 4);
await myTurn();
let g = await game();
assert.equal(g.moves.length, 2, 'the computer answered');
assert.equal(g.moves[0], 40);
// A taken point is refused quietly.
await tapPoint(4, 4);
assert.equal((await game()).moves.length, 2);
await tapPoint(2, 6); await myTurn();
await tapPoint(6, 2); await myTurn();
await page.screenshot({ path: `${SHOTS}/go-play.png` });

// Hint rings a point and says something.
await page.click('.tool:has-text("Hint")');
await page.waitForSelector('.go-hint', { timeout: 15000 });
assert.ok((await page.locator('.toast').textContent()).length > 5);
await page.screenshot({ path: `${SHOTS}/go-hint.png` });

// Undo takes back the player's move and the computer's.
await page.click('.tool:has-text("Undo")');
assert.equal((await game()).moves.length, 4);

// Leaving and coming back keeps the game.
await page.goto(BASE + '#/');
await page.waitForSelector('.game-card');
await page.screenshot({ path: `${SHOTS}/go-launcher.png`, fullPage: true });
await page.goto(BASE + '#/go');
await page.waitForSelector('.go-board svg');
assert.equal((await game()).moves.length, 4);

// Pass until the game is counted (the computer may play on for a while first).
for (let k = 0; k < 120 && (await game()).phase === 'play'; k++) {
  await myTurn();
  if ((await game()).phase !== 'play') break;
  await page.click('.tool:has-text("Pass")');
  await page.waitForTimeout(150);
  await page.waitForFunction(() => { const x = window.arcade.game; return x.S.phase !== 'play' || (x.turns.isHuman && !x.turns.thinking); }, null, { timeout: 20000 });
}
g = await game();
assert.equal(g.phase, 'count', 'two passes start the count');
await page.screenshot({ path: `${SHOTS}/go-count.png` });
// Tapping a group marks it dead or alive.
const before = g.dead;
const stone = await page.evaluate(() => { const x = window.arcade.game, b = x.G.board; for (let i = 0; i < 81; i++) if (b.color[b.at(i)] === 2) return i; return -1; });
await tapPoint(stone % 9, Math.floor(stone / 9));
assert.notEqual((await game()).dead, before);
await page.screenshot({ path: `${SHOTS}/go-count-toggled.png` });
await tapPoint(stone % 9, Math.floor(stone / 9));
assert.equal((await game()).dead, before);
await page.click('.tool:has-text("Done")');
await page.waitForSelector('.dialog');
await page.screenshot({ path: `${SHOTS}/go-result.png` });
const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade:stats:go-medium')));
assert.equal(stats.played, 1);
await page.click('.dialog .btn:has-text("New game")');
await page.waitForSelector('.opp-setup');

// The full board with a friend: the magnifier shows while a finger is down.
await page.click('.opp-seg button:has-text("A friend")');
await page.click('.opp-seg button:has-text("19 by 19")');
await page.screenshot({ path: `${SHOTS}/go-setup-friend.png` });
await page.click('.opp-start');
await page.waitForFunction(() => window.arcade.game.S.n === 19);
for (const [c, r] of [[15, 3], [3, 15], [3, 3], [15, 15], [9, 9]]) await tapPoint(c, r);
assert.equal((await game()).moves.length, 5);
const p = await spot(6, 10);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x - 30, y: p.y + 20 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
await page.waitForSelector('.go-loupe:not([hidden])');
await page.screenshot({ path: `${SHOTS}/go-19-loupe.png` });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
g = await game();
assert.equal(g.moves[5], 10 * 19 + 6, 'the stone went where the finger lifted');
assert.ok(await page.locator('.go-loupe').isHidden());
await page.click('.tool:has-text("Undo")');
assert.equal((await game()).moves.length, 5);

// 13 by 13 against the computer, playing White: the computer opens.
await page.click('.tool:has-text("New")');
await page.click('.opp-seg button:has-text("Computer")');
await page.click('.opp-seg button:has-text("13 by 13")');
await page.click('.opp-seg button:has-text("White")');
await page.click('.opp-seg button:has-text("Hard")');
await page.click('.opp-start');
await page.waitForFunction(() => { const x = window.arcade.game; return x.S.n === 13 && x.S.moves.length === 1 && x.turns.isHuman; }, null, { timeout: 20000 });
await page.screenshot({ path: `${SHOTS}/go-13.png` });

// The guide and its pictures.
await page.click('#btn-menu');
await page.click('.sheet-item:has-text("Strategy")');
await page.waitForSelector('.fig-go svg');
await page.screenshot({ path: `${SHOTS}/go-guide.png` });
const figs = page.locator('.fig-go');
await figs.nth(2).scrollIntoViewIfNeeded();
await page.screenshot({ path: `${SHOTS}/go-guide-2.png` });

assert.deepEqual(errors, []);
console.log('go: ok');
await browser.close();
