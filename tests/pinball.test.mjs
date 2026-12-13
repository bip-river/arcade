// Orrery's rules: the table, the charts, launching, flippers, lighting stars, ball save,
// draining, tilt, and that a robot on the flippers can finish a chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/games/pinballrules.js';

const DT = 1 / 60 * P.FEEL.speed;
const run = (S, steps, keys = () => [false, false]) => { const out = []; for (let i = 0; i < steps && !S.over; i++) out.push(...P.tick(S, DT, keys(S))); return out; };

test('a chart is the same every time, with stars clear of the parts', () => {
  const a = P.makeChart(3), b = P.makeChart(3);
  assert.deepEqual(a.panes.map(q => [q.x, q.y]), b.panes.map(q => [q.x, q.y]));
  assert.ok(a.panes.length >= 45, 'enough stars: ' + a.panes.length);
  for (const q of a.panes) { assert.ok(P.inField(q.x, q.y)); assert.ok(!P.blocked(q.x, q.y)); }
  assert.equal(new Set(a.sections.map(s => s.name)).size, a.sections.length, 'names differ');
  for (const s of a.sections) {
    // a figure's lines join all its stars
    const seen = new Set([s.panes[0]]);
    for (let grow = true; grow;) { grow = false; for (const [x, y] of s.lines) if (seen.has(x) !== seen.has(y)) { seen.add(x); seen.add(y); grow = true; } }
    assert.equal(seen.size, s.panes.length, s.name + ' is joined up');
  }
});

test('a new game waits in the lane, and letting go launches', () => {
  const S = P.newGame(7);
  assert.ok(S.wait);
  run(S, 30);
  assert.ok(S.balls[0].x > P.LANE && S.balls[0].y > P.LANE_FLOOR - 0.065, 'the ball rests in the lane');
  const ev = P.launch(S, 0.6);
  assert.ok(ev.some(e => e.type === 'plunge'));
  assert.ok(!S.wait && S.balls[0].vy < 0);
  run(S, 90);
  assert.ok(S.balls[0].x < P.LANE, 'the ball comes round onto the table');
});

test('a skill shot needs the gold band, which drifts while the ball waits', () => {
  const S = P.newGame(8);
  const hit = P.launch(S, P.skillAt(S));
  assert.ok(hit.some(e => e.type === 'skill'));
  const T = P.newGame(8);
  assert.ok(!P.launch(T, P.skillAt(T) > 0.5 ? 0 : 1).some(e => e.type === 'skill'));
  // the band moves: a pull held where it was a moment ago misses
  const U = P.newGame(8), was = P.skillAt(U);
  for (let i = 0; i < 39; i++) P.tick(U, 1 / 60);   // about a quarter of its swing
  assert.ok(Math.abs(P.skillAt(U) - was) > P.SKILL_BAND / 2, 'the band has moved on');
  assert.ok(!P.launch(U, was).some(e => e.type === 'skill'), 'so the old spot misses');
});

test('the lit landing: the strength that brings the ball down through it pays and lights stars there', () => {
  const hits = [], misses = [];
  for (const seed of [3, 8, 21, 40, 77]) {
    const S = P.newGame(seed, 1), A = S.aim; S.parts = ['moons'];   // before the windows arrive
    assert.ok(A && A.state === 'lit' && A.x > 0.1 && A.x < 0.74, 'each ball lights a spot across the top');
    P.launch(S, (0.74 - A.x) / 1.55);
    let ev = []; for (let t = 0; t < 3.2; t += DT) ev.push(...P.tick(S, DT, [false, false]));
    (ev.some(e => e.type === 'aimshot') ? hits : misses).push(seed);
    const T = P.newGame(seed, 1); T.parts = ['moons'];
    P.launch(T, Math.min(1, (0.74 - T.aim.x) / 1.55 + 0.12));
    ev = []; for (let t = 0; t < 3.2; t += DT) ev.push(...P.tick(T, DT, [false, false]));
    assert.ok(!ev.some(e => e.type === 'aimshot'), 'a pull well off the mark misses it');
    assert.equal(T.aim.state, 'missed');
  }
  assert.deepEqual(misses, [], 'the measured strength finds it every time');
});

// ---------- the three windows (top lanes) ----------
const lanePass = (S, i, down = true) => { const b = S.balls[0], x = P.LANES.x0 + (i + 0.5) * P.LANES.w; S.wait = false;
  Object.assign(b, { on: 'table', x, y: down ? P.LANES.mid - 0.03 : P.LANES.mid + 0.03, vx: 0, vy: down ? 0.6 : -1.2 }); b.lly = null; const out = []; for (let k = 0; k < 12; k++) out.push(...P.tick(S, 1 / 240)); return out; };
test('the windows: a ball through a dark window lights it; all three ring, go dark and pay', () => {
  const S = P.newGame(9, 12); S.nextComet = 1e9; S.aim.state = 'missed';
  let ev = lanePass(S, 0);
  assert.ok(ev.some(e => e.type === 'lane' && e.i === 0 && e.lit), 'lit');
  assert.deepEqual(S.lanes.map(Boolean), [true]);
  ev = lanePass(S, 0, false);
  assert.ok(ev.some(e => e.type === 'lane' && !e.lit), 'a lit window, rolled through again, stays lit');
  lanePass(S, 1);
  const lit0 = Object.keys(S.lit).length;
  ev = lanePass(S, 2);
  const set = ev.find(e => e.type === 'lanes');
  assert.ok(set, 'a full set'); assert.equal(set.x, 2, 'bonus ×2 this ball');
  assert.ok(ev.some(e => e.type === 'lanestar') && Object.keys(S.lit).length > lit0, 'and a star lit');
  assert.deepEqual(S.lanes, [], 'the windows go dark');
  assert.equal(S.tally.lanes, 1);
});
test('the windows: a flipper press moves the lit windows; a held flipper does not', () => {
  const S = P.newGame(9, 12); S.wait = false; S.lanes = [true, false, false];
  P.tick(S, 1 / 60, [false, true]);
  assert.deepEqual(S.lanes, [false, true, false], 'right flipper: one place right');
  P.tick(S, 1 / 60, [false, true]);
  assert.deepEqual(S.lanes, [false, true, false], 'held: no more');
  P.tick(S, 1 / 60, [false, false]); P.tick(S, 1 / 60, [true, false]);
  assert.deepEqual(S.lanes, [true, false, false], 'left flipper: one place left');
  P.tick(S, 1 / 60, [false, false]); P.tick(S, 1 / 60, [true, false]);
  assert.deepEqual(S.lanes, [false, false, true], 'round the end');
});
test('the windows: lit windows stay lit to the next ball; before chart 3 there are none', () => {
  const S = P.newGame(9, 12); S.lanes = [true, false, true];
  P.newBall(S); assert.deepEqual(S.lanes, [true, false, true]);
  const T = P.newGame(9, 1); T.parts = ['moons']; T.nextComet = 1e9; T.aim.state = 'missed';
  assert.ok(!lanePass(T, 1).some(e => e.type === 'lane'), 'no windows yet');
});
test('the windows take the plunger’s lit landing: the right pull drops through the lit window', () => {
  // measured: a pull of about .15 comes down through the right window, .21 the middle, .27 the left
  const want = [0.27, 0.21, 0.15];
  for (let k = 0; k < 3; k++) {
    const S = P.newGame(4, 12); S.nextComet = 1e9; S.aim.lane = k; S.lanes = [];
    P.launch(S, want[k]);
    const ev = []; for (let t = 0; t < 3.2 && S.aim.state === 'flying'; t += DT) ev.push(...P.tick(S, DT, [false, false]));
    const hit = ev.find(e => e.type === 'aimshot');
    assert.ok(hit && hit.lane === k, `window ${k}`);
    assert.ok(S.lanes[k], 'and the window lights');
    const T = P.newGame(4, 12); T.nextComet = 1e9; T.aim.lane = k;
    P.launch(T, want[(k + 1) % 3]);
    for (let t = 0; t < 3.2 && T.aim.state === 'flying'; t += DT) P.tick(T, DT, [false, false]);
    assert.equal(T.aim.state, 'missed', 'another window’s pull misses it');
  }
});

test('a flipper sends a ball coming down back up the table', () => {
  const S = P.newGame(5); S.wait = false;
  const b = S.balls[0]; b.x = 0.37; b.y = 1.5;
  let top = 9, flipAt = -1;
  for (let i = 0; i < 300 && S.balls.includes(b); i++) {
    if (flipAt < 0 && b.y > 1.66) flipAt = i;
    P.tick(S, DT, [flipAt >= 0 && i - flipAt < 25, false]);
    if (flipAt >= 0) top = Math.min(top, b.y);
  }
  assert.ok(top < 0.6, 'reached ' + top);
});

test('a ball lost early is saved; a late one costs a ball; the third ends the game', () => {
  const S = P.newGame(9);
  P.launch(S, 0.5);
  Object.assign(S.balls[0], { x: 0.46, y: 2.09, vx: 0, vy: 1, on: "table" });
  assert.ok(run(S, 1).some(e => e.type === 'saved'));
  assert.equal(S.ball, 1);
  P.launch(S, 0.5); S.saveUntil = 0;
  Object.assign(S.balls[0], { x: 0.46, y: 2.09, vx: 0, vy: 1 });
  assert.ok(run(S, 1).some(e => e.type === 'drain'));
  assert.equal(S.ball, 2);
  S.ball = 3; P.launch(S, 0.5); S.saveUntil = 0; Object.assign(S.balls[0], { x: 0.46, y: 2.09, vx: 0, vy: 1 });
  assert.ok(run(S, 1).some(e => e.type === 'over'));
  assert.ok(S.over);
});

test('any ball lights the stars it passes: a charged one in its part\'s color, wider', () => {
  const S = P.newGame(11); S.wait = false;
  const C = P.chartOf(S.win), q = C.panes[10], b = S.balls[0];
  Object.assign(b, { x: q.x, y: q.y, vx: 0, vy: 0, charge: 0 });
  assert.ok(run(S, 1).some(e => e.type === 'star' && e.i === 10));
  assert.equal(S.lit[10], C.sections[q.sec].col);
  const r = C.panes[20];
  Object.assign(b, { x: r.x + P.NEAR * 1.3, y: r.y, vx: 0, vy: 0, charge: 0 });
  run(S, 1);
  assert.equal(S.lit[20], undefined, 'an uncharged ball must pass within its reach');
  Object.assign(b, { x: r.x + P.NEAR * 1.3, y: r.y, vx: 0, vy: 0, charge: 1, col: 2 });
  run(S, 1);
  assert.equal(S.lit[20], 2);
});

test('every star sits where the ball goes, and a run of them lies along the ramp', () => {
  for (let n = 1; n <= 12; n++) {
    const C = P.chartOf(n);
    assert.ok(C.panes.length >= 32 && C.panes.length <= 72, 'chart ' + n + ' size ' + C.panes.length);
    assert.ok(C.panes.filter(q => q.aim).length >= 4, 'aimed stars in chart ' + n);
    assert.ok(C.sections.length >= 3, 'figures in chart ' + n);
    for (const q of C.panes) if (!q.aim) assert.ok(P.density(q.x, q.y) >= 4, `chart ${n} star at ${q.x.toFixed(2)},${q.y.toFixed(2)}`);
  }
});

test('the kickback throws a ball back up once, and the drop-target bank relights it', () => {
  const S = P.newGame(13); P.launch(S, 0.5); run(S, 2); S.saveUntil = 0;
  Object.assign(S.balls[0], { x: 0.065, y: 1.72, vx: 0, vy: 1.5, on: 'table' });
  assert.ok(run(S, 10).some(e => e.type === 'kickback'));
  assert.equal(S.kick, false);
  S.targets = [false, false, true];
  Object.assign(S.balls[0], { x: P.TARGETS[2].x - 0.03, y: (P.TARGETS[2].y1 + P.TARGETS[2].y2) / 2, vx: 1.5, vy: 0, on: 'table', charge: 0 });
  const ev = run(S, 10);
  assert.ok(ev.some(e => e.type === 'bank') && ev.some(e => e.type === 'kicklit'));
  assert.equal(S.kick, true);
});

