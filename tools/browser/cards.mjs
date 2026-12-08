// Drives the card games by touch at phone size and checks the game state after each action.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';

const browser = await launch();
const { ctx, page, errors } = await phone(browser);
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function tap(x, y) { await touch('touchStart', x, y); await touch('touchEnd', x, y); await page.waitForTimeout(60); }
async function dragTouch(x0, y0, x1, y1) {
  await touch('touchStart', x0, y0);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await page.waitForTimeout(16); }
  await page.waitForTimeout(120);            // come to rest first: a flick would make Chrome swallow the next tap
  await touch('touchMove', x1, y1);
  await page.waitForTimeout(60);
  await touch('touchEnd', x1, y1);
  await page.waitForTimeout(350);
}
const G = fn => page.evaluate(fn);
// Centre of the visible strip of a card (top edge + a few px), in page coordinates.
const cardPoint = (pile, index) => page.evaluate(([pile, index]) => {
  const g = window.arcade.game, v = g.state.piles[pile][index];
  const c = g.table.cards.get(v >> 1), r = g.table.board.getBoundingClientRect();
  return { x: r.left + c.x + g.table.L.cw / 2, y: r.top + c.y + 10 };
}, [pile, index]);
const pilePoint = pile => page.evaluate(pile => {
  const g = window.arcade.game, P = g.table.L.piles[pile], r = g.table.board.getBoundingClientRect();
  return { x: r.left + P.x + g.table.L.cw / 2, y: r.top + P.y + g.table.L.ch / 2 };
}, pile);
const open = async id => { await page.goto(BASE + '#/' + id); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state); await page.waitForTimeout(900); };
const log = m => console.log('  ok  ' + m);

// ---------------- Klondike ----------------
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await open('klondike');
let p = await pilePoint('stock');
await tap(p.x, p.y);
await page.waitForTimeout(300);
assert.equal(await G(() => window.arcade.game.state.piles.waste.length), 1); log('klondike: tapping the stock turns one card');
assert.equal(await G(() => window.arcade.game.state.moves), 1);

// Find a legal tableau-to-tableau or waste-to-tableau move and do it by touch drag.
const findMove = () => page.evaluate(() => {
  const g = window.arcade.game, P = g.state.piles;
  const srcs = ['waste', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
  for (const from of srcs) for (let i = 0; i < P[from].length; i++) {
    if (!g.grab(from, i)) continue;
    for (const to of ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 'f0']) if (g.canDrop(from, i, to) && !(from[0] === 't' && i === 0 && !P[to].length)) return { from, i, to, n: P[from].length - i };
  }
  return null;
});
let dragged = false;
for (let tries = 0; tries < 30 && !dragged; tries++) {
  const m = await findMove();
  if (!m) { p = await pilePoint('stock'); await tap(p.x, p.y); await page.waitForTimeout(250); continue; }
  const a = await cardPoint(m.from, m.i);
  const toLen = await page.evaluate(to => window.arcade.game.state.piles[to].length, m.to);
  const b = toLen ? await cardPoint(m.to, toLen - 1) : await pilePoint(m.to);
  const before = await G(() => JSON.stringify(window.arcade.game.state.piles));
  await dragTouch(a.x, a.y, b.x, b.y + 12);
  const after = await G(() => JSON.stringify(window.arcade.game.state.piles));
  assert.notEqual(before, after, 'drag should move the card');
  assert.equal(await page.evaluate(m => window.arcade.game.state.piles[m.to].length, m), toLen + m.n);
  dragged = true;
  log(`klondike: touch drag ${m.from}[${m.i}] -> ${m.to} moved ${m.n} card(s)`);
}
assert.ok(dragged, 'found no legal drag in 30 tries');

// A drag to nowhere snaps back and changes nothing.
{
  const m = await page.evaluate(() => { const P = window.arcade.game.state.piles; for (const t of ['t6', 't5', 't4']) if (P[t].length) return { from: t, i: P[t].length - 1 }; });
  const a = await cardPoint(m.from, m.i);
  const before = await G(() => JSON.stringify(window.arcade.game.state.piles));
  await dragTouch(a.x, a.y, a.x - 20, a.y + 260);
  assert.equal(await G(() => JSON.stringify(window.arcade.game.state.piles)), before); log('klondike: a drag to empty felt snaps back');
  const pos = await page.evaluate(m => { const g = window.arcade.game, c = g.table.cards.get(g.state.piles[m.from][m.i] >> 1); const P = g.table.positions(g.table.L.piles[m.from], g.state.piles[m.from])[m.i]; return [c.x, c.y, P.x, P.y]; }, m);
  assert.deepEqual(pos.slice(0, 2), pos.slice(2));
}

