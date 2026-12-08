// Chess: the rules, with nothing in them that touches the screen (so Node can test them,
// and the computer player in js/solve/chess.js can search with them). Written for this
// project; no code from any other chess program is used.
//
// The board is 128 squares ("0x88"): square = rank * 16 + file, a1 = 0, h8 = 119. A square
// is on the board when (sq & 0x88) === 0. Pieces are 1..6 (pawn, knight, bishop, rook,
// queen, king), plus 8 for Black.
//
// A move is one number: from | to << 7 | promotion piece << 14 | kind << 17.

export const WHITE = 0, BLACK = 1;
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const NORMAL = 0, DOUBLE = 1, EP = 2, CASTLE_K = 3, CASTLE_Q = 4;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const from = m => m & 127;
export const to = m => (m >> 7) & 127;
export const promo = m => (m >> 14) & 7;
export const kind = m => (m >> 17) & 7;
export const mv = (f, t, p = 0, k = 0) => f | (t << 7) | (p << 14) | (k << 17);
export const colorOf = pc => pc >> 3;
export const typeOf = pc => pc & 7;
export const fileOf = sq => sq & 7;
export const rankOf = sq => sq >> 4;
export const sqName = sq => 'abcdefgh'[sq & 7] + ((sq >> 4) + 1);
export const sqOf = name => (name.charCodeAt(1) - 49) * 16 + (name.charCodeAt(0) - 97);

const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33];
const KING_STEPS = [-17, -16, -15, -1, 1, 15, 16, 17];
const BISHOP_STEPS = [-17, -15, 15, 17];
const ROOK_STEPS = [-16, -1, 1, 16];
const LETTERS = ' PNBRQK';

// Castling rights: 1 White short, 2 White long, 4 Black short, 8 Black long. A move from
// or to one of these squares takes rights away.
const RIGHTS = new Uint8Array(128).fill(15);
RIGHTS[0] = 13; RIGHTS[4] = 12; RIGHTS[7] = 14; RIGHTS[112] = 7; RIGHTS[116] = 3; RIGHTS[119] = 11;

