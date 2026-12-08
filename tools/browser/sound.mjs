// Renders every sound on every instrument without playing it, measures it, then
// drives the live path: unlock, the sound sheet, the instrument switch and the listen list.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE);
const rows = await page.evaluate(async () => {
  const m = await import('/js/core/sound.js');
  const opts = { home: { rank: 7 }, chain: { n: 6 }, merge: { values: [8, 64, 512] } };
  function hiShare(d, rate) {
    const N = 1 << 17, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < Math.min(N, d.length); i++) re[i] = d[i];
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= N; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2; const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    let total = 0, hi = 0; for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; total += p; if (k * rate / N > 2000) hi += p; }
    return hi / total;
  }
  const out = [];
  for (const id of Object.keys(m.INSTRUMENTS)) {
    for (const name of Object.keys(m.SOUNDS)) {
      const t0 = performance.now();
      const [L, R] = await m.render(name, opts[name] || {}, 14, 44100, id);
      const ms = performance.now() - t0;
      let peak = 0, last = 0, first = -1, bad = 0, peakAt = 0;
      for (let i = 0; i < L.length; i++) {
        if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) bad++;
        const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
        if (a > peak) { peak = a; peakAt = i; }
        if (a > 0.002) { if (first < 0) first = i; last = i; }
      }
      // time for the sound to reach half its peak: how sudden the start is
      let half = 0; for (let i = 0; i < L.length; i++) if (Math.max(Math.abs(L[i]), Math.abs(R[i])) >= peak / 2) { half = i; break; }
      const tailEnd = Math.max(Math.abs(L[L.length - 1]), Math.abs(R[R.length - 1]));
      out.push({ id, name, peak: +peak.toFixed(3), secs: +((last - first) / 44100).toFixed(2), rise: +((half - first) / 44.1).toFixed(1), hi: +(hiShare(L, 44100) * 100).toFixed(2), bad, tailEnd, ms: Math.round(ms) });
    }
  }
  return out;
});
let id = '';
for (const r of rows) {
  if (r.id !== id) { id = r.id; console.log(`\n${id}\nsound      peak   seconds  rise(ms)  above 2 kHz`); }
  console.log(r.name.padEnd(10), String(r.peak).padEnd(6), String(r.secs).padEnd(8), String(r.rise).padEnd(9), r.hi + '%');
  assert.equal(r.bad, 0, r.name + ' produced invalid samples');
  assert.ok(r.peak > 0.03, `${r.id} ${r.name} is too quiet to hear (${r.peak})`);
  assert.ok(r.peak < 0.7, `${r.id} ${r.name} is loud enough to reach the limiter (${r.peak})`);
  assert.ok(r.secs > 0.3 && r.secs < 12.5, `${r.id} ${r.name} has an odd length (${r.secs})`);
  assert.ok(r.tailEnd < 0.002, `${r.id} ${r.name} is cut off`);
  // Plucked steel and silk are brighter than the rest at the top of the scale (the win's high
  // notes): that is their own tone, chosen by ear, not hiss.
  assert.ok(r.hi < (r.id === 'dulcimer' || r.id === 'koto' ? 6 : 4), `${r.id} ${r.name}: ${r.hi}% of its energy is above 2 kHz`);
}
console.log('\nslowest render', Math.max(...rows.map(r => r.ms)), 'ms');

// Live path: the sound sheet inside a game (volume marks, a row of instruments, "Hear every game sound")
await page.locator('.game-card', { hasText: '2048' }).tap();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const first = await page.evaluate(async () => { const m = await import('/js/core/sound.js'); m.sound.play('win'); return { state: m.sound.state, inst: m.sound.instrument, level: m.sound.level }; });
assert.deepEqual(first, { state: 'running', inst: 'piano', level: 'on' });
const open = async () => { await page.locator('#btn-menu').tap(); await page.locator('.sheet-item', { hasText: 'Sound' }).tap(); await page.waitForTimeout(300); };
await open();
await page.screenshot({ path: SHOTS + '/v10-sound-sheet-instruments.png' });
assert.equal(await page.locator('.sm-card').count(), 11, 'the eleven Scores are not on the sheet');
const read = () => page.evaluate(async () => {
  const m = await import('/js/core/sound.js'), now = document.querySelector('.sm-now');
  return { level: m.sound.level, inst: m.sound.instrument, state: m.sound.state, trouble: m.sound.trouble, saved: [localStorage.getItem('arcade:opt:sound'), localStorage.getItem('arcade:opt:instrument')],
    now: now && now.textContent, on: [...document.querySelectorAll('.sm-vol [aria-pressed="true"], .sm-strip [aria-checked="true"]')].map(b => b.getAttribute('aria-label')) };
});
let st = await read();
// a new player in 2048 hears its suggested Score (scores/suggested.js), so no single instrument is marked
assert.deepEqual(st.on, ['On']); assert.equal(st.now, (await import('../../js/scores/index.js')).SCORES[(await import('../../js/scores/suggested.js')).SUGGESTED['2048']].name);
const names = await page.evaluate(async () => { const m = await import('/js/core/sound.js'); return Object.entries(m.INSTRUMENTS).map(([id, I]) => [I.name, id]); });
assert.equal(names.length, 13);
for (const [label, inst] of [...names.slice(1), names[3]]) {
  await page.locator(`.sm-strip .sm-pick[aria-label="${label}"]`).tap();
  await page.waitForTimeout(350);
  st = await read();
  assert.equal(st.inst, inst); assert.deepEqual(st.on, ['On', label]); assert.equal(st.now, label); assert.equal(st.saved[1], JSON.stringify(inst)); assert.equal(st.trouble, '');
  assert.ok(await page.locator('.sm-sheet').isVisible(), 'the sheet stays open while choosing');
}
console.log('  ok  each of the thirteen instruments can be chosen from the row; the sheet names the one chosen and stays open');
await page.locator('.sm-vol button[aria-label="Quiet"]').tap();
await page.waitForTimeout(150);
st = await read();
assert.deepEqual(st.on, ['Quiet', 'Flute']); assert.equal(st.level, 'quiet');
await page.screenshot({ path: SHOTS + '/v10-sound-sheet-flute.png' });
await page.locator('.sm-done').tap();
await page.waitForTimeout(150);
assert.equal(await page.locator('.sm-sheet').count(), 0, 'Done closes the sheet');
// reload: the choice is remembered
await page.reload();
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.S);
st = await read();
assert.equal(st.inst, 'flute'); assert.equal(st.level, 'quiet');
// listen list
await open();
await page.locator('.sm-strip .sm-pick[aria-label="Soft piano"]').tap();
await page.locator('.sm-vol button[aria-label="On"]').tap();
await page.locator('.sm-listen').tap();
await page.waitForTimeout(250);
await page.screenshot({ path: SHOTS + '/v4-listen.png' });
const n = await page.locator('.pick').count();
for (let i = 0; i < n; i++) await page.locator('.pick').nth(i).tap();
assert.ok(await page.locator('.dialog').isVisible(), 'the list stays open while listening');
st = await read();
console.log('live:', JSON.stringify(st), 'entries in the listen list:', n);
assert.equal(st.inst, 'piano'); assert.equal(st.level, 'on'); assert.equal(n, 22); assert.equal(st.state, 'running');
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
