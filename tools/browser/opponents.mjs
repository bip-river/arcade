// The shared parts of the Opponents games, in the running app: the launcher's sections
// (with a stand-in game, until a real one is there), the "New game" sheet, the cover for
// handing the phone over, and the statistics. Screenshots go to $SHOTS.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.waitForSelector('.game-card');

// With solo games only, the launcher has no headings.
const real = await page.evaluate(async () => (await import('./js/games/registry.js')).GAMES.some(g => g.section === 'opponents'));
if (!real) {
  assert.equal(await page.locator('.home-section').count(), 0);
  await page.evaluate(async () => {
    const { GAMES } = await import('./js/games/registry.js');
    GAMES.push({ ...GAMES[0], id: 'standin', name: 'Stand-in', blurb: 'Computer or a friend', section: 'opponents' });
  });
  await page.locator('.game-card').first().click();
  await page.locator('#btn-back').click();
}
assert.deepEqual(await page.locator('.home-section').evaluateAll(n => n.map(x => x.firstChild.textContent)), ['Solo', 'Opponents']);
await page.locator('.home-section').last().scrollIntoViewIfNeeded();
await page.waitForTimeout(1500);
await page.screenshot({ path: SHOTS + '/opponents-launcher.png' });

// The "New game" sheet.
await page.evaluate(async () => {
  const O = await import('./js/core/opponents.js');
  window.O = O;
  O.askSetup({
    id: 'standin', setup: O.loadSetup('standin', { first: 'you' }),
    options: [{ key: 'first', label: 'First move', when: s => s.mode === 'computer', choices: [['you', 'You'], ['computer', 'Computer']] }],
    onStart: s => { window.started = s; },
  });
});
const pressed = () => page.locator('.opp-row:not([hidden]) [aria-pressed="true"]').allTextContents();
assert.deepEqual(await pressed(), ['Computer', 'Medium', 'You']);
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/opponents-setup.png' });
await page.getByRole('button', { name: 'A friend' }).click();
assert.deepEqual(await pressed(), ['A friend']);                 // level and first move are for the computer only
await page.screenshot({ path: SHOTS + '/opponents-setup-friend.png' });
await page.getByRole('button', { name: 'Computer' }).click();
await page.getByRole('button', { name: 'Hard' }).click();
await page.getByRole('button', { name: 'Start' }).click();
assert.deepEqual(await page.evaluate(() => window.started), { mode: 'computer', level: 'hard', first: 'you' });
assert.deepEqual(await page.evaluate(() => window.O.loadSetup('standin')), { mode: 'computer', level: 'hard', first: 'you' });
assert.equal(await page.locator('.opp-setup').count(), 0);

// Handing the phone over: nothing behind the cover shows, and it waits for the tap.
await page.evaluate(() => { window.passed = false; window.O.handOff({ to: 'Player 2', text: 'Player 1, look away.' }).then(() => { window.passed = true; }); });
await page.waitForSelector('.opp-cover');
await page.waitForTimeout(400);
// the cover is opaque: the felt picture is drawn over a solid colour
assert.match(await page.locator('.opp-cover').evaluate(n => getComputedStyle(n).backgroundColor), /^rgb\(/);
await page.screenshot({ path: SHOTS + '/opponents-handoff.png' });
assert.equal(await page.evaluate(() => window.passed), false);
await page.getByRole('button', { name: 'Ready' }).click();
await page.waitForFunction(() => window.passed === true);
assert.equal(await page.locator('.opp-cover').count(), 0);

// Statistics after a few games.
await page.evaluate(() => {
  const { record } = window.O, hard = { mode: 'computer', level: 'hard' };
  record('standin', hard, 'won'); record('standin', hard, 'tied'); record('standin', { mode: 'friend' }, 'lost');
});
assert.equal(await page.evaluate(() => window.O.winsVsComputer('standin')), 1);

assert.deepEqual(errors, []);
await browser.close();
console.log('opponents: ok');
