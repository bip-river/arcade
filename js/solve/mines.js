// Mines: can this board be finished from the first dig without ever guessing?
//
// The reasoning goes from simple to thorough, and stops at the first step that finds something:
//   1. A number with all its mines found: the rest around it are safe.
//      A number whose unknown neighbours all must be mines: they are mines.
//   2. Two numbers side by side: what one says about the squares they share
//      limits what the other can have in the squares it does not share.
//   3. Counting: the mines left against the squares left.
//   4. Every arrangement: all the ways of placing mines that fit the numbers (and the
//      count of mines left) are tried. A square that is clear in every one is safe; a
//      square mined in every one is a mine. This is everything logic can say.
// A board passes if these steps open every safe square. Boards that pass on steps 1 to 3
// alone are the easy ones; step 4 lets through boards that need long chains of deduction.

function around(cols, rows) {
  const n = cols * rows, out = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % cols, y = (i / cols) | 0, list = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) list.push(ny * cols + nx);
    }
    out[i] = list;
  }
  return out;
}
const nbCache = new Map();
const neighbours = (cols, rows) => {
  const k = cols + 'x' + rows;
  if (!nbCache.has(k)) nbCache.set(k, around(cols, rows));
  return nbCache.get(k);
};

// One round of reasoning from what is showing.
//   state: per square, 0 unknown, 1 open, 2 known mine     adj: the number on each open square
//   total: mines on the board
// Returns { safe: [...], mines: [...], from: [...] }: squares now known to be safe or
// mined, and the numbered squares that show it (`by` gives the one number behind each
// safe square, when a single number is enough). `how` names the step when it was not
// the first: 'pair', 'count' or 'every'. Both lists empty means nothing more
// can be worked out.
function deduce(cols, rows, total, state, adj, nb) {
  const n = cols * rows;
  const cells = new Array(n), need = new Int16Array(n), live = [];
  const safe = [], mines = [], from = [], by = new Map();
  let found = 0;
  // 1. What each open number still says: its unknown neighbours, and how many are mines.
  for (let i = 0; i < n; i++) {
    if (state[i] === 2) found++;
    if (state[i] !== 1 || adj[i] === 0) continue;
    let m = adj[i]; const list = [];
    for (const j of nb[i]) { if (state[j] === 0) list.push(j); else if (state[j] === 2) m--; }
    if (!list.length) continue;
    if (m === 0) { for (const j of list) if (!by.has(j)) { safe.push(j); by.set(j, i); } from.push(i); continue; }
    if (m === list.length) { for (const j of list) if (!mines.includes(j)) mines.push(j); from.push(i); continue; }
    cells[i] = list; need[i] = m; live.push(i);
  }
  if (safe.length || mines.length) return { safe, mines, from, by };

  // 2. Two numbers that share squares.
  for (const a of live) {
    const A = cells[a], ax = a % cols, ay = (a / cols) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue;
      const bx = ax + dx, by = ay + dy;
      if (bx < 0 || bx >= cols || by < 0 || by >= rows) continue;
      const b = by * cols + bx, B = cells[b];
      if (!B) continue;
      let common = 0; const onlyB = [];
      for (const j of B) { if (A.includes(j)) common++; else onlyB.push(j); }
      if (!common || !onlyB.length) continue;
      const onlyA = A.length - common;
      const most = Math.min(common, need[a], need[b]);
      const least = Math.max(0, need[a] - onlyA, need[b] - onlyB.length);
      if (need[b] - most === onlyB.length) return { safe, mines: onlyB, from: [a, b], how: 'pair' };
      if (need[b] - least === 0) return { safe: onlyB, mines, from: [a, b], how: 'pair' };
    }
  }

  // 3. Counting the mines that are left.
  const left = total - found, unknown = [];
  for (let i = 0; i < n; i++) if (state[i] === 0) unknown.push(i);
  if (!unknown.length) return { safe, mines, from };
  if (left === 0) return { safe: unknown, mines, from, how: 'count' };
  if (left === unknown.length) return { safe, mines: unknown, from, how: 'count' };
  // Near the end: the count against one number's squares.
  if (unknown.length <= 12) {
    for (const a of live) {
      const A = cells[a], rest = unknown.filter(j => !A.includes(j));
      if (!rest.length) continue;
      const restMines = left - need[a];
      if (restMines === 0) return { safe: rest, mines, from: [a], how: 'count' };
      if (restMines === rest.length) return { safe, mines: rest, from: [a], how: 'count' };
    }
  }
  return everyArrangement(cols, total - found, state, live, cells, need, unknown) || { safe, mines, from };
}

