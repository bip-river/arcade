// Orrery's machines: each one's table, its eight charts, and its own parts working, and
// Orrery itself unchanged by being one machine among several.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/games/pinballrules.js';

const DT = 1 / 60;
const ids = P.MACHINE_ORDER;
const robot = (S, secs, see = () => {}) => { const end = S.t + secs; while (S.t < end && !S.over) { if (S.wait) P.launch(S, 0.35 + P.rand(S) * 0.6); for (const e of P.tick(S, DT, P.autoKeys(S))) see(e, S); } };

test('five machines in Jack\'s order, Orrery first', () => {
  assert.deepEqual(ids, ['orrery', 'astrolabe', 'lighthouse', 'carillon', 'armillary']);
  for (const id of ids) {
    const M = P.MACHINES[id];
    assert.equal(M.charts, 8, id); assert.equal(M.need, 11, id);
    assert.ok(M.name && M.lesson && M.teaches, id);
    assert.equal(M.density.length, 33, `${id} density rows`);
  }
});

test('extra flippers: Lighthouse has three, Armillary four, each moved by its side\'s button', () => {
  const count = id => P.MACHINES[id].flippers.length;
  assert.equal(count('orrery'), 2); assert.equal(count('lighthouse'), 3); assert.equal(count('armillary'), 4);
  for (const id of ['lighthouse', 'armillary']) {
    P.useMachine(id);
    const S = P.newGame(5); S.wait = false;
    for (let k = 0; k < 20; k++) P.tick(S, DT, [false, true]);
    P.FLIPPERS.forEach((F, i) => assert.equal(Math.abs(S.flip[i].a - F.up) < 1e-6, (F.side ?? i) === 1, `${id} flipper ${i}`));
  }
  P.useMachine('orrery');
});

test('every chart on every machine: stars on the field, off blocked parts and spots, at least three figures', () => {
  for (const id of ids) {
    P.useMachine(id);
    for (let n = 1; n <= P.MACHINE.charts; n++) {
      const C = P.chartOf(n);
      assert.ok(C.panes.length >= 25, `${id} chart ${n} has ${C.panes.length} stars`);
      if (id !== 'orrery') assert.ok(C.sections.length >= (P.plateOf(n).plate ? 2 : 3), `${id} chart ${n} has ${C.sections.length} figures`);
      for (const q of C.panes) {
        if (q.rete || q.ptr != null) continue;   // stars riding a moving part
        assert.ok(P.inField(q.x, q.y) && !P.blocked(q.x, q.y), `${id} chart ${n} star at ${q.x.toFixed(3)},${q.y.toFixed(3)}`);
        for (const [x, y, r] of P.SPOTS) assert.ok(Math.hypot(q.x - x, q.y - y) >= r - 1e-9, `${id} chart ${n} star under a spot`);
      }
    }
  }
  P.useMachine('orrery');
});

test('each machine\'s charts are its own', () => {
  const at = id => { P.useMachine(id); return JSON.stringify(P.chartOf(1).panes.slice(0, 5).map(q => [q.x, q.y])); };
  const seen = new Set(ids.map(at));
  assert.equal(seen.size, ids.length);
  P.useMachine('orrery');
});

test('the robot finishes a chart on every machine', () => {
  for (const id of ids) {
    P.useMachine(id);
    const S = P.newGame(77, 1); S.parts = null; let done = false;
    robot(S, 400, e => { if (e.type === 'chart') done = true; });
    assert.ok(done, `${id}: chart 1 not finished in 400 s`);
  }
  P.useMachine('orrery');
});

test('each new part does its work: dial, lamp, bells and drum, upper deck', () => {
  const seen = {};
  for (const id of ['astrolabe', 'lighthouse', 'carillon', 'armillary']) {
    P.useMachine(id);
    const S = P.newGame(31, 2); S.parts = null;
    robot(S, 500, (e, S) => { seen[e.type] = (seen[e.type] || 0) + 1; if (id === 'armillary' && S.balls.some(b => b.on === 'table' && b.y < 0.6 && b.x > 0.17 && b.x < 0.77)) seen.deck = 1; });
  }
  for (const k of ['dial', 'beam', 'note', 'drum', 'deck']) assert.ok(seen[k], `never saw ${k}`);
  P.useMachine('orrery');
});

