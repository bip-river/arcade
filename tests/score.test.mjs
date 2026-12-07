// The Score engine, with a notebook in place of a loudspeaker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer, HELD } from '../js/core/score.js';
import { SCORES } from '../js/scores/index.js';
import { VOICES, LOUD } from '../js/core/voices.js';
import { RECORDED, banksOf, bankAt } from '../js/core/recordings.js';
import { INSTRUMENTS } from '../js/core/instruments.js';
import { LEADS } from '../js/core/sound.js';
import { readFileSync, existsSync } from 'node:fs';

const MANIFEST = JSON.parse(readFileSync(new URL('../audio/manifest.json', import.meta.url), 'utf8'));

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
      assert.ok(VOICES[n.voice] || RECORDED.has(n.voice), `${S.name}: part "${n.part}" names an unknown instrument "${n.voice}"`);
      if (n.voice === 'hit') assert.ok(Number.isInteger(n.which) && n.which < MANIFEST.banks[n.opt.bank].length, `${S.name}: ${n.part} asks for drum stroke ${n.which}`);
      else assert.ok(n.f > 20 && n.f < 4200, `${S.name}: ${n.part} at ${n.f} Hz`);
      if (n.voice === 'rec') assert.ok(MANIFEST.banks[bankAt(n.opt.bank, n.f)], `${S.name}: ${n.part} needs recordings called "${bankAt(n.opt.bank, n.f)}", which are not in audio/`);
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
  for (const n of dropped) assert.ok(n.soft && n.t > book.clock, 'a note that had already begun, or was not an answer, was dropped');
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

test('after a win or a loss the music is not locked: if play goes on, so does it', () => {
  for (const ending of ['win', 'over']) {
    const S = SCORES.bronze, book = notebook(), player = new ScorePlayer(S, book);
    book.clock = 1; player.event('deal');
    book.clock += 1; player.event('place'); book.clock += 1; player.event(ending);
    const n = book.notes.length;
    book.clock += 2; player.event('undo'); book.clock += 1; player.event('place');
    assert.ok(book.notes.length > n + 1, `after "${ending}" nothing more played`);
  }
});

test('a gong struck again damps the last stroke, and no part piles up', () => {
  const S = SCORES.bronze, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  for (let i = 0; i < 12; i++) { book.clock += 0.25; player.event('stock'); }          // the stock turned fast
  const gongs = book.notes.filter(n => n.part === 'bass');
  assert.equal(gongs.length, 12);
  for (const g of gongs.slice(0, -1)) assert.ok(g.released <= g.t + 0.25 + 0.4 + 1e-6, 'a gong rang on under the next');
  book.clock += 1;
  for (let i = 0; i < 30; i++) { book.clock += 0.1; player.event('place'); }            // very fast play
  for (const part of Object.keys(S.parts)) {
    const ringing = book.notes.filter(n => n.part === part && !n.cancelled && n.t <= book.clock && Math.min(n.t + n.len, n.released ?? Infinity) > book.clock + 0.13);
    assert.ok(ringing.length <= (S.parts[part].most ?? 6), `${part}: ${ringing.length} notes ringing at once`);
  }
});

test('two players of one Score keep their own place: listening to examples does not disturb a game', () => {
  const S = SCORES.neon, book = notebook(), game = new ScorePlayer(S, book), preview = new ScorePlayer(S, book);
  book.clock = 1; game.event('deal'); game.progress(0.5);
  for (let i = 0; i < 5; i++) { book.clock += 0.8; game.event(i === 1 ? 'stock' : 'place'); }
  const before = { sec: game.sec, c: game.c, k: game.k, pad: game.me.under.notes.length };
  book.clock += 0.5; preview.event('deal'); preview.event('win'); preview.event('over');
  assert.deepEqual({ sec: game.sec, c: game.c, k: game.k, pad: game.me.under.notes.length }, before);
  assert.notEqual(game.me.under, preview.me.under);
  assert.equal(S.under, undefined, 'a player left its notes on the Score itself');
});

test('every instrument makes a finite, audible note at phone and desktop sample rates', () => {
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [name, make] of Object.entries(VOICES)) for (const rate of [44100, 48000]) {
    const x = make(330, 0.5, 1.2, rate, rnd);
    let peak = 0; for (const v of x) { assert.ok(Number.isFinite(v), `${name} made a value that is not a number`); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(peak > 0.01 && peak < 1.5, `${name} at ${rate}: peak ${peak}`);
    assert.ok(Math.abs(x[0]) < 0.05 && Math.abs(x[x.length - 1]) < 0.02, `${name} starts or ends with a click`);
  }
});

test('all twelve Scores are here, each with what the sound menu and the lead swap need', () => {
  assert.deepEqual(Object.keys(SCORES), ['parlour', 'overture', 'nocturne', 'musicbox', 'cathedral', 'barndance', 'harbour', 'sunday', 'veranda', 'cabinet', 'neon', 'bronze']);
  for (const [id, S] of Object.entries(SCORES)) {
    assert.equal(S.id, id);
    assert.ok(S.name && S.collection && S.players && S.leadName, `${id}: a name is missing`);
    assert.ok(S.gain > 0.1 && S.gain < 4 && S.loud > 0.02 && S.loud < 0.4, `${id}: gain ${S.gain}, lead loudness ${S.loud}`);
    assert.equal(S.sections.length, 3);
    for (const hook of ['intro', 'home', 'flip', 'invalid', 'win', 'over']) assert.equal(typeof S[hook], 'function', `${id} has no "${hook}"`);
    for (const sec of S.sections) for (const C of sec) { assert.ok(C.phrases.length >= 2 && C.phrases.every(p => p.length === 4) && C.high.length === 3, `${id}: a chord is not fully written`); }
    if (S.leadIcon) assert.ok(INSTRUMENTS[S.leadIcon], `${id}: no drawing called "${S.leadIcon}"`);
  }
  for (const [id, L] of Object.entries(LEADS)) assert.ok(VOICES[L.voice] && LOUD[L.voice] > 0.05 && L.len > 0.5 && L.name, `lead choice "${id}"`);
});

