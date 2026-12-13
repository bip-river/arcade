// The Score engine, with a notebook in place of a loudspeaker.
import { CONTROL } from '../js/scores/anthem.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer, HELD } from '../js/core/score.js';
import { SCORES } from '../js/scores/index.js';
import { ENDINGS } from '../js/scores/endings.js';
import { VOICES, LOUD } from '../js/core/voices.js';
import { RECORDED, banksOf, bankAt } from '../js/core/recordings.js';
import { INSTRUMENTS } from '../js/core/instruments.js';
import { LEADS } from '../js/core/sound.js';
import { ICONS } from '../js/core/soundart.js';
import { readFileSync, existsSync } from 'node:fs';

const MANIFEST = JSON.parse(readFileSync(new URL('../audio/manifest.json', import.meta.url), 'utf8'));

function notebook() {
  const book = { clock: 0, notes: [], now: () => book.clock, start: n => book.notes.push(n), release: (n, at) => { n.released = Math.min(n.released ?? Infinity, at); }, cancel: n => { n.cancelled = book.clock; } };
  return book;
}
// an ordinary stretch of play: [seconds since the last event, what happened]
const GAME = [[0.4, 'deal'], [2.2, 'place'], [0.9, 'place'], [0.15, 'flip'], [1, 'stock'], [0.7, 'stock'], [0.9, 'place'], [0.9, 'home'], [1, 'place'], [1, 'invalid'], [1, 'place'], [1, 'undo'], [0.9, 'place'], [0.8, 'home'], [0.9, 'place'], [0.8, 'place'], [1, 'stock'], [0.8, 'place'], [1, 'win']];
// Time passes. A Score with a groove of its own (one whose harmony follows the bar) plays
// it as the app does, the ambience scheduled a little ahead every quarter second.
function pass(book, player, gap) {
  if (!player.S.groove) { book.clock += gap; return; }
  const end = book.clock + gap;
  while (book.clock + 0.25 < end) { book.clock += 0.25; player.ambient(book.clock + 0.9); }
  book.clock = end; player.ambient(book.clock + 0.9);
}
function play(S, { progress, game = GAME } = {}) {
  const book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
  game.forEach(([gap, kind], i) => { pass(book, player, gap); if (progress) player.progress(progress(i / game.length)); player.event(kind); });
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
      assert.ok(n.vel > 0 && n.vel < 1.2 && n.len > 0.03 && (n.len <= 9 || n.amb) && Math.abs(n.pan) <= 1, `${S.name}: ${n.part} strength ${n.vel}, length ${n.len}`);
    }
    for (const part of ['lead', 'bass', 'bells']) assert.ok(book.notes.some(n => n.part === part), `${S.name}: nothing played the ${part} part`);
  }
});

