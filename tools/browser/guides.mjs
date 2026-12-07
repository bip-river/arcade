// Strategy guides in the running app, at phone size: the library on the launcher, Golf's
// guide, a lesson played wrong, undone and played right, the next lesson, and the deal
// in progress coming back untouched (and uncounted) when the lesson ends.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
const log = s => console.log('  ok  ' + s);
const RANKS = 'A23456789TJQK', SUITS = 'cdhs';
const id = c => RANKS.indexOf(c[0]) * 4 + SUITS.indexOf(c[1]);
const card = c => page.locator(`.card[data-id="${id(c)}"]`);
const bar = () => page.evaluate(() => { const b = document.getElementById('lesson'); return { shown: !b.hidden, title: b.querySelector('.lesson-title')?.textContent || '', text: b.querySelector('.lesson-text')?.textContent || '', good: b.classList.contains('good') }; });
const settle = async () => { await page.waitForFunction(() => !document.querySelector('#lesson .lesson-text') || document.querySelector('#lesson .lesson-text').textContent !== 'Checking…', null, { timeout: 15000 }); await page.waitForTimeout(150); };

await page.goto(BASE);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:golf:wrap', 'true'); });

// A Golf deal in progress, with a move made, to see that lessons leave it alone.
await page.goto(BASE + '#/golf');
await page.waitForFunction(() => window.arcade?.game?.state);
await page.waitForTimeout(1200);
await page.evaluate(() => window.arcade.game.tap('stock', 0));
await page.waitForTimeout(600);
const before = await page.evaluate(() => ({ seed: window.arcade.game.state.seed, moves: window.arcade.game.state.moves, wrap: window.arcade.game.state.wrap, stats: localStorage.getItem('arcade:stats:golf-wrap'), save: localStorage.getItem('arcade:save:golf') }));
assert.ok(before.save && before.moves === 1);

// The library on the launcher
await page.goto(BASE);
await page.waitForTimeout(500);
await page.locator('#btn-guides').tap();
await page.waitForTimeout(300);
const rows = await page.locator('.sheet .sheet-item').allTextContents();
assert.equal(rows.length, 6);
assert.ok(rows.some(r => r.startsWith('Golf') && r.includes('Guide and lessons')));
assert.equal(rows.filter(r => r.includes('Coming')).length, 5);
await page.screenshot({ path: `${SHOTS}/guides-library.png` });
log('launcher library lists six games, Golf with a guide, five coming');

await page.locator('.sheet-item', { hasText: 'Golf' }).tap();
await page.waitForSelector('.dialog ol.tips');
await page.waitForTimeout(400);
const tips = await page.locator('.dialog ol.tips li').count();
const lessonButtons = await page.locator('.dialog .pick').allTextContents();
assert.ok(tips >= 5);
assert.deepEqual(lessonButtons, ['Lesson 1: Follow each run', 'Lesson 2: Take kings last', 'Lesson 3: Look underneath']);
await page.screenshot({ path: `${SHOTS}/guides-golf.png` });
log(`Golf guide: ${tips} principles, ${lessonButtons.length} lessons`);

// Lesson 1, from the launcher: the game opens on the lesson's position
await page.locator('.dialog .pick', { hasText: 'Lesson 1' }).tap();
await page.waitForFunction(() => window.arcade?.game?.lesson);
await page.waitForTimeout(1200);
let b = await bar();
assert.ok(b.shown && b.title === 'Lesson 1 of 3: Follow each run' && b.text.startsWith('The 8 of diamonds'));
assert.ok(!(await page.locator('#lesson').textContent()).includes('null'));
const tools = await page.evaluate(() => [...document.querySelectorAll('#tools .tool')].filter(n => !n.hidden).map(n => n.textContent));
assert.deepEqual(tools, ['Leave', 'Undo']);
await page.screenshot({ path: `${SHOTS}/guides-lesson1.png` });
log('lesson 1 opens in Golf, with Leave and Undo and no Hint');

