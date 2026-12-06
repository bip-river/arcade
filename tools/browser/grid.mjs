// Mines and 2048 by touch at phone size, then keyboard and mouse at desktop size.
import { launch, phone, desktop, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { ctx, page, errors } = await phone(browser);
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function tap(x, y) { await touch('touchStart', x, y); await page.waitForTimeout(30); await touch('touchEnd', x, y); await page.waitForTimeout(120); }
async function hold(x, y, ms) { await touch('touchStart', x, y); await page.waitForTimeout(ms); await touch('touchEnd', x, y); await page.waitForTimeout(150); }
async function swipe(x0, y0, x1, y1) {
  await touch('touchStart', x0, y0);
  for (let i = 1; i <= 5; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 5, y0 + (y1 - y0) * i / 5); await page.waitForTimeout(12); }
  await page.waitForTimeout(80);
  await touch('touchEnd', x1, y1);
  await page.waitForTimeout(260);
}
const G = fn => page.evaluate(fn);
const log = m => console.log('  ok  ' + m);
const cellPoint = i => page.evaluate(i => { const r = window.arcade.game.cells[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, i);

await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '#/mines');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.B);
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '/mines-new.png' });
let c = await cellPoint(40);
assert.ok(c.w >= 34, 'cells are at least 34px on a phone'); log(`mines: beginner cells are ${c.w}px wide`);
await tap(c.x, c.y);
let B = await G(() => window.arcade.game.B);
assert.ok(B.placed && !B.over && B.opened >= 9); log(`mines: first dig opened ${B.opened} squares safely`);

// Long-press plants a flag on a covered square and does not dig it.
const covered = await G(() => { const B = window.arcade.game.B; return B.open.findIndex((o, i) => !o && B.mine[i]); });
c = await cellPoint(covered);
await hold(c.x, c.y, 520);
B = await G(() => window.arcade.game.B);
assert.equal(B.flag[covered], 1); assert.ok(!B.over); assert.equal(B.flags, 1); log('mines: press and hold plants a flag without digging');
await tap(c.x, c.y);
assert.ok(!(await G(() => window.arcade.game.B.over)), 'tapping a flag in dig mode does nothing'); log('mines: a flagged square is protected from a stray tap');
await page.screenshot({ path: SHOTS + '/mines-flag.png' });

// Flag mode: tap toggles flags.
await page.locator('.seg button', { hasText: 'Flag' }).tap();
const other = await G(() => { const B = window.arcade.game.B; return B.open.findIndex((o, i) => !o && B.mine[i] && !B.flag[i]); });
c = await cellPoint(other); await tap(c.x, c.y);
assert.equal(await G(() => window.arcade.game.B.flags), 2);
await tap(c.x, c.y);
assert.equal(await G(() => window.arcade.game.B.flags), 1); log('mines: Flag mode toggles flags by tap');
await page.locator('.seg button', { hasText: 'Dig' }).tap();

// Open every safe square by tapping; finishing shows the dialog and records a best time.
for (let guard = 0; guard < 100; guard++) {
  const next = await G(() => { const B = window.arcade.game.B; return B.over ? -1 : B.open.findIndex((o, i) => !o && !B.mine[i]); });
  if (next < 0) break;
  c = await cellPoint(next); await tap(c.x, c.y);
}
await page.waitForTimeout(800);
B = await G(() => window.arcade.game.B);
assert.ok(B.won); assert.equal(B.flags, B.mines);
assert.ok(await page.locator('.dialog h2', { hasText: 'Field cleared' }).isVisible());
await page.screenshot({ path: SHOTS + '/mines-won.png' });
assert.equal((await G(() => JSON.parse(localStorage.getItem('arcade:stats:mines-beginner')))).won, 1); log('mines: clearing the field wins and records the time');
await page.locator('.dialog .btn.primary').tap();
await page.waitForTimeout(300);

// Hitting a mine ends the game and shows the field.
c = await cellPoint(0); await tap(c.x, c.y);
const mine = await G(() => window.arcade.game.B.mine.findIndex(m => m));
c = await cellPoint(mine); await tap(c.x, c.y);
await page.waitForTimeout(300);
B = await G(() => window.arcade.game.B);
assert.ok(B.over && !B.won && B.hit === mine);
await page.screenshot({ path: SHOTS + '/mines-lost.png' }); log('mines: digging a mine ends the game');

