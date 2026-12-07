// Dealing in the running app. Card deals are plain shuffles, minus any the app can prove
// hopeless on the spot: every new deal is checked in the page with the game's own
// hopeless(), and the time each deal takes is measured. Mines boards never need a guess.
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());

const GAMES = [
  ['klondike', 'klondike-1', () => {}],
  ['klondike', 'klondike-3', () => localStorage.setItem('arcade:opt:klondike:draw', '3')],
  ['pyramid', 'pyramid', () => {}],
  ['golf', 'golf', () => localStorage.setItem('arcade:opt:golf:wrap', 'false')],
  ['golf', 'golf-wrap', () => localStorage.setItem('arcade:opt:golf:wrap', 'true')],
];
for (const [id, kind, setup] of GAMES) {
  await page.goto(BASE);
  await page.evaluate(setup);
  await page.evaluate(k => localStorage.removeItem('arcade:save:' + k), id);
  await page.goto(BASE + '#/' + id);
  await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
  const r = await page.evaluate(async ({ id, kind }) => {
    const mod = await import(`/js/games/${id}.js`);
    const w = kind === 'klondike-1' ? mod.winnable(1) : kind === 'klondike-3' ? mod.winnable(3) : kind === 'golf' ? mod.winnable(false) : kind === 'golf-wrap' ? mod.winnable(true) : mod.winnable();
    const g = window.arcade.game, times = [], seeds = [];
    // A deal the app can prove hopeless may only be dealt when the moment allowed for
    // checking (150 ms, core/deals.js) ran out and a shuffle went out unchecked.
    let hopeless = 0, unchecked = 0, quickWin = 0;
    for (let k = 0; k < 25; k++) {
      g.table.busy = false;
      const t = performance.now();
      g.newGame();
      const took = performance.now() - t;
      times.push(took);
      const seed = g.state.seed; seeds.push(seed);
      if (mod.hopeless(w.deal(seed))) { if (took > 150) unchecked++; else hopeless++; }
      const line = w.solve(w.deal(seed)).moves;
      if (line && w.replay(w.deal(seed), line)) quickWin++;
    }
    times.sort((a, b) => a - b);
    return { hopeless, unchecked, quickWin, distinct: new Set(seeds).size, median: times[12], worst: times[24] };
  }, { id, kind });
  console.log(kind.padEnd(11), `25 new deals, ${r.hopeless} provably hopeless, ${r.unchecked} hopeless but dealt when time ran out, ${r.quickWin} with a win found quickly, ${r.distinct} different | to deal: median ${r.median.toFixed(0)} ms, slowest ${r.worst.toFixed(0)} ms`);
  assert.equal(r.hopeless, 0, kind + ': a deal was dealt that the app can prove hopeless');
  assert.ok(r.distinct >= 24, kind + ': deals repeat');
  assert.ok(r.worst < 600, kind + ': a deal took too long');
}

// Mines: the first dig lays a board that needs no guess, at every level, and quickly.
for (const level of ['beginner', 'intermediate', 'expert']) {
  await page.goto(BASE);
  await page.evaluate(l => { localStorage.setItem('arcade:opt:mines:level', JSON.stringify(l)); localStorage.removeItem('arcade:save:mines'); }, level);
  await page.goto(BASE + '#/mines');
  await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.B);
  const r = await page.evaluate(async () => {
    const M = await import('/js/games/mines.js'), S = await import('/js/solve/mines.js');
    const g = window.arcade.game, times = []; let ok = 0;
    for (let k = 0; k < 30; k++) {
      g.newGame();
      const B = g.B, first = Math.floor(Math.random() * B.cols * B.rows);
      const t = performance.now();
      g.doReveal(first);
      times.push(performance.now() - t);
      const res = S.reason(B.cols, B.rows, B.mine, first);
      if (res.solved && !res.unsound && !B.mine[first]) ok++;
    }
    times.sort((a, b) => a - b);
    return { ok, size: g.B.cols + 'x' + g.B.rows, median: times[15], worst: times[29] };
  });
  console.log(('mines ' + level).padEnd(18), r.size.padEnd(6), `30 boards, ${r.ok} need no guess | first dig: median ${r.median.toFixed(0)} ms, slowest ${r.worst.toFixed(0)} ms`);
  assert.equal(r.ok, 30);
}

// FreeCell: an unwinnable number is refused.
await page.goto(BASE + '#/freecell');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state && window.arcade.game.state.game);
await page.waitForTimeout(1500);
const before = await page.evaluate(() => window.arcade.game.state.game);
await page.locator('#btn-menu').tap();
await page.locator('.sheet-item', { hasText: 'Choose a game number' }).tap();
for (const d of '11982') await page.locator('.key', { hasText: new RegExp('^' + d + '$') }).tap();
await page.locator('.dialog .btn.primary').tap();
await page.waitForTimeout(300);
const toast = await page.locator('.toast').innerText();
assert.match(toast, /cannot be won/);
assert.equal(await page.evaluate(() => window.arcade.game.state.game), before);
console.log('freecell: 11982 refused ("' + toast + '")');
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'no console errors');
await browser.close();
