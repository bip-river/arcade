// Rolling staff: the tunes sit on the staff as written, the marble lands on each bell as it
// rings, and the band's chords fit what the player writes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/games/rollingstaff/rules.js';

test('the staff: steps and notes agree', () => {
  assert.equal(R.midiOfStep(0), 60);              // middle C
  assert.equal(R.midiOfStep(2), 64);              // E4, the bottom line
  assert.equal(R.midiOfStep(10), 77);             // F5, the top line
  assert.equal(R.midiOfStep(-2), 57);             // A3
  for (let s = R.S_LO; s <= R.S_HI; s++) assert.equal(R.stepOfMidi(R.midiOfStep(s)), s);
  assert.equal(R.stepOfMidi(61), null);           // C sharp is not on this staff yet
  assert.deepEqual(R.ledgersFor(-2), [0, -2]);
  assert.deepEqual(R.ledgersFor(12), [12]);
  assert.deepEqual(R.ledgersFor(1), []);
  assert.equal(R.nameOf(0), 'C4');
});

test('every tune fits the staff, in C, and keeps its own melody', () => {
  for (const t of R.TUNES) {
    const p = R.staffTune(t), { notes } = R.parseNotes(t.notes);
    assert.equal(p.notes.length, notes.length, t.id);
    for (const n of p.notes) assert.ok(n.s >= R.S_LO && n.s <= R.S_HI, t.id);
    // the same shape: each interval, in semitones, is as written
    const sh = R.midiOfStep(p.notes[0].s) - notes[0].midi;
    p.notes.forEach((n, i) => assert.equal(R.midiOfStep(n.s) - notes[i].midi, sh, `${t.id} note ${i}`));
    assert.equal(((sh + t.key) % 12 + 12) % 12, 0, `${t.id} is moved to C`);
    // whole bars, the last one short by the lead-in where there is one, as written
    assert.ok(p.len % p.bar === 0 || (p.len - p.pick) % p.bar === 0 || (p.len + p.pick) % p.bar === 0, `${t.id}: whole bars`);
  }
  // Ode to Joy's first bar, read off the staff
  assert.deepEqual(R.staffTune(R.TUNE_BY.ode).notes.slice(0, 4).map(n => R.letterOf(n.s)), ['E', 'E', 'F', 'G']);
});

test('the marble lands on each bell exactly when it rings, and clears the higher one between', () => {
  const ls = R.leads([{ t: 0, s: 4 }, { t: 4, s: 8 }, { t: 4, s: 2 }, { t: 12, s: 3 }]);
  assert.deepEqual(ls, [{ t: 0, s: 4 }, { t: 4, s: 8 }, { t: 12, s: 3 }]);
  for (const motion of ['hop', 'roll']) {
    for (const b of ls) {
      const m = R.marbleAt(ls, b.t, motion);
      assert.ok(Math.abs(m.s - b.s) < 1e-9 && Math.abs(m.lift) < 1e-9, `${motion} at ${b.t}`);
    }
  }
  for (let t = 0.5; t < 4; t += 0.5) { const m = R.marbleAt(ls, t, 'hop'); assert.ok(m.s + m.lift >= 4 - 1e-9, 'hop stays above the lower bell'); }
  const mid = R.marbleAt(ls, 2, 'hop'); assert.ok(mid.s + mid.lift > 8, 'and rises over the higher one');
  assert.equal(R.marbleAt(ls, 3, 'sweep').t, 3);
});

test('the band: the tune’s own chords while a bar is as written, a fitting one once it changes', () => {
  const tune = R.TUNE_BY.twinkle, p = R.staffTune(tune), piece = { ...p, orig: p.notes };
  const as = R.bandChords(p.notes, piece);
  assert.deepEqual(as.map(c => c.c), p.chords.map(c => c.c));
  // change bar 1 to all F and A: the band leaves C for a chord with them in it
  const mine = p.notes.filter(n => n.t >= 16).concat([0, 4, 8, 12].map(t => ({ t, s: t % 8 ? p.notes[0].s + 5 : p.notes[0].s + 3 })));
  const ch = R.bandChords(mine, piece);
  assert.ok(['IV', 'ii'].includes(ch[0].c), ch[0].c);
  assert.deepEqual(ch.slice(1).map(c => c.c), as.slice(1).map(c => c.c));
  // an empty bar keeps the chord before it, quietly
  const gap = R.bandChords(p.notes.filter(n => n.t < 16 || n.t >= 32), piece);
  assert.ok(gap.find(c => c.t === 16).rest);
  // every chord the band plays sits under the melody
  for (const id of R.CHORD_IDS) { const v = R.voicing(id); assert.ok(v.bass < 48 && v.pad.every(m => m >= 52 && m <= 67)); }
});

test('pieces keep and open again', () => {
  const notes = [{ t: 4, s: 2 }, { t: 0, s: 5 }];
  const p = R.pieceOf('ode', notes, { name: 'Mine' });
  assert.ok(R.validPiece(p));
  assert.deepEqual(p.notes, [[0, 5], [4, 2]]);
  assert.ok(R.sameNotes(R.notesOf(p), notes));
  assert.ok(!R.validPiece({ ...p, tune: 'edelweiss' }));
  assert.ok(!R.validPiece({ ...p, notes: [[0, 40]] }));
  assert.equal(R.staffLen([{ t: 70, s: 0 }], 64, 16, 0), 96);
});
