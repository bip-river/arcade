import { launch, phone, SHOTS } from './lib.mjs';
const BASE = 'http://localhost:8081/';
import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
const own = spawn('python3', ['-m', 'http.server', '8081'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'ignore' });
process.on('exit', () => own.kill('SIGKILL'));       // a failed check must not leave its server behind: the next run would never go offline
await new Promise(r => setTimeout(r, 800));
const browser = await launch();
const { ctx, page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys.find(k => k.startsWith('arcade-'))); return { keys, n: (await c.keys()).length }; });
console.log('  ok  service worker active; cache', cached.keys.join(','), 'holds', cached.n, 'files');
assert.equal(cached.n, 54);

// A Score with recordings, chosen while online: its recordings are fetched once and stored apart from the app's files.
await page.evaluate(() => { localStorage.setItem('arcade:opt:score', '"overture"'); });
await page.reload();
await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
const overture = async () => page.evaluate(async () => { const rec = await import('/js/core/recordings.js'), { SCORES } = await import('/js/scores/index.js'), { sound } = await import('/js/core/sound.js'); return { score: sound.score, ready: rec.ready(rec.banksOf(SCORES.overture)), failed: sound.failed, trouble: sound.trouble }; });
for (let i = 0; i < 100 && !(await overture()).ready; i++) await page.waitForTimeout(100);
assert.deepEqual(await overture(), { score: 'overture', ready: true, failed: '', trouble: '' });
const stored = await page.evaluate(async () => { const c = await caches.open('arcade.audio.2'); return (await c.keys()).length; });
assert.equal(stored, 62, 'Overture\'s 62 recorded notes were not all stored');
console.log('  ok  Overture chosen online: its', stored, 'recorded notes are fetched at launch and stored in their own cache');

// Take the server away entirely, then reload and open games that were never visited.
own.kill('SIGKILL');
await page.waitForTimeout(500);
const t0 = Date.now();
await page.reload();
await page.waitForSelector('.game-card');
assert.equal(await page.locator('.game-card').count(), 6);
console.log(`  ok  launcher loads with the server gone (${Date.now() - t0} ms)`);
for (const id of ['freecell', 'mines', '2048', 'pyramid', 'golf', 'klondike']) {
  await page.goto(BASE + '#/' + id);
  await page.waitForFunction(() => window.arcade && window.arcade.game && (window.arcade.game.state || window.arcade.game.B || window.arcade.game.S), null, { timeout: 8000 });
}
console.log('  ok  all six games open offline');
// The Score fetched earlier plays offline; one never fetched says it needs a connection, and the single instrument carries on.
await page.goto(BASE);
for (let i = 0; i < 100 && !(await overture()).ready; i++) await page.waitForTimeout(100);
assert.deepEqual(await overture(), { score: 'overture', ready: true, failed: '', trouble: '' });
const off = await page.evaluate(async () => {
  const { sound } = await import('/js/core/sound.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
  sound.unlock();
  for (let i = 0; i < 50 && !sound.playing; i++) await sleep(100);
  const playing = sound.playing;
  sound.setScore('harbour');
  for (let i = 0; i < 50 && !sound.failed; i++) await sleep(100);
  const r = { playing, failed: sound.failed, stillPlaying: sound.playing };
  sound.play('deal');                 // the single instrument
  sound.setScore('overture');
  for (let i = 0; i < 50 && !sound.playing; i++) await sleep(100);
  return { ...r, back: sound.playing };
});
assert.deepEqual(off, { playing: true, failed: 'harbour', stillPlaying: false, back: true });
console.log('  ok  offline: Overture plays from its stored recordings; Harbour, never fetched, says so and nothing breaks');
const font = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 16px "Libre Caslon Text"'); });
assert.ok(font); console.log('  ok  the bundled font loads offline');
await page.screenshot({ path: SHOTS + '/offline.png' });
const real = errors.filter(e => !/Failed to load resource|ERR_CONNECTION_REFUSED|net::/.test(e));
console.log(real.length ? 'CONSOLE:\n' + real.join('\n') : 'no script errors offline');
await browser.close();
