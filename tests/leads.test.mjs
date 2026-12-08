// The narrowed sound menu (Jack, 2026-12-07): eight single instruments, two or three
// leads for each Score, and what happens to a choice that is no longer offered.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); } };
const put = (k, v) => kept.set('arcade:' + k, JSON.stringify(v)), got = k => JSON.parse(kept.get('arcade:' + k) ?? 'null');

test('a player who had chosen an instrument that left the row is moved to the nearest one kept, once', async () => {
  put('opt:instrument', 'koto');
  const { sound, STRIP, MOVED, INSTRUMENTS } = await import('../js/core/sound.js');
  assert.equal(STRIP.length, 8);
  assert.equal(sound.instrument, 'harp');
  assert.equal(got('opt:instrument'), 'harp', 'the move is saved');
  assert.deepEqual(Object.keys(INSTRUMENTS).filter(k => !STRIP.includes(k)).sort(), Object.keys(MOVED).sort(), 'every instrument that left the row has somewhere to go');
  for (const [from, to] of Object.entries(MOVED)) {
    assert.ok(STRIP.includes(to));
    sound.setInstrument(from);            // as an older backup, or an older page, would ask
    assert.equal(sound.instrument, to);
  }
  for (const k of STRIP) { sound.setInstrument(k); assert.equal(sound.instrument, k); }
  sound.setInstrument('no such thing'); assert.equal(sound.instrument, 'piano');
});

test('a lead that a Score no longer offers goes back to the Score\'s own', async () => {
  const { sound, SCORES, LEADS } = await import('../js/core/sound.js');
  put('opt:score', 'overture'); put('opt:lead:overture', 'koto');          // chosen in 0.16.0, when any instrument could lead
  assert.equal(sound.score, 'overture');
  assert.equal(sound.lead, '');
  assert.deepEqual(sound.leads, SCORES.overture.leads);
  sound.setLead('concertflute'); assert.equal(sound.lead, 'concertflute');
  sound.setLead('sax'); assert.equal(sound.lead, '', 'Overture has no saxophone');
  put('opt:lead:overture', 'harp'); assert.equal(sound.lead, '', 'a single instrument still in the row, but not one of Overture\'s');
  for (const S of Object.values(SCORES)) for (const v of S.leads) assert.ok(LEADS[v], `${S.id}: ${v}`);
});