test('three nudges in five seconds tilt the table', () => {
  const S = P.newGame(12); P.launch(S, 0.5);
  run(S, 20);
  P.nudge(S); run(S, 5);
  assert.ok(P.nudge(S).some(e => e.warn));
  run(S, 5);
  assert.ok(P.nudge(S).some(e => e.type === 'tilt'));
  assert.ok(S.tilt);
});

test('a robot on the flippers lights most of a chart', () => {
  let lit = 0;
  for (const seed of [3, 4]) {
    const S = P.newGame(seed * 101, seed);
    for (let i = 0; i < 60 * 60 * 4 && !S.over; i++) { if (S.wait) P.launch(S, 0.3 + P.rand(S) * 0.6); P.tick(S, DT, P.autoKeys(S)); }
    lit += P.progress(S);
  }
  assert.ok(lit / 2 > 0.5, 'lit ' + (lit / 2).toFixed(2));
});

// a ball dropped on the sun, and one tick
const toSun = S => { const b = S.balls[0]; S.wait = false; Object.assign(b, { on: 'table', x: P.SUN.x, y: P.SUN.y, vx: 0.01, vy: 0, sunCool: 0 }); return P.tick(S, 1 / 60); };
// count one mission step done, by its own event
const doStep = (S, out) => { const on = S.ms.on, st = on.steps[on.k], I = P._inner;
  for (let k = 0; k < st.need; k++) {
    if (st.ev === 'star') { const C = P.chartOf(S.win), i = (st.kind === 'fig' ? C.sections[on.sec].panes : C.panes.map((_, j) => j)).find(j => S.lit[j] == null && !(st.kind !== 'fig' && false)); S.lit[i] = 3; I.mission(S, 'star', st.kind === 'fig' ? on.sec : C.panes[i].sec, out); }
    else if (st.ev === 'spin') { I.mission(S, 'spin', st.need, out); break; }
    else I.mission(S, st.ev, 0, out);
  } };

test('shoot the sun to start a mission: the story of one of the chart’s figures, in steps', () => {
  const S = P.newGame(11, 2); S.nextComet = 1e9;
  assert.ok(S.ms.sun && P.offering(S) >= 0, 'the sun is lit at the start');
  const ev = toSun(S);
  assert.ok(ev.some(e => e.type === 'sun') && ev.some(e => e.type === 'mstart'));
  const on = S.ms.on, C = P.chartOf(S.win);
  assert.equal(on.steps.length, 3, 'three steps in the first round');
  assert.equal(on.steps[0].kind, 'fig'); assert.match(on.steps[0].text, new RegExp(C.sections[on.sec].figure));
  assert.equal(S.balls[0].on, 'sun', 'the sun holds the ball a moment');
  run(S, Math.ceil(1.2 / DT));
  assert.equal(S.balls[0].on, 'table', 'then sends it back');
  const out = [];
  P._inner.mission(S, 'loop', 0, out);
  assert.equal(S.ms.on.k, 0, 'other shots do not count');
  doStep(S, out);
  assert.equal(S.ms.on.k, 1); assert.ok(out.some(e => e.type === 'mnext'));
});

test('no clock: a mission waits across balls; finished fast it pays a speed bonus, the sun’s grace and goes dark', () => {
  const S = P.newGame(12, 2); S.nextComet = 1e9;
  toSun(S);
  S.t += 500; P.tick(S, 1 / 60);
  assert.ok(S.ms.on, 'still waiting');
  const out = [];
  while (S.ms.on) doStep(S, out);
  const d = out.find(e => e.type === 'mdone');
  assert.ok(d && d.speed === 0, 'slow: no speed bonus');
  assert.ok(out.some(e => e.type === 'grace') && S.saveUntil >= S.t + P.GRACE - 0.01, 'the ball save relit');
  assert.ok(!S.ms.sun && P.offering(S) === -1, 'the sun goes dark');
  const T = P.newGame(13, 2); T.nextComet = 1e9; toSun(T); const o2 = [];
  while (T.ms.on) doStep(T, o2);
  assert.ok(o2.find(e => e.type === 'mdone').speed > 0, 'fast: a speed bonus');
});

test('the sun relights after a dozen stars, or on a timer when the chart runs short', () => {
  const S = P.newGame(14, 2); S.nextComet = 1e9; S.wait = false;
  toSun(S); while (S.ms.on) doStep(S, []);
  const C = P.chartOf(S.win), dark = () => C.panes.map((_, i) => i).filter(i => S.lit[i] == null);
  const I = P._inner;
  for (let k = 0; k < P.RELIGHT.stars - 1; k++) { const i = dark()[0], q = C.panes[i]; onStar(S, i); P.tick(S, 0.0001); }
  assert.ok(!S.ms.sun, 'not yet');
  let ev = []; for (let k = 0; k < 3 && !S.ms.sun; k++) { const i = dark()[0]; onStar(S, i); ev.push(...P.tick(S, 0.0001)); }
  assert.ok(S.ms.sun && ev.some(e => e.type === 'sunlit'), 'a dozen stars light the sun');
  // late in a chart: a timer instead
  const T = P.newGame(15, 2); T.nextComet = 1e9; T.wait = false; toSun(T); while (T.ms.on) doStep(T, []);
  const CT = P.chartOf(T.win); CT.goalStars.slice(3).forEach(i => { T.lit[i] = 3; });
  T.balls[0].on = 'table'; Object.assign(T.balls[0], { x: 0.5, y: 1.9, vx: 0, vy: 0 });
  T.t += P.RELIGHT.secs + 1; P.tick(T, 1 / 60);
  assert.ok(T.ms.sun, 'relit by the timer');
});

test('three missions light the Grand Alignment; the sun starts it; the next round adds a step', () => {
  const S = P.newGame(16, 2); S.nextComet = 1e9;
  const out = [];
  for (let m = 0; m < P.MISSIONS_TO_ALIGN; m++) { S.ms.sun = true; S.hurry = null; S.comet = null; S.shower = null; S.calm.until = 0; toSun(S); assert.ok(S.ms.on, `mission ${m}`); while (S.ms.on) doStep(S, out); S.balls = [S.balls[0]]; S.balls[0].on = 'table'; }
  assert.equal(S.align, 'lit'); assert.ok(out.some(e => e.type === 'alignlit'));
  const used = new Set(out.filter(e => e.type === 'mdone').map(e => e.sec));
  assert.equal(used.size, Math.min(3, P.chartOf(S.win).sections.length), 'each figure tells its own');
  const ev = toSun(S);
  assert.ok(ev.some(e => e.type === 'align'));
  assert.equal(S.align, 'on'); assert.ok(S.balls.length >= 3);
  P._inner.mission(S, 'bumper', 0, []);
  S.t = S.alignUntil + 0.01;
  assert.ok(run(S, 1).some(e => e.type === 'alignend'));
  assert.equal(S.align, 'off'); assert.equal(S.ms.round, 1);
  S.ms.sun = true; S.comet = null; S.shower = null; S.hurry = null; S.calm.until = 0;
  S.balls = [S.balls[0]]; toSun(S);
  assert.equal(S.ms.on.steps.length, 4, 'round two: four steps');
});

test('a mission carries on to the next chart; its figure step becomes stars there', () => {
  const S = P.newGame(17, 2); S.nextComet = 1e9;
  toSun(S);
  P.nextWindow(S);
  assert.ok(S.ms.on); assert.equal(S.ms.on.steps[0].kind, 'stars');
});

test('a step for a part not yet on the table gives way to one that is', () => {
  const S = P.newGame(18, 2);
  const C = P.chartOf(2), K = { Sailboat: 'moons', Kite: 'spinner' };
  S.parts = [];
  for (let sec = 0; sec < C.sections.length; sec++) for (const st of P.storyOf({ ...S, ms: { ...S.ms, round: 1 } }, sec).steps) assert.ok(!['moons', 'spinner'].includes(st.kind));
});

test('starlight: a skill shot lets every star light from twice as far for a while', () => {
  const S = P.newGame(19, 1);
  const ev = P.launch(S, P.skillAt(S));
  assert.ok(ev.some(e => e.type === 'starlight'));
  const b = S.balls[0], r1 = P.reach(S, b); S.t = S.starlight + 0.1;
  assert.ok(Math.abs(r1 / P.reach(S, b) - P.STARLIGHT.x) < 1e-9);
});

test('the bonus count: a drained ball tallies its stars, figures and missions; none on a tilt', () => {
  const S = P.newGame(20, 1); P.launch(S, 0.6); S.saveUntil = 0;
  S.tally = { stars: 10, figs: 2, missions: 1 };
  Object.assign(S.balls[0], { on: 'table', x: 0.5, y: 2.1, vx: 0, vy: 1 });
  const score = S.score, e = P.tick(S, 1 / 60).find(x => x.type === 'bonus');
  assert.equal(e.x, 2); assert.equal(e.pts, (10 * P.BONUS.star + 2 * P.BONUS.fig + P.BONUS.mission) * 2);
  assert.ok(S.score >= score + e.pts);
  P.launch(S, 0.6); S.saveUntil = 0; S.tally = { stars: 10, figs: 0, missions: 0 }; S.tilt = 1;
  Object.assign(S.balls[0], { on: 'table', x: 0.5, y: 2.1, vx: 0, vy: 1 });
  assert.equal(P.tick(S, 1 / 60).find(x => x.type === 'bonus').pts, 0);
});

test('during the alignment stars light gold and are worth more', () => {
  const S = P.newGame(14); S.wait = false;
  P._inner.startAlign(S, []);
  const C = P.chartOf(S.win), i = 5, q = C.panes[i];
  const b = S.balls[0]; Object.assign(b, { x: q.x, y: q.y, vx: 0.01, vy: 0, on: 'table' });
  const before = S.score;
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.type === 'star' && e.i === i), 'the star lit');
  assert.equal(S.lit[i], 0, 'in gold');
  assert.ok(S.score - before >= P.POINTS.pane * 3);
});

test('the planets turn on the orrery', () => {
  const S = P.newGame(15); S.wait = false;
  const a = P.planetAt(S, 0);
  run(S, 120);
  const b = P.planetAt(S, 0);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.001);
  assert.ok(Math.abs(Math.hypot(b.x - P.SUN.x, b.y - P.SUN.y) - P.ARMS[0].r) < 1e-9, 'on its arm');
});

test('charts differ: each of the first five is a different kind, and no kind comes twice running', () => {
  const kinds = [1, 2, 3, 4, 5].map(n => P.chartOf(n).kind);
  assert.equal(new Set(kinds).size, 5);
  for (let n = 2; n <= 40; n++) assert.notEqual(P.kindOf(n), P.kindOf(n - 1));
  const names = P.chartOf(2).sections.map(s => s.figure);
  assert.equal(new Set(names).size, names.length, 'no figure twice in a chart');
});

test('lighting every star finishes the chart once, loose stars included', () => {
  const S = P.newGame(21); S.wait = false;
  const C = P.chartOf(S.win), out = [];
  C.panes.forEach((q, i) => { if (i) S.lit[i] = 3; });
  const b = S.balls[0]; Object.assign(b, { x: C.panes[0].x, y: C.panes[0].y, vx: 0.01, vy: 0, on: 'table' });
  const ev = run(S, 1);
  assert.equal(ev.filter(e => e.type === 'chart').length, 1);
  assert.ok(ev.some(e => e.type === 'extra'), 'a finished chart earns a ball');
  assert.equal(P.ballsOf(S), P.BALLS + 1);
  assert.equal(run(S, 2).filter(e => e.type === 'chart').length, 0);
  P.nextWindow(S);
  assert.equal(S.charted, false);
});

test('old charts stay as they were, for pictures kept before', () => {
  const C = P.chartOf(3, 1);
  assert.equal(C.panes.length, P.STARS);
  assert.notEqual(C.v, 2);
});

