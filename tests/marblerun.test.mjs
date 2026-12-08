// Marble run's rules and courses, with no screen: every course can be finished, the
// track's edge is a fall, rails hold, slopes pull, rings bring the marble back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, course, newRun, stepRun, pilot, under, saved, studCount, VIEW, R, FALL_TIME, SET_TIME } from '../js/games/marblecourses.js';
import { fmtClock } from '../js/games/marblerun.js';

const DT = 1 / 60;
function fly(c, { pace = 1, limit = 240 } = {}) {
  const S = newRun(c), p = pilot(c, { pace });
  const seen = [];
  for (let n = 0; S.state !== 'done' && n < limit * 60; n++) { const l = p(S); for (const e of stepRun(S, c, l.x, l.y, DT)) seen.push(e.type); }
  return { S, seen };
}
const roll = (S, c, x, y, secs) => { const out = []; for (let n = 0; n < secs * 60; n++) out.push(...stepRun(S, c, x, y, DT)); return out; };

test('a careful player finishes every course without a fall, inside its brass time', () => {
  for (const c of COURSES) {
    const { S, seen } = fly(c);
    assert.equal(S.state, 'done', `${c.name} finished`);
    assert.equal(S.falls, 0, `${c.name} without a fall`);
    assert.ok(S.t < c.brass, `${c.name}: ${S.t.toFixed(1)} s is inside the brass time of ${c.brass}`);
    assert.ok(S.t > c.brass * 0.3, `${c.name}: the brass time of ${c.brass} is not far beyond a careful ${S.t.toFixed(1)} s`);
    assert.equal(seen.filter(t => t === 'ring').length, c.rings.length - 1, `${c.name}: every ring reached`);
    assert.equal(S.far, 1);
  }
});

test('every course fits the screen, and everything on it sits on the track', () => {
  for (const c of COURSES) {
    for (const f of c.floors) assert.ok(Math.min(f.x1, f.x2) - f.w / 2 >= 4 && Math.max(f.x1, f.x2) + f.w / 2 <= VIEW - 4, `${c.name}: track inside the screen`);
    for (const o of [...c.rings, ...c.studs, ...c.pegs, ...c.holes, c.start, c.goal]) assert.ok(under(c, o.x, o.y), `${c.name}: on the track at ${o.x | 0},${o.y | 0}`);
    // holes and pegs leave room for the marble to pass on at least one side
    for (const h of [...c.holes.filter(h => !h.goal), ...c.pegs]) {
      const room = [-1, 1].some(side => { for (let d = h.r + R; d < h.r + 5 * R; d += 2) if (!under(c, h.x + side * d, h.y)) return d - h.r > 2 * R + 4; return true; });
      assert.ok(room, `${c.name}: room beside ${h.x | 0},${h.y | 0}`);
    }
    for (let i = 1; i < c.rings.length; i++) assert.ok(c.rings[i].y > c.rings[i - 1].y - 40, `${c.name}: rings run down the course`);
    assert.ok(c.studs.length >= 10, `${c.name} has studs`);
    assert.ok(c.brass > 0 && c.name);
  }
  assert.equal(COURSES.length, 8);
  assert.equal(course(3).id, 3);
});

test('rolling off the edge is a fall: back to the last ring, and the clock keeps running', () => {
  const c = course(3), S = newRun(c);                 // The Narrows has no rails
  let n = 0;
  while (S.state === 'roll' && n++ < 300) stepRun(S, c, -1, 0, DT);
  assert.equal(S.state, 'fall');
  assert.equal(S.falls, 1);
  const t = S.t;
  roll(S, c, 0, 0, FALL_TIME + SET_TIME + 0.1);
  assert.equal(S.state, 'roll');
  assert.ok(Math.hypot(S.ball.x - c.rings[0].x, S.ball.y - c.rings[0].y) < 1 && S.ball.vx === 0);
  assert.ok(S.t > t + FALL_TIME);
});

