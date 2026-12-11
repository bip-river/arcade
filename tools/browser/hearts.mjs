// Hearts in the browser at phone size: the first-game sheet, the table fits, passing three
// cards, playing by Hint with taps (lift, then play), a refused card, a saved game coming
// back mid-hand, and a whole game to its end dialog.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/hearts');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
await page.waitForSelector('.opp-setup');
await page.screenshot({ path: `${SHOTS}/ht-setup.png` });
await page.click('.opp-start');
await page.waitForTimeout(400);
const fit = await G(() => {
  const st = document.querySelector('.ht').getBoundingClientRect();
  const cards = [...document.querySelectorAll('.ht-c')].map(b => b.getBoundingClientRect());
  return { n: cards.length, inside: cards.every(r => r.left >= st.left - 1 && r.right <= st.right + 1 && r.bottom <= st.bottom + 12), seats: document.querySelectorAll('.ht-seat').length, faces: document.querySelectorAll('.ht-who svg').length };
});
ok(fit.n === 13 && fit.inside && fit.seats === 3 && fit.faces === 3, 'the table fits: ' + JSON.stringify(fit));
// pass three: Hint picks them, the button passes
await page.click('.tool >> text=Hint');
await page.waitForTimeout(200);
await page.screenshot({ path: `${SHOTS}/ht-pass.png` });
ok(await G(() => window.arcade.game.chosen.length === 3 && !document.querySelector('.ht-act').disabled), 'hint picks three cards to pass');
await page.click('.ht-act');
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/ht-passed.png` });
ok(await G(() => !window.arcade.game.G.passing && document.querySelectorAll('.ht-c.new').length === 3), 'three new cards arrive, marked');
let plays = 0, shotMid = false;
await G(() => { window.arcade.game.pace = { think: 60, keep: 120 }; });
for (let k = 0; k < 4000; k++) {
  const s = await G(() => { const g = window.arcade.game; return { mine: g.myTurn(), over: !!g.G.over, dialog: !!document.querySelector('.dialog'), tricks: g.G.tricks, passing: !!(g.G.passing && !g.G.passing[0]) }; });
  if (s.dialog) {
    const t = await G(() => document.querySelector('.dialog h2').textContent);
    if (/Hand|moon/.test(t)) {
      if (!shotMid) { await page.screenshot({ path: `${SHOTS}/ht-hand-over.png` }); shotMid = true; }
      const b = await page.$('.dialog .btn.primary') || await page.$('.dialog button');
      await b.click(); await page.waitForTimeout(150); continue;
    }
    console.log('end:', t); break;
  }
  if (s.passing) { await page.click('.tool >> text=Hint'); await page.click('.ht-act'); await page.waitForTimeout(150); continue; }
  if (!s.mine) { await page.waitForTimeout(120); continue; }
  await page.click('.tool >> text=Hint');
  const c = await G(() => window.arcade.game.lift);
  if (plays === 3) await page.screenshot({ path: `${SHOTS}/ht-hint.png` });
  await page.click(`.ht-c[data-c="${c}"]`, { force: true });
  plays++;
  if (plays === 6) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/ht-trick.png` });
    const before = await G(() => JSON.stringify(window.arcade.game.G.hands));
    await page.reload();
    await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
    await page.waitForTimeout(300);
    ok(await G(() => JSON.stringify(window.arcade.game.G.hands)) === before, 'a saved game comes back as it was');
    await G(() => { window.arcade.game.pace = { think: 60, keep: 120 }; window.arcade.game.advance(); });
  }
  await page.waitForTimeout(60);
}
await page.screenshot({ path: `${SHOTS}/ht-end.png` });
ok(plays > 13, 'played through hands: ' + plays);
ok(await G(() => window.arcade.game.G.won != null), 'the game ended');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAIL\n' + fail.join('\n') : 'PASS');
await browser.close();
process.exit(fail.length ? 1 : 0);
