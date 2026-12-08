// Go: the rules, with nothing that touches the screen (so Node can test them, and the
// computer player in js/solve/go.js can play thousands of games a second on them).
//
// A Board is the stones alone. It is kept on a grid with a border one point wide, so a
// point's neighbors are always p - N, p + 1, p + N, p - 1 and the edge needs no special
// case. Each chain of stones keeps a count of its "pseudo-liberties": its empty neighbors,
// counted once for every stone they touch, with their sum and sum of squares. The count is
// zero exactly when the chain has no liberties, and count * squares == sum * sum exactly
// when every one is the same point (the chain is one move from capture). That makes a
// move cost a handful of additions.
//
// A game is a list of moves (a point 0..n*n-1 counted row by row from the top left, or
// PASS). `replay` plays the list through and says where things stand.

export const BLACK = 1, WHITE = 2, EDGE = 3, PASS = -1;
export const other = c => 3 - c;
export const NAME = { [BLACK]: 'Black', [WHITE]: 'White' };

export class Board {
  constructor(n) {
    this.n = n;
    const N = (this.N = n + 2), A = N * N;
    this.color = new Uint8Array(A);
    this.head = new Int16Array(A);     // the chain a stone belongs to, named by one of its stones
    this.next = new Int16Array(A);     // the stones of a chain, in a ring
    this.size = new Int16Array(A);     // by chain: stones
    this.cnt = new Int16Array(A);      // by chain: pseudo-liberties
    this.sum = new Int32Array(A);      // their sum
    this.sq = new Int32Array(A);       // and sum of squares
    this.empties = new Int16Array(n * n);
    this.epos = new Int16Array(A);
    this.ne = 0;
    this.ko = 0;                       // the point that may not be retaken this turn (0: none)
    this.d = [-N, 1, N, -1];
    this.x = [-N - 1, -N + 1, N + 1, N - 1];
    for (let p = 0; p < A; p++) {
      const r = Math.floor(p / N), c = p % N;
      if (r === 0 || c === 0 || r === N - 1 || c === N - 1) this.color[p] = EDGE;
      else { this.epos[p] = this.ne; this.empties[this.ne++] = p; }
    }
  }

  copy(into = new Board(this.n)) {
    into.color.set(this.color); into.head.set(this.head); into.next.set(this.next);
    into.size.set(this.size); into.cnt.set(this.cnt); into.sum.set(this.sum); into.sq.set(this.sq);
    into.empties.set(this.empties); into.epos.set(this.epos);
    into.ne = this.ne; into.ko = this.ko;
    return into;
  }

  // Between a game's point number and the board's own.
  at(i) { return (Math.floor(i / this.n) + 1) * this.N + (i % this.n) + 1; }
  pt(p) { return (Math.floor(p / this.N) - 1) * this.n + (p % this.N) - 1; }

  // Is the chain named g one move from capture? Where?
  atari(g) { const c = this.cnt[g]; return c > 0 && c * this.sq[g] === this.sum[g] * this.sum[g]; }
  lib(g) { return this.sum[g] / this.cnt[g]; }

