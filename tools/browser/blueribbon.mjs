// Blue Ribbon in the browser at phone size: the first-game sheet, the fairground fits, you
// can walk only where the paths reach, asking shows you a card and fills your notes, Hint
// explains a step, a saved game comes back, a whole game plays to its end, and with friends
// cards stay hidden behind the hand-off cover.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = fn => page.evaluate(fn);
const game = 'window.arcade.game';
await page.goto(BASE + '#/blueribbon');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.G);
await page.waitForSelector('.opp-setup');
await page.screenshot({ path: `${SHOTS}/br-setup.png` });
await page.click('.opp-start');
await page.waitForSelector('.br-over.scene:not([hidden]) h2');
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/br-opening.png` });
ok(/pie is gone/.test(await G(() => document.querySelector('.br-over h2').textContent)), 'a game opens on the missing pie');
// Skip through the computers until it is my turn.
const myTurn = async () => {
  for (let k = 0; k < 200; k++) {
    const s = await G(() => { const g = window.arcade.game; return { phase: g.phase, pick: !!document.querySelector('.br-over:not([hidden]) .br-pick'), cover: !!document.querySelector('.opp-cover'), dialog: !!document.querySelector('.dialog'), scene: !!document.querySelector('.br-over.scene:not([hidden])') }; });
    if (s.phase === 'turn' || s.phase === 'after' || s.phase === 'over' || s.dialog) return s.phase;
    if (s.scene) { await page.click('.br-over.scene .br-act.primary'); continue; }
    if (s.cover) { await page.click('.opp-cover .btn'); continue; }
    if (s.pick) { await page.click('.br-over:not([hidden]) .br-pick'); continue; }
    await page.click('.br-say'); await page.waitForTimeout(60);
  }
  return 'stuck';
};
ok(await myTurn() === 'turn', 'my turn comes');
await page.waitForTimeout(500);
await page.screenshot({ path: `${SHOTS}/br-turn.png` });
const fit = await G(() => {
  const st = document.querySelector('.br').getBoundingClientRect();
  const parts = ['.br-players', '.br-map', '.br-talk', '.br-acts', '.br-hand'].map(s => document.querySelector(s).getBoundingClientRect());
  const tiles = [...document.querySelectorAll('.br-place')].map(b => b.getBoundingClientRect());
  const map = document.querySelector('.br-map').getBoundingClientRect();
  const pawns = [...document.querySelectorAll('.br-pawn')].map(b => b.getBoundingClientRect());
  const over = tiles.some((a, i) => tiles.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
  const clipped = [...document.querySelectorAll('.br-card, .br-player')].filter(b => b.scrollWidth > b.clientWidth + 1).length + [...tiles, ...pawns].filter(r => r.left < map.left || r.right > map.right || r.top < map.top || r.bottom > map.bottom).length;
  return { inside: parts.every((r, i) => r.top >= st.top - 1 && r.bottom <= st.bottom + 1 && (!i || r.top >= parts[i - 1].bottom - 1)), tiles: tiles.length, small: tiles.filter(r => r.width < 44 || r.height < 44).length, over, clipped,
    pawns: pawns.length, cards: document.querySelectorAll('.br-hand .br-card').length, can: document.querySelectorAll('.br-place.can').length, map: Math.round(parts[1].height) };
});
console.log('fit:', JSON.stringify(fit));
ok(fit.inside && fit.tiles === 9 && !fit.small && !fit.over && !fit.clipped && fit.cards === 6 && fit.can === 7 && fit.pawns === 3, 'the fairground fits: ' + JSON.stringify(fit));
// A place too far away cannot be walked to; a near one can.
await G(() => window.arcade.game.walkTo(0));
ok(await G(() => window.arcade.game.G.at[window.arcade.game.G.turn]) === 7, 'the Pie tent is too far from the Gate');
await page.click('.br-place >> nth=4');
ok(await G(() => window.arcade.game.G.at[window.arcade.game.G.turn]) === 4, 'walked to the Cider stall');
await page.waitForTimeout(450);
// Ask: the sheet, then a card or nobody.
await page.click('.br-act.primary');
await page.waitForSelector('.br-sheet');
ok(await G(() => document.querySelector('.br-go').disabled), 'Ask waits for a person and a carrier');
await page.click('.br-opts >> nth=0 >> .br-opt >> nth=2');
await page.click('.br-opts >> nth=1 >> .br-opt >> nth=4');
await page.screenshot({ path: `${SHOTS}/br-ask.png` });
await page.click('.br-go');
await page.waitForSelector('.br-over:not([hidden]) .br-acts');
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/br-shown.png` });
const first = await G(() => { const g = window.arcade.game, ev = g.G.log[g.G.log.length - 1]; return { ev, lead: document.querySelector('.br-lead').textContent, yes: ev.shower >= 0 ? g.notes[0].get(ev.card, ev.shower) : 1 }; });
console.log('asked:', first.lead);
ok(first.ev.type === 'ask' && first.ev.trio[1] === 6 + 4 && first.yes === 1, 'the question was about the Cider stall and the card shown is in the notes');
// A reload now comes back after the question, not before it.
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.phase === 'after');
ok(await G(() => window.arcade.game.G.log.filter(e => e.type === 'ask').length) >= 1, 'the saved game kept the question');
await page.click('.tool >> text=Notepad');
await page.waitForSelector('.br-notes');
await page.waitForTimeout(350);
await page.screenshot({ path: `${SHOTS}/br-notes.png` });
const notes = await G(() => ({ cells: document.querySelectorAll('.br-cell').length, facts: document.querySelectorAll('.br-cell.fact').length, wide: document.querySelector('.br-notes').scrollWidth <= document.querySelector('.br-sheet').clientWidth, tall: document.querySelector('.br-sheet').scrollHeight <= innerHeight }));
ok(notes.cells === 63 && notes.facts >= 21 && notes.wide, 'the notes list 21 cards for 3 players: ' + JSON.stringify(notes));
console.log('notes:', JSON.stringify(notes));
// My own mark: tap an empty square, it turns to a cross in blue.
await page.click('.br-cell:not(.fact)');
ok(await G(() => document.querySelectorAll('.br-cell.mine').length) === 1, 'a tap adds a mark of my own');
await page.click('.br-sheet .br-go');
await page.click('.br-act >> text=End turn');
// Play on by hints until the hint has something to explain, and keep its words.
let said = [];
for (let turn = 0; turn < 60; turn++) {
  const ph = await myTurn();
  if (ph !== 'turn') break;
  let solved = false;
  for (let k = 0; k < 30; k++) {
    await page.click('.tool >> text=Hint');
    await page.waitForSelector('.dialog');
    const text = await G(() => document.querySelector('.dialog p, .dialog .lines').textContent);
    if (said.length < 4 && /marked on your notepad/.test(text)) said.push(text.replace(/\s+/g, ' '));
    if (said.length === 2 && !said.shot) { said.shot = true; await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/br-hint.png` }); }
    await page.click('.dialog .btn.primary');
    if (/whole answer/.test(text)) { solved = true; break; }
    if (!/marked on your notepad/.test(text)) break;
  }
  if (solved) {
    const ans = await G(() => window.arcade.game.full[0].solution());
    await page.click('.br-act >> text=Solve');
    await page.waitForSelector('.br-sheet');
    for (const c of ans) await page.click(`.br-opt[data-card="${c}"]`);
    await page.screenshot({ path: `${SHOTS}/br-solve.png` });
    await page.click('.br-go');
    break;
  }
  // Ask what the Hard player would ask.
  const plan = await G(() => { const g = window.arcade.game; return import('./js/solve/mystery.js').then(m => { const to = m.chooseWalk(g.full[0], g.G); const trio = m.chooseAsk(g.full[0], Math.random, m.placeCard(g.G, to)); return { to, trio }; }); });
  await page.click(`.br-place >> nth=${plan.to}`);
  await page.click('.br-act.primary');
  await page.waitForSelector('.br-sheet');
  await page.click(`.br-opt[data-card="${plan.trio[0]}"]`);
  await page.click(`.br-opt[data-card="${plan.trio[2]}"]`);
  await page.click('.br-go');
  for (let k = 0; k < 100; k++) {
    if (await G(() => !!document.querySelector('.br-over:not([hidden]) .br-pick'))) await page.click('.br-over:not([hidden]) .br-pick');
    if (await G(() => !!document.querySelector('.br-over:not([hidden]) .br-acts'))) break;
    await page.waitForTimeout(50);
  }
  await page.click('.br-over .br-act.primary');
}
for (const s of said) console.log('hint says:', s);
ok(said.length >= 2, 'Hint explained steps');
await page.waitForFunction(() => window.arcade.game.phase === 'over' && document.querySelector('.br-over.scene:not([hidden]) h2'), null, { timeout: 20000 });
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/br-end.png` });
const end = await G(() => { const g = window.arcade.game; return { title: document.querySelector('.br-over h2').textContent, text: document.querySelector('.br-over p').textContent, picture: !!document.querySelector('.br-over .br-picture'), done: g.G.done, winner: g.G.winner, stats: JSON.parse(localStorage.getItem('arcade:stats:blueribbon-medium') || localStorage.getItem('stats:blueribbon-medium') || 'null') }; });
console.log('end:', end.title, '|', end.text);
ok(end.done && /solved it/.test(end.title) && / took the pie from the /.test(end.text) && end.picture, 'the game ends with the answer: ' + JSON.stringify(end));
// With two friends: a computer makes a third, and cards stay hidden until Ready.
await G(() => { const g = window.arcade.game; document.querySelector('.scrim')?.remove(); g.newGame({ mode: 'friend', level: 'medium', players: '3', friends: '2' }); });
for (let k = 0; k < 100; k++) { if (await G(() => !!document.querySelector('.opp-cover'))) break; if (await G(() => !!document.querySelector('.br-over.scene:not([hidden])'))) await page.click('.br-over.scene .br-act.primary'); else await page.click('.br-say'); await page.waitForTimeout(60); }
const hidden = await G(() => ({ cover: document.querySelector('.opp-cover h2').textContent, backs: document.querySelectorAll('.br-hand .br-card.back').length, faces: document.querySelectorAll('.br-hand .br-card:not(.back)').length, seats: window.arcade.game.seats.map(s => s.name) }));
await page.waitForTimeout(350);
await page.screenshot({ path: `${SHOTS}/br-pass.png` });
ok(/Pass the phone to Player/.test(hidden.cover) && hidden.faces === 0 && hidden.backs === 6 && hidden.seats.join() === 'Player 1,Player 2,Ada', 'cards are hidden while the phone changes hands: ' + JSON.stringify(hidden));
ok(await myTurn() === 'turn', 'a friend\'s turn comes');
ok(await G(() => document.querySelectorAll('.br-hand .br-card:not(.back)').length) === 6, 'after Ready the player sees their own cards');
await page.screenshot({ path: `${SHOTS}/br-friend-turn.png` });
if (errors.length) fail.push('console: ' + errors.join(' | '));
console.log(fail.length ? 'FAIL\n' + fail.join('\n') : 'ok: Blue Ribbon');
await browser.close();
process.exit(fail.length ? 1 : 0);
