// The sounds: every one is a well-formed handful of notes, and every instrument
// produces clean, soft samples. (How they sound is judged by ear, not here.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCALE, INSTRUMENTS, DEFAULT_INSTRUMENT, piano, epiano, bowl, flute, naflute, shakuhachi, harp, handpan, dulcimer, kalimba, koto, guitar, glass, GLASS_TAIL, bowlParts, hallImpulse } from '../js/core/instruments.js';
import { SOUNDS, CATALOG } from '../js/core/sound.js';

const memory = { walk: (name, lo, hi) => (lo + hi) >> 1, turn: (name, list) => list[0], side: w => w / 2 };
const OPTS = { home: { rank: 13 }, chain: { n: 40 }, stitch: { lines: 3 }, merge: { values: [4, 64, 2048, 131072, 8] } };

test('every sound is a short list of playable notes', () => {
  for (const [name, make] of Object.entries(SOUNDS)) {
    for (const o of [{}, OPTS[name] || {}]) {
      const notes = make(o, memory);
      if (name === 'merge' && !o.values) { assert.equal(notes.length, 0); continue; }
      assert.ok(notes.length >= 1 && notes.length <= 10, `${name}: ${notes.length} notes`);
      for (const [at, step, vel, dur, pan] of notes) {
        assert.ok(at >= 0 && at <= 2, `${name}: starts at ${at}`);
        assert.ok(Number.isInteger(step) && step >= 0 && step < SCALE.length, `${name}: step ${step}`);
        assert.ok(vel > 0.1 && vel <= 0.5, `${name}: strength ${vel}`);
        assert.ok(dur >= 1 && dur <= 6, `${name}: length ${dur}`);
        assert.ok(pan >= -0.5 && pan <= 0.5, `${name}: placed at ${pan}`);
      }
    }
  }
});

test('a card going home climbs the scale, ace to king', () => {
  const steps = [];
  for (let rank = 1; rank <= 13; rank++) steps.push(SOUNDS.home({ rank })[0][1]);
  assert.deepEqual(steps, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('the listen list covers every sound', () => {
  const listed = new Set(CATALOG.map(row => row[1]));
  for (const name of Object.keys(SOUNDS)) assert.ok(listed.has(name), `"${name}" is not in the listen list`);
  for (const name of listed) assert.ok(SOUNDS[name], `the listen list names "${name}", which does not exist`);
});

test('each instrument has what the player needs', () => {
  assert.ok(INSTRUMENTS[DEFAULT_INSTRUMENT]);
  for (const [id, I] of Object.entries(INSTRUMENTS)) {
    assert.ok(I.name && I.hint, id);
    assert.ok(I.vel > 0 && I.len > 0 && I.gain > 0 && I.gain <= 1.25, id);
    assert.ok(I.hall.room < 1 && I.hall.damp < 1 && I.hall.wet > 0, id);
    assert.ok(I.parts || (I.make && (I.shaped || (I.layers.length && I.fade > 0))), id + ' cannot be played');
  }
});

// share of a note's energy above 2 kHz, the band where harshness is heard
function bright(d, rate) {
  const N = 1 << 16, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < Math.min(N, d.length); i++) re[i] = d[i];
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  let total = 0, hi = 0;
  for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; total += p; if (k * rate / N > 2000) hi += p; }
  return hi / total;
}

const MAKERS = { piano: (f, v, d, r) => piano(f, v, d, r, Math.random, 0.05), epiano: (f, v, d, r) => epiano(f, v, d, r, Math.random, 0.05), bowls: bowl, flute };

test('every note of every instrument is clean and soft', () => {
  for (const [id, make] of Object.entries(MAKERS)) {
    for (const rate of [44100, 48000]) {
      for (const f of [SCALE[0], SCALE[6], SCALE[12]]) {
        const d = make(f, 0.45, 1.5, rate);
        assert.equal(d.length, Math.floor(1.5 * rate));
        let peak = 0, jump = 0;
        for (let i = 0; i < d.length; i++) {
          assert.ok(Number.isFinite(d[i]), `${id} ${f} Hz: bad sample`);
          peak = Math.max(peak, Math.abs(d[i]));
          if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]));
        }
        assert.ok(peak > 0.05 && peak < 0.6, `${id} ${f} Hz: peak ${peak}`);
        assert.ok(Math.abs(d[0]) < 1e-3 && Math.abs(d[d.length - 1]) < 2e-3, `${id} ${f} Hz: does not start and end in silence`);
        assert.ok(jump < peak * 0.35, `${id} ${f} Hz: a click (${jump})`);
        // The top note's own second harmonic sits just above 2 kHz, so it is allowed a little more.
        const share = bright(d, rate), limit = f > 900 ? 0.05 : 0.02;
        assert.ok(share < limit, `${id} ${f} Hz: ${(share * 100).toFixed(1)}% of its energy is above 2 kHz`);
      }
    }
  }
});

