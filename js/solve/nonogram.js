// Nonograms: the clues, the line-by-line logic behind every puzzle and every hint.
// Nothing here touches the screen.
//
// A picture is a grid of cells, each 0 (empty) or a colour number (1 and up). The puzzle
// only cares whether a cell is filled; the colours are for the picture the player
// reveals. A board the player is working on has one value per cell:
//   0 unknown, 1 filled, 2 crossed (marked empty).

export const UNKNOWN = 0, FILLED = 1, CROSSED = 2;

// The runs of filled cells in a line, as numbers: [3, 1] for ###.#..
export function runs(line) {
  const out = [];
  let n = 0;
  for (const v of line) {
    if (v) n++;
    else if (n) { out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
}

export const rowOf = (g, r) => g[r];
export const colOf = (g, c) => g.map(row => row[c]);

// The clues for a picture: { rows: [[...]], cols: [[...]] }.
export function cluesOf(pic) {
  const H = pic.length, W = pic[0].length;
  return {
    rows: pic.map(row => runs(row)),
    cols: Array.from({ length: W }, (_, c) => runs(colOf(pic, c))),
    W, H,
  };
}

// Everything one line's clue and its known cells allow. `line` holds 0/1/2 per cell.
// Returns a new line where every cell that is the same in every way the runs can fit
// is set to that value, or null when the runs can't fit at all (a mistake).
export function solveLine(clue, line) {
  const n = line.length, k = clue.length;
  // fit[j][i]: the runs from j on can be placed in cells from i on.
  const fit = Array.from({ length: k + 1 }, () => new Uint8Array(n + 2));
  // Can cells from i to the end all be empty?
  const emptyFrom = new Uint8Array(n + 2);
  emptyFrom[n] = emptyFrom[n + 1] = 1;
  for (let i = n - 1; i >= 0; i--) emptyFrom[i] = emptyFrom[i + 1] && line[i] !== FILLED ? 1 : 0;
  for (let i = 0; i <= n + 1; i++) fit[k][i] = emptyFrom[Math.min(i, n)];
  // noCross[i][len]: cells i..i+len-1 hold no cross. Use prefix sums of crosses.
  const crosses = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) crosses[i + 1] = crosses[i] + (line[i] === CROSSED ? 1 : 0);
  const clear = (i, len) => i + len <= n && crosses[i + len] - crosses[i] === 0;
  const canRun = (j, i) => {
    const len = clue[j];
    if (!clear(i, len)) return false;
    if (i + len < n && line[i + len] === FILLED) return false;
    return !!fit[j + 1][Math.min(i + len + 1, n + 1)];
  };
  for (let j = k - 1; j >= 0; j--) {
    for (let i = n; i >= 0; i--) {
      let ok = false;
      if (i < n) {
        // Run j starts here, or this cell is empty and it starts later.
        if (canRun(j, i)) ok = true;
        else if (line[i] !== FILLED && fit[j][i + 1]) ok = true;
      }
      fit[j][i] = ok ? 1 : 0;
    }
    fit[j][n + 1] = 0;
  }
  if (!fit[0][0]) return null;
  // Walk forward, marking which cells can be filled and which can be empty.
  const canFill = new Uint8Array(n), canEmpty = new Uint8Array(n);
  // reach[j][i]: a valid placement reaches cell i about to place run j.
  const reach = Array.from({ length: k + 1 }, () => new Uint8Array(n + 2));
  reach[0][0] = 1;
  for (let j = 0; j <= k; j++) {
    for (let i = 0; i <= n; i++) {
      if (!reach[j][i] || !fit[j][i]) continue;
      if (j === k) {
        for (let x = i; x < n; x++) canEmpty[x] = 1;
        continue;
      }
      if (i < n && line[i] !== FILLED && fit[j][i + 1]) { canEmpty[i] = 1; reach[j][i + 1] = 1; }
      if (i < n && canRun(j, i)) {
        const len = clue[j];
        for (let x = i; x < i + len; x++) canFill[x] = 1;
        if (i + len < n) canEmpty[i + len] = 1;
        reach[j + 1][Math.min(i + len + 1, n + 1)] = 1;
        if (i + len + 1 > n) reach[j + 1][n] = 1;
      }
    }
  }
  const out = line.slice();
  for (let i = 0; i < n; i++) {
    if (canFill[i] && !canEmpty[i]) out[i] = FILLED;
    else if (!canFill[i] && canEmpty[i]) out[i] = CROSSED;
    else if (!canFill[i] && !canEmpty[i]) return null;
  }
  return out;
}

// One step of logic: the first line (rows first, then columns, each from the top or
// left) where the clue tells something new about the board. Returns
// { kind: 'row'|'col', i, cells: [[r, c, value], ...] } or null if no line can say more.
// `order` lets the caller try lines in a preferred order.
export function nextStep(clues, board, order) {
  const lines = order || allLines(clues);
  let best = null;
  for (const [kind, i] of lines) {
    const line = kind === 'row' ? rowOf(board, i) : colOf(board, i);
    const clue = kind === 'row' ? clues.rows[i] : clues.cols[i];
    const out = solveLine(clue, line);
    if (!out) return { kind, i, wrong: true, cells: [] };
    const cells = [];
    out.forEach((v, x) => { if (v !== line[x]) cells.push(kind === 'row' ? [i, x, v] : [x, i, v]); });
    if (cells.length && (!best || cells.length > best.cells.length)) best = { kind, i, cells };
  }
  return best;
}

export const allLines = clues => [
  ...clues.rows.map((_, i) => ['row', i]),
  ...clues.cols.map((_, i) => ['col', i]),
];

export const blank = (W, H) => Array.from({ length: H }, () => new Array(W).fill(UNKNOWN));

// Solves by line logic alone, from a blank board (or the one given). Returns
// { board, done, steps } where done says every cell was worked out. A picture whose
// puzzle is done this way has one answer and never needs a guess.
export function solveByLines(clues, start) {
  const { W, H } = clues;
  const board = start ? start.map(r => r.slice()) : blank(W, H);
  const dirtyR = new Uint8Array(H).fill(1), dirtyC = new Uint8Array(W).fill(1);
  let steps = 0, changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < H; r++) {
      if (!dirtyR[r]) continue;
      dirtyR[r] = 0;
      const out = solveLine(clues.rows[r], board[r]);
      if (!out) return { board, done: false, wrong: true, steps };
      out.forEach((v, c) => { if (v !== board[r][c]) { board[r][c] = v; dirtyC[c] = 1; changed = true; } });
      steps++;
    }
    for (let c = 0; c < W; c++) {
      if (!dirtyC[c]) continue;
      dirtyC[c] = 0;
      const out = solveLine(clues.cols[c], colOf(board, c));
      if (!out) return { board, done: false, wrong: true, steps };
      out.forEach((v, r) => { if (v !== board[r][c]) { board[r][c] = v; dirtyR[r] = 1; changed = true; } });
      steps++;
    }
  }
  const done = board.every(row => row.every(v => v !== UNKNOWN));
  return { board, done, steps };
}

// Whether the board's filled cells match the picture exactly (crosses and blanks alike
// count as empty).
export const matches = (pic, board) => pic.every((row, r) => row.every((v, c) => (board[r][c] === FILLED) === !!v));

// Whether one line's filled cells already give its clue.
export const lineDone = (clue, line) => {
  const got = runs(line.map(v => (v === FILLED ? 1 : 0)));
  return got.length === clue.length && got.every((n, i) => n === clue[i]);
};

// Cells the player has got wrong: filled where the picture is empty, or crossed where
// it is filled.
export function mistakes(pic, board) {
  const out = [];
  pic.forEach((row, r) => row.forEach((v, c) => {
    const b = board[r][c];
    if ((b === FILLED && !v) || (b === CROSSED && v)) out.push([r, c]);
  }));
  return out;
}
