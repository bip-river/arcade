// Hints in the running app, at phone size: the Hint button in every game, what it shows,
// following hints to a win, Klondike's dead-end notice, and the streak when undoing out of one.
import { launch, phone, desktop, BASE, SHOTS } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
const log = s => console.log('  ok  ' + s);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
const open = async (id, setup) => {
  await page.goto(BASE);
  if (setup) await page.evaluate(setup);
  await page.evaluate(k => localStorage.removeItem('arcade:save:' + k), id === 'g2048' ? '2048' : id);
  await page.goto(BASE + '#/' + (id === 'g2048' ? '2048' : id));
  await page.waitForFunction(() => window.arcade && window.arcade.game && (window.arcade.game.state || window.arcade.game.B || window.arcade.game.S));
  await page.waitForTimeout(1500);
};
const hintButton = () => page.locator('.tool', { hasText: 'Hint' });
const marks = () => page.evaluate(() => ({ lift: document.querySelectorAll('.card.hint').length, aim: document.querySelectorAll('.card.aim, .slot.aim').length, toast: (document.querySelector('.toast') || {}).textContent || '' }));

// ---- card games: the button, the marks, and following hints to a win ----
// Deals are plain shuffles and some cannot be won, so each game starts here from a deal
// known to be winnable (tests/fixtures/winnable-deals.mjs).
for (const [id, label, kind, setup] of [
  ['klondike', 'klondike draw one', 'klondike-1', () => localStorage.setItem('arcade:opt:klondike:draw', '1')],
  ['klondike', 'klondike draw three', 'klondike-3', () => localStorage.setItem('arcade:opt:klondike:draw', '3')],
  ['pyramid', 'pyramid', 'pyramid', null],
  ['golf', 'golf classic', 'golf', () => localStorage.setItem('arcade:opt:golf:wrap', 'false')],
]) {
  await open(id, setup);
  await page.evaluate(async kind => {
    const { SPARE } = await import('/tests/fixtures/winnable-deals.mjs');
    const g = window.arcade.game;
    g.table.busy = false;
    g.newGame({ seed: SPARE[kind][3] });
  }, kind);
  await page.waitForTimeout(1500);
  await hintButton().tap();
  await page.waitForTimeout(250);
  const m = await marks();
  assert.ok(m.lift + m.aim > 0, `${label}: the hint marks nothing`);
  await page.screenshot({ path: `${SHOTS}/v6-hint-${label.replace(/ /g, '-')}.png` });
  // the marks clear by themselves; Klondike's stay until the next move (js/games/pondhint.js)
  await page.waitForTimeout(3100);
  const after = await marks();
  if (id === 'klondike') {
    assert.ok(after.lift + after.aim > 0, `${label}: the hint cleared before a move`);
    await page.evaluate(() => window.arcade.game.table.hint(null));
  } else assert.equal(after.lift + after.aim, 0, `${label}: the hint stays on screen`);
  log(`${label}: Hint marks ${m.lift} card(s) to move and ${m.aim} place(s)`);
  const r = await page.evaluate(async () => {
    const g = window.arcade.game, sleep = ms => new Promise(r => setTimeout(r, ms));
    let steps = 0, said = new Set();
    while (!g.state.won && steps < 400) {
      while (g.table.busy) await sleep(20);
      if (g.canFinish && g.canFinish()) { await g.finish(); break; }
      const h = g.hint();
      if (!h) return { steps, stuck: 'no hint' };
      if (h.say) said.add(h.say);
      if (h.lift && h.lift.length === 2) g.remove(h.lift.map(x => x[0]));              // a pyramid pair
      else if (h.lift && h.lift.length && !(h.aim && h.aim.length)) g.remove([h.lift[0][0]]);   // a pyramid king
      else if (h.lift && h.lift.length) g.drop(h.lift[0][0], h.lift[0][1], h.aim[0]);
      else if (h.aim && h.aim[0] === 'stock') g.tap('stock', 0);
      else return { steps, stuck: h.say || 'nothing to do' };
      steps++;
      await sleep(5);
    }
    await sleep(200);
    return { steps, won: g.state.won, said: [...said] };
  });
  assert.ok(r.won, `${label}: following hints did not win (${JSON.stringify(r)})`);
  log(`${label}: following hints alone won in ${r.steps} moves` + (r.said.length ? `; it said: ${r.said.map(s => '"' + s + '"').join(', ')}` : ''));
}