test('the bowl is the same note live as it is in samples', () => {
  // The app plays these parts with the browser's own tone generators.
  for (const f of SCALE) {
    const parts = bowlParts(f, 4);
    assert.ok(parts.length >= 2 && parts.length % 2 === 0);
    for (const p of parts) assert.ok(p.hz < 3001 && p.amp > 0 && p.tau > 0.05);
  }
});

test('the hall dies away, and is the same room at either sample rate', () => {
  for (const I of Object.values(INSTRUMENTS)) {
    const a = hallImpulse(I.hall, 44100), b = hallImpulse(I.hall, 48000);
    const secs = [a[0].length / 44100, b[0].length / 48000];
    assert.ok(secs[0] > 1 && secs[0] < 4, `${I.name}: ${secs[0]} s`);
    assert.ok(Math.abs(secs[0] - secs[1]) < 0.25, `${I.name}: ${secs}`);
    const energy = (d, from, to) => { let e = 0; for (let i = Math.floor(from * d.length); i < Math.floor(to * d.length); i++) e += d[i] * d[i]; return e; };
    for (const side of a) {
      for (const v of side) assert.ok(Number.isFinite(v));
      assert.ok(energy(side, 0.9, 1) < energy(side, 0, 0.1) * 1e-5, `${I.name}: the tail does not die away`);
    }
    assert.notDeepEqual(a[0].subarray(0, 4000), a[1].subarray(0, 4000));      // left and right differ
  }
});

const NEWER = { naflute, shakuhachi, harp, handpan, dulcimer, kalimba, koto, guitar, glass };

test('the nine newer instruments are clean, and soft below their top notes', () => {
  for (const [id, make] of Object.entries(NEWER)) for (const rate of [44100, 48000]) for (const f of [SCALE[0], SCALE[6], SCALE[12]]) {
    const d = make(f, 0.45, 1.5, rate);
    assert.equal(d.length, Math.floor((1.5 + (id === 'glass' ? GLASS_TAIL : 0)) * rate), `${id}: length`);
    let peak = 0, jump = 0;
    for (let i = 0; i < d.length; i++) {
      assert.ok(Number.isFinite(d[i]), `${id} ${f} Hz: bad sample`);
      peak = Math.max(peak, Math.abs(d[i]));
      if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]));
    }
    assert.ok(peak > 0.05 && peak < 0.6, `${id} ${f} Hz: peak ${peak}`);
    assert.ok(Math.abs(d[0]) < 1e-3 && Math.abs(d[d.length - 1]) < 2e-3, `${id} ${f} Hz: does not start and end in silence`);
    assert.ok(jump < peak * 0.45, `${id} ${f} Hz: a click (${jump})`);
    // Below the top of the scale nothing is bright. At the very top (D6) a plucked string's
    // or a handpan's own octave sits above 2 kHz: that is the note's tone, not hiss, and
    // these were chosen by ear with it.
    const share = bright(d, rate);
    assert.ok(share < (f > 900 ? 0.32 : 0.02), `${id} ${f} Hz: ${(share * 100).toFixed(1)}% of its energy is above 2 kHz`);
  }
});