test('the music moves to the next section as the game gets further along', () => {
  for (const S of Object.values(SCORES)) {
    assert.equal(play(S, { progress: () => 0 }).player.sec, 0, `${S.name}: moved on with no progress`);
    // (a Score whose harmony follows the bar changes section only at the end of a round of
    // its chords, as a song does: it is given a longer game, four times over, to get there)
    const game = S.onBar != null ? [GAME[0], ...[...Array(4)].flatMap(() => GAME.slice(1, -1))] : GAME;
    assert.equal(play(S, { progress: f => f * 1.2, game }).player.sec, 2, `${S.name}: did not reach the last section`);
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
    const S = SCORES.cabinet, book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
    book.clock = 1; player.event('deal');
    book.clock += 1; player.event('place'); book.clock += 1; player.event(ending);
    const n = book.notes.length;
    book.clock += 2; player.event('undo'); book.clock += 1; player.event('place');
    assert.ok(book.notes.length > n + 1, `after "${ending}" nothing more played`);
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


const fresh = (S, far = 0.5) => { const book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS }); book.clock = 1; player.event('deal'); player.progress(far); return { book, player }; };
const run = (book, player, kinds, gap) => { for (const k of kinds) { pass(book, player, gap); player.event(k, { rank: 3 }); } };

test('the eleven Scores are here, each with what the sound menu, the lead swap and the endings need', () => {
  assert.deepEqual(Object.keys(SCORES), ['parlour', 'stillwater', 'workshop', 'snowfall', 'gardenatdusk', 'pond', 'overture', 'nocturne', 'pizzicato', 'alpine', 'pastorale', 'ballroom', 'processional', 'musicbox', 'cathedral', 'invention', 'clockwork', 'fizz', 'barndance', 'harbour', 'silentpicture', 'tavern', 'frontporch', 'courtyard', 'mesa', 'island', 'sunday', 'veranda', 'noir', 'rainyday', 'bluehour', 'cafe', 'cabinet', 'neon', 'countdown', 'starfield', 'stack', 'anthem', 'walnut', 'lantern', 'blueglaze', 'pavilion', 'ivory', 'rosewindow', 'crisp']);
  for (const [id, S] of Object.entries(SCORES)) {
    assert.equal(S.id, id);
    assert.ok(S.name && S.collection && S.players && S.leadName, `${id}: a name is missing`);
    assert.ok(S.gain > 0.1 && S.gain < 4 && S.loud > 0.02 && S.loud < 0.4, `${id}: gain ${S.gain}, lead loudness ${S.loud}`);
    assert.equal(S.sections.length, 3);
    for (const hook of ['intro', 'home', 'flip', 'invalid', 'win', 'over']) assert.equal(typeof S[hook], 'function', `${id} has no "${hook}"`);
    for (const sec of S.sections) for (const C of sec) { assert.ok(C.phrases.length >= 2 && C.phrases.every(p => p.length === 4) && C.high.length === 3, `${id}: a chord is not fully written`); }
    assert.ok(ICONS[S.leadIcon], `${id}: no drawing called "${S.leadIcon}"`);
    assert.ok(S.parts.bells && S.parts.bass && S.parts.lead, `${id}: every Score needs lead, bass and bells`);
    assert.ok(S.crown && S.parts[S.crown.part], `${id}: no crown`);
    const c = S.cast;
    assert.ok(c && c.keys.length === 3 && c.keys.every(k => k >= 48 && k <= 59), `${id}: cast keys`);
    for (const role of ['chord', 'bass', 'sing', 'ring', 'hold']) for (const [part] of c[role]) assert.ok(S.parts[part], `${id}: its cast names a part "${part}" it does not have`);
  }
  for (const [id, L] of Object.entries(LEADS)) assert.ok((L.part.voice === 'rec' || VOICES[L.part.voice]) && L.loud > 0.05 && L.name && ICONS[L.icon], `lead choice "${id}"`);
  // each Score offers its own lead and one or two more, and any recording among them is one its band already fetches
  for (const [id, S] of Object.entries(SCORES)) {
    assert.ok(S.leads.length >= 1 && S.leads.length <= 2 && new Set(S.leads).size === S.leads.length, `${id}: two or three leads in all`);
    for (const v of S.leads) {
      const L = LEADS[v];
      assert.ok(L && L.name !== S.leadName, `${id}: lead choice "${v}"`);
      if (L.part.voice === 'rec') assert.ok(banksOf(S).includes(L.part.opt.bank), `${id}: "${v}" needs recordings its band does not use`);
    }
  }
});

test('every recording a Score can ask for is in audio/, and nothing in audio/ is unused', () => {
  const used = new Set();
  for (const S of Object.values(SCORES)) for (const b of banksOf(S)) { used.add(b); assert.ok(MANIFEST.banks[b], `${S.name} needs "${b}"`); }
  assert.deepEqual([...used].sort(), Object.keys(MANIFEST.banks).sort());
  let notes = 0;
  // (a struck bank, played by number, has no pitch to speak of: mark trees measure about 8 kHz)
  const struck = new Set(Object.values(SCORES).flatMap(S => Object.values(S.parts)).filter(P => P.voice === 'hit').map(P => P.opt.bank));
  for (const [b, list] of Object.entries(MANIFEST.banks)) for (const n of list) {
    notes++;
    assert.ok(existsSync(new URL('../audio/' + n.file, import.meta.url)), n.file + ' is missing');
    assert.ok(n.hz > 20 && (n.hz < 5000 || struck.has(b)) && n.gain > 0 && n.seconds > 0.3 && n.seconds <= 12.01, JSON.stringify(n));
  }
  assert.ok(notes > 100);
  assert.deepEqual(banksOf(SCORES.cabinet), []); assert.deepEqual(banksOf(SCORES.neon), []);
});

test('every Score has five endings for a won game and five for a lost one, all different, in every section', () => {
  for (const S of Object.values(SCORES)) for (const kind of ['win', 'over']) {
    const heard = new Set();
    for (let which = 0; which < 5; which++) for (const far of [0.1, 0.5, 0.95]) {
      const { book, player } = fresh(S, far);
      run(book, player, ['place', 'place', 'place', 'stock', 'place', 'home', 'place', 'place', 'place', 'place'], 0.9);
      const before = book.notes.length;
      book.clock += 1; player.event(kind, { ending: which });
      const ending = book.notes.slice(before), t = book.clock, what = `${S.name}, ${kind} ${which + 1} at ${far}`;
      assert.ok(ending.length >= 4, `${what}: only ${ending.length} notes`);
      assert.ok(new Set(ending.map(n => n.part)).size >= 2, `${what}: one instrument alone`);
      for (const n of ending) {
        assert.ok(S.parts[n.part], `${what}: a part "${n.part}" the Score does not have`);
        assert.ok(n.f > 25 && n.f < 4300 || n.voice === 'hit', `${what}: ${n.part} at ${n.f} Hz`);
        assert.ok(n.t >= t && n.t < t + 5 && n.t + n.len < t + 12, `${what}: a note at ${(n.t - t).toFixed(2)} s lasting ${n.len} s`);
        assert.ok(n.vel < (kind === 'win' ? 1.25 : 0.95), `${what}: struck hard (${n.vel.toFixed(2)} on ${n.part})`);
      }
      // a lost game: everything from before the ending is let go
      if (kind === 'over') for (const n of book.notes.slice(0, before)) if (n.cancelled == null && n.t + n.len > t + 1.5) assert.ok(n.released <= Math.max(t + 1.4, n.t + 0.3) + 1e-6, `${what}: a ${n.part} note rang on through the ending`);
      if (far === 0.5) heard.add(ending.map(n => `${n.part}:${Math.round(n.f)}:${(n.t - t).toFixed(2)}`).join(' '));
    }
    assert.equal(heard.size, 5, `${S.name}: two of its ${kind} endings are the same`);
  }
});

test('the endings come in turn: all five before any comes round again, never the same twice running', () => {
  const S = SCORES.parlour, seen = [];
  for (let i = 0; i < 40; i++) { const { book, player } = fresh(S); book.clock += 1; player.event('place'); book.clock += 1; const x = book.notes.length; player.event('over'); seen.push(book.notes.slice(x).map(n => `${n.part}:${Math.round(n.f)}`).join(' ')); }
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], 'the same ending twice running');
  for (let i = 0; i + 5 <= seen.length; i += 5) assert.equal(new Set(seen.slice(i, i + 5)).size, 5, 'an ending came round again before all five were heard');
});

