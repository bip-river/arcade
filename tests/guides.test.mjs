// The strategy guides: every lesson is a real, whole position, and every verdict it
// gives is what an exhaustive search finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, loadGuide, cardId, cardCode } from '../js/guides/index.js';
import * as golf from '../js/games/golf.js';
import * as pyramid from '../js/games/pyramid.js';
import * as freecell from '../js/games/freecell.js';
import * as mines from '../js/games/mines.js';
import { mk, faceUp } from '../js/core/cards.js';
import { GAMES } from '../js/games/registry.js';

test('cards are written and read back the same way', () => {
  for (let id = 0; id < 52; id++) {
    assert.equal(cardId(cardCode(mk(id, true))), id);
    assert.equal(cardId(cardCode(mk(id, false))), id);
  }
  assert.throws(() => cardId('1h'));
});

test('every guide belongs to a game on the launcher', () => {
  for (const id of Object.keys(GUIDES)) assert.ok(GAMES.some(g => g.id === id), id);
  for (const g of GAMES) assert.ok(GUIDES[g.id], g.id + ' has no guide');
});

test('every guide has principles, and tips point at lessons that exist', async () => {
  for (const id of Object.keys(GUIDES)) {
    const g = await loadGuide(id);
    assert.equal(g.game, id);
    assert.ok(g.tips.length >= 4, id);
    for (const t of g.tips) {
      assert.ok(t.head && t.text, id);
      if (t.lesson != null) assert.ok(g.lessons[t.lesson], `${id}: tip points at lesson ${t.lesson}`);
    }
    // Messages name cards in words: an iPhone may draw suit symbols as emoji.
    assert.doesNotMatch(JSON.stringify(g), /[♠♣♥♦]/);
  }
});

// What each move a player can make leads to, from each lesson's position. Each game
// says how to set a lesson up, which moves there are (by the names the guides use), and
// what the search finds after one.
const clone = S => JSON.parse(JSON.stringify(S));
const games = {
  golf: {
    state: L => {
      const piles = { stock: L.stock.split(' ').map(c => mk(cardId(c), false)), waste: L.waste.split(' ').map(c => mk(cardId(c), true)) };
      golf.T.forEach((t, i) => { piles[t] = L.cols[i].split(' ').map(c => mk(cardId(c), true)); });
      return { piles, wrap: false };
    },
    moves: S => {
      const P = S.piles, w = P.waste[P.waste.length - 1], out = [];
      for (const t of golf.T) if (P[t].length && golf.plays(P[t][P[t].length - 1], w, false)) out.push([cardCode(P[t][P[t].length - 1]), s => { s.piles.waste.push(s.piles[t].pop()); }]);
      if (P.stock.length) out.push(['stock', s => { s.piles.waste.push(faceUp(s.piles.stock.pop())); }]);
      return out;
    },
    verdict: golf.verdict,
    check: (L, S) => {
      assert.equal(S.piles.waste.length, 1, `${L.title}: the waste holds just the card showing`);
      for (const c of L.cols) assert.ok(c.split(' ').length <= 5, `${L.title}: a column longer than a deal makes`);
    },
  },
  pyramid: {
    state: pyramid.lessonPosition,
    moves: S => {
      const P = S.piles, free = pyramid.freePiles(P), out = [];
      const top = p => P[p][P[p].length - 1], rank = p => (top(p) >> 3) + 1;
      const take = piles => s => { for (const p of piles) s.piles.out.push(s.piles[p].pop()); };
      for (const a of free) if (rank(a) === 13) out.push([cardCode(top(a)), take([a])]);
      for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
        if (rank(free[i]) + rank(free[j]) === 13) out.push([[cardCode(top(free[i])), cardCode(top(free[j]))].sort().join('+'), take([free[i], free[j]])]);
      }
      if (pyramid.turn(clone(S))) out.push(['stock', s => { pyramid.turn(s); }]);
      return out;
    },
    verdict: pyramid.verdict,
    check: (L, S) => { assert.equal(L.pyr.trim().split(/\s+/).length, 28, `${L.title}: the pyramid has 28 places`); assert.ok(!pyramid.stuckCard(S.piles), `${L.title}: lost before it starts`); },
  },
  freecell: {
    state: freecell.lessonPosition,
    moves: S => {
      const P = S.piles, out = [];
      for (const from of [...freecell.C, ...freecell.T]) {
        const p = P[from];
        for (let i = p.length - 1; i >= 0; i--) {
          if (from[0] === 't' && !freecell.isRun(p, i)) break;
          for (const to of [...freecell.T, ...freecell.C, ...freecell.F]) {
            if (from[0] === 'c' && to[0] === 'c') continue;
            if (!freecell.canMove(P, from, i, to)) continue;
            out.push([freecell.moveName(P, from, i, to), s => {
              s.piles[to].push(...s.piles[from].splice(i));
              for (let m = freecell.safeAuto(s.piles); m; m = freecell.safeAuto(s.piles)) s.piles[m[1]].push(s.piles[m[0]].pop());
            }]);
          }
        }
      }
      return out;
    },
    verdict: freecell.verdict,
    check: (L, S) => {
      const n = Object.values(S.piles).flat().length;
      assert.equal(n, 52, `${L.title}: not one whole deck`);
      assert.equal(freecell.safeAuto(S.piles), null, `${L.title}: a card is waiting to go home by itself`);
    },
  },
};

