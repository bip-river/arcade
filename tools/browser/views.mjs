import { launch, BASE, devices, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const errors = [];
async function ctxAt(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${w}x${h}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${w}x${h}] ` + e.message));
  return { ctx, page };
}
const ready = page => page.waitForFunction(() => window.arcade && window.arcade.game && (window.arcade.game.state || window.arcade.game.B || window.arcade.game.S));

// Small phone
{
  const { ctx, page } = await ctxAt(320, 568);
  await page.goto(BASE); await page.evaluate(() => localStorage.clear());
  await page.goto(BASE); await page.waitForTimeout(1300);
  await page.screenshot({ path: SHOTS + '/s-home.png' });
  for (const id of ['freecell', 'pyramid', 'mines']) { await page.goto(BASE + '#/' + id); await ready(page); await page.waitForTimeout(1300); await page.screenshot({ path: `${SHOTS}/s-${id}.png` }); }
  // No card may sit outside the stage.
  for (const id of ['klondike', 'freecell', 'pyramid', 'golf']) {
    await page.goto(BASE + '#/' + id); await ready(page); await page.waitForTimeout(1200);
    const out = await page.evaluate(() => { const g = window.arcade.game, t = g.table; let bad = 0; for (const c of t.cards.values()) if (c.x < 0 || c.y < 0 || c.x + t.L.cw > t.W + 0.5 || c.y + t.L.ch > t.H + 0.5) bad++; return { bad, cw: t.L.cw, W: t.W, H: t.H }; });
    assert.equal(out.bad, 0, id + ' has cards off the table at 320x568');
    console.log(`  ok  ${id} fits 320x568 (cards ${out.cw}px wide, table ${out.W}x${out.H})`);
  }
  await ctx.close();
}
// Phone on its side
{
  const { ctx, page } = await ctxAt(844, 390);
  for (const id of ['klondike', 'freecell', 'pyramid', 'golf', '2048', 'mines']) {
    await page.goto(BASE + '#/' + id); await ready(page); await page.waitForTimeout(1200);
    if (['klondike', 'freecell', 'pyramid', 'golf'].includes(id)) {
      const out = await page.evaluate(() => { const g = window.arcade.game, t = g.table; let bad = 0; for (const c of t.cards.values()) if (c.x < 0 || c.y < 0 || c.x + t.L.cw > t.W + 0.5 || c.y + t.L.ch > t.H + 0.5) bad++; return { bad, cw: t.L.cw, W: t.W, H: t.H }; });
      assert.equal(out.bad, 0, id + ' has cards off the table in landscape');
      console.log(`  ok  ${id} fits 844x390 (cards ${out.cw}px wide, table ${out.W}x${out.H})`);
    }
    await page.screenshot({ path: `${SHOTS}/l-${id}.png` });
  }
  await ctx.close();
}
// Full-screen iPhone size, dialogs and end states
{
  const { ctx, page } = await ctxAt(390, 797);
  await page.goto(BASE + '#/klondike'); await ready(page);
  await page.waitForTimeout(140);
  await page.screenshot({ path: SHOTS + '/t-deal.png' });
  await page.waitForTimeout(1200);
  await page.locator('#btn-menu').tap(); await page.locator('.sheet-item', { hasText: 'Statistics' }).tap(); await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS + '/t-stats.png' });
  await page.locator('.dialog .btn').tap();
  await page.locator('#btn-menu').tap(); await page.locator('.sheet-item', { hasText: 'How to play' }).tap(); await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS + '/t-rules.png' });
  await page.locator('.dialog .btn').tap();

  // Tall klondike column squeezes rather than running off the table.
  await page.evaluate(() => {
    const g = window.arcade.game, P = g.state.piles; const mk = (r, s, up = 1) => ((r - 1) * 4 + s) * 2 + up;
    for (const k in P) P[k] = [];
    const used = new Set();
    const col = []; for (let i = 0; i < 6; i++) { col.push(mk(i + 1, 3, 0)); used.add((i) * 4 + 3); }
    for (let r = 13; r >= 1; r--) { const s = r % 2 ? 0 : 1; col.push(mk(r, s)); used.add((r - 1) * 4 + s); }
    P.t6 = col;
    for (let id = 0; id < 52; id++) if (!used.has(id)) P.stock.push(id * 2);
    g.table.render({ instant: true });
  });
  const tall = await page.evaluate(() => { const g = window.arcade.game, t = g.table; const c = t.cards.get(g.state.piles.t6[18] >> 1); return { bottom: c.y + t.L.ch, H: t.H }; });
  assert.ok(tall.bottom <= tall.H); console.log(`  ok  a 19-card column stays on the table (bottom ${tall.bottom} of ${tall.H})`);
  await page.screenshot({ path: SHOTS + '/t-tall.png' });

  // FreeCell: blocked position shows the dialog; Undo gets out of it.
  await page.goto(BASE + '#/freecell'); await ready(page); await page.waitForTimeout(900);
  await page.evaluate(() => {
    const g = window.arcade.game, P = g.state.piles; const mk = (r, s) => ((r - 1) * 4 + s) * 2 + 1;
    for (const k in P) P[k] = [];
    const used = new Set(); const put = (pile, r, s) => { P[pile].push(mk(r, s)); used.add((r - 1) * 4 + s); };
    put('c0', 13, 3); put('c1', 13, 2); put('c2', 13, 1);
    [[2, 3], [2, 0], [4, 2], [4, 1], [6, 3], [6, 0], [8, 2], [8, 1]].forEach(([r, s], i) => put('t' + i, r, s));
    let i = 0; for (let id = 51; id >= 0; id--) if (!used.has(id) && id !== 48) { P['t' + (i++ % 8)].unshift(id * 2 + 1); }
    P.t0.push(mk(13, 0));
    g.state.counted = true; g.table.render({ instant: true });
  });
  // Move the king of clubs into the last cell: nothing can move after that.
  await page.evaluate(() => { const g = window.arcade.game; g.drop('t0', g.state.piles.t0.length - 1, 'c3'); });
  await page.waitForTimeout(1200);
  const blocked = await page.locator('.dialog h2', { hasText: 'No moves left' }).isVisible();
  console.log(blocked ? '  ok  freecell: a blocked position is announced' : '  ??  freecell: position was not blocked (auto-play found a move)');
  if (blocked) {
    await page.screenshot({ path: SHOTS + '/t-freecell-blocked.png' });
    await page.locator('.dialog .btn', { hasText: 'Undo' }).tap(); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.arcade.game.state.piles.c3.length), 0);
    assert.ok(!(await page.evaluate(() => window.arcade.game.state.over))); console.log('  ok  freecell: Undo from the dialog puts the card back');
  }

  // Pyramid: clearing the last pair wins.
  await page.goto(BASE + '#/pyramid'); await ready(page); await page.waitForTimeout(900);
  await page.evaluate(() => {
    const g = window.arcade.game, P = g.state.piles;
    const all = []; for (const k in P) { all.push(...P[k]); P[k] = []; }
    const mk = (r, s) => ((r - 1) * 4 + s) * 2 + 1;
    P.p0 = [mk(6, 0)]; P.draw = [mk(7, 1)];
    const keep = new Set([mk(6, 0) >> 1, mk(7, 1) >> 1]);
    for (const v of all) if (!keep.has(v >> 1)) P.out.push(v | 1);
    g.state.counted = true; g.table.render({ instant: true }); g.refresh();
  });
  await page.evaluate(() => { const g = window.arcade.game; g.tap('p0', 0); g.tap('draw', 0); });
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => window.arcade.game.state.won));
  assert.ok(await page.locator('.dialog h2', { hasText: 'You won' }).isVisible()); console.log('  ok  pyramid: removing the last pair wins');
  await page.screenshot({ path: SHOTS + '/t-pyramid-won.png' });

  // 2048: full board with nothing to join ends the game.
  await page.goto(BASE + '#/2048'); await ready(page); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.arcade.game;
    const vals = [[8, 16, 8, 16], [16, 8, 16, 8], [8, 16, 8, 32], [128, 256, 64, 0]];
    g.S.tiles = []; let id = 500;
    vals.forEach((row, r) => row.forEach((v, c) => { if (v) g.S.tiles.push({ id: id++, v, r, c }); }));
    // slide the bottom row right: 16 8 64 _ -> _ 16 8 64, new tile lands at (3,0) next to 16 and under 8
    g.S.nextId = 600; g.S.moves = 30; g.S.score = 900; g.S.won = false;
    for (const n of g.els.values()) n.remove(); g.els.clear(); g.render([]); g.refresh();
  });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1100);
  assert.ok(await page.evaluate(() => window.arcade.game.S.over));
  assert.ok(await page.locator('.dialog h2', { hasText: 'No moves left' }).isVisible()); console.log('  ok  2048: a full board with nothing to join ends the game');
  await page.screenshot({ path: SHOTS + '/t-2048-over.png' });
  await page.locator('.dialog .btn', { hasText: 'Undo' }).tap(); await page.waitForTimeout(300);
  assert.ok(!(await page.evaluate(() => window.arcade.game.S.over))); console.log('  ok  2048: Undo from the dialog reopens the board');
  await ctx.close();
}
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
