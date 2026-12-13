// "Vibration" (was "Vibrate on taps") in the running app at iPhone size. Chrome cannot tick, so this checks
// the plumbing that js/core/haptics.js sets up for an iPhone: one click reaches the hidden
// switch for a tap that sets a piece down, and none for any other tap, a swipe, the other
// side's move, or with the setting off. What it cannot check is the feel: that needs a
// real iPhone (iOS 18 or later, System Haptics on).
import { launch, phone, BASE } from './lib.mjs';

const browser = await launch();
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };

async function open(id, { mode = 'switch', on = true } = {}) {
  const { ctx, page, errors } = await phone(browser);
  await page.addInitScript(([m, o]) => {
    localStorage.setItem('arcade:dev:haptics', JSON.stringify(m));
    if (!o) localStorage.setItem('arcade:opt:haptics', 'false');
    window.__buzz = 0; navigator.vibrate = () => { window.__buzz++; return true; };
  }, [mode, on]);
  await page.goto(BASE + '#/' + id);
  await page.waitForTimeout(1500);
  const start = page.getByRole('button', { name: 'Start' });
  if (await start.count()) { await start.first().click(); await page.waitForTimeout(700); }
  await page.evaluate(async () => { window.__hx = (await import('/js/core/haptics.js')).haptics; });
  const ticks = () => page.evaluate(() => window.__hx.count);
  // Taps and reports how many ticks it earned.
  const tap = async target => {
    const before = await ticks();
    if (Array.isArray(target)) await page.touchscreen.tap(...target); else await target.tap();
    await page.waitForTimeout(500);
    return (await ticks()) - before;
  };
  const G = (fn, a) => page.evaluate(fn, a);
  return { ctx, page, errors, tap, ticks, G };
}
// Tic-tac-toe: waits for the player's turn; an empty square and a taken one.
const settle = g => g.page.waitForFunction(() => { const s = window.arcade.game.state; return s.done || (!s.thinking && s.turn === s.human); });
const empty = g => g.G(() => window.arcade.game.board.findIndex(v => !v));
const taken = g => g.G(() => window.arcade.game.board.findIndex(v => v));
const marks = g => g.G(() => window.arcade.game.board.filter(Boolean).length);
const done = async (g, name) => { if (g.errors.length) fail.push(`${name} console: ` + g.errors.join(' | ')); await g.ctx.close(); };

