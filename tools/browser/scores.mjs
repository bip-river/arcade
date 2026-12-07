// Scores in the running app, at phone size: the early switch, the sound sheet (the shelf),
// choosing a Score, playing with one on, and a check that the music actually sounds and
// is not too loud (a short game played into a recording inside the page).
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
const log = s => console.log('  ok  ' + s);
await page.goto(BASE);
await page.evaluate(() => { localStorage.clear(); });
await page.goto(BASE);

// off by default: the old sheet
await page.locator('#btn-sound').tap();
await page.waitForTimeout(200);
assert.equal(await page.locator('.sm-sheet').count(), 0, 'the new sheet shows without the switch');
assert.ok(await page.locator('.sheet-item').count() > 3);
log('without the switch, the sound sheet is the old one');
await page.evaluate(() => { localStorage.setItem('arcade:opt:scores', 'true'); });
await page.goto(BASE);

await page.locator('#btn-sound').tap();
await page.waitForTimeout(300);
const cards = await page.locator('.sm-card').count();
assert.ok(cards >= 3, 'no Score cards');
await page.screenshot({ path: `${SHOTS}/v8-sound-sheet.png` });
const fit = await page.evaluate(() => { const r = document.querySelector('.sm-sheet').getBoundingClientRect(); return [Math.round(r.height), innerHeight, document.querySelector('.sm-shelf').scrollWidth > document.querySelector('.sm-shelf').clientWidth]; });
log(`with the switch on, the sheet shows ${cards} Scores and ${await page.locator('.sm-pick').count()} instruments (${fit[0]} px tall of ${fit[1]}; shelf scrolls: ${fit[2]})`);
for (const name of ['Neon', 'Bronze', 'Cabinet']) {
  await page.locator('.sm-card', { hasText: name }).tap();
  await page.waitForTimeout(250);
  const st = await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { score: sound.score, band: sound.band, state: sound.state, now: document.querySelector('.sm-now').textContent }; });
  assert.equal(st.now, name);
  assert.equal(st.band && st.band.id, st.score);
  assert.ok(st.band.started > 0, name + ': choosing it played nothing');
}
log('tapping a card chooses that Score and plays its opening');
await page.screenshot({ path: `${SHOTS}/v8-sound-sheet-chosen.png` });
// the lead swap: each choice is kept for that Score, and plays
const leads = await page.locator('.sm-lead .sm-pick').count();
assert.ok(leads >= 4, 'no lead choices');
await page.locator('.sm-lead .sm-pick').nth(1).tap();
await page.waitForTimeout(900);
const swapped = await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { lead: sound.lead, started: sound.band.started, label: document.querySelector('.sm-lead small').textContent, trouble: sound.trouble }; });
assert.ok(swapped.lead && swapped.started >= 1 && !swapped.trouble, 'swapping the lead: ' + JSON.stringify(swapped));
await page.screenshot({ path: `${SHOTS}/v8-lead.png` });
await page.locator('.sm-lead .sm-pick').nth(0).tap();
await page.waitForTimeout(300);
assert.equal(await page.evaluate(async () => (await import('/js/core/sound.js')).sound.lead), '');
log(`the lead can be swapped (${leads - 1} choices besides its own; tried "${swapped.label}") and put back`);

// "Hear each game sound" with a Score on: every entry plays, and none of them silences what follows
await page.locator('.sm-listen').tap();
await page.waitForTimeout(250);
const heard = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
  const names = [...document.querySelectorAll('.dialog .pick')];
  const counts = [];
  for (const b of names) { const before = sound.band.started; b.click(); await sleep(60); counts.push([b.textContent, sound.band.started - before]); }
  return { counts, trouble: sound.trouble };
});
const silent = heard.counts.filter(c => c[1] === 0).map(c => c[0]);
assert.deepEqual(silent.filter(n => !/tap|button/i.test(n)), [], 'these made no sound: ' + silent.join(', '));
assert.equal(heard.trouble, '');
assert.ok(heard.counts.length > 15, 'the list of sounds was not found');
log(`"Hear each game sound" with a Score on: ${heard.counts.length} entries tapped one after another, all sound (silent by design: ${silent.join(', ') || 'none'})`);
const after = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
  const pick = text => [...document.querySelectorAll('.dialog .pick')].find(b => new RegExp(text, 'i').test(b.textContent));
  for (let i = 0; i < 8; i++) { for (const t of ['won', 'no moves', 'stock']) { const b = pick(t); if (b) b.click(); } await sleep(40); }
  const before = sound.band.started; pick('placed|card').click(); await sleep(60);
  return { played: sound.band.started - before, trouble: sound.trouble };
});
assert.ok(after.played >= 1, 'after the endings were tapped many times, an ordinary sound was silent');
log('tapping "won", "no moves" and the stock many times fast does not silence what follows');
await page.locator('.dialog .btn.primary').tap();
await page.waitForTimeout(200);
await page.locator('#btn-sound').tap();
await page.waitForTimeout(250);
await page.locator('.sm-pick').last().tap();
await page.waitForTimeout(200);
assert.equal(await page.evaluate(async () => (await import('/js/core/sound.js')).sound.score), '');
log('tapping an instrument goes back to one instrument');
await page.locator('.sm-card', { hasText: 'Cabinet' }).tap();
await page.locator('.sm-done').tap();
await page.waitForTimeout(200);