  // Would a stone of color c at p stand (capture something, or have a liberty)?
  legal(p, c) {
    const col = this.color, d = this.d;
    if (col[p] !== 0 || p === this.ko) return false;
    for (let k = 0; k < 4; k++) if (col[p + d[k]] === 0) return true;
    const head = this.head, cnt = this.cnt;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k], cq = col[q];
      if (cq === EDGE) continue;
      const g = head[q];
      let a = 0;
      for (let j = 0; j < 4; j++) { const s = p + d[j]; if (col[s] === cq && head[s] === g) a++; }
      if (cq === c ? cnt[g] > a : cnt[g] === a) return true;
    }
    return false;
  }

  // Plays a stone. Returns how many stones it captured, or -1 (and changes nothing) if
  // the move is not allowed: the point is taken, it retakes a ko, or the stone could not stand.
  play(p, c) {
    if (!this.legal(p, c)) return -1;
    const col = this.color, d = this.d, head = this.head, cnt = this.cnt, sum = this.sum, sq = this.sq, o = 3 - c;
    const e = this.epos[p], lastE = this.empties[--this.ne];
    this.empties[e] = lastE; this.epos[lastE] = e;
    col[p] = c; head[p] = p; this.next[p] = p; this.size[p] = 1; cnt[p] = 0; sum[p] = 0; sq[p] = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k], cq = col[q];
      if (cq === 0) { cnt[p]++; sum[p] += q; sq[p] += q * q; }
      else if (cq !== EDGE) { const g = head[q]; cnt[g]--; sum[g] -= p; sq[g] -= p * p; }
    }
    for (let k = 0; k < 4; k++) {
      const q = p + d[k];
      if (col[q] === c && head[q] !== head[p]) this.join(head[p], head[q]);
    }
    let cap = 0, capAt = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k];
      if (col[q] === o && cnt[head[q]] === 0) { cap += this.lift(head[q]); capAt = q; }
    }
    const g = head[p];
    this.ko = cap === 1 && this.size[g] === 1 && cnt[g] === 1 ? capAt : 0;
    return cap;
  }

  join(a, b) {
    if (this.size[a] < this.size[b]) { const t = a; a = b; b = t; }
    const head = this.head, next = this.next;
    let s = b;
    do { head[s] = a; s = next[s]; } while (s !== b);
    const t = next[a]; next[a] = next[b]; next[b] = t;
    this.size[a] += this.size[b]; this.cnt[a] += this.cnt[b]; this.sum[a] += this.sum[b]; this.sq[a] += this.sq[b];
  }

  // Takes the chain named g off the board. Returns its size.
  lift(g) {
    const col = this.color, d = this.d, head = this.head, next = this.next;
    let s = g, n = 0;
    do {
      const nx = next[s];
      col[s] = 0;
      this.epos[s] = this.ne; this.empties[this.ne++] = s;
      for (let k = 0; k < 4; k++) {
        const q = s + d[k], cq = col[q];
        if (cq === BLACK || cq === WHITE) { const h = head[q]; this.cnt[h]++; this.sum[h] += s; this.sq[h] += s * s; }
      }
      n++; s = nx;
    } while (s !== g);
    return n;
  }

  // An eye of color c: an empty point whose neighbors are all c's, with too few of the
  // opponent's stones on its corners to break it. The computer never fills its own.
  eye(p, c) {
    const col = this.color, d = this.d, x = this.x;
    let edge = false;
    for (let k = 0; k < 4; k++) {
      const cq = col[p + d[k]];
      if (cq === EDGE) edge = true;
      else if (cq !== c) return false;
    }
    let bad = 0;
    const o = 3 - c;
    for (let k = 0; k < 4; k++) if (col[p + x[k]] === o) bad++;
    return bad < (edge ? 1 : 2);
  }

  // The stones of the chain at p, as board points.
  chain(p) {
    const out = [];
    if (this.color[p] !== BLACK && this.color[p] !== WHITE) return out;
    let s = p;
    do { out.push(s); s = this.next[s]; } while (s !== p);
    return out;
  }

  // The real liberties of the chain at p, as board points.
  liberties(p) {
    const seen = new Set();
    for (const s of this.chain(p)) for (let k = 0; k < 4; k++) if (this.color[s + this.d[k]] === 0) seen.add(s + this.d[k]);
    return [...seen];
  }

  // The stones as text, one character a point, for comparing positions.
  key() {
    let s = '';
    const n = this.n, N = this.N, col = this.color;
    for (let r = 1; r <= n; r++) for (let c = 1; c <= n; c++) s += col[r * N + c];
    return s;
  }
}

// Where a game stands after its moves. A board position may never come back (so a ko
// can't be retaken at once, nor a longer loop closed): `seen` holds every position so far.
export function replay(n, moves = []) {
  const G = { n, board: new Board(n), turn: BLACK, caps: { [BLACK]: 0, [WHITE]: 0 }, passes: 0, last: PASS, taken: [], seen: new Set(), count: 0 };
  G.seen.add(G.board.key());
  for (const m of moves) if (!step(G, m).ok) break;
  return G;
}