test('an ending is neither cut nor left playing over a new deal', () => {
  for (const ending of ['win', 'over']) for (const S of [SCORES.overture, SCORES.cabinet]) for (let which = 0; which < 5; which++) {
    const { book, player } = fresh(S, 0.9);
    book.clock += 1; player.event('place'); book.clock += 1; player.event(ending, { ending: which });
    const t = book.clock, ended = book.notes.filter(n => n.t >= t), first = book.notes.length;
    book.clock += 0.8; player.event('deal');
    for (const n of ended) {
      if (n.t > book.clock + 0.5) assert.ok(n.cancelled != null, `${S.name}, ${ending}: a note of the ending well ahead was not dropped`);
      else if (n.t + n.len > book.clock + 2) assert.ok(n.released <= book.clock + 1.9 + 1e-6 && n.released >= n.t + 0.4 - 1e-6, `${S.name}, ${ending}: the ending rang on over the new deal, or was cut`);
    }
    assert.ok(book.notes.slice(first).every(n => n.t >= book.clock + 0.6 - 1e-6), `${S.name}: the new game did not wait a breath`);
  }
});

test('in a run of quick moves nothing is cut: the band waits, the beat keeps its own pace', () => {
  for (const S of Object.values(SCORES)) {
    const { book, player } = fresh(S, 0.6);
    run(book, player, ['place', 'place', 'place', 'place'], 0.9);
    const start = book.clock;
    run(book, player, Array(9).fill('place'), 0.2);
    const end = book.clock;
    book.clock += 2.5;                                                 // the run is over
    const mine = book.notes.filter(n => n.t >= start + 0.19);
    for (const n of mine.filter(n => n.cancelled != null)) assert.ok(n.t > n.cancelled - 0.011, `${S.name}: a ${n.part} note was cut after it began`);
    const band = mine.filter(n => n.soft && n.cancelled == null && n.t < end);
    assert.equal(band.filter(n => n.t > start + 0.45).length, 0, `${S.name}: the band began a figure in the middle of a run`);
    assert.ok(mine.filter(n => n.part === 'lead' || n.len >= HELD).length >= 9 || S.lead, `${S.name}: the player's own notes`);
    const beats = mine.filter(n => n.pulse && !n.soft && !n.silent && n.t <= end).map(n => n.t).filter((t, i, a) => i === 0 || t - a[i - 1] > 0.05);
    for (let i = 1; i < beats.length; i++) assert.ok(beats[i] - beats[i - 1] >= 0.36, `${S.name}: the beat was struck ${(beats[i] - beats[i - 1]).toFixed(2)} s after the last`);
    // (a Score with a groove of its own answers with the groove, which plays on through the run)
    if (S.id !== 'cathedral') assert.ok(book.notes.some(n => (n.soft || (S.groove && n.amb)) && n.cancelled == null && n.t > end + 0.3), `${S.name}: the band did not answer once the run was over`);
  }
});

