// The live sound path on each instrument: every sound, a burst that forces old notes to be
// let go, and a switch of instrument mid-ring. Nothing may go wrong quietly.
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE);
await page.locator('.game-card', { hasText: 'Klondike' }).tap();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.state);
const out = await page.evaluate(async () => {
  const m = await import('/js/core/sound.js');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rows = [];
  for (const id of Object.keys(m.INSTRUMENTS)) {
    m.sound.setInstrument(id);
    const t0 = performance.now();
    for (const [, name, kind] of m.CATALOG) m.sound.demo(name, kind);
    const first = performance.now() - t0;
    for (let i = 0; i < 60; i++) { m.sound.play('home', { rank: 1 + (i % 13) }); await sleep(25); }   // a fast finish
    const t1 = performance.now();
    for (const [, name, kind] of m.CATALOG) m.sound.demo(name, kind);
    rows.push({ id, state: m.sound.state, trouble: m.sound.trouble, firstMs: Math.round(first), againMs: Math.round(performance.now() - t1) });
    await sleep(300);
  }
  m.sound.setInstrument('piano');
  return rows;
});
for (const r of out) {
  console.log(r.id.padEnd(7), r.state, '| every sound, first time:', r.firstMs, 'ms; again:', r.againMs, 'ms', r.trouble ? '| TROUBLE: ' + r.trouble : '');
  assert.equal(r.state, 'running'); assert.equal(r.trouble, '');
}
// the About box reports the instrument
await page.locator('#btn-back').tap();
await page.locator('#btn-about').tap();
await page.waitForTimeout(200);
const about = await page.locator('.dialog dl').innerText();
assert.match(about, /Soft piano, on \(running\)/); assert.match(about, /\d+\.\d+\.\d+/);
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
