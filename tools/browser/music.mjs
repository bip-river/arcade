// Settings > Music, as a player meets it: every Score is listed on its shelf, "One
// instrument" offers eight, a Score's lead row offers its own lead and one or two more,
// and an instrument that left the list moves to the one nearest it.
//   BASE=http://localhost:8080/ node tools/browser/music.mjs
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const { SCORES } = await import('../../js/scores/index.js');
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE);
await page.waitForFunction(() => window.arcade && window.arcade.settings);

await page.evaluate(() => window.arcade.settings('music'));
await page.waitForSelector('.set-score');
const listed = await page.evaluate(() => ({
  scores: [...document.querySelectorAll('.set-score em')].map(e => e.textContent),
  shelves: [...document.querySelectorAll('.set-label')].map(e => e.textContent),
  drawn: [...document.querySelectorAll('.set-score')].filter(b => b.querySelector('svg path, svg circle, svg rect')).length,
  one: [...document.querySelectorAll('.set-grid .set-pick')].map(b => b.textContent),
}));
const open = Object.values(SCORES).filter(S => !S.game);          // a game's own Score is offered only in its game
assert.deepEqual(listed.scores, open.map(S => S.name), 'every Score is listed, in shelf order');
assert.equal(listed.drawn, listed.scores.length, 'every Score has its drawing');
assert.deepEqual(listed.shelves, [...new Set(open.map(S => S.collection)), 'One instrument']);
assert.equal(listed.one.length, 8, 'eight single instruments');
// a game's own Score: listed in its game (as the suggestion), nowhere else
for (const [hash, want] of [['#/klondike', true], ['#/2048', false]]) {
  await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(600);
  await page.evaluate(() => window.arcade.settings('music'));
  await page.waitForSelector('.set-score');
  const names = await page.evaluate(() => [...document.querySelectorAll('.set-score em')].map(e => e.textContent));
  assert.equal(names.includes('Pond'), want, `Pond ${want ? 'missing from' : 'offered in'} ${hash}`);
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(400);
}
console.log('  ok  Pond is offered in Klondike only');
await page.evaluate(() => window.arcade.settings('music')); await page.waitForSelector('.set-score');
console.log(`  ok  ${listed.scores.length} Scores on ${listed.shelves.length - 1} shelves, each with a drawing; eight single instruments`);
await page.screenshot({ path: SHOTS + '/music-list.png', fullPage: false });
await page.evaluate(() => { const b = document.querySelector('.set-body'); b.scrollTop = b.scrollHeight; });
await page.waitForTimeout(200);
await page.screenshot({ path: SHOTS + '/music-list-end.png' });

// choose three Scores in turn; each one's lead row is its own lead and its alternates
const { LEADS } = await page.evaluate(async () => { const m = await import('/js/core/sound.js'); return { LEADS: Object.fromEntries(Object.entries(m.LEADS).map(([k, L]) => [k, L.name])) }; });
for (const id of (process.env.TRY || 'fizz,ballroom,noir').split(',')) {
  const S = SCORES[id];
  await page.goto(BASE);
  await page.waitForFunction(() => window.arcade && window.arcade.settings);
  await page.evaluate(() => window.arcade.settings('music'));
  await page.locator('.set-score', { hasText: S.name }).first().tap();
  await page.waitForFunction(async want => { const m = await import('/js/core/sound.js'); return m.sound.score === want && !m.sound.waiting; }, id, { timeout: 60000 });
  await page.locator('button.set-back').first().tap();
  await page.waitForSelector('[aria-label="Lead instrument"] .set-pick');
  const row = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Lead instrument"] .set-pick')].map(b => [b.textContent, b.getAttribute('aria-checked')]));
  assert.deepEqual(row.map(r => r[0]), [S.leadName, ...S.leads.map(v => LEADS[v])], `${S.name}: its lead row`);
  assert.deepEqual(row.map(r => r[1]), ['true', ...S.leads.map(() => 'false')], `${S.name}: its own lead is the one chosen`);
  const alt = S.leads[S.leads.length - 1];
  await page.locator('[aria-label="Lead instrument"] .set-pick', { hasText: LEADS[alt] }).tap();
  await page.waitForTimeout(900);
  const got = await page.evaluate(async () => { const m = await import('/js/core/sound.js'); return { lead: m.sound.lead, trouble: m.sound.trouble, state: m.sound.state }; });
  assert.equal(got.lead, alt); assert.equal(got.trouble, '');
  if (id === 'fizz') await page.screenshot({ path: SHOTS + '/music-lead-row.png' });
  console.log(`  ok  ${S.name}: ${row.map(r => r[0]).join(', ')}; ${LEADS[alt]} can be chosen`);
}

// a single instrument that left the list moves to its neighbour, once, and is saved
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:instrument', JSON.stringify('koto')); localStorage.setItem('arcade:opt:score', JSON.stringify('')); });
await page.goto(BASE);
await page.waitForFunction(() => window.arcade && window.arcade.settings);
const moved = await page.evaluate(async () => { const m = await import('/js/core/sound.js'); return [m.sound.instrument, localStorage.getItem('arcade:opt:instrument')]; });
assert.deepEqual(moved, ['harp', JSON.stringify('harp')]);
console.log('  ok  a saved koto becomes the harp');
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
