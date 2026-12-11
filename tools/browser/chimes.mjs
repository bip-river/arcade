// Chimes in the browser at phone size: the field fits, a tap serves, dragging anywhere
// moves the paddle as far as the finger, bars break and the light is drawn, Hint marks
// where the ball comes down, a cleared wall waits for a tap, a saved game comes back, and
// the last ball lost ends the game.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/chimes');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/chimes-start.png` });
const fit = await G(() => {
  const st = document.querySelector('.ch-wrap').getBoundingClientRect(), f = document.querySelector('.ch-field').getBoundingClientRect();
  return { w: f.width, h: f.height, inside: f.left >= st.left && f.right <= st.right && f.top >= st.top && f.bottom <= st.bottom };
});
console.log('field', fit);
ok(fit.inside && fit.w >= 300, 'the field fits: ' + JSON.stringify(fit));
ok(await G(() => !document.querySelector('.rt-banner').hidden), 'a new game shows its banner');
// drag anywhere moves the paddle as far as the finger
const box = await page.locator('.ch-field').boundingBox();
const px0 = await G(() => window.arcade.game.S.px);
await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.95);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.9, { steps: 5 });
await page.mouse.up();
const px1 = await G(() => window.arcade.game.S.px);
ok(Math.abs(px1 - px0 - 0.25 * 16) < 0.3, `the paddle moved as far as the finger (${px0} -> ${px1})`);
ok(await G(() => !window.arcade.game.S.served), 'a drag does not serve');
// a tap serves
await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.8);
ok(await G(() => window.arcade.game.S.served && !window.arcade.game.loop.held), 'a tap serves');
// play: keep the paddle under the ball for a while
for (let k = 0; k < 80; k++) {
  await G(() => { const g = window.arcade.game; if (g.S.served) { g.S.px = Math.max(1.7, Math.min(14.3, g.S.bx + 0.3)); } else if (!g.S.ended && !g.S.over) g.serveNow(); });
  await page.waitForTimeout(100);
  if (k === 20) { await page.click('.tool >> text=Hint'); await page.waitForTimeout(150); console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent)); await page.screenshot({ path: `${SHOTS}/chimes-hint.png` }); }
}
const mid = await G(() => ({ hits: window.arcade.game.S.hits, trail: window.arcade.game.S.trail.length }));
console.log('after play', mid);
ok(mid.hits >= 2 && mid.trail > 50, 'bars broke and the light was drawn');
await page.screenshot({ path: `${SHOTS}/chimes-play.png` });
// a reload brings the game back
const saved = await G(() => window.arcade.game.S.hits);
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
ok(await G(() => window.arcade.game.S.hits) === saved, 'the saved game came back');
// extras: Sustain widens the paddle, Harmony adds a second ball
await G(() => { const g = window.arcade.game, S = g.S; if (!S.served) g.serveNow(); S.bx = 8; S.by = 14; S.vx = 2; S.vy = -S.speed; S.token = { x: S.px, y: 21.5, kind: 'sustain' }; g.go(); });
await page.waitForTimeout(700);
await G(() => { const g = window.arcade.game, S = g.S; S.token = { x: S.px, y: 21.5, kind: 'harmony' }; });
await page.waitForTimeout(700);
const ex = await G(() => { const S = window.arcade.game.S; return { wide: S.t < S.sustain, twin: !!S.twin, said: window.arcade.game.said?.text }; });
console.log('extras', ex);
ok(ex.wide && ex.twin, 'extras caught: ' + JSON.stringify(ex));
await page.screenshot({ path: `${SHOTS}/chimes-extras.png` });
// clear a wall: it waits for a tap, then the next wall is set
await G(() => { const g = window.arcade.game, S = g.S; S.bars.fill(0); S.bars[3 * 8 + 4] = 1; S.firstLeft = 1; S.served = true; S.bx = 9; S.by = 18; S.vx = 0; S.vy = -S.speed; g.paintGlass(); g.go(); });
await page.waitForSelector('.rt-banner:not([hidden])', { timeout: 5000 });
console.log('banner:', await G(() => document.querySelector('.rt-banner').textContent));
await page.screenshot({ path: `${SHOTS}/chimes-cleared.png` });
const was = await G(() => window.arcade.game.S.wall);
await page.locator('.rt-banner').click();
ok(await G(() => window.arcade.game.S.wall) === was + 1 && await G(() => !window.arcade.game.S.ended), 'the next wall is set');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/chimes-wall2.png` });
// the end: the last ball falls
await G(() => { const g = window.arcade.game, S = g.S; S.balls = 1; S.served = true; S.px = 2; S.bx = 13; S.by = 22.5; S.vx = 0.4; S.vy = S.speed; g.go(); });
await page.waitForSelector('.dialog', { timeout: 5000 });
console.log('dialog:', await G(() => document.querySelector('.dialog h2')?.textContent), '|', await G(() => document.querySelector('.dialog p')?.textContent));
await page.screenshot({ path: `${SHOTS}/chimes-over.png` });
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