test('lessons: real positions, and every move gets the verdict the lesson gives', async () => {
  for (const id of Object.keys(GUIDES)) {
    const g = await loadGuide(id);
    assert.equal((g.lessons || []).length, GUIDES[id].lessons, `${id}: the library says a different number of lessons`);
    if (!GUIDES[id].lessons) continue;
    assert.ok(games[id] || id === 'mines', `${id}: lessons with nothing here to check them`);
    if (!games[id]) continue;
    const G = games[id];
    for (const L of g.lessons) {
      const S = G.state(L), answers = [].concat(L.answer);
      const ids = Object.values(S.piles).flat().map(v => v >> 1);
      assert.equal(new Set(ids).size, ids.length, `${id}, ${L.title}: a card is there twice`);
      G.check(L, S);
      assert.notEqual(G.verdict(clone(S)), 'lost', `${id}, ${L.title}: lost before a move is made`);
      const all = G.moves(S), names = all.map(m => m[0]);
      assert.equal(new Set(names).size, names.length, `${id}, ${L.title}: two moves share a name (${names})`);
      for (const a of answers) assert.ok(names.includes(a), `${id}, ${L.title}: the answer ${a} is not a move (${names})`);
      assert.ok(all.length >= 2, `${id}, ${L.title}: no choice to make`);
      for (const [name, play] of all) {
        const s = clone(S);
        play(s);
        const v = G.verdict(s);
        assert.notEqual(v, 'unknown', `${id}, ${L.title}: ${name} is not settled`);
        if (answers.includes(name)) assert.equal(v, 'win', `${id}, ${L.title}: the answer ${name} loses`);
        else if (L.wrong && L.wrong[name]) assert.equal(v, 'lost', `${id}, ${L.title}: ${name} is called lost but can win`);
        else if (v === 'win') assert.ok(L.other, `${id}, ${L.title}: ${name} also wins and the lesson has nothing to say about it`);
      }
      for (const c of Object.keys(L.wrong || {})) assert.ok(names.includes(c), `${id}, ${L.title}: ${c} is not a move here (${names})`);
    }
  }
});

test('Mines lessons: the numbers shown are true, and the answer is exactly what can be proved', async () => {
  const g = await loadGuide('mines');
  for (const L of g.lessons) {
    const B = mines.lessonBoard(L), n = B.cols * B.rows;
    assert.ok(L.mines.every(r => r.length === B.cols) && L.shown.length === B.rows && L.shown.every(r => r.length === B.cols), `${L.title}: rows of different lengths`);
    for (let i = 0; i < n; i++) {
      const ch = L.shown[(i / B.cols) | 0][i % B.cols];
      if (ch === '#') continue;
      assert.ok(!B.mine[i], `${L.title}: square ${i} is shown open but is a mine`);
      assert.equal(ch, B.adj[i] ? String(B.adj[i]) : '.', `${L.title}: square ${i} is written wrongly`);
      // an open square with no mines beside it would have opened everything around it
      if (!B.adj[i]) for (const j of mines.neighbors(B, i)) assert.ok(B.open[j], `${L.title}: square ${j} should be open beside the empty square ${i}`);
    }
    const p = mines.provable(B);
    assert.deepEqual([...p.safe].sort((a, b) => a - b), L.answer, `${L.title}: what can be proved`);
    assert.equal(p.how, L.how, `${L.title}: how it is proved`);
    for (const i of L.look) assert.ok(B.open[i] && B.adj[i], `${L.title}: square ${i} is ringed but shows no number`);
    // the whole board can then be finished without a guess
    for (let round = 0; round < n && B.opened < n - B.mines; round++) {
      const next = mines.provable(B).safe;
      assert.ok(next.length, `${L.title}: the board cannot be finished by reasoning`);
      for (const i of next) mines.reveal(B, i);
    }
    assert.ok(B.won, L.title);
  }
});

test('Mines: a hint says why its square is safe', () => {
  const B = mines.lessonBoard({ mines: ['*.....', '..*...', '...*..', '*.....', '......', '*.....'], shown: ['###1..', '###21.', '####1.', '#1111.', '#2....', '#1....'] });
  const h = mines.hintFor(B);
  assert.equal(mines.hintWords(B, h), 'Safe. The square ringed in red must be a mine, so the 1 already has its 1 mine.');
  B.flag[15] = 1;
  assert.equal(mines.hintWords(B, h), 'Safe. The ringed 1 already touches 1 mine.');
});
