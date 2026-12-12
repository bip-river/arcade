// Bell carousel: the tunes, the chords the band picks, saves and the ring's timing.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };

const T = await import('../js/games/carousel/tunes.js');
const V = await import('../js/games/carousel/voices.js');

test('every tune is a 16-slot ring of the eight bells', () => {
  assert.equal(T.TUNES.length, 6);
  for (const t of T.TUNES) {
    assert.equal(t.slots.length, 16, t.id);
    assert.ok(t.slots.every(d => d === -1 || (d >= 0 && d < T.BELLS)), t.id);
    assert.ok(T.validRing(T.tuneRing(t)), t.id);
  }
  // Twinkle, Twinkle: C C G G A A G, F F E E D D C
  assert.deepEqual(T.TUNE_BY.twinkle.slots, [0, 0, 4, 4, 5, 5, 4, -1, 3, 3, 2, 2, 1, 1, 0, -1]);
});

test('bells sit in the mood’s scale, from do', () => {
  assert.deepEqual([...Array(8).keys()].map(d => T.pitchOf(d, 'bright')), [72, 74, 76, 77, 79, 81, 83, 84]);
  assert.deepEqual([...Array(8).keys()].map(d => T.pitchOf(d, 'wistful')), [72, 74, 75, 77, 79, 80, 82, 84]);
  assert.equal(T.pitchOf(0, 'celtic', 60), 60);
});

test('the band follows: chords that fit, the expected ones for Twinkle', () => {
  assert.deepEqual(T.chordsFor(T.TUNE_BY.twinkle.slots, 2).map(c => c.name), ['I', 'I', 'IV', 'I', 'IV', 'I', 'V', 'I']);
  assert.deepEqual(T.chordsFor(new Array(16).fill(-1), 2), new Array(8).fill(null));
  // an empty bar keeps the chord before it
  const c = T.chordsFor([4, 6, -1, -1, -1, -1, -1, -1], 2);
  assert.ok(c.every(x => x && x.name === 'V'));
});

test('saves: checked, resized', () => {
  assert.ok(!T.validRing({ v: 1, slots: [0, 9], mood: 'bright', speed: 'walk' }));
  assert.ok(!T.validRing({ v: 1, slots: new Array(16).fill(0), mood: 'loud', speed: 'walk' }));
  assert.deepEqual(T.resized([0, 1, 2], 8), [0, 1, 2, -1, -1, -1, -1, -1]);
  assert.equal(T.resized(new Array(16).fill(3), 12).length, 12);
});

test('every bell sound is finite, eases out and is about as loud as the handbell', () => {
  const rms = inst => { let tot = 0; for (const m of [72, 79, 84]) { const o = V.note(inst, 440 * 2 ** ((m - 69) / 12), 0.7, 1, 22050); let s = 0; for (let i = 0; i < 11025; i++) s += o[i] * o[i]; tot += Math.sqrt(s / 11025); assert.ok(o.every(Number.isFinite)); assert.ok(Math.abs(o[o.length - 1]) < 1e-3, inst); } return tot / 3; };
  const bell = rms('handbell');
  for (const inst of V.INST_IDS) { const r = rms(inst) * ({ bowl: 1.5, celesta: 0.92 }[inst] || 1); assert.ok(r > bell * 0.75 && r < bell * 1.3, `${inst} ${r} vs ${bell}`); }
});
