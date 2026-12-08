// Scores in the running app, at phone size: the sound sheet (the shelf, for everyone),
// choosing a Score with and without recordings, the lead row, playing with one on, and
// each Score played into a recording inside the page to check it sounds and is not too loud.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
const log = s => console.log('  ok  ' + s);
// Waits until the chosen Score is the one making the sound (its recordings have arrived).
async function playing(ms = 15000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await page.waitForTimeout(50)) if (await page.evaluate(async () => (await import('/js/core/sound.js')).sound.playing)) return;
  throw new Error('the Score never began to play');
}
await page.goto(BASE);
await page.evaluate(async () => { localStorage.clear(); for (const k of await caches.keys()) if (k.startsWith('arcade.audio.')) await caches.delete(k); });
await page.goto(BASE);

// a new player: the Scores are on the sheet from the start, and nothing is fetched until one is chosen
await page.locator('#btn-sound').tap();
await page.waitForTimeout(300);
const cards = await page.locator('.sm-card').count();
assert.equal(cards, 11, 'not eleven Score cards');
assert.equal(await page.locator('.sm-strip .sm-pick').count(), 8, 'not eight instruments');
await page.screenshot({ path: `${SHOTS}/v10-sound-sheet.png` });
const fresh = await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { score: sound.score, instrument: sound.instrument, now: document.querySelector('.sm-now').textContent, stored: (await caches.keys()).filter(k => k.startsWith('arcade.audio.')).length, lead: !!document.querySelector('.sm-lead') && getComputedStyle(document.querySelector('.sm-lead')).display !== 'none' }; });
assert.equal(fresh.score, ''); assert.equal(fresh.instrument, 'piano'); assert.equal(fresh.now, 'Soft piano'); assert.equal(fresh.stored, 0, 'recordings were fetched before any Score was chosen');
const fit = await page.evaluate(() => { const r = document.querySelector('.sm-sheet').getBoundingClientRect(); return [Math.round(r.height), innerHeight, document.querySelector('.sm-shelf').scrollWidth > document.querySelector('.sm-shelf').clientWidth]; });
log(`a new player's sound sheet shows ${cards} Scores and 8 instruments, with the soft piano chosen and no recordings fetched (${fit[0]} px tall of ${fit[1]}; shelf scrolls: ${fit[2]})`);
const state = () => page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { score: sound.score, band: sound.band, playing: sound.playing, waiting: sound.waiting, failed: sound.failed, state: sound.state, trouble: sound.trouble, now: document.querySelector('.sm-now').textContent, lead: document.querySelector('.sm-lead small').textContent }; });
for (const name of ['Neon', 'Cabinet']) {
  await page.locator('.sm-card', { hasText: name }).tap();
  await page.waitForTimeout(250);
  const st = await state();
  assert.equal(st.now, name);
  assert.equal(st.band && st.band.id, st.score);
  assert.ok(st.band.started > 0, name + ': choosing it played nothing');
}
log('tapping a card built in code chooses that Score and plays its opening at once');

// Scores that use recordings: fetched on first choice, then they play their opening
const times = [];
for (const name of ['Overture', 'Harbour', 'Cathedral', 'Sunday']) {
  const t0 = Date.now();
  await page.locator('.sm-card', { hasText: name }).tap();
  const mid = await state();
  await playing();
  await page.waitForTimeout(150);
  const st = await state();
  assert.equal(st.now, name); assert.equal(st.band.id, st.score); assert.equal(st.trouble, ''); assert.equal(st.failed, '');
  assert.ok(st.band.started > 0, name + ': its opening did not play once its recordings arrived');
  times.push(`${name} ${Date.now() - t0} ms${mid.waiting ? ` (said "${mid.now}")` : ''}`);
  if (name === 'Overture') await page.screenshot({ path: `${SHOTS}/v10-sound-sheet-overture.png` });
}
log('a Score with recordings fetches them when chosen, says so, and then plays its opening: ' + times.join('; '));
const kept = await page.evaluate(async () => { const rec = await import('/js/core/recordings.js'); const { SCORES } = await import('/js/scores/index.js'); return { seconds: Math.round(rec.held()), sunday: rec.ready(rec.banksOf(SCORES.sunday)), overture: rec.ready(rec.banksOf(SCORES.overture)) }; });
assert.ok(kept.sunday && !kept.overture && kept.seconds < 330, JSON.stringify(kept));
log(`only the chosen Score's recordings stay in memory (${kept.seconds} seconds of sound, about ${Math.round(kept.seconds * 44100 * 4 / 1e6)} MB)`);

