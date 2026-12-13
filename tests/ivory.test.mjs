// Ivory, Dominoes' own Score (Jack's picks, 2026-12-13), and what Dominoes tells the music.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScorePlayer } from '../js/core/score.js';
import { SCORES } from '../js/scores/index.js';
import { wayFor, way, SOUNDS } from '../js/core/sound.js';
import { heard } from '../js/games/dominoes.js';
import { newMatch, legal, apply } from '../js/games/dominoesrules.js';

const S = SCORES.ivory;
function band() {
  const book = { clock: 0, notes: [], now: () => book.clock, start: n => book.notes.push(n), release: (n, at) => { n.released = Math.min(n.released ?? Infinity, at); }, cancel: n => { n.cancelled = book.clock; } };
  const player = new ScorePlayer(S, book, {});
  const say = (gap, name, o = {}) => { book.clock += gap; const from = book.notes.length; player.event(...wayFor(S, name, o)); return book.notes.slice(from); };
  return { book, player, say };
}
const midi = f => Math.round(69 + 12 * Math.log2(f / 440));

test('Ivory is Dominoes\' own and suggested there; Island moves to More', async () => {
  const { SUGGESTED } = await import('../js/scores/suggested.js'), { FITS } = await import('../js/scores/fits.js');
  assert.equal(S.game, 'dominoes');
  assert.equal(SUGGESTED.dominoes, 'ivory');
  assert.ok(FITS.dominoes.keep.includes('ivory') && !FITS.dominoes.keep.includes('island') && !FITS.dominoes.hidden.includes('island'));
});

test('a tile plays the number it joins on, softly, then the one it leaves open; the other side lower and to the left', () => {
  const { say, player } = band();
  say(0.4, 'deal');
  const L = player.chord.ladder;
  const mine = say(3, 'domino', { who: 0, a: 2, b: 5 }).filter(n => n.part === 'lead');
  assert.deepEqual(mine.map(n => midi(n.f)), [L[2], L[5]]);
  assert.ok(mine[0].vel < mine[1].vel && mine[1].t > mine[0].t + 0.15, 'the join is soft and first');
  const theirs = say(3, 'domino', { who: 1, a: 5, b: 1 }).filter(n => n.part === 'left');
  const L2 = player.chord.ladder;
  assert.deepEqual(theirs.map(n => midi(n.f)), [L2[5] - 12, L2[1] - 12]);
  assert.ok(S.parts.left.pan < 0 && S.parts.lead.pan > 0);
  const dbl = say(3, 'domino', { who: 0, a: 4, b: 4, double: true }).filter(n => n.part === 'lead');
  assert.equal(midi(dbl[1].f) - midi(dbl[0].f), 12, 'a double is its note and its octave');
  assert.ok(!Object.keys(S.parts).includes('clack'), 'no clack');
});

test('at one tile left the band leans in and holds until the hand ends; the hand ends warmer when you won it', () => {
  const { say, book } = band();
  say(0.4, 'deal');
  const lean = say(3, 'domino', { who: 0, a: 1, b: 3, left: 1 }).filter(n => n.part === 'viola' && n.len >= 10);
  assert.equal(lean.length, 3);
  say(3, 'domino', { who: 1, a: 3, b: 0, left: 4 });
  say(2.5, 'draw', { who: 0 });
  for (const n of lean) assert.ok(!(n.released < 8.5), 'still held through the next moves');
  const won = say(3, 'hand', { won: true, delay: 0.3 });
  for (const n of lean) assert.ok(n.released <= book.clock + 0.3 + 1.6, 'let go at the hand\'s end');
  const lost = band(); lost.say(0.4, 'deal'); const l = lost.say(3, 'hand', { won: false });
  const up = won.filter(n => n.part === 'roll').map(n => n.f), down = l.filter(n => n.part === 'roll').map(n => n.f);
  assert.ok(up.length >= 5 && up.every((f, i) => !i || f > up[i - 1]), 'yours climbs home');
  assert.ok(down.length >= 4 && down.every((f, i) => !i || f < down[i - 1]), 'theirs falls');
});

test('a pass is two soft notes falling, in the passer\'s voice; other Scores hear passes and hand ends as before', () => {
  const { say } = band();
  say(0.4, 'deal');
  const p = say(3, 'pass', { who: 1 });
  assert.equal(p.length, 2); assert.ok(p.every(n => n.part === 'left') && p[1].f < p[0].f);
  assert.deepEqual(wayFor(SCORES.island, 'pass', { who: 0 }), ['flip', { who: 0 }]);
  assert.equal(wayFor(SCORES.island, 'hand', { won: true })[0], 'stock');
  assert.equal(way('domino', { out: true })[0], 'home');
  assert.equal(wayFor(S, 'domino', { out: true })[0], 'place');
});

test('Dominoes reports who played, the joining number and the open number', () => {
  const G = newMatch({ variant: 'draw', target: 50, seed: 3 });
  let m = legal(G).find(x => x.type === 'play');
  const first = heard(G, m);
  assert.equal(first.first, true); assert.equal(first.who, G.turn);
  apply(G, m);
  for (let i = 0; i < 40 && !G.over; i++) {
    m = legal(G)[0];
    if (m.type !== 'play') { apply(G, m); continue; }
    const h = heard(G, m), [L, R] = [G.line[0][0], G.line[G.line.length - 1][1]], end = m.side === 'L' ? L : R;
    assert.equal(h.a, end); assert.deepEqual([h.a, h.b].sort(), [...m.tile].sort()); assert.equal(h.first, false);
    apply(G, m);
  }
});

test('the single instrument plays the same ideas', () => {
  const t = SOUNDS.domino({ who: 0, a: 1, b: 5 }), c = SOUNDS.domino({ who: 1, a: 1, b: 5 });
  assert.equal(t.length, 2); assert.ok(t[0][2] < t[1][2] && t[1][0] > t[0][0], 'join soft, then open');
  assert.ok(c[0][1] < t[0][1] && c[0][4] < t[0][4], 'the other side lower and to the left');
  assert.ok(SOUNDS.domino({ who: 0, a: 2, b: 5, out: true }).length > 3, 'the last tile runs up');
  const w = SOUNDS.hand({ won: true }), l = SOUNDS.hand({ won: false });
  assert.ok(w.at(-1)[1] > w[0][1] && l.at(-1)[1] < l[0][1]);
  const p = SOUNDS.pass({ who: 0 }); assert.ok(p.length === 2 && p[1][1] < p[0][1]);
});
