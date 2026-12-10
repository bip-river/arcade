// The sound comes back after iOS leaves the audio unable to play (Jack, 2026-12-10: after the
// 0.44.0 update every game was silent until the app was closed and opened again). Three ways
// a context can be dead are faked here, since a desktop browser never does them on its own:
// a "running" context whose clock has stopped, a resume() that never finishes, and Safari's
// "interrupted" state. Each time, the next touch must make a new context that plays.
//   node tools/browser/soundwake.mjs       (app served on 8080: npm run serve)
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { ctx, page, errors } = await phone(browser);
await ctx.addInitScript(() => {
  let hidden = false;
  Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
  Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible'), configurable: true });
  window.__hide = h => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  const AC = window.AudioContext;
  window.__made = 0;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ac = this; window.__made++; } };
});
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
await page.goto(BASE);
await P(() => { localStorage.clear(); localStorage.setItem('arcade:opt:score', '"parlour"'); });
await page.goto(BASE);
const touch = async () => { await page.mouse.click(200, 300); await page.waitForTimeout(150); };
const live = n => page.waitForFunction(n => window.__made === n && window.__ac.state === 'running', n, { timeout: 5000 });
await touch(); await live(1);
ok(true, 'the first touch starts the sound');
await page.waitForTimeout(1500);
await touch();
ok(await P(() => window.__made === 1), 'a healthy context is kept (its music goes on)');

// 1. "running", but its clock has stopped
await P(() => { const t = window.__ac.currentTime; Object.defineProperty(window.__ac, 'currentTime', { get: () => t, configurable: true }); });
await page.waitForTimeout(1600);
await touch(); await live(2);
ok(true, 'a running context whose clock stopped is replaced at the next touch');

// 2. stopped, and resume() never finishes
await P(async () => { const ac = window.__ac; await ac.suspend(); ac.resume = () => new Promise(() => {}); });
await touch();
ok(await P(() => window.__made === 2), 'a stopped context is first asked to resume');
await page.waitForTimeout(700);
await touch(); await live(3);
ok(true, 'one that has not resumed by the next touch is replaced');

// 3. Safari's "interrupted" (a call, Siri, another app's audio)
await P(() => { const ac = window.__ac; Object.defineProperty(ac, 'state', { get: () => 'interrupted', configurable: true }); ac.dispatchEvent(new Event('statechange')); });
await touch(); await live(4);
ok(true, 'an interrupted context is replaced at the next touch');

// 4. on an iPhone, back from the background: the music comes back by itself, no touch, in
// the same context (Jack, 2026-12-10, after 0.44.1 had made it wait for a touch)
await P(() => window.__hide(true)); await page.waitForTimeout(1200);
await P(() => window.__hide(false));
await page.waitForFunction(() => window.__ac.state === 'running', null, { timeout: 3000 });
ok(await P(() => window.__made === 4), 'back from the background (iPhone), the music resumes by itself');
await page.waitForTimeout(1800);
ok(await P(() => window.__ac.fader.gain.value > 0.95), 'and fades all the way back in');
// a context that comes back stuck is still replaced at the first touch
await P(() => window.__hide(true)); await page.waitForTimeout(1200);
await P(() => { window.__ac.resume = () => new Promise(() => {}); window.__hide(false); });
await page.waitForTimeout(800);
await touch(); await page.waitForTimeout(700); await touch(); await live(5);
ok(true, 'one that comes back stuck is replaced at a touch');

// and the new one makes sound: listened to at its fader over a few touches
await P(() => { const an = window.__ac.createAnalyser(); an.fftSize = 2048; window.__ac.fader.connect(an); window.__peak = 0; const b = new Float32Array(2048); setInterval(() => { an.getFloatTimeDomainData(b); for (const v of b) window.__peak = Math.max(window.__peak, Math.abs(v)); }, 40); });
for (let i = 0; i < 4; i++) { await touch(); await page.waitForTimeout(500); }
const peak = await P(() => window.__peak);
ok(peak > 0.001, 'and the new context plays (peak ' + peak.toFixed(3) + ' at the fader)');
ok(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close();
