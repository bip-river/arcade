// Pavilion, Mahjong's own Score (2026-12-13): a pair's note is the tile's own, the first tile asks and
// its mate answers on the same note, honors are low on the zither, flowers and seasons ring the bell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pavilion } from '../js/scores/pavilion.js';
import { SUGGESTED } from '../js/scores/suggested.js';
import { FITS, tierOf } from '../js/scores/fits.js';
import { SCORES, restFor, SOUNDS } from '../js/core/sound.js';

const play = (hook, o, sec = 0) => {
  const notes = [], C = Pavilion.sections[sec][0];
  const x = { t: 1, o, sec, C, rush: false, G: 1, add: (part, when, m, vel) => notes.push({ part, when, m, vel }) };
  Pavilion[hook].call({ ...Pavilion, mid: { notes: [] } }, x, 71);
  return notes;
};

test('Pavilion is Mahjong\'s own Score, suggested there and nowhere else; Veranda moves to More', () => {
  assert.equal(SCORES.pavilion, Pavilion);
  assert.equal(Pavilion.game, 'mahjong');
  assert.equal(SUGGESTED.mahjong, 'pavilion');
  assert.equal(FITS.mahjong.keep[0], 'pavilion');
  assert.equal(tierOf('veranda', 'mahjong'), 'more');
  assert.equal(restFor('mahjong'), 60);
});

test('a tile\'s number sets its note, and its mate answers on the same note', () => {
  const L = Pavilion.sections[0][0].ladder;
  for (const [kind, r] of [[0, 0], [4, 4], [8, 8], [9, 0], [22, 4]]) {
    const ask = play('flip', { kind }).find(n => n.part === 'ask'), answer = play('lead', { kind }).find(n => n.part === 'lead');
    assert.equal(ask.m, L[r]); assert.equal(answer.m, L[r]); assert.ok(answer.vel > ask.vel);
  }
  // higher numbers, higher notes
  assert.ok(play('lead', { kind: 8 })[0].m > play('lead', { kind: 0 })[0].m);
});

test('winds and dragons are low open fifths on the zither; flowers and seasons ring the bell', () => {
  const wind = play('lead', { kind: 27 });
  assert.deepEqual(wind.map(n => n.part), ['bass', 'bass']);
  assert.equal(wind[1].m - wind[0].m, 7);
  assert.ok(play('lead', { kind: 31 })[0].m > wind[0].m);
  for (const kind of [34, 35]) assert.ok(play('lead', { kind }).some(n => n.part === 'hb'));
});

test('every note of Pavilion is one of the zither\'s five: B, C#, D#, F#, G#', () => {
  const five = new Set([11, 1, 3, 6, 8]);
  for (const sec of Pavilion.sections) for (const C of sec) for (const m of [...C.bed, ...C.high, ...C.ladder, ...C.phrases.flat()]) assert.ok(five.has(m % 12), `${m}`);
});

test('with no Score, Mahjong\'s tiles still ask and answer on their own step', () => {
  const m = { walk: () => 3 };
  const ask = SOUNDS.select({ kind: 4, pan: 0 }), pair = SOUNDS.match({ kind: 4, pan: 0 }, m);
  assert.equal(ask[0][1], pair[0][1]);
  assert.ok(pair[0][2] > ask[0][2]);
  assert.notEqual(SOUNDS.match({ kind: 0 }, m)[0][1], SOUNDS.match({ kind: 8 }, m)[0][1]);
  assert.equal(SOUNDS.select({})[0][1], 5);          // other games' select is as it was
});
