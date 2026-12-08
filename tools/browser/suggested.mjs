// A suggested Score per game, at phone size (PLAY_SUGGESTED 'all', Jack's choice): each
// game plays its suggestion until a Score is chosen in it, a choice made in a game is kept
// for that game only, and a launcher choice no longer reaches the games.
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

// a new player: each game plays its own suggestion, and the sheet marks it
const { SUGGESTED } = await import('../../js/scores/suggested.js');
await goto('#/freecell');
await sheetIn();
const tag = await page.evaluate(() => ({ sub: document.querySelector('.sm-sub').textContent, marked: [...document.querySelectorAll('.sm-suggested p')].map(p => p.firstChild.textContent), checked: document.querySelectorAll('.sm-card[aria-checked="true"]').length }));
assert.equal(tag.sub, 'Music for FreeCell');
assert.equal(tag.marked.length, 1, 'not one suggested card');
assert.equal(tag.checked, 1, 'the suggestion is not the Score playing');
assert.equal(await score(), SUGGESTED.freecell);
await page.screenshot({ path: `${SHOTS}/suggested-sheet.png` });
log(`a new player in FreeCell hears "${tag.marked[0]}", marked as suggested`);

// a choice in a game is kept for that game only
await page.locator('.sm-card', { hasText: 'Neon' }).tap();
await done();
assert.equal(await score(), 'neon');
await goto('#/golf');
assert.equal(await score(), SUGGESTED.golf, 'a choice in FreeCell reached Golf');
await goto('#/freecell');
assert.equal(await score(), 'neon', 'FreeCell forgot its Score');
await goto('#/');
assert.equal(await score(), '');
log('Neon chosen in FreeCell plays in FreeCell only, and is remembered there');

// a launcher choice stays on the launcher; each game keeps its own
await page.locator('#btn-sound').tap(); await page.waitForTimeout(300);
assert.equal(await page.locator('.sm-sub').first().textContent(), 'Music for this screen. Each game keeps its own.');
assert.equal(await page.locator('.sm-suggested').count(), 0, 'the launcher marked a suggestion');
await page.locator('.sm-card', { hasText: 'Sunday' }).tap();
await done();
await goto('#/golf');
assert.equal(await score(), SUGGESTED.golf);
await goto('#/freecell');
assert.equal(await score(), 'neon');
log('Sunday chosen on the launcher leaves Golf on its suggestion and FreeCell on Neon');

// one instrument chosen in a game is kept for that game too
await sheetIn();
await page.locator('.sm-strip .sm-pick').first().tap();
await done();
assert.equal(await score(), '');
await goto('#/golf'); assert.equal(await score(), SUGGESTED.golf);
await goto('#/freecell'); assert.equal(await score(), '');
log('one instrument chosen in FreeCell stays there, and Golf keeps its suggestion');

// a player from 0.10.0 (one Score, chosen before per-game Scores) hears each game's suggestion
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:score', '"veranda"'); localStorage.setItem('arcade:opt:scored', 'true'); });
await page.goto(BASE); await page.waitForTimeout(300);
for (const g of ['klondike', 'freecell', 'pyramid', 'golf', 'mines', '2048']) { await goto('#/' + g); assert.equal(await score(), SUGGESTED[g], g); }
await goto('#/'); assert.equal(await score(), 'veranda');
log('a player from 0.10.0 with Veranda hears each game\'s suggestion, and Veranda on the launcher');

assert.deepEqual(errors.filter(e => !/AudioContext|autoplay/i.test(e)), []);
log('no errors');
await browser.close();