test('the stock turned fast: every turn sounds, the harmony keeps its own step', () => {
  for (const S of Object.values(SCORES)) {
    const { book, player } = fresh(S, 0.6);
    run(book, player, ['place', 'stock'], 0.9);
    const c0 = player.c, n0 = book.notes.length;
    for (let i = 0; i < 8; i++) { const before = book.notes.length; book.clock += 0.18; player.event('stock'); assert.ok(book.notes.length > before, `${S.name}: a turn of the stock made no sound`); }
    const changes = (player.c - c0 + 8) % 4 + 0;
    assert.ok(book.notes.length - n0 < 8 * 6, `${S.name}: ${book.notes.length - n0} notes for eight quick turns`);
    assert.ok(player.visits.size <= 5, `${S.name}: the harmony raced`);
    assert.ok(changes <= 3);
  }
});

test('cards flying home ring one bell each (every other card on bells that ring long)', () => {
  for (const S of Object.values(SCORES)) {
    const { book, player } = fresh(S, 0.8);
    run(book, player, ['place', 'home'], 0.9);
    const n0 = book.notes.length;
    for (let i = 0; i < 10; i++) { book.clock += 0.12; player.event('home', { rank: i + 1 }); }
    const rung = book.notes.slice(n0);
    const want = S.parts.bells.rest ? 5 : 10;                    // bells that ring long: every other card
    assert.equal(rung.length, want, `${S.name}: ${rung.length} notes for ten cards`);
    assert.ok(rung.every(n => n.part === 'bells') && new Set(rung.map(n => Math.round(n.f))).size >= 3);
  }
});

test('the music builds: further into a game the band is stronger and fuller, and near the end the tune is crowned', () => {
  for (const S of Object.values(SCORES)) {
    const at = far => { const { book, player } = fresh(S, far); const n0 = book.notes.length; run(book, player, ['place', 'place', 'stock', 'place', 'home', 'place', 'place', 'place', 'stock', 'place', 'place', 'home', 'place', 'place'], 0.9); book.clock += 3; return { notes: book.notes.slice(n0).filter(n => n.cancelled == null), player }; };
    const early = at(0.02), mid = at(0.5), late = at(0.95);
    const energy = r => r.notes.reduce((a, n) => a + n.vel * n.vel * Math.min(n.len, 3), 0), kinds = r => new Set(r.notes.map(n => n.part)).size;
    assert.ok(energy(mid) >= energy(early) && energy(late) > energy(mid) * 1.1 && energy(late) > energy(early) * 1.5, `${S.name}: energy ${energy(early).toFixed(1)}, ${energy(mid).toFixed(1)}, ${energy(late).toFixed(1)}`);
    assert.ok(kinds(late) >= kinds(early), `${S.name}: fewer instruments late than early`);
    assert.equal(late.player.stage, 5); assert.equal(early.player.stage, 0);
  }
  // the crown: only in the last stretch
  const S = SCORES.parlour, count = far => {
    const { book, player } = fresh(S, far), times = [];
    for (let i = 0; i < 6; i++) { book.clock += 0.9; times.push(book.clock); player.event('place'); }
    return book.notes.filter(n => n.part === S.crown.part && times.some(t => Math.abs(n.t - t - 0.03) < 1e-6)).length;
  };
  assert.ok(count(0.9) >= 5 && count(0.7) === 0, `crown notes at 0.9: ${count(0.9)}, at 0.7: ${count(0.7)}`);
});

test('a game moves through the music by being played, even with nothing home', () => {
  const S = SCORES.overture, book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
  book.clock = 1; player.event('deal'); player.progress(0);
  const reached = [];
  for (let i = 0; i < 130; i++) { book.clock += 0.9; player.event(i % 5 === 4 ? 'stock' : 'place'); reached.push(player.sec); }
  assert.equal(reached[20], 0); assert.equal(reached[70], 1); assert.equal(reached[125], 2);
  assert.ok(player.far <= 0.8 + 1e-9, 'play alone reached the last stretch, which is for games nearly won');
});