// Tic-tac-toe: the pieces are buttons, so each gets a cover. A mark ticks once and is made
// once; the reply does not tick; a taken square does not tick.
{
  const g = await open('tictactoe');
  ok(await g.page.locator('.hx-root > #stage').count() === 1, 'the game area sits inside the label');
  ok(await g.page.locator('.ttt-cell > .hx-cover').count() === 9, 'tic-tac-toe: every square has a cover');
  await settle(g);
  const was = await marks(g);
  ok(await g.tap(g.page.locator('.ttt-cell').nth(await empty(g))) === 1, 'tic-tac-toe: a mark ticks once');
  await settle(g);
  ok(await marks(g) - was === 2, 'tic-tac-toe: one tap makes one mark, and the reply follows');
  ok(await g.tap(g.page.locator('.ttt-cell').nth(await taken(g))) === 0, 'tic-tac-toe: a taken square does not tick');
  await done(g, 'tictactoe');
}
// Mines: digging ticks; so does a long press that plants a flag, once the finger lifts.
{
  const g = await open('mines');
  const cell = i => g.page.locator('.cell').nth(i);
  ok(await g.tap(cell(40)) === 1, 'mines: a dig ticks');
  const shut = await g.G(() => { const B = window.arcade.game.B; return [...B.open].findIndex((o, i) => !o && !B.flag[i]); });
  const box = await cell(shut).boundingBox();
  const before = await g.ticks();
  const cdp = await g.ctx.newCDPSession(g.page);
  const pt = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
  await g.page.waitForTimeout(600);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await g.page.waitForTimeout(400);
  ok(await g.G(i => window.arcade.game.B.flag[i] === 1, shut), 'mines: a long press plants a flag');
  ok(await g.ticks() - before <= 1, 'mines: a flag ticks at most once');
  await done(g, 'mines');
}
// Klondike: turning the stock ticks. The card table used to stop every touch, which also
// stopped the click the tick rides on. The felt is the koi pond: a tap on its water ticks
// too (Jack, 2026-12-09, 7a: "a light tick on each tap of the water").
{
  const g = await open('klondike');
  const stock = await g.G(() => { const r = document.querySelector('.slot[data-pile="stock"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  ok(await g.tap(stock) === 1, 'klondike: turning the stock ticks');
  const box = await g.page.locator('#stage').boundingBox();
  ok(await g.tap([box.x + box.width / 2, box.y + box.height - 12]) === 1, 'klondike: a tap on the pond\'s water ticks');
  await done(g, 'klondike');
}
// Go: your stone ticks, the computer's does not.
{
  const g = await open('go');
  const box = await g.page.locator('#stage').boundingBox();
  const n = await g.tap([box.x + box.width / 2, box.y + box.height / 2]);
  await g.page.waitForTimeout(1500);
  ok(n === 1 && await g.ticks() === 1, 'go: your stone ticks once and the reply does not');
  await done(g, 'go');
}
// Checkers: picking a piece up is still; setting it down ticks.
{
  const g = await open('checkers');
  await g.page.click('.tool >> text=Hint');
  await g.page.waitForFunction(() => window.arcade.game.hinted, null, { timeout: 8000 });
  const h = await g.G(() => window.arcade.game.hinted);
  ok(await g.tap(g.page.locator(`.ck-pc[data-sq="${h.from}"]`)) === 0, 'checkers: picking a piece up does not tick');
  const d = await g.G(() => { const x = window.arcade.game; return x.options()[0].path[x.sel.prefix.length]; });
  ok(await g.tap(g.page.locator(`.ck-dot[data-sq="${d}"]`)) === 1, 'checkers: setting it down ticks');
  await done(g, 'checkers');
}
// 2048 is swiped, and a swipe never ends in a click.
{
  const g = await open('2048');
  const box = await g.page.locator('#stage').boundingBox();
  const cdp = await g.ctx.newCDPSession(g.page);
  const y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] });
  for (const x of [250, 180, 110]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await g.page.waitForTimeout(400);
  ok(await g.ticks() === 0, '2048: a swipe does not tick');
  await done(g, '2048');
}
// Off: nothing ticks and the game plays as before.
{
  const g = await open('tictactoe', { on: false });
  await settle(g);
  const was = await marks(g);
  ok(await g.tap(g.page.locator('.ttt-cell').nth(await empty(g))) === 0, 'off: a mark does not tick');
  await settle(g);
  ok(await marks(g) - was === 2, 'off: the game still plays');
  ok(await g.page.locator('.hx-cover').count() === 0, 'off: no covers are laid');
  await done(g, 'off');
}
// The setting: shown in Sound, turns ticks off and on, and ticks itself when turned on.
{
  const g = await open('');
  await g.page.click('#btn-settings');
  const row = g.page.getByRole('switch', { name: /Vibration/ });
  ok(await row.getAttribute('aria-checked') === 'true', 'setting: on to begin with');
  ok(await g.tap(row) === 0 && await row.getAttribute('aria-checked') === 'false', 'setting: turning it off is still');
  ok(await g.tap(row) === 1 && await row.getAttribute('aria-checked') === 'true', 'setting: turning it on ticks');
  await done(g, 'setting');
}
// Where there is nothing to feel (a desktop browser), the setting is not offered.
{
  const g = await open('', { mode: 'none' });
  await g.page.click('#btn-settings');
  ok(await g.page.getByRole('switch', { name: /Vibration/ }).count() === 0, 'no haptics: the setting is not offered');
  ok(await g.page.locator('.hx-root').count() === 0, 'no haptics: the game area is left alone');
  await done(g, 'none');
}
// Android: navigator.vibrate is called for the same taps.
{
  const g = await open('tictactoe', { mode: 'buzz' });
  await settle(g);
  await g.tap(g.page.locator('.ttt-cell').nth(await empty(g)));
  await settle(g);
  await g.tap(g.page.locator('.ttt-cell').nth(await taken(g)));
  ok(await g.G(() => window.__buzz) === 1, 'android: one buzz for the mark, none for the taken square');
  await done(g, 'buzz');
}

console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'haptics ok');
await browser.close();
process.exit(fail.length ? 1 : 0);