test('every recording a Score can ask for is in audio/, and nothing in audio/ is unused', () => {
  const used = new Set();
  for (const S of Object.values(SCORES)) for (const b of banksOf(S)) { used.add(b); assert.ok(MANIFEST.banks[b], `${S.name} needs "${b}"`); }
  assert.deepEqual([...used].sort(), Object.keys(MANIFEST.banks).sort());
  let notes = 0;
  for (const list of Object.values(MANIFEST.banks)) for (const n of list) {
    notes++;
    assert.ok(existsSync(new URL('../audio/' + n.file, import.meta.url)), n.file + ' is missing');
    assert.ok(n.hz > 20 && n.hz < 5000 && n.gain > 0 && n.seconds > 0.3 && n.seconds <= 12.01, JSON.stringify(n));
  }
  assert.ok(notes > 100);
  assert.deepEqual(banksOf(SCORES.cabinet), []); assert.deepEqual(banksOf(SCORES.neon), []); assert.deepEqual(banksOf(SCORES.bronze), []);
});

test('a lost game has a written ending in every Score, in every section, and it is quiet and short', () => {
  for (const S of Object.values(SCORES)) for (const far of [0.1, 0.5, 0.9]) {
    const book = notebook(), player = new ScorePlayer(S, book);
    book.clock = 1; player.event('deal'); player.progress(far);
    for (let i = 0; i < 10; i++) { book.clock += 0.9; player.event(i % 4 === 3 ? 'stock' : i % 5 === 4 ? 'home' : 'place'); }
    const before = book.notes.length;
    book.clock += 1; player.event('over');
    const ending = book.notes.slice(before), t = book.clock;
    assert.ok(ending.length >= 4, `${S.name} at ${far}: the ending is only ${ending.length} notes`);
    assert.ok(new Set(ending.map(n => n.part)).size >= 2, `${S.name}: the ending is one instrument alone`);
    for (const n of ending) {
      assert.ok(S.parts[n.part], `${S.name}: the ending names a part "${n.part}" the Score does not have`);
      assert.ok(n.t >= t && n.t < t + 5 && n.t + n.len < t + 11, `${S.name}: an ending note at ${(n.t - t).toFixed(2)} s lasting ${n.len} s`);
      assert.ok(n.vel < 0.75, `${S.name}: the ending is struck hard (${n.vel.toFixed(2)} on ${n.part})`);
    }
    // everything from before the ending is let go
    for (const n of book.notes.slice(0, before)) if (!n.cancelled && n.t + n.len > t + 1.3) assert.ok(n.released <= Math.max(t + 1.2, n.t + 0.3) + 1e-6, `${S.name}: a ${n.part} note rang on through the ending`);
  }
});

test('an ending is not left playing over a new deal', () => {
  for (const ending of ['win', 'over']) for (const S of [SCORES.overture, SCORES.cabinet]) {
    const book = notebook(), player = new ScorePlayer(S, book);
    book.clock = 1; player.event('deal'); book.clock += 1; player.event('place'); book.clock += 1; player.event(ending);
    const t = book.clock, ended = book.notes.filter(n => n.t >= t);
    book.clock += 0.8; player.event('deal');
    for (const n of ended) {
      if (n.t > book.clock) assert.ok(n.cancelled != null, `${S.name}, ${ending}: a note of the ending still to come was not dropped`);
      else if (n.t + n.len > book.clock + 0.8) assert.ok(n.released <= book.clock + 0.71, `${S.name}, ${ending}: the ending rang on over the new deal`);
    }
  }
});

test("the band's own beat gives way when the player moves just after it", () => {
  const S = SCORES.cabinet, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  for (let i = 0; i < 4; i++) { book.clock += 0.9; player.event('place'); }
  const beats = book.notes.filter(n => n.beat && n.cancelled == null && n.t > book.clock);
  assert.ok(beats.length >= 1, 'the band planned no beat of its own');
  book.clock = beats[0].t + 0.1; player.event('place');          // a tenth of a second after the band's beat
  assert.ok(beats[0].released <= book.clock + 0.1 + 1e-6, 'the band\'s beat rang on under the player\'s');
});

test("Sunday's walking bass stays in step with the chords at a steady pace", () => {
  const S = SCORES.sunday, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  for (let i = 0; i < 12; i++) {
    book.clock += 0.9; player.event('place');
    const down = book.notes.filter(n => n.part === 'low' && n.cancelled == null && n.t === book.clock);
    if (i % 4 === 0) assert.equal(down.length && Math.round(69 + 12 * Math.log2(down[0].f / 440)), player.chord.walk[0], `move ${i}: the bass was not on the chord's first step`);
  }
});