// the lead row: the first choice is the Score's own instrument, by name
for (const [name, own] of [['Overture', 'Clarinet'], ['Parlour', 'Soft piano'], ['Cabinet', 'Pulse wave']]) {
  await page.locator('.sm-card', { hasText: name }).tap();
  await playing();
  await page.waitForTimeout(150);
  const row = await page.evaluate(() => ({ title: document.querySelector('.sm-lead p span').textContent, now: document.querySelector('.sm-lead small').textContent, labels: [...document.querySelectorAll('.sm-lead .sm-pick')].map(b => b.getAttribute('aria-label')), checked: [...document.querySelectorAll('.sm-lead .sm-pick')].findIndex(b => b.getAttribute('aria-checked') === 'true') }));
  assert.equal(row.title, name + ' lead'); assert.equal(row.now, own); assert.equal(row.labels[0], own); assert.equal(row.checked, 0);
  assert.ok(!row.labels.some(l => /as written/i.test(l)) && new Set(row.labels).size === row.labels.length && row.labels.length >= 2 && row.labels.length <= 3, row.labels.join(', '));
  if (name === 'Parlour') await page.screenshot({ path: `${SHOTS}/v10-lead-parlour.png` });
}
log('each Score names its own lead (Clarinet, Soft piano, Pulse wave) and offers the others by name; none says "as written"');
const leads = await page.locator('.sm-lead .sm-pick').count();
await page.locator('.sm-lead .sm-pick').nth(1).tap();
await page.waitForTimeout(900);
const swapped = await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { lead: sound.lead, started: sound.band.started, label: document.querySelector('.sm-lead small').textContent, trouble: sound.trouble }; });
assert.ok(swapped.lead && swapped.started >= 1 && !swapped.trouble, 'swapping the lead: ' + JSON.stringify(swapped));
await page.screenshot({ path: `${SHOTS}/v10-lead.png` });
await page.locator('.sm-lead .sm-pick').nth(0).tap();
await page.waitForTimeout(300);
assert.equal(await page.evaluate(async () => (await import('/js/core/sound.js')).sound.lead), '');
log(`the lead can be swapped (${leads - 1} choices besides its own; tried "${swapped.label}") and put back`);

