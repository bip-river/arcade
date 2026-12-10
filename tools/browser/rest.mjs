// With nothing left to play, the audio rests (after 0.44.0, core/sound.js tick): with the sound
// Off it pauses a second after the last touch; with a single instrument and no Score, once
// its notes have rung out. A touch wakes it again.
//   node tools/browser/rest.mjs       (app served on 8080: npm run serve)
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { ctx, page } = await phone(browser);
await ctx.addInitScript(() => {
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ac = this; } };
});
const state = () => page.evaluate(() => window.__ac && window.__ac.state);
const wait = s => page.waitForTimeout(s * 1000);

// A single instrument, no Score: rests after its notes ring out.
await page.goto(BASE);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:score', '""'); localStorage.setItem('arcade:opt:scored', 'false'); });
await page.goto(BASE);
await page.mouse.click(200, 300);
await page.waitForFunction(() => window.__ac && window.__ac.state === 'running');
const band = await page.evaluate(async () => (await import('./js/core/sound.js')).sound.playing);
await wait(4);
const early = await state();
await wait(6);
const late = await state();
console.log('one instrument: band', band, '| at 4 s', early, '| at 10 s', late);
assert.equal(early, 'running');
assert.equal(late, 'suspended');
await page.mouse.click(200, 300);
await page.waitForFunction(() => window.__ac.state === 'running', null, { timeout: 3000 });
console.log('one instrument: a touch wakes it');

// Sound Off: rests within about a second.
await page.evaluate(async () => (await import('./js/core/sound.js')).sound.setLevel('off'));
await page.mouse.click(200, 300);
await wait(2);
const off = await state();
console.log('sound off: at 2 s', off);
assert.equal(off, 'suspended');
await page.evaluate(async () => (await import('./js/core/sound.js')).sound.setLevel('on'));
await page.mouse.click(200, 300);
await page.waitForFunction(() => window.__ac.state === 'running', null, { timeout: 3000 });
console.log('sound back on: a touch wakes it');
console.log('rest: ok');
await browser.close();