test("Sunday's walking bass stays in step with the chords at a steady pace", () => {
  const S = SCORES.sunday, book = notebook(), player = new ScorePlayer(S, book);
  book.clock = 1; player.event('deal');
  for (let i = 0; i < 12; i++) {
    book.clock += 0.9; player.event('place');
    const down = book.notes.filter(n => n.part === 'low' && n.cancelled == null && !n.silent && n.t === book.clock);
    if (i % 4 === 0) assert.equal(down.length && Math.round(69 + 12 * Math.log2(down[0].f / 440)), player.chord.walk[0], `move ${i}: the bass was not on the chord's first step`);
  }
});

// ---- each game's own way into the music ----
import { way } from '../js/core/sound.js';

test('each game has its own way into the music', () => {
  assert.deepEqual(way('chain', { n: 1 }), ['place', { n: 1 }]);
  assert.equal(way('chain', { n: 4 })[1].ring, 2, 'a Golf run climbs');
  assert.equal(way('slide')[0], 'place');
  assert.equal(way('merge', { values: [4] })[0], 'place', 'in 2048 a join still carries the tune');
  assert.ok(way('merge', { values: [4, 512] })[1].ring > way('merge', { values: [8] })[1].ring, 'a larger tile rings higher');
  assert.equal(way('merge', { values: [64], best: true })[0], 'home', 'a new largest tile is a landmark');
  assert.equal(way('clear', { n: 30 })[1].peal, 6);
  assert.equal(way('clear', { n: 400 })[1].peal, 8);
  assert.equal(way('card', { cell: true })[0], 'stock', 'a free cell moves the harmony');
  assert.equal(way('card', {})[0], 'place');
  assert.equal(way('pair', { row: 3 })[0], 'home');
  assert.equal(way('pair')[0], 'place');
  assert.equal(way('draw')[0], 'stock');
});

test('a ring adds one bell over the tune, higher for a higher step; a peal rings that many bells', () => {
  for (const S of Object.values(SCORES)) {
    const bellsOf = o => {
      const book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
      book.clock += 0.4; player.event('deal'); book.clock += 3; const from = book.notes.length;
      player.event(o.peal ? 'home' : 'place', o);
      return book.notes.slice(from).filter(n => n.part === 'bells' && !n.soft);
    };
    const plain = bellsOf({}).length, low = bellsOf({ ring: 0 }), high = bellsOf({ ring: 7 });
    assert.equal(low.length, plain + 1, `${S.name}: one bell for a ring`);
    assert.ok(Math.max(...high.map(n => n.f)) > Math.max(...low.map(n => n.f)), `${S.name}: a higher step rings higher`);
    assert.ok(high.every(n => n.f < 2200), `${S.name}: no bell above the top of the range`);
    assert.equal(bellsOf({ peal: 5 }).length, S.parts.bells.rest ? 3 : 5, `${S.name}: five bells in a peal of five (three on bells that ring long)`);
  }
});

test('bells that ring long are given room: Cathedral rings no bell on a move within its rest of the last', () => {
  const S = SCORES.cathedral, rest = S.parts.bells.rest;
  assert.ok(rest >= 2, 'Cathedral names a rest for its bells');
  const book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
  book.clock += 0.4; player.event('deal'); book.clock += 4;
  const from = book.notes.length;
  for (let i = 0; i < 12; i++) { book.clock += 0.7; player.event('place', { ring: i % 5 }); }
  const bells = book.notes.slice(from).filter(n => n.part === 'bells').map(n => n.t).sort((a, b) => a - b);
  assert.ok(bells.length >= 2 && bells.length <= 5, `a bell now and then, not on every move (${bells.length} in 12 moves)`);
  for (let i = 1; i < bells.length; i++) assert.ok(bells[i] - bells[i - 1] >= rest - 0.1, 'bells at least a rest apart');
  const peal = (() => { const b = notebook(), p = new ScorePlayer(S, b, { endings: ENDINGS }); b.clock += 0.4; p.event('deal'); b.clock += 4; const k = b.notes.length; p.event('home', { peal: 8 }); return b.notes.slice(k).filter(n => n.part === 'bells').length; })();
  assert.equal(peal, 4, 'a peal of eight is four on long bells');
});

// ---- the organ's recordings are evened out ----
import { steady } from '../js/core/recordings.js';

