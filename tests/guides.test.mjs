// The strategy guides: every lesson is a real, whole position, and every verdict it
// gives is what an exhaustive search finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, loadGuide, loadHowto, cardId, cardCode } from '../js/guides/index.js';
import * as golf from '../js/games/golf.js';
import * as pyramid from '../js/games/pyramid.js';
import * as freecell from '../js/games/freecell.js';
import * as mines from '../js/games/mines.js';
import { slide } from '../js/games/g2048.js';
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
      assert.ok(t.head && (t.text || t.fig), id);          // a picture may say it all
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
    if (g.levels && !GUIDES[id].lessons) { assert.equal(g.lessons.length, GUIDES[id].puzzles || 0, `${id}: the library says a different number of puzzles`); continue; }  // puzzles: tested on their own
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

// ---- figures ---------------------------------------------------------------

const figures = async () => {
  const out = [];
  for (const id of Object.keys(GUIDES)) {
    for (const t of (await loadGuide(id)).tips) if (t.fig) out.push([id, t.head, t.fig]);
    const h = await loadHowto(id);
    for (const p of h ? h.panels : []) out.push([id, 'How to play: ' + p.head, p.fig]);
  }
  return out;
};

test('figures: every one has a caption, a known kind and steps that make sense', async () => {
  const all = await figures();
  assert.ok(all.length >= 6);
  for (const [id, head, f] of all) {
    const w = id + ': ' + head;
    assert.ok(['cards', 'mines', 'tiles', 'go', 'scene'].includes(f.kind), w);
    assert.ok(['still', 'play', 'steps'].includes(f.mode), w);
    assert.ok(f.alt, w + ' needs a description for a screen reader');
    assert.ok(f.steps.length && f.steps.every(s => typeof s.say === 'string' && s.say), w);
    if (f.mode !== 'still') assert.ok(f.start, w + ' needs a line to show before the first step');
  }
});

test('figures: card figures use real cards, each once, and only move cards that are there', async () => {
  for (const [id, head, f] of (await figures()).filter(x => x[2].kind === 'cards')) {
    const w = id + ': ' + head, seen = new Set(), where = new Map();
    f.piles.forEach((p, k) => (p.cards ? p.cards.split(/\s+/) : []).forEach(c => {
      if (c[0] !== '#') cardId(c);                       // '#1' is a face-down card
      assert.ok(!seen.has(c), w + ' repeats ' + c); seen.add(c); where.set(c, k);
    }));
    for (const s of f.steps) {
      for (const [c, to] of s.move || []) { assert.ok(where.has(c), w + ' moves ' + c + ' before it is there'); assert.ok(to >= 0 && to < f.piles.length, w); where.set(c, to); }
      for (const [c, face] of s.flip || []) { cardId(face); assert.ok(where.has(c) && c[0] === '#', w + ' flips ' + c); assert.ok(!where.has(face), w + ' repeats ' + face); where.set(face, where.get(c)); where.delete(c); }
      for (const [c, to] of s.add || []) { cardId(c); assert.ok(!where.has(c), w + ' adds ' + c + ' twice'); where.set(c, to); }
      for (const c of [...(s.ring || []), ...(s.bad || []), ...(s.ok || []), ...(s.tap ? [s.tap] : [])]) assert.ok(where.has(c), w + ' marks ' + c + ' which is not on the table');
      for (const c of s.drop || []) { assert.ok(where.has(c), w + ' drops ' + c + ' which is not there'); where.delete(c); }
    }
  }
});

