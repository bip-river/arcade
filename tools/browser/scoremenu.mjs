// Mock-ups of the sound menu once it holds Scores as well as single instruments, drawn
// over the running app so the type, colours and sizes are the real ones. Nothing in the
// app is changed. Writes to $SHOTS: emblems.png (the artwork, large) and the layouts.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import { ICONS, VOLUME, INSTRUMENTS, svg } from '../design/icons.mjs';
import { EMBLEMS, COLLECTIONS, SCORES } from '../design/emblems.mjs';

const CSS = `
.sm-scrim { position: fixed; inset: 0; z-index: 90; background: #000000a0; display: flex; align-items: flex-end; justify-content: center; }
.sm-sheet { width: min(100%, 480px); background: var(--ivory); color: var(--ink); border-radius: 16px 16px 0 0; padding: 14px 16px calc(var(--sab) + 14px); }
.sm-head { display: flex; align-items: center; justify-content: space-between; margin: 2px 2px 12px; }
.sm-title { font-size: 21px; font-style: italic; font-weight: 400; margin: 0; }
.sm-vol { display: flex; gap: 6px; }
.sm-vol button { width: 44px; height: 38px; border-radius: 10px; display: grid; place-items: center; color: var(--ink-soft); border: 1px solid #1c191726; }
.sm-vol button[aria-pressed="true"] { background: var(--felt); border-color: var(--felt); color: var(--ivory); }
.sm-done { display: block; width: 100%; height: 48px; margin-top: 12px; border-radius: 10px; background: var(--felt); color: var(--ivory); font-size: 16.5px; font-weight: 700; }
.sm-listen { display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 10px; height: 30px; font-size: 14.5px; color: var(--ink-soft); }
.sm-seg { display: grid; grid-template-columns: 1fr 1fr; margin: 0 0 11px; border: 1px solid #1c191726; border-radius: 10px; overflow: hidden; }
.sm-seg button { height: 36px; font-size: 15.5px; color: var(--ink-soft); }
.sm-seg button[aria-pressed="true"] { background: var(--felt); color: var(--ivory); }
.sm-tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
.sm-tiles.three { grid-template-columns: repeat(3, 1fr); }
.sm-tile { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px; padding: 8px 2px 7px; min-height: 84px; border-radius: 11px; border: 1px solid #1c19171f; color: var(--ink); background: #fffdf5; }
.sm-tile span { font-size: 11.5px; line-height: 1.18; text-align: center; color: var(--ink-soft); text-wrap: balance; }
.sm-tile.score { min-height: 74px; padding: 6px 2px 5px; gap: 0; }
.sm-tile.score span { font-size: 14px; font-style: italic; color: var(--ink); }
.sm-tile[aria-checked="true"] { border-color: var(--brass); box-shadow: 0 0 0 1.5px var(--brass); background: radial-gradient(circle at 50% 30%, #fffdf5, #f1e9d2); }
.sm-tile[aria-checked="true"] span { color: var(--ink); }
.sm-lead { display: flex; align-items: center; gap: 8px; margin-top: 11px; padding: 8px 10px 8px 12px; border-radius: 11px; background: #efe7d0; }
.sm-lead p { flex: 1; margin: 0; font-size: 15px; font-style: italic; line-height: 1.2; }
.sm-lead p small { display: block; font-style: normal; font-size: 11.5px; color: var(--ink-soft); }
.sm-pick { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; border: 1px solid #1c191724; background: #fffdf5; color: var(--ink); }
.sm-pick[aria-checked="true"] { background: var(--felt); border-color: var(--felt); color: var(--ivory); box-shadow: 0 0 0 2px #efe7d0, 0 0 0 3.5px var(--brass); }
.sm-scroll { max-height: 400px; overflow: hidden; position: relative; }
.sm-coll { font-size: 13px; font-style: italic; color: var(--ink-soft); margin: 9px 2px 5px; }
.sm-coll:first-child { margin-top: 0; }
.sm-rows { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.sm-row { display: flex; align-items: center; gap: 7px; padding: 6px 7px; border-radius: 11px; border: 1px solid #1c19171f; background: #fffdf5; text-align: left; color: var(--ink); }
.sm-row p { margin: 0; font-size: 14.5px; font-style: italic; line-height: 1.15; }
.sm-row p small { display: block; font-style: normal; font-size: 11px; color: var(--ink-soft); }
.sm-row[aria-checked="true"] { border-color: var(--brass); box-shadow: 0 0 0 1.5px var(--brass); background: radial-gradient(circle at 20% 40%, #fffdf5, #f1e9d2); }
.sm-fade { position: absolute; left: 0; right: 0; bottom: 0; height: 40px; background: linear-gradient(#f6f1e400, var(--ivory)); }
.sm-shelf, .sm-strip { display: flex; gap: 9px; overflow: hidden; margin: 0 -16px; padding: 4px 16px; }
.sm-card { flex: 0 0 128px; padding: 10px 8px 9px; border-radius: 13px; border: 1px solid #1c19171f; background: #fffdf5; display: grid; justify-items: center; gap: 2px; text-align: center; color: var(--ink); }
.sm-card p { margin: 0; font-size: 16px; font-style: italic; line-height: 1.15; }
.sm-card p small { display: block; font-style: normal; font-size: 11.5px; color: var(--ink-soft); margin-top: 2px; }
.sm-card[aria-checked="true"] { border-color: var(--brass); box-shadow: 0 0 0 1.5px var(--brass); background: radial-gradient(circle at 50% 30%, #fffdf5, #f1e9d2); }
.sm-sub { font-size: 13px; font-style: italic; color: var(--ink-soft); margin: 11px 2px 5px; }
.sm-check { position: fixed; inset: 0; z-index: 95; background: var(--ivory); color: var(--ink); display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 14px; align-content: start; }
.sm-check div { display: grid; justify-items: center; font-size: 13px; font-style: italic; text-align: center; padding: 8px 0; }
`;

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '#/klondike');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await page.waitForTimeout(1500);
await page.addStyleTag({ content: CSS });

