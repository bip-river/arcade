// Figures in the strategy guides, at phone size: each one draws inside its box, plays or
// steps through, and shows its last picture at once with Reduce Motion on.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const log = s => console.log('  ok  ' + s);
const GAMES = [['Golf', 'golf'], ['Klondike', 'klondike'], ['FreeCell', 'freecell'], ['Pyramid', 'pyramid'], ['Mines', 'mines'], ['2048', '2048']];

async function open(page, name) {
  await page.goto(BASE);
  await page.waitForTimeout(400);
  await page.locator('#btn-guides').tap();
  await page.waitForTimeout(250);
  await page.locator('.sheet-item', { hasText: name }).tap();
  await page.waitForSelector('.dialog ol.tips');
  await page.waitForTimeout(500);
}

for (const reduce of [false, true]) {
  const { page, errors } = await phone(browser, reduce ? { reducedMotion: 'reduce' } : {});
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  let n = 0;
  for (const [name, id] of GAMES) {
    await open(page, name);
    const figs = page.locator('.dialog .fig');
    for (let i = 0; i < await figs.count(); i++) {
      const f = figs.nth(i);
      await f.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const box = await f.locator('.fig-board').boundingBox(), dlg = await page.locator('.dialog').boundingBox();
      assert.ok(box.width > 200 && box.height > 60, `${id} figure has a size`);
      assert.ok(box.x >= dlg.x - 1 && box.x + box.width <= dlg.x + dlg.width + 1, `${id} figure fits the dialog`);
      // nothing drawn may stick out of its board
      const out = await f.evaluate(fig => { const b = fig.querySelector('.fig-board').getBoundingClientRect(); return [...fig.querySelectorAll('.card,.cell,.tile')].filter(c => getComputedStyle(c).opacity !== '0').filter(c => { const r = c.getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1 || r.top < b.top - 1; }).length; });
      assert.equal(out, 0, `${id} figure draws inside its board`);
      const next = f.locator('.fig-btn.primary');
      if (await next.count()) {
        const say0 = await f.locator('.fig-line.on').textContent();
        if (reduce) { /* a step-through is the reader's own pace, so it still steps */ }
        let guard = 0;
        while (!(await next.isDisabled()) && guard++ < 12) { await next.tap(); await page.waitForTimeout(reduce ? 80 : 600); }
        assert.notEqual(await f.locator('.fig-line.on').textContent(), say0);
        await page.screenshot({ path: `${SHOTS}/fig-${id}-${reduce ? 'reduced' : 'full'}-end.png`, clip: { x: dlg.x, y: Math.max(0, box.y - 20), width: dlg.width, height: Math.min(box.height + 150, 800 - Math.max(0, box.y - 20)) } });
        const back = f.locator('.fig-btn', { hasText: 'Back' });
        await back.tap(); await page.waitForTimeout(300);
        assert.ok(!(await next.isDisabled()));
      } else if (await f.locator('.fig-replay').count()) {
        assert.ok(!reduce, 'an animation under Reduce Motion has no Replay');
        await page.waitForTimeout(9000);
        await page.screenshot({ path: `${SHOTS}/fig-${id}-play.png` });
      } else {
        await page.screenshot({ path: `${SHOTS}/fig-${id}-still-${reduce ? 'reduced' : 'full'}.png` });
      }
      n++;
    }
  }
  assert.deepEqual(errors, []);
  log(`${n} figures draw, fit the dialog and respond${reduce ? ' (Reduce Motion on)' : ''}`);
  await page.context().close();
}
await browser.close();
