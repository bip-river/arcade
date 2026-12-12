// Sudoku: the grid, a fast count of solutions, and a solver that works the way a person
// does, one named step at a time. The steps grade the puzzles (the hardest step a puzzle
// needs is its level) and power Hint. Nothing here imports anything or touches the
// screen, so Node can test it and the bank builder (tools/deals/sudoku-bank.mjs) can
// use it.
//
// A grid is 81 numbers, row by row, 0 for an empty square. Candidates are 9-bit masks:
// bit d-1 set means d can still go there.

export const ALL = 0x1ff;
export const rowOf = i => (i / 9) | 0;
export const colOf = i => i % 9;
export const boxOf = i => (((i / 27) | 0) * 3) + (((i % 9) / 3) | 0);

// The 27 groups of nine (units): rows 0-8, columns 9-17, boxes 18-26.
export const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push([...Array(9)].map((_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push([...Array(9)].map((_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = ((b / 3) | 0) * 3, c0 = (b % 3) * 3;
  UNITS.push([...Array(9)].map((_, k) => (r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)));
}
// The three units each square belongs to, and the 20 squares that share one with it.
export const UNITS_OF = [...Array(81)].map((_, i) => [rowOf(i), 9 + colOf(i), 18 + boxOf(i)]);
export const PEERS = [...Array(81)].map((_, i) => {
  const s = new Set();
  for (const u of UNITS_OF[i]) for (const j of UNITS[u]) if (j !== i) s.add(j);
  return [...s];
});

export const bit = d => 1 << (d - 1);
export const count = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
export const digitsOf = m => { const out = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d); return out; };
const only = m => 32 - Math.clz32(m); // the digit of a one-bit mask

export function parse(text) {
  const g = new Array(81).fill(0);
  const s = String(text).replace(/\s+/g, '');
  for (let i = 0; i < 81; i++) { const ch = s[i]; g[i] = ch >= '1' && ch <= '9' ? +ch : 0; }
  return g;
}
export const write = g => g.map(v => (v ? v : '.')).join('');

// Candidates from the digits placed: what each empty square's peers leave open.
export function candidates(g) {
  const c = new Array(81).fill(0);
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    let m = ALL;
    for (const j of PEERS[i]) if (g[j]) m &= ~bit(g[j]);
    c[i] = m;
  }
  return c;
}

// The squares whose digit is repeated in a row, column or box.
export function clashes(g) {
  const bad = new Set();
  for (const u of UNITS) {
    const seen = new Map();
    for (const i of u) {
      if (!g[i]) continue;
      if (seen.has(g[i])) { bad.add(i); bad.add(seen.get(g[i])); } else seen.set(g[i], i);
    }
  }
  return bad;
}

// Counts solutions, stopping at `limit`. Returns { n, first } where first is the first
// solution found (or null).
export function solutions(g0, limit = 2, rnd = null) {
  const g = g0.slice();
  const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = g[i]; if (!v) continue;
    const b = bit(v);
    if ((rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]) & b) return { n: 0, first: null };
    rows[rowOf(i)] |= b; cols[colOf(i)] |= b; boxes[boxOf(i)] |= b;
  }
  let n = 0, first = null;
  const go = () => {
    let best = -1, bestM = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]);
      const k = count(m);
      if (k === 0) return false;
      if (k < bestN) { best = i; bestM = m; bestN = k; if (k === 1) break; }
    }
    if (best < 0) { n++; if (!first) first = g.slice(); return n >= limit; }
    const ds = digitsOf(bestM);
    if (rnd) for (let a = ds.length - 1; a > 0; a--) { const z = Math.floor(rnd() * (a + 1)); [ds[a], ds[z]] = [ds[z], ds[a]]; }
    const r = rowOf(best), c = colOf(best), x = boxOf(best);
    for (const d of ds) {
      const b = bit(d);
      g[best] = d; rows[r] |= b; cols[c] |= b; boxes[x] |= b;
      if (go()) return true;
      rows[r] &= ~b; cols[c] &= ~b; boxes[x] &= ~b;
    }
    g[best] = 0;
    return false;
  };
  go();
  return { n, first };
}
export const solve = g => solutions(g, 1).first;
export const unique = g => solutions(g, 2).n === 1;
// A full, random, valid grid.
export const fullGrid = rnd => solutions(new Array(81).fill(0), 1, rnd).first;

// ---------- steps a person takes ----------
//
// Each finder looks at (g, c): the digits placed and the candidates still open (c may
// have had candidates taken out by earlier steps). It returns a step or null:
//   { kind, tier, place: [square, digit] }                 a digit that must go here
//   { kind, tier, elim: [[square, digit], ...] }           candidates ruled out
// plus what a hint shows: `cells` (the pattern), `unit` (the group it is about),
// `digits`. Tiers: 1 singles, 2 locked candidates and naked pairs, 3 hidden pairs and
// triples, 4 X-wing, swordfish and Y-wing.