test('figures: Mines figure agrees with every mine layout the numbers allow', async () => {
  const f = (await figures()).find(x => x[2].kind === 'mines' && x[1].startsWith('Compare'))[2];
  const rows = f.board.length, cols = f.board[0].length, closed = [];
  f.board.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') closed.push(y * cols + x); }));
  const layouts = [];
  for (let m = 0; m < 1 << closed.length; m++) {
    const mine = new Set(closed.filter((_, i) => m >> i & 1));
    let ok = true;
    f.board.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '#') return;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if ((dy || dx) && yy >= 0 && yy < rows && xx >= 0 && xx < cols && mine.has(yy * cols + xx)) n++;
      }
      if (n !== (ch === '.' ? 0 : +ch)) ok = false;
    }));
    if (ok) layouts.push(mine);
  }
  assert.equal(layouts.length, 1, 'the numbers should allow exactly one layout');
  const mine = layouts[0];
  for (const s of f.steps) {
    for (const i of [...(s.flag || []), ...(s.must || [])]) assert.ok(mine.has(i), i + ' is shown as a mine');
    for (const i of s.safe || []) assert.ok(closed.includes(i) && !mine.has(i), i + ' is shown as safe');
  }
});

test('figures: 2048 figure is a chain that halves at every step', async () => {
  const f = (await figures()).find(x => x[2].kind === 'tiles' && x[1].startsWith('Line the tiles'))[2];
  const num = f.steps[0].num, order = Object.entries(num).sort((a, b) => a[1] - b[1]).map(e => f.board[e[0]]);
  assert.equal(order.length, 9);
  for (let i = 1; i < order.length; i++) assert.equal(order[i], order[i - 1] / 2);
});

test('How to play in pictures: each panel has a short heading and a picture', async () => {
  let n = 0;
  for (const id of Object.keys(GUIDES)) {
    const h = await loadHowto(id);
    if (!h) continue;
    n++;
    assert.ok(h.panels.length >= 2, id);
    for (const p of h.panels) {
      assert.ok(p.head && p.head.split(' ').length <= 4, `${id}: "${p.head}" is a heading of a few words`);
      assert.ok(p.fig && p.fig.steps.length, id + ': ' + p.head);
    }
  }
  assert.ok(n >= 1);
});

test('figures: scenes only name pieces they have, and their words stay short', async () => {
  for (const [id, head, f] of (await figures()).filter(x => x[2].kind === 'scene')) {
    const w = id + ': ' + head;
    assert.equal(f.view.length, 4, w);
    for (const s of f.steps) {
      for (const k of [...Object.keys(s.set || {}), ...(s.ring || []), ...(s.ok || []), ...(s.bad || [])]) assert.ok(k in f.items, `${w}: no piece ${k}`);
      // a caption is read while the picture moves: a few words, not a paragraph
      assert.ok(s.say.replace(/<[^>]+>/g, '').split(/\s+/).length <= 9, `${w}: "${s.say}" is too long`);
    }
  }
});

test('Checkers figures: every move shown is one the game allows, and each ends where it says', async () => {
  // Building a figure plays its moves by the game's rules and throws on one it doesn't allow,
  // so loading the guide is most of this test.
  const m = await import('../js/guides/checkers.js');
  const end = head => [...m.howto.panels, ...m.guide.tips].find(t => t.head === head).fig.end;
  assert.deepEqual(end('Win').over, { winner: 1, why: 'blocked' });
  assert.deepEqual(end('Leave them no move.').over, { winner: 1, why: 'blocked' });
  assert.equal(end('Give one, take two.').b.filter(p => p < 0).length, 0);
  const trade = end('Ahead? Trade.').b;
  assert.deepEqual([trade.filter(p => p > 0).length, trade.filter(p => p < 0).length], [2, 1]);
  assert.ok(end('King').b.includes(2) && end('Get the first king.').b.includes(2));
  const { ckFig, board } = await import('../js/guides/checkersfig.js');
  assert.throws(() => ckFig({ rows: board('r b2, w c3'), script: [{ go: 'b2 a3' }] }), /Not a legal move/);  // a jump must be taken
  assert.throws(() => board('r a2'), /Not a dark square/);
});

