// Walls' own Score, Rose Window, and Walls' own sounds (2026-12-13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer } from '../js/core/score.js';
import { ENDINGS } from '../js/scores/endings.js';
import { RoseWindow } from '../js/scores/rosewindow.js';
import { SOUNDS, SCORE_ONLY, way, restFor } from '../js/core/sound.js';
import { SUGGESTED } from '../js/scores/suggested.js';
import { FITS } from '../js/scores/fits.js';
import { newGame, startWall, wallSecs, panOf, GROW, COLS } from '../js/games/walls.js';

function notebook() {
  const book = { clock: 0, notes: [], now: () => book.clock, start: n => book.notes.push(n), release: (n, at) => { n.released = Math.min(n.released ?? Infinity, at); }, cancel: n => { n.cancelled = book.clock; } };
  return book;
}
// Walls' reports, through the same ways the app uses, with time passing as it does
function play(list, lives = 3) {
  const book = notebook(), player = new ScorePlayer(RoseWindow, book, { endings: ENDINGS });
  const pass = gap => { const end = book.clock + gap; while (book.clock + 0.25 < end) { book.clock += 0.25; player.ambient(book.clock + 0.9); } book.clock = end; player.ambient(book.clock + 0.9); };
  pass(0.4); player.event(...way('deal', { lives }));
  const heard = [];
  for (const [gap, name, o] of list) { pass(gap); const n = book.notes.length; player.event(...way(name, o || {})); heard.push([name, book.notes.slice(n)]); }
  return { book, player, heard };
}
// how long a note actually sounds: its written length, or less if it was let go
const sounds = n => Math.min(n.len, n.released != null ? n.released - n.t : Infinity, n.dur ?? Infinity);

test('Walls has its own sounds and its own Score; Starfield is on the More list; it rests 40 s after the balls stop', () => {
  assert.equal(SUGGESTED.walls, 'rosewindow');
  assert.equal(RoseWindow.game, 'walls');
  assert.equal(FITS.walls.keep[0], 'rosewindow');
  assert.ok(!FITS.walls.keep.includes('starfield') && !FITS.walls.hidden.includes('starfield'), 'Starfield is on the More list');
  assert.equal(restFor('walls'), 40);
  for (const name of ['grow', 'set', 'fence', 'crack', 'cleared', 'board']) assert.ok(SOUNDS[name], name);
  // the balls: heard only in a Score, and never as a touch
  assert.ok(SCORE_ONLY.has('bounce') && !SOUNDS.bounce);
  assert.deepEqual(way('bounce', { ball: 2 }), ['flip', { ball: 2, bounce: true, tapped: false }]);
  assert.equal(way('cleared')[1].peal, 8);
  assert.equal(way('fence', { n: 2 })[1].rank, 3);
  assert.equal(way('fence', { n: 30 })[1].peal, 7);
  assert.equal(way('crack')[0], 'invalid');
});

test('the game says how long each end of a wall will take, and where it is', () => {
  const S = newGame(5);
  assert.deepEqual(wallSecs(S), [0, 0]);
  const c = 10, r = 12;
  assert.ok(startWall(S, c, r, 'h'));
  const [a, b] = wallSecs(S);
  assert.ok(Math.abs(a - c / GROW) < 0.01 && Math.abs(b - (COLS - 1 - c) / GROW) < 0.01, `${a} ${b}`);
  assert.equal(panOf(0), -0.95); assert.equal(panOf(COLS - 1), 0.95);
});

test('a wall is a held glass, a second joins near the far side, and a broken end lets them go with one low note', () => {
  const alone = play([[1, 'grow', { secs: [0.4, 1.4], pan: 0 }]]).heard[0][1];
  assert.ok(alone.find(n => n.part === 'lead').len >= 1.9, 'held as long as the wall takes');
  const { heard } = play([[1, 'grow', { secs: [0.4, 1.4], pan: 0 }], [0.5, 'crack', { lives: 2 }]]);
  const wall = heard[0][1].filter(n => n.part === 'lead' || n.part === 'fifth');
  assert.equal(wall.length, 2, 'the glass and, nearing the far side, the second glass');
  const crack = heard[1][1];
  assert.equal(crack.filter(n => n.part === 'bass').length, 1, 'one soft low note');
  assert.ok(crack.every(n => n.vel < 0.2), 'softly');
  for (const n of wall) assert.ok(sounds(n) < 1.2, `the ${n.part} let go (${sounds(n).toFixed(2)} s)`);
});

test('each ball has its own note, and at most one an eighth note is heard', () => {
  const list = [[0.5, 'grow', { secs: [0.2, 0.2] }]];
  for (let i = 0; i < 12; i++) list.push([0.05, 'bounce', { ball: i % 3 }]);
  const { heard, player } = play(list);
  const glints = heard.slice(1).flatMap(([, ns]) => ns.filter(n => n.part === 'glint'));
  assert.ok(glints.length >= 2 && glints.length <= 12 * 0.05 / player.E + 1, `${glints.length} glints`);
  for (let i = 1; i < glints.length; i++) assert.ok(glints[i].t - glints[i - 1].t >= player.E * 0.9);
  const notes = new Set(play([[1, 'bounce', { ball: 0 }], [1, 'bounce', { ball: 1 }], [1, 'bounce', { ball: 2 }]]).heard.map(([, ns]) => ns.find(n => n.part === 'glint').f));
  assert.equal(notes.size, 3, 'three balls, three notes');
});

test('on the last life the window\'s chord thins out', () => {
  const chord = lives => { const { book } = play([[1, 'fence', { n: 2 }], [1, 'fence', { n: 2 }], [1, 'fence', { n: 2 }], [2, 'grow', { secs: [0.3, 0.3], lives }]], lives); const t = book.clock; return book.notes.filter(n => n.part === 'window' && n.t <= t && n.t + sounds(n) > t + 1); };
  const full = chord(3), bare = chord(1);
  assert.ok(full.length >= 4, `full: ${full.length}`);
  assert.ok(bare.length <= 2 && bare.length >= 1, `bare: ${bare.length}`);
});

test('the single instrument holds the wall note as long as the wall takes, and stays within its limits', () => {
  const m = { walk: () => 5, turn: l => l[0], side: () => 0 };
  const g = SOUNDS.grow({ secs: [0.3, 2.2], pan: 0.5 }, m);
  assert.equal(g.length, 2);
  assert.ok(g[0][3] >= 2.7 && g[1][1] === 9);
  assert.equal(SOUNDS.fence({ n: 30 }, m).length, 7);
  assert.equal(SOUNDS.fence({ n: 2 }, m).length, 1);
});
