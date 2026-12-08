// Powder in the browser at phone size: the card before a run, a run started by thumb
// (no tilt here), the hill drawn, a pause, a saved run coming back paused, a phone that
// does report tilt steering by it, and a set run ridden to the finish.
// Written 2026-12-07 but not yet run: the session that wrote it could not serve the app.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/powder');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/powder-card.png` });
const card = await G(() => {
  const w = document.querySelector('.pw-wrap').getBoundingClientRect(), c = document.querySelector('.pw-card').getBoundingClientRect();
  const chips = [...document.querySelectorAll('.pw-chip')].map(b => b.getBoundingClientRect());
  return { inside: c.left >= w.left && c.right <= w.right && c.bottom <= w.bottom && c.top >= w.top, chips: chips.length, small: Math.min(...chips.map(r => r.height)), go: document.querySelector('.pw-go').getBoundingClientRect().height };
});
ok(card.inside && card.chips === 6 && card.small >= 44 && card.go >= 44, 'the card fits and its buttons are big enough: ' + JSON.stringify(card));
// pick the board and a set run, then back to skis on the endless mountain
await page.click('.pw-chip >> text=Board');
await page.click('.pw-chip >> text=Glades');
ok(await G(() => window.arcade.game.S.ride === 'board' && window.arcade.game.S.hill === 'glades'), 'chips pick the ride and the hill');
await page.click('.pw-chip >> text=Skis');
await page.click('.pw-chip >> text=Endless mountain');
await page.click('.pw-go');
await page.waitForFunction(() => !window.arcade.game.loop.held, null, { timeout: 4000 });
ok(await G(() => window.arcade.game.input.mode === 'touch'), 'no tilt here, so the thumb steers');
console.log('toast:', await G(() => document.querySelector('.toast')?.textContent));
// steer by thumb along the clear line for a while
const center = { x: 195, y: 500 };
await page.mouse.move(center.x, center.y);
await page.mouse.down();
for (let n = 0; n < 60; n++) {
  const want = await G(async () => { const m = await import('./js/games/powderhill.js'); return m.lineSteer(window.arcade.game.S); });
  await page.mouse.move(center.x + want * 64, center.y);
  await page.waitForTimeout(100);
  if (n === 25) await page.screenshot({ path: `${SHOTS}/powder-run.png` });
}
await page.mouse.up();
const run = await G(() => { const S = window.arcade.game.S; return { z: S.z, v: S.v, falls: S.falls }; });
console.log('after 6 seconds by thumb:', JSON.stringify(run));
ok(run.z > 40 && run.falls === 0, 'the thumb rides the line');
// Line shows the clear way; then space pauses
await page.click('.tool >> text=Line');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/powder-line.png` });
await page.keyboard.press(' ');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.loop.held && !document.querySelector('.pw-banner').hidden), 'a held run shows Paused');
await page.screenshot({ path: `${SHOTS}/powder-paused.png` });
// a reload brings the run back, paused
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const back = await G(() => ({ z: window.arcade.game.S.z, held: window.arcade.game.loop.held, banner: document.querySelector('.pw-banner').textContent }));
ok(back.z > 40 && back.held && /Paused/.test(back.banner), 'the saved run came back paused: ' + JSON.stringify(back));
// a phone that reports tilt: lean it right and the rider goes right
const tip = side => G(s => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma: s })), side);
await page.evaluate(() => { window.tipTimer = setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma: window.tipSide || 0 })), 30); });
await page.locator('.pw-banner').click();
await page.waitForFunction(() => !window.arcade.game.loop.held);
ok(await G(() => window.arcade.game.input.mode === 'tilt'), 'a phone that reports tilt is steered by it');
const x0 = await G(() => window.arcade.game.S.x);
await page.evaluate(() => { window.tipSide = 20; });
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/powder-lean.png` });
const tilt = await G(() => ({ x: window.arcade.game.S.x, lean: window.arcade.game.S.lean, falls: window.arcade.game.S.falls }));
console.log('leaning right:', JSON.stringify(tilt));
ok(tilt.falls > 0 || (tilt.x > x0 + 0.5 && tilt.lean > 0.5), 'tilting right steers right');
// tapping the hill pauses while tilting
await page.mouse.click(195, 300);
await page.waitForTimeout(200);
ok(await G(() => window.arcade.game.loop.held || window.arcade.game.S.over), 'a tap on the hill pauses a tilted run');
await page.evaluate(() => { clearInterval(window.tipTimer); });
// a set run, by keyboard through the last stretch, to the finish
await page.keyboard.press('n');
await page.waitForTimeout(300);
if (await G(() => !!document.querySelector('.scrim'))) await page.click('text=New run');
await page.waitForTimeout(300);
await page.click('.pw-chip >> text=Meadow');
await page.click('.pw-go');
await page.waitForFunction(() => !window.arcade.game.loop.held);
// put the rider on the open snow before the finish (the hill itself is ridden in tests/powder.test.mjs)
await G(async () => { const m = await import('./js/games/powderhill.js'); const S = window.arcade.game.S; S.z = 650; S.x = m.lineAt(S.hill, S.seed, 700); S.v = 12; });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/powder-finish.png` });
await page.waitForFunction(() => window.arcade.game.S.done || window.arcade.game.S.falls > 0, null, { timeout: 15000 });
await page.waitForFunction(() => window.arcade.game.S.done, null, { timeout: 30000 });
await page.waitForSelector('.scrim', { timeout: 4000 });
await page.waitForTimeout(300);
console.log('finish dialog:', await G(() => document.querySelector('.scrim h2')?.textContent));
await page.screenshot({ path: `${SHOTS}/powder-done.png` });
ok(await G(() => JSON.parse(localStorage.getItem('arcade:stats:powder-meadow-skis') || '{}').won === 1), 'the finish was counted');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