// Undo returns to the previous position.
{
  const movesBefore = await G(() => window.arcade.game.undoStack.length);
  await page.locator('#tools .tool', { hasText: 'Undo' }).tap();
  await page.waitForTimeout(300);
  assert.equal(await G(() => window.arcade.game.undoStack.length), movesBefore - 1); log('klondike: Undo steps back');
}

// Tap-to-move: tapping any movable card sends it somewhere legal.
{
  let done = false;
  for (let tries = 0; tries < 40 && !done; tries++) {
    const m = await page.evaluate(() => {
      const g = window.arcade.game, P = g.state.piles;
      for (const from of ['waste', 't0', 't1', 't2', 't3', 't4', 't5', 't6']) for (let i = 0; i < P[from].length; i++) if (g.grab(from, i) && g.bestTarget(from, i)) return { from, i, to: g.bestTarget(from, i) };
      return null;
    });
    if (!m) { p = await pilePoint('stock'); await tap(p.x, p.y); await page.waitForTimeout(250); continue; }
    const a = await cardPoint(m.from, m.i);
    const toLen = await page.evaluate(to => window.arcade.game.state.piles[to].length, m.to);
    await tap(a.x, a.y);
    await page.waitForTimeout(350);
    assert.ok(await page.evaluate(to => window.arcade.game.state.piles[to].length, m.to) > toLen);
    done = true; log(`klondike: tap sent ${m.from}[${m.i}] to ${m.to}`);
  }
  assert.ok(done);
}
await page.screenshot({ path: SHOTS + '/klondike-play.png' });

// Reload keeps the game.
{
  const before = await G(() => JSON.stringify(window.arcade.game.state.piles));
  await page.reload();
  await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
  assert.equal(await G(() => JSON.stringify(window.arcade.game.state.piles)), before); log('klondike: reloading the page resumes the same deal');
}

// Draw three from the options sheet.
await page.locator('#btn-menu').tap();
await page.waitForTimeout(250);
await page.screenshot({ path: SHOTS + '/klondike-menu.png' });
await page.locator('.sheet-item', { hasText: 'Draw three' }).tap();
await page.waitForTimeout(1200);
assert.equal(await G(() => window.arcade.game.state.draw), 3);
p = await pilePoint('stock'); await tap(p.x, p.y); await page.waitForTimeout(300); await tap(p.x, p.y); await page.waitForTimeout(400);
assert.equal(await G(() => window.arcade.game.state.piles.waste.length), 6); log('klondike: draw three turns three cards');
await page.screenshot({ path: SHOTS + '/klondike-draw3.png' });

// Finish: set up a position one step from won and let Finish play it out.
await page.evaluate(() => {
  const g = window.arcade.game, S = g.state, P = S.piles;
  for (const k in P) P[k] = [];
  const mk = (id) => id * 2 + 1;
  // Suits 0..3 on foundations up to the 9; 10..K fanned on four columns.
  for (let s = 0; s < 4; s++) for (let r = 0; r < 9; r++) P['f' + s].push(mk(r * 4 + s));
  const cols = [[12 * 4 + 3, 11 * 4 + 1, 10 * 4 + 0, 9 * 4 + 2], [12 * 4 + 1, 11 * 4 + 3, 10 * 4 + 2, 9 * 4 + 0], [12 * 4 + 0, 11 * 4 + 2, 10 * 4 + 3, 9 * 4 + 1], [12 * 4 + 2, 11 * 4 + 0, 10 * 4 + 1, 9 * 4 + 3]];
  cols.forEach((c, i) => { P['t' + i] = c.map(mk); });
  S.draw = 3; S.score = 500; S.time = 100; S.counted = true;
  g.table.render({ instant: true }); g.refresh();
});
await page.waitForTimeout(200);
assert.ok(await page.locator('#tools .tool', { hasText: 'Finish' }).isVisible());
await page.screenshot({ path: SHOTS + '/klondike-finish.png' });
await page.locator('#tools .tool', { hasText: 'Finish' }).tap();
await page.waitForTimeout(2600);
await page.screenshot({ path: SHOTS + '/klondike-cascade.png' });
await page.waitForTimeout(1500);
assert.ok(await G(() => window.arcade.game.state.won));
await page.locator('.dialog h2', { hasText: 'You won' }).waitFor({ timeout: 10000 }); log('klondike: Finish plays out and the win dialog appears (after the pond\'s win)');
await page.screenshot({ path: SHOTS + '/klondike-won.png' });
const kst = await G(() => JSON.parse(localStorage.getItem('arcade:stats:klondike-3')));
assert.equal(kst.won, 1); assert.equal(kst.streak, 1); assert.ok(kst.bestScore > 500);
log(`klondike: stats recorded ${JSON.stringify(kst)}`);
await page.locator('.dialog .btn.primary').tap();
await page.waitForTimeout(1000);
assert.equal(await G(() => window.arcade.game.state.won), false);
assert.equal(await page.locator('.winfx').count(), 0); log('klondike: Deal again clears the celebration and deals');

