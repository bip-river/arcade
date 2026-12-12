// Marble wheel: the tunes lay out as written, rows let go a fall early so marbles strike on
// the beat, taps find the hole under the finger, and wheels keep and change safely.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, parseNotes, tuneWheel, harmonize, chordAt, footFor, stepOf, midiAt } from '../js/games/marblewheel/tunes.js';
import { TUNE, TODAY, REL, layout, fallTime, rowAngle, holeAt, releases, wheelOf, fitsOn, recol, validWheel, sameWheel, changes, midiOf, addable, launch, fly, marbleR, colX, cellKey } from '../js/games/marblewheel/wheel.js';

test('every tune is whole bars of eighth notes, in its key, and fits its bells', () => {
  for (const t of TUNES) {
    const { notes, len } = parseNotes(t.notes);
    assert.equal(len % (t.beats * 4), 0, `${t.id}: whole bars`);
    assert.equal(len / (t.beats * 4), 8, `${t.id}: eight bars to a turn`);
    for (const n of notes) { assert.equal(n.t % 2, 0, `${t.id}: on an eighth`); assert.notEqual(stepOf(n.midi, t.key), null, `${t.id}: in the key`); }
    const w = tuneWheel(t, t.need || 8);
    assert.ok(w, `${t.id} fits`);
    // every note comes back out of the wheel as the same pitch at the same time
    const voices = t.voices || [0];
    for (const n of notes) for (const v of voices) {
      const row = (n.t / 2 + v) % w.rows, hits = w.cells.map(s => s.split(':').map(Number)).filter(([r]) => r === row).map(([, c]) => midiAt(w.foot + c, w.key));
      assert.ok(hits.includes(n.midi), `${t.id}: note at ${n.t}`);
    }
  }
});

test('the lowest bell sits on the tonic where it can', () => {
  assert.equal(footFor(0, 4, 8), 0);
  assert.equal(footFor(-3, 4, 8), -3);         // Amazing Grace: from the fifth below
  assert.equal(footFor(0, 9, 8), null);
  assert.equal(midiOf(wheelOf('ode', 8), 0), 62);   // D4: do
  assert.ok(!fitsOn('frere', 8) && fitsOn('frere', 10));
});

test('the band picks chords that hold the tune', () => {
  const w = wheelOf('ode', 8), ch = harmonize(w);
  assert.equal(ch.length, 16);
  assert.equal(ch[0].name, 'I');
  assert.equal(chordAt(ch, 63), ch[15].name);
  // a bar of nothing but the fifth's notes gets V
  const v = harmonize({ ...w, cells: ['0:4', '2:6', '4:1', '6:4'] });
  assert.equal(chordAt(v, 0), 'V');
});

test('a row lets go a fall early, so it strikes on its beat', () => {
  const lay = layout(700), rows = 64, rate = 84 * 2 / 60, r = marbleR(lay, rows, 8), tf = fallTime(lay, r), lead = tf * rate;
  // row 5 is at the release angle when τ = 5 - lead
  assert.ok(Math.abs(rowAngle(5, 5 - lead, rows, lead) - REL) < 1e-9);
  const rel = releases(4.2 - lead, 5.1 - lead, lead);
  assert.deepEqual(rel.map(x => x.k), [5]);
  // the marble's fall: let go at t=1, it is at its bell at t=1+tf
  const m = launch(lay, 2, 8, colX(lay, 8, 2), r, 1, 1);
  assert.ok(Math.abs(m.hit - (1 + tf)) < 1e-9);
  fly(lay, m, 0.016, 1 + tf - 1e-6);
  assert.ok(Math.abs(m.y - (lay.bellY - r)) < 0.1, 'it meets the bell as the note sounds');
  for (let t = 1 + tf; t < 6; t += 1 / 60) fly(lay, m, 1 / 60, t);
  assert.equal(m.phase, 'wait', 'it rolls down the gutter to the lift');
});

test('a tap finds the hole under the finger', () => {
  const lay = layout(700), w = wheelOf('ode', 8), lead = 1.3, tau = 10.25;
  for (const k of [12, 14, 20]) for (const c of [0, 3, 7]) {
    const a = rowAngle(k, tau, w.rows, lead);
    if (Math.abs(a) > 1) continue;
    const h = holeAt(lay, w, tau, lead, colX(lay, 8, c) + 3, lay.cy + lay.R * Math.sin(a) + 2);
    assert.deepEqual(h, { row: k % w.rows, col: c });
  }
  assert.equal(holeAt(lay, w, tau, lead, 5, lay.cy), null);
});

test('wheels change bells, keep and check safely', () => {
  const w = wheelOf('grace', 8), w10 = recol(w, 10);
  assert.equal(w10.cols, 10);
  const pitches = x => x.cells.map(s => { const [r, c] = s.split(':').map(Number); return `${r}:${midiAt(x.foot + c, x.key)}`; }).sort();
  assert.deepEqual(pitches(w10), pitches(w));
  assert.deepEqual(pitches(recol(w10, 8)), pitches(w));
  assert.ok(validWheel(w) && validWheel(w10));
  assert.ok(!validWheel({ ...w, cells: ['99:1'] }));
  assert.ok(!validWheel({ ...w, v: 2 }));
  assert.ok(sameWheel(w, { ...w, cells: [...w.cells].reverse() }));
  assert.deepEqual(changes(w), { added: 0, taken: 0 });
  assert.deepEqual(changes({ ...w, cells: [...w.cells.slice(1), cellKey(1, 7)] }), { added: 1, taken: 1 });
});

test('the five-note wheel leaves out the fourth and seventh', () => {
  const w = wheelOf('ode', 8);
  try {
    TUNE.scale = 'five';
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].filter(c => addable(w, c)), [0, 1, 2, 4, 5, 7]);
  } finally { Object.assign(TUNE, TODAY); }
});