// Expert on an upright phone is 16 wide by 30 tall and scrolls.
await page.locator('#tools .tool', { hasText: 'Beginner' }).tap();
await page.waitForTimeout(250);
await page.screenshot({ path: SHOTS + '/mines-levels.png' });
await page.locator('.sheet-item', { hasText: 'Expert' }).tap();
await page.waitForTimeout(400);
B = await G(() => window.arcade.game.B);
assert.equal(B.cols, 16); assert.equal(B.rows, 30); assert.equal(B.mines, 99);
const sc = await G(() => { const w = window.arcade.game.wrap; return { sw: w.scrollWidth, cw: w.clientWidth, sh: w.scrollHeight, ch: w.clientHeight }; });
assert.ok(sc.sw > sc.cw && sc.sh > sc.ch); log(`mines: expert is 16 x 30 and scrolls (${sc.sw}x${sc.sh} inside ${sc.cw}x${sc.ch})`);
await page.screenshot({ path: SHOTS + '/mines-expert.png' });
// A scroll gesture must not dig.
await touch('touchStart', 200, 400);
for (let i = 1; i <= 6; i++) { await touch('touchMove', 200 - i * 12, 400 - i * 25); await page.waitForTimeout(16); }
await page.waitForTimeout(100);
await touch('touchEnd', 128, 250);
await page.waitForTimeout(300);
const scrolled = await G(() => [window.arcade.game.wrap.scrollLeft, window.arcade.game.wrap.scrollTop, window.arcade.game.B.placed]);
assert.ok(scrolled[1] > 50 && !scrolled[2]); log(`mines: dragging scrolls the board (${scrolled[0]}, ${scrolled[1]}) without digging`);
// Shrink to fit.
await page.locator('#btn-menu').tap();
await page.locator('.sheet-item', { hasText: 'Shrink the board' }).tap();
await page.waitForTimeout(300);
await page.screenshot({ path: SHOTS + '/mines-expert-fit.png' });
const fit = await G(() => { const w = window.arcade.game.wrap; return w.scrollWidth <= w.clientWidth && w.scrollHeight <= w.clientHeight; });
assert.ok(fit); log('mines: "shrink to fit" shows the whole expert board');
await page.locator('#btn-menu').tap();
await page.locator('.sheet-item', { hasText: 'Shrink the board' }).tap();

// ---------------- 2048 ----------------
await page.goto(BASE + '#/2048');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.S);
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.arcade.game;
  g.S.tiles = [{ id: 1, v: 2, r: 0, c: 0 }, { id: 2, v: 2, r: 0, c: 3 }, { id: 3, v: 4, r: 1, c: 1 }, { id: 4, v: 4, r: 3, c: 1 }];
  g.S.nextId = 5; g.S.score = 0;
  for (const n of g.els.values()) n.remove(); g.els.clear(); g.render([]); g.refresh();
});
await swipe(120, 380, 300, 384);
let S = await G(() => window.arcade.game.S);
let row0 = S.tiles.filter(t => t.r === 0 && !t.fresh).map(t => [t.c, t.v]);
assert.ok(S.tiles.some(t => t.r === 0 && t.c === 3 && t.v === 4)); assert.equal(S.score, 4); assert.equal(S.tiles.length, 4); log('2048: swipe right merges 2 + 2 and adds a tile');
await swipe(200, 300, 204, 480);
S = await G(() => window.arcade.game.S);
assert.ok(S.tiles.some(t => t.v === 8)); assert.equal(S.score, 12); log('2048: swipe down merges 4 + 4');
await page.waitForTimeout(300);
assert.equal(await page.locator('.tile').count(), S.tiles.length, 'no stray tile elements after merges');
await page.screenshot({ path: SHOTS + '/2048-play.png' });
await page.locator('#tools .tool', { hasText: 'Undo' }).tap();
await page.waitForTimeout(200);
assert.equal(await G(() => window.arcade.game.S.score), 4);
assert.ok(await page.locator('#tools .tool', { hasText: 'Undo' }).isDisabled()); log('2048: Undo takes back one move only');

// All tile colours, and a full board with no moves.
await page.evaluate(() => {
  const g = window.arcade.game;
  const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 16384, 2, 4, 8];
  g.S.tiles = vals.map((v, i) => ({ id: 100 + i, v, r: (i / 4) | 0, c: i % 4 }));
  g.S.nextId = 200; g.S.won = true;
  for (const n of g.els.values()) n.remove(); g.els.clear(); g.render([]); g.refresh();
});
await page.waitForTimeout(200);
await page.screenshot({ path: SHOTS + '/2048-colours.png' });
await page.evaluate(() => {
  const g = window.arcade.game;
  const vals = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 0];
  g.S.tiles = vals.map((v, i) => ({ id: 300 + i, v, r: (i / 4) | 0, c: i % 4 })).filter(t => t.v);
  g.S.tiles.push({ id: 399, v: 8, r: 2, c: 3 }); g.S.tiles = g.S.tiles.filter(t => !(t.r === 2 && t.c === 3 && t.v === 4));
  g.S.nextId = 400; g.S.moves = 20; g.S.score = 300;
  for (const n of g.els.values()) n.remove(); g.els.clear(); g.render([]); g.refresh();
});
// Board: last cell empty; sliding right fills it and leaves no merges.
await swipe(120, 380, 300, 384);
await page.waitForTimeout(1000);
S = await G(() => window.arcade.game.S);
if (S.over) {
  assert.ok(await page.locator('.dialog h2', { hasText: 'No moves left' }).isVisible()); log('2048: a full board with nothing to join ends the game');
  await page.screenshot({ path: SHOTS + '/2048-over.png' });
  await page.locator('.dialog .btn.primary').tap();
} else log('2048: (random tile left a move; end-of-game dialog covered by the rule tests)');

