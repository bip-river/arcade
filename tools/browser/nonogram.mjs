// Nonograms in the browser at phone size: the board fits (15 by 15 too), a drag paints a
// straight run, Cross marks squares, Hint rings a line, following hints solves the picture,
// it blooms and the win dialog offers a replay, and the sampler lists every picture.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser, process.env.SE ? { viewport: { width: 320, height: 568 } } : {});
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
await page.goto(BASE + '#/nonogram');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(400);
const inside = () => page.evaluate(() => {
  const g = window.arcade.game, st = g.stage.getBoundingClientRect(), r = g.cv.getBoundingClientRect();
  return { cell: g.L.cell, fits: r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom };
});
let f = await inside();
ok(f.fits, 'the 5 by 5 board fits: ' + JSON.stringify(f));
await page.screenshot({ path: `${SHOTS}/nonogram-1.png` });
await page.evaluate(() => window.arcade.game.load('garden-tulip'));
await page.waitForTimeout(200);

// drag along the second row of the tulip: five squares in one stroke
const cellXY = (r, c) => page.evaluate(([r, c]) => {
  const g = window.arcade.game, b = g.cv.getBoundingClientRect();
  return [b.left + g.L.left + (c + 0.5) * g.L.cell, b.top + g.L.top + (r + 0.5) * g.L.cell];
}, [r, c]);
const drag = async (a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up(); };
await drag(await cellXY(1, 0), await cellXY(1, 4));
let st = await page.evaluate(() => ({ row: window.arcade.game.S.board[1].join(''), strokes: window.arcade.game.S.log.length }));
ok(st.row === '11111' && st.strokes === 1, 'a drag fills a run as one stroke: ' + JSON.stringify(st));
await page.click('.seg button >> text=Cross');
await drag(await cellXY(0, 1), await cellXY(1, 1));      // goes down a column; (1,1) is filled so stays
st = await page.evaluate(() => window.arcade.game.S.board.map(r => r.join('')).slice(0, 2));
ok(st[0][1] === '2' && st[1][1] === '1', 'Cross marks only unmarked squares: ' + st);
await page.click('.seg button >> text=Fill');
await page.click('.tool >> text=Undo');

// follow hints to the end
for (let k = 0; k < 40; k++) {
  const done = await page.evaluate(() => window.arcade.game.S.won);
  if (done) break;
  await page.click('.tool >> text=Hint');
  await page.waitForTimeout(60);
  const cells = await page.evaluate(async () => {
    const g = window.arcade.game, { hintFor } = await import('./js/games/nonogram.js');
    const h = hintFor(g.S); return h && h.kind === 'step' ? h.cells : [];
  });
  for (const [r, c, v] of cells) await page.evaluate(([r, c, v]) => window.arcade.game.mark([[r, c]], v), [r, c, v]);
}
await page.screenshot({ path: `${SHOTS}/nonogram-hint.png` });
ok(await page.evaluate(() => window.arcade.game.S.won), 'hints lead to a solved picture');
await page.waitForTimeout(2100);
await page.screenshot({ path: `${SHOTS}/nonogram-won.png` });
const dlg = await page.evaluate(() => document.querySelector('.dialog')?.textContent || '');
ok(/Tulip!/.test(dlg) && /Replay my solve/.test(dlg), 'win dialog: ' + dlg);
await page.click('.dialog button >> text=Replay my solve');
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/nonogram-replay.png` });
await page.waitForTimeout(4500);

// a 15 by 15 picture fits too, and has room to tap
await page.evaluate(() => window.arcade.game.load('garden-apple-tree'));
await page.waitForTimeout(300);
f = await inside();
ok(f.fits && f.cell >= 18, 'the 15 by 15 board fits: ' + JSON.stringify(f));
await page.screenshot({ path: `${SHOTS}/nonogram-15.png` });

// the sampler
await page.click('.tool >> text=Pictures');
await page.waitForTimeout(200);
const spots = await page.evaluate(() => [document.querySelectorAll('.ng-spot').length, document.querySelectorAll('.ng-spot.done').length]);
ok(spots[0] === 60 && spots[1] === 1, 'sampler shows 60 spots, 1 solved: ' + spots);
await page.screenshot({ path: `${SHOTS}/nonogram-sampler.png` });

console.log(fail.length ? 'FAIL\n' + fail.join('\n') : 'all good');
if (errors.length) console.log('console:', errors.join('\n'));
await browser.close();
process.exitCode = fail.length || errors.length ? 1 : 0;