export const TIER_NAMES = ['', 'Singles', 'Pointing and pairs', 'Hidden pairs and triples', 'Wings and fish'];
export const KIND_NAMES = {
  full: 'Last square', hiddenBox: 'Only place in the box', hiddenLine: 'Only place in the line', naked: 'Only digit left',
  pointing: 'Pointing', claiming: 'Box and line', nakedPair: 'Naked pair', nakedTriple: 'Naked triple',
  hiddenPair: 'Hidden pair', hiddenTriple: 'Hidden triple', xwing: 'X-wing', swordfish: 'Swordfish', ywing: 'Y-wing',
};

// The last empty square of a group, then a digit with one place in a box, then a square
// with one digit left, then a digit with one place in a row or column.
function singles(g, c) {
  for (let u = 0; u < 27; u++) {
    const empty = UNITS[u].filter(i => !g[i]);
    if (empty.length === 1 && count(c[empty[0]]) === 1) return { kind: 'full', tier: 1, place: [empty[0], only(c[empty[0]])], unit: u, cells: [] };
  }
  const hidden = units => {
    for (const u of units) {
      for (let d = 1; d <= 9; d++) {
        const b = bit(d);
        let at = -1, n = 0;
        for (const i of UNITS[u]) { if (g[i] === d) { n = 9; break; } if (!g[i] && c[i] & b) { at = i; n++; } }
        if (n === 1) return { at, d, u };
      }
    }
    return null;
  };
  const range = (a, b) => [...Array(b - a)].map((_, k) => a + k);
  let h = hidden(range(18, 27));
  if (h) return { kind: 'hiddenBox', tier: 1, place: [h.at, h.d], unit: h.u, cells: [], digits: [h.d] };
  for (let i = 0; i < 81; i++) if (!g[i] && count(c[i]) === 1) return { kind: 'naked', tier: 1, place: [i, only(c[i])], unit: null, cells: [] };
  h = hidden(range(0, 18));
  if (h) return { kind: 'hiddenLine', tier: 1, place: [h.at, h.d], unit: h.u, cells: [], digits: [h.d] };
  return null;
}

// A digit that, inside a box, sits in only one row or column rules it out of the rest of
// that line (pointing); one that, inside a line, sits in only one box rules it out of
// the rest of that box (box and line).
function locked(g, c) {
  for (let pass = 0; pass < 2; pass++) {
    for (let u = pass ? 0 : 18; u < (pass ? 18 : 27); u++) {
      for (let d = 1; d <= 9; d++) {
        const b = bit(d);
        const at = UNITS[u].filter(i => !g[i] && c[i] & b);
        if (at.length < 2) continue;
        const others = pass
          ? [18 + boxOf(at[0])].filter(x => at.every(i => 18 + boxOf(i) === x))
          : [rowOf(at[0]), 9 + colOf(at[0])].filter(x => at.every(i => UNITS_OF[i].includes(x)));
        for (const v of others) {
          const elim = UNITS[v].filter(i => !at.includes(i) && !g[i] && c[i] & b).map(i => [i, d]);
          if (elim.length) return { kind: pass ? 'claiming' : 'pointing', tier: 2, elim, cells: at, unit: u, other: v, digits: [d] };
        }
      }
    }
  }
  return null;
}

function combos(list, k, start = 0, pre = [], out = []) {
  if (pre.length === k) { out.push(pre); return out; }
  for (let a = start; a < list.length; a++) combos(list, k, a + 1, [...pre, list[a]], out);
  return out;
}

// n squares in a group holding only the same n digits: those digits go nowhere else in
// the group.
function nakedSet(g, c, k) {
  for (let u = 0; u < 27; u++) {
    const open = UNITS[u].filter(i => !g[i] && count(c[i]) >= 2 && count(c[i]) <= k);
    for (const set of combos(open, k)) {
      const m = set.reduce((a, i) => a | c[i], 0);
      if (count(m) !== k) continue;
      const elim = [];
      for (const i of UNITS[u]) if (!g[i] && !set.includes(i)) for (const d of digitsOf(c[i] & m)) elim.push([i, d]);
      if (elim.length) return { kind: k === 2 ? 'nakedPair' : 'nakedTriple', tier: k === 2 ? 2 : 3, elim, cells: set, unit: u, digits: digitsOf(m) };
    }
  }
  return null;
}

// n digits that fit only in the same n squares of a group: those squares hold nothing
// else.
function hiddenSet(g, c, k) {
  for (let u = 0; u < 27; u++) {
    const where = {};
    const ds = [];
    for (let d = 1; d <= 9; d++) {
      if (UNITS[u].some(i => g[i] === d)) continue;
      const at = UNITS[u].filter(i => !g[i] && c[i] & bit(d));
      if (at.length >= 2 && at.length <= k) { where[d] = at; ds.push(d); }
    }
    for (const set of combos(ds, k)) {
      const cells = [...new Set(set.flatMap(d => where[d]))];
      if (cells.length !== k) continue;
      const keep = set.reduce((a, d) => a | bit(d), 0);
      const elim = [];
      for (const i of cells) for (const d of digitsOf(c[i] & ~keep)) elim.push([i, d]);
      if (elim.length) return { kind: k === 2 ? 'hiddenPair' : 'hiddenTriple', tier: 3, elim, cells, unit: u, digits: set };
    }
  }
  return null;
}