console.log(errors.length ? 'PHONE CONSOLE:\n' + errors.join('\n') : 'no console errors (phone)');
await ctx.close();

// ---------------- desktop ----------------
const d = await desktop(browser);
const dp = d.page;
await dp.goto(BASE);
await dp.waitForTimeout(1300);
await dp.screenshot({ path: SHOTS + '/d-home.png' });
await dp.goto(BASE + '#/2048');
await dp.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.S);
const before = await dp.evaluate(() => window.arcade.game.S.moves);
for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) { await dp.keyboard.press(k); await dp.waitForTimeout(160); }
assert.ok(await dp.evaluate(() => window.arcade.game.S.moves) > before); log('2048 (desktop): arrow keys move the tiles');
await dp.screenshot({ path: SHOTS + '/d-2048.png' });

await dp.goto(BASE + '#/mines');
await dp.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.B);
await dp.locator('#tools .tool', { hasText: 'Beginner' }).click();
await dp.locator('.sheet-item', { hasText: 'Expert' }).click();
await dp.waitForTimeout(300);
let DB = await dp.evaluate(() => window.arcade.game.B);
assert.equal(DB.cols, 30); assert.equal(DB.rows, 16);
await dp.locator('.cell').nth(30 * 8 + 15).click();
const m2 = await dp.evaluate(() => { const B = window.arcade.game.B; return B.open.findIndex((o, i) => !o && B.mine[i]); });
await dp.locator('.cell').nth(m2).click({ button: 'right' });
DB = await dp.evaluate(() => window.arcade.game.B);
assert.equal(DB.flag[m2], 1); assert.ok(!DB.over); log('mines (desktop): expert is 30 x 16; left click digs, right click flags');
await dp.screenshot({ path: SHOTS + '/d-mines.png' });

for (const id of ['klondike', 'freecell', 'pyramid', 'golf']) {
  await dp.goto(BASE + '#/' + id);
  await dp.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
  await dp.waitForTimeout(1300);
  await dp.screenshot({ path: `${SHOTS}/d-${id}.png` });
}
// Mouse drag in Klondike.
await dp.goto(BASE + '#/klondike');
await dp.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await dp.waitForTimeout(1000);
let moved = false;
for (let tries = 0; tries < 30 && !moved; tries++) {
  const m = await dp.evaluate(() => {
    const g = window.arcade.game, P = g.state.piles, r = g.table.board.getBoundingClientRect(), L = g.table.L;
    const pt = (pile, i) => { const c = g.table.cards.get(P[pile][i] >> 1); return { x: r.left + c.x + L.cw / 2, y: r.top + c.y + 12 }; };
    for (const from of ['waste', 't0', 't1', 't2', 't3', 't4', 't5', 't6']) for (let i = 0; i < P[from].length; i++) {
      if (!g.grab(from, i)) continue;
      for (const to of ['t0', 't1', 't2', 't3', 't4', 't5', 't6']) if (P[to].length && g.canDrop(from, i, to)) return { a: pt(from, i), b: pt(to, P[to].length - 1), to, n: P[to].length, k: P[from].length - i };
    }
    const S = g.table.L.piles.stock; return { stock: { x: r.left + S.x + L.cw / 2, y: r.top + S.y + L.ch / 2 } };
  });
  if (m.stock) { await dp.mouse.click(m.stock.x, m.stock.y); await dp.waitForTimeout(250); continue; }
  await dp.mouse.move(m.a.x, m.a.y); await dp.mouse.down();
  await dp.mouse.move((m.a.x + m.b.x) / 2, (m.a.y + m.b.y) / 2, { steps: 5 });
  await dp.screenshot({ path: SHOTS + '/d-klondike-drag.png' });
  await dp.mouse.move(m.b.x, m.b.y + 30, { steps: 5 }); await dp.mouse.up();
  await dp.waitForTimeout(400);
  assert.equal(await dp.evaluate(to => window.arcade.game.state.piles[to].length, m.to), m.n + m.k);
  moved = true; log('klondike (desktop): mouse drag moves cards');
}
assert.ok(moved);
await dp.keyboard.press('u');
await dp.waitForTimeout(300);
log('klondike (desktop): U undoes (' + await dp.evaluate(() => window.arcade.game.undoStack.length) + ' steps left)');
console.log(d.errors.length ? 'DESKTOP CONSOLE:\n' + d.errors.join('\n') : 'no console errors (desktop)');
await browser.close();