// Step 4. The unknown squares that touch numbers fall into separate groups (no number
// touches two groups). Within a group, every way of placing mines that fits its numbers
// is tried, and tallied by how many mines it uses. The groups are then held to the
// count of mines left on the whole board: a way that would need more mines than remain,
// or leave more than the untouched squares could hold, does not count.
const TRIES = 150000;       // arrangements looked at before giving up on a board position
export const tally = { cut: 0 };   // how often that limit was reached (read by tools/deals/mines-rates.mjs)
function everyArrangement(cols, left, state, live, cells, need, unknown) {
  if (!live.length) return null;
  const at = new Map(), squares = [];
  for (const a of live) for (const j of cells[a]) if (!at.has(j)) { at.set(j, squares.length); squares.push(j); }
  const n = squares.length, sea = unknown.length - n;
  const group = squares.map((_, i) => i);
  const find = i => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  for (const a of live) { const r = find(at.get(cells[a][0])); for (const j of cells[a]) group[find(at.get(j))] = r; }
  const groups = new Map();
  for (let v = 0; v < n; v++) { const r = find(v); if (!groups.has(r)) groups.set(r, { vars: [], cons: [] }); groups.get(r).vars.push(v); }
  for (const a of live) groups.get(find(at.get(cells[a][0]))).cons.push(a);

  let budget = TRIES, whole = true;
  const done = [];
  for (const g of groups.values()) {
    const k = g.vars.length, place = new Map(g.vars.map((v, i) => [v, i]));
    const want = g.cons.map(a => need[a]), free = g.cons.map(a => cells[a].length);
    const touching = g.vars.map(() => []);
    g.cons.forEach((a, c) => { for (const j of cells[a]) touching[place.get(at.get(j))].push(c); });
    const top = Math.min(k, left);
    const ways = new Float64Array(top + 1), mined = Array.from({ length: k }, () => new Float64Array(top + 1));
    const value = new Uint8Array(k);
    let over = false;
    const go = (i, used) => {
      if (over) return;
      if (--budget < 0) { over = true; return; }
      if (i === k) { ways[used]++; for (let v = 0; v < k; v++) if (value[v]) mined[v][used]++; return; }
      const cons = touching[i];
      // clear
      let ok = true;
      for (const c of cons) { free[c]--; if (want[c] > free[c]) ok = false; }
      if (ok) { value[i] = 0; go(i + 1, used); }
      for (const c of cons) free[c]++;
      // mined
      if (used < top) {
        ok = true;
        for (const c of cons) { free[c]--; want[c]--; if (want[c] < 0 || want[c] > free[c]) ok = false; }
        if (ok) { value[i] = 1; go(i + 1, used + 1); }
        for (const c of cons) { free[c]++; want[c]++; }
      }
    };
    go(0, 0);
    if (over) { whole = false; tally.cut++; continue; }
    done.push({ g, ways, mined, top });
  }
  if (!done.length) return null;

  // Which mine counts each group can really have, given the rest of the board.
  const sums = list => { let set = new Set([0]); for (const d of list) { const next = new Set(); for (const s of set) for (let m = 0; m <= d.top; m++) if (d.ways[m]) next.add(s + m); set = next; } return set; };
  const fits = (d, m) => {
    if (!d.ways[m]) return false;
    if (!whole) return true;                       // a group was too big to finish: judge each group on its own
    for (const s of sums(done.filter(x => x !== d))) { const rest = left - m - s; if (rest >= 0 && rest <= sea) return true; }
    return false;
  };
  const safe = [], mines = [];
  for (const d of done) {
    const ok = []; for (let m = 0; m <= d.top; m++) if (fits(d, m)) ok.push(m);
    if (!ok.length) continue;
    d.g.vars.forEach((v, i) => {
      let any = 0, all = true;
      for (const m of ok) { any += d.mined[i][m]; if (d.mined[i][m] !== d.ways[m]) all = false; }
      if (any === 0) safe.push(squares[v]); else if (all) mines.push(squares[v]);
    });
  }
  // The squares no number touches: clear if the groups must use every mine left, mined if they must all be.
  if (whole && sea > 0) {
    const possible = [...sums(done)].map(s => left - s).filter(rest => rest >= 0 && rest <= sea);
    if (possible.length) {
      const rest = unknown.filter(j => !at.has(j));
      if (possible.every(r => r === 0)) safe.push(...rest);
      else if (possible.every(r => r === sea)) mines.push(...rest);
    }
  }
  if (!safe.length && !mines.length) return null;
  // the numbers beside the first square found, to show why
  const first = safe.length ? safe[0] : mines[0];
  return { safe, mines, from: live.filter(a => cells[a].includes(first)), how: 'every' };
}