test('an earned ball is played before the game ends, up to the most a game allows', () => {
  const S = P.newGame(22); S.extra = 1; S.ball = 3;
  P.launch(S, 0.5); S.saveUntil = 0; Object.assign(S.balls[0], { x: 0.46, y: 2.09, vx: 0, vy: 1 });
  run(S, 1);
  assert.ok(!S.over); assert.equal(S.ball, 4);
  S.extra = P.EXTRA_MAX;
  const C = P.chartOf(S.win); C.panes.forEach((q, i) => { if (i) S.lit[i] = 3; });
  Object.assign(S.balls[0], { x: C.panes[0].x, y: C.panes[0].y, vx: 0.01, vy: 0, on: 'table' }); S.wait = false;
  assert.ok(!run(S, 1).some(e => e.type === 'extra'));
});

// A ball placed on star i, at rest, for one tick of lighting.
const onStar = (S, i) => { const C = P.chartOf(S.win), q = C.panes[i]; S.wait = false; Object.assign(S.balls[0], { x: q.x, y: q.y, vx: 0.001, vy: 0, on: 'table', charge: 0 }); };
const chartWith = (tw, from = 2) => { for (let n = from; n < 60; n++) if (P.chartOf(n).twist === tw) return n; };

test('twists arrive one at a time, from the chart that brings them', async () => {
  const { partAt } = await import('../js/games/pinballsky.js');
  const at = partAt('twists');
  for (let n = 1; n < at; n++) assert.equal(P.twistOf(n), null, `chart ${n}`);
  assert.deepEqual([0, 1, 2, 3, 4].map(d => P.twistOf(at + d)), ['variable', 'double', 'order', 'nova', 'turn']);
  for (let n = at + 6; n < 60; n++) assert.notEqual(P.twistOf(n), P.twistOf(n - 1));
});

test('a pulsing star lights only while it is bright', () => {
  const S = P.newGame(31, chartWith('variable')), C = P.chartOf(S.win);
  const i = C.panes.findIndex(q => q.vary);
  onStar(S, i);
  const q = C.panes[i];
  // find a dim moment, then a bright one
  let t = 0; while (P.varOn(q, t)) t += 0.05;
  S.t = t; S.balls[0].y = q.y; P.tick(S, 0.0001); // tiny step keeps the ball in place
  assert.equal(S.lit[i], undefined, 'dim: not lit');
  while (!P.varOn(q, t)) t += 0.05;
  S.t = t + 0.05; Object.assign(S.balls[0], { x: q.x, y: q.y, vx: 0.001, vy: 0 }); P.tick(S, 0.0001);
  assert.notEqual(S.lit[i], undefined, 'bright: lit');
});

test('a double star needs two passes', () => {
  const S = P.newGame(32, chartWith('double')), C = P.chartOf(S.win);
  const i = C.panes.findIndex(q => q.dbl);
  onStar(S, i); P.tick(S, 0.0001);
  assert.equal(S.lit[i], undefined); assert.ok(S.half[i] != null);
  S.t += 1; onStar(S, i); P.tick(S, 0.0001);
  assert.notEqual(S.lit[i], undefined);
});

test('join the dots: a figure lights only in order', () => {
  const S = P.newGame(33, chartWith('order')), C = P.chartOf(S.win);
  const sec = C.sections.find(x => x.seq);
  onStar(S, sec.seq[1]); P.tick(S, 0.0001);
  assert.equal(S.lit[sec.seq[1]], undefined, 'second before first does nothing');
  onStar(S, sec.seq[0]); P.tick(S, 0.0001);
  assert.notEqual(S.lit[sec.seq[0]], undefined);
});

test('the nova lights the stars around it', () => {
  let n = chartWith('nova'); while (!P.chartOf(n).panes.some(q => q.nova)) n = chartWith('nova', n + 1);   // a chart with no star free of figures has no nova
  const S = P.newGame(34, n), C = P.chartOf(S.win);
  const i = C.panes.findIndex(q => q.nova);
  onStar(S, i);
  const ev = P.tick(S, 0.0001);
  assert.ok(ev.some(e => e.type === 'nova'));
  assert.ok(ev.filter(e => e.type === 'star').length >= 3, 'neighbors lit');
});

test('on a turning sky, a star is found where it has turned to', () => {
  const S = P.newGame(35, chartWith('turn')), C = P.chartOf(S.win);
  let t = 0; while (Math.abs(P.chartAngle(C, t)) < 0.25) t += 0.1;
  const a = P.chartAngle(C, t), i = C.panes.findIndex(q => Math.hypot(q.x - P.SUN.x, q.y - P.SUN.y) > 0.3 && !q.aim), q = C.panes[i];
  S.t = t;
  onStar(S, i); P.tick(S, 0.0001);
  assert.equal(S.lit[i], undefined, 'not where it was');
  const dx = q.x - P.SUN.x, dy = q.y - P.SUN.y, c = Math.cos(a), s = Math.sin(a);
  S.t = t; Object.assign(S.balls[0], { x: P.SUN.x + dx * c - dy * s, y: P.SUN.y + dx * s + dy * c, vx: 0.001, vy: 0 });
  P.tick(S, 0.0001);
  assert.notEqual(S.lit[i], undefined, 'lit where it turned to');
});

test('the voyage comes in legs of four, each with its own planets; a later lap asks more', () => {
  assert.equal(P.chartOf(4).leg.name, 'The Harbor');
  assert.equal(P.chartOf(5).leg.name, 'Open Sea');
  assert.notDeepEqual(P.missionsOf({ win: 1 }).map(m => m.name), P.missionsOf({ win: 5 }).map(m => m.name));
  const lap2 = P.chartOf(17).leg;
  assert.match(lap2.name, /Harbor II/);
  assert.ok(P.missionsOf({ win: 17 })[0].need > P.missionsOf({ win: 1 })[0].need);
});

test('the third chart of a leg asks for something else, and meeting it finishes the chart', () => {
  assert.equal(P.chartOf(3).goal.type, 'all', 'not before the voyage brings special goals');
  const figs = P.chartOf(19), gold = P.chartOf(15);
  assert.equal(figs.goal.type, 'figures'); assert.equal(figs.goal.secs.length, 3);
  assert.equal(gold.goal.type, 'gold'); assert.equal(gold.goalStars.length, 10);
  const S = P.newGame(42, 15), C = P.chartOf(15);
  C.goalStars.slice(1).forEach(i => { S.lit[i] = 3; });
  const i = C.goalStars[0], q = C.panes[i];
  S.wait = false; Object.assign(S.balls[0], { x: q.x, y: q.y, vx: 0.001, vy: 0, on: 'table', charge: 0 });
  let ev = [];
  for (let k = 0; k < 4 && !ev.some(e => e.type === 'chart'); k++) { S.t += 1; Object.assign(S.balls[0], { x: q.x, y: q.y, vx: 0.001, vy: 0 }); ev = P.tick(S, 0.0001); }
  assert.ok(ev.some(e => e.type === 'chart'), 'gold stars lit: chart done');
  assert.ok(Object.keys(S.lit).length < C.panes.length);
});

test('every figure knows how it comes alive, and its stars remember their place in it', async () => {
  const { FIGURES } = await import('../js/games/pinballsky.js');
  for (const F of FIGURES) assert.ok(['fly', 'hop', 'sway', 'spin', 'glow'].includes(F.move), F.name);
  for (let n = 1; n <= 12; n++) {
    const C = P.makeChart(n);
    for (const s of C.sections) {
      assert.ok(s.move, `chart ${n} ${s.name}`);
      for (const i of s.panes) assert.ok(Array.isArray(C.panes[i].tp), `chart ${n} ${s.name} star ${i}`);
    }
  }
});

test('a comet caught lights the stars along its tail; a shower lights stars as they fall', () => {
  const S = P.newGame(7, 1); P.launch(S, 0.6);
  for (let i = 0; i < 30; i++) P.tick(S, 1 / 60);
  const C = P.chartOf(S.win), before = Object.keys(S.lit).length, score = S.score;
  S.comet = { t0: S.t - 4, x0: -0.05, x1: 0.86, y0: 0.2, y1: 0.7 };
  const h = P.cometAt(S.comet, S.t + 1 / 60);
  const b = S.balls[0]; b.on = 'table'; b.x = h.x; b.y = h.y; b.vx = 0; b.vy = 0;
  const out = P.tick(S, 1 / 60);
  const ev = out.find(e => e.type === 'comet');
  assert.ok(ev, 'caught');
  assert.ok(!S.comet && S.score >= score + P.COMET.points, 'scored');
  assert.equal(Object.keys(S.lit).length - before, ev.n);
  // a shower: a dark star lit within a couple of seconds
  S.shower = { until: S.t + 5, next: S.t, aim: null };
  const lit0 = Object.keys(S.lit).length; let met = 0;
  for (let i = 0; i < 150 && !S.over; i++) { if (S.wait) P.launch(S, 0.6); met += P.tick(S, 1 / 60).filter(e => e.type === 'meteor').length; }
  assert.ok(met >= 1 && Object.keys(S.lit).length > lit0, 'a falling star lit');
  assert.ok(C.panes.length > 0);
});

test('the ramp holds two balls, and the third climb sets off multiball with all three', () => {
  for (const look of [P.RAMP_V1, { ...P.RAMP_LOOK }]) {
    const keep = { ...P.RAMP_LOOK }; P.setRampLook(look);
    const S = P.newGame(11, 1); P.launch(S, 0.6);
    const at = P.RAMP_LOOK.hold === 'crest' ? P.RAMP.top : P.RAMP.total;
    const climb = () => { const b = S.balls[0]; b.on = 'ramp'; b.s = at - 1e-4; b.v = 1; const ev = []; for (let i = 0; i < 40 && !ev.some(e => e.type === 'lock' || e.type === 'multi'); i++) ev.push(...P.tick(S, 1 / 60)); return ev; };
    let ev = climb();
    assert.ok(ev.some(e => e.type === 'lock' && e.n === 1) && S.locked === 1 && S.wait, 'first ball held, a new one in the lane');
    assert.ok(ev.some(e => e.type === 'climb'), 'a held ride still counts as a made ramp');
    P.launch(S, 0.6); ev = climb();
    assert.ok(ev.some(e => e.type === 'lit') && S.locked === 2 && S.multi === 'lit', 'two held lights multiball');
    P.launch(S, 0.6); ev = climb();
    assert.ok(ev.some(e => e.type === 'multi') && S.balls.length === 3 && S.locked === 0, 'multiball');
    assert.equal(S.ball, 1, 'held balls cost nothing');
    P.setRampLook(keep);
  }
});

test('the ramp refined: a funnel mouth, a glide in, a cradle that lets its balls roll out down the ramp', () => {
  // the funnel narrows to the track: wide at its foot, the ramp's own width at its top
  const [a, b] = P.mouthAt(1.0), [c, d] = P.mouthAt(P.RAMP.mouth.top);
  assert.ok(b - a > 0.11 && d - c < 0.05, `foot ${b - a}, top ${d - c}`);
  // a ball coming in off the middle is taken up where it is and eased onto the line, no jump
  const S = P.newGame(21, 1); P.launch(S, 0.6);
  const ball = S.balls[0]; Object.assign(ball, { on: 'table', x: 0.19, y: 0.96, vx: 0, vy: -3 });
  let last = { x: ball.x, y: ball.y }, jump = 0;
  for (let i = 0; i < 15; i++) { P.tick(S, 1 / 60); jump = Math.max(jump, Math.hypot(ball.x - last.x, ball.y - last.y)); last = { x: ball.x, y: ball.y }; }
  assert.equal(ball.on, 'ramp'); assert.ok(jump < 0.08, `largest step ${jump}`);
  // the ramp ends in the middle of the right inlane, between the slingshot and the post
  const end = P.onRamp(P.RAMP.total);
  assert.ok(end.x > P.SLINGS[1][0][0] + P.R && end.x < P.OUT_R - P.R, `end at ${end.x}`);
  // the cradle's balls roll out over the crest and down to the inlane, and score no climb
  const M = P.newGame(22, 1); P.launch(M, 0.6);
  M.locked = 2; M.multi = 'lit';
  Object.assign(M.balls[0], { on: 'ramp', s: P.RAMP.top - 1e-4, v: 1 });
  const ev = [];
  for (let i = 0; i < 60 * 6; i++) ev.push(...P.tick(M, 1 / 60));
  assert.ok(ev.some(e => e.type === 'multi'), 'multiball starts as the ball tips over the crest');
  assert.equal(ev.filter(e => e.type === 'cradleout').length, 2, 'both held balls let go');
  assert.equal(ev.filter(e => e.type === 'climb').length, 1, 'only the shot itself counts');
});