// ---------------- FreeCell ----------------
await open('freecell');
await page.locator('#btn-menu').tap();
await page.locator('.sheet-item', { hasText: 'Choose a game number' }).tap();
await page.waitForTimeout(200);
await page.screenshot({ path: SHOTS + '/keypad.png' });
await page.locator('.key', { hasText: /^1$/ }).tap();
await page.locator('.key', { hasText: /^7$/ }).tap();
await page.locator('.key[aria-label="Delete"]').tap();
await page.locator('.dialog .btn.primary').tap();
await page.waitForTimeout(1700);
assert.equal(await G(() => window.arcade.game.state.game), 1);
await page.screenshot({ path: SHOTS + '/freecell-1.png' });
// Game 1, column 4 ends with 6S? Tap a bottom card with no home: it should go to a cell.
{
  const m = await page.evaluate(() => { const g = window.arcade.game, P = g.state.piles; for (const t of ['t0','t1','t2','t3','t4','t5','t6','t7']) { const i = P[t].length - 1, to = g.bestTarget(t, i); if (to) return { from: t, i, to }; } });
  const a = await cardPoint(m.from, m.i);
  await tap(a.x, a.y);
  await page.waitForTimeout(500);
  assert.equal(await G(() => window.arcade.game.state.moves), 1); log(`freecell: tap moved ${m.from} bottom card to ${m.to}`);
}
// Drag a card into a free cell.
{
  const a = await cardPoint('t7', await G(() => window.arcade.game.state.piles.t7.length - 1));
  const b = await pilePoint('c3');
  await dragTouch(a.x, a.y, b.x, b.y);
  assert.equal(await G(() => window.arcade.game.state.piles.c3.length), 1); log('freecell: drag to a free cell');
}
// A run that is too long for the free space cannot be picked up.
await page.evaluate(() => {
  const g = window.arcade.game, P = g.state.piles; const mk = (r, s) => ((r - 1) * 4 + s) * 2 + 1;
  for (const k in P) P[k] = [];
  P.t0 = [mk(13, 3), mk(9, 0), mk(8, 1), mk(7, 0), mk(6, 1), mk(5, 0), mk(4, 1)];
  P.t1 = [mk(10, 2)];
  for (let i = 2; i < 8; i++) P['t' + i] = [mk(12, i % 4)];
  ['c0', 'c1'].forEach((c, i) => { P[c] = [mk(11, i)]; });
  g.table.render({ instant: true });
});
assert.equal(await G(() => window.arcade.game.grab('t0', 1)), 0);
assert.equal(await G(() => window.arcade.game.grab('t0', 4)), 3);
{
  const a = await cardPoint('t0', 4), b = await cardPoint('t1', 0);
  await dragTouch(a.x, a.y, b.x, b.y + 20);
  assert.equal(await G(() => window.arcade.game.state.piles.t0.length), 7, 'a 6 cannot go on a 10');
  log('freecell: run limits and illegal drops are enforced');
}
// Auto-play and win.
await page.evaluate(() => {
  const g = window.arcade.game, P = g.state.piles; const mk = (r, s) => ((r - 1) * 4 + s) * 2 + 1;
  for (const k in P) P[k] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 11; r++) P['f' + s].push(mk(r, s));
  P.t0 = [mk(13, 0), mk(12, 1)]; P.t1 = [mk(13, 1), mk(12, 0)]; P.t2 = [mk(13, 2), mk(12, 3)]; P.t3 = [mk(13, 3)]; P.c0 = [mk(12, 2)];
  g.state.counted = true;
  g.table.render({ instant: true });
});
{
  const a = await cardPoint('t3', 0), b = await pilePoint('t5');
  await dragTouch(a.x, a.y, b.x, b.y);
  await page.waitForTimeout(3200);
  assert.ok(await G(() => window.arcade.game.state.won));
  await page.waitForTimeout(800);
  assert.ok(await page.locator('.dialog h2', { hasText: 'You won' }).isVisible()); log('freecell: remaining cards go home on their own and the game is won');
  await page.screenshot({ path: SHOTS + '/freecell-won.png' });
  await page.locator('.dialog .btn', { hasText: 'Close' }).tap();
}

