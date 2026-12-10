// Leaving the app fades every sound out and pauses the audio; coming back fades it in
// (0.29.1, core/sound.js leave/focus). Plays a Score on the launcher, then pretends the
// page is hidden (as on an app switch or a locked screen) and the window loses focus
// (another window on a computer), and listens to what comes out of the app's fader.
//   node tools/browser/focus.mjs       (app served on 8080: npm run serve)
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
// (as an Android phone: on an iPhone the first touch back starts the sound afresh instead,
// 0.44.1; tools/browser/soundwake.mjs checks that)
const { ctx, page, errors } = await phone(browser, { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
await ctx.addInitScript(() => {
  // Hidden on demand: Playwright cannot put a page in the background.
  let hidden = false;
  Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
  Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible'), configurable: true });
  window.__hide = h => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  // Keep the app's audio context, and listen to its fader.
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...a) { super(...a); window.__ac = this; }
  };
  // RMS of the fader's output, sampled every 50 ms, kept in __trace.
  window.__trace = [];
  window.__listen = () => {
    const ac = window.__ac, an = ac.createAnalyser();
    an.fftSize = 2048; ac.fader.connect(an);
    const buf = new Float32Array(an.fftSize), t0 = performance.now();
    setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let s = 0; for (const v of buf) s += v * v;
      window.__trace.push({ t: (performance.now() - t0) / 1000, rms: Math.sqrt(s / buf.length), gain: ac.fader.gain.value, state: ac.state });
    }, 50);
  };
});
await page.goto(BASE);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:score', '"parlour"'); });
await page.goto(BASE);
await page.mouse.click(200, 300);                 // the first touch starts the sound
await page.waitForFunction(() => window.__ac && window.__ac.fader && window.__ac.state === 'running');
await page.evaluate(() => window.__listen());
// The launcher's ambience, plus a few notes so there is something to hear.
await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); for (let i = 0; i < 6; i++) setTimeout(() => sound.play('card'), i * 300); });
await page.waitForTimeout(2500);

const at = async () => page.evaluate(() => window.__trace.length);
const slice = (tr, a, b) => tr.slice(a, b);
const loud = rows => Math.max(...rows.map(r => r.rms));

// 1 The page is put away (app switch, locked screen).
const before = await at();
await page.evaluate(() => window.__hide(true));
await page.waitForTimeout(1500);
const hidden = await at();
let tr = await page.evaluate(() => window.__trace);
const gains = slice(tr, before, hidden).map(r => r.gain);
console.log('leave:', slice(tr, before, hidden).map(r => `${r.gain.toFixed(2)}/${r.state[0]}`).join(' '));
assert.ok(loud(slice(tr, before - 20, before)) > 0.001, 'sound was playing before leaving');
for (let i = 1; i < gains.length; i++) assert.ok(gains[i] <= gains[i - 1] + 1e-6, 'fades out without rising');
assert.equal(await page.evaluate(() => window.__ac.state), 'suspended', 'audio paused once faded');
assert.ok(gains.at(-1) < 0.001, 'faded to silence');
// A game sound while away makes nothing.
await page.evaluate(async () => { const { sound } = await import('/js/core/sound.js'); sound.play('card'); });
assert.equal(await page.evaluate(() => window.__ac.state), 'suspended', 'a game sound while away does not restart the audio');

// 2 Back again: picks up and fades in.
const back = await at();
await page.evaluate(() => window.__hide(false));
await page.waitForTimeout(2200);
tr = await page.evaluate(() => window.__trace);
const up = slice(tr, back, tr.length);
console.log('return:', up.map(r => `${r.gain.toFixed(2)}/${r.state[0]}`).join(' '));
for (let i = 1; i < up.length; i++) assert.ok(up[i].gain >= up[i - 1].gain - 1e-6, 'fades in without dipping');
assert.equal(await page.evaluate(() => window.__ac.state), 'running');
assert.ok(up.at(-1).gain > 0.999, 'back to full');
assert.ok(up.filter(r => r.gain > 0.05 && r.gain < 0.95).length >= 10, 'a gradual fade, not a jump');

// 3 Another window takes focus (a computer), then this one again.
const b2 = await at();
await page.evaluate(() => window.dispatchEvent(new Event('blur')));
await page.waitForTimeout(1200);
assert.equal(await page.evaluate(() => window.__ac.state), 'suspended', 'paused when the window loses focus');
await page.evaluate(() => window.dispatchEvent(new Event('focus')));
await page.waitForTimeout(2000);
tr = await page.evaluate(() => window.__trace);
assert.equal(await page.evaluate(() => window.__ac.state), 'running');
assert.ok(tr.at(-1).gain > 0.999, 'back to full after focus');
assert.ok(loud(tr.slice(-10)) > 0.0005, 'sound again after focus');

// 4 Leave and come straight back before the fade ends: it turns round smoothly.
await page.evaluate(() => window.__hide(true));
await page.waitForTimeout(250);
const mid = await at();
await page.evaluate(() => window.__hide(false));
await page.waitForTimeout(2000);
tr = await page.evaluate(() => window.__trace);
assert.equal(await page.evaluate(() => window.__ac.state), 'running', 'a quick return never pauses');
assert.ok(tr.at(-1).gain > 0.999);
const turn = tr.slice(mid - 3, mid + 6).map(r => r.gain);
console.log('turn round:', turn.map(g => g.toFixed(2)).join(' '));
for (let i = 1; i < turn.length; i++) assert.ok(Math.abs(turn[i] - turn[i - 1]) < 0.25, 'no jump when turning round');

// 5 A touch after a hidden spell (iOS: the context may need a touch) brings the sound back.
await page.evaluate(() => window.__hide(true));
await page.waitForTimeout(1000);
await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); });
await page.mouse.click(200, 300);
await page.waitForTimeout(2000);
assert.equal(await page.evaluate(() => window.__ac.state), 'running', 'a touch brings it back');

assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource/.test(e)), []);
console.log('focus: ok');
await browser.close();
