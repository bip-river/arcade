// Tic-tac-toe in the running app at iPhone size: the launcher's Opponents section, the
// first-visit "New game" sheet, a game against each level, marks drawing themselves, the
// hint and its reason, undo, a win and its line, statistics, resuming, a friend game,
// and Hard never losing over many games. Screenshots go to $SHOTS.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.waitForSelector('.game-card');
assert.deepEqual(await page.locator('.home-section').evaluateAll(n => n.map(x => x.firstChild.textContent)), ['Solitaire', 'Board and table', 'Puzzles', 'Motion', 'Pinball']);
const card = page.locator('.game-card', { hasText: 'Tic-tac-toe' });
await card.scrollIntoViewIfNeeded();
await page.waitForTimeout(1600);
await page.screenshot({ path: SHOTS + '/ttt-launcher.png' });
await card.click();

const state = () => page.evaluate(() => window.arcade.game.state);
const settle = async () => { await page.waitForFunction(() => { const s = window.arcade.game.state; return s.done || (!s.thinking && s.turn === s.human); }); };
const cell = i => page.locator('.ttt-cell').nth(i);
const status = () => page.locator('#status').innerText();

// First visit: the sheet asks who is playing.
await page.waitForSelector('.opp-setup');
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/ttt-setup.png' });
await page.getByRole('button', { name: 'Easy' }).click();
await page.getByRole('button', { name: 'You', exact: true }).click();
await page.getByRole('button', { name: 'Start' }).click();
assert.match(await status(), /Your turn\s*X/);
assert.match(await status(), /Computer\s*Easy/);

// A mark draws itself: its strokes are animated, and the computer answers after a pause.
await cell(4).click();
assert.equal(await page.locator('.ttt-mark.ttt-x path').first().evaluate(p => p.style.animationName), 'ttt-draw');
assert.equal(await page.getByRole('button', { name: 'Center, X' }).count(), 1);
const t0 = Date.now();
await settle();
assert.ok(Date.now() - t0 >= 500, 'the computer should not answer at once');
assert.equal((await state()).moves.length, 2);
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/ttt-play.png' });

// Tapping a taken square does nothing.
await cell(4).click();
assert.equal((await state()).moves.length, 2);

// Hint marks a square and says why.
await page.getByRole('button', { name: 'Hint' }).click();
assert.equal(await page.locator('.ttt-hint').count(), 1);
const why = await page.locator('.toast').innerText();
assert.match(why, /^(Top|Middle|Bottom|Center)[a-z ]*\. .{12,}/);
await page.waitForTimeout(300);
await page.screenshot({ path: SHOTS + '/ttt-hint.png' });

// Undo takes back the person's move and the reply.
await page.getByRole('button', { name: 'Undo' }).click();
assert.equal((await state()).moves.length, 0);
assert.equal(await page.locator('.ttt-mark').count(), 0);
assert.ok(await page.getByRole('button', { name: 'Undo' }).isDisabled());

// Follow the hints against Easy until a win (a hint is always a best move, and Easy slips).
let won = false;
for (let game = 0; game < 30 && !won; game++) {
  while (!(await state()).done) {
    await page.getByRole('button', { name: 'Hint' }).click();
    const at = await page.locator('.ttt-hint').evaluate(c => Math.floor(+c.getAttribute('cy') / 100) * 3 + Math.floor(+c.getAttribute('cx') / 100));
    await cell(at).click();
    await settle();
  }
  const s = await state();
  assert.notEqual(s.done.result, 'lost', 'following the hints never loses');
  await page.waitForSelector('.dialog');
  if (s.done.result === 'won') {
    won = true;
    assert.equal(await page.locator('.dialog h2').innerText(), 'You won!');
    assert.equal(await page.locator('.ttt-line').count(), 1);
    await page.waitForTimeout(700);
    await page.screenshot({ path: SHOTS + '/ttt-won.png' });
    await page.getByRole('button', { name: 'Close' }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: SHOTS + '/ttt-won-board.png' });
    assert.match(await status(), /Result\s*You won/);
  } else await page.getByRole('button', { name: 'New game' }).click();
}
assert.ok(won, 'a win against Easy within 30 games');
assert.ok((await state()).stats.won >= 1);