test('a held note that wavers is evened out once it has spoken; its beginning and its level are kept', () => {
  const rate = 44100, x = new Float32Array(rate * 4);
  // a tone that speaks at once, falls to a third between 0.15 and 0.4 s, and surges at 2 s
  const shape = t => (t < 0.03 ? t / 0.03 : t > 0.15 && t < 0.4 ? 0.32 : t > 2 && t < 2.3 ? 2 : 1);
  for (let i = 0; i < x.length; i++) x[i] = 0.2 * shape(i / rate) * Math.sin(2 * Math.PI * 523 * i / rate);
  const level = (a, b) => { let s = 0; for (let i = Math.round(a * rate); i < b * rate; i++) s += x[i] * x[i]; return Math.sqrt(s / ((b - a) * rate)); };
  const usual = level(1, 1.5), start = level(0, 0.02);
  assert.ok(level(0.2, 0.35) < usual * 0.4, 'the made-up note has a hole in it');
  const lifted = steady(x, rate);
  assert.ok(lifted > 6, `it was lifted where it fell away (${lifted.toFixed(1)} dB)`);
  assert.ok(level(0.2, 0.35) > usual * 0.8, 'the hole is filled');
  assert.ok(level(2.05, 2.25) < usual * 1.25, 'the surge is held down');
  assert.ok(Math.abs(level(1, 1.5) / usual - 1) < 0.05, 'what was steady is as loud as it was');
  assert.ok(Math.abs(level(0, 0.02) / start - 1) < 0.2, 'how it begins is left alone');
});

test('the organ evening-out changes slowly, leaves the beginning alone and eases away before the end of the body', async () => {
  const { steadyCurve } = await import('../js/core/recordings.js');
  const rate = 44100, x = new Float32Array(rate * 6);
  const shape = t => (t < 0.05 ? t / 0.05 : t > 0.25 && t < 0.45 ? 0.3 : t > 2 && t < 2.2 ? 2.2 : 1);
  for (let i = 0; i < x.length; i++) x[i] = 0.2 * shape(i / rate) * Math.sin(2 * Math.PI * 440 * i / rate);
  const { hop, db } = steadyCurve(x, rate);
  let fastest = 0; for (let i = 1; i < db.length; i++) fastest = Math.max(fastest, Math.abs(db[i] - db[i - 1]) / (hop / rate));
  assert.ok(fastest < 130, `it never changes faster than a swell (${fastest.toFixed(0)} dB a second)`);
  assert.ok(Math.max(...db.slice(0, 5).map(Math.abs)) < 0.01, 'the first tenth of a second is as recorded');
  assert.ok(Math.abs(db[db.length - 26]) < 0.1, 'the correction has eased away by the last half second');
  assert.ok(Math.max(...db) > 4, 'a dip a fifth of a second wide is lifted');
});

// ---- 0.15.0: the tune on the beat, the touch sound, merging, ambience ----
const timed = (S, clock = 1) => { const book = notebook(); book.clock = clock; const player = new ScorePlayer(S, book, { endings: ENDINGS, timed: true }); return { book, player }; };

test('a timed player lands every tune note on an eighth note of the Score\'s tempo, and a touch sounds at once when it has to wait', () => {
  for (const S of Object.values(SCORES)) {
    const { book, player } = timed(S, 1.003);
    player.event('deal');
    for (let i = 0; i < 40; i++) {
      book.clock += 0.53 + (i % 5) * 0.137;
      const k = book.notes.length; player.event('place');
      const mine = book.notes.slice(k), lead = mine.find(n => n.part === 'lead' && n.tune), touch = mine.find(n => n.touch);
      const sw = S.swing || 0.5, beat = ((lead.t - player.zero) / (2 * player.E)) % 1;          // in a Score that swings, the eighth note off the beat falls late
      assert.ok(lead.t === book.clock || [0, sw, 1].some(w => Math.abs(beat - w) < 1e-6), `${S.name}: a tune note off the eighth notes`);
      assert.ok(lead.t - (book.clock) <= 2 * player.E * Math.max(sw, 1 - sw) + 0.01, `${S.name}: a tune note waited longer than an eighth note`);
      if (lead.t - book.clock > 0.03) assert.ok(touch && Math.abs(touch.t - book.clock) < 0.01, `${S.name}: a waiting note had no touch sound`);
      else assert.ok(!touch, `${S.name}: a touch sound on a move already on the beat`);
    }
  }
});

test('moves faster than an eighth note merge: one tune note sounds, the tune still moves on by each move', () => {
  const S = SCORES.parlour, { book, player } = timed(S);
  player.event('deal'); book.clock += 3;
  const k0 = player.k;
  // three taps inside one eighth note, just after a beat
  book.clock = player.zero + Math.ceil((book.clock - player.zero) / player.E) * player.E + 0.05;
  for (let i = 0; i < 3; i++) { player.event('place'); book.clock += 0.06; }
  const tune = book.notes.filter(n => n.part === 'lead' && n.tune);
  assert.equal(tune.filter(n => !n.cancelled).length, 1, 'more than one tune note in one eighth note');
  assert.equal(tune.length, 3);
  assert.equal(player.k, k0 + 3, 'the tune did not move on by each move');
});