test('guides in levels: two to four, named, with few words under each tip', async () => {
  for (const id of Object.keys(GUIDES)) {
    const g = await loadGuide(id);
    if (!g.levels) continue;
    assert.ok(g.levels.length >= 2 && g.levels.length <= 4, id);
    assert.deepEqual(g.levels.map(L => L.name), ['Beginner', 'Intermediate', 'Advanced', 'Expert'].slice(0, g.levels.length), id);
    // Jack's picks: one sentence under a tip, two at Advanced and past it.
    const sentences = t => (t.match(/[.!?](\s|$)/g) || []).length;
    g.levels.forEach((L, i) => {
      for (const t of L.tips) assert.ok(sentences(t.text || '') <= (i >= 2 ? 2 : 1), `${id}, ${L.name}: "${t.head}" says too much`);
    });
    assert.deepEqual(g.tips, g.levels.flatMap(L => L.tips), id);
    assert.equal(g.levels[0].puzzles.length, 0, `${id}: no puzzles at Beginner`);
  }
});

test('Checkers guide levels: few words, and every puzzle has one right answer', async () => {
  const { guide } = await import('../js/guides/checkers.js');
  const { puzzleState, stepMoves, puzzleStep } = await import('../js/guides/ckpuzzle.js');
  const { moves, play, rate } = await import('../js/solve/checkers.js');
  assert.deepEqual(guide.levels.map(L => L.name), ['Beginner', 'Intermediate', 'Advanced']);
  // Jack's picks: one line of words under a Beginner or Intermediate tip, two under an Advanced one.
  const sentences = t => (t.match(/[.!?](\s|$)/g) || []).length;
  guide.levels.forEach((L, i) => {
    for (const t of L.tips) assert.ok(sentences(t.text || '') <= (i === 2 ? 2 : 1), `${L.name}: "${t.head}" says too much`);
  });
  assert.deepEqual(guide.levels.map(L => L.puzzles.length), [0, 2, 3]);
  assert.equal(guide.lessons.length, 5);
  const same = (m, x) => m.from === x.from && m.path.join() === x.path.join();
  for (const P of guide.lessons) {
    const S = puzzleState(P);
    P.line.forEach((_, i) => {
      const want = stepMoves(P, i), legal = moves(S);
      for (const w of want) assert.ok(legal.some(m => same(m, w)), `${P.title}: step ${i + 1} isn't legal`);
      if (i % 2 === 0 && legal.length > 1) {
        // The right moves are the best the game's own search finds, clearly ahead of every other.
        const r = rate(S, 12, { ms: 60000 });
        const right = r.filter(x => want.some(w => same(x.move, w))), wrong = r.filter(x => !right.includes(x));
        assert.ok(Math.min(...right.map(x => x.score)) >= r[0].score, `${P.title}: step ${i + 1} isn't the best`);
        assert.ok(wrong.every(x => x.score <= r[0].score - 10), `${P.title}: another move is as good at step ${i + 1}`);
      }
      const m = legal.find(x => same(x, want[0]));
      assert.notEqual(puzzleStep(P, i, m), 'wrong');
      play(S, m);
    });
    // Each ends with the point made: a piece or more won, or the game won.
    const n = s => s.b.filter(p => (s === 'r' ? p > 0 : p < 0)).length;
    const red = S.b.filter(p => p > 0).length, white = S.b.filter(p => p < 0).length;
    const red0 = puzzleState(P).b.filter(p => p > 0).length, white0 = puzzleState(P).b.filter(p => p < 0).length;
    assert.ok(red - white > red0 - white0 || (S.over && S.over.winner === 1) || white === 1, `${P.title} doesn't end ahead`);
    void n;
  }
});