test('the spinner turns and scores; the gentle table saves a ball longer', () => {
  const S = P.newGame(12, 1); P.launch(S, 0.6);
  const b = S.balls[0]; b.on = 'table'; b.x = 0.07; b.y = P.SPINNER.y + 0.01; b.ly = b.y; b.vx = 0; b.vy = -2.5;
  const score = S.score; let spins = 0;
  for (let i = 0; i < 90; i++) spins += P.tick(S, 1 / 60).filter(e => e.type === 'spin').reduce((a, e) => a + e.n, 0);
  assert.ok(spins >= 3 && S.score >= score + spins * P.POINTS.spin, `spins ${spins}`);
  const G = P.newGame(13, 1); G.gentle = true; P.launch(G, 0.6);
  assert.equal(Math.round(G.saveUntil - G.t), P.GENTLE.save);
});

test('tonight’s sky is one chart a day, outside the voyage, with first-lap planets', async () => {
  const K = await import('../js/games/pinballsky.js');
  const a = K.tonightN(new Date(2026, 11, 9, 1)), b = K.tonightN(new Date(2026, 11, 9, 23)), c = K.tonightN(new Date(2026, 11, 10, 1));
  assert.equal(a, b); assert.equal(c, a + 1);
  const C = P.chartOf(a);
  assert.ok(C.leg.daily && C.panes.length >= K.SIZE_MIN);
  for (const m of P.missionsOf({ win: a })) assert.ok(m.need <= 12, `${m.name} ${m.need}`);
  assert.notDeepEqual(P.chartOf(a).panes.map(q => q.x), P.chartOf(c).panes.map(q => q.x));
});

test('quiet help: quick drains lengthen the ball save; a stalled chart reaches farther', () => {
  assert.deepEqual(P.helpFor([]), { save: 0, reach: 1 });
  assert.equal(P.helpFor([{ lives: [12, 9, 15], gained: 10 }, { lives: [8, 14, 11], gained: 9 }]).save, 10);
  assert.equal(P.helpFor([{ lives: [25, 22, 28], gained: 10 }, { lives: [20, 26], gained: 9 }]).save, 5);
  assert.equal(P.helpFor([{ lives: [90, 60, 70], gained: 1 }, { lives: [80], gained: 0 }, { lives: [70], gained: 2 }]).reach, 1.2);
  const S = P.newGame(3, 1); S.help = { save: 10, reach: 1 }; P.launch(S, 0.5);
  assert.equal(Math.round(S.saveUntil - S.t), P.SAVE_SECS + 10);
});

test('shot arrows: values, a lit lock at the start, never more than three lit', async () => {
  const { shotValues, LOOK, PUNCH } = await import('../js/games/pinballfx.js');
  const S = P.newGame(42, 1);
  let v = shotValues(S);
  assert.equal(v.length, 4);
  const ramp = v.find(s => s.id === 'ramp');
  assert.equal(ramp.label, 'Lock');
  assert.equal(ramp.pts, P.POINTS.climb + P.POINTS.lock);
  S.multi = 'lit'; S.kick = false;
  v = shotValues(S);
  assert.equal(v.find(s => s.id === 'ramp').label, 'Multiball');
  assert.ok(v.filter(s => s.lit).length <= LOOK.lit);
  // the punchy sounds start and end silent (no clicks)
  for (const f of Object.values(PUNCH)) { const a = f(44100); assert.ok(Math.abs(a[0]) < 1e-3 && Math.abs(a[a.length - 1]) < 1e-3); }
});

test('points carried on events for the pops', () => {
  const S = P.newGame(7, 1);
  P.launch(S, 0.8);
  const seen = [];
  for (let i = 0; i < 60 * 40 && !S.over; i++) for (const e of P.tick(S, 1 / 60, [i % 50 < 6, i % 50 > 25 && i % 50 < 31])) if (e.type === 'star') seen.push(e);
  assert.ok(seen.length > 0);
  assert.ok(seen.every(e => e.pts >= P.POINTS.pane));
});

test('the multiplier: each orbit raises it a step up to the most, for everything scored, and it runs out', () => {
  const S = P.newGame(21); S.wait = false;
  const I = P._inner, out = [];
  assert.equal(P.multOf(S), 1);
  for (let k = 0; k < P.MULT.max + 2; k++) I.raiseMult(S, out);
  assert.equal(P.multOf(S), P.MULT.max, 'never past the most');
  const before = S.score, got = I.pay(S, 100);
  assert.equal(got, 100 * P.MULT.max); assert.equal(S.score - before, got);
  S.t = S.mult.until + 0.01;
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.type === 'multend')); assert.equal(P.multOf(S), 1);
  I.raiseMult(S, []); P.newBall(S);
  assert.equal(P.multOf(S), 1, 'a new ball starts at ×1');
});

test('jackpots: lit with multiball, grown by planets, collected on the ramp; two light a super jackpot', () => {
  const S = P.newGame(22); S.wait = false;
  const I = P._inner, out = [];
  I.jackpot(S, out);
  assert.equal(out.length, 0, 'no jackpot with one ball');
  I.startMulti(S, out);
  assert.ok(out.some(e => e.type === 'jacklit') && S.jack.value === P.JACKPOT.base);
  // planets struck in multiball add to it (one bumper hit, placed by hand)
  const b = S.balls[0], p = P.planetAt(S, 0);
  b.x = p.x + p.r + P.R * 0.5; b.y = p.y; b.vx = -1; b.vy = 0; b.on = 'table';
  run(S, 1);
  assert.ok(S.jack.value >= P.JACKPOT.base + P.JACKPOT.planet, 'a planet adds to the jackpot');
  const v = S.jack.value, s0 = S.score, o1 = [];
  I.jackpot(S, o1);
  const j = o1.find(e => e.type === 'jackpot');
  assert.ok(j && j.pts === v * P.multOf(S) && S.score - s0 === j.pts);
  assert.equal(S.jack.value, P.JACKPOT.base + P.JACKPOT.step, 'the next is worth more');
  const o2 = []; I.jackpot(S, o2);
  assert.ok(o2.some(e => e.type === 'superlit'));
  const o3 = []; I.superJackpot(S, o3);
  assert.ok(o3.some(e => e.type === 'superjack' && e.pts > 0));
  const o4 = []; I.superJackpot(S, o4);
  assert.equal(o4.length, 0, 'a super jackpot is collected once');
});

test('jackpots go out when only one ball is left', () => {
  const S = P.newGame(23); S.wait = false;
  P._inner.startMulti(S, []);
  S.balls = S.balls.slice(0, 1);
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.type === 'jackend')); assert.equal(S.jack, null);
});

test('hurry-ups: a figure lights a shot, its value counts down, and it can be collected or run out', () => {
  const S = P.newGame(24); S.wait = false;
  const I = P._inner, out = [];
  I.startHurry(S, out);
  const h = S.hurry;
  assert.ok(h && out.some(e => e.type === 'hurry'));
  assert.equal(P.hurryValue(h, h.t0), P.HURRY.start);
  assert.ok(P.hurryValue(h, h.t0 + P.HURRY.secs / 2) < P.HURRY.start);
  assert.equal(P.hurryValue(h, h.t0 + P.HURRY.secs), P.HURRY.end);
  const other = h.at === 'orbit' ? 'ramp' : 'orbit', o1 = [];
  I.hurryShot(S, other, o1);
  assert.equal(o1.length, 0, 'only the lit shot collects');
  I.hurryShot(S, h.at, o1);
  assert.ok(o1.some(e => e.type === 'hurrygot' && e.pts === P.HURRY.start) && S.hurry === null);
  I.startHurry(S, []);
  assert.notEqual(S.hurry.at, h.at, 'the next hurry-up is on the other shot');
  I.startHurry(S, []);
  assert.equal(S.hurry.value, P.HURRY.start + P.HURRY.add, 'a figure drawn while one runs adds to it');
  S.t = S.hurry.t0 + P.HURRY.secs + 0.01;
  const ev = run(S, 1);
  assert.ok(ev.some(e => e.type === 'hurryend')); assert.equal(S.hurry, null);
});

test('star chains: stars close together build a chain that pays at every fifth link', () => {
  const S = P.newGame(25); S.wait = false;
  const I = P._inner, out = [];
  for (let k = 0; k < 10; k++) { I.chainStar(S, out); S.t += P.CHAIN.gap * 0.5; }
  const pays = out.filter(e => e.type === 'chain');
  assert.deepEqual(pays.map(e => e.n), [5, 10]);
  assert.deepEqual(pays.map(e => e.pts), [P.CHAIN.bonus, P.CHAIN.bonus * 4]);
  S.t += P.CHAIN.gap * 2; I.chainStar(S, out);
  assert.equal(S.chain.n, 1, 'a pause breaks the chain'); assert.equal(S.chain.best, 10);
});

test('a robot game still finishes, and the new things to chase come up', () => {
  const seen = {};
  for (let g = 0; g < 4; g++) {
    const S = P.newGame(900 + g, 1); P.launch(S, 0.6);
    while (!S.over && S.t < 6000) { for (const e of P.tick(S, DT, P.autoKeys(S))) seen[e.type] = (seen[e.type] || 0) + 1; if (S.charted) P.nextWindow(S); if (S.wait) P.launch(S, 0.6); }
    assert.ok(S.over, 'the game ends');
  }
  for (const k of ['mult', 'hurry', 'chain']) assert.ok(seen[k] > 0, `${k} happens in play`);
});

test('a new chart starts with one ball back in the lane, not the old chart\'s balls', () => {
  const S = P.newGame(31); P.launch(S, 0.6);
  run(S, 120, P.autoKeys);
  P._inner.startMulti(S, []);
  assert.ok(S.balls.length > 1 && !S.wait);
  P.nextWindow(S);
  assert.equal(S.balls.length, 1); assert.ok(S.wait, 'the ball waits for the plunger');
  assert.ok(S.balls[0].x > P.LANE && S.balls[0].y > 1.8);
  assert.equal(S.jack, null); assert.notEqual(S.multi, 'on');
});

test('no star sits under a fixed part (the spinner, a pointing hand or its words)', () => {
  for (let n = 1; n <= 60; n++) for (const q of P.chartOf(n).panes) for (const [x, y, r] of P.SPOTS) assert.ok(Math.hypot(q.x - x, q.y - y) >= r - 1e-9, `chart ${n} star at ${q.x.toFixed(3)},${q.y.toFixed(3)}`);
});

// ---------- one thing at a time ----------
// play on for n seconds with the robot, relaunching any ball that drains
const play = (S, n) => { const end = S.t + n; while (S.t < end && !S.over) { if (S.wait) P.launch(S, 0.6); P.tick(S, DT, P.autoKeys(S)); } };
test('one timed thing at a time: no mission while a hurry-up runs, and the sun stops offering', () => {
  const S = P.newGame(21); S.wait = false; S.nextComet = 1e9;
  P._inner.startHurry(S, []);
  assert.equal(P.featured(S), 'hurry');
  assert.equal(P.offering(S), -1, 'the sun offers no mission while the hurry-up runs');
  toSun(S);
  assert.equal(S.ms.on, null); assert.equal(S.balls[0].on, 'table', 'and lets the ball roll over it');
  S.hurry = null;
  assert.ok(P.offering(S) >= 0, 'free again: the sun offers');
  toSun(S);
  assert.ok(S.ms.on, 'and shooting it starts the mission');
});

