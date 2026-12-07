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
assert.equal(rows.filter(r => r.includes('Guide and lessons')).length, 4);
assert.equal(rows.filter(r => /^(Klondike|2048)Guide$/.test(r)).length, 2);
await page.screenshot({ path: `${SHOTS}/guides-library.png` });
log('launcher library lists six guides, four with lessons');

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

// ---- the other games ----
const lessonFrom = async (game, n) => {
  await page.goto(BASE);
  await page.waitForTimeout(400);
  await page.locator('#btn-guides').tap();
  await page.waitForTimeout(300);
  await page.locator('.sheet-item', { hasText: game }).tap();
  await page.waitForSelector('.dialog ol.tips');
  await page.waitForTimeout(350);
  await page.locator('.dialog .pick', { hasText: `Lesson ${n}` }).tap();
  await page.waitForFunction(() => window.arcade?.game?.lesson);
  await page.waitForTimeout(1300);
};
const next = async () => { await page.locator('.lesson-btn', { hasText: 'Next lesson' }).tap(); await page.waitForTimeout(1200); };

// Pyramid: a pair is two taps
await lessonFrom('Pyramid', 1);
assert.equal((await bar()).title, 'Lesson 1 of 3: Who else needs it?');
await page.screenshot({ path: `${SHOTS}/guides-pyramid1.png` });
await card('4d').tap(); await page.waitForTimeout(200); await card('9s').tap();
await settle();
b = await bar();
assert.ok(b.text.startsWith('From here the pyramid cannot be cleared. The 9 of diamonds'), b.text);
await page.locator('.lesson-btn', { hasText: 'Undo' }).tap();
await page.waitForTimeout(400);
await card('4c').tap(); await page.waitForTimeout(200); await card('9s').tap();
await settle();
assert.ok((await bar()).good);
await next();
await card('4d').tap(); await page.waitForTimeout(200); await card('9s').tap();
await settle();
assert.ok((await bar()).good, (await bar()).text);
await next();
await card('3s').tap(); await page.waitForTimeout(200); await card('Ts').tap();
await settle();
assert.ok((await bar()).good);
log('Pyramid: three lessons, one answered wrong first');

// FreeCell: a tap sends a card to its best place, which in lesson 3 is the wrong one
await lessonFrom('FreeCell', 1);
assert.equal((await bar()).title, 'Lesson 1 of 3: A cell first');
await page.screenshot({ path: `${SHOTS}/guides-freecell1.png` });
await card('6h').tap();
await settle();
assert.ok((await bar()).text.startsWith('From here the game cannot be won.'));
await page.locator('.lesson-btn', { hasText: 'Undo' }).tap();
await page.waitForTimeout(400);
await card('6d').tap();
await settle();
assert.ok((await bar()).good);
await next();
await card('7h').tap();
await page.waitForTimeout(900);
await settle();
b = await bar();
assert.ok(b.good, b.text);
assert.equal(await page.evaluate(() => window.arcade.game.state.piles.t2.length), 0, 'the cards under the 7 of hearts went home');
await page.screenshot({ path: `${SHOTS}/guides-freecell2-right.png` });
await next();
await card('5c').tap();
await settle();
assert.ok((await bar()).text.includes('The 4 of diamonds needed the 5 of clubs'));
await page.locator('.lesson-btn', { hasText: 'Undo' }).tap();
await page.waitForTimeout(400);
await page.evaluate(() => { const g = window.arcade.game; g.drop('t1', g.state.piles.t1.length - 1, 't0'); });   // dragged onto the 6 of diamonds
await settle();
assert.ok((await bar()).good);
await page.locator('.lesson-btn', { hasText: 'Done' }).tap();
await page.waitForTimeout(1200);
assert.ok(await page.evaluate(() => !window.arcade.game.lesson && window.arcade.game.state.game > 0 && Object.values(window.arcade.game.state.piles).flat().length === 52));
log('FreeCell: three lessons; a tap that sends the 5 of clubs home is the wrong answer in the third');

// Mines: a mine, a lucky square, then the square that can be proved
await lessonFrom('Mines', 1);
const cell = i => page.locator(`.cell[data-i="${i}"]`);
assert.equal((await bar()).title, 'Lesson 1 of 3: No room, then full');
assert.equal(await page.locator('.cell.why').count(), 2);
await page.screenshot({ path: `${SHOTS}/guides-mines1.png` });
await cell(15).tap();
await page.waitForTimeout(250);
assert.ok((await bar()).text.startsWith('That square hides a mine.'));
await cell(1).tap();
await page.waitForTimeout(250);
assert.ok((await bar()).text.startsWith('That square is clear, but nothing showing proves it'));
assert.equal(await page.evaluate(() => window.arcade.game.B.open[1]), 0);
await cell(13).tap();
await page.waitForTimeout(250);
assert.ok((await bar()).good);
await next();
await cell(12).tap();
await page.waitForTimeout(250);
assert.ok((await bar()).good);
await next();
await page.screenshot({ path: `${SHOTS}/guides-mines3.png` });
await cell(20).tap();
await page.waitForTimeout(250);
b = await bar();
assert.ok(b.good && b.title.startsWith('Lesson 3'));
await page.locator('.lesson-btn', { hasText: 'Done' }).tap();
await page.waitForTimeout(800);
const mb = await page.evaluate(() => ({ lesson: !!window.arcade.game.lesson, level: window.arcade.game.B.level, tools: [...document.querySelectorAll('#tools .tool')].filter(n => !n.hidden).map(n => n.textContent), stats: localStorage.getItem('arcade:stats:mines-beginner') }));
assert.deepEqual(mb, { lesson: false, level: 'beginner', tools: ['New', 'Beginner', 'Hint'], stats: null });
log('Mines: three lessons; a mine and an unproved square are both turned away; nothing counted');

// Mines: the hint says why
await page.evaluate(() => { const g = window.arcade.game; g.doReveal(40); });
await page.waitForTimeout(300);
await page.locator('.tool', { hasText: 'Hint' }).tap();
await page.waitForTimeout(250);
const why = await page.evaluate(() => (document.querySelector('.toast') || {}).textContent || '');
assert.match(why, /^Safe[.:] |^Safe in every way/, why);
log(`Mines: Hint says "${why}"`);

// Klondike and 2048: principles from the game menu
for (const [id, title] of [['klondike', 'Playing Klondike well'], ['2048', 'Playing 2048 well']]) {
  await page.goto(BASE + '#/' + id);
  await page.waitForTimeout(1200);
  await page.locator('#btn-menu').tap();
  await page.waitForTimeout(300);
  await page.locator('.sheet-item', { hasText: 'Strategy' }).tap();
  await page.waitForSelector('.dialog ol.tips');
  assert.equal(await page.locator('.dialog h2').textContent(), title);
  assert.equal(await page.locator('.dialog .pick').count(), 0);
  assert.equal(await page.locator('.dialog ol.tips li').count(), 6);
}
log('Klondike and 2048: principles open from the game menu');

assert.deepEqual(errors, []);
log('no console errors');
await browser.close();
