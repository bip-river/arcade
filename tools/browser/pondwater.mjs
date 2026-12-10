// Klondike's pond as real water (Jack's "Real water, inked", 2026-12-09): the wave
// simulation runs, a tap drops a train of rings (bigger when quick), a swipe leaves a wake,
// a held finger dimples it, a koi wobbles under a passing wave, a note's glint blooms, and
// a slow phone falls back to the drawn rings. Shots go to /tmp/pondwater-<scheme>/.
//   node tools/browser/pondwater.mjs [light|dark]
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const scheme = process.argv[2] || 'light', dir = '/tmp/pondwater-' + scheme;
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('winter')); });
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
// (the test browser draws WebGL in software, too slow to count: keep the slow-phone check out until its own step)
await page.evaluate(() => { window.__keep = setInterval(() => { const p = window.arcade.game.pond; p.frameMs = []; p.gaps = []; }, 200); });
await page.waitForTimeout(1500);
const { mkdirSync } = await import('node:fs'); mkdirSync(dir, { recursive: true });
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const shot = name => page.screenshot({ path: `${dir}/${name}.png` });
const geo = await P(() => { const p = window.arcade.game.pond, b = p.water.getBoundingClientRect(), [W, H] = p.size(); return { left: b.left, top: b.top, W, H, open: p.openTop() }; });
const at = (x, y) => [geo.left + x, geo.top + y];
const energy = () => P(() => { const R = window.arcade.game.pond.real; let e = 0; for (const v of R.h1) e += v * v; return e; });
const calm = () => P(() => { const R = window.arcade.game.pond.real; R.h0.fill(0); R.h1.fill(0); });
const near = (x, y, r = 3) => P(([x, y, r]) => { const R = window.arcade.game.pond.real; let s = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) s += Math.abs(R.h1[(Math.round(y / 4) + 1 + j) * R.gw + Math.round(x / 4) + 1 + i] || 0); return s; }, [x, y, r]);

ok(await P(() => !!window.arcade.game.pond.real), 'real water is on (WebGL)');
ok(await P(() => { const p = window.arcade.game.pond, c = [...p.water.children]; return p.water.querySelectorAll('canvas.pond-gl').length === 2 && c.indexOf(p.water.querySelector('.pond-gl')) < c.indexOf(p.svg) && c.indexOf(p.water.querySelector('.pond-gl-light')) > c.indexOf(p.svg); }), 'two layers: the floor under the koi, the light over them');
await page.waitForTimeout(500);
ok(await P(() => window.arcade.game.pond.real.loaded), 'the painted floor is in');

// a tap: a train of rings that spreads; a quick tap is bigger than a slow touch
const y = (geo.open + geo.H) / 2;
await P(() => window.arcade.game.pond.koi.forEach(k => k.release(999)));
await calm();
await P(([x, y]) => window.arcade.game.pond.tap(x, y, null, 60), [geo.W / 2, y]);
await page.waitForTimeout(120);
const quick = await energy();
await page.waitForTimeout(500);
await shot('1-tap');
await calm();
await P(([x, y]) => window.arcade.game.pond.tap(x, y, null, 330), [geo.W / 2, y]);
await page.waitForTimeout(120);
const slow = await energy();
ok(quick > slow * 1.5, `a quick tap makes bigger waves than a slow touch (${quick.toFixed(1)} vs ${slow.toFixed(1)})`);
ok(await P(() => window.arcade.game.pond.rip.querySelectorAll('.ring').length === 0), 'no drawn rings on the water while it is real');
ok(await P(() => window.arcade.game.pond.waves.length > 0), 'floats still feel the waves');

// a swipe: a wake along the line (pads moved out of its way)
await P(() => { const p = window.arcade.game.pond, [W, H] = p.size(); for (const L of p.lilies) { L.x = L.ax = W - 20; L.y = L.ay = H - 20; } });
await page.waitForTimeout(1200); await calm();
await P(() => { const R = window.arcade.game.pond.real, f = R.stroke.bind(R); window.__strokes = 0; R.stroke = (...a) => { window.__strokes++; return f(...a); }; });
await page.mouse.move(...at(40, y)); await page.mouse.down();
for (let i = 1; i <= 16; i++) { await page.mouse.move(...at(40 + i * 18, y - i * 4)); await page.waitForTimeout(14); }
const on = await near(40 + 12 * 18, y - 48, 4), off = await near(40 + 12 * 18, y + 120, 4), moves = await P(() => window.__strokes);
await shot('2-wake');
await page.mouse.up();
ok(moves > 8 && on > off * 1.5, `a swipe leaves a wake along its line (${on.toFixed(2)} vs ${off.toFixed(2)}, ${moves} moves)`);

// a held finger: a dimple and slow rings
await page.waitForTimeout(1500); await calm();
const hx = geo.W * 0.3, hy = y + 60;
await page.mouse.move(...at(hx, hy)); await page.mouse.down();
await page.waitForTimeout(1600);
await shot('3-hold');
const held = await P(() => window.arcade.game.pond.pressing && window.arcade.game.pond.pressing.hold);
const dimple = await near(hx, hy);
await page.mouse.up();
if (held) ok(dimple > 0.5, `a held finger dimples the water (${dimple.toFixed(2)})`); else console.log('skip hold (a koi or pad under the finger)');

// a koi wobbles under a wave
await calm();
const wob = await P(() => { const p = window.arcade.game.pond, k = p.koi[0]; p.real.drop(k.x - 20, k.y, 1); for (let i = 0; i < 6; i++) p.real.step(0.03); k.draw(); return k.g.getAttribute('transform') || ''; });
ok(/translate/.test(wob), 'a koi under a passing wave wobbles');

// a note's glint blooms in the water
await P(() => window.arcade.game.pond.glint(100, 300, 0));
ok(await P(() => window.arcade.game.pond.real.blooms.length === 1 && !window.arcade.game.pond.rip.querySelector('.glint')), 'a note glint blooms in the water itself');

// two taps, their rings crossing
await calm();
await P(([x, y]) => { const p = window.arcade.game.pond; p.tap(x, y, null, 50); p.tap(x + 90, y + 70, null, 50); }, [geo.W * 0.35, y - 40]);
await page.waitForTimeout(700); await shot('4-cross');

// a slow phone: back to drawn rings
await P(() => clearInterval(window.__keep));
await P(() => { const p = window.arcade.game.pond; p.frameMs = Array(60).fill(30); p.gaps = Array(60).fill(60); p.playTick(performance.now() / 1000); });
ok(await P(() => !window.arcade.game.pond.real && !window.arcade.game.pond.water.querySelector('canvas') && !window.arcade.game.pond.water.classList.contains('pond-real')), 'a slow phone falls back to drawn rings');
await P(([x, y]) => window.arcade.game.pond.tap(x, y), [geo.W / 2, y]);
ok(await P(() => window.arcade.game.pond.rip.querySelectorAll('.ring').length > 0), 'and the drawn rings come back');

ok(!errors.length, 'no errors: ' + errors.join(' | '));
await browser.close();