test('one timed thing at a time: a comet waits for a mission, then the table is quiet a moment', () => {
  const S = P.newGame(22); S.wait = false;
  toSun(S); S.ms.on.steps[0].need = 1e9;   // a mission that lasts
  S.nextComet = S.t; S.hurry = null;
  play(S, 2);
  assert.ok(!S.comet, 'no comet during the mission');
  S.ms.on = null; S.hurry = null; S.calm.until = 0; S.calm.was = 'mission';
  // the sun kept dark from here, so the ball's path can't start another mission
  // (and the comet's arrival counted, since the ball may catch it straight away)
  let came = false;
  const dark = n => { const end = S.t + n; while (S.t < end && !S.over) { S.ms.sun = false; if (S.wait) P.launch(S, 0.6); if (P.tick(S, DT, P.autoKeys(S)).some(e => e.type === 'cometin')) came = true; } };
  dark(P.CALM.gap - 1);
  assert.ok(!S.comet && !came, 'none in the quiet seconds after it');
  S.hurry = null; dark(2);
  assert.ok(came, 'then the comet comes');
});

test('one timed thing at a time: a shower that comes due waits its turn', () => {
  const S = P.newGame(23); S.wait = false; S.nextComet = 1e9;
  toSun(S); S.ms.on.steps[0].need = 1e9;
  S.calm.shower = true;
  play(S, 1);
  assert.ok(!S.shower);
  S.ms.on = null; S.hurry = null; S.calm.was = 'mission';
  // the sun kept dark, so the ball's path can't start another mission
  for (let k = 0; k < 20 && !S.shower; k++) { S.hurry = null; S.ms.sun = false; play(S, 0.5); }
  assert.ok(S.shower, 'the shower starts once the table is free');
});

test('one timed thing at a time: in robot games, two never run together', () => {
  let both = 0, busy = 0, t = 0;
  for (let g = 0; g < 4; g++) {
    const S = P.newGame(500 + g, 1);
    while (!S.over && S.t < 900) {
      if (S.wait) P.launch(S, 0.3 + P.rand(S) * 0.6);
      P.tick(S, DT, P.autoKeys(S));
      const n = (S.ms.on ? 1 : 0) + (S.hurry ? 1 : 0) + (S.comet ? 1 : 0) + (S.shower ? 1 : 0);
      if (n > 1) both++; if (n) busy++; t++;
      if (S.charted) P.nextWindow(S);
    }
  }
  assert.equal(both, 0);
  assert.ok(busy / t < 0.85, `the table is busy ${Math.round(busy / t * 100)}% of the time`);
});

// ---------- seals, ranks and the voyage's legs (pinballprogress.js) ----------
import * as G from '../js/games/pinballprogress.js';

test('seals: every chart has two feats of different kinds, fixed by its number, in words', () => {
  for (let n = 1; n <= 40; n++) {
    const C = P.chartOf(n), [a, b] = G.featsOf(C), again = G.featsOf(P.chartOf(n));
    assert.notEqual(a.kind, b.kind, `chart ${n}`);
    assert.deepEqual([a, b], again);
    for (const f of [a, b]) { const t = G.featText(f); assert.ok(t.length > 6 && !/undefined|NaN/.test(t), t); }
    if (a.kind === 'first') assert.ok(C.sections.some(s => s.name === a.fig));
  }
});

test('seals: the goal earns seal 1 on any game; feats only on a run within one game; nothing is lost', () => {
  const rec = G.emptyRecord(), C = P.chartOf(2), [a] = G.featsOf(C);
  const S = { t: 100, score: 9000, help: { save: 0, reach: 1 } };
  // carried over from an earlier game: seal 1 only
  let got = G.earn(rec, G.chartResult(S, C, null), C);
  assert.deepEqual(got.seals, [0]);
  // a run that meets every feat
  const run = { n: 2, fresh: true, t0: 0, score0: 0, drains: 0, firstFig: a.fig || null, missions: 9, chain: 30, comets: 1 };
  got = G.earn(rec, G.chartResult(S, C, run), C);
  assert.deepEqual(got.seals, [1, 2]); assert.ok(got.three);
  // a poor run takes nothing away
  got = G.earn(rec, G.chartResult(S, C, { ...run, drains: 3, missions: 0, chain: 0, firstFig: 'none', t0: -999 }), C);
  assert.deepEqual(got.seals, []); assert.deepEqual(G.sealsOf(rec, 2), [true, true, true]);
  assert.equal(G.sealCount(rec), 3);
  // Tonight's sky earns no seals
  assert.deepEqual(G.earn(rec, { id: 'x', n: 1000001, run: null }, C).seals, []);
});

test('seals: a run tracks drains, the first figure, missions and the longest chain', () => {
  const S = { win: 3, t: 0, score: 0, chain: { n: 0, t: 0 } }, run = G.newRun(S, true);
  G.track(run, [{ type: 'constellation', name: 'The Fox' }, { type: 'constellation', name: 'The Owl' }, { type: 'drain' }, { type: 'mdone' }], S);
  S.chain = { n: 12, t: 0 }; G.track(run, [], S);
  S.chain = { n: 2, t: 0 }; G.track(run, [], S);
  assert.equal(run.firstFig, 'The Fox'); assert.equal(run.drains, 1); assert.equal(run.missions, 1); assert.equal(run.chain, 12);
});

test('the voyage: the next leg opens at 7 of 15 seals (6 of a four-chart leg); until then, chase seals here', () => {
  const rec = G.emptyRecord();
  assert.equal(G.needToOpen(0), Math.ceil(G.LEG_CHARTS * 3 * 7 / 15));
  assert.ok(G.isOpen(rec, 0)); assert.ok(!G.isOpen(rec, 1));
  for (const c of G.chartsOf(0)) rec.seals[G.chartId(c)] = [true, false, false];
  rec.seals[G.chartId(2)] = [true, true, false];
  const last = G.chartsOf(0).at(-1);
  const nx = G.nextChart(rec, last, last + 1);
  assert.ok(nx.chase && G.machineOf(nx.n) === 0 && nx.n !== 2, 'a chart of the first leg with the most seals left');
  assert.equal(nx.need, G.needToOpen(0) - G.machineSeals(rec, 0));
  assert.equal(G.nextChart(rec, 1, 2).n, 2, 'within a leg, the next chart');
  rec.seals[G.chartId(3)] = [true, true, true];
  assert.ok(G.isOpen(rec, 1));
  assert.equal(G.nextChart(rec, last, last + 1).n, last + 1);
});

test('ranks come from seals alone, and tell how far the next is', () => {
  const rec = G.emptyRecord();
  assert.equal(G.rankOf(rec).name, 'Deckhand');
  for (let n = 1; n <= 6; n++) rec.seals[G.chartId(n)] = [true, true, true];
  const r = G.rankOf(rec);
  assert.equal(r.seals, 18); assert.equal(r.name, 'Navigator'); assert.equal(r.next.name, 'Cartographer'); assert.equal(r.next.need, 12);
});

test('seals: on the robot, both feats are reachable', () => {
  const won = [[0, 0], [0, 0]];
  for (let n = 1; n <= 8; n++) for (let k = 0; k < 4; k++) {
    const S = P.newGame(7000 + n * 13 + k, n), C = P.chartOf(n), run = G.newRun(S, true);
    while (!S.over && !S.charted) { if (S.wait) P.launch(S, 0.3 + P.rand(S) * 0.6); G.track(run, P.tick(S, DT, P.autoKeys(S)), S); }
    if (!S.charted) continue;
    const res = G.chartResult(S, C, run);
    G.featsOf(C).forEach((f, i) => { won[i][1]++; if (G.FEATS[f.kind].met(f, res.run)) won[i][0]++; });
  }
  const two = won[0][0] / won[0][1], three = won[1][0] / won[1][1];
  assert.ok(two > 0.2, `seal 2 on ${Math.round(two * 100)}% of robot runs`);
  assert.ok(three > 0.05, `seal 3 on ${Math.round(three * 100)}% of robot runs`);
});

// ---------- table parts, one at a time ----------
test('parts arrive one a chart from chart 2, the whole table by chart 16; the first leg starts plain', async () => {
  const K = await import('../js/games/pinballsky.js'), G = await import('../js/games/pinballprogress.js');
  assert.deepEqual(K.partsAt(1), []);
  assert.deepEqual(K.PARTS.map(p => p.at), Array.from({ length: K.PARTS.length }, (_, i) => i + 2), 'one part a chart');
  assert.equal(K.partsAt(16).length, K.PARTS.length);
  for (let n = 2; n <= 16; n++) assert.ok(G.partOf(n), `chart ${n} brings a part`);
  assert.equal(G.partOf(1), null); assert.equal(G.partOf(17), null);
  assert.equal(G.partOf(K.tonightN(new Date(2026, 11, 10))), null, 'no show-me on Tonight’s sky');
  // a chart whose planets need a part has it, even before the voyage brings it
  const tn = [0, 1, 2, 3].map(d => K.tonightN(new Date(2026, 11, 10 + d))).find(n => P.missionsOf({ win: n }).some(m => m.kind === 'bank'));
  assert.ok(G.partsFor(1, tn).includes('moons'));
  for (const p of K.PARTS) if (p.spot) assert.ok(P.inTable(p.spot[0], p.spot[1]), `${p.id} spot on the table`);
});

test('a part not yet reached does nothing: no moons, spinner, lock, multiplier, hurry-ups, comets, showers or chains', () => {
  const S = P.newGame(61, 1); S.parts = []; P.launch(S, 0.6);
  // the ball through where the moons stand
  const T = P.TARGETS[1], b = S.balls[0]; b.on = 'table'; b.x = T.x - 0.03; b.y = (T.y1 + T.y2) / 2; b.vx = 3; b.vy = 0;
  let ev = []; for (let i = 0; i < 20; i++) ev.push(...P.tick(S, 1 / 60));
  assert.ok(!ev.some(e => e.type === 'target'), 'no moons');
  Object.assign(b, { on: 'table', x: 0.07, y: P.SPINNER.y + 0.01, ly: P.SPINNER.y + 0.01, vx: 0, vy: -2.5 });
  ev = []; for (let i = 0; i < 60; i++) ev.push(...P.tick(S, 1 / 60));
  assert.ok(!ev.some(e => e.type === 'spin'), 'no spinner');
  Object.assign(S.balls[0], { on: 'ramp', s: P.RAMP.total - 1e-4, v: 1 });
  ev = P.tick(S, 1 / 60);
  assert.ok(ev.some(e => e.type === 'climb') && !ev.some(e => e.type === 'lock'), 'the ramp holds no ball');
  // a robot game on the plain table
  const R = P.newGame(62, 1); R.parts = []; const seen = {};
  // (each ball launched a little differently, so one unlucky path can't decide the game)
  const pull = () => 0.45 + 0.15 * (R.ball % 3);
  P.launch(R, pull());
  while (!R.over && R.t < 1500) { for (const e of P.tick(R, DT, P.autoKeys(R))) seen[e.type] = (seen[e.type] || 0) + 1; if (R.charted) P.nextWindow(R); if (R.wait) P.launch(R, pull()); }
  for (const k of ['mult', 'hurry', 'cometin', 'shower', 'chain', 'lock', 'jacklit']) assert.ok(!seen[k], `no ${k}`);
  assert.ok(seen.star > 0 && seen.climb > 0 && seen.loop > 0, 'stars, the ramp and the orbit still play');
});

test('hurry-ups come every third figure and wait their turn on a busy table', () => {
  const S = P.newGame(63, 1); S.wait = false; S.nextComet = 1e9;
  const I = P._inner;
  S.figs = 2; P._inner.startMission(S, 0, []); S.ms.on.steps[0].need = 99;
  const C = P.chartOf(S.win), sec = C.sections[0];
  sec.panes.slice(1).forEach(i => { S.lit[i] = 3; });
  const out = [];
  S.balls[0].on = 'table';
  Object.assign(S.balls[0], { x: C.panes[sec.panes[0]].x, y: C.panes[sec.panes[0]].y, vx: 0.001, vy: 0 });
  out.push(...P.tick(S, 0.0001));
  assert.ok(out.some(e => e.type === 'constellation') && S.figs === 3);
  assert.ok(!S.hurry && S.calm.hurry, 'busy: the hurry-up waits');
  S.ms.on = null; S.ms.sun = false;
  // keep the sun dark while waiting, so a lucky ball into the sun doesn't start a mission first
  let ev = []; for (let i = 0; i < 60 * 8 && !S.hurry; i++) { if (S.wait) P.launch(S, 0.6); S.ms.sun = false; ev.push(...P.tick(S, 1 / 60, P.autoKeys(S))); }
  assert.ok(S.hurry || ev.some(e => e.type === 'hurry'), 'then it starts, after the quiet gap');
});

