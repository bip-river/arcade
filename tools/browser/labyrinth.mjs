// Labyrinth in the browser at phone size: the board fits, waits for a tap, the marble
// rolls with the pretend motion sensor and with a drag, a hole sends it back, Route shows,
// the cup ends the board and the next one opens.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { ctx, page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
const cdp = await ctx.newCDPSession(page);
const tilt = (beta, gamma) => cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta, gamma });
await tilt(30, 0);
await page.goto(BASE + '#/labyrinth');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.R);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/labyrinth-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.lb-wrap').getBoundingClientRect(), b = document.querySelector('.lb-board').getBoundingClientRect();
  return { w: Math.round(b.width), h: Math.round(b.height), sw: Math.round(st.width), sh: Math.round(st.height), inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom };
});
console.log('board', fit);
ok(fit.inside && fit.w >= 300, 'the board fits: ' + JSON.stringify(fit));
ok(await G(() => !document.querySelector('.lb-banner').hidden && window.arcade.game.loop.held), 'the board waits for a tap');
console.log('banner:', await G(() => document.querySelector('.lb-banner').innerText.replace(/\n/g, ' | ')));
await page.locator('.lb-banner').tap();
await page.waitForFunction(() => !window.arcade.game.loop.held);
console.log('steering by', await G(() => window.arcade.game.input.mode));
ok(await G(() => window.arcade.game.input.mode === 'tilt'), 'tilt is in use');
// held at 30 degrees is level: nothing moves
await page.waitForTimeout(500);
const at0 = await G(() => [window.arcade.game.R.ball.x, window.arcade.game.R.ball.y]);
ok(at0[0] === 30 && at0[1] === 30, 'level where it was held: ' + at0);
// lean right and toward the player
await tilt(36, 8);
await page.waitForTimeout(600);
const at1 = await G(() => [window.arcade.game.R.ball.x, window.arcade.game.R.ball.y]);
ok(at1[0] > at0[0] + 5 || at1[1] > at0[1] + 5, 'the marble rolled: ' + at1);
await page.screenshot({ path: `${SHOTS}/labyrinth-rolling.png` });
await tilt(30, 0);
// Route
await page.click('.tool >> text=Route');
await page.waitForTimeout(500);
ok(await G(() => document.querySelector('.lb-l-route').classList.contains('on')), 'Route shows the way');
await page.screenshot({ path: `${SHOTS}/labyrinth-route.png` });
// a hole sends it back
await G(() => { const g = window.arcade.game, h = g.R.B.holes.find(x => !x.goal); g.R.ball.x = h.x; g.R.ball.y = h.y; g.R.ball.vx = g.R.ball.vy = 0; });
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.R.falls === 1), 'a fall is counted');
await page.waitForTimeout(1100);
ok(await G(() => { const g = window.arcade.game; return !g.R.ball.fell && Math.hypot(g.R.ball.x - 30, g.R.ball.y - 30) < 12; }), 'the marble is back at the start');
// the menu holds it; the banner starts it again
await page.locator('#btn-menu').tap();
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.loop.held), 'the menu holds the marble');
await page.screenshot({ path: `${SHOTS}/labyrinth-menu.png` });
await page.locator('.sheet-item', { hasText: 'Drag on the board' }).tap();
await page.waitForTimeout(300);
console.log('paused banner:', await G(() => document.querySelector('.lb-banner').innerText.replace(/\n/g, ' | ')));
await page.locator('.lb-banner').tap();
await page.waitForFunction(() => !window.arcade.game.loop.held);
ok(await G(() => window.arcade.game.input.mode === 'touch'), 'steering by touch now');
// drag down: the board leans down
const box = await page.locator('.lb-board').boundingBox();
const before = await G(() => window.arcade.game.R.ball.y);
await page.mouse.move(box.x + 200, box.y + 300);
await page.mouse.down();
await page.mouse.move(box.x + 200, box.y + 360, { steps: 4 });
await page.waitForTimeout(500);
await page.mouse.up();
ok(await G(() => window.arcade.game.R.ball.y) > before + 5, 'a drag leans the board');
// the cup
await G(() => { const g = window.arcade.game, c = g.R.B.cup; g.R.ball.x = c.x - 16; g.R.ball.y = c.y; g.R.ball.vx = 40; g.R.ball.vy = 0; });
await page.waitForFunction(() => window.arcade.game.R.done, null, { timeout: 5000 });
await page.waitForTimeout(500);
console.log('done banner:', await G(() => document.querySelector('.lb-banner').innerText.replace(/\n/g, ' | ')));
await page.screenshot({ path: `${SHOTS}/labyrinth-done.png` });
await page.locator('.lb-banner').tap();
await page.waitForTimeout(400);
ok(await G(() => window.arcade.game.R.n === 2 && !window.arcade.game.R.done), 'the next board opens');
await page.screenshot({ path: `${SHOTS}/labyrinth-board2.png` });
// a reload comes back to the board reached, held
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.R);
ok(await G(() => window.arcade.game.R.n === 2 && window.arcade.game.loop.held), 'a reload comes back to board 2, held');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