// ---- a deal that could never be won: the hint says so, and does not suggest Undo ----
for (const [id, label, setup, want] of [
  ['pyramid', 'pyramid', null, /can’t be cleared\. Tap New/],
  ['golf', 'golf classic', () => localStorage.setItem('arcade:opt:golf:wrap', 'false'), /can’t be cleared\. Play on for a low score, or tap New/],
  ['klondike', 'klondike draw three', () => localStorage.setItem('arcade:opt:klondike:draw', '3'), /can’t be won\. Tap New/],
]) {
  await open(id, setup);
  const seed = await page.evaluate(async id => {
    const mod = await import(`/js/games/${id}.js`);
    const g = window.arcade.game;
    const deal = s => id === 'klondike' ? mod.dealKlondike(s, 3) : id === 'golf' ? mod.dealGolf(s, false) : mod.dealPyramid(s);
    for (let seed = 1; seed < 400; seed++) if (mod.hopeless(deal(seed))) { g.table.busy = false; g.newGame({ seed }); return seed; }
    return 0;
  }, id);
  assert.ok(seed, `${label}: no hopeless deal found to try`);
  await page.waitForTimeout(1500);
  await hintButton().tap();
  await page.waitForTimeout(300);
  const fresh = (await marks()).toast;
  assert.match(fresh, want, `${label}: on a hopeless deal the hint said "${fresh}"`);
  // after a move it still says the deal was never winnable, rather than pointing at Undo
  const later = await page.evaluate(async () => {
    const g = window.arcade.game, sleep = ms => new Promise(r => setTimeout(r, ms));
    g.tap('stock', 0);
    await sleep(700);
    const h = g.hint();
    return { undo: g.undoStack.length, say: h && h.say };
  });
  assert.ok(later.undo > 0, `${label}: the move was not made`);
  assert.match(later.say || '', want, `${label}: after a move the hint said "${later.say}"`);
  log(`${label}: on deal ${seed}, which can never be won, Hint says "${fresh}"`);
  await page.waitForTimeout(2600);
}

// ---- Klondike: the dead-end notice, and the streak ----
await open('klondike', () => { localStorage.setItem('arcade:opt:klondike:draw', '3'); localStorage.setItem('arcade:stats:klondike-3', JSON.stringify({ played: 5, won: 3, streak: 3, bestStreak: 3 })); });
const dead = await page.evaluate(async () => {
  const K = await import('/js/games/klondike.js');
  const g = window.arcade.game, sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let seed = 1; seed < 200; seed++) {
    g.table.busy = false;
    g.newGame({ seed });
    const S = g.state;
    let turns = 0;
    for (let step = 0; step < 400 && turns < 30 && !K.isWon(S); step++) {
      const m = K.anyMove(S);
      if (!m) break;
      g.begin();
      if (m.turn) { K.drawFromStock(S, true); turns++; } else { K.replay(S, [m]); turns = 0; }
      g.undoStack.push(g.snap); g.snap = null;
    }
    if (K.isWon(S) || !K.deadEnd(S)) continue;
    // make the last move again through the game, so it notices for itself
    g.state = JSON.parse(g.undoStack.pop()); g.state.counted = true;
    g.table.render({ instant: true });
    const m = K.anyMove(g.state);
    g.tap('stock', 0);
    await sleep(900);
    return { seed, wasTurn: !!m.turn, over: !!g.state.over };
  }
  return null;
});
assert.ok(dead && dead.over, 'no dead end was announced: ' + JSON.stringify(dead));
const title = await page.locator('.dialog h2').innerText();
assert.equal(title, 'No winning moves left');
await page.screenshot({ path: `${SHOTS}/v6-dead-end.png` });
let streak = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade:stats:klondike-3')).streak);
assert.equal(streak, 3, 'the streak is kept while the move can still be taken back');
await page.locator('.dialog .btn', { hasText: 'Undo' }).tap();
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => !!window.arcade.game.state.over), false);
log(`klondike: a dead end (deal ${dead.seed}) is announced as "${title}"; Undo steps back out of it and the streak of 3 is kept`);
// make the move again, then give the deal up: now it counts
await page.evaluate(() => window.arcade.game.tap('stock', 0));
await page.waitForTimeout(900);
await page.locator('.dialog .btn', { hasText: 'Deal again' }).tap();
await page.waitForTimeout(400);
streak = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade:stats:klondike-3')).streak);
assert.equal(streak, 0);
log('klondike: giving the dead deal up ends the streak');