// Leaving and coming back keeps the finished board; a new game starts clean.
await page.locator('#btn-back').click();
await page.waitForTimeout(300);
assert.match(await page.locator('.game-card', { hasText: 'Tic-tac-toe' }).innerText(), /Won 1/);
await page.locator('.game-card', { hasText: 'Tic-tac-toe' }).click();
await page.waitForSelector('.ttt-line');
assert.equal(await page.locator('.opp-setup').count(), 0);
await page.getByRole('button', { name: 'New', exact: true }).click();
assert.equal(await page.locator('.ttt-mark').count(), 0);

// A game in progress comes back as it was.
await cell(0).click();
await settle();
const before = await state();
await page.reload();
await page.waitForSelector('.ttt-mark');
assert.deepEqual((await state()).moves, before.moves);

// Hard never loses: the person plays at random, many games, going first and second.
await page.locator('#btn-menu').click();
await page.getByRole('menuitem', { name: /Players/ }).click();
await page.getByRole('button', { name: 'Hard' }).click();
await page.getByRole('button', { name: 'Take turns' }).click();
await page.getByRole('button', { name: 'Start' }).click();
const tally = await page.evaluate(async () => {
  const g = window.arcade.game, out = { won: 0, lost: 0, tied: 0, second: 0 };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let n = 0; n < 12; n++) {
    if (g.state.human === 1) out.second++;
    while (!g.state.done) {
      const s = g.state;
      if (!s.thinking && s.turn === s.human) { const free = s.board.flatMap((c, i) => (c ? [] : [i])); g.tap(free[Math.floor(Math.random() * free.length)]); }
      await wait(60);
    }
    out[g.state.done.result]++;
    document.querySelectorAll('#overlay > *').forEach(n => n.remove());
    g.newGame();
  }
  return out;
});
assert.equal(tally.won, 0, JSON.stringify(tally));
assert.ok(tally.second >= 5 && tally.second <= 7, 'the two take turns to go first: ' + JSON.stringify(tally));
await page.evaluate(() => document.querySelectorAll('#overlay > *').forEach(n => n.remove()));

// With a friend: both marks are tapped, no level shows, and X's win is counted for X.
await page.locator('#btn-menu').click();
await page.getByRole('menuitem', { name: /Players/ }).click();
await page.getByRole('button', { name: 'A friend' }).click();
await page.getByRole('button', { name: 'Start' }).click();
assert.match(await status(), /X’s turn\s*X/);
assert.match(await status(), /Playing\s*A friend/);
for (const i of [0, 3, 1, 4]) await cell(i).click();
assert.match(await status(), /X’s turn/);
await page.getByRole('button', { name: 'Undo' }).click();           // one mark between friends
assert.equal((await state()).moves.length, 3);
await cell(4).click();
await cell(2).click();
await page.waitForSelector('.dialog');
assert.equal(await page.locator('.dialog h2').innerText(), 'X won!');
await page.waitForTimeout(500);
await page.screenshot({ path: SHOTS + '/ttt-friend-won.png' });
await page.getByRole('button', { name: 'Close' }).click();

// Statistics, rules and the guide.
await page.locator('#btn-menu').click();
await page.getByRole('menuitem', { name: /Statistics/ }).click();
assert.deepEqual(await page.locator('.dialog h3').allTextContents(), ['Computer, Easy', 'Computer, Medium', 'Computer, Hard', 'With a friend']);
await page.waitForTimeout(300);
await page.screenshot({ path: SHOTS + '/ttt-stats.png' });
await page.getByRole('button', { name: 'Close' }).click();
await page.locator('#btn-menu').click();
await page.getByRole('menuitem', { name: /Strategy/ }).click();
await page.waitForSelector('.dialog ol.tips li');
assert.equal(await page.locator('.dialog ol.tips li').count(), 7);
await page.getByRole('button', { name: 'Close' }).click();

// Back on the launcher the slate is gone.
await page.locator('#btn-back').click();
await page.waitForSelector('.game-card');
await page.waitForFunction(() => !document.querySelector('.play.ttt-on'));

assert.deepEqual(errors, []);
await browser.close();
console.log('tictactoe: ok');
