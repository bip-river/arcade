// Marble run in the browser at phone size: the course fills the stage and waits for a
// tap; a tap starts the clock; a held arrow key rolls the marble; rolling off the track
// is a fall and the marble comes back; the test player finishes the course and the next
// one opens; a reload brings a run back, waiting.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = (fn, a) => page.evaluate(fn, a);
await page.goto(BASE + '#/marblerun');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/marblerun-start.png` });
const fit = await G(() => { const c = document.querySelector('.mr-canvas').getBoundingClientRect(), g = window.arcade.game; return { w: c.width, h: c.height, scale: g.view.scale, banner: document.querySelector('.rt-banner').textContent }; });
console.log('stage', fit.w, 'x', fit.h, 'scale', fit.scale, '|', fit.banner);
ok(fit.w === 390 && fit.scale === 1, 'the course is drawn at phone size: ' + JSON.stringify(fit));
ok(await G(() => window.arcade.game.loop.held && !document.querySelector('.rt-banner').hidden), 'the course waits for a tap');
await page.locator('.rt-banner').click();
await page.waitForFunction(() => !window.arcade.game.loop.held, null, { timeout: 3000 });
ok(await G(() => document.querySelector('.rt-banner').hidden), 'a tap starts it');
// roll down with a key held
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowDown');
const rolled = await G(() => ({ y: window.arcade.game.S.ball.y, t: window.arcade.game.S.t }));
ok(rolled.y > 100 && rolled.t > 0.5, 'a held key rolls the marble: ' + JSON.stringify(rolled));
await page.screenshot({ path: `${SHOTS}/marblerun-rolling.png` });
// drag steers too
await G(() => window.arcade.game.input.use('touch'));
const box = await page.locator('.mr-canvas').boundingBox();
// off the edge: course 1 has rails at the top, so go on to where it has none
await G(() => { const g = window.arcade.game; const r = g.c.rings[1]; g.S.ball.x = r.x; g.S.ball.y = r.y; g.S.ball.vx = 0; g.S.ball.vy = 0; });
await page.keyboard.down('ArrowLeft');
await page.waitForFunction(() => window.arcade.game.S.falls > 0, null, { timeout: 4000 });
await page.keyboard.up('ArrowLeft');
await page.screenshot({ path: `${SHOTS}/marblerun-fall.png` });
await page.waitForFunction(() => window.arcade.game.S.state === 'roll', null, { timeout: 3000 });
const back = await G(() => { const g = window.arcade.game, r = g.c.rings[g.S.ring]; return { ring: g.S.ring, d: Math.hypot(g.S.ball.x - r.x, g.S.ball.y - r.y), falls: g.S.falls }; });
ok(back.ring === 1 && back.d < 30 && back.falls === 1, 'a fall puts the marble back at the last ring: ' + JSON.stringify(back));
// opening the menu holds the clock
await page.click('#btn-menu').catch(() => {});
await page.waitForTimeout(300);
const heldByMenu = await G(() => window.arcade.game.loop.held);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
console.log('menu holds the clock:', heldByMenu);
// a reload brings the run back, waiting
await G(() => window.arcade.game.pause());
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
const saved = await G(() => ({ held: window.arcade.game.loop.held, t: window.arcade.game.S.t, ring: window.arcade.game.S.ring, banner: document.querySelector('.rt-banner').textContent }));
ok(saved.held && saved.t > 0 && saved.ring === 1, 'the saved run came back held: ' + JSON.stringify(saved));
console.log('after reload:', saved.banner);
// Look ahead travels and comes back
await page.click('.tool >> text=Look ahead');
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOTS}/marblerun-look.png` });
await page.waitForFunction(() => !window.arcade.game.looking, null, { timeout: 12000 });
ok(await G(() => !document.querySelector('.rt-banner').hidden), 'after the look ahead the course waits again');
// the test player finishes the course
await page.locator('.rt-banner').click();
await page.waitForFunction(() => !window.arcade.game.loop.held, null, { timeout: 3000 });
await G(async () => {
  const { pilot } = await import('./js/games/marblecourses.js');
  const g = window.arcade.game, p = pilot(g.c);
  g.input.read = () => p(g.S);
});
await page.waitForFunction(() => window.arcade.game.S.state === 'done', null, { timeout: 30000 });
await page.waitForSelector('.dialog');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/marblerun-done.png` });
console.log('finish dialog:', await G(() => document.querySelector('.dialog').innerText.replace(/\n+/g, ' | ')));
ok(await G(() => JSON.parse(localStorage.getItem('arcade:opt:marblerun:reached') ?? localStorage.getItem('opt:marblerun:reached') ?? '0')) === 2, 'finishing course 1 opens course 2');
await page.click('.dialog >> text=Next course');
await page.waitForTimeout(400);
ok(await G(() => window.arcade.game.S.c) === 2, 'Next course opens course 2');
await page.screenshot({ path: `${SHOTS}/marblerun-2.png` });
await page.click('.tool >> text=Courses');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/marblerun-courses.png` });
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
