// Makes the thirty rooms of the maze escape and writes them to js/games/escapedata.js.
// Run from the repo root:  node tools/escape-rooms.mjs
// Each room is tried many times over; the first try that can be solved, wastes no key and
// needs enough keys, doors and switches is kept. Raise GEN in escaperooms.js when this
// changes what any room is, so saved rooms from before are not put back into new ones.
import { writeFileSync } from 'node:fs';
import { edge, step, sides, study, index, rng, COLORS, GEN, ROOMS } from '../js/games/escaperooms.js';

// What room n holds. Rooms grow, then fill: more colors, spare doors (a key spent on the
// wrong one is a mistake to take back), more gates and switches.
export function plan(n) {
  const size = n <= 5 ? [5, 8] : n <= 14 ? [6, 9] : [7, 11];
  const colors = n < 2 ? 1 : n < 9 ? 2 : 3;
  const keys = colors + (n >= 12 ? 1 : 0) + (n >= 22 ? 1 : 0);
  const doors = keys + (n >= 6 ? 1 : 0) + (n >= 18 ? 1 : 0);
  const switches = n < 3 ? 0 : n < 10 ? 1 : 2;
  const gates = n < 3 ? 0 : Math.min(5, 1 + Math.floor(n / 5));
  return {
    cols: size[0], rows: size[1], colors, keys, doors, switches, gates,
    loops: n < 4 ? 0 : 1 + Math.floor(n / 7),
    need: Math.min(keys * 2 + (switches ? 1 + Math.floor(n / 10) : 0), Math.round(2 + n * 0.36)),
    stuck: n >= 6,                 // may the player get stuck (and need Undo)?
  };
}

function attempt(n, P, rand) {
  const { cols, rows } = P, cells = cols * rows;
  const room = { n, cols, rows, open: new Uint8Array(cells * 2), doors: [], gates: [], keys: [], switches: [] };
  const pick = k => Math.floor(rand() * k);
  // Passages: a wandering walk that reaches every square once, then a few walls knocked through.
  const seen = new Uint8Array(cells), stack = [pick(cells)];
  seen[stack[0]] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1], f = [];
    for (let d = 0; d < 4; d++) { const e = edge(room, c, d); if (e >= 0 && !seen[step(room, c, d)]) f.push(d); }
    if (!f.length) { stack.pop(); continue; }
    const d = f[pick(f.length)], j = step(room, c, d);
    room.open[edge(room, c, d)] = 1; seen[j] = 1; stack.push(j);
  }
  for (let k = 0, guard = 0; k < P.loops && guard < 60; guard++) {
    const c = pick(cells), d = pick(4), e = edge(room, c, d);
    if (e >= 0 && !room.open[e]) { room.open[e] = 1; k++; }
  }
  room.start = (rows - 1) * cols + pick(cols);
  room.exit = pick(cols);
  const used = new Set([room.start, room.exit]);
  const cell = () => { for (let g = 0; g < 80; g++) { const c = pick(cells); if (!used.has(c)) { used.add(c); return c; } } return -1; };
  for (let k = 0; k < P.switches; k++) { const c = cell(); if (c >= 0) room.switches.push(c); }
  for (let k = 0; k < P.keys; k++) { const c = cell(); if (c >= 0) room.keys.push({ i: c, c: k < P.colors ? k : pick(P.colors) }); }
  // Doors and gates go on passages. No gate touches a switch (it would shut on the walker),
  // and nothing touches the square the room starts in.
  const passages = [];
  for (let e = 0; e < cells * 2; e++) if (room.open[e] && !sides(room, e).includes(room.start)) passages.push(e);
  const taken = new Set();
  const side = ok => { for (let g = 0; g < 80; g++) { const e = passages[pick(passages.length)]; if (!taken.has(e) && ok(e)) { taken.add(e); return e; } } return -1; };
  const counts = COLORS.map((_, c) => room.keys.filter(k => k.c === c).length);
  for (let k = 0; k < P.doors; k++) {
    const e = side(() => true);
    if (e < 0) continue;
    // One door for each key first, then spares in colors that have a key.
    let c = COLORS.findIndex((_, ci) => counts[ci] > room.doors.filter(d => d.c === ci).length);
    if (c < 0) c = room.keys[pick(room.keys.length)].c;
    room.doors.push({ e, c });
  }
  for (let k = 0; k < P.gates; k++) {
    const e = side(x => !sides(room, x).some(c => room.switches.includes(c)));
    if (e >= 0) room.gates.push({ e, g: k % 2 });
  }
  return index(room);
}


export function generate(n, tries = 1500) {
  const P = plan(n), rand = rng(n * 7919 + GEN * 104729);
  let best = null, bestScore = -1;
  for (let k = 0; k < tries; k++) {
    const room = attempt(n, P, rand), s = study(room);
    if (s.events < 0 || s.idle || (s.stuck && !P.stuck)) continue;
    if (s.events - 1 >= P.need) return room;        // the stairs are an event too
    if (s.events > bestScore) { bestScore = s.events; best = room; }
  }
  return best;
}

if (process.argv[1] && process.argv[1].endsWith('escape-rooms.mjs')) {
  const rows = [];
  for (let n = 1; n <= ROOMS; n++) {
    const r = generate(n);
    rows.push(`  { c: ${r.cols}, r: ${r.rows}, s: ${r.start}, x: ${r.exit}, o: '${Array.from(r.open).join('')}', k: ${JSON.stringify(r.keys.map(k => [k.i, k.c]))}, d: ${JSON.stringify(r.doors.map(d => [d.e, d.c]))}, g: ${JSON.stringify(r.gates.map(g => [g.e, g.g]))}, w: ${JSON.stringify(r.switches)} },`);
    console.log('room', n, 'needs', study(r).events);
  }
  writeFileSync(new URL('../js/games/escapedata.js', import.meta.url), `// The thirty rooms of the maze escape. Made by tools/escape-rooms.mjs: change them there.
// c, r: squares across and down. s, x: the squares of the start and the stairs.
// o: for each side between squares, 1 if it can be walked through. k: keys [square, color].
// d: doors [side, color]. g: gates [side, open at the start]. w: switches.
export const DATA = [\n${rows.join('\n')}\n];\n`);
}
