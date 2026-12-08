// Klondike's koi (js/games/pond.js), run for many simulated minutes with a card going home
// every few seconds: counts the frames where two koi overlap or a koi's body folds onto
// itself (Jack, 2026-12-08: "sometimes they overlap each other and fold in on themselves").
// Before the fix, 20 minutes had about 30 overlaps (up to 25 px deep) and 70 folds.
//   MIN=20 node tools/browser/koi.mjs
import { launch, phone, BASE } from './lib.mjs';
import assert from 'node:assert/strict';
const B = BASE, MIN = +(process.env.MIN || 20);
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(B + '#/klondike'); await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.pond);
const r = await page.evaluate(async MIN => {
  const P = window.arcade.game.pond; cancelAnimationFrame(P.raf); P.dead = true;  // drive it by hand
  const [W] = P.size(); const log = []; const kinds = {}; let under = 0, pushes = 0, out = 0, dist = 0, rest = 0; let t = 0, nextHome = 3, frames = 0, over = 0, fold = 0, overMax = 0, bendMax = 0, overRuns = 0, wasOver = false, foldRuns = 0, wasFold = false;
  const dt = 1 / 30, seed = { s: 7 };
  while (t < MIN * 60) {
    if (t >= nextHome) { P.visit(Math.random() * W); nextHome = t + 2 + Math.random() * 10; }
    for (const k of P.koi) k.step(dt, t); const before = P.koi.map(k => [k.x, k.y]); P.settle && P.settle(); const moved = P.koi.filter((k, i) => k.x !== before[i][0] || k.y !== before[i][1]); if (moved.length) { pushes++; const key = moved.map(k => k.mode).sort().join('+') + (moved.some(k => k.y < P.openTop() + 10) ? ' @top' : '') + (moved.some(k => k.x < k.L || k.x > W - k.L) ? ' @side' : ''); kinds[key] = (kinds[key] || 0) + 1; } for (const k of P.koi) { if (k.x < 0 || k.x > W) out++; if (k.y < P.openTop() - 30) under++; dist += k.v * dt; if (k.mode === 'rest') rest++; } for (const k of P.koi) k.draw();
    t += dt; frames++;
    const sp = P.koi.map(k => P.constructor.body(k));         // the pond's own body widths, from the last drawing
    let o = false, f = false;
    // koi well apart in depth may cross, one over the other (Jack, 2026-12-08: "Respect 3D
    // positions"): only koi at about the same depth must keep apart
    for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) if (Math.abs(P.koi[i].z - P.koi[j].z) <= 0.4) for (const a of sp[i]) for (const b of sp[j]) {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2]; if (d < 0) { o = true; overMax = Math.max(overMax, -d); }
    }
    for (const s of sp) {
      for (let a = 0; a < s.length; a++) for (let b = a + 5; b < s.length; b++) if (Math.hypot(s[a][0] - s[b][0], s[a][1] - s[b][1]) < (s[a][2] + s[b][2]) * 0.8) f = true;
      let tot = 0; for (let n = 1; n < s.length - 1; n++) { const a1 = Math.atan2(s[n][1] - s[n - 1][1], s[n][0] - s[n - 1][0]), a2 = Math.atan2(s[n + 1][1] - s[n][1], s[n + 1][0] - s[n][0]); let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; tot += Math.abs(d); }
      bendMax = Math.max(bendMax, tot);
    }
    if (o && over % 3000 === 0) log.push([+t.toFixed(1), P.koi.map(k => [k.kind, k.mode, Math.round(k.x), Math.round(k.y), Math.round(k.v)]), +overMax.toFixed(1)]);
    if (o) { over++; if (!wasOver) overRuns++; } if (f) { fold++; if (!wasFold) foldRuns++; } wasOver = o; wasFold = f;
  }
  return { minutes: MIN, frames, overlapFrames: over, overlapEvents: overRuns, deepestOverlapPx: +overMax.toFixed(1), foldFrames: fold, foldEvents: foldRuns, mostBendDeg: Math.round(bendMax * 180 / Math.PI), kinds, pushFrames: pushes, outFrames: out, underCards: under, swumPxPerKoiPerMin: Math.round(dist / 3 / MIN), restShare: +(rest / frames / 3).toFixed(2) };
}, MIN);
delete r.kinds; delete r.log;
console.log('  ' + JSON.stringify(r));
assert.equal(r.foldFrames, 0, 'a koi folded onto itself');
assert.ok(r.deepestOverlapPx < 2, `two koi overlapped by ${r.deepestOverlapPx} px`);
console.log(errors.join('\n') || 'no console errors');
await browser.close();
