// Bead tube: the tunes fit the tube, every marble strikes on the beat whatever its bell, and
// the band never plays a chord that sounds unsettled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/games/beadtube/rules.js';

test('every tune is written in the eight bells and fits its tube', () => {
  for (const t of R.TUNES) {
    const b = R.parseBeads(t.beads);
    assert.ok(b.length > 8 && b.length <= R.CAP_MAX, t.id);
    assert.ok(b.every(j => j === R.REST || (j >= 0 && j < R.LANES)), t.id);
    assert.equal(R.beadsText(b), t.beads.replace(/\s/g, ''), t.id);
    const s = R.tuneFrom(t);
    assert.ok(R.validSave(s), t.id);
    assert.ok(b.length <= s.rows * R.ROW, t.id);
    assert.equal((b.length - (t.pick || 0)) % t.bpb === 0 || (b.length - (t.pick || 0) + 1) % t.bpb === 0, true, `${t.id} ends on a bar`);
  }
  assert.ok(R.TUNE_BY[R.FIRST_TUNE]);
});

test('a marble strikes its bell exactly `lead` beats after it leaves, from any lane', () => {
  for (const H of [420, 560, 760]) for (const rows of [1, 2, 3, 4]) {
    for (const lead of [1.5, 2, 2.5, 3]) {
    const L = R.layout(H, rows), T = R.timing(L, lead);
    for (let j = 0; j < R.LANES; j++) {
      const before = R.marbleAt(L, T, j, lead - 0.001), at = R.marbleAt(L, T, j, lead + 0.0001);
      assert.equal(before.stage, 'fall', `lane ${j}`);
      assert.ok(Math.abs(before.y - (L.bellTop(j) - R.BEAD_R + 2)) < 1.5, `lane ${j} reaches its bell`);
      assert.equal(at.stage, 'bounce');
      assert.equal(before.x, L.gx(j));
      // its cup is empty again within a beat, so the same note twice never piles up
      assert.ok(T.tip - T.arrive(j) < 1, `lane ${j} waits under a beat`);
      assert.ok(T.arrive(j) < T.tip, `lane ${j} arrives before its cup tips`);
    }
    // every marble leaves the room in the end
    assert.ok(R.marbleAt(L, T, 0, lead + 4).done && R.marbleAt(L, T, R.REST, lead + 4).done);
    }
  }
});

test('the tube winds inside the room, and a tap finds its slot', () => {
  const L = R.layout(600, 4);
  for (let s = 0; s < R.CAP_MAX; s++) {
    const p = R.slotXY(L, s);
    assert.ok(p.x - R.BEAD_R > L.chuteX + 6 && p.x + R.BEAD_R + 13 < R.W, `slot ${s}`);
    assert.equal(R.slotNear(L, p.x + 3, p.y - 2, R.CAP_MAX), s);
  }
  // rows read left to right, then right to left
  assert.ok(R.slotXY(L, 1).x > R.slotXY(L, 0).x && R.slotXY(L, 17).x < R.slotXY(L, 16).x);
});

test('the band: one chord a bar or half bar, from the scale, never a diminished one', () => {
  for (const mood of R.MOOD_IDS) for (const t of R.TUNES) {
    const b = R.parseBeads(t.beads), ch = R.harmonize(b, t.bpb, t.pick, { home: t.home || 0, mood });
    assert.equal(ch.length, R.barsOf(b.length, R.chordBeats(t.bpb), (t.pick || 0) % R.chordBeats(t.bpb)).length);
    for (const r of ch) {
      const s = R.MOODS[mood].scale, fifth = (s[(r + 4) % 7] - s[r] + 12) % 12;
      assert.equal(fifth, 7, `${t.id} ${mood}: chord on ${r}`);
    }
  }
  // Twinkle's first bars, as anyone would play them: I I IV I IV I V I
  const tw = R.TUNE_BY.twinkle, ch = R.harmonize(R.parseBeads(tw.beads), 4, 0);
  assert.deepEqual(ch.slice(0, 8), [0, 0, 3, 0, 3, 0, 4, 0]);
  // a tube of rests keeps the last chord
  assert.deepEqual(R.harmonize([R.REST, R.REST, R.REST, R.REST], 4, 0), [0, 0]);
});

test('moods keep the beads and change the scale', () => {
  assert.equal(R.pitchOf(0, 'bright', 60), 60);
  assert.equal(R.pitchOf(7, 'bright', 60), 72);
  assert.equal(R.pitchOf(2, 'wistful', 60), 63);
  assert.equal(R.pitchOf(5, 'celtic', 60), 69);
});

test('a bad save is refused', () => {
  const ok = R.tuneFrom(R.TUNE_BY.ode);
  assert.ok(R.validSave(ok));
  assert.ok(!R.validSave({ ...ok, beads: [9] }));
  assert.ok(!R.validSave({ ...ok, rows: 1 }));            // 32 beads need two rows
  assert.ok(!R.validSave({ ...ok, mood: 'loud' }));
  assert.ok(!R.validSave(null));
});