test('Two kings beat one in at most 18 moves, under the game’s own rules (the Advanced tip)', async () => {
  const { moves, play, playable } = await import('../js/solve/checkers.js');
  const sqs = [...Array(64).keys()].filter(playable);
  const key = (a, c, w, t) => [Math.min(a, c), Math.max(a, c), w, t].join(',');
  const states = new Map();
  for (const a of sqs) for (const c of sqs) if (a < c) for (const w of sqs) if (w !== a && w !== c) for (const t of [1, -1]) {
    const b = new Array(64).fill(0); b[a] = 2; b[c] = 2; b[w] = -2;
    const S = { b, turn: t, forced: true, quiet: 0, ply: 0, seen: {}, over: null };
    const succ = moves(S).map(m => {
      const T = play({ ...S, b: S.b.slice(), seen: {} }, m);
      const red = [], white = [];
      T.b.forEach((p, i) => { if (p > 0) red.push(i); else if (p < 0) white.push(i); });
      return !white.length ? 'won' : red.length < 2 ? 'out' : key(red[0], red[1], white[0], -t);
    });
    states.set(key(a, c, w, t), { t, succ, d: null });
  }
  for (let changed = true; changed;) {
    changed = false;
    for (const s of states.values()) {
      if (s.d != null) continue;
      const ds = s.succ.map(x => (x === 'won' ? 0 : x === 'out' ? null : states.get(x).d));
      if (s.t === 1) { const ok = ds.filter(d => d != null); if (ok.length) { s.d = Math.min(...ok) + 1; changed = true; } }
      else if (!ds.length) { s.d = 0; changed = true; }
      else if (ds.every(d => d != null)) { s.d = Math.max(...ds) + 1; changed = true; }
    }
  }
  // Nearly every position with red to move is won, and none takes more than 18 moves. (A
  // handful, 36 of 14,880, are traps already sprung: the kings can't get out without
  // giving one up.)
  let worst = 0, open = 0, all = 0;
  for (const s of states.values()) {
    if (s.t !== 1) continue;
    all++;
    if (s.d == null) open++; else worst = Math.max(worst, s.d);
  }
  assert.ok(open <= 36 && all === 14880, `${open} of ${all} not won`);
  assert.ok(Math.ceil(worst / 2) <= 18, `takes ${Math.ceil(worst / 2)} moves`);
});

