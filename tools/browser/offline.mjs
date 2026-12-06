import { launch, phone, SHOTS } from './lib.mjs';
const BASE = 'http://localhost:8081/';
import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
const own = spawn('python3', ['-m', 'http.server', '8081'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await launch();
const { ctx, page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]); return { keys, n: (await c.keys()).length }; });
console.log('  ok  service worker active; cache', cached.keys.join(','), 'holds', cached.n, 'files');
assert.equal(cached.n, 31);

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
const font = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 16px "Libre Caslon Text"'); });
assert.ok(font); console.log('  ok  the bundled font loads offline');
await page.screenshot({ path: SHOTS + '/offline.png' });
const real = errors.filter(e => !/Failed to load resource|ERR_CONNECTION_REFUSED|net::/.test(e));
console.log(real.length ? 'CONSOLE:\n' + real.join('\n') : 'no script errors offline');
await browser.close();