// A digit that fits in the same n columns of n rows (or the other way round) is ruled
// out of the rest of those columns: X-wing for 2, swordfish for 3.
function fish(g, c, k) {
  for (let d = 1; d <= 9; d++) {
    const b = bit(d);
    for (const byRow of [true, false]) {
      const lines = [];
      for (let a = 0; a < 9; a++) {
        const cells = UNITS[byRow ? a : 9 + a].filter(i => !g[i] && c[i] & b);
        if (cells.length >= 2 && cells.length <= k) lines.push(cells);
      }
      for (const set of combos(lines, k)) {
        const cross = new Set(set.flat().map(i => (byRow ? colOf(i) : rowOf(i))));
        if (cross.size !== k) continue;
        const mine = new Set(set.flat());
        const elim = [];
        for (const x of cross) for (const i of UNITS[byRow ? 9 + x : x]) if (!mine.has(i) && !g[i] && c[i] & b) elim.push([i, d]);
        if (elim.length) return { kind: k === 2 ? 'xwing' : 'swordfish', tier: 4, elim, cells: [...mine], digits: [d], byRow };
      }
    }
  }
  return null;
}

// Y-wing: a square with two digits XY sees one with XZ and one with YZ. One of the two
// wings must be Z, so any square that sees both wings can't be Z.
function ywing(g, c) {
  const two = [];
  for (let i = 0; i < 81; i++) if (!g[i] && count(c[i]) === 2) two.push(i);
  const sees = (a, b) => a !== b && PEERS[a].includes(b);
  for (const p of two) {
    const wings = two.filter(w => sees(p, w) && count(c[w] & c[p]) === 1);
    for (let a = 0; a < wings.length; a++) {
      for (let b = a + 1; b < wings.length; b++) {
        const A = wings[a], B = wings[b];
        if ((c[A] & c[p]) === (c[B] & c[p])) continue;
        const z = c[A] & c[B] & ~c[p];
        if (count(z) !== 1 || (c[A] | c[B] | c[p]) !== (c[p] | z)) continue;
        const d = only(z);
        const elim = [];
        for (let i = 0; i < 81; i++) if (!g[i] && i !== p && i !== A && i !== B && c[i] & z && sees(i, A) && sees(i, B)) elim.push([i, d]);
        if (elim.length) return { kind: 'ywing', tier: 4, elim, cells: [p, A, B], digits: [d] };
      }
    }
  }
  return null;
}

const FINDERS = [
  singles,
  locked,
  (g, c) => nakedSet(g, c, 2),
  (g, c) => hiddenSet(g, c, 2),
  (g, c) => nakedSet(g, c, 3),
  (g, c) => hiddenSet(g, c, 3),
  (g, c) => fish(g, c, 2),
  ywing,
  (g, c) => fish(g, c, 3),
];

// The simplest step from here, or null if none of the steps above helps.
export function nextStep(g, c) {
  for (const f of FINDERS) { const s = f(g, c); if (s) return s; }
  return null;
}

// Plays a step on (g, c) in place.
export function apply(g, c, s) {
  if (s.place) {
    const [i, d] = s.place;
    g[i] = d; c[i] = 0;
    for (const j of PEERS[i]) c[j] &= ~bit(d);
  } else for (const [i, d] of s.elim) c[i] &= ~bit(d);
}

// Solves by steps alone. Returns { solved, tier (hardest step used), steps, kinds }.
export function grade(g0) {
  const g = g0.slice(), c = candidates(g);
  let tier = 0, steps = 0;
  const kinds = {};
  for (;;) {
    if (g.every(v => v)) return { solved: true, tier, steps, kinds };
    const s = nextStep(g, c);
    if (!s) return { solved: false, tier: Infinity, steps, kinds };
    tier = Math.max(tier, s.tier);
    kinds[s.kind] = (kinds[s.kind] || 0) + 1;
    steps++;
    apply(g, c, s);
  }
}

// What Hint offers from the digits placed (`g`, all right) and any candidates hints have
// already ruled out (`ruled`, a list of [square, digit]): the next digit a person can be
// sure of, with the steps that lead to it. `before` holds the rule-outs needed first
// (often none); `step` is the single that places the digit.
export function hintFrom(g0, ruled = []) {
  const g = g0.slice(), c = candidates(g);
  for (const [i, d] of ruled) c[i] &= ~bit(d);
  const before = [];
  for (let n = 0; n < 60; n++) {
    const s = nextStep(g, c);
    if (!s) return null;
    if (s.place) return { step: s, before };
    before.push(s);
    apply(g, c, s);
  }
  return null;
}