// "Hear every game sound" with a Score on: every entry plays, and none of them silences what follows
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
const lost = heard.counts.find(c => /no moves/i.test(c[0]));
assert.ok(lost[1] >= 4, 'the lost-game ending is only ' + lost[1] + ' notes');
log(`"Hear every game sound" with a Score on: ${heard.counts.length} entries, all sound; "No moves left" plays an ending of ${lost[1]} notes (silent by design: ${silent.join(', ') || 'none'})`);
// the five endings: tapping "Game won" or "No moves left" again plays the next one
const five = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js'), sleep = ms => new Promise(r => setTimeout(r, ms)), out = {};
  for (const [key, text] of [['won', 'won'], ['lost', 'no moves']]) {
    const b = [...document.querySelectorAll('.dialog .pick')].find(x => new RegExp(text, 'i').test(x.textContent)), sizes = [];
    for (let i = 0; i < 10; i++) { const before = sound.band.started; b.click(); await sleep(50); sizes.push(sound.band.started - before); }
    out[key] = sizes;
  }
  return out;
});
for (const [key, sizes] of Object.entries(five)) {
  assert.ok(sizes.every(n => n >= 4), `${key}: an ending of fewer than four notes (${sizes})`);
  assert.ok(new Set(sizes).size >= 3, `${key}: tapping again did not bring different endings (${sizes})`);        // (ten taps always take in all five; some are the same length)
}
log(`tapping "Game won" and "No moves left" again and again goes round each one's five endings (notes in each of ten taps: won ${five.won.join(' ')}; lost ${five.lost.join(' ')})`);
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
for (const k of [12, 5, 8]) {
  await page.locator('.sm-strip .sm-pick').nth(k).tap();
  await page.waitForTimeout(200);
  const one = await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); return { score: sound.score, instrument: sound.instrument, now: document.querySelector('.sm-now').textContent, trouble: sound.trouble }; });
  assert.equal(one.score, ''); assert.equal(one.trouble, ''); assert.ok(one.now.length > 3);
}
await page.screenshot({ path: `${SHOTS}/v10-sound-sheet-instrument.png` });
log('tapping an instrument goes back to one instrument (tried the glass armonica, shakuhachi and dulcimer)');
await page.locator('.sm-card', { hasText: 'Overture' }).tap();
await playing();
await page.locator('.sm-done').tap();
await page.waitForTimeout(200);

// play Klondike with a recorded Score on, after a reload: its recordings come from the offline store
await page.goto(BASE + '#/klondike');
await page.reload();
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await page.waitForTimeout(1200);
await page.locator('#table, .table, main').first().tap({ position: { x: 5, y: 5 } }).catch(() => {});
await page.evaluate(async () => (await import('/js/core/sound.js')).sound.unlock());
await playing();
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
log(`Klondike with Overture on, after a reload: ${played.after - played.before} notes for 14 moves, pace ${played.band.pace.toFixed(2)} s, no errors`);

