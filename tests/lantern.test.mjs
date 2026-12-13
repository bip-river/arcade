// Escape's own Score, Lantern, and Escape's own sounds (2026-12-13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer, hz } from '../js/core/score.js';
import { ENDINGS } from '../js/scores/endings.js';
import { Lantern, climbOf } from '../js/scores/lantern.js';
import { SOUNDS, way, restFor } from '../js/core/sound.js';
import { SUGGESTED } from '../js/scores/suggested.js';
import { FITS } from '../js/scores/fits.js';

function notebook() {
  const book = { clock: 0, notes: [], now: () => book.clock, start: n => book.notes.push(n), release: (n, at) => { n.released = Math.min(n.released ?? Infinity, at); }, cancel: n => { n.cancelled = book.clock; } };
  return book;
}
// Escape's reports, through the same ways the app uses, with time passing as it does (the band's
// own walk scheduled a little ahead every quarter second)
function walkThrough(list, room = 1) {
  const book = notebook(), player = new ScorePlayer(Lantern, book, { endings: ENDINGS });
  const pass = gap => { const end = book.clock + gap; while (book.clock + 0.25 < end) { book.clock += 0.25; player.ambient(book.clock + 0.9); } book.clock = end; player.ambient(book.clock + 0.9); };
  pass(0.4); player.event(...way('deal', { room }));
  for (const [gap, name, o] of list) { pass(gap); const n = book.notes.length; player.event(...way(name, o || {})); list.heard = (list.heard || []).concat([[name, book.notes.slice(n)]]); }
  return { book, player, heard: list.heard };
}

test('Escape has its own sounds and its own Score, and rests after half a minute', () => {
  assert.equal(SUGGESTED.escape, 'lantern');
  assert.equal(FITS.escape.keep[0], 'lantern');
  assert.ok(!FITS.escape.keep.includes('countdown') && !FITS.escape.hidden.includes('countdown'), 'Countdown is on the More list');
  assert.equal(restFor('escape'), 30);
  for (const name of ['stride', 'key', 'door', 'locked', 'lever', 'stairs']) assert.ok(SOUNDS[name], name);
  // a footstep is not a move of the tune, and not a touch
  assert.deepEqual(way('stride', { pan: 0.5 }), ['flip', { pan: 0.5, stride: true, tapped: false }]);
  assert.equal(way('stairs')[1].peal, 8);
  assert.equal(way('lever', { open: true })[1].lever, 1);
});

test('footsteps walk up and down the chord that is sounding, softly, and never move the music on', () => {
  const steps = Array.from({ length: 16 }, () => [0.32, 'stride', { pan: 0 }]);
  const { heard, player } = walkThrough(steps);
  const notes = heard.map(([, ns]) => ns.find(n => n.part === 'lead'));
  assert.ok(notes.every(Boolean), 'every footstep is a note');
  assert.ok(notes.every(n => n.vel < 0.15), 'softly');
  const moves = notes.slice(1).map((n, i) => Math.sign(n.f - notes[i].f));
  assert.ok(moves.includes(1) && moves.includes(-1), 'up and down');
  assert.equal(player.moves, 0, 'footsteps are not moves');
  assert.equal(player.sec, 0);
});

test('the harmony moves on by itself while nobody does anything', () => {
  const book = notebook(), player = new ScorePlayer(Lantern, book, { endings: ENDINGS });
  book.clock = 0.4; player.event('deal', { room: 1 });
  const seen = new Set();
  for (let t = 0; t < 30; t += 0.25) { book.clock += 0.25; player.ambient(book.clock + 0.9); seen.add(player.c); }
  assert.ok(seen.size >= 3, `chords seen: ${[...seen]}`);
});

test('a switch holds a high note while the gates are switched, and lets it go when they go back', () => {
  const { heard, book } = walkThrough([[1, 'lever', { open: true }], [8, 'stride'], [1, 'lever', { open: false }], [8, 'stride']]);
  const on = heard[0][1].filter(n => n.part === 'viola');
  assert.equal(on.length, 2);
  const kept = book.notes.filter(n => n.part === 'viola' && n.amb);
  assert.ok(kept.length >= 2, 'taken up again with the harmony');
  const after = book.notes.filter(n => n.part === 'viola' && n.t > book.clock - 7);
  assert.equal(after.length, 0, 'nothing held once the gates are back');
});

test('a key rises higher for each key in hand; the stairs climb a note to a stair', () => {
  const { heard } = walkThrough([[1, 'key', { c: 0, n: 1 }], [2, 'key', { c: 0, n: 2 }], [2, 'stairs']]);
  const top = ns => Math.max(...ns.filter(n => n.part === 'chime').map(n => n.f));
  assert.ok(top(heard[1][1]) > top(heard[0][1]));
  const climb = heard[2][1].filter(n => n.part === 'bells').sort((a, b) => a.t - b.t);
  assert.equal(climb.length, 8);
  assert.ok(climb.every((n, i) => !i || n.f > climb[i - 1].f), 'climbing');
});

test('the rooms climb: a step higher from room 11, another from room 21', () => {
  assert.deepEqual([1, 10, 11, 20, 21, 30].map(climbOf), [0, 0, 2, 2, 4, 4]);
  const first = room => walkThrough([[0.5, 'stride']], room).heard[0][1].find(n => n.part === 'lead').f;
  const r1 = first(1), r15 = first(15), r25 = first(25);
  assert.ok(Math.abs(r15 / r1 - hz(2) / hz(0)) < 0.001 && Math.abs(r25 / r1 - hz(4) / hz(0)) < 0.001, `${r1} ${r15} ${r25}`);
});