test('the ambience plays a held chord at its calmest before a game, thickens as the game goes on, and fades when asked to rest', () => {
  for (const S of Object.values(SCORES)) {
    const calm = timed(S);
    for (let i = 0; i < 80; i++) { calm.book.clock += 0.25; calm.player.ambient(calm.book.clock + 0.9); }
    const a = calm.book.notes.filter(n => n.amb);
    assert.ok(a.length >= 2, `${S.name}: no ambience on the launcher`);
    assert.ok(a.every(n => n.vel < 0.6), `${S.name}: ambience too strong`);
    const late = timed(S); late.player.event('deal'); late.player.progress(0.95);
    for (let i = 0; i < 80; i++) { late.book.clock += 0.25; late.player.ambient(late.book.clock + 0.9); }
    const b = late.book.notes.filter(n => n.amb);
    assert.ok(b.length > a.length * 1.5, `${S.name}: the ambience did not thicken (${a.length} notes calm, ${b.length} late)`);
    const n = late.book.notes.length; late.player.ambient(late.book.clock + 0.9, { rest: true });
    for (let i = 0; i < 20; i++) { late.book.clock += 0.25; late.player.ambient(late.book.clock + 0.9, { rest: true }); }
    assert.equal(late.book.notes.length, n, `${S.name}: ambience went on while resting`);
  }
});

test('a player that is not timed plays as before: on the move, no touch sound, no ambience unless asked', () => {
  const book = notebook(), player = new ScorePlayer(SCORES.parlour, book);
  book.clock = 1.1; player.event('deal');
  book.clock += 0.93; player.event('place');
  assert.ok(book.notes.some(n => n.part === 'lead' && Math.abs(n.t - book.clock) < 0.01));
  assert.ok(!book.notes.some(n => n.touch || n.amb));
});

test('a Score may swing, or count three beats to the bar', () => {
  const base = SCORES.parlour, E = 30 / base.bpm;
  // swing: the eighth note off the beat falls two thirds of the way through it
  const { book, player } = timed(Object.assign(Object.create(base), { swing: 2 / 3 }));
  const z = player.zero;
  assert.ok(Math.abs(player.slot(1) - (z + 2 * E * 2 / 3)) < 1e-9 && Math.abs(player.slot(2) - (z + 2 * E)) < 1e-9 && Math.abs(player.slot(5) - (z + 4 * E + 2 * E * 2 / 3)) < 1e-9);
  assert.ok(Math.abs(player.snap(z + E) - player.slot(1)) < 1e-9, 'a move at the even eighth waits for the swung one');
  assert.ok(Math.abs(player.snap(z + 1.6 * E) - player.slot(2)) < 1e-9, 'a move after the swung eighth lands on the beat');
  assert.ok(Math.abs(player.snap(z + 0.01) - (z + 0.01)) < 1e-9, 'a move just after a beat counts as on it');
  assert.ok(Math.abs(player.near(z + 1.1 * E) - player.slot(1)) < 1e-9);
  player.event('deal'); book.clock = z + 3 * E + 0.05; player.event('place', { rank: 1 });
  const tune = book.notes.filter(n => n.part === 'lead' && !n.touch).pop();
  const off = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => Math.abs(player.slot(k) - tune.t));
  assert.ok(Math.min(...off) < 1e-6, 'the tune lands on a swung eighth note');
  // even time is unchanged
  const even = timed(base).player;
  for (const t of [1.01, 1.2, 1.37, 2.5]) assert.ok(Math.abs(((even.snap(t) - even.zero) / E) % 1) < 1e-6 || Math.abs(even.snap(t) - t) < 1e-9 || Math.abs((((even.snap(t) - even.zero) / E) % 1) - 1) < 1e-6);
  // a waltz: six eighth notes to the bar, and the ambience keeps to them
  const w = timed(Object.assign(Object.create(base), { beats: 3 }));
  assert.equal(w.player.per, 6);
  assert.ok(Math.abs(w.player.down(w.player.zero + 0.1) - (w.player.zero + 6 * E)) < 1e-9);
  w.player.progress(0.9); w.player.ambient(w.player.zero + 40 * E);
  const amb = w.book.notes.filter(n => n.amb);
  assert.ok(amb.length > 4, 'the ambience plays');
  for (const n of amb) { const k = (n.t - w.player.zero) / E; assert.ok(Math.abs(k - Math.round(k)) < 1e-6, 'an ambience note off the eighth notes'); }
});