// every Score: a short game into a recording, then a lost game. Is there sound, how loud, and does the ending sound?
const rows = await page.evaluate(async () => {
  const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js'), rec = await import('/js/core/recordings.js');
  const out = [];
  for (const [id, S] of Object.entries(SCORES)) {
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const measure = async (game, seconds, from = 0) => {
      const off = new OfflineAudioContext(2, 44100 * seconds, 44100), r = scoreRig(off, S, 1);
      game.forEach((kind, i) => { r.player.progress(i / game.length); r.player.event(kind, { delay: i * 0.95, rank: 1 + i % 13 }); });
      const L = (await off.startRendering()).getChannelData(0);
      let peak = 0, sum = 0, n = 0; for (let i = Math.floor(from * 44100); i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i])); sum += L[i] * L[i]; n++; }
      return { peak, rms: Math.sqrt(sum / n), notes: r.started };
    };
    const game = ['deal', 'place', 'place', 'flip', 'stock', 'place', 'home', 'place', 'place', 'home', 'stock', 'place', 'place', 'home', 'place', 'home', 'home', 'place', 'stock', 'place', 'win'];
    const lostGame = ['deal', 'place', 'place', 'home', 'place', 'stock', 'place', 'over'];
    out.push({ id, won: await measure(game, 26), lost: await measure(lostGame, 15, 7 * 0.95) });
  }
  return out;
});
for (const { id, won, lost } of rows) {
  assert.ok(won.rms > 0.01 && won.rms < 0.2 && won.peak < 1, `${id}: rms ${won.rms}, peak ${won.peak}`);
  assert.ok(lost.rms > 0.004 && lost.rms < 0.1 && lost.peak < 0.75, `${id}: the ending's rms ${lost.rms}, peak ${lost.peak}`);
  log(`${id.padEnd(9)} a 20-second game: ${String(won.notes).padStart(3)} notes, loudness ${won.rms.toFixed(3)}, peak ${won.peak.toFixed(2)} | its lost-game ending: loudness ${lost.rms.toFixed(3)}, peak ${lost.peak.toFixed(2)}`);
}
console.log('        (loudness: the single instruments sit near 0.07; the limiter starts at a peak of 0.71)');
// fast play, through the app's own speaker: cards placed five a second, the stock turned fast, cards flying home, then
// an ending tapped over and over. Nothing may pile up: the peak stays near the limiter, and there is sound throughout.
const quick = await page.evaluate(async () => {
  const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js'), rec = await import('/js/core/recordings.js'), out = [];
  for (const [id, S] of Object.entries(SCORES)) {
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, 44100 * 16, 44100), r = scoreRig(off, S, 1);
    let t = 0.3; const go = (kind, gap, o = {}) => { t += gap; r.player.event(kind, { delay: t, ...o }); };
    r.player.event('deal'); r.player.progress(0.6);
    for (let i = 0; i < 3; i++) go('place', 0.9);
    for (let i = 0; i < 9; i++) go('place', 0.2);
    go('place', 0.9);
    for (let i = 0; i < 8; i++) go('stock', 0.18);
    go('place', 0.9);
    for (let i = 0; i < 10; i++) go('home', 0.12, { rank: 1 + i });
    for (let i = 0; i < 4; i++) go(i % 2 ? 'over' : 'win', 0.5);
    const L = (await off.startRendering()).getChannelData(0);
    let peak = 0, quiet = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]));
    for (let w = 1; w < 9; w++) { let e = 0; for (let i = w * 44100; i < (w + 1) * 44100; i++) e += L[i] * L[i]; if (Math.sqrt(e / 44100) < 0.004) quiet++; }
    out.push({ id, peak, quiet, notes: r.started });
  }
  return out;
});
for (const q of quick) assert.ok(q.peak < 0.86 && q.quiet === 0 && Number.isFinite(q.peak), `${q.id} in fast play: peak ${q.peak}, silent seconds ${q.quiet}`);
log('fast play and endings tapped in quick succession, peak of each Score (the limiter starts at 0.71): ' + quick.map(q => `${q.id} ${q.peak.toFixed(2)}`).join(', '));
// the thirteen single instruments, each playing the win: equally loud, none clipping
const solos = await page.evaluate(async () => {
  const m = await import('/js/core/sound.js'), out = [];
  for (const id of Object.keys(m.INSTRUMENTS)) {
    const [L] = await m.render('win', {}, 8, 44100, id);
    let peak = 0, sum = 0; for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i])); sum += L[i] * L[i]; }
    out.push([id, Math.sqrt(sum / L.length), peak]);
  }
  return out;
});
for (const [id, rms, peak] of solos) assert.ok(rms > 0.02 && rms < 0.12 && peak < 0.9 && Number.isFinite(rms), `${id}: rms ${rms}, peak ${peak}`);
log('the thirteen instruments playing "game won": ' + solos.map(([id, rms, peak]) => `${id} ${rms.toFixed(3)}/${peak.toFixed(2)}`).join(', '));
// stocking up: every recording fetched once in the background, so every Score works offline
const stock = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js');
  const t0 = performance.now(), ok = await sound.stockUp(), ms = Math.round(performance.now() - t0);
  const c = await caches.open('arcade.audio.2'), keys = await c.keys();
  let bytes = 0; for (const k of keys) bytes += (await (await c.match(k)).arrayBuffer()).byteLength;
  const again = performance.now(); await sound.stockUp();
  return { ok, ms, files: keys.length, bytes, pack: localStorage.getItem('arcade:audio:pack'), again: Math.round(performance.now() - again), controlled: !!navigator.serviceWorker.controller };
});
assert.ok(stock.controlled && stock.ok && stock.files === 152 && stock.pack === '2' && stock.again < 200, JSON.stringify(stock));
log(`stocking up fetches all ${stock.files} recordings (${(stock.bytes / 1e6).toFixed(1)} MB) into their own cache, and does nothing the second time`);
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
