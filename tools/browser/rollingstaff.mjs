// Rolling staff in the browser at phone size: it opens on a tune, Play rolls the marble across
// and the screen follows it, a tap adds a bell, a drag moves one, the trash takes one away,
// Undo brings it back, Tunes opens another, and the last piece comes back after a reload.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
const fail = [];
const ok = (cond, what) => { if (!cond) fail.push(what); };
const G = (fn, arg) => page.evaluate(fn, arg);
await page.goto(BASE + '#/rollingstaff');
await page.waitForFunction(() => window.arcade.game && window.arcade.game.tune);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/rollingstaff-start.png` });
ok(await G(() => window.arcade.game.tune.id === 'ode' && window.arcade.game.notes.length === 62), 'opens on Ode to Joy');
ok(await G(() => /Ode to Joy/.test(document.querySelector('.rs-idea').textContent)), 'the first idea says to play it');
await page.click('.tool >> text=Play');
await page.waitForTimeout(4000);
const cam = await G(() => window.arcade.game.cam);
ok(cam > 50, 'the staff follows the marble: ' + cam);
await page.screenshot({ path: `${SHOTS}/rollingstaff-play.png` });
await page.click('.tool >> text=Stop');
// edit
const box = await page.locator('.rs-cv').boundingBox();
const at = () => G(() => { const g = window.arcade.game, G0 = g.geo(), n = g.notes.find(n => g.xOf(n.t, G0) > 60 && g.xOf(n.t, G0) < 300); return { x: g.xOf(n.t, G0), y: g.yOf(n.s, G0), t: n.t, s: n.s, count: g.notes.length }; });
const a = await at();
await page.mouse.move(box.x + a.x, box.y + a.y); await page.mouse.down();
await page.mouse.move(box.x + a.x, box.y + a.y + 12, { steps: 3 }); await page.mouse.move(box.x + a.x, box.y + a.y + 40, { steps: 4 }); await page.mouse.up();
ok(await G(t => window.arcade.game.notes.some(n => n.t === t.t && n.s < t.s), a), 'a drag down lowers a bell');
ok(await G(() => /changed/.test(document.querySelector('.status').textContent)), 'the status says the tune is changed');
const b = await at();
await page.mouse.move(box.x + b.x, box.y + b.y); await page.mouse.down();
await page.mouse.move(box.x + b.x, box.y + b.y + 30, { steps: 3 });
const bin = await G(() => window.arcade.game.bin());
await page.mouse.move(box.x + bin[0], box.y + bin[1], { steps: 8 });
await page.screenshot({ path: `${SHOTS}/rollingstaff-trash.png` });
await page.mouse.up();
ok(await G(() => window.arcade.game.notes.length) === b.count - 1, 'the trash takes a bell away');
await page.click('.tool >> text=Undo');
ok(await G(() => window.arcade.game.notes.length) === b.count, 'Undo brings it back');
// reload keeps the piece
const before = await G(() => JSON.stringify(window.arcade.game.notes));
await page.reload();
await page.waitForFunction(() => window.arcade.game && window.arcade.game.tune);
ok(await G(() => JSON.stringify(window.arcade.game.notes)) === before, 'the piece came back after a reload');
// another tune
await page.click('.tool >> text=Tunes');
await page.click('.dialog button >> text=Amazing Grace');
await page.waitForTimeout(300);
ok(await G(() => window.arcade.game.tune.id === 'grace'), 'Tunes opens another tune');
await page.screenshot({ path: `${SHOTS}/rollingstaff-grace.png` });
console.log(errors.length ? errors.join('\n') : 'no console errors');
console.log(fail.length ? 'FAILED\n' + fail.join('\n') : 'all good');
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
