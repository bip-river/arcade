// Bell drops (a music toy): bars, marbles, notes, the band and the ideas.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };

const B = await import('../js/games/belldrops.js');

test('a shorter bar rings higher, and every note is in the mood', () => {
  for (let d = 1; d < B.DEGREES; d++) {
    assert.ok(B.barLen(d) < B.barLen(d - 1));
    for (const m of B.MOOD_IDS) assert.ok(B.pitchOf(d, m) > B.pitchOf(d - 1, m));
  }
  for (let d = 0; d < B.DEGREES; d++) assert.equal(B.degreeFor(B.barLen(d)), d);
  const b = B.laid(100, 100, 190, 100);
  assert.equal(Math.round(Math.hypot(b.x2 - b.x1, b.y2 - b.y1)), Math.round(B.barLen(b.d)));
  for (const m of B.MOOD_IDS) for (let d = 0; d < B.DEGREES; d++) assert.ok(B.MOODS[m].scale.includes((B.pitchOf(d, m) - 62 + 120) % 12));
});

test('the first machine rings its bells in a cascade, and marbles leave the room', () => {
  const world = { bars: B.machineBars(B.MACHINES[0]), balls: [] };
  const rang = [];
  let t = 0, rnd = 0.5;
  for (let i = 0; i < 6 * 60; i++) {
    if (i % 50 === 0) world.balls.push(B.drop(200, () => rnd));
    B.step(world, 1 / 60, 560, k => rang.push(k), t);
    t += 1 / 60;
  }
  assert.ok(new Set(rang).size >= 3, `rang ${[...new Set(rang)]}`);
  // with no more drops, every marble rolls off the bars and out of the room
  for (let i = 0; i < 15 * 60; i++) { B.step(world, 1 / 60, 560, () => {}, t); t += 1 / 60; }
  assert.equal(world.balls.length, 0);
});

test('the band follows the bells, and rests when none ring', () => {
  assert.deepEqual(B.bandAt([], 0, 'wistful'), []);
  const out = B.bandAt([7, 3, 5], 0, 'wistful');
  assert.equal(out[0].midi, B.pitchOf(3, 'wistful', 38));
  assert.equal(out.filter(o => o.part === 'pad').length, 2);
  assert.equal(B.bandAt([3], 1, 'wistful').length, 1);
});

test('ideas: a falling tune, and machines saved and read back', () => {
  assert.ok(B.falling([7, 5, 2]));
  assert.ok(!B.falling([7, 5, 6, 8]));
  assert.ok(B.IDEAS.length >= 15 && B.IDEAS.every(i => i.text && typeof i.met === 'function'));
  const bars = B.machineBars(B.MACHINES[1]), m = B.machine(bars, 200, 'celtic', 'walk', 'x');
  assert.ok(B.validMachine(m));
  const back = B.barsOf(JSON.parse(JSON.stringify(m)));
  assert.equal(back.length, bars.length);
  assert.ok(Math.abs(back[0].x1 - bars[0].x1) < 0.1);
  assert.ok(!B.validMachine({ v: 1, bars: [[1, 2]], mood: 'bright', speed: 'walk', spout: 3 }));
  // a version 1 save (one spout, bells only) still opens, with its spout first and on
  const old = { v: 1, bars: [[100, 100, 200, 120, 4]], spout: 150, mood: 'bright', speed: 'walk', name: '' };
  assert.ok(B.validMachine(old));
  assert.equal(B.barsOf(old)[0].kind, 'bell');
  assert.deepEqual(B.spoutsOf(old)[0], [150, true]);
  assert.equal(B.spoutsOf(old).filter(s => s[1]).length, 1);
  // springs, funnels and three spouts survive a save
  const mixed = [B.mkBar(200, 200, 0.2, 3), B.sprung(100, 300, 180, 310), B.funnelAt(300, 260)];
  const sp = [[200, true], [100, true], [330, false]];
  const m2 = JSON.parse(JSON.stringify(B.machine(mixed, sp, 'bright', 'slow')));
  assert.ok(B.validMachine(m2));
  assert.deepEqual(B.barsOf(m2).map(b => b.kind), ['bell', 'spring', 'funnel']);
  assert.deepEqual(B.spoutsOf(m2), sp);
});

test('a spring throws a marble back up without a note, and a funnel drops it straight', () => {
  // a flat spring under the spout: the marble comes back up near where it fell from, but
  // never higher (no marble is trapped bouncing for ever)
  const world = { bars: [B.sprung(150, 300, 250, 300)], balls: [B.drop(200, () => 0.5)] };
  let top = Infinity, fell = false, hits = 0, t = 0;
  for (let i = 0; i < 4 * 60; i++) {
    B.step(world, 1 / 60, 800, () => { hits++; }, t); t += 1 / 60;
    const b = world.balls[0];
    if (!b) break;
    if (b.vy > 0 && b.y > 250) fell = true;
    if (fell && b.vy < 0) top = Math.min(top, b.y);
  }
  assert.ok(hits >= 1);
  assert.ok(top < 200 && top > B.TOP - 8, `rose to ${top}`);
  // a marble falling well off to the side of a funnel's foot leaves straight down through it
  const w2 = { bars: [B.funnelAt(200, 200)], balls: [{ ...B.drop(176, () => 0.5) }] };
  let through = false;
  for (let i = 0; i < 3 * 60; i++) {
    B.step(w2, 1 / 60, 800, () => {}, i / 60);
    const b = w2.balls[0];
    if (!b) break;
    if (b.y > 260) { through = Math.abs(b.x - 200) < 8; break; }
  }
  assert.ok(through, 'came out of the funnel foot');
  assert.ok(w2.balls[0].funneled);
});

