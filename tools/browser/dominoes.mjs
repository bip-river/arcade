// Dominoes in the browser at phone size: the New game sheet comes first, a hand is played
// by Hint against the computer, the line stays on the board however long it gets, a saved
// game comes back, and with a friend the phone is handed over with the hand hidden.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/dominoes');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
await page.waitForTimeout(400);
ok(await G(() => !!document.querySelector('.opp-setup')), 'the New game sheet shows the first time');
await page.screenshot({ path: `${SHOTS}/dominoes-setup.png` });
await page.click('.opp-start');
await page.waitForTimeout(600);
const inside = () => G(() => {
  const b = document.querySelector('.dm-board').getBoundingClientRect(), w = document.querySelector('.dm-wrap').getBoundingClientRect();
  const ts = [...document.querySelectorAll('.dm-t')].map(t => t.getBoundingClientRect());
  const hs = [...document.querySelectorAll('.dm-h')].map(t => t.getBoundingClientRect());
  return { tiles: ts.length, on: ts.every(r => r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1),
    hand: hs.length, handOn: hs.every(r => r.left >= w.left && r.right <= w.right && r.bottom <= w.bottom + 1), handW: hs[0] ? hs[0].width : 0, board: [Math.round(b.width), Math.round(b.height)] };
});
// play hands by Hint until the first hand is over
let shot = false, said = '';
for (let k = 0; k < 120; k++) {
  const st = await G(() => { const g = window.arcade.game; return { over: !!g.G.over, mine: g.myTurn(), line: g.G.line.length }; });
  if (st.over) break;
  if (!st.mine) { await page.waitForTimeout(250); continue; }
  await page.click('.tool >> text=Hint');
  const h = await G(() => { const g = window.arcade.game; return { move: g.hinted, toast: document.querySelector('.toast')?.textContent, yard: document.querySelector('.dm-yard').classList.contains('hint') }; });
  if (!said && h.move) said = h.toast;
  if (st.line >= 6 && !shot && h.move) { shot = true; await page.waitForTimeout(450); await page.screenshot({ path: `${SHOTS}/dominoes-hint.png` }); const f = await inside(); ok(f.on && f.handOn, 'mid-hand everything is on screen: ' + JSON.stringify(f)); console.log('mid-hand', JSON.stringify(f)); }
  if (h.move) {
    const i = await G(() => { const g = window.arcade.game; return g.G.hands[0].findIndex(t => t[0] === g.hinted.tile[0] && t[1] === g.hinted.tile[1]); });
    await page.click(`.dm-h[data-i="${i}"]`);
    if (await G(() => !!window.arcade.game.sel)) { ok(await G(() => document.querySelectorAll('.dm-t.end').length === 2), 'both ends light up for a tile that fits both'); await page.click(`.dm-t.end[data-side="${h.move.side}"]`); }
  } else await page.click('.tool >> text=/Draw|Pass/');
  await page.waitForTimeout(200);
}
console.log('hint said:', said);
ok(await G(() => !!window.arcade.game.G.over), 'the hand ended');
await page.waitForTimeout(1500);
console.log('hand over dialog:', await G(() => document.querySelector('.dialog h2')?.textContent + ' | ' + document.querySelector('.dialog p')?.textContent));
await page.screenshot({ path: `${SHOTS}/dominoes-hand-over.png` });
ok(await G(() => /hand|won|Tie/i.test(document.querySelector('.dialog h2')?.textContent || '')), 'a dialog says how the hand went');
await page.click('.dialog .btn.primary');
await page.waitForTimeout(600);
ok(await G(() => window.arcade.game.G.hand >= 2 || window.arcade.game.G.line.length <= 2), 'the next hand is dealt');
// the longest line: every tile down but two, all on the board
await G(() => {
  const g = window.arcade.game, S = g.G;
  g.turns.stop();
  const all = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
  // a line of 26 built greedily to the right from the double six
  const line = [[6, 6]], left = all.filter(t => !(t[0] === 6 && t[1] === 6));
  for (;;) { const e = line[line.length - 1][1]; const i = left.findIndex(t => t[0] === e || t[1] === e); if (i < 0) break; const t = left.splice(i, 1)[0]; line.push(t[0] === e ? t : [t[1], t[0]]); }
  S.line = line; S.start = 0; S.yard = []; S.hands = [left.slice(0, Math.ceil(left.length / 2)), left.slice(Math.ceil(left.length / 2))]; S.turn = 0; S.over = null; S.must = null; S.passes = 0;
  if (!S.hands[1].length) S.hands[1] = [S.line.pop()].map(([a, b]) => (a <= b ? [a, b] : [b, a]));
  if (!S.hands[0].length) S.hands[0] = [S.line.pop()].map(([a, b]) => (a <= b ? [a, b] : [b, a]));
  g.turns.set(0); g.view = 0; g.paint();
});
await page.waitForTimeout(600);
const long = await inside();
console.log('long line', JSON.stringify(long), 'half-tile', await G(() => window.arcade.game.u));
ok(long.on && long.tiles >= 20, 'a long one-sided line stays on the board: ' + JSON.stringify(long));
await page.screenshot({ path: `${SHOTS}/dominoes-long.png` });
// a big hand, as after drawing most of the pile
await G(() => { const g = window.arcade.game, S = g.G; const moved = S.line.splice(6).map(([a, b]) => (a <= b ? [a, b] : [b, a])); S.hands[0].push(...moved); for (const [k, n] of g.tiles) { n.remove(); } g.tiles.clear(); g.paint(); });
await page.waitForTimeout(500);
const big = await inside();
console.log('big hand', JSON.stringify(big));
ok(big.handOn && big.on, 'a hand of ' + big.hand + ' tiles fits');
await page.screenshot({ path: `${SHOTS}/dominoes-big-hand.png` });
// with a friend: the phone is handed over and the hand is hidden meanwhile
await page.click('.tool >> text=New');
await page.waitForTimeout(300);
if (await G(() => !!document.querySelector('.dialog'))) { await page.click('.dialog .btn.primary'); await page.waitForTimeout(300); }
await page.click('.opp-seg button >> text=A friend');
await page.click('.opp-start');
await page.waitForTimeout(500);
ok(await G(() => !!document.querySelector('.opp-cover') && document.querySelectorAll('.dm-h').length === 0), 'the cover is up and no hand shows');
await page.screenshot({ path: `${SHOTS}/dominoes-pass.png` });
const first = await G(() => window.arcade.game.G.turn);
await page.click('.opp-cover .btn');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.view === window.arcade.game.G.turn && document.querySelectorAll('.dm-h').length === 7), 'the hand shows after Ready');
await page.click('.dm-h.can');
await page.waitForTimeout(500);
ok(await G(() => !!document.querySelector('.opp-cover')) && (await G(() => window.arcade.game.G.turn)) !== first, 'after a move the phone goes to the other player');
await page.click('.opp-cover .btn');
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/dominoes-friend.png` });
// a reload brings the game back, behind the cover
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
await page.waitForTimeout(500);
ok(await G(() => window.arcade.game.G.line.length === 1 && !!document.querySelector('.opp-cover')), 'the saved game came back behind the cover');
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