// Jack heard the shakuhachi's breath as a harsh fuzz on his iPhone (0.8.1): it was 13 dB
// under the tone while held and 6 dB under as each note began, half of it above 2 kHz.
test('the breath in the two breathy flutes stays far under the tone, and low', () => {
  const db = v => 20 * Math.log10(v);
  const level = (x, a, b, rate) => { let s = 0; for (let i = Math.floor(a * rate); i < Math.floor(b * rate); i++) s += x[i] * x[i]; return Math.sqrt(s / (Math.floor(b * rate) - Math.floor(a * rate))); };
  for (const [id, make] of [['shakuhachi', shakuhachi], ['naflute', naflute]]) for (const rate of [44100, 48000]) for (const f of [233, 392, 587, 784]) {
    let seed = 99; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const full = make(f, 1, 1.6, rate, rnd), tone = make(f, 1, 1.6, rate, () => 0.5), breath = full.map((v, i) => v - tone[i]);
    const held = db(level(breath, 0.4, 1.2, rate) / level(tone, 0.4, 1.2, rate)), start = db(level(breath, 0, 0.08, rate) / level(tone, 0, 0.08, rate));
    assert.ok(held < -25, `${id} at ${f} Hz: breath only ${-held.toFixed(1)} dB under the tone while held`);
    assert.ok(start < -18, `${id} at ${f} Hz: breath only ${-start.toFixed(1)} dB under the tone as the note begins`);
    assert.ok(bright(breath, rate) < 0.2, `${id} at ${f} Hz: ${(bright(breath, rate) * 100).toFixed(0)}% of the breath is above 2 kHz`);
  }
});

// ---- the sound review (2026-12-10) ----
import { way, restFor } from '../js/core/sound.js';
import { FEEL, tapped, feelOf } from '../js/core/feel.js';
import { FELT } from '../js/core/haptics.js';
import { GAMES } from '../js/games/registry.js';

test('every catalog entry plays its own sound: no two games share a name by accident', () => {
  // Slalom's jump and Checkers' jump were both "jump" through 0.44.1, and the second won.
  assert.notDeepEqual(SOUNDS.skijump({}, memory), SOUNDS.jump({}, memory));
  assert.ok(CATALOG.some(([label, name]) => name === 'skijump' && /Slalom/.test(label)));
  assert.equal(way('skijump')[0], 'flip');
});

test('the music keeps playing a minute in thinking games, half a minute in card games, ten seconds in fast ones', () => {
  for (const g of ['chess', 'go', 'checkers', 'backgammon', 'freecell', 'mines', 'mahjong', 'dominoes']) assert.equal(restFor(g), 60, g);   // Mines, Mahjong, Dominoes: Jack, 2026-12-13
  for (const g of ['klondike', 'pyramid']) assert.equal(restFor(g), 30, g);
  for (const g of ['blocks', 'slalom', 'pinball', 'labyrinth']) assert.equal(restFor(g), 10, g);
});

test('one table of feels covers every game, and today\'s ticks come from it unchanged', () => {
  const ids = GAMES.map(g => g.id);
  for (const id of ids) assert.ok(FEEL[id], `${id} has no feels`);
  const kinds = new Set(['light', 'medium', 'heavy', 'soft', 'rigid', 'select', 'success', 'warning', 'error']);
  for (const [g, m] of Object.entries(FEEL)) for (const [name, [f, where]] of Object.entries(m)) {
    assert.ok(kinds.has(f), `${g} ${name}: ${f}`);
    assert.ok(where === 'tap' || where === 'app', `${g} ${name}: ${where}`);
    assert.ok(SOUNDS[name] || name === 'water', `${g}: no sound named ${name}`);
  }
  // the web ticks as before the table (decided game by game, 2026-12-08)
  assert.deepEqual(FELT.klondike, ['card', 'home', 'flip', 'draw', 'gather', 'water']);
  assert.deepEqual(FELT.checkers, ['step', 'jump', 'crown']);
  assert.equal(FELT.g2048, undefined);
  assert.deepEqual(tapped('2048'), []);
  for (const l of Object.values(FELT)) assert.ok(!l.includes('invalid') && !l.includes('undo') && !l.includes('select'));
  assert.equal(feelOf('mines', 'boom'), 'heavy');
  assert.equal(feelOf('nowhere', 'card'), '');
});
