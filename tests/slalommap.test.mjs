// Slalom's trail map (element 25; Jack, 2026-12-14, "a for all"): the courses as signs on a
// paper mountain, the lists a tap away, "Next course" in the menu. Checked here without a page:
// where the signs go, what each says, and which course comes next.
import { test } from 'node:test';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };
import assert from 'node:assert/strict';
const M = await import('../js/games/slalom.js');
import { spot, VW, VH, LODGE, BOWL } from '../js/games/slalommap.js';
import { stats } from '../js/core/store.js';

const win = (n, medal = 1, extra = {}) => stats.put(M.courseKey(n), { ...stats.get(M.courseKey(n)), played: 1, won: 1, bestTime: 61.2, medal, allGates: true, noFalls: true, ...extra });

test('map: today stays the lists until the page picks', () => {
  assert.equal(M.MAP.on, false);
  assert.deepEqual(M.MAP, M.MAP_V1);
  assert.equal(M.MAP_READ.first, 'map');
});

test('map: every course has a sign, on its own run, with Today\'s and the Open hill', () => {
  const signs = M.mapSigns();
  const courses = signs.filter(s => typeof s.run === 'number').map(s => s.id).sort((a, b) => a - b);
  const all = M.allRuns().flatMap((_, r) => M.coursesOf(r)).sort((a, b) => a - b);
  assert.deepEqual(courses, all);
  assert.ok(signs.some(s => s.run === 'daily') && signs.some(s => s.run === 'open'));
  for (const s of signs) if (typeof s.run === 'number') assert.equal(s.name, M.courseName(s.id));
});

test('map: signs sit on the mountain, apart enough to tap', () => {
  const signs = M.mapSigns();
  const ps = signs.map(s => (s.run === 'daily' ? LODGE : s.run === 'open' ? BOWL : spot(s.run, s.k, s.n)));
  for (const p of ps) assert.ok(p.x > 20 && p.x < VW - 20 && p.y > 60 && p.y < VH - 40, JSON.stringify(p));
  // 44 px on a 390 px phone is about 45 map units down the hill
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const d = Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y);
    assert.ok(d >= 45, `${signs[i].name} and ${signs[j].name} are ${d.toFixed(1)} apart`);
  }
  // Green lowest, Double black highest
  const meanY = r => { const q = signs.filter(s => s.run === r).map(s => spot(r, s.k, s.n).y); return q.reduce((a, b) => a + b, 0) / q.length; };
  assert.ok(meanY(0) > meanY(1) && meanY(1) > meanY(2) && meanY(2) > meanY(3));
});

test('map: a sign shows its medal, best and goals once finished; a closed run says why', () => {
  win(1, 4, { challenge: true });
  const s = M.mapSigns({ mode: 'course', course: 1 }).find(q => q.id === 1);
  assert.equal(s.medal, 4);
  const met = M.goalsMet(stats.get(M.courseKey(1)));
  assert.deepEqual(s.goals, [met.filter(Boolean).length, met.length]);
  assert.ok(s.goals[0] >= 3);
  assert.ok(s.best && s.here);
  const black = M.mapSigns().find(q => q.id === 13);
  assert.equal(black.open, M.runOpen(2));
  if (!black.open) assert.equal(black.why, 'Finish Blue to open');
  const fresh = M.mapSigns().find(q => q.id === 2);
  assert.equal(fresh.goals, null);
});

test('map: next course follows the run, stops at the summit, waits for a closed run', () => {
  assert.equal(M.nextCourse(1), 2);
  assert.equal(M.nextCourse(24), null);
  if (!M.runOpen(1)) assert.equal(M.nextCourse(6), null);
  for (let n = 1; n <= 6; n++) win(n);
  assert.ok(M.runOpen(1));
  assert.equal(M.nextCourse(6), 7);
  const bc = M.coursesOf(M.RUNS.length);
  assert.equal(M.nextCourse(bc[bc.length - 1]), null);
});
