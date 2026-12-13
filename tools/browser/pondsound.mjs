// Klondike's pond, heard (Jack's gentle picks 2026-12-09): no water noises; a tap plays a
// note of the music's chord on its next eighth note (at once with a single instrument),
// a soft bell on the left of the pond and the music's own instrument on the right, three
// octaves top to bottom, a quick tap louder than a slow one; a swipe plays a run; the
// whirlpool adds no sound but the notes go on through it; with the sound Off, or Water at 0, nothing; a glint runs over the
// ring as the note sounds.
//   node tools/browser/pondsound.mjs
import { launch, devices, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
// keep a meter on everything that reaches the speakers
await ctx.addInitScript(() => {
  const orig = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...r) {
    if (dest instanceof AudioDestinationNode && !this.context.__meter) {
      const an = this.context.createAnalyser(); an.fftSize = 1024; this.context.__meter = an; orig.call(this, an);
      const buf = new Float32Array(1024); window.__peaks = [];
      setInterval(() => { an.getFloatTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v)); window.__peaks.push(m); }, 15);
    }
    return orig.call(this, dest, ...r);
  };
});
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:pond:season', JSON.stringify('summer')); localStorage.setItem('arcade:pond:flat', 'true'); });   // (drawn rings: real water's software WebGL in the test browser is too slow for a fast circle)
await page.goto(BASE + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
const ok = (c, m) => { assert.ok(c, m); console.log('ok', m); };
const P = (fn, a) => page.evaluate(fn, a);
const geo = await P(() => { const p = window.arcade.game.pond, b = p.water.getBoundingClientRect(), [W, H] = p.size(); return { left: b.left, top: b.top, W, H, open: p.openTop() }; });
const spot = async () => P(() => {          // open water: no koi, pad, frog or food near
  const p = window.arcade.game.pond, [W, H] = p.size(), top = p.openTop();
  for (let i = 0; i < 400; i++) {
    const x = W * (0.15 + Math.random() * 0.7), y = top + (H - top) * (0.15 + Math.random() * 0.7);
    if (!p.koiAt(x, y) && !p.padAt(x, y) && !p.frogAt(x, y) && !(p.atMoon && p.atMoon(x, y)) && !(p.turtleAt && p.turtleAt(x, y))) return [x, y];
  }
  return [W / 2, (top + H) / 2];
});
const tapAt = async ([x, y]) => { await page.mouse.click(geo.left + x, geo.top + y); };
const peaks = () => P(() => window.__peaks.splice(0));
const loudest = a => Math.max(0, ...a);
// what the pond's sound calls answered
await P(async () => {
  const { sound } = await import('/js/core/sound.js');
  window.__sound = sound; window.__calls = [];
  for (const k of ['tap', 'swipe', 'whirl', 'whirlEnd', 'koi', 'pad']) { const f = sound.water[k]; sound.water[k] = (...a) => { const r = f(...a); window.__calls.push([k, r]); return r; }; }
});

// a Score made in code (no recordings to fetch), so it plays at once
await tapAt(await spot()); await page.waitForTimeout(300);
const id = await P(() => { const s = window.__sound; for (const id of ['starfield', 'neon', 'cabinet']) { s.setScore(id); if (s.score === id) return id; } return ''; });
ok(!!id, 'a Score is playing in Klondike: ' + id);
await page.waitForFunction(() => window.__sound.playing); await page.waitForTimeout(1500);

// 1. a tap: a drop at once, and the note on the music's next eighth
await P(() => { window.__calls = []; });
await peaks(); await tapAt(await spot());
const beat = await P(() => window.__sound.beat);
const [, delay] = (await P(() => window.__calls)).find(c => c[0] === 'tap') || [];
ok(typeof delay === 'number', 'a tap on the water plays a note (sounds in ' + (delay ?? 0).toFixed(3) + ' s)');
ok(delay <= beat.eighth * 1.6 + 0.05, 'the note comes by the next eighth note (eighth = ' + beat.eighth.toFixed(3) + ' s)');
await page.waitForTimeout(500);
const heard = loudest(await peaks());
ok(heard > 0.02, 'the tap is heard (peak ' + heard.toFixed(3) + ')');
ok(await P(async () => { const p = window.arcade.game.pond, [W, H] = p.size(); p.glint(W / 2, H * 0.7, 0.1); await new Promise(r => setTimeout(r, 250)); const g = document.querySelector('.glint'); return (!!g && Number(g.style.opacity) > 0) || !!(p.real && p.real.blooms.length); }), 'a glint of light runs over the ring as the note sounds (or blooms in real water)');

// 2. a swipe and a whirlpool
await P(() => { window.__calls = []; });
const [sx, sy] = [geo.W * 0.2, (geo.open + geo.H) / 2];
await page.mouse.move(geo.left + sx, geo.top + sy); await page.mouse.down();
for (let i = 1; i <= 16; i++) { await page.mouse.move(geo.left + sx + i * geo.W * 0.035, geo.top + sy - i * 6); await page.waitForTimeout(16); }
await page.mouse.up();
const sw = (await P(() => window.__calls)).filter(c => c[0] === 'swipe').length;
ok(sw > 3, 'a swipe is heard as it goes (' + sw + ' calls)');
await P(() => { window.__calls = []; });
const [cx, cy] = [geo.W / 2, (geo.open + geo.H) / 2];
await P(() => { const p = window.arcade.game.pond, [W, H] = p.size(); p.lilies.forEach((q, i) => { q.ax = q.x = i % 2 ? W - 12 : 12; q.ay = q.y = H - 40 - i * 30; q.vx = q.vy = 0; }); });
await peaks();
await page.mouse.move(geo.left + cx + 55, geo.top + cy); await page.mouse.down();
for (let i = 1; i <= 16 * 6; i++) { const a = i / 16 * Math.PI * 2; await page.mouse.move(geo.left + cx + Math.cos(a) * 55, geo.top + cy + Math.sin(a) * 55); await page.waitForTimeout(9); }
await page.mouse.up();
const wc = await P(() => window.__calls), first = wc.findIndex(c => c[0] === 'whirl');
ok(first >= 0, 'a fast circle stirs a whirlpool');
// it swells with every loop added (Jack, 2026-12-12)
const sw2 = wc.filter(c => c[0] === 'whirl').map(c => c[1]);
ok(sw2[0] < 1.1 && sw2[sw2.length - 1] > sw2[0] + 0.3 && sw2.every((v, i) => !i || v >= sw2[i - 1]), 'its notes swell as loops are added (' + sw2[0].toFixed(2) + ' to ' + sw2[sw2.length - 1].toFixed(2) + ')');
// a fast circle's notes stay under the six-a-second cap, so none turn to the faint shimmer,
// and the swell reaches the notes themselves
ok(await P(async () => {
  const s = window.__sound, out = [];
  s.water.whirlEnd(); s.water.swipeEnd();
  for (let i = 0; i < 40; i++) { s.water.whirl(1.5 + i / 8); s.water.swipe(0.5, i % 2 ? 0.3 : 0.7, 900); const L = s.water.last; out.push(L.bell + L.music); await new Promise(r => setTimeout(r, 60)); }
  s.water.whirlEnd(); s.water.swipeEnd();
  const a = out.slice(4, 12), b = out.slice(-8), mean = x => x.reduce((p, q) => p + q, 0) / x.length;
  return Math.min(...out.slice(4)) > 0.3 && mean(b) > mean(a) * 1.4;
}), 'a fast circle: every note full (none turned to shimmer), louder with the loops');
ok(await P(() => { const s = window.__sound; s.water.whirlEnd(); return s.water.whirl(1.5) === 1 && s.water.whirl(5.5) > 1.7 && (s.water.whirlEnd(), true); }), 'from a swipe\'s loudness to about 1.8 times after four more loops, and back when the finger lifts');
// (Jack, 2026-12-12: the notes stopped once the circling became a whirlpool)
const on = wc.slice(first).filter(c => c[0] === 'swipe').length;
ok(on >= 10, 'the run of notes goes on while the whirlpool is stirred (' + on + ' calls after it formed)');
const pk = await peaks(), late = pk.slice(-Math.round(pk.length / 3)), early = pk.slice(Math.round(pk.length / 6), Math.round(pk.length / 3));
// (the meter hears the Score too, so the swell itself is checked on the notes, below)
ok(Math.max(0, ...late) > 0.02, 'and is heard to the end of the circling (peak ' + Math.max(0, ...late).toFixed(3) + ')');
await page.waitForTimeout(2500);

// 2b. left is the bell, right is the music's own instrument; top is high, bottom low;
// three octaves; a quick tap louder than a slow one
const play = (x, y, ms) => P(([x, y, ms]) => { const s = window.__sound; s.water.tap(x, y, ms); return s.water.last; }, [x, y, ms]);
await page.waitForTimeout(600);
const L = await play(0.05, 0.5, 100), R = await play(0.95, 0.5, 100), M = await play(0.5, 0.5, 100);
ok(L.bell > 0 && L.music === 0, 'the left of the pond plays the bell alone');
ok(R.music > 0 && R.bell === 0, "the right plays the music's own instrument alone");
ok(M.bell > 0 && M.music > 0, 'the middle blends the two');
await page.waitForTimeout(600);
const top = await play(0.2, 0.0, 100); await page.waitForTimeout(400); const bot = await play(0.2, 1.0, 100);
ok(top.note - bot.note >= 30, 'top to bottom spans about three octaves (' + bot.note + ' to ' + top.note + ')');
await page.waitForTimeout(600);
const quick = await play(0.2, 0.5, 80); await page.waitForTimeout(400); const slow = await play(0.2, 0.5, 450);
ok(quick.bell > slow.bell * 1.5, 'a quick tap is louder than a slow one');
await page.waitForTimeout(800);

// 3. a single instrument: no beat, so the note comes at once
await P(() => { window.__sound.setScore(''); window.__calls = []; });
await page.waitForTimeout(400);
await tapAt(await spot());
const solo = (await P(() => window.__calls)).find(c => c[0] === 'tap');
ok(solo && solo[1] != null && solo[1] < 0.02, 'with a single instrument the note comes at once');
await P(() => { window.__sound.setInstrument('flute'); window.__calls = []; });
await tapAt(await spot());
ok((await P(() => window.__calls)).some(c => c[0] === 'tap' && c[1] != null), 'a flute player hears the pond too (on the kalimba)');
await P(() => window.__sound.setInstrument('piano'));

// 4. Water at 0, then the sound Off: nothing
await P(() => { window.__sound.setWater(0); window.__calls = []; });
await page.waitForTimeout(1500); await peaks();
await tapAt(await spot()); await page.waitForTimeout(400);
ok((await P(() => window.__calls)).find(c => c[0] === 'tap')[1] === null, 'Pond at 0: no note');
await P(() => { window.__sound.setWater(70); window.__sound.setLevel('off'); window.__calls = []; });
await tapAt(await spot());
ok((await P(() => window.__calls)).find(c => c[0] === 'tap')[1] === null, 'sound Off: the pond is silent');
await P(() => window.__sound.setLevel('on'));

// (the Pond slider left Settings in the 2026-12-10 sorting; sound.setWater stays)

ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close();