// mine: 0/1 per square. Returns true if every safe square can be opened by reasoning.
export function solvable(cols, rows, mine, first) { return reason(cols, rows, mine, first).solved; }

// The same, with a check on the reasoning itself: `unsound` is set if it ever
// concluded something the board contradicts. It never should; the tests watch for it.
export function reason(cols, rows, mine, first) {
  const n = cols * rows, nb = neighbours(cols, rows);
  if (mine[first]) return { solved: false, unsound: false };
  let total = 0;
  const adj = new Int8Array(n);
  for (let i = 0; i < n; i++) if (mine[i]) { total++; for (const j of nb[i]) adj[j]++; }
  const state = new Int8Array(n);
  let opened = 0, unsound = false, thorough = 0;
  const stack = [];
  const open = i => {
    stack.push(i);
    while (stack.length) {
      const j = stack.pop();
      if (state[j]) continue;
      if (mine[j]) { unsound = true; state[j] = 2; continue; }
      state[j] = 1; opened++;
      if (adj[j] === 0) for (const k of nb[j]) if (!state[k]) stack.push(k);
    }
  };
  open(first);
  const safeTotal = n - total;
  while (opened < safeTotal && !unsound) {
    const d = deduce(cols, rows, total, state, adj, nb);
    if (!d.safe.length && !d.mines.length) return { solved: false, unsound, thorough };
    if (d.how === 'every') thorough++;
    for (const j of d.mines) { if (!mine[j]) unsound = true; if (!state[j]) state[j] = 2; }
    for (const j of d.safe) open(j);
  }
  return { solved: !unsound, unsound, thorough };
}

// For a hint: a square the player can work out to be safe from what is showing, with
// the numbers that prove it. `open` and `adj` are the board as the player sees it
// (the numbers of unopened squares are never read). Returns { cell, from, mines, how }
// or null; `how` is the step that found it: 'number', 'pair', 'count' or 'every'. `mines` are closed squares beside those numbers that had to be worked out as
// mines first: without them the proof would not make sense to the player.
export function safeSquare(cols, rows, total, open, adj) {
  const found = workOut(cols, rows, total, open, adj);
  return found.hint;
}

// What can be worked out from what is showing: squares certain to be safe, squares
// certain to be mines (worked out on the way), and a hint built from the first safe one.
// `safe` is empty when no square can be shown safe.
export function workOut(cols, rows, total, open, adj) {
  const n = cols * rows, nb = neighbours(cols, rows);
  const state = new Int8Array(n);
  for (let i = 0; i < n; i++) state[i] = open[i] ? 1 : 0;
  const known = [];
  for (let round = 0; round < n; round++) {
    const d = deduce(cols, rows, total, state, adj, nb);
    if (d.safe.length) {
      const cell = d.safe[0], from = d.by && d.by.has(cell) ? [d.by.get(cell)] : d.from;
      const mines = [];
      for (const i of from) for (const j of nb[i]) if (state[j] === 2 && !mines.includes(j)) mines.push(j);
      return { safe: d.safe, mines: known, hint: { cell, from, mines, how: d.how || 'number' } };
    }
    if (!d.mines.length) break;
    for (const j of d.mines) if (state[j] !== 2) { state[j] = 2; known.push(j); }   // carry on from there
  }
  return { safe: [], mines: known, hint: null };
}

// Lays `count` mines so that the board can be finished from a first dig at `safe`
// without a guess. The first dig and the squares around it are kept clear, so it
// opens a clearing. Random boards are tried until one passes: about one in ten
// does at the hardest level, and each check takes well under a millisecond.
export function layMines(cols, rows, count, safe, rnd = Math.random, tries = 4000) {
  const n = cols * rows, nb = neighbours(cols, rows);
  const keep = new Set([safe, ...nb[safe]]);
  let pool = [];
  for (let i = 0; i < n; i++) if (!keep.has(i)) pool.push(i);
  if (pool.length < count) { pool = []; for (let i = 0; i < n; i++) if (i !== safe) pool.push(i); }
  count = Math.min(count, pool.length);
  let mine = new Uint8Array(n);
  for (let t = 0; t < tries; t++) {
    mine = new Uint8Array(n);
    for (let k = 0; k < count; k++) {           // pick `count` squares at random
      const j = k + Math.floor(rnd() * (pool.length - k));
      const tmp = pool[k]; pool[k] = pool[j]; pool[j] = tmp;
      mine[pool[k]] = 1;
    }
    if (solvable(cols, rows, mine, safe)) break;
  }
  return mine;
}
