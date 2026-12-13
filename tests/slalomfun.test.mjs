// Slalom's comedy: drawing only, off by default, varied, and it never touches the run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FUN, FUN_V1, FUN_PICK, FUN_IDS, setFun, choose, funStep, acting, gagOf, memo } from '../js/games/slalomfun.js';
import { newCourse, step, steer, follow } from '../js/games/slalom.js';

const DT = 1 / 60;

test('off by default: the game as before', () => {
  assert.equal(FUN.on, false);
  assert.deepEqual(FUN.w, {});
  assert.equal(FUN_V1.on, false);
});

test('a gag never comes twice running when another fits', () => {
  setFun({ ...FUN_PICK, w: { ...FUN_PICK.w } });
  let last = null;
  for (let i = 0; i < 400; i++) { const g = choose(['1a', '1b', '1c', '1d'], i * 977, last); assert.notEqual(g, last); last = g; }
  setFun({ ...FUN_V1, w: {} });
});

test('the comedy only watches: a run skis the same with it on', () => {
  const run = on => {
    setFun(on ? { ...FUN_PICK, w: { ...FUN_PICK.w } } : { ...FUN_V1, w: {} });
    const S = newCourse(13), log = [];
    for (let i = 0; i < 60 * 40 && !S.ended; i++) {
      steer(S, follow(S) + (i % 240 < 30 ? 30 : 0));   // swerve now and then, to fall and graze
      step(S, DT);
      if (on) { funStep(S, S.obs.filter(t => Math.abs(t.y - S.y) < 5).map(t => [t, Math.hypot(t.x - S.x, t.y - S.y) - 3])); acting(S); }
      if (i % 30 === 0) log.push([S.x, S.y, S.time, S.falls, S.made].map(v => Math.round(v * 1000)));
    }
    return { log, S };
  };
  const a = run(false), b = run(true);
  assert.deepEqual(b.log, a.log);
  assert.ok(b.S.falls > 0, 'the swerves made it fall');
  assert.ok(gagOf(b.S.fall) || memo(b.S).last, 'and a fall got a gag');
  setFun({ ...FUN_V1, w: {} });
});

test('every gag has an id on the options page', () => {
  assert.equal(new Set(FUN_IDS).size, FUN_IDS.length);
  for (const id of FUN_IDS) assert.ok(id[0] === '9' ? FUN_PICK.w[id] === 0 : FUN_PICK.w[id] > 0, id);
});
