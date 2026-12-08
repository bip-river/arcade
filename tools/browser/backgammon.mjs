// Backgammon in the browser at phone size: the New game sheet shows first, the board
// fits, a tapped checker lights where it can go, Hint rings a play, the computer answers,
// a reload brings the game back, and a game played through by hints ends with a result.
// Then a match to 3: the cube shows, the player doubles, the computer answers, and the
// game after a finished one starts from the dialog.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = (fn, a) => page.evaluate(fn, a);
const tag = 'built';
await page.goto(BASE + '#/backgammon');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S);
await page.waitForSelector('.opp-setup');
await page.screenshot({ path: `${SHOTS}/bg-${tag}-setup.png` });
await page.click('.opp-setup >> text=Hard');
await page.click('.opp-start');
const myMove = () => page.waitForFunction(() => { const g = window.arcade.game; return g.S.phase === 'over' || g.myMove(); }, null, { timeout: 30000 });
await myMove();
await page.waitForTimeout(500);
const fit = await G(() => {
  const st = document.querySelector('.bg-wrap').getBoundingClientRect(), b = document.querySelector('.bg-board').getBoundingClientRect();
  const men = [...document.querySelectorAll('.bg-man')].map(m => m.getBoundingClientRect());
  return { n: men.length, d: men[0].width, inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom && men.every(r => r.left >= b.left - 1 && r.right <= b.right + 1) };
});
console.log('checker size', fit.d, 'message:', await G(() => document.querySelector('.bg-msg').textContent));
ok(fit.n === 30 && fit.inside, 'the board fits: ' + JSON.stringify(fit));
// tap a checker that can move: its landing points light up
const from = await G(() => { const g = window.arcade.game, S = g.S; for (let p = 24; p >= 1; p--) if (S.c[S.turn][p] && R_reach(p)) return p; function R_reach(p) { g.tapZone(p); return g.picked === p; } return -1; });
ok(from > 0 && await G(() => document.querySelectorAll('.bg-zone.lit').length) > 0, 'a tapped checker lights its landing points');
await page.screenshot({ path: `${SHOTS}/bg-${tag}-picked.png` });
await G(() => { const g = window.arcade.game; g.tapZone(g.picked); });
await page.click('.tool >> text=Hint');
await page.waitForTimeout(700);
console.log('hint says:', await G(() => document.querySelector('.toast')?.textContent));
ok(await G(() => document.querySelectorAll('.bg-man.ring').length) > 0, 'Hint rings a checker');
await page.screenshot({ path: `${SHOTS}/bg-${tag}-hint.png` });
// play the hinted play by tapping, then Done
const playHint = async () => {
  for (let guard = 0; guard < 6; guard++) {
    const left = await G(() => { const g = window.arcade.game; return g.myMove() && !window.RR_done(g) ? 1 : 0; }).catch(() => 0);
    if (!left) break;
    await G(async () => {
      const g = window.arcade.game, ai = await g.ai, S = g.S;
      const best = ai.rank(ai.net, S.c, S.turn, S.left)[0], s = best.steps[0];
      const art = p => (S.turn === 0 ? p : 25 - p);
      g.tapZone(s.from === 25 ? 'bar' : art(s.from));
      if (g.picked === s.from) { if (s.to === 0) g.tapTray(S.turn); else g.tapZone(art(s.to)); }
    });
    await page.waitForFunction(() => !window.arcade.game.busy, null, { timeout: 5000 });
  }
};
const helper = () => G(async () => { const R = await import('./js/games/backgammonrules.js'); window.RR_done = g => R.turnDone(g.S); });
await helper();
await playHint();
ok(await G(() => window.RR_done(window.arcade.game)), 'the turn can be ended');
ok(await G(() => !document.querySelector('.tool.primary').disabled), 'Done is lit');
await page.click('.tool >> text=Undo');
await page.waitForTimeout(450);
ok(await G(() => !window.RR_done(window.arcade.game)), 'Undo takes a move back');
await playHint();
await page.click('.tool >> text=Done');
await myMove();
await page.waitForTimeout(500);
ok(await G(() => window.arcade.game.S.turns >= 2), 'the computer answered');
await page.screenshot({ path: `${SHOTS}/bg-${tag}-reply.png` });
// a reload brings the game back
const key = await G(() => JSON.stringify(window.arcade.game.S.c));
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.S && window.arcade.game.stacks);
ok(key === await G(() => JSON.stringify(window.arcade.game.S.c)), 'the saved game came back');
// play on to the end, quickly: both sides by the network, through the screen's own steps
await helper();
let turns = 0;
for (; turns < 400; turns++) {
  await myMove();
  if (await G(() => window.arcade.game.S.phase === 'over')) break;
  await playHint();
  if (await G(() => window.arcade.game.S.phase === 'over')) break;
  await G(() => window.arcade.game.done());
  if (turns === 12) await page.screenshot({ path: `${SHOTS}/bg-${tag}-mid.png` });
}
await page.waitForSelector('.dialog', { timeout: 8000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/bg-${tag}-end.png` });
console.log('game over after', await G(() => window.arcade.game.S.turns), 'turns:', await G(() => document.querySelector('.dialog h2').textContent), '/', await G(() => document.querySelector('.dialog p').textContent));
ok(await G(() => { const s = window.arcade.game.S; return s.c[s.winner][0] === 15; }), 'someone took all fifteen off');
// ----- a match to 3, with the cube -----
await page.click('.dialog >> text=Close');
await page.click('.tool >> text=New');
await page.waitForSelector('.opp-setup');
await page.click('.opp-setup >> text=3 points');
await page.screenshot({ path: `${SHOTS}/bg-${tag}-setup-match.png` });
await page.click('.opp-start');
await page.waitForFunction(() => { const g = window.arcade.game; return g.S.to === 3 && (g.myMove() || g.waitRoll); }, null, { timeout: 30000 });
ok(await G(() => !document.querySelector('.bg-cube').hidden && document.querySelector('.bg-cube').textContent === '1'), 'the cube shows in a match');
// play until the player may double, then double
for (let t = 0; t < 6 && !(await G(() => window.arcade.game.waitRoll)); t++) {
  await playHint();
  await G(() => window.arcade.game.done());
  await page.waitForFunction(() => { const g = window.arcade.game; return g.S.phase === 'over' || g.myMove() || g.waitRoll; }, null, { timeout: 30000 });
}
ok(await G(() => window.arcade.game.waitRoll), 'the roll waits while the player may double');
console.log('before rolling:', await G(() => document.querySelector('.bg-msg').textContent));
await page.screenshot({ path: `${SHOTS}/bg-${tag}-double.png` });
await page.click('.tool >> text=Hint');
await page.waitForTimeout(300);
console.log('cube hint:', await G(() => document.querySelector('.toast')?.textContent));
await page.click('.tool >> text=Double');
await page.waitForFunction(() => { const s = window.arcade.game.S; return s.phase !== 'offer'; }, null, { timeout: 8000 });
const after = await G(() => { const s = window.arcade.game.S; return { phase: s.phase, cube: s.cube, owner: s.owner, score: s.score, msg: document.querySelector('.bg-msg').textContent }; });
console.log('after doubling:', JSON.stringify(after));
ok((after.cube === 2 && after.owner === 1) || (after.phase === 'over' && after.score[0] === 1), 'the computer took the double or gave up the game');
// to the end of this game: the dialog offers the next one, or the match is over
for (let t = 0; t < 400; t++) {
  await page.waitForFunction(() => { const g = window.arcade.game; return g.S.phase === 'over' || g.myMove() || g.waitRoll || document.querySelector('.dialog'); }, null, { timeout: 30000 });
  if (await G(() => window.arcade.game.S.phase === 'over')) break;
  if (await G(() => !!document.querySelector('.dialog'))) { await page.click('.dialog .btn.primary'); await page.waitForTimeout(200); continue; }
  if (await G(() => window.arcade.game.waitRoll)) { await page.click('.tool >> text=Roll'); continue; }
  await playHint();
  await G(() => window.arcade.game.done());
}
await page.waitForSelector('.dialog', { timeout: 8000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/bg-${tag}-match-game.png` });
const md = await G(() => ({ title: document.querySelector('.dialog h2').textContent, text: document.querySelector('.dialog p').textContent, btn: [...document.querySelectorAll('.dialog .btn')].map(b => b.textContent).join('/'), score: window.arcade.game.S.score }));
console.log('match game over:', JSON.stringify(md));
ok(md.score[0] + md.score[1] >= 1, 'the match score counts the game');
if (md.btn === 'Next game') {
  await page.click('.dialog >> text=Next game');
  await page.waitForFunction(() => window.arcade.game.S.phase !== 'over', null, { timeout: 8000 });
  ok(await G(() => window.arcade.game.S.games === 1), 'the next game of the match began');
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