test('Golden Koi: touches of the pond keep the song going, as moves do (Jack 2026-12-09, "a")', () => {
  const run = stirring => {
    const { book, player } = play(SCORES.anthem, { game: [[0.4, 'deal'], [2, 'place']] });
    let turns = 0, was = player.chord;
    for (let s = 0; s < 120; s += 0.25) {
      book.clock += 0.25; player.ambient(book.clock + 0.9);
      if (stirring && s % 2 < 0.25) player.stir(book.clock);
      if (s > 80 && player.chord !== was) turns++;
      was = player.chord;
    }
    return turns;
  };
  assert.equal(run(false), 0, 'with nobody playing, the song rests after a minute');
  assert.ok(run(true) >= 3, 'with the pond being played, the chords keep moving');
});

// Golden Koi, the player conducts (Jack, 2026-12-09: "the user is essentially the conductor but
// the band/orchestra is forgiving of conductor's mistakes and inexperience so it doesn't ruin the song").
test('Golden Koi: the player conducts, and each part of it can be switched off', () => {
  const was = { ...CONTROL };
  const at = (on, sec, script) => {
    Object.assign(CONTROL, was, on);
    const book = notebook(), player = new ScorePlayer(SCORES.anthem, book, { endings: ENDINGS });
    pass(book, player, 0.4); player.event('deal'); pass(book, player, 2);
    if (sec != null) player.sec = sec;
    let turns = 0, chord = player.chord;
    for (const [gap, kind] of script) { const end = book.clock + gap; while (book.clock < end - 0.01) { pass(book, player, 0.25); if (player.chord !== chord) { turns++; chord = player.chord; } } if (kind) player.event(kind); }
    return { book, player, turns };
  };
  try {
    // wait: with no move, the band stays on its chord (it still plays, in time)
    const still = at({ wait: true }, null, [[0, 'place'], [24]]), going = at({ wait: false }, null, [[0, 'place'], [24]]);
    assert.equal(still.turns, 0, 'the song waited for the next move');
    assert.ok(going.turns >= 3, `without waiting the chords went on (${going.turns})`);
    assert.ok(still.book.notes.filter(n => n.amb && n.t > 15).length > 10, 'the band kept playing while it waited');
    // room: from the build on, the band's piano keeps under the tune
    const moves = Array.from({ length: 16 }, () => [1.5, 'place']);
    const top = r => Math.max(...r.book.notes.filter(n => n.amb && n.part === 'keys' && n.t > 6).map(n => n.f));
    assert.ok(top(at({ room: true }, 2, moves)) < 450, 'the band\'s piano stayed low');
    assert.ok(top(at({ room: false }, 2, moves)) > 600, 'without room it played the tune\'s register');
    // steer: fifteen seconds without a move pulls the band back to kick and bass; a run fills it out
    const hats = (on, from) => { const r = at(on, 2, [...moves, [30]]); const end = r.book.clock - 30; return r.book.notes.filter(n => n.amb && n.part === 'hat' && n.t > end + from && n.t < end + 28).length; };
    assert.equal(hats({ steer: true }, 17), 0, 'no hats once the player had paused');
    assert.ok(hats({ steer: false }, 17) > 4, 'without steering the hats played on');
    // voice: the band dips under each move's notes
    const dips = []; const book = notebook(); book.duck = (t, depth) => dips.push(depth);
    Object.assign(CONTROL, was, { voice: true });
    const player = new ScorePlayer(SCORES.anthem, book, { endings: ENDINGS });
    pass(book, player, 0.4); player.event('deal'); pass(book, player, 2); player.sec = 1; player.event('place');
    assert.ok(dips.length === 1 && dips[0] < 1, 'the band stepped back under the move');
  } finally { Object.assign(CONTROL, was); }
});

test('a game can ask for its own notes back: Chimes plays a cleared wall back on the bells', () => {
  const pc = f => ((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12, pcm = m => ((m % 12) + 3) % 12;
  for (const S of Object.values(SCORES)) {
    const book = notebook(), player = new ScorePlayer(S, book, { endings: ENDINGS });
    player.event('deal');
    for (let i = 0; i < 6; i++) { book.clock += 0.7; player.event('place', { ring: i % 7, keep: true }); }
    const kept = player.mine.slice();
    assert.equal(kept.length, 6, `${S.name}: a note kept for each move`);
    book.clock += 0.8;
    const before = book.notes.length;
    player.event('home', { replay: true, peal: 8 });
    const back = book.notes.slice(before).filter(n => n.part === (S.parts.bells ? 'bells' : 'lead')).sort((a, b) => a.t - b.t);
    // the same notes, in order (moved by octaves into a range a bell carries in)
    assert.deepEqual(back.slice(0, 6).map(n => pc(n.f)), kept.map(pcm), `${S.name}: the same notes, in order`);
    assert.equal(player.mine.length, 0, 'and then forgets them');
  }
});