// Plays one move in place. Returns { ok, captured: [points], why } where why is
// 'taken', 'ko' or 'suicide' when the move isn't allowed.
export function step(G, m) {
  const b = G.board, c = G.turn;
  if (m === PASS) {
    b.ko = 0; G.passes++; G.last = PASS; G.taken = []; G.turn = other(c); G.count++;
    return { ok: true, captured: [] };
  }
  if (!(m >= 0 && m < G.n * G.n)) return { ok: false, why: 'taken' };
  const p = b.at(m);
  if (b.color[p] !== 0) return { ok: false, why: 'taken' };
  if (p === b.ko) return { ok: false, why: 'ko' };
  if (!b.legal(p, c)) return { ok: false, why: 'suicide' };
  const before = b.copy();
  b.play(p, c);
  const key = b.key();
  if (G.seen.has(key)) { before.copy(b); return { ok: false, why: 'ko' }; }
  G.seen.add(key);
  const captured = [];
  for (let i = 0; i < G.n * G.n; i++) { const q = b.at(i); if (before.color[q] === other(c) && b.color[q] === 0) captured.push(i); }
  G.caps[c] += captured.length;
  G.passes = 0; G.last = m; G.taken = captured; G.turn = other(c); G.count++;
  return { ok: true, captured };
}

// Why a move can't be played, or null if it can. Changes nothing.
export function refusal(G, m) {
  const b = G.board, p = b.at(m);
  if (b.color[p] !== 0) return 'taken';
  if (p === b.ko) return 'ko';
  if (!b.legal(p, G.turn)) return 'suicide';
  const t = b.copy();
  t.play(p, G.turn);
  return G.seen.has(t.key()) ? 'ko' : null;
}

export const over = G => G.passes >= 2;

// What White is given for playing second. The half point means no ties.
export const KOMI = { area: 7.5, territory: 6.5 };

// Counts a finished game. `dead` is the set of points whose stones are agreed to be
// captured where they stand. Two ways to count:
//   area       your stones on the board plus the empty points only you surround
//   territory  the empty points only you surround plus every stone you captured
// Returns { black, white, komi, winner, margin, owner } where owner gives, for each point,
// whose it is (0 for nobody's) and white includes the komi.
export function score(G, dead = new Set(), rule = 'area', komi = KOMI[rule]) {
  const n = G.n, b = G.board, A = n * n;
  const col = new Uint8Array(A), owner = new Uint8Array(A);
  const pris = { [BLACK]: G.caps[BLACK], [WHITE]: G.caps[WHITE] };
  for (let i = 0; i < A; i++) {
    const c = b.color[b.at(i)];
    if (c && dead.has(i)) pris[other(c)]++;
    else col[i] = c;
  }
  const seen = new Uint8Array(A);
  const terr = { [BLACK]: 0, [WHITE]: 0 }, stones = { [BLACK]: 0, [WHITE]: 0 };
  for (let i = 0; i < A; i++) {
    if (col[i]) { stones[col[i]]++; owner[i] = col[i]; continue; }
    if (seen[i]) continue;
    const region = [i], stack = [i];
    let touch = 0;
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), r = Math.floor(j / n), c = j % n;
      for (const k of [r > 0 ? j - n : -1, c < n - 1 ? j + 1 : -1, r < n - 1 ? j + n : -1, c > 0 ? j - 1 : -1]) {
        if (k < 0) continue;
        if (col[k]) touch |= col[k];
        else if (!seen[k]) { seen[k] = 1; region.push(k); stack.push(k); }
      }
    }
    if (touch === BLACK || touch === WHITE) { terr[touch] += region.length; for (const j of region) owner[j] = touch; }
  }
  const black = rule === 'area' ? stones[BLACK] + terr[BLACK] : terr[BLACK] + pris[BLACK];
  const white = (rule === 'area' ? stones[WHITE] + terr[WHITE] : terr[WHITE] + pris[WHITE]) + komi;
  return { black, white, komi, winner: black > white ? BLACK : white > black ? WHITE : 0, margin: Math.abs(black - white), owner };
}