// Numbers for telling positions apart (two 32-bit halves), from a fixed seed so a saved
// game means the same thing everywhere.
const Z_LO = new Int32Array(16 * 128), Z_HI = new Int32Array(16 * 128);
const Z_CASTLE_LO = new Int32Array(16), Z_CASTLE_HI = new Int32Array(16);
const Z_EP_LO = new Int32Array(8), Z_EP_HI = new Int32Array(8);
let Z_TURN_LO, Z_TURN_HI;
{
  let s = 0x2f6e2b1;
  const r = () => {
    let t = (s = (s + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) | 0;
  };
  for (let i = 0; i < Z_LO.length; i++) { Z_LO[i] = r(); Z_HI[i] = r(); }
  for (let i = 0; i < 16; i++) { Z_CASTLE_LO[i] = r(); Z_CASTLE_HI[i] = r(); }
  for (let i = 0; i < 8; i++) { Z_EP_LO[i] = r(); Z_EP_HI[i] = r(); }
  Z_TURN_LO = r(); Z_TURN_HI = r();
}

export class Position {
  constructor(fen = START) {
    this.b = new Int8Array(128);
    this.king = [0, 0];
    this.undo = [];        // seven numbers a move: move, captured, castle, ep, half, lo, hi
    this.keysLo = [];      // the position after every move so far, for repetition
    this.keysHi = [];
    this.load(fen);
  }

  load(fen) {
    const [rows, turn, castle, ep, half, full] = fen.trim().split(/\s+/);
    this.b.fill(0);
    let sq = 112;
    for (const ch of rows) {
      if (ch === '/') sq -= 24;
      else if (ch >= '1' && ch <= '8') sq += +ch;
      else {
        const t = LETTERS.indexOf(ch.toUpperCase());
        if (t < 1 || (sq & 0x88)) throw new Error('Not a position: ' + fen);
        this.b[sq] = t | (ch === ch.toUpperCase() ? 0 : 8);
        if (t === KING) this.king[ch === 'K' ? 0 : 1] = sq;
        sq++;
      }
    }
    this.turn = turn === 'b' ? BLACK : WHITE;
    this.castle = 0;
    for (const ch of castle || '-') { const i = 'KQkq'.indexOf(ch); if (i >= 0) this.castle |= 1 << i; }
    this.ep = ep && ep !== '-' ? sqOf(ep) : -1;
    this.half = +half || 0;
    this.full = +full || 1;
    this.undo.length = 0;
    this.keysLo.length = 0; this.keysHi.length = 0;
    this.rehash();
    return this;
  }

  rehash() {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const pc = this.b[sq];
      if (pc) { lo ^= Z_LO[pc * 128 + sq]; hi ^= Z_HI[pc * 128 + sq]; }
    }
    lo ^= Z_CASTLE_LO[this.castle]; hi ^= Z_CASTLE_HI[this.castle];
    if (this.ep >= 0) { lo ^= Z_EP_LO[this.ep & 7]; hi ^= Z_EP_HI[this.ep & 7]; }
    if (this.turn) { lo ^= Z_TURN_LO; hi ^= Z_TURN_HI; }
    this.lo = lo; this.hi = hi;
  }

  fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) {
      let gap = 0;
      for (let f = 0; f < 8; f++) {
        const pc = this.b[r * 16 + f];
        if (!pc) { gap++; continue; }
        if (gap) { out += gap; gap = 0; }
        const ch = LETTERS[pc & 7];
        out += pc & 8 ? ch.toLowerCase() : ch;
      }
      if (gap) out += gap;
      if (r) out += '/';
    }
    let c = '';
    for (let i = 0; i < 4; i++) if (this.castle & (1 << i)) c += 'KQkq'[i];
    return `${out} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
  }

  // Is square sq attacked by a piece of color c?
  attacked(sq, c) {
    const b = this.b, own = c << 3;
    // A white pawn attacks up the board, so it stands a rank below the square.
    const back = c ? 16 : -16;
    let s = sq + back - 1;
    if (!(s & 0x88) && b[s] === (PAWN | own)) return true;
    s = sq + back + 1;
    if (!(s & 0x88) && b[s] === (PAWN | own)) return true;
    for (let i = 0; i < 8; i++) {
      s = sq + KNIGHT_STEPS[i];
      if (!(s & 0x88) && b[s] === (KNIGHT | own)) return true;
      s = sq + KING_STEPS[i];
      if (!(s & 0x88) && b[s] === (KING | own)) return true;
    }
    for (let i = 0; i < 4; i++) {
      let d = BISHOP_STEPS[i];
      for (s = sq + d; !(s & 0x88); s += d) {
        const pc = b[s];
        if (pc) { if (pc === (BISHOP | own) || pc === (QUEEN | own)) return true; break; }
      }
      d = ROOK_STEPS[i];
      for (s = sq + d; !(s & 0x88); s += d) {
        const pc = b[s];
        if (pc) { if (pc === (ROOK | own) || pc === (QUEEN | own)) return true; break; }
      }
    }
    return false;
  }

  inCheck(c = this.turn) { return this.attacked(this.king[c], c ^ 1); }

  // Every move the pieces can make, before asking whether it leaves the mover's own king
  // attacked. With `loud`, only captures and promotions to a queen.
  pseudo(loud = false, out = []) {
    const b = this.b, us = this.turn, own = us << 3, them = us ^ 1;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const pc = b[sq];
      if (!pc || (pc >> 3) !== us) continue;
      const t = pc & 7;
      if (t === PAWN) {
        const up = us ? -16 : 16, last = us ? 0 : 7, home = us ? 6 : 1;
        let s = sq + up;
        if (!b[s]) {
          if ((s >> 4) === last) {
            out.push(mv(sq, s, QUEEN));
            if (!loud) out.push(mv(sq, s, KNIGHT), mv(sq, s, ROOK), mv(sq, s, BISHOP));
          } else if (!loud) {
            out.push(mv(sq, s));
            if ((sq >> 4) === home && !b[s + up]) out.push(mv(sq, s + up, 0, DOUBLE));
          }
        }
        for (let d = -1; d <= 1; d += 2) {
          s = sq + up + d;
          if (s & 0x88) continue;
          const x = b[s];
          if (x && (x >> 3) === them) {
            if ((s >> 4) === last) {
              out.push(mv(sq, s, QUEEN));
              if (!loud) out.push(mv(sq, s, KNIGHT), mv(sq, s, ROOK), mv(sq, s, BISHOP));
            } else out.push(mv(sq, s));
          } else if (s === this.ep) out.push(mv(sq, s, 0, EP));
        }
      } else if (t === KNIGHT || t === KING) {
        const steps = t === KNIGHT ? KNIGHT_STEPS : KING_STEPS;
        for (let i = 0; i < 8; i++) {
          const s = sq + steps[i];
          if (s & 0x88) continue;
          const x = b[s];
          if (!x) { if (!loud) out.push(mv(sq, s)); } else if ((x >> 3) === them) out.push(mv(sq, s));
        }
        if (t === KING && !loud) {
          const home = us ? 112 : 0, rights = this.castle >> (us * 2);
          if (sq === home + 4 && rights & 3) {
            if (rights & 1 && !b[home + 5] && !b[home + 6] && b[home + 7] === (ROOK | own) &&
              !this.attacked(home + 4, them) && !this.attacked(home + 5, them) && !this.attacked(home + 6, them)) {
              out.push(mv(sq, home + 6, 0, CASTLE_K));
            }
            if (rights & 2 && !b[home + 3] && !b[home + 2] && !b[home + 1] && b[home] === (ROOK | own) &&
              !this.attacked(home + 4, them) && !this.attacked(home + 3, them) && !this.attacked(home + 2, them)) {
              out.push(mv(sq, home + 2, 0, CASTLE_Q));
            }
          }
        }
      } else {
        const diag = t !== ROOK, line = t !== BISHOP;
        for (let i = 0; i < 4; i++) {
          if (diag) {
            const d = BISHOP_STEPS[i];
            for (let s = sq + d; !(s & 0x88); s += d) {
              const x = b[s];
              if (!x) { if (!loud) out.push(mv(sq, s)); } else { if ((x >> 3) === them) out.push(mv(sq, s)); break; }
            }
          }
          if (line) {
            const d = ROOK_STEPS[i];
            for (let s = sq + d; !(s & 0x88); s += d) {
              const x = b[s];
              if (!x) { if (!loud) out.push(mv(sq, s)); } else { if ((x >> 3) === them) out.push(mv(sq, s)); break; }
            }
          }
        }
      }
    }
    return out;
  }

  // Plays a move. It does not ask whether the move is legal; see legal().
  make(m) {
    const b = this.b, us = this.turn, f = m & 127, t = (m >> 7) & 127, pr = (m >> 14) & 7, k = (m >> 17) & 7;
    let pc = b[f], cap = b[t], lo = this.lo, hi = this.hi;
    this.undo.push(m, cap, this.castle, this.ep, this.half, lo, hi);
    this.keysLo.push(lo); this.keysHi.push(hi);
    lo ^= Z_CASTLE_LO[this.castle]; hi ^= Z_CASTLE_HI[this.castle];
    if (this.ep >= 0) { lo ^= Z_EP_LO[this.ep & 7]; hi ^= Z_EP_HI[this.ep & 7]; }
    this.half++;
    if (cap) { lo ^= Z_LO[cap * 128 + t]; hi ^= Z_HI[cap * 128 + t]; this.half = 0; }
    if ((pc & 7) === PAWN) this.half = 0;
    lo ^= Z_LO[pc * 128 + f]; hi ^= Z_HI[pc * 128 + f];
    b[f] = 0;
    if (k === EP) {
      const s = t + (us ? 16 : -16), x = b[s];
      b[s] = 0;
      lo ^= Z_LO[x * 128 + s]; hi ^= Z_HI[x * 128 + s];
    }
    if (pr) pc = pr | (us << 3);
    b[t] = pc;
    lo ^= Z_LO[pc * 128 + t]; hi ^= Z_HI[pc * 128 + t];
    if ((pc & 7) === KING) {
      this.king[us] = t;
      if (k === CASTLE_K || k === CASTLE_Q) {
        const rf = k === CASTLE_K ? t + 1 : t - 2, rt = k === CASTLE_K ? t - 1 : t + 1, rook = b[rf];
        b[rf] = 0; b[rt] = rook;
        lo ^= Z_LO[rook * 128 + rf] ^ Z_LO[rook * 128 + rt]; hi ^= Z_HI[rook * 128 + rf] ^ Z_HI[rook * 128 + rt];
      }
    }
    this.castle &= RIGHTS[f] & RIGHTS[t];
    // The en passant square counts only when a pawn stands ready to use it.
    this.ep = -1;
    if (k === DOUBLE) {
      const enemy = PAWN | ((us ^ 1) << 3);
      if ((!((t - 1) & 0x88) && b[t - 1] === enemy) || (!((t + 1) & 0x88) && b[t + 1] === enemy)) this.ep = (f + t) >> 1;
    }
    lo ^= Z_CASTLE_LO[this.castle]; hi ^= Z_CASTLE_HI[this.castle];
    if (this.ep >= 0) { lo ^= Z_EP_LO[this.ep & 7]; hi ^= Z_EP_HI[this.ep & 7]; }
    lo ^= Z_TURN_LO; hi ^= Z_TURN_HI;
    if (us) this.full++;
    this.turn = us ^ 1;
    this.lo = lo; this.hi = hi;
  }

  unmake() {
    const u = this.undo, b = this.b;
    this.hi = u.pop(); this.lo = u.pop(); this.half = u.pop(); this.ep = u.pop(); this.castle = u.pop();
    const cap = u.pop(), m = u.pop();
    this.keysLo.pop(); this.keysHi.pop();
    const us = (this.turn ^= 1), f = m & 127, t = (m >> 7) & 127, pr = (m >> 14) & 7, k = (m >> 17) & 7;
    if (us) this.full--;
    let pc = b[t];
    if (pr) pc = PAWN | (us << 3);
    b[f] = pc; b[t] = cap;
    if (k === EP) b[t + (us ? 16 : -16)] = PAWN | ((us ^ 1) << 3);
    if ((pc & 7) === KING) {
      this.king[us] = f;
      if (k === CASTLE_K || k === CASTLE_Q) {
        const rf = k === CASTLE_K ? t + 1 : t - 2, rt = k === CASTLE_K ? t - 1 : t + 1;
        b[rf] = b[rt]; b[rt] = 0;
      }
    }
    return m;
  }

  // Passing the turn, for the computer's search only.
  makeNull() {
    this.undo.push(0, 0, this.castle, this.ep, this.half, this.lo, this.hi);
    this.keysLo.push(this.lo); this.keysHi.push(this.hi);
    if (this.ep >= 0) { this.lo ^= Z_EP_LO[this.ep & 7]; this.hi ^= Z_EP_HI[this.ep & 7]; this.ep = -1; }
    this.lo ^= Z_TURN_LO; this.hi ^= Z_TURN_HI;
    this.half = 0;                       // so the search doesn't look for repeats across it
    this.turn ^= 1;
  }
  unmakeNull() {
    const u = this.undo;
    this.hi = u.pop(); this.lo = u.pop(); this.half = u.pop(); this.ep = u.pop(); this.castle = u.pop();
    u.pop(); u.pop();
    this.keysLo.pop(); this.keysHi.pop();
    this.turn ^= 1;
  }

  // The legal moves: those that don't leave the mover's own king attacked.
  legal(loud = false) {
    const us = this.turn, out = [];
    for (const m of this.pseudo(loud)) {
      this.make(m);
      if (!this.attacked(this.king[us], us ^ 1)) out.push(m);
      this.unmake();
    }
    return out;
  }

  // How many times the position on the board has stood there, this time included.
  repeats() {
    let n = 1;
    const last = this.keysLo.length, first = Math.max(0, last - this.half);
    for (let i = last - 2; i >= first; i -= 2) {
      if (this.keysLo[i] === this.lo && this.keysHi[i] === this.hi) n++;
    }
    return n;
  }

  // Neither side has the pieces to give checkmate: bare kings, a lone knight or bishop,
  // or bishops that all stand on squares of one color.
  bare() {
    let minors = 0, light = 0, dark = 0, knights = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const t = this.b[sq] & 7;
      if (!t || t === KING) continue;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      minors++;
      if (t === KNIGHT) knights++;
      else if (((sq >> 4) + (sq & 7)) & 1) light++; else dark++;
    }
    if (minors <= 1) return true;
    return !knights && (!light || !dark);
  }

  moveCount() { return this.undo.length / 7; }
  lastMove() { const u = this.undo; return u.length ? u[u.length - 7] : 0; }
  lastCapture() { const u = this.undo; return u.length ? u[u.length - 6] : 0; }
  moves() { const out = []; for (let i = 0; i < this.undo.length; i += 7) out.push(this.undo[i]); return out; }
}

// Where the game stands. `over` is null while play goes on, else one of:
// 'mate' (winner set), 'stalemate', 'repeat' (the same position three times),
// 'fifty' (fifty moves each with no capture and no pawn move), 'bare' (not enough pieces).
export function outcome(pos) {
  const moves = pos.legal(), check = pos.inCheck();
  if (!moves.length) return check ? { over: 'mate', winner: pos.turn ^ 1, check, moves } : { over: 'stalemate', winner: null, check, moves };
  if (pos.bare()) return { over: 'bare', winner: null, check, moves };
  if (pos.half >= 100) return { over: 'fifty', winner: null, check, moves };
  if (pos.repeats() >= 3) return { over: 'repeat', winner: null, check, moves };
  return { over: null, winner: null, check, moves };
}

// A move in the short notation of chess books, such as Nf3, exd5, O-O, e8=Q+ or Qh5#.
export function san(pos, m) {
  const f = from(m), t = to(m), pc = pos.b[f], type = pc & 7, k = kind(m);
  let s;
  if (k === CASTLE_K) s = 'O-O';
  else if (k === CASTLE_Q) s = 'O-O-O';
  else {
    const takes = !!pos.b[t] || k === EP;
    if (type === PAWN) s = (takes ? 'abcdefgh'[f & 7] + 'x' : '') + sqName(t) + (promo(m) ? '=' + LETTERS[promo(m)] : '');
    else {
      // Say the file or rank it came from when another piece of the kind could go there too.
      const others = pos.legal().filter(o => o !== m && to(o) === t && pos.b[from(o)] === pc);
      let which = '';
      if (others.length) {
        if (!others.some(o => (from(o) & 7) === (f & 7))) which = 'abcdefgh'[f & 7];
        else if (!others.some(o => (from(o) >> 4) === (f >> 4))) which = String((f >> 4) + 1);
        else which = sqName(f);
      }
      s = LETTERS[type] + which + (takes ? 'x' : '') + sqName(t);
    }
  }
  pos.make(m);
  if (pos.inCheck()) s += pos.legal().length ? '+' : '#';
  pos.unmake();
  return s;
}

// The legal move from one square to another, if there is one. A pawn reaching the last
// rank becomes `piece` (a queen unless told otherwise).
export function findMove(pos, f, t, piece = QUEEN) {
  return pos.legal().find(m => from(m) === f && to(m) === t && (!promo(m) || promo(m) === piece)) || 0;
}

// Counts the positions `depth` moves ahead: the standard check that the rules are right.
export function perft(pos, depth) {
  if (!depth) return 1;
  const us = pos.turn;
  let n = 0;
  for (const m of pos.pseudo()) {
    pos.make(m);
    if (!pos.attacked(pos.king[us], us ^ 1)) n += depth === 1 ? 1 : perft(pos, depth - 1);
    pos.unmake();
  }
  return n;
}