test('the lamp lights a few stars a climb, not the sky', () => {
  P.useMachine('lighthouse');
  const S = P.newGame(9, 1); S.wait = false; S.balls = [];
  S.beam = { t0: S.t, until: S.t + P.BEAM.secs, last: 0, n: 0 };
  const before = Object.keys(S.lit).length;
  for (let i = 0; i < 60 * 9; i++) P.tick(S, DT, [false, false]);
  assert.ok(Object.keys(S.lit).length - before <= P.BEAM.most);
  P.useMachine('orrery');
});

test('Carillon: a wrong bell does not undo the tune', () => {
  P.useMachine('carillon');
  const C = P.chartOf(1), T = C.tune, S = P.newGame(3, 1), out = [];
  assert.equal(T.length, 4);
  const other = [0, 1, 2, 3, 4].find(i => i !== T[1]);
  P._inner.bell(S, T[0], out); P._inner.bell(S, other, out); P._inner.bell(S, T[1], out);
  assert.equal(S.tune, other === T[1] ? 3 : 2);
  P._inner.bell(S, T[2], out); P._inner.bell(S, T[3], out);
  assert.ok(out.some(e => e.type === 'tune'));
  P.useMachine('orrery');
});

test('Astrolabe: every chart keeps one figure inside the ring, and no part it lacks is asked for', () => {
  P.useMachine('astrolabe');
  const R = P.RING;
  for (let n = 1; n <= 8; n++) {
    if (!P.plateOf(n).inner) continue;
    const C = P.chartOf(n), fig = C.sections[0];
    assert.ok(fig && fig.panes.every(i => Math.hypot(C.panes[i].x - R.x, C.panes[i].y - R.y) < R.r), `chart ${n}`);
  }
  const S = P.newGame(1); S.parts = null;
  assert.equal(P.partOn(S, 'moons'), false); assert.equal(P.partOn(S, 'lock'), false); assert.equal(P.partOn(S, 'spinner'), true);
  assert.equal(P.word('Shoot the sun'), 'Shoot the hub');
  P.useMachine('orrery');
  assert.equal(P.partOn(S, 'moons'), true); assert.equal(P.word('Shoot the sun'), 'Shoot the sun');
});

test('Astrolabe plates: each chart changes the moving parts and asks its own thing', () => {
  P.useMachine('astrolabe');
  const titles = [1, 2, 3, 4, 5, 6, 7, 8].map(n => P.chartOf(n).title);
  assert.equal(new Set(titles).size, 8);
  // the table follows the chart: a slow ring on plate 1, a fast one on plate 8
  let S = P.newGame(3, 1); assert.equal(P.RING.period, 20);
  S = P.newGame(3, 8); assert.equal(P.RING.period, 10);
  P.nextWindow(S); assert.equal(P.RING.period, 20, 'after 8 comes 1 again');
  // stars ride the ring on The Rete
  S = P.newGame(3, 2); const C = P.chartOf(2), q = C.panes.find(o => o.rete), x0 = q.x;
  for (let i = 0; i < 60; i++) P.tick(S, 1 / 60, [false, false]);
  assert.notEqual(q.x, x0);
  // hidden stars stay dark until the hub is hit
  S = P.newGame(3, 7); const H = P.chartOf(7), h = H.panes.findIndex(o => o.hide);
  assert.ok(h >= 0 && !S.shown);
  // one gate open: only gate 0 is a gap at first
  S = P.newGame(3, 5); S.ring = 0;
  assert.equal(P.ringGap(S, P.RING.x + P.RING.r, P.RING.y), true);
  assert.equal(P.ringGap(S, P.RING.x - P.RING.r, P.RING.y), false);
  P.useMachine('orrery');
});