test('chain feats only from the chart that brings star chains', async () => {
  const G = await import('../js/games/pinballprogress.js'), K = await import('../js/games/pinballsky.js');
  for (let n = 1; n < K.partAt('chain'); n++) assert.ok(G.featsOf(P.chartOf(n)).every(f => f.kind !== 'chain'), `chart ${n}`);
  assert.ok(Array.from({ length: 30 }, (_, i) => K.partAt('chain') + i).some(n => G.featsOf(P.chartOf(n)).some(f => f.kind === 'chain')));
});

// ---------- the real sky (round 3, Jack's picks 2026-12-10) ----------
import * as Rl from '../js/games/pinballreal.js';
import * as Sk from '../js/games/pinballsky.js';
import * as Gp from '../js/games/pinballprogress.js';

test('the real sky: planets where they really are, from the date alone', () => {
  const at = s => Date.parse(s + 'T12:00:00Z');
  // oppositions: Saturn 2026-10-04, Jupiter 2027-02-10, Mars 2027-02-19 (opposite the sun)
  assert.ok(Math.abs(Rl.elongation('Saturn', at('2026-10-04'))) > 170);
  assert.ok(Math.abs(Rl.elongation('Jupiter', at('2027-02-10'))) > 170);
  assert.ok(Math.abs(Rl.elongation('Mars', at('2027-02-19'))) > 170);
  // Venus is the morning star in December 2026, about 45 degrees from the sun
  assert.equal(Rl.whenToSee('Venus', at('2026-12-10')), 'morning');
  assert.ok(Math.abs(Math.abs(Rl.elongation('Venus', at('2026-12-10'))) - 45) < 4);
  assert.equal(Rl.whenToSee('Saturn', at('2026-12-10')), 'evening');
});

test('the real sky: the moon, showers, solstice and eclipses on their days', () => {
  // full moon 2026-12-24 and 2027-01-22; new moon 2026-12-09
  assert.ok(Math.abs(Rl.moonOf(Date.parse('2026-12-24T01:28:00Z')).ph - 0.5) < 0.02);
  assert.ok(Math.abs(Rl.moonOf(Date.parse('2027-01-22T12:00:00Z')).ph - 0.5) < 0.03);
  const nw = Rl.moonOf(Date.parse('2026-12-09T00:52:00Z')).ph; assert.ok(nw < 0.02 || nw > 0.98);
  const kinds = (y, m, d) => Rl.eventsOn(y, m, d).map(e => e.kind);
  assert.ok(kinds(2026, 11, 14).includes('shower'));
  assert.ok(kinds(2026, 11, 13).includes('shower'), 'good the night before too');
  assert.ok(kinds(2026, 11, 21).includes('longest'));
  assert.ok(kinds(2026, 11, 24).includes('full'));
  assert.ok(kinds(2027, 7, 2).includes('eclipse'));
  assert.ok(kinds(2028, 11, 31).includes('blood'));
  // a full moon about once a month
  let full = 0; for (let i = 0; i < 365; i++) { const d = new Date(Date.UTC(2027, 0, 1 + i)); if (kinds(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).includes('full')) full++; }
  assert.ok(full >= 11 && full <= 14, 'full moons ' + full);
  // tonight's chart number and its calendar day agree
  const d = new Date(2026, 11, 14), n = Sk.tonightN(d);
  assert.deepEqual(Rl.dayOfDaily(n), [2026, 11, 14]);
  assert.equal(Rl.nightOf(n).kind, 'shower');
  assert.equal(P.chartOf(n).night.name, 'Geminids');
});

test('real constellations: on every other voyage chart, true to the sky, never turned over', () => {
  for (let k = 2; k <= 80; k += 2) {
    const C = P.chartOf(k), R = Rl.realForChart(k), S = C.sections.find(s => s.real);
    assert.ok(S, `chart ${k} holds ${R.name}`);
    assert.equal(S.name, R.name); assert.equal(C.real, R.name); assert.equal(S.mir, 1);
    // set in last, so the chart's own stars keep their places
    const after = C.sections.filter(s => s.hidden).reduce((n, s) => n + s.panes.length, 0);
    assert.deepEqual(S.panes, C.panes.map((_, i) => i).slice(-S.panes.length - after, C.panes.length - after));
    // the same shape: distances between its stars in the same proportions as in the sky
    const d = (A, i, j) => Math.hypot(A[i][0] - A[j][0], A[i][1] - A[j][1]);
    const sky = R.p, here = S.panes.map(i => [C.panes[i].x, C.panes[i].y / 1.05]);
    const ratio = d(here, 0, 1) / d(sky, 0, 1);
    for (let i = 0; i < sky.length; i++) for (let j = i + 1; j < sky.length; j++) assert.ok(Math.abs(d(here, i, j) / d(sky, i, j) - ratio) < 0.01 * Math.max(1, ratio * 10), `${R.name} keeps its shape`);
    for (const i of S.panes) { const q = C.panes[i]; assert.ok(P.inField(q.x, q.y) && !P.blocked(q.x, q.y)); }
  }
  for (let k = 1; k <= 41; k += 2) assert.ok(!P.chartOf(k).sections.some(s => s.real), `chart ${k} has only Orrery's figures`);
  // seals don't change: a real constellation never becomes a "draw it first" feat
  for (let k = 2; k <= 40; k += 2) for (const f of Gp.featsOf(P.chartOf(k))) if (f.kind === 'first') assert.ok(!Rl.REAL.some(c => c.name === f.fig));
  // Tonight's sky always shows one that is up this month
  for (let i = 0; i < 60; i++) { const n = Sk.DAILY + 330 + i, C = P.chartOf(n), [, m] = Rl.dayOfDaily(n); if (C.real) assert.ok(Rl.realOf(C.real).months.includes(m)); }
});

test('Tonight\'s sky follows the calendar: shower nights, the full moon, the longest night', () => {
  const night = (y, m, d) => Sk.tonightN(new Date(y, m, d));
  // the Geminids: a shower from the first figure drawn
  const S = P.newGame(5, night(2026, 11, 14)); S.parts = null;
  const C = P.chartOf(S.win), sec = C.sections[0];
  for (const i of sec.panes.slice(1)) S.lit[i] = 0;
  const b = S.balls[0]; S.wait = false; const q = C.panes[sec.panes[0]]; Object.assign(b, { on: 'table', x: q.x, y: q.y, vx: 0, vy: 0.01 });
  const ev = P.tick(S, 1 / 60, [false, false]);
  assert.ok(ev.some(e => e.type === 'constellation'));
  assert.ok(S.shower || S.calm.shower, 'a shower comes with the first figure');
  // a full moon: the moon targets pay double
  const F = P.newGame(5, night(2026, 11, 24)); F.parts = null;
  assert.ok(P.fullMoon(F));
  assert.ok(!P.fullMoon(P.newGame(5, night(2026, 11, 20))));
  // the longest night: a bigger chart than the night before
  const L = P.chartOf(night(2026, 11, 21));
  assert.equal(L.night.kind, 'longest');
  assert.ok(L.panes.length >= 60, 'a long chart: ' + L.panes.length);
});

test('sky facts: each checked fact once, tonight\'s own first', () => {
  assert.equal(new Set(Rl.FACTS.map(f => f.id)).size, Rl.FACTS.length);
  assert.equal(Rl.factFor([], { kind: 'shower' }).id, 'geminids');
  const seen = [];
  for (let i = 0; i < Rl.FACTS.length; i++) { const f = Rl.factFor(seen); assert.ok(!seen.includes(f.id)); seen.push(f.id); }
  assert.ok(Rl.factFor(seen), 'and round again');
  for (const f of Rl.FACTS) assert.ok(f.text.length < 260, f.id + ' is short enough for a card');
});

// ---------- moments of wonder (round 3, build 2) ----------
test('hidden figures: now and then a figure in no list, undotted, never offered or sealed', () => {
  const with_ = [];
  for (let k = 1; k <= 120; k++) {
    const C = P.chartOf(k), H = C.sections.filter(s => s.hidden);
    assert.ok(H.length <= 1);
    if (!H.length) continue;
    with_.push(k);
    const h = H[0], sec = C.sections.indexOf(h);
    assert.ok(['Whale', 'Lighthouse'].includes(h.figure) && !h.real && h.name === 'The ' + h.figure);
    // set in last, after any real constellation, so saved stars keep their places
    assert.deepEqual(h.panes, C.panes.map((_, i) => i).slice(-h.panes.length));
    for (const i of h.panes) { const q = C.panes[i]; assert.ok(P.inField(q.x, q.y) && !P.blocked(q.x, q.y) && !q.real); }
    assert.ok(!Gp.featsOf(C).some(f => f.fig === h.name), 'never a seal');
    // a mission never asks for it
    for (let i = 0; i < 30; i++) { const S = P.newGame(i + 1, k); S.ms = { used: [] }; const f = P._inner.storyFig(S); assert.notEqual(f, sec); }
    // drawing it in is a moment of wonder
    const S = P.newGame(3, k); S.parts = null;
    for (const i of h.panes.slice(1)) S.lit[i] = 0;
    const b = S.balls[0], q = C.panes[h.panes[0]]; S.wait = false; Object.assign(b, { on: 'table', x: q.x, y: q.y, vx: 0, vy: 0.01 });
    const ev = P.tick(S, 1 / 60, [false, false]);
    assert.ok(ev.some(e => e.type === 'wonder' && e.id === h.figure.toLowerCase()), `chart ${k}: ${h.figure}`);
  }
  assert.ok(with_.length >= 6 && with_.length <= 14, 'about one chart in twelve: ' + with_.join(' '));
  assert.ok(with_.some(k => P.chartOf(k).sections.some(s => s.figure === 'Whale')) && with_.some(k => P.chartOf(k).sections.some(s => s.figure === 'Lighthouse')));
});

test('moments of wonder: the secret shot, three orbits, the beast of the margin', () => {
  // straight from the lane into the sun, touching nothing
  const S = P.newGame(4, 1); S.parts = null;
  P.launch(S, 0.5);
  const b = S.balls[0];
  assert.equal(b.clean, true);
  Object.assign(b, { on: 'table', x: P.SUN.x, y: P.SUN.y, vx: 0, vy: 0 });
  let ev = P.tick(S, 1 / 60, [false, false]);
  assert.ok(ev.some(e => e.type === 'wonder' && e.id === 'plunger'));
  const T = P.newGame(4, 1); T.parts = null; P.launch(T, 0.5); T.balls[0].clean = false;
  Object.assign(T.balls[0], { on: 'table', x: P.SUN.x, y: P.SUN.y, vx: 0, vy: 0 });
  assert.ok(!P.tick(T, 1 / 60, [false, false]).some(e => e.type === 'wonder'));
  // a ball that touched a bumper on the way is no longer clean
  const U = P.newGame(4, 1); P.launch(U, 0.5); P._inner.wonders(U, 0.01, [false, false], [{ type: 'bumper', i: 0 }]); assert.equal(U.balls[0].clean, false);
  // three orbits within ten seconds: a comet comes
  const O = P.newGame(4, 1); O.wait = false; O.comet = null;
  for (const t of [1, 4, 7]) { O.t = t; const out = [{ type: 'loop' }]; P._inner.wonders(O, 0.01, [false, false], out); if (t === 7) { assert.ok(out.some(e => e.type === 'wonder' && e.id === 'orbits')); assert.ok(O.comet && out.some(e => e.type === 'cometin')); } else assert.ok(!out.some(e => e.type === 'wonder')); }
  const O2 = P.newGame(4, 1); O2.wait = false;
  for (const t of [1, 6, 12]) { O2.t = t; const out = [{ type: 'loop' }]; P._inner.wonders(O2, 0.01, [false, false], out); assert.ok(!out.some(e => e.type === 'wonder'), 'too slow'); }
  // three strikes on the left slingshot, and nothing else between
  const M = P.newGame(4, 1); M.wait = false;
  for (const t of [1, 2, 3]) { M.t = t; const out = [{ type: 'sling', i: 0 }]; P._inner.wonders(M, 0.01, [false, false], out); if (t === 3) assert.ok(out.some(e => e.id === 'monster') && M.monster === 3); }
  const M2 = P.newGame(4, 1); M2.wait = false;
  for (const [t, e] of [[1, { type: 'sling', i: 0 }], [1.5, { type: 'bumper', i: 1 }], [2, { type: 'sling', i: 0 }], [3, { type: 'sling', i: 0 }]]) { M2.t = t; const out = [e]; P._inner.wonders(M2, 0.01, [false, false], out); assert.ok(!out.some(x => x.type === 'wonder')); }
});

