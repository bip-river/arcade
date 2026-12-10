// Orrery in the browser at phone size: the table fits, the game waits for a tap, a held
// lane launches the ball, a robot on the flippers lights stars, a drained last ball ends it:
// the painting blooms and offers to keep the plate, and the kept plate shows under Kept.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.addInitScript(() => localStorage.removeItem('arcade:pinball:sky'));
await page.goto(BASE + '#/pinball');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
// the first game of a visit opens with the sky spreading out from the sun, then the banner
await page.waitForFunction(() => !window.arcade.game.banner.hidden, null, { timeout: 5000 });
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/pinball-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.pb-wrap').getBoundingClientRect(), f = document.querySelector('.pb-field').getBoundingClientRect();
  return { w: f.width, h: f.height, inside: f.left >= st.left - 1 && f.right <= st.right + 1 && f.top >= st.top - 1 && f.bottom <= st.bottom + 1 };
});
console.log('table', fit.w, 'x', fit.h);
ok(fit.inside && fit.w >= 150, 'the table fits: ' + JSON.stringify(fit));
ok(await G(() => !window.arcade.game.banner.hidden && window.arcade.game.loop.held), 'the game waits for a tap');
await page.locator('.pb-banner').click();
await page.waitForTimeout(200);
ok(!(await G(() => window.arcade.game.loop.held)), 'a tap starts it');
// Hold the lane at the bottom right, then let go.
const box = await page.locator('.pb-field').boundingBox();
const k = box.width;
await page.mouse.move(box.x + 0.92 * k, box.y + 1.85 * k);
await page.mouse.down();
await page.waitForTimeout(550);
await page.screenshot({ path: `${SHOTS}/pinball-pull.png` });
await page.mouse.up();
await page.waitForTimeout(300);
const launched = await G(() => { const S = window.arcade.game.S; return { wait: S.wait, y: S.balls[0].y }; });
ok(!launched.wait && launched.y < 1.8, 'letting go launches the ball: ' + JSON.stringify(launched));
// A robot on the flippers for a while.
await G(async () => {
  const { autoKeys, launch } = await import('./js/games/pinballrules.js');
  const g = window.arcade.game;
  window.__bot = setInterval(() => { const S = g.S; if (S.wait && !S.over) launch(S, 0.6); const k = autoKeys(S); g.held.l = k[0]; g.held.r = k[1]; }, 16);
});
await page.waitForTimeout(12000);
await page.screenshot({ path: `${SHOTS}/pinball-play.png` });
const lit = await G(() => Object.keys(window.arcade.game.S.lit).length);
console.log('stars lit in 12 s:', lit);
ok(lit > 0, 'stars are lit in play');
// The last ball drains: the painting blooms, then the end dialog.
await G(() => { clearInterval(window.__bot); const S = window.arcade.game.S; S.ball = 3; S.saveUntil = 0; S.multi = 'done'; S.balls = [S.balls[0]]; S.balls[0].x = 0.46; S.balls[0].y = 2.09; S.balls[0].on = 'table'; S.wait = false; });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/pinball-trace.png` });
await page.waitForSelector('text=Keep this plate', { timeout: 6000 });
await page.screenshot({ path: `${SHOTS}/pinball-over.png` });
await page.click('text=Keep this plate');
await page.waitForTimeout(300);
ok(await G(() => JSON.parse(localStorage.getItem('arcade:pinball:kept') || '[]').length === 1), 'the picture is kept');
await page.click('.tool >> text=Kept');
await page.waitForSelector('.pb-pic');
await page.screenshot({ path: `${SHOTS}/pinball-kept.png` });
await page.click('.pb-pic');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/pinball-picture.png` });
const real = errors.filter(e => !/favicon|AudioContext|Permissions/i.test(e));
ok(!real.length, 'no errors: ' + real.join(' | '));
await browser.close();
if (fail.length) { console.log('FAIL\n' + fail.join('\n')); process.exit(1); }
console.log('ok');
