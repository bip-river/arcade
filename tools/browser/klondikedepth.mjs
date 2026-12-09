// Klondike in depth (Jack, 2026-12-09): winnable deals and records, card thickness, a carried
// card's lean, the sheen, light under the water, parallax, and the game's arc (stuck, a
// column cleared, the last card turned, a certain win, a lost deal). Shots go to
// /tmp/kdepth-<scheme>/.   node tools/browser/klondikedepth.mjs [light|dark]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const scheme = process.argv[2] || 'light', dir = '/tmp/kdepth-' + scheme;
mkdirSync(dir, { recursive: true });
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, recordVideo: process.env.VIDEO ? { dir, size: { width: 390, height: 664 } } : undefined });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('spring')); localStorage.setItem('arcade:pond:flat', 'true'); });   // (drawn rings: real water has its own check, pondwater.mjs)
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.depth);
await page.waitForTimeout(1200);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const shot = name => page.screenshot({ path: `${dir}/${name}.png` });
await P(() => { window.__arc = []; window.addEventListener('klondike:arc', e => window.__arc.push(e.detail.kind)); });

// thickness
const d = await P(() => { const g = window.arcade.game, t = g.table, s = g.state.piles.stock; return getComputedStyle(t.cards.get(s[s.length - 1] >> 1).el).getPropertyValue('--d').trim(); });
ok(+d >= 4, 'the stock shows its height (--d ' + d + ')');
ok(await P(() => document.querySelectorAll('.pond-caustics .caustic').length === 2), 'light plays under the water');
await shot('1-deal');