test('Chess figures: every move is legal, and the mate and the fork are what they say', async () => {
  const m = await import('../js/guides/chess.js');
  const { outcome } = await import('../js/games/chessrules.js');
  const end = head => [...m.howto.panels, ...m.guide.tips].find(t => t.head === head).fig.end;
  assert.equal(outcome(end('Checkmate')).over, 'mate');
  assert.match(end('Attack two things at once.').fen(), /^N7\//);            // the knight took the rook
  assert.match(end('New queen').fen(), /^4Q3\//);
  assert.match(end('Castle').fen(), /5RK1 b/);
  const { chFig } = await import('../js/guides/chessfig.js');
  assert.throws(() => chFig({ fen: '4k3/8/8/8/8/8/8/4K2R w - - 0 1', script: [{ go: 'e1 g1' }] }), /Not a legal move/);  // no right to castle
});

test('Liar’s Dice pictures: the counts shown are the game’s, with 1s wild or not', async () => {
  const m = await import('../js/guides/liarsdice.js');
  for (const wild of [true, false]) {
    const end = head => m.howto({ wild }).panels.find(p => p.head === head).fig.end;
    const liar = end('Call “Liar!”'), good = end('Good bid');
    assert.ok(liar.total < liar.bid[0] && liar.theirs === 4, 'the bid called was too high, and the bidder lost a die');
    assert.ok(good.total >= good.bid[0] && good.mine === 4, 'the good bid stood, and the caller lost a die');
  }
  const tip = head => m.guide.tips.find(t => t.head === head).fig.end;
  assert.equal(tip('Count a third of the dice you can’t see.').total, 2);
  assert.equal(tip('Bid 1s with care.').total, 2);
});

test('figures: 2048 pictures slide and join the way the game does', async () => {
  let n = 0;
  for (const [id, head, f] of (await figures()).filter(x => x[2].kind === 'tiles' && x[2].tiles)) {
    const w = id + ': ' + head;
    const S = {};
    for (const k in f.tiles) S[k] = { ...f.tiles[k] };
    const showing = () => Object.values(S).filter(t => !t.hide && !t.gone).map(t => t.at + ':' + t.v).sort().join(' ');
    for (const st of f.steps) {
      const before = Object.values(S).filter(t => !t.hide && !t.gone).map(t => ({ ...t }));
      assert.equal(new Set(before.map(t => t.at)).size, before.length, w + ' has two tiles on one square');
      for (const [k, v] of Object.entries(st.set || {})) { assert.ok(S[k], w + ' has no tile ' + k); Object.assign(S[k], v); }
      if (!st.swipe) continue;
      n++;
      const G = { tiles: before.map((t, i) => ({ id: i + 1, v: t.v, r: (t.at / 4) | 0, c: t.at % 4 })), nextId: 99, score: 0, moves: 0 };
      assert.ok(slide(G, st.swipe).moved, w + ': nothing moves on that swipe');
      assert.equal(showing(), G.tiles.map(t => t.r * 4 + t.c + ':' + t.v).sort().join(' '), w + ' after swiping ' + st.swipe);
    }
  }
  assert.ok(n >= 4);
});

test('How to play: Golf only shows plays the rules allow, with and without kings wrapping', async () => {
  const RANK = 'A23456789TJQK';
  for (const wrap of [false, true]) {
    const h = await loadHowto('golf', { wrap });
    for (const p of h.panels) {
      const f = p.fig, waste = f.piles.length - 1;
      let top = f.piles[waste].cards.split(' ').pop();
      for (const st of f.steps) {
        for (const [c, to] of st.add || []) if (to === waste) top = c;
        for (const [c, to] of st.move || []) {
          assert.equal(to, waste, p.head);
          const a = RANK.indexOf(c[0]), b = RANK.indexOf(top[0]), d = Math.abs(a - b);
          assert.ok(wrap ? d === 1 || d === 12 : d === 1 && b !== 12, `${p.head} (wrap ${wrap}): ${c} on ${top}`);
          top = c;
        }
      }
    }
  }
});

test('How to play: the full 2048 board shown as game over really has no move', async () => {
  const f = (await loadHowto('2048')).panels.find(p => p.head === 'Game over').fig;
  assert.equal(f.board.filter(Boolean).length, 16);
  f.board.forEach((v, k) => {
    if (k % 4 < 3) assert.notEqual(v, f.board[k + 1]);
    if (k < 12) assert.notEqual(v, f.board[k + 4]);
  });
});

test('Backgammon: a lone checker 6 away is hit by 17 rolls in 36, and 7 away by 6 (the Advanced tip)', () => {
  // Direct and combined shots on an open board: a die, two dice together, or a double up to four times.
  const hits = d => {
    let n = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      const reach = a === b ? [a, 2 * a, 3 * a, 4 * a] : [a, b, a + b];
      if (reach.includes(d)) n++;
    }
    return n;
  };
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(hits);
  assert.equal(all[5], 17);
  assert.equal(all[6], 6);
  assert.equal(Math.max(...all), 17);
});

test('facts behind the batch-2 tips hold under the games’ own rules', async () => {
  // FreeCell: "Two cells and one column free move six cards."
  const fc = await import('../js/games/freecell.js');
  const P = {};
  for (const k of fc.C) P[k] = [];
  for (const k of fc.T) P[k] = [1];
  P.c2 = [1]; P.c3 = [1]; P.t7 = [];
  assert.equal(fc.maxMove(P, 't0'), 6);
  assert.equal(fc.maxMove(P, 't7'), 3);  // into the empty column itself, no doubling
  // Mines: in a 1-2-1 the mines are by the 1s and the square by the 2 is provably safe.
  const mines = await import('../js/games/mines.js');
  const B = mines.lessonBoard({ mines: ['*.*', '...', '...'], shown: ['###', '...', '...'] });
  assert.deepEqual([B.adj[3], B.adj[4], B.adj[5]], [1, 2, 1]);
  assert.deepEqual(mines.provable(B).safe, [1]);
  // Pyramid: "You can deal the stock again twice."
  const { REDEALS } = await import('../js/games/pyramid.js');
  assert.equal(REDEALS, 2);
});
