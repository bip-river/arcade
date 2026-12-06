// The tilt test under About, driven with Chrome's pretend motion sensor.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { ctx, page, errors } = await phone(browser);
await page.goto(BASE);
const cdp = await ctx.newCDPSession(page);
await page.locator('#btn-about').tap();
await page.locator('.pick', { hasText: 'Tilt test' }).tap();
await page.waitForTimeout(300);
for (const [beta, gamma] of [[40, -12], [41, -15], [38, 20], [35, 22]]) {
  await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta, gamma });
  await page.waitForTimeout(350);
}
await page.waitForTimeout(900);
const rows = await page.evaluate(() => { const d = document.querySelectorAll('.scrim:last-child dl > *'); const out = {}; for (let i = 0; i < d.length; i += 2) out[d[i].textContent] = d[i + 1].textContent; return out; });
console.log(rows);
await page.screenshot({ path: SHOTS + '/v5-tilt.png' });
assert.equal(rows['Side to side'], '+22°');
assert.equal(rows['Front to back'], '+35°');
assert.ok(['not needed', 'granted'].includes(rows['Access']));
await page.locator('.scrim:last-child .btn.primary').tap();
await page.waitForTimeout(200);
assert.ok(await page.locator('.dialog h2', { hasText: 'About this copy' }).isVisible(), 'back on the About box');
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
