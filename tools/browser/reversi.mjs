// Reversi in the running app at iPhone size: the launcher card, the first-visit "New game"
// sheet, a game against the computer with dots, discs turning, Hint and its reason, Undo,
// a whole game played out to its end dialog, the quick board, and a friend game.
// Screenshots go to $SHOTS.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.waitForSelector('.game-card');
const card = page.locator('.game-card', { hasText: 'Reversi' });
await card.scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
await page.screenshot({ path: SHOTS + '/rv-launcher.png' });
await card.click();

const state = () => page.evaluate(() => window.arcade.game.state);
const mine = () => page.waitForFunction(() => { const s = window.arcade.game.state; return s.S.over || (!s.thinking && !s.busy && s.turn === s.human); }, null, { timeout: 20000 });

await page.waitForSelector('.opp-setup');
await page.waitForTimeout(300);
await page.screenshot({ path: SHOTS + '/rv-setup.png' });
await page.getByRole('button', { name: 'Easy' }).click();
await page.getByRole('button', { name: 'You', exact: true }).click();
await page.getByRole('button', { name: 'Start' }).click();
await mine();
assert.equal(await page.locator('.rv-sq.can').count(), 4);
await page.screenshot({ path: SHOTS + '/rv-start.png' });

// Tapping a square that turns nothing says so.
await page.locator('.rv-sq').nth(0).click();
assert.match(await page.locator('.toast').innerText(), /turns no discs/);

// A move turns a disc, the computer answers after a pause.
const first = (await state()).moves[0];
await page.locator('.rv-sq').nth(first).click();
await page.waitForTimeout(150);
await page.screenshot({ path: SHOTS + '/rv-turning.png' });
await mine();
assert.equal((await state()).S.ply, 2);

await page.getByRole('button', { name: 'Hint' }).click();
await page.waitForSelector('.rv-sq.hint');
assert.ok((await page.locator('.toast').innerText()).length > 12);
await page.screenshot({ path: SHOTS + '/rv-hint.png' });

await page.getByRole('button', { name: 'Undo' }).click();
await mine();
assert.equal((await state()).S.ply, 0);

// Play it out: the person always takes the first dotted square.
for (let k = 0; k < 80; k++) {
  await mine();
  const s = await state();
  if (s.S.over) break;
  await page.locator('.rv-sq').nth(s.moves[0]).click();
  if (k === 12) await page.screenshot({ path: SHOTS + '/rv-middle.png' });
}
await page.waitForSelector('.dialog, [role="dialog"]', { timeout: 8000 });
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/rv-end.png' });
const s = await state();
assert.equal(s.S.over, true);
assert.equal(s.stats.won + s.stats.lost + s.stats.tied, 1);

// The quick board, with a friend.
await page.getByRole('button', { name: 'Close' }).click();
await page.getByRole('button', { name: 'New', exact: true }).click();
await page.waitForSelector('.opp-setup');
await page.getByRole('button', { name: 'A friend' }).click();
await page.getByRole('button', { name: '6 by 6, quick' }).click();
await page.getByRole('button', { name: 'Start' }).click();
await page.waitForTimeout(400);
assert.equal(await page.locator('.rv-sq').count(), 36);
await page.locator('.rv-sq').nth((await state()).moves[0]).click();
await page.waitForTimeout(700);
assert.equal((await state()).S.turn, -1);
await page.screenshot({ path: SHOTS + '/rv-friend6.png' });

assert.deepEqual(errors, []);
console.log('reversi: ok');
await browser.close();