test('a later ring is where the marble comes back to', () => {
  const c = course(3), S = newRun(c), p = pilot(c);
  for (let n = 0; S.ring < 1 && n < 6000; n++) { const l = p(S); stepRun(S, c, l.x, l.y, DT); }
  assert.equal(S.ring, 1);
  let n = 0;
  while (S.state === 'roll' && n++ < 600) stepRun(S, c, 1, 0, DT);
  assert.equal(S.state, 'fall');
  roll(S, c, 0, 0, FALL_TIME + SET_TIME + 0.1);
  assert.ok(Math.hypot(S.ball.x - c.rings[1].x, S.ball.y - c.rings[1].y) < 1);
});

test('a brass rail holds the marble on the track', () => {
  const c = course(1), S = newRun(c);                 // railed both sides at the top
  roll(S, c, 0, 1, 0.4);
  const hits = roll(S, c, -1, 0, 2).filter(e => e.type === 'hit');
  assert.equal(S.falls, 0);
  assert.ok(hits.length >= 1, 'it knocks on the rail');
  roll(S, c, 1, 0, 2);
  assert.equal(S.falls, 0);
});

test('a slope pulls the marble with the phone held level', () => {
  const c = course(4), S = newRun(c);                 // Downhill: the slope starts a little below the start
  const f = c.floors.find(f => f.slope > 0);
  S.ball.x = (f.x1 + f.x2) / 2; S.ball.y = (f.y1 + f.y2) / 2;
  const y = S.ball.y;
  roll(S, c, 0, 0, 0.5);
  assert.ok(S.ball.y > y + 15, 'it rolled downhill by itself');
  const flat = newRun(c);
  roll(flat, c, 0, 0, 0.5);
  assert.equal(flat.ball.y, c.start.y, 'on the level it stays put');
});

test('a hole is a fall, the cup is the finish, and studs are counted once', () => {
  const c = course(7), S = newRun(c), h = c.holes.find(h => !h.goal);
  S.ball.x = h.x; S.ball.y = h.y - h.r - 4;
  const out = roll(S, c, 0, 1, 0.5).map(e => e.type);
  assert.ok(out.includes('fall') && S.how === 'hole');
  const T = newRun(c);
  T.ball.x = c.goal.x; T.ball.y = c.goal.y - 30;
  const end = roll(T, c, 0, 1, 1).map(e => e.type);
  assert.ok(end.includes('done') && T.state === 'done');
  const t = T.t;
  roll(T, c, 0, 1, 0.5);
  assert.equal(T.t, t, 'the clock stops in the cup');
  const { S: full } = fly(course(1));
  assert.equal(studCount(full), course(1).studs.length, 'the middle of course 1 collects every stud');
});

test('a run can be saved and carried on from its last ring', () => {
  const c = course(2), S = newRun(c), p = pilot(c);
  for (let n = 0; S.ring < 1 && n < 6000; n++) { const l = p(S); stepRun(S, c, l.x, l.y, DT); }
  const back = newRun(c, JSON.parse(JSON.stringify(saved(S))));
  assert.equal(back.ring, 1);
  assert.equal(back.t, S.t);
  assert.deepEqual(back.studs, S.studs);
  assert.ok(Math.hypot(back.ball.x - c.rings[1].x, back.ball.y - c.rings[1].y) < 1);
  assert.equal(newRun(c, { ring: 99, t: 3, falls: 2, studs: [] }).ring, c.rings.length - 1, 'a bad ring number is held to the course');
});

test('the same leans give the same run', () => {
  const a = fly(course(5)).S, b = fly(course(5)).S;
  assert.equal(a.t, b.t);
  assert.equal(a.ball.x, b.ball.x);
});

test('times read as minutes, seconds and tenths', () => {
  assert.equal(fmtClock(0), '0:00.0');
  assert.equal(fmtClock(14.25), '0:14.2');
  assert.equal(fmtClock(75.96), '1:15.9');
  assert.equal(fmtClock(20.3), '0:20.3');
});