const emblem = (id, size) => svg(EMBLEMS[id], size), icon = (id, size) => svg(ICONS[id], size);
const vol = which => `<div class="sm-vol" role="group" aria-label="Volume">${['on', 'quiet', 'off'].map(k => `<button aria-pressed="${k === which}" aria-label="${k}">${svg(VOLUME[k], 26)}</button>`).join('')}</div>`;
const head = `<div class="sm-head"><h2 class="sm-title">Sound</h2>${vol('on')}</div>`;
const seg = which => `<div class="sm-seg" role="group">${['Scores', 'Solo'].map(k => `<button aria-pressed="${k === which}">${k}</button>`).join('')}</div>`;
const note = svg('<path d="M18 33V13l16-3.500V29"/><ellipse cx="14" cy="33.500" rx="4.300" ry="3.300"/><ellipse cx="30" cy="29.500" rx="4.300" ry="3.300"/>', 20);
const foot = `<div class="sm-listen">${note}<span>Hear every game sound</span></div><button class="sm-done">Done</button>`;
const chosen = 'parlour';
// the chosen Score's lead, and three it could be swapped for
const lead = `<div class="sm-lead"><p>Parlour<small>Lead: soft piano</small></p>${['piano', 'harp', 'kalimba', 'guitar'].map((id, i) => `<button class="sm-pick" role="radio" aria-checked="${i === 0}">${icon(id, 28)}</button>`).join('')}</div>`;
const pick = INSTRUMENTS.slice(0, 7).map(([id], i) => `<button class="sm-pick" role="radio" aria-checked="false" style="flex:0 0 44px;width:44px;height:44px">${icon(id, 30)}</button>`).join('');

const MENUS = {
  'Menu D Scores': head + seg('Scores') + `<div class="sm-tiles three" role="radiogroup">${SCORES.map(([id, name]) => `<button class="sm-tile score" role="radio" aria-checked="${id === chosen}">${emblem(id, 42)}<span>${name}</span></button>`).join('')}</div>` + lead + foot,
  'Menu D Solo': head + seg('Solo') + `<div class="sm-tiles" role="radiogroup">${INSTRUMENTS.map(([id, name]) => `<button class="sm-tile" role="radio" aria-checked="${id === 'bowls'}">${icon(id, 40)}<span>${name}</span></button>`).join('')}</div>` + foot,
  'Menu E By collection': head + `<div class="sm-scroll">${COLLECTIONS.map(([title, list]) => `<div class="sm-coll">${title}</div><div class="sm-rows">${list.map(([id, name, who]) => `<button class="sm-row" role="radio" aria-checked="${id === chosen}">${emblem(id, 36)}<p>${name}<small>${who}</small></p></button>`).join('')}</div>`).join('')}<div class="sm-coll">One instrument</div><div class="sm-tiles">${INSTRUMENTS.slice(0, 4).map(([id, name]) => `<button class="sm-tile">${icon(id, 40)}<span>${name}</span></button>`).join('')}</div><div class="sm-fade"></div></div>` + lead + foot,
  'Menu F Shelf': head + `<div class="sm-sub" style="margin-top:0">Scores</div><div class="sm-shelf" role="radiogroup">${SCORES.slice(0, 4).map(([id, name, who]) => `<button class="sm-card" role="radio" aria-checked="${id === chosen}">${emblem(id, 64)}<p>${name}<small>${who}</small></p></button>`).join('')}</div>` + lead + `<div class="sm-sub">One instrument</div><div class="sm-strip">${pick}</div>` + foot,
};

await page.evaluate(html => { const d = document.createElement('div'); d.className = 'sm-check'; d.innerHTML = html; document.body.append(d); }, SCORES.map(([id, name]) => `<div>${emblem(id, 96)}${name}</div>`).join(''));
await page.screenshot({ path: SHOTS + '/emblems.png' });
await page.evaluate(() => document.querySelector('.sm-check').remove());

for (const [name, html] of Object.entries(MENUS)) {
  await page.evaluate(h => { document.querySelectorAll('.sm-scrim').forEach(n => n.remove()); const s = document.createElement('div'); s.className = 'sm-scrim'; s.innerHTML = `<div class="sm-sheet">${h}</div>`; document.body.append(s); }, html);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const fit = await page.evaluate(() => { const r = document.querySelector('.sm-sheet').getBoundingClientRect(); return [Math.round(r.height), window.innerHeight]; });
  console.log(name.padEnd(24), `sheet ${fit[0]} px tall of ${fit[1]}`);
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
