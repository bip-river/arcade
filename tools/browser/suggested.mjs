// A suggested Score per game, at phone size: the sheet marks the open game's suggestion,
// a choice made in a game is kept for that game only, a choice made on the launcher
// carries into games not set, and a player from 0.10.0 keeps their Score everywhere.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
const log = s => console.log('  ok  ' + s);
const score = () => page.evaluate(async () => (await import('/js/core/sound.js')).sound.score);
const sheetIn = async () => { await page.locator('#btn-menu').tap(); await page.locator('.sheet-item', { hasText: 'Sound' }).tap(); await page.waitForTimeout(300); };
const done = async () => { await page.locator('.sm-done').tap(); await page.waitForTimeout(200); };
const goto = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(500); };

await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE);

// a new player: the game's suggestion is marked, and nothing plays until it is chosen
await goto('#/freecell');
await sheetIn();
const tag = await page.evaluate(() => ({ sub: document.querySelector('.sm-sub').textContent, marked: [...document.querySelectorAll('.sm-suggested p')].map(p => p.firstChild.textContent), checked: document.querySelectorAll('.sm-card[aria-checked="true"]').length }));
assert.equal(tag.sub, 'Scores for FreeCell');
assert.equal(tag.marked.length, 1, 'not one suggested card');
assert.equal(tag.checked, 0, 'a Score was chosen for a new player');
assert.equal(await score(), '');
await page.screenshot({ path: `${SHOTS}/suggested-sheet.png` });
log(`a new player in FreeCell sees "${tag.marked[0]}" marked as suggested, and still hears the soft piano`);

// a choice in a game is kept for that game only
await page.locator('.sm-card', { hasText: 'Neon' }).tap();
await done();
assert.equal(await score(), 'neon');
await goto('#/golf');
assert.equal(await score(), '', 'a choice in FreeCell reached Golf');
await goto('#/freecell');
assert.equal(await score(), 'neon', 'FreeCell forgot its Score');
await goto('#/');
assert.equal(await score(), '');
log('Neon chosen in FreeCell plays in FreeCell only, and is remembered there');

// a launcher choice carries into games not set; the game's own choice still wins
await page.locator('#btn-sound').tap(); await page.waitForTimeout(300);
assert.equal(await page.locator('.sm-sub').first().textContent(), 'Scores for every game you haven’t set');
assert.equal(await page.locator('.sm-suggested').count(), 0, 'the launcher marked a suggestion');
await page.locator('.sm-card', { hasText: 'Sunday' }).tap();
await done();
await goto('#/golf');
assert.equal(await score(), 'sunday');
await goto('#/freecell');
assert.equal(await score(), 'neon');
log('Sunday chosen on the launcher plays in Golf, while FreeCell keeps Neon');

// one instrument chosen in a game is kept for that game too
await sheetIn();
await page.locator('.sm-strip .sm-pick').first().tap();
await done();
assert.equal(await score(), '');
await goto('#/golf'); assert.equal(await score(), 'sunday');
await goto('#/freecell'); assert.equal(await score(), '');
log('one instrument chosen in FreeCell stays there, and Golf keeps Sunday');

// a player from 0.10.0 (one Score, chosen before per-game Scores) keeps it in every game
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:score', '"veranda"'); localStorage.setItem('arcade:opt:scored', 'true'); });
await page.goto(BASE); await page.waitForTimeout(300);
for (const g of ['klondike', 'freecell', 'pyramid', 'golf', 'mines', '2048']) { await goto('#/' + g); assert.equal(await score(), 'veranda', g); }
log('a player from 0.10.0 with Veranda keeps Veranda in all six games');

assert.deepEqual(errors.filter(e => !/AudioContext|autoplay/i.test(e)), []);
log('no errors');
await browser.close();