// play Klondike with a Score on
await page.goto(BASE + '#/klondike');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await page.waitForTimeout(1200);
await page.locator('#table, .table, main').first().tap({ position: { x: 5, y: 5 } }).catch(() => {});
const played = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js'), K = await import('/js/games/klondike.js');
  const g = window.arcade.game, sleep = ms => new Promise(r => setTimeout(r, ms));
  sound.unlock();
  const before = sound.band ? sound.band.started : -1;
  for (let i = 0; i < 14; i++) { while (g.table.busy) await sleep(20); const m = K.anyMove(g.state); if (!m || m.turn) g.tap('stock', 0); else if (m.talon != null) g.tap('stock', 0); else g.tap(m.from, g.state.piles[m.from].length - (m.count || 1)); await sleep(420); }
  return { before, after: sound.band && sound.band.started, band: sound.band, trouble: sound.trouble };
});
assert.ok(played.after > played.before + 10, 'playing made no music: ' + JSON.stringify(played));
assert.equal(played.trouble, '');
log(`Klondike with Cabinet on: ${played.after - played.before} notes for 14 moves, pace ${played.band.pace.toFixed(2)} s, no errors`);

// a short game into a recording: is there sound, and how loud?
for (const id of ['cabinet', 'bronze', 'neon']) {
  const m = await page.evaluate(async id => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js');
    const off = new OfflineAudioContext(2, 44100 * 26, 44100), r = scoreRig(off, SCORES[id], 1);
    const game = ['deal', 'place', 'place', 'flip', 'stock', 'place', 'home', 'place', 'place', 'home', 'stock', 'place', 'place', 'home', 'place', 'home', 'home', 'place', 'stock', 'place', 'win'];
    game.forEach((kind, i) => { r.player.progress(i / game.length); r.player.event(kind, { delay: i * 0.95 }); });
    const t0 = performance.now(), buf = await off.startRendering(), L = buf.getChannelData(0);
    let peak = 0, sum = 0; for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i])); sum += L[i] * L[i]; }
    return { peak, rms: Math.sqrt(sum / L.length), ms: performance.now() - t0, notes: r.started };
  }, id);
  assert.ok(m.rms > 0.01 && m.rms < 0.2 && m.peak < 1, `${id}: rms ${m.rms}, peak ${m.peak}`);
  log(`${id.padEnd(8)} a 20-second game: ${m.notes} notes, loudness ${m.rms.toFixed(3)} (the single instruments sit near 0.07), peak ${m.peak.toFixed(2)}`);
}
// the case Jack heard as fuzz: Bronze with the stock turned fast and wins repeated. The peak must stay under the limiter.
const pile = await page.evaluate(async () => {
  const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js');
  const off = new OfflineAudioContext(2, 44100 * 14, 44100), r = scoreRig(off, SCORES.bronze, 1);
  r.player.event('deal');
  for (let i = 0; i < 24; i++) r.player.event(i % 6 === 5 ? 'win' : i % 2 ? 'stock' : 'home', { delay: 0.5 + i * 0.22 });
  const L = (await off.startRendering()).getChannelData(0);
  let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]));
  return { peak, notes: r.started };
});
assert.ok(pile.peak < 0.7, 'Bronze piles up: peak ' + pile.peak);
log(`Bronze, stock and wins in quick succession: ${pile.notes} notes, peak ${pile.peak.toFixed(2)} (the limiter starts at 0.71)`);
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