test('moments of wonder: the idle orrery, the sun at rest, a fireball on a shower night', () => {
  // a ball left waiting in the lane: after a while the orrery turns by itself, once a game
  const S = P.newGame(4, 1); S.parts = null;
  let got = [];
  for (let i = 0; i < 60 * 25; i++) got.push(...P.tick(S, 1 / 60, [false, false]).filter(e => e.type === 'wonder'));
  assert.deepEqual(got.map(e => e.id), ['idle']);
  assert.ok(S.spinUntil > S.t);
  const turn0 = S.turn; P.tick(S, 0.1, [false, false]); const fast = (S.turn - turn0 + 2 * Math.PI) % (2 * Math.PI);
  const Q = P.newGame(4, 1); Q.parts = null; const q0 = Q.turn; P.tick(Q, 0.1, [false, false]); const slow = (Q.turn - q0 + 2 * Math.PI) % (2 * Math.PI);
  assert.ok(fast > slow * 4, 'it spins');
  // a flipper or the plunger in hand keeps it from happening
  for (const [keys, pull] of [[[true, false], false], [[false, false], true]]) {
    const I = P.newGame(4, 1); I.parts = null; I.pulling = pull; let n = 0;
    for (let i = 0; i < 60 * 25; i++) n += P.tick(I, 1 / 60, keys).filter(e => e.type === 'wonder').length;
    assert.equal(n, 0);
  }
  // a solstice: the sun rests on the apron as the game starts
  const R = P.newGame(4, 1); R.parts = null; R.sky = { solstice: true }; got = [];
  for (let i = 0; i < 60; i++) got.push(...P.tick(R, 1 / 60, [true, false]).filter(e => e.type === 'wonder'));
  assert.deepEqual(got.map(e => e.id), ['restsun']); assert.ok(R.restUntil > R.t);
  // a shower's peak night: one fireball a game, sometime in the first minute of play
  const F = P.newGame(4, 1); F.parts = null; F.sky = { shower: true }; F.wait = false; got = [];
  for (let i = 0; i < 60 * 70; i++) { F.balls.forEach(b => Object.assign(b, { on: 'table', x: 0.3, y: 0.5, vx: 0, vy: 0 })); got.push(...P.tick(F, 1 / 60, [false, false]).filter(e => e.type === 'wonder')); }
  assert.deepEqual(got.map(e => e.id), ['fireball']); assert.ok(F.fireball >= 20 && F.fireball <= 50);
  // no shower, no fireball
  const N = P.newGame(4, 1); N.parts = null; N.wait = false; let n = 0;
  for (let i = 0; i < 60 * 70; i++) { N.balls.forEach(b => Object.assign(b, { on: 'table', x: 0.3, y: 0.5, vx: 0, vy: 0 })); n += P.tick(N, 1 / 60, [false, false]).filter(e => e.type === 'wonder').length; }
  assert.equal(n, 0);
  // every moment has its atlas page; three carry riddles
  assert.equal(Sk.WONDERS.length, 8); assert.equal(Sk.WONDERS.filter(w => w.riddle).length, 3);
});

test('plunger: every pull, even the softest, puts the ball on the table', () => {
  for (const gentle of [false, true]) for (const p of [0, 0.05, 0.2, 0.5, 1]) {
    const S = P.newGame(9, 1); S.gentle = gentle; P.launch(S, p);
    let out = false;
    for (let t = 0; t < 4 && !out; t += DT) { P.tick(S, DT, [false, false]); if (S.balls[0] && S.balls[0].x < P.LANE - 0.01) out = true; }
    assert.ok(out, `power ${p}${gentle ? ' (gentle table)' : ''} reaches the table`);
  }
});

test('slingshots: only the middle of the rubber kicks, up the table, and not twice at once', () => {
  const T = P.SLINGS[0], [a, , c] = T, dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
  const nx = dy / L, ny = -dx / L;   // out from the left slingshot's face, toward the middle
  const at = (S, f) => { const b = S.balls[0]; S.wait = false; Object.assign(b, { on: 'table', x: a[0] + dx * f + nx * 0.03, y: a[1] + dy * f + ny * 0.03, vx: -nx * 1.5, vy: -ny * 1.5 }); const ev = []; for (let i = 0; i < 6; i++) ev.push(...P.tick(S, 1 / 120)); return { ev, b }; };
  const S = P.newGame(5, 1), mid = at(S, 0.5);
  assert.ok(mid.ev.some(e => e.type === 'sling'), 'a hit on the middle kicks');
  assert.ok(Math.hypot(mid.b.vx, mid.b.vy) > 1.5, 'harder than it came in');
  assert.ok(mid.b.vy < 0, 'and up the table');
  assert.ok(!at(S, 0.5).ev.some(e => e.type === 'sling'), 'struck again at once, the coil has not recovered');
  const C = P.newGame(5, 1);
  assert.ok(!at(C, 0.04).ev.some(e => e.type === 'sling'), 'a hit by the corner just bounces');
});

test('the kickback: earned, not lit each ball; waits out the ball save; throws the ball onto the table', () => {
  const S = P.newGame(13, 1); S.parts = null; P.launch(S, 0.5); run(S, 2);
  // during the ball save it lets the ball go (the save brings it back) and stays lit
  Object.assign(S.balls[0], { x: 0.065, y: 1.72, vx: 0, vy: 1.5, on: 'table' });
  S.saveUntil = S.t + 5;
  assert.ok(!run(S, 4).some(e => e.type === 'kickback'));
  assert.equal(S.kick, true, 'still lit');
  // after it, a throw up the outlane goes out over the post onto the table, not up the orbit lane
  if (S.wait) { P.launch(S, 0.5); run(S, 2); }
  S.saveUntil = 0;
  const b = S.balls[0]; Object.assign(b, { x: 0.065, y: 1.72, vx: 0, vy: 1.5, on: 'table' });
  let fired = false, top = 9, out = false;
  for (let t = 0; t < 1.6; t += 1 / 120) { if (P.tick(S, 1 / 120).some(e => e.type === 'kickback')) fired = true; top = Math.min(top, b.y); if (b.x > 0.3) out = true; }
  assert.ok(fired && out, 'out onto the table');
  assert.ok(top > 0.75, 'not up the orbit lane');
  // a new ball doesn't relight it
  P.newBall(S);
  assert.equal(S.kick, false, 'a new ball leaves it dark');
});

test('the kickback: before the moons, a figure drawn relights it', () => {
  const S = P.newGame(14, 1); S.parts = ['planets']; S.kick = false;
  const C = P.chartOf(S.win), sec = C.sections.find(q => !q.hidden), out = [];
  sec.panes.slice(1).forEach(i => { S.lit[i] = 3; });
  const i = sec.panes[0], q = C.panes[i];
  Object.assign(S.balls[0], { x: q.x, y: q.y, vx: 0.01, vy: 0, on: 'table', charge: 1 });
  S.wait = false;
  const ev = P.tick(S, 1 / 120);
  assert.ok(ev.some(e => e.type === 'constellation'), 'the figure is drawn');
  assert.ok(ev.some(e => e.type === 'kicklit') && S.kick, 'and the kickback lights');
});

test('the ramp: a ball that falls back rides the wire return to the left inlane, not down the middle', () => {
  const S = P.newGame(5, 1); S.wait = false;
  const b = S.balls[0]; Object.assign(b, { on: 'table', x: 0.22, y: 0.95, vx: 0, vy: -0.8 });
  const ev = []; let rode = false, at16 = null;
  for (let t = 0; t < 3 && at16 == null; t += 1 / 120) { ev.push(...P.tick(S, 1 / 120)); if (b.on === 'back') rode = true; if (b.on === 'table' && b.y > 1.6) at16 = b.x; }
  assert.ok(ev.some(e => e.type === 'rampback') && rode, 'it rides the return');
  assert.ok(at16 < 0.3, 'and comes down on the left, toward the flipper, not the middle');
});

test('the ramp: a made ramp comes out slowed, for a calm catch', () => {
  const S = P.newGame(5, 1); S.wait = false; S.parts = ['planets'];
  const b = S.balls[0]; Object.assign(b, { on: 'ramp', s: P.RAMP.total - 0.02, v: 4 });
  const ev = P.tick(S, 1 / 60);
  assert.ok(ev.some(e => e.type === 'climb'));
  assert.ok(Math.hypot(b.vx, b.vy) <= P.RAMP_FEEL.exitV + 0.1, "about the exit speed, not the 4 it climbed with");
});

test('the drain: a lost ball sinks under the apron lip and is gone within a moment; the lane ball never sinks', () => {
  const S = P.newGame(31, 1); P.launch(S, 0.5); S.saveUntil = 0;
  Object.assign(S.balls[0], { on: 'table', x: 0.46, y: P.DRAIN.lip - 0.01, vx: 0, vy: 1 });
  const ev = []; let sank = false;
  for (let i = 0; i < 60 && !ev.some(e => e.type === 'drain'); i++) { ev.push(...P.tick(S, 1 / 60)); if (S.balls[0] && S.balls[0].on === 'sink') sank = true; }
  assert.ok(sank, 'it sank first');
  assert.ok(ev.some(e => e.type === 'drain'), 'then drained');
  // the next ball waits in the plunger lane, beside the apron, and stays there
  assert.ok(S.wait && S.balls[0].x > P.LANE);
  for (let i = 0; i < 60; i++) P.tick(S, 1 / 60);
  assert.equal(S.balls[0].on, 'table'); assert.equal(S.ball, 2);
});

test('the orbit as refined: the spinner sits in the lane, an orbit pays more than a few half turns, and the first build is kept', () => {
  const run = vy => { const S = P.newGame(5, 1); S.parts = null; const b = S.balls[0]; Object.assign(b, { on: 'table', x: 0.077, y: P.SPINNER.y + (vy < 0 ? 0.01 : -0.01), vx: 0, vy }); b.ly = b.y; let n = 0; for (let i = 0; i < 60; i++) n += P.tick(S, 1 / 60).filter(e => e.type === 'spin').reduce((a, e) => a + e.n, 0); return n; };
  try {
    P.setOrbitLook(P.ORBIT_LOOK_V1); P.setOrbitFeel(P.ORBIT_FEEL_V1);
    assert.equal(P.SPINNER.y, 0.5); assert.equal(P.POINTS.spin, 40); assert.equal(P.POINTS.loop, 200);
    P.setOrbitLook({ spinner: 'blade' }); P.setOrbitFeel({ spin: 20, loop: 600 });
    assert.ok(P.SPINNER.y > 0.56 && P.SPINNER.y < 1.03 && P.SPINNER.x - P.SPINNER.w / 2 >= 0.04 && P.SPINNER.x + P.SPINNER.w / 2 <= P.ORBIT_X, 'in the lane');
    assert.ok(P.POINTS.loop > P.POINTS.spin * 20);
    assert.ok(run(-2.2) > 2, 'a rising ball turns it');
    assert.ok(run(1.5) > 0, 'a falling ball turns it too');
    P.setOrbitFeel({ up: true });
    assert.equal(run(1.5), 0, 'up only: a falling ball passes it by');
    assert.ok(run(-2.2) > 2);
  } finally { P.setOrbitLook({ spinner: 'blade', lane: 'channel', path: 'marks', tally: true }); P.setOrbitFeel({ spin: 20, loop: 600, up: false }); }
});

