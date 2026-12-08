// Liar's Dice in the browser at phone size: the first-game sheet, the table fits, the picker
// only offers legal bids, Hint speaks, a call lifts the cups and counts, the next round deals,
// a saved game comes back, and with friends the dice stay hidden behind the hand-off cover.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
await page.goto(BASE + '#/liarsdice');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
await page.waitForSelector('.opp-setup');
await page.screenshot({ path: `${SHOTS}/ld-setup.png` });
await page.click('.opp-start');
await page.waitForTimeout(450);
ok(await G(() => window.arcade.game.rolling && document.querySelectorAll('.ld-me .ld-pip').length === 0), 'the round starts with the dice in the cup');
await page.screenshot({ path: `${SHOTS}/ld-roll.png` });
await page.waitForFunction(() => window.arcade.game.myTurn, null, { timeout: 20000 });
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/ld-turn.png` });
const fit = await G(() => {
  const st = document.querySelector('.ld').getBoundingClientRect();
  const parts = ['.ld-seats', '.ld-mid', '.ld-me', '.ld-pick'].map(s => document.querySelector(s).getBoundingClientRect());
  const taps = [...document.querySelectorAll('.ld-step, .ld-face, .ld-act:not([hidden])')].map(b => b.getBoundingClientRect());
  return { inside: parts.every((r, i) => r.top >= st.top && r.bottom <= st.bottom && r.left >= st.left && r.right <= st.right && (!i || r.top >= parts[i - 1].bottom)), small: taps.filter(r => r.width < 38 || r.height < 38).length, opps: document.querySelectorAll('.ld-seat').length, dice: document.querySelectorAll('.ld-me .ld-die').length };
});
ok(fit.inside && !fit.small && fit.opps === 3 && fit.dice === 5, 'the table fits: ' + JSON.stringify(fit));
// Play by hints until a call has been made by someone.
for (let k = 0; k < 40; k++) {
  const state = await G(() => ({ mine: window.arcade.game.myTurn, reveal: !!window.arcade.game.G.reveal }));
  if (state.reveal) break;
  if (!state.mine) { await page.waitForTimeout(300); continue; }
  await page.click('.tool >> text=Hint');
  const said = await G(() => document.querySelector('.ld-hint')?.textContent);
  if (k < 3) console.log('hint says:', said);
  if (/^Bid/.test(said)) await page.click('.ld-act.primary'); else await page.click(/Spot on/.test(said) ? '.ld-act >> text=Spot on' : '.ld-act >> text=Liar!');
  await page.waitForTimeout(200);
}
await page.waitForSelector('.ld-tally');
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOTS}/ld-counting.png` });
await page.waitForSelector('.ld-next:not([hidden])', { timeout: 15000 });
await page.screenshot({ path: `${SHOTS}/ld-reveal.png` });
const rev = await G(() => { const g = window.arcade.game.G, R = g.reveal; return { lit: document.querySelectorAll('.ld-lie.hit').length, actual: R.actual, total: document.querySelector('.ld-count').textContent + ' ' + document.querySelector('.ld-verdict').textContent, dice: g.players.map(p => p.n) }; });
console.log('reveal:', rev.total, rev.dice.join(' '));
ok(rev.lit === rev.actual &&  rev.dice.reduce((a, b) => a + b) <= 19, 'one die was lost and the lit dice match the count: ' + JSON.stringify(rev));
// A reload during the reveal comes back to it; then the next round.
await page.reload();
await page.waitForSelector('.ld-next:not([hidden])');
await page.click('.ld-next');
await page.waitForFunction(() => window.arcade.game.G.round === 2 && !window.arcade.game.G.reveal);
ok(await G(() => window.arcade.game.G.players.reduce((n, p) => n + p.dice.length, 0)) <= 19, 'round 2 is rolled with fewer dice');
// Skip the count with a tap, and play a whole game through quickly.
await G(() => { const g = window.arcade.game; g.setup = { ...g.setup, players: '2', level: 'easy' }; g.newGame(g.setup); });
for (let k = 0; k < 400; k++) {
  const s = await G(() => { const g = window.arcade.game; return { done: !!g.G.done, mine: g.myTurn, reveal: !!g.revealing, next: !!document.querySelector('.ld-next:not([hidden])'), dialog: !!document.querySelector('.dialog') }; });
  if (s.dialog) break;
  if (s.reveal) { if (s.next) await page.click('.ld-next'); else await page.click('.ld-mid'); await page.waitForTimeout(60); continue; }
  if (!s.mine) { await page.waitForTimeout(200); continue; }
  await page.click('.tool >> text=Hint');
  const said = await G(() => document.querySelector('.ld-hint')?.textContent);
  if (/^Bid/.test(said)) await page.click('.ld-act.primary'); else await page.click(/Spot on/.test(said) ? '.ld-act >> text=Spot on' : '.ld-act >> text=Liar!');
  await page.waitForTimeout(60);
}
await page.waitForSelector('.dialog', { timeout: 20000 });
await page.screenshot({ path: `${SHOTS}/ld-end.png` });
const end = await G(() => ({ title: document.querySelector('.dialog h2').textContent, st: JSON.parse(localStorage.getItem('arcade:stats:liarsdice-easy')), save: localStorage.getItem('arcade:save:liarsdice') }));
console.log('game over:', end.title, JSON.stringify(end.st));
ok(end.st && end.st.played === 1 && !end.save, 'the game was counted once and the save cleared');
// With friends: the dice are hidden until Ready, and hidden again after a bid.
await G(() => { document.querySelector('#overlay').replaceChildren(); const g = window.arcade.game; g.newGame({ ...g.setup, mode: 'friend', players: '3' }); });
await page.waitForSelector('.opp-cover');
await page.screenshot({ path: `${SHOTS}/ld-pass.png` });
ok(await G(() => document.querySelectorAll('.ld-me .ld-pip').length) === 0, 'no dice show behind the cover');
await page.click('.opp-cover .btn');
await page.waitForTimeout(600);
ok(await G(() => document.querySelectorAll('.ld-me .ld-pip').length) === 0, 'after Ready the dice are still under the cup');
const cupBox = await page.locator('.ld-mycup').boundingBox();
await page.mouse.move(cupBox.x + cupBox.width / 2, cupBox.y + cupBox.height / 2);
await page.mouse.down();
await page.waitForTimeout(450);
ok(await G(() => document.querySelectorAll('.ld-me .ld-pip').length) >= 5, 'holding the cup shows the dice');
await page.screenshot({ path: `${SHOTS}/ld-peek.png` });
await page.mouse.up();
await page.waitForTimeout(200);
ok(await G(() => document.querySelectorAll('.ld-me .ld-pip').length) === 0, 'letting go hides them');
await page.click('.tool >> text=Hint');
await page.screenshot({ path: `${SHOTS}/ld-friend.png` });
await page.click('.ld-act.primary');
await page.waitForSelector('.opp-cover');
ok(await G(() => document.querySelectorAll('.ld-me .ld-pip').length) === 0, 'hidden again for the next player');
console.log('cover says:', await G(() => document.querySelector('.opp-pass h2').textContent));
await page.goto(BASE + '#/');
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/ld-home.png`, fullPage: false });
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