await card('9s').tap();
await settle();
b = await bar();
assert.ok(b.text.startsWith('From here this deal cannot be cleared. Follow the run up'), b.text);
await page.screenshot({ path: `${SHOTS}/guides-lesson1-wrong.png` });
log('the 9 of spades: told the deal is lost, and why');
await page.locator('.lesson-btn', { hasText: 'Undo' }).tap();
await page.waitForTimeout(400);
b = await bar();
assert.ok(b.text.startsWith('The 8 of diamonds'));
await card('7d').tap();
await settle();
b = await bar();
assert.ok(b.good && b.text.startsWith('Right.'), b.text);
assert.ok(await page.evaluate(() => window.arcade.game.locked));
await page.screenshot({ path: `${SHOTS}/guides-lesson1-right.png` });
log('undo, then the 7 of diamonds: right, and the board waits');

await page.locator('.lesson-btn', { hasText: 'Next lesson' }).tap();
await page.waitForTimeout(1000);
b = await bar();
assert.equal(b.title, 'Lesson 2 of 3: Take kings last');
await card('Jh').tap();
await settle();
assert.ok((await bar()).good);
await page.locator('.lesson-btn', { hasText: 'Next lesson' }).tap();
await page.waitForTimeout(1000);
await card('Jc').tap();
await settle();
b = await bar();
assert.ok(b.good && b.title.startsWith('Lesson 3'));
assert.equal(await page.locator('.lesson-btn', { hasText: 'All lessons' }).count(), 1);
log('lessons 2 and 3 answered');

// Done: the deal in progress is back, as it was, and nothing was counted
await page.locator('.lesson-btn', { hasText: 'Done' }).tap();
await page.waitForTimeout(1000);
const back = await page.evaluate(() => ({ seed: window.arcade.game.state.seed, moves: window.arcade.game.state.moves, wrap: window.arcade.game.state.wrap, lesson: !!window.arcade.game.lesson, bar: !document.getElementById('lesson').hidden, stats: localStorage.getItem('arcade:stats:golf-wrap'), tools: [...document.querySelectorAll('#tools .tool')].filter(n => !n.hidden).map(n => n.textContent) }));
assert.deepEqual([back.seed, back.moves, back.wrap, back.lesson, back.bar, back.stats], [before.seed, before.moves, before.wrap, false, false, before.stats]);
assert.deepEqual(back.tools, ['New', 'Undo', 'Hint']);
log('leaving the lesson brings back the deal in progress, statistics untouched');

// From the game's own menu
await page.locator('#btn-menu').tap();
await page.waitForTimeout(300);
await page.locator('.sheet-item', { hasText: 'Strategy' }).tap();
await page.waitForSelector('.dialog ol.tips');
await page.locator('.dialog .pick', { hasText: 'Lesson 2' }).tap();
await page.waitForTimeout(1000);
assert.equal((await bar()).title, 'Lesson 2 of 3: Take kings last');
// Leaving the game in the middle of a lesson: the deal in progress is still the saved one
await page.locator('#btn-back').tap();
await page.waitForTimeout(500);
// (its clock ran while it was back on screen, so compare everything else)
const deal = j => { const o = JSON.parse(j); delete o.state.time; return o; };
assert.deepEqual(deal(await page.evaluate(() => localStorage.getItem('arcade:save:golf'))), deal(before.save));
await page.goto(BASE + '#/golf');
await page.waitForTimeout(1200);
const again = await page.evaluate(() => ({ seed: window.arcade.game.state.seed, lesson: !!window.arcade.game.lesson, bar: !document.getElementById('lesson').hidden }));
assert.deepEqual(again, { seed: before.seed, lesson: false, bar: false });
log('the game menu opens the same guide; leaving mid-lesson keeps the saved deal');

assert.deepEqual(errors, []);
log('no console errors');
await browser.close();
