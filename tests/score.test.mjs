// The Score engine, with a notebook in place of a loudspeaker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer, HELD } from '../js/core/score.js';
import { SCORES } from '../js/scores/index.js';
import { VOICES } from '../js/core/voices.js';

function notebook() {
  const book = { clock: 0, notes: [], now: () => book.clock, start: n => book.notes.push(n), release: (n, at) => { n.released = Math.min(n.released ?? Infinity, at); }, cancel: n => { n.cancelled = book.clock; } };
  return book;
}
// an ordinary stretch of play: [seconds since the last event, what happened]
const GAME = [[0.4, 'deal'], [2.2, 'place'], [0.9, 'place'], [0.15, 'flip'], [1, 'stock'], [0.7, 'stock'], [0.9, 'place'], [0.9, 'home'], [1, 'place'], [1, 'invalid'], [1, 'place'], [1, 'undo'], [0.9, 'place'], [0.8, 'home'], [0.9, 'place'], [0.8, 'place'], [1, 'stock'], [0.8, 'place'], [1, 'win']];
function play(S, { progress } = {}) {
  const book = notebook(), player = new ScorePlayer(S, book);
  GAME.forEach(([gap, kind], i) => { book.clock += gap; if (progress) player.progress(progress(i / GAME.length)); player.event(kind); });
  return { book, player };
}

test('every Score plays a whole game: every note names a known instrument and a sensible pitch', () => {
  for (const S of Object.values(SCORES)) {
    const { book } = play(S, { progress: f => f });
    assert.ok(book.notes.length > 40, `${S.name}: only ${book.notes.length} notes`);
    for (const n of book.notes) {
      assert.ok(VOICES[n.voice], `${S.name}: part "${n.part}" names an unknown instrument "${n.voice}"`);
      assert.ok(n.f > 20 && n.f < 4200, `${S.name}: ${n.part} at ${n.f} Hz`);
      assert.ok(n.vel > 0 && n.vel < 1.2 && n.len > 0.03 && n.len <= 9 && Math.abs(n.pan) <= 1, `${S.name}: ${n.part} strength ${n.vel}, length ${n.len}`);
    }
    for (const part of ['lead', 'bass', 'bells']) assert.ok(book.notes.some(n => n.part === part), `${S.name}: nothing played the ${part} part`);
  }
});

test('the music moves to the next section as the game gets further along', () => {
  for (const S of Object.values(SCORES)) {
    assert.equal(play(S, { progress: () => 0 }).player.sec, 0, `${S.name}: moved on with no progress`);
    assert.equal(play(S, { progress: f => f * 1.2 }).player.sec, 2, `${S.name}: did not reach the last section`);
  }
});

test('what the band plays between moves is dropped if the player moves first', () => {
  const S = SCORES.cabinet, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  for (let i = 0; i < 4; i++) { book.clock += 0.9; player.event('place'); }
  const before = book.notes.length;
  book.clock += 0.2; player.event('place');                    // a quick move, before the band's off-beat
  const dropped = book.notes.slice(0, before).filter(n => n.cancelled === book.clock);
  assert.ok(dropped.length >= 1, 'nothing was dropped');
  for (const n of dropped) assert.ok(n.soft && n.t > book.clock - 0.09, 'a note that had already sounded, or was not an answer, was dropped');
  assert.ok(book.notes.slice(0, before).some(n => !n.cancelled && n.t <= book.clock), 'notes that had sounded were kept');
});

test('a held note is let go as the next note of the tune begins', () => {
  const S = SCORES.neon, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal'); player.progress(0.5);
  for (let i = 0; i < 6; i++) { book.clock += 0.8; player.event(i === 2 ? 'stock' : 'place'); }
  const held = book.notes.filter(n => n.part === 'voice');
  assert.ok(held.length >= 2, 'no held voice was played');
  for (const n of held.slice(0, -1)) assert.ok(n.released > n.t + 0.5 && n.released < n.t + HELD, `a held note ran its full length (released ${n.released}, begun ${n.t})`);
  assert.equal(held[held.length - 1].released, undefined, 'the last held note was cut though nothing followed it');
});

test('a refused move leaves the tune where it was, and undo steps it back', () => {
  const S = SCORES.cabinet, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  book.clock += 1; player.event('place'); book.clock += 1; player.event('place');
  const k = player.k;
  book.clock += 1; player.event('invalid');
  assert.equal(player.k, k);
  book.clock += 1; player.event('undo');
  assert.equal(player.k, k - 1);
});

test('after a win nothing more plays until a new game', () => {
  const S = SCORES.bronze, { book, player } = play(S);
  const n = book.notes.length;
  book.clock += 1; player.event('place');
  assert.equal(book.notes.length, n);
  book.clock += 1; player.event('deal');
  assert.ok(book.notes.length > n);
  assert.equal(player.sec, 0);
});

test('every instrument makes a finite, audible note at phone and desktop sample rates', () => {
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [name, make] of Object.entries(VOICES)) for (const rate of [44100, 48000]) {
    const x = make(330, 0.5, 0.6, rate, rnd);
    let peak = 0; for (const v of x) { assert.ok(Number.isFinite(v), `${name} made a value that is not a number`); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(peak > 0.01 && peak < 1.5, `${name} at ${rate}: peak ${peak}`);
    assert.ok(Math.abs(x[0]) < 0.05 && Math.abs(x[x.length - 1]) < 0.02, `${name} starts or ends with a click`);
  }
});
