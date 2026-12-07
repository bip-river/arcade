// Mahjong: can the board be cleared from here, and how?
//
// The search knows every tile, including the ones lying under others. It takes freely
// what can never hurt (a kind whose remaining tiles are all free), and branches only
// where there is a real choice: which two of three free tiles to take, or whether to
// take a pair while the other two of its kind are still buried.
//
// `geo` is a layout's geometry from js/games/mahjong.js: for each place, the places
// that lie on it (`above`) and the places beside it (`left`, `right`).
// `kind[i]` is what the tile at place i matches; `gone[i]` is 1 once it has been taken.
//
// Returns { moves, gaveUp, nodes }: `moves` is a list of pairs of places that clears the
// board, or null. With no moves, `gaveUp` says whether the search ran out of room
// (true: nothing is known) or tried everything (false: the board cannot be cleared).

export function isFree(geo, gone, i) {
  if (gone[i]) return false;
  for (const j of geo.above[i]) if (!gone[j]) return false;
  let l = true, r = true;
  for (const j of geo.left[i]) if (!gone[j]) { l = false; break; }
  if (l) return true;
  for (const j of geo.right[i]) if (!gone[j]) { r = false; break; }
  return r;
}

export function solveMahjong(geo, kind, gone0, { nodes: limit = 50000 } = {}) {
  const n = kind.length, gone = Uint8Array.from(gone0);
  const kinds = Math.max(-1, ...kind) + 1;
  const rem = new Int8Array(kinds);
  let left = 0;
  for (let i = 0; i < n; i++) if (!gone[i]) { rem[kind[i]]++; left++; }
  const line = [], dead = new Set();
  let nodes = 0, gaveUp = false, cap = 0, noise = 0, seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const key = () => {
    let s = '', w = 0;
    for (let i = 0; i < n; i++) { w = w * 2 + gone[i]; if (i % 30 === 29) { s += w.toString(36) + '.'; w = 0; } }
    return s + w.toString(36);
  };
  const take = (a, b) => { gone[a] = 1; gone[b] = 1; rem[kind[a]] -= 2; left -= 2; line.push([a, b]); };
  const back = () => { const [a, b] = line.pop(); gone[a] = 0; gone[b] = 0; rem[kind[a]] += 2; left += 2; };
  // the free tiles, by kind
  const freeBy = () => {
    const by = new Map();
    for (let i = 0; i < n; i++) if (isFree(geo, gone, i)) { const k = kind[i]; if (by.has(k)) by.get(k).push(i); else by.set(k, [i]); }
    return by;
  };
  // how many tiles taking a and b would set free
  const opens = (a, b) => {
    let c = 0;
    gone[a] = 1; gone[b] = 1;
    for (const i of geo.near[a]) if (i !== b && isFree(geo, gone, i)) c++;
    for (const i of geo.near[b]) if (i !== a && !geo.near[a].includes(i) && isFree(geo, gone, i)) c++;
    gone[a] = 0; gone[b] = 0;
    let was = 0;
    for (const i of geo.near[a]) if (i !== b && isFree(geo, gone, i)) was++;
    for (const i of geo.near[b]) if (i !== a && !geo.near[a].includes(i) && isFree(geo, gone, i)) was++;
    return c - was;
  };

  const search = () => {
    const mark = line.length;
    // Take what can never hurt, until there is a real choice.
    let by;
    for (;;) {
      if (left === 0) return true;
      by = freeBy();
      let took = false;
      for (const [k, list] of by) if (list.length >= 2 && list.length === rem[k]) { take(list[0], list[1]); took = true; break; }
      if (!took) break;
    }
    const undo = () => { while (line.length > mark) back(); };
    const choices = [];
    for (const list of by.values()) {
      if (list.length < 2) continue;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) choices.push([list[i], list[j], 0]);
    }
    if (!choices.length) { undo(); return false; }
    const k = key();
    if (dead.has(k)) { undo(); return false; }
    if (++nodes > cap) { gaveUp = true; undo(); return false; }
    for (const c of choices) c[2] = opens(c[0], c[1]) + (noise ? rnd() * noise : 0);
    choices.sort((x, y) => y[2] - x[2]);
    for (const [a, b] of choices) {
      take(a, b);
      if (search()) return true;
      back();
      if (gaveUp) { undo(); return false; }
    }
    dead.add(k);
    undo();
    return false;
  };

  // A search that goes wrong early can wander for a long time, so it is cut short and
  // begun again in a different order, with more room each time. What one attempt proved
  // dead stays proved for the next.
  let ok = false;
  for (let room = 600; ; room *= 2, noise = 3) {
    cap = Math.min(limit, nodes + room);
    gaveUp = false;
    ok = search();
    if (ok || !gaveUp || nodes >= limit) break;
  }
  return { moves: ok ? line.slice() : null, gaveUp: !ok && gaveUp, nodes };
}