test('a struck bell bar starts and ends quietly (no click)', () => {
  const s = B.bellBar(440, 0.7, 1, 8000);
  assert.ok(Math.abs(s[s.length - 1]) < 0.01);
  assert.ok(Math.max(...s.slice(0, 4000).map(Math.abs)) > 0.1);
});

test('pieces on trial: a seesaw sends marbles left then right, a cup holds them, a round bell throws them off', () => {
  // seesaw under the spout: marbles leave by turns on each side
  const w = { bars: [B.seesawAt(200, 200)], balls: [] }, sides = [];
  let t = 0;
  for (let i = 0; i < 8 * 60; i++) {
    if (i % 60 === 0) w.balls.push(B.drop(200, () => 0.5));
    B.step(w, 1 / 60, 800, () => {}, t); t += 1 / 60;
    for (const b of w.balls) if (b.y > 260 && !b.side) { b.side = b.x < 200 ? 'L' : 'R'; sides.push(b.side); }
  }
  assert.ok(sides.length >= 4, `sides ${sides}`);
  for (let i = 1; i < sides.length; i++) assert.notEqual(sides[i], sides[i - 1], `sides ${sides.join('')}`);
  // a closed cup holds its marble; open, it lets it fall
  const c = { bars: [B.cupAt(200, 200)], balls: [B.drop(200, () => 0.5)], cupOpen: false };
  for (let i = 0; i < 3 * 60; i++) B.step(c, 1 / 60, 800, () => {}, i / 60);
  assert.equal(c.balls.length, 1); assert.ok(c.balls[0].y < 201);
  c.cupOpen = true;
  for (let i = 0; i < 2 * 60; i++) B.step(c, 1 / 60, 800, () => {}, 3 + i / 60);
  assert.equal(c.balls.length, 0);
  // a round bell rings and throws the marble clear
  const r = { bars: [B.roundAt(203, 200, 4)], balls: [B.drop(200, () => 0.5)] };
  let rang = 0;
  for (let i = 0; i < 2 * 60; i++) B.step(r, 1 / 60, 300, () => { rang++; }, i / 60);
  assert.ok(rang >= 1);
  assert.equal(r.balls.length, 0);
});

test('instruments: each bar keeps its instrument through a save, and each sits in its own range', () => {
  const bars = [{ ...B.mkBar(200, 200, 0.2, 3), inst: 'marimba' }, { ...B.mkBar(200, 300, 0.2, 5), inst: 'glass' }, B.mkBar(100, 300, 0, 1)];
  const back = B.barsOf(JSON.parse(JSON.stringify(B.machine(bars, 200, 'wistful', 'walk'))));
  assert.deepEqual(back.map(b => b.inst), ['marimba', 'glass', 'bell']);
  assert.ok(B.regOf('marimba') < B.regOf('bell') && B.regOf('bell') < B.regOf('glass'));
  for (const inst of B.INST_IDS) {
    if (inst === 'bell') continue;
    const s = B.instSound(inst, 330, 0.7, 2, 8000);
    assert.ok(Math.abs(s[s.length - 1]) < 0.01, `${inst} ends quietly`);
  }
});

test('every tune machine plays each of its notes on a clean column', async () => {
  const { TUNES, tuneMachine, barsOf, tuneColumns, cardOf, validMachine } = await import('../js/games/belldrops.js');
  for (const t of TUNES) {
    const m = tuneMachine(t.id);
    assert.ok(validMachine(m), t.id);
    const cols = tuneColumns(barsOf(m), 440), card = cardOf(t.id);
    for (const d of new Set(card.notes.map(n => n.d))) {
      const c = cols.get(d);
      assert.ok(c && c.clean, `${t.id}: note ${d} has a clean column`);
    }
    assert.equal(card.len % (t.beats * 4), 0, `${t.id}: whole bars`);
  }
});

test('tunes stay in the public domain and in range', async () => {
  const { TUNES, tuneScale, parseChords, parseNotes } = await import('../js/games/belltunes.js');
  for (const t of TUNES) {
    const year = Number((/(\d{4})/.exec(t.by) || [])[1]);
    assert.ok(year && year < 1900, `${t.id}: published ${year}`);
    const s = tuneScale(t);
    assert.ok(s.notes.every(n => n.d >= 0 && n.d <= 9), t.id);
    const len = parseNotes(t.notes).len, cl = parseChords(t.chords).reduce((a, c) => a + c.len, 0);
    assert.ok(cl === 0 || cl === len, `${t.id}: chords cover the tune`);
  }
});
