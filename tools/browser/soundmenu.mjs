// Mock-ups of a redesigned sound menu, drawn over the running app so the type, colours
// and sizes are the real ones. Nothing in the app is changed. Writes to $SHOTS:
//   icons.png              every instrument drawing, large, for checking the artwork
//   Menu A/B/C *.png       three layouts to choose from
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import { ICONS, VOLUME, INSTRUMENTS, svg } from '../design/icons.mjs';

const CSS = `
.sm-scrim { position: fixed; inset: 0; z-index: 90; background: #000000a0; display: flex; align-items: flex-end; justify-content: center; }
.sm-sheet { width: min(100%, 480px); background: var(--ivory); color: var(--ink); border-radius: 16px 16px 0 0; padding: 14px 16px calc(var(--sab) + 14px); }
.sm-head { display: flex; align-items: center; justify-content: space-between; margin: 2px 2px 12px; }
.sm-title { font-size: 21px; font-style: italic; font-weight: 400; margin: 0; }
.sm-vol { display: flex; gap: 6px; }
.sm-vol button { width: 44px; height: 38px; border-radius: 10px; display: grid; place-items: center; color: var(--ink-soft); border: 1px solid #1c191726; }
.sm-vol button[aria-pressed="true"] { background: var(--felt); border-color: var(--felt); color: var(--ivory); }
.sm-done { display: block; width: 100%; height: 48px; margin-top: 14px; border-radius: 10px; background: var(--felt); color: var(--ivory); font-size: 16.5px; font-weight: 700; }
.sm-listen { display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 12px; height: 34px; font-size: 14.5px; color: var(--ink-soft); }

/* A: tiles with names */
.sm-tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
.sm-tile { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px; padding: 8px 2px 7px; min-height: 84px; border-radius: 11px; border: 1px solid #1c19171f; color: var(--ink); background: #fffdf5; }
.sm-tile span { font-size: 11.5px; line-height: 1.18; text-align: center; color: var(--ink-soft); text-wrap: balance; }
.sm-tile[aria-checked="true"] { border-color: var(--brass); box-shadow: 0 0 0 1.5px var(--brass); }
.sm-tile[aria-checked="true"] span { color: var(--ink); }

/* B: drawings only; the chosen one is named */
.sm-now { text-align: center; font-size: 19px; font-style: italic; margin: 2px 0 12px; }
.sm-dots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 9px 6px; justify-items: center; }
.sm-dot { width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; color: var(--ink); border: 1px solid #1c191724; background: #fffdf5; }
.sm-dot[aria-checked="true"] { background: var(--felt); border-color: var(--felt); color: var(--ivory); box-shadow: 0 0 0 2px var(--ivory), 0 0 0 3.5px var(--brass); }

/* C: one at a time */
.sm-stage { display: flex; align-items: center; justify-content: space-between; margin: 6px 0 4px; }
.sm-arrow { width: 44px; height: 64px; display: grid; place-items: center; color: var(--ink-soft); }
.sm-big { width: 150px; height: 150px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 50% 35%, #fffdf5, #efe7d0); border: 1px solid #1c19171f; box-shadow: 0 0 0 1.5px var(--brass) inset; color: var(--ink); }
.sm-name { text-align: center; font-size: 21px; font-style: italic; margin: 10px 0 8px; }
.sm-pips { display: flex; justify-content: center; gap: 6px; margin-bottom: 4px; }
.sm-pips i { width: 6px; height: 6px; border-radius: 50%; background: #1c191733; }
.sm-pips i.on { background: var(--felt); width: 16px; border-radius: 3px; }

.sm-check { position: fixed; inset: 0; z-index: 95; background: var(--ivory); color: var(--ink); display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 14px; align-content: start; }
.sm-check div { display: grid; justify-items: center; font-size: 10.5px; text-align: center; padding: 6px 0; }
`;

const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '#/klondike');
await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
await page.waitForTimeout(1500);
await page.addStyleTag({ content: CSS });

const icon = (id, size) => svg(ICONS[id], size);
const vol = which => `<div class="sm-vol" role="group" aria-label="Volume">${['on', 'quiet', 'off'].map(k => `<button aria-pressed="${k === which}" aria-label="${k}">${svg(VOLUME[k], 26)}</button>`).join('')}</div>`;
const note = svg('<path d="M18 33V13l16-3.500V29"/><ellipse cx="14" cy="33.500" rx="4.300" ry="3.300"/><ellipse cx="30" cy="29.500" rx="4.300" ry="3.300"/>', 20);
const listen = `<div class="sm-listen">${note}<span>Hear every game sound</span></div>`;
const chosen = 'bowls';

const MENUS = {
  'Menu A Tiles with names': `<div class="sm-head"><h2 class="sm-title">Sound</h2>${vol('on')}</div>
    <div class="sm-tiles" role="radiogroup">${INSTRUMENTS.map(([id, name]) => `<button class="sm-tile" role="radio" aria-checked="${id === chosen}">${icon(id, 40)}<span>${name}</span></button>`).join('')}</div>
    ${listen}<button class="sm-done">Done</button>`,
  'Menu B Drawings only': `<div class="sm-head"><h2 class="sm-title">Sound</h2>${vol('on')}</div>
    <div class="sm-now">${INSTRUMENTS.find(x => x[0] === chosen)[1]}</div>
    <div class="sm-dots" role="radiogroup">${INSTRUMENTS.map(([id, name]) => `<button class="sm-dot" role="radio" aria-checked="${id === chosen}" aria-label="${name}">${icon(id, 38)}</button>`).join('')}</div>
    ${listen}<button class="sm-done">Done</button>`,
  'Menu C One at a time': `<div class="sm-head"><h2 class="sm-title">Sound</h2>${vol('on')}</div>
    <div class="sm-stage"><button class="sm-arrow" aria-label="Previous">${svg('<path d="M29 10 15 24l14 14"/>', 30)}</button><div class="sm-big">${icon(chosen, 104)}</div><button class="sm-arrow" aria-label="Next">${svg('<path d="M19 10l14 14-14 14"/>', 30)}</button></div>
    <div class="sm-name">${INSTRUMENTS.find(x => x[0] === chosen)[1]}</div>
    <div class="sm-pips">${INSTRUMENTS.map(([id]) => `<i class="${id === chosen ? 'on' : ''}"></i>`).join('')}</div>
    ${listen}<button class="sm-done">Done</button>`,
};

// the artwork on its own, large
await page.evaluate(html => { const d = document.createElement('div'); d.className = 'sm-check'; d.innerHTML = html; document.body.append(d); },
  INSTRUMENTS.map(([id, name]) => `<div>${icon(id, 84)}${name}</div>`).join('') + ['on', 'quiet', 'off'].map(k => `<div>${svg(VOLUME[k], 84)}${k}</div>`).join(''));
await page.screenshot({ path: SHOTS + '/icons.png' });
await page.evaluate(() => document.querySelector('.sm-check').remove());

for (const [name, html] of Object.entries(MENUS)) {
  await page.evaluate(h => { document.querySelectorAll('.sm-scrim').forEach(n => n.remove()); const s = document.createElement('div'); s.className = 'sm-scrim'; s.innerHTML = `<div class="sm-sheet">${h}</div>`; document.body.append(s); }, html);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const fit = await page.evaluate(() => { const r = document.querySelector('.sm-sheet').getBoundingClientRect(); return [Math.round(r.height), window.innerHeight]; });
  console.log(name.padEnd(28), `sheet ${fit[0]} px tall of ${fit[1]}`);
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
