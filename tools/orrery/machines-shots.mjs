// Each machine on a phone: the table waiting, then a few seconds of robot play, for a look.
//   CHROME=/opt/pw-browsers/chromium node tools/orrery/machines-shots.mjs   (app served on :8080)
import { launch, phone, BASE, SHOTS } from '../browser/lib.mjs';
const browser = await launch();
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['orrery', 'astrolabe', 'lighthouse', 'carillon', 'armillary'];
const errs = [];
for (const id of ids) {
  const { page, errors } = await phone(browser);
  await page.addInitScript(m => { localStorage.setItem('arcade:opt:pinball:machine', JSON.stringify(m)); localStorage.setItem('arcade:opt:pinball:full', 'false'); }, id);
  await page.goto(BASE + '#/pinball');
  await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${SHOTS}/m-${id}-0.png` });
  await page.locator('.pb-banner').click();
  // a robot on the flippers for a while
  await page.evaluate(() => { const g = window.arcade.game, P = g.constructor.P; g.robot = setInterval(() => { const S = g.S; if (S.wait) P.launch(S, 0.8); g.keys = P.autoKeys(S); }, 16); });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${SHOTS}/m-${id}-1.png` });
  errs.push(...errors.map(e => id + ': ' + e));
  await page.close();
}
await browser.close();
console.log(errs.length ? errs.join('\n') : 'no errors');