// ---- FreeCell ----
await open('freecell');
await hintButton().tap();
await page.waitForTimeout(250);
let m = await marks();
assert.ok(m.lift > 0 && m.aim > 0); assert.doesNotMatch(m.toast || '', /No winning line|can’t be won/);
assert.ok(await page.evaluate(() => (window.arcade.game.plan || []).length > 0), 'no winning line behind the hint');
await page.screenshot({ path: `${SHOTS}/v6-hint-freecell.png` });
log(`freecell: Hint marks the first move of a winning line of ${await page.evaluate(() => window.arcade.game.plan.length)} moves`);

// ---- Mines ----
for (const level of ['beginner', 'expert']) {
  await open('mines', level === 'expert' ? () => localStorage.setItem('arcade:opt:mines:level', '"expert"') : () => localStorage.setItem('arcade:opt:mines:level', '"beginner"'));
  await hintButton().tap();
  await page.waitForTimeout(200);
  assert.match((await marks()).toast, /first dig is always safe/);
  const r = await page.evaluate(async () => {
    const g = window.arcade.game, B = g.B, sleep = ms => new Promise(r => setTimeout(r, ms));
    g.doReveal(B.cols * 4 + 4);
    await sleep(50);
    g.showHint();
    await sleep(50);
    const ringed = [...document.querySelectorAll('.cell.hint')].map(c => +c.dataset.i), why = document.querySelectorAll('.cell.why').length;
    const firstSafe = ringed.length === 1 && !B.mine[ringed[0]] && !B.open[ringed[0]];
    return { ringed: ringed.length, why, firstSafe };
  });
  assert.ok(r.firstSafe && r.why > 0, 'mines: ' + JSON.stringify(r));
  if (level === 'beginner') await page.screenshot({ path: `${SHOTS}/v6-hint-mines.png` });
  const end = await page.evaluate(async () => {
    const g = window.arcade.game, B = g.B, sleep = ms => new Promise(r => setTimeout(r, ms));
    let n = 0;
    while (!B.over && n < 600) { g.showHint(); const c = document.querySelector('.cell.hint'); if (!c) break; g.doReveal(+c.dataset.i); n++; if (n % 40 === 0) await sleep(1); }
    return { won: B.won, hints: n };
  });
  assert.ok(end.won, `mines ${level}: following hints did not clear the board`);
  log(`mines ${level}: Hint rings one safe square and ${r.why} number(s) that show it; following hints cleared the board in ${end.hints}`);
}

// ---- 2048 ----
await open('g2048');
await hintButton().tap();
await page.waitForTimeout(200);
m = await marks();
assert.match(m.toast, /^Try sliding (left|right|up|down)\.$/);
await page.screenshot({ path: `${SHOTS}/v6-hint-2048.png` });
log(`2048: Hint says "${m.toast}"`);
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors (phone)');

// ---- desktop: the H key ----
const d = await desktop(browser);
await d.page.goto(BASE + '#/klondike');
await d.page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await d.page.waitForTimeout(1500);
await d.page.keyboard.press('h');
await d.page.waitForTimeout(250);
const dm = await d.page.evaluate(() => document.querySelectorAll('.card.hint, .card.aim, .slot.aim').length);
assert.ok(dm > 0);
log('klondike (desktop): H shows a hint');
console.log(d.errors.length ? 'CONSOLE:\n' + d.errors.join('\n') : 'no console errors (desktop)');
await browser.close();
