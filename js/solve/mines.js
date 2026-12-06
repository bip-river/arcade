// Mines: can this board be finished from the first dig by reasoning alone?
//
// The reasoning used is what a careful player does:
//   1. A number with all its mines found: the rest around it are safe.
//      A number whose unknown neighbours all must be mines: they are mines.
//   2. Two numbers side by side: what one says about the squares they share
//      limits what the other can have in the squares it does not share.
//   3. Counting: the mines left against the squares left.
// No trial and error and no long chains of "suppose this were a mine".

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

// mine: 0/1 per square. Returns true if every safe square can be opened by reasoning.
export function solvable(cols, rows, mine, first) { return reason(cols, rows, mine, first).solved; }

// The same, with a check on the reasoning itself: `unsound` is set if it ever
// concluded something the board contradicts. It never should; the tests watch for it.
export function reason(cols, rows, mine, first) {
  const n = cols * rows, nb = neighbours(cols, rows);
  let total = 0;
  const adj = new Int8Array(n);
  for (let i = 0; i < n; i++) if (mine[i]) { total++; for (const j of nb[i]) adj[j]++; }
  if (mine[first]) return { solved: false, unsound: false };
  let unsound = false;

  const state = new Int8Array(n);          // 0 unknown, 1 open, 2 known mine
  let opened = 0, found = 0;
  const stack = [];
  const open = i => {
    stack.push(i);
    while (stack.length) {
      const j = stack.pop();
      if (state[j]) continue;
      if (mine[j]) { unsound = true; state[j] = 2; found++; continue; }
      state[j] = 1; opened++;
      if (adj[j] === 0) for (const k of nb[j]) if (!state[k]) stack.push(k);
    }
  };
  const flag = i => { if (!state[i]) { if (!mine[i]) unsound = true; state[i] = 2; found++; } };
  open(first);

  const safeTotal = n - total;
  const cells = new Array(n), need = new Int16Array(n);
  while (opened < safeTotal) {
    let progress = false;
    // What each open number still says: its unknown neighbours, and how many are mines.
    const live = [];
    for (let i = 0; i < n; i++) {
      cells[i] = null;
      if (state[i] !== 1 || adj[i] === 0) continue;
      let m = adj[i]; const list = [];
      for (const j of nb[i]) { if (state[j] === 0) list.push(j); else if (state[j] === 2) m--; }
      if (!list.length) continue;
      if (m === 0) { for (const j of list) open(j); progress = true; continue; }
      if (m === list.length) { for (const j of list) flag(j); progress = true; continue; }
      cells[i] = list; need[i] = m; live.push(i);
    }
    if (progress) continue;

    // Two numbers that share squares.
    const cols5 = cols;
    outer:
    for (const a of live) {
      const A = cells[a], ax = a % cols5, ay = (a / cols5) | 0;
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
        if (need[b] - most === onlyB.length) { for (const j of onlyB) flag(j); progress = true; break outer; }
        if (need[b] - least === 0) { for (const j of onlyB) open(j); progress = true; break outer; }
      }
    }
    if (progress) continue;

    // Counting the mines that are left.
    const left = total - found;
    const unknown = [];
    for (let i = 0; i < n; i++) if (state[i] === 0) unknown.push(i);
    if (left === 0) { for (const j of unknown) open(j); continue; }
    if (left === unknown.length) { for (const j of unknown) flag(j); continue; }
    // Near the end: the count against one number's squares.
    if (unknown.length <= 12) {
      for (const a of live) {
        const A = cells[a], rest = unknown.filter(j => !A.includes(j));
        if (!rest.length) continue;
        const restMines = left - need[a];
        if (restMines === 0) { for (const j of rest) open(j); progress = true; break; }
        if (restMines === rest.length) { for (const j of rest) flag(j); progress = true; break; }
      }
      if (progress) continue;
    }
    return { solved: false, unsound };
  }
  return { solved: !unsound, unsound };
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