// a carried card leans the way it moves, and springs flat on release
const pos = await P(() => { const g = window.arcade.game, P0 = g.state.piles; const t = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'].find(t => P0[t].length); const v = P0[t][P0[t].length - 1]; const r = g.table.cards.get(v >> 1).el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
await page.mouse.move(...pos); await page.mouse.down();
for (let i = 1; i <= 8; i++) { await page.mouse.move(pos[0] + i * 18, pos[1] + 60 + i * 4); await page.waitForTimeout(16); }
await page.waitForTimeout(40);
const lean = await P(() => { const c = window.arcade.game.depth.carry; return c ? c.ry : 0; });
await shot('2-carried');
ok(Math.abs(lean) > 2, 'a carried card leans (' + lean.toFixed(1) + ' degrees)');
await page.mouse.up(); await page.waitForTimeout(700);
ok(await P(() => !document.querySelector('.card-in[style*="rotate"]')), 'it springs flat once let go');

// parallax: a tilt moves the bottom more than the koi, the koi more than the surface
await P(() => { window.arcade.game.depth.lean = { x: 1, y: 0.5 }; });
await page.waitForTimeout(900);
const par = await P(() => { const g = window.arcade.game, m = e => +(/translate3d\((-?[\d.]+)px/.exec(e.style.transform) || [0, 0])[1]; return [m(g.depth.under), m(g.pond.svg), m(g.pond.surf)]; });
ok(Math.abs(par[0]) > Math.abs(par[1]) && Math.abs(par[1]) > Math.abs(par[2]) && Math.abs(par[2]) > 0, 'parallax by depth ' + par.join(' / '));
await shot('3-tilted');
await P(() => { window.arcade.game.depth.lean = { x: 0, y: 0 }; });

// stuck: many moves with nothing turned up or sent home dims the pond, koi go deep
await P(() => { const D = window.arcade.game.depth; D.arc.sinceMoves = 20; D.arc.lastGood = performance.now() - 90000; });
await page.waitForTimeout(1300);
const stuck = await P(() => ({ cls: document.querySelector('.board').classList.contains('stuck'), dim: +getComputedStyle(document.querySelector('.board')).getPropertyValue('--dim') }));
ok(stuck.cls && stuck.dim > 0.1, 'stuck: the pond dims (' + stuck.dim + ')');
await page.waitForTimeout(2500);
await shot('4-stuck');

// a column cleared: rings and koi rushing in, and the arc moves on; the last card turned
await P(() => {
  const g = window.arcade.game, S = g.state, P0 = S.piles;
  g.begin();
  // a position near the end: every card face up, one column empty
  const all = [];
  for (const k of Object.keys(P0)) { all.push(...P0[k]); P0[k] = []; }
  const up = all.map(v => v | 1).sort((a, b) => (a >> 1) - (b >> 1));
  // homes: aces to tens; the rest in columns as runs
  for (let s = 0; s < 4; s++) P0['f' + s] = up.filter(v => ((v >> 1) & 3) === s && (v >> 3) < 10);
  const rest = up.filter(v => (v >> 3) >= 10);
  P0.t1 = rest.slice(0, 4); P0.t2 = rest.slice(4, 8); P0.t3 = rest.slice(8, 11); P0.stock = [rest[11] & ~1];
  g.table.render();
});
await page.waitForTimeout(1600);
const arc = await P(() => window.__arc.slice());
ok(arc.includes('breakthrough') && arc.includes('revealed') && arc.includes('unstuck'), 'arc events: ' + arc.join(', '));
await shot('5-breakthrough');
await page.waitForTimeout(1500);
const rise = await P(() => +getComputedStyle(document.querySelector('.board')).getPropertyValue('--rise'));
ok(rise > 0.6, 'the light has risen with the game (' + rise + ')');
await page.waitForFunction(() => window.__arc.includes('certain'), null, { timeout: 8000 }).catch(() => {});
ok(await P(() => document.querySelector('.board').classList.contains('certain')), 'a certain win warms the pond');
await shot('6-certain');

// winnable deals: the menu choice deals a proven deal with its own statistics
await P(() => window.arcade.game.setWinnable(true));
await page.waitForTimeout(800);
ok(await P(() => window.arcade.game.state.winnable === true && window.arcade.game.statsKey() === 'klondike-1w'), 'a winnable deal is dealt, counted on its own');
ok(await P(() => !document.querySelector('.board').classList.contains('certain') && window.__arc.length > 0), 'a new deal starts the story again');


// koi lives: a long-lived pond has reeds and more pads; a koi tells its story; friends form
await P(() => { localStorage.setItem('arcade:pond:life', JSON.stringify({ games: 99, koi: { kohaku: { born: 0, startles: 2, whirls: 3, spots: [0, 0, 0, 80, 0, 0], friend: null } }, pairs: { 'kohaku|tancho': 899 } })); localStorage.setItem('arcade:pond:age', JSON.stringify({ kohaku: 140, tancho: 120, ogon: 90 })); localStorage.setItem('arcade:pond:fed', JSON.stringify({ kohaku: 40 })); });
await page.reload(); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.depth); await page.waitForTimeout(800);
await P(() => window.arcade.game.newGame());
await page.waitForTimeout(800);
const life = await P(() => { const p = window.arcade.game.pond; return { pads: p.lilies.length, reeds: (p.reeds.innerHTML.match(/M/g) || []).length, games: p.life.games, story: p.story(p.koi.find(k => k.kind === 'kohaku')), girth: p.koi.find(k => k.kind === 'kohaku').girth }; });
ok(life.games === 100 && life.pads >= 8 && life.reeds >= 10, `a pond 100 games old: ${life.pads} pads, reeds (${life.reeds} strokes)`);
ok(life.girth > 1.1, 'an old koi is broader (' + life.girth.toFixed(2) + ')');
ok(life.story.some(l => /whirlpools/.test(l)) && life.story.some(l => /Bold/.test(l)) && life.story.some(l => /left/.test(l)), 'its story: ' + life.story.join(' / '));
await P(() => { const p = window.arcade.game.pond, a = p.koi.find(k => k.kind === 'kohaku'), b = p.koi.find(k => k.kind === 'tancho'); b.shift(a.x + 20 - b.x, a.y - b.y); b.z = a.z; p.lifeTick(); });
ok(await P(() => window.arcade.game.pond.life.koi.kohaku.friend === 'tancho'), 'two koi long side by side become friends');
await P(() => { const p = window.arcade.game.pond, k = p.koi.find(k => k.kind === 'kohaku'); p.storyTag(k.x, k.y - 30, p.story(k)); });
await page.waitForTimeout(500);
await shot('7-story');

// lifespans: taps stun (a new deal wakes them); an old koi grows slow and pale and, at a win,
// leads the circle and slips away for good; fry from friends hatch into a named koi
const stun = await P(() => { const p = window.arcade.game.pond, k = p.koi.find(k => k.kind === 'tancho'); k.kill(); return { alive: k.alive, stunned: !!k.stunUntil, cls: k.g.classList.contains('stunned') }; });
ok(stun.alive && stun.stunned && stun.cls, 'three taps stun a koi, they no longer kill it');
await P(() => window.arcade.game.newGame()); await page.waitForTimeout(400);
ok(await P(() => !window.arcade.game.pond.koi.find(k => k.kind === 'tancho').stunUntil), 'a new deal wakes it');
const old = await P(() => { const p = window.arcade.game.pond, k = p.koi.find(k => k.kind === 'ogon'); p.life.koi.ogon.span = 100; p.ages.ogon = 100; k.grow(0); return { old: k.old, whisk: k.whisk, due: p.due(k), cls: k.g.classList.contains('old') }; });
ok(old.old === 1 && old.whisk > 1.5 && old.due && old.cls, 'its time come: old, long-whiskered, pale');
// (with only three koi, one may go only while fry are growing to take its place)
await P(() => { localStorage.setItem('arcade:pond:fry', JSON.stringify({ age: 3, n: 3, parents: ['kohaku', 'tancho'] })); const g = window.arcade.game; g.pond.celebrate(g.winOrder()); });
ok(await P(() => window.arcade.game.pond.koi[0].kind === 'ogon' && JSON.parse(localStorage.getItem('arcade:pond:gone')).includes('ogon')), 'at a win it leads the circle, and is gone for good');
await page.waitForTimeout(3000); await shot('8-last-circle');
await page.waitForTimeout(10500);
ok(await P(() => !window.arcade.game.pond.koi.some(k => k.kind === 'ogon')), 'it has slipped away into the deep');
// fry from the friends, grown into a new koi
await P(() => { localStorage.setItem('arcade:pond:fry', JSON.stringify({ age: 29, n: 3, parents: ['kohaku', 'tancho'] })); window.arcade.game.newGame(); });
await page.waitForTimeout(600);
const born = await P(() => { const p = window.arcade.game.pond, m = JSON.parse(localStorage.getItem('arcade:pond:members')), id = Object.keys(m)[0], k = p.koi.find(k => k.kind === id); return { m: m[id], here: !!k, story: k ? p.story(k) : [] }; });
ok(born.here && ['kohaku', 'tancho', 'ogon', 'shusui', 'chagoi'].includes(born.m.breed) && born.m.name, `fry grown: ${born.m.name}, a ${born.m.breed}; ${born.story.join(' / ')}`);
await page.reload(); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond); await page.waitForTimeout(600);
ok(await P(() => { const p = window.arcade.game.pond; return !p.koi.some(k => k.kind === 'ogon') && p.koi.some(k => /^koi\d/.test(k.kind)); }), 'after a reload: the old koi stays gone, the new one stays');
await P(() => { const p = window.arcade.game.pond, k = p.koi.find(k => k.kind === 'kohaku'); p.lastStory = { k, t: performance.now() }; p.held(k.x, k.y); });
await page.waitForTimeout(400); await shot('9-rename');
const nm = await page.$$eval('.dialog .pick', b => b.map(x => x.textContent));
ok(nm.length === 6, 'a second long press offers six new names: ' + nm.join(', '));
await page.click('.dialog .pick'); await page.waitForTimeout(300);
ok(await P(n => JSON.parse(localStorage.getItem('arcade:pond:life')).koi.kohaku.name === n, nm[0]), 'Hana is now ' + nm[0]);

console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no page errors');
assert.equal(errors.length, 0);
await browser.close();