test('the sun as refined: it catches by SUN_FEEL, notes when, and the first build is kept', () => {
  const run = r => { const S = P.newGame(5, 1); S.parts = null; S.ms.sun = true; const b = S.balls[0]; Object.assign(b, { on: 'table', x: P.SUN.x + 0.035, y: P.SUN.y, vx: 0, vy: 0.01 }); P.SUN_FEEL.r = r; const ev = P.tick(S, 1 / 120); return { caught: ev.some(e => e.type === 'sun'), b }; };
  try {
    const a = run(0.04); assert.ok(a.caught && a.b.on === 'sun' && a.b.caught != null && a.b.until - a.b.caught === P.SUN_FEEL.hold);
    assert.ok(!run(0.03).caught);
    assert.deepEqual(P.SUN_FEEL_V1, { r: 0.04, hold: 0.9 });
    assert.deepEqual(Object.keys(P.SUN_LOOK_V1).sort(), Object.keys(P.SUN_LOOK).sort());
  } finally { P.SUN_FEEL.r = 0.04; }
});

test('the moon targets as refined: a hard hit drops one and notes when, the bank stands up after TARGET_FEEL.reset, the first build is kept', () => {
  const S = P.newGame(5, 1); S.parts = null; S.saveUntil = 1e9;
  const T = P.TARGETS[1], b = S.balls[0];
  Object.assign(b, { on: 'table', x: T.x - P.R - 0.01, y: (T.y1 + T.y2) / 2, vx: 1.2, vy: 0 });
  let ev = []; for (let i = 0; i < 20 && S.targets[1]; i++) ev = ev.concat(P.tick(S, 1 / 120));
  assert.ok(!S.targets[1] && ev.some(e => e.type === 'target' && e.i === 1) && S.dropAt[1] > 0);
  S.targets = [false, false, true]; Object.assign(S.balls[0], { on: 'table', x: P.TARGETS[2].x - P.R - 0.01, y: (P.TARGETS[2].y1 + P.TARGETS[2].y2) / 2, vx: 1.2, vy: 0 });
  ev = []; for (let i = 0; i < 20 && !ev.some(e => e.type === 'bank'); i++) ev = ev.concat(P.tick(S, 1 / 120));
  assert.ok(ev.some(e => e.type === 'bank') && Math.abs(S.bankAt - S.t - P.TARGET_FEEL.reset) < 0.05);
  assert.deepEqual(P.TARGET_FEEL_V1, { hit: 0.25, reset: 3 });
  assert.deepEqual(Object.keys(P.TARGET_LOOK_V1).sort(), Object.keys(P.TARGET_LOOK).sort());
});

// The chime posts (round 2 of the playfield items).
const atPost = (S, i, speed, from = 1) => {
  const Q = P.CHIME_POSTS[i], d = P.R + P.CHIMES.post + 0.02;
  S.wait = false; S.saveUntil = 1e9;
  Object.assign(S.balls[0], { x: Q.x + Q.nx * d * from, y: Q.y + Q.ny * d * from, vx: -Q.nx * speed * from, vy: -Q.ny * speed * from, on: 'table', charge: 0 });
};
test('a chime post struck from the front rings, lights, and lights the star nearest it', () => {
  const S = P.newGame(41, 6); S.parts = ['chimes'];
  atPost(S, 0, 1.2);
  const ev = run(S, 6);
  const c = ev.find(e => e.type === 'chime');
  assert.ok(c && c.i === 0 && c.lit, 'rang');
  assert.ok(S.chimes[0]);
  assert.ok(ev.some(e => e.type === 'chimestar'), 'a star lit');
  // a soft touch doesn't ring; nor does a ball from behind
  const T = P.newGame(41, 6); T.parts = ['chimes'];
  atPost(T, 1, 0.1); assert.ok(!run(T, 8).some(e => e.type === 'chime'), 'soft');
  const U = P.newGame(41, 6); U.parts = ['chimes'];
  atPost(U, 1, 1.2, -1); assert.ok(!run(U, 8).some(e => e.type === 'chime'), 'from behind');
});
test('all three chime posts ring a chord: they go dark and light the sun', () => {
  const S = P.newGame(41, 6); S.parts = ['chimes'];
  S.ms.sun = false; S.ms.relight = 99;
  S.chimes = [true, false, true];
  atPost(S, 1, 1.2);
  const ev = run(S, 6);
  const set = ev.find(e => e.type === 'chimes');
  assert.ok(set && set.got === 'sun');
  assert.ok(ev.some(e => e.type === 'sunlit' && e.by === 'chimes'));
  assert.ok(S.ms.sun); assert.deepEqual(S.chimes, []);
  // with the sun already lit, the chord pays points only
  const T = P.newGame(41, 6); T.parts = ['chimes']; T.chimes = [true, true, false];
  atPost(T, 2, 1.2);
  assert.equal(run(T, 6).find(e => e.type === 'chimes').got, 'points');
});
test('the chime posts arrive at chart 4, and stars stay clear of them', () => {
  assert.ok(!Sk.partsAt(3).includes('chimes')); assert.ok(Sk.partsAt(4).includes('chimes'));
  const S = P.newGame(41, 6); S.parts = ['moons'];
  atPost(S, 0, 1.2); assert.ok(!run(S, 8).some(e => e.type === 'chime'));
  for (const Q of P.CHIME_POSTS) assert.ok(P.blocked(Q.x, Q.y));
});
test('a lit chime post sinks: the ball passes over it until the chord', () => {
  const S = P.newGame(41, 6); S.parts = ['chimes'];
  S.chimes = [true, false, false];
  atPost(S, 0, 1.2);
  const ev = run(S, 10);
  assert.ok(!ev.some(e => e.type === 'chime'), 'no ring from a sunk post');
  const Q = P.CHIME_POSTS[0], b = S.balls[0];
  assert.ok((b.x - Q.x) * Q.nx + (b.y - Q.y) * Q.ny < 0, 'went on past it');
});

// The black hole (round 3 of the playfield items).
const nearHole = (S, vx, vy, dx = 0.03, dy = 0) => { S.wait = false; S.saveUntil = 1e9; Object.assign(S.balls[0], { x: P.HOLE.x + dx, y: P.HOLE.y + dy, vx, vy, on: 'table', charge: 0 }); };
test('a slow ball near the black hole is caught, circles in, lights the stars round it, and is hurled out', () => {
  const S = P.newGame(43, 7); S.parts = ['hole'];
  nearHole(S, -0.1, 0.3, 0.05, 0);
  const ev = run(S, 20);
  const h = ev.find(e => e.type === 'hole');
  assert.ok(h, 'caught'); assert.ok(h.n >= 1, 'stars lit');
  const b = S.balls[0];
  assert.equal(b.on, 'hole');
  // circling: still off the middle, going round
  const angs = [];
  for (let i = 0; i < 4; i++) { run(S, 6); angs.push(Math.atan2(b.y - P.HOLE.y, b.x - P.HOLE.x)); assert.ok(Math.hypot(b.x - P.HOLE.x, b.y - P.HOLE.y) > 0.005, 'not dropped yet'); }
  assert.ok(new Set(angs.map(a => a.toFixed(2))).size === 4, 'it goes round');
  const out = run(S, Math.ceil(P.HOLE.hold / DT) + 2);
  assert.ok(out.some(e => e.type === 'holeout' && e.way === 'left'), 'no flipper held: hurled round the orbit');
  assert.equal(b.on, 'table');
});
test('a flipper held while the ball waits chooses the way out', () => {
  for (const [side, way, to] of [[0, 'left', 'orbit'], [1, 'right', 'windows']]) {
    const S = P.newGame(43, 7); S.parts = ['hole'];
    nearHole(S, -0.1, 0);
    run(S, 20);
    const ev = run(S, Math.ceil(P.HOLE.hold / DT) + 2, () => side ? [false, true] : [true, false]);
    assert.ok(ev.some(e => e.type === 'holeway' && e.way === way && e.to === to));
    assert.ok(ev.some(e => e.type === 'holeout' && e.way === way));
    assert.ok(S.balls[0].vy < 0, 'flung up the table');
  }
});
test('a fast ball skims past the black hole; it is shut before chart 5 and in lit mode until a chord', () => {
  const S = P.newGame(43, 7); S.parts = ['hole'];
  nearHole(S, -3, 0, 0.06, 0.004);
  assert.ok(!run(S, 10).some(e => e.type === 'hole'));
  assert.ok(!Sk.partsAt(4).includes('hole')); assert.ok(Sk.partsAt(5).includes('hole'));
  P.setHole({ open: 'lit' });
  try {
    const T = P.newGame(43, 7); T.parts = ['hole', 'chimes'];
    assert.ok(!P.holeOpen(T));
    T.chimes = [true, true, false];
    const Q = P.CHIME_POSTS[2], d = P.R + P.CHIMES.post + 0.02;
    T.wait = false; Object.assign(T.balls[0], { x: Q.x + Q.nx * d, y: Q.y + Q.ny * d, vx: -Q.nx * 1.2, vy: -Q.ny * 1.2, on: 'table' });
    assert.ok(run(T, 6).some(e => e.type === 'holelit')); assert.ok(P.holeOpen(T));
  } finally { P.setHole({ open: 'always' }); }
});

// The orbiting moon (round 4 of the playfield items).
const atMoon = (S, speed = 1.2) => { const M = P.moonAt(S), d = P.R + P.MOON.r + 0.01; S.wait = false; S.saveUntil = 1e9; Object.assign(S.balls[0], { x: M.x, y: M.y + d, vx: 0, vy: -speed, on: 'table', charge: 0 }); };
test('the moon goes round its planet, and a ball that clips it scores a moonshot and bounces off', () => {
  const S = P.newGame(47, 6); S.parts = ['moon'];
  const a = P.moonAt(S); run(S, 30); const b = P.moonAt(S);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.01, 'it moves');
  const H = P.planetAt(S, P.MOON.host); assert.ok(Math.abs(Math.hypot(b.x - H.x, b.y - H.y) - P.MOON.orbit) < 1e-9, 'round its planet');
  S.moonA = Math.PI / 2; atMoon(S);
  const ev = run(S, 6);
  assert.ok(ev.some(e => e.type === 'moon' && e.ph === 1), 'a moonshot waxes it a phase');
  assert.ok(S.balls[0].vy > 0, 'bounced back');
});
test('four moonshots make a full moon: moonlight doubles planet points and lights a star at each strike, then wanes', () => {
  const S = P.newGame(47, 6); S.parts = ['moon'];
  const out = [];
  for (let k = 0; k < P.MOON.phases; k++) { P._inner.moonHit(S, S.balls[0], P.moonAt(S), out); }
  assert.ok(out.some(e => e.type === 'fullmoon')); assert.ok(P.moonlit(S)); assert.equal(S.moonPh, 0);
  // strike a planet in moonlight
  const B = P.planetAt(S, 0), d = P.R + B.r + 0.005; S.wait = false;
  Object.assign(S.balls[0], { x: B.x, y: B.y + d, vx: 0, vy: -1.5, on: 'table' });
  const ev = run(S, 4), hit = ev.find(e => e.type === 'bumper');
  assert.ok(hit && hit.pts >= 2 * P.POINTS.bumper, 'double'); assert.ok(ev.some(e => e.type === 'moonstar'), 'a star lit');
  S.t = S.moonUntil + 0.01; assert.ok(run(S, 1).some(e => e.type === 'moonset')); assert.ok(!P.moonlit(S));
});
test('the moon arrives at chart 6; a roll-over moon never blocks the ball', () => {
  assert.ok(!Sk.partsAt(5).includes('moon')); assert.ok(Sk.partsAt(6).includes('moon'));
  P.setMoon({ kind: 'pass' });
  try {
    const S = P.newGame(47, 6); S.parts = ['moon']; S.moonA = Math.PI / 2;
    const M = P.moonAt(S); S.wait = false; Object.assign(S.balls[0], { x: M.x - P.R - P.MOON.r - 0.01, y: M.y, vx: 1.5, vy: 0, on: 'table' });
    const ev = run(S, 4);
    assert.ok(ev.some(e => e.type === 'moon')); assert.ok(S.balls[0].vx > 1 && S.balls[0].x > M.x, 'rolled on over it');
  } finally { P.setMoon({ kind: 'solid' }); }
});