// ---------------- Pyramid ----------------
await open('pyramid');
await page.evaluate(() => {
  const g = window.arcade.game, P = g.state.piles; const mk = (r, s, up = 1) => ((r - 1) * 4 + s) * 2 + up;
  // Bottom row: 6 7 K 5 8 Q A ; turned card: a queen's partner (ace) is in the row.
  const row = [mk(6, 0), mk(7, 1), mk(13, 2), mk(5, 3), mk(8, 0), mk(12, 1), mk(1, 2)];
  const used = new Set(row.map(v => v >> 1));
  const rest = []; for (let id = 0; id < 52; id++) if (!used.has(id)) rest.push(id);
  for (let k = 0; k < 21; k++) P['p' + k] = [rest.pop() * 2 + 1];
  row.forEach((v, i) => { P['p' + (21 + i)] = [v]; });
  P.draw = [rest.pop() * 2 + 1]; P.waste = []; P.out = [];
  P.stock = rest.map(id => id * 2);
  g.table.render({ instant: true }); g.refresh();
});
{
  let a = await pilePoint('p21'), b = await pilePoint('p22');
  await tap(a.x, a.y); await page.waitForTimeout(150);
  assert.equal(await G(() => window.arcade.game.sel), 'p21');
  await page.screenshot({ path: SHOTS + '/pyramid-select.png' });
  await tap(b.x, b.y); await page.waitForTimeout(400);
  assert.equal(await G(() => window.arcade.game.state.piles.out.length), 2); log('pyramid: 6 + 7 removed by two taps');
  a = await pilePoint('p23'); await tap(a.x, a.y); await page.waitForTimeout(400);
  assert.equal(await G(() => window.arcade.game.state.piles.out.length), 3); log('pyramid: a king goes on its own');
  a = await pilePoint('p24'); b = await pilePoint('p25');
  await dragTouch(a.x, a.y - 20, b.x, b.y);
  assert.equal(await G(() => window.arcade.game.state.piles.out.length), 5); log('pyramid: 5 + 8 removed by dragging one onto the other');
  // A covered card does nothing.
  a = await pilePoint('p0'); await tap(a.x, a.y - 30); await page.waitForTimeout(200);
  assert.equal(await G(() => window.arcade.game.sel), null);
  // Stock turns, and the counter follows.
  a = await pilePoint('stock'); const n = await G(() => window.arcade.game.state.piles.stock.length);
  await tap(a.x, a.y); await page.waitForTimeout(350);
  assert.equal(await G(() => window.arcade.game.state.piles.stock.length), n - 1);
  assert.equal(await G(() => window.arcade.game.state.piles.waste.length), 1); log('pyramid: the stock turns a card and the old one goes to the waste');
  await page.screenshot({ path: SHOTS + '/pyramid-play.png' });
}

// ---------------- Golf ----------------
await open('golf');
{
  let played = 0, stockTaps = 0;
  for (let step = 0; step < 80; step++) {
    const st = await G(() => ({ over: !!window.arcade.game.state.over, won: window.arcade.game.state.won }));
    if (st.over || st.won) break;
    const m = await page.evaluate(() => { const g = window.arcade.game, P = g.state.piles; for (const t of ['t0','t1','t2','t3','t4','t5','t6']) { const i = P[t].length - 1; if (i >= 0 && g.canDrop(t, i, 'waste')) return { t, i }; } return null; });
    if (m) { const a = await cardPoint(m.t, m.i); await tap(a.x, a.y + 20); played++; }
    else { const a = await pilePoint('stock'); await tap(a.x, a.y); stockTaps++; }
    await page.waitForTimeout(260);
  }
  await page.waitForTimeout(700);
  const S = await G(() => { const s = window.arcade.game.state; return { over: !!s.over, won: s.won, left: Object.keys(s.piles).filter(k => k[0] === 't').reduce((n, k) => n + s.piles[k].length, 0), stock: s.piles.stock.length }; });
  assert.ok(S.over || S.won, 'golf should end');
  assert.equal(S.left + S.stock + (await G(() => window.arcade.game.state.piles.waste.length)), 52);
  log(`golf: played ${played} cards, turned ${stockTaps}; ended with ${S.left} left (${S.won ? 'won' : 'out of cards'})`);
  await page.screenshot({ path: SHOTS + '/golf-over.png' });
  assert.ok(await page.locator('.dialog').isVisible());
}

console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
