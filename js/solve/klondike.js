// Klondike: is there a winning line if you could see every card? Searches lines
// of play, most promising first, remembering positions already ruled out.
//
// It stops after a set number of positions, and giving up says nothing either way:
// the deal may or may not be winnable. A win counts only when a complete winning
// line has been found (the tests replay such lines through the game's own rules).
// A loss counts only when the search, run with every legal move allowed (`all`),
// comes to an end without a win.

import { idOf, isUp } from '../core/cards.js';

// pile names, as in games/klondike.js
const T = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'], F = ['f0', 'f1', 'f2', 'f3'];

const rank = c => (c >> 2) + 1;
const red = c => { const s = c & 3; return s === 1 || s === 2; };

// result: { moves } when a win was found, otherwise { moves: null, gaveUp, best }, where
// `best` is the line to the position seen with the most progress (cards home, and
// face-down cards turned up), for a hint when there is no win to show. It is empty when
// no move gets any further than where things stand.
// A move is { from, count, to } for table cards ('f' means a foundation),
// { talon: cardId, to } for a card from the stock or waste, or
// { back: cardId, to } for a card taken back off a foundation.
//
// Normally only moves worth making are tried, which is fast. With `all` set, every
// legal move is tried (bar ones that change nothing). That is slower, but then
// "searched everything and found no win" (moves null, gaveUp false) is a proof
// that the position cannot be won.
export function solveKlondike(S, { nodes = 150000, all = false } = {}) {
  const P = S.piles, draw = S.draw;
  const tab = T.map(t => P[t].map(idOf));
  const down = T.map(t => P[t].reduce((n, v) => n + (isUp(v) ? 0 : 1), 0));
  const fnd = [0, 0, 0, 0];
  for (const f of F) { const p = P[f]; if (p.length) fnd[idOf(p[p.length - 1]) & 3] = p.length; }
  // Stock and waste in the order the cards come round; the first `pos` are in the waste.
  const tal = [...P.waste.map(idOf), ...[...P.stock].reverse().map(idOf)];
  let pos = P.waste.length;

  const canHome = c => fnd[c & 3] === rank(c) - 1;
  // Home for good: nothing still in play could need this card to rest on.
  const safeHome = c => {
    if (!canHome(c)) return false;
    const r = rank(c);
    if (r <= 2) return true;
    return red(c) ? fnd[0] >= r - 1 && fnd[3] >= r - 1 : fnd[1] >= r - 1 && fnd[2] >= r - 1;
  };
  const stacks = (c, onto) => red(c) !== red(onto) && rank(c) === rank(onto) - 1;

  // Which stock and waste cards can be brought to the top of the waste from here.
  function reachable() {
    const n = tal.length, out = [];
    if (draw === 1) { for (let i = 0; i < n; i++) out.push(i); return out; }
    const mark = new Uint8Array(n);
    const add = i => { if (i >= 0 && i < n && !mark[i]) { mark[i] = 1; out.push(i); } };
    add(pos - 1);
    for (let i = pos + draw - 1; i < n; i += draw) add(i);
    if (pos < n) add(n - 1);
    for (let i = draw - 1; i < n; i += draw) add(i);
    add(n - 1);
    return out;
  }

  function key() {
    let a = 2166136261, b = 5381;
    const mix = v => { a = Math.imul(a ^ v, 16777619); b = (Math.imul(b, 33) + v + 7) | 0; };
    for (let c = 0; c < 7; c++) {
      mix(60 + down[c]);
      const col = tab[c];
      for (let i = down[c]; i < col.length; i++) mix(col[i]);
    }
    mix(fnd[0] | (fnd[1] << 4)); mix(fnd[2] | (fnd[3] << 4));
    if (draw !== 1) mix(100 + pos);
    return (a >>> 0) * 2097152 + ((b >>> 0) >>> 11);
  }

  const done = () => {
    for (let c = 0; c < 7; c++) if (down[c]) return false;
    return draw === 1 || tal.length === 0;       // from here the game's Finish plays it out
  };

  // moves: [kind, a, b, c]   0: table top home (col)   1: talon home (index)
  //                          2: table run to table (from, start, to)   3: talon to table (index, to)
  //                          4: foundation top back to table (suit, to)
  function generate() {
    const reach = reachable();
    // Forced: a card that can go home for good.
    for (let c = 0; c < 7; c++) { const col = tab[c]; if (col.length && safeHome(col[col.length - 1])) return [[0, c]]; }
    if (draw === 1) for (const i of reach) if (safeHome(tal[i])) return [[1, i]];

    const first = [], second = [], third = [], fourth = [];
    let empty = -1;
    for (let c = 0; c < 7; c++) if (!tab[c].length) { empty = c; break; }
    for (let c = 0; c < 7; c++) {
      const col = tab[c];
      if (!col.length) continue;
      const start = down[c], head = col[start];
      // The whole face-up run, to turn a card over or clear the column.
      if (rank(head) === 13) {
        if (start > 0 && empty >= 0) first.push([2, c, start, empty, down[c]]);
      } else {
        for (let t = 0; t < 7; t++) {
          if (t === c || !tab[t].length) continue;
          const onto = tab[t][tab[t].length - 1];
          if (stacks(head, onto)) first.push([2, c, start, t, start > 0 ? down[c] : -1]);
        }
      }
      const top = col[col.length - 1];
      if (canHome(top)) second.push([0, c]);
      // Part of a run: normally only when that lets the card beneath go home.
      for (let i = start + 1; i < col.length; i++) {
        if (!all && !canHome(col[i - 1])) continue;
        for (let t = 0; t < 7; t++) {
          if (t === c || !tab[t].length) continue;
          if (stacks(col[i], tab[t][tab[t].length - 1])) fourth.push([2, c, i, t]);
        }
      }
    }
    // Columns with the most cards still face down first.
    first.sort((x, y) => y[4] - x[4]);
    for (const i of reach) {
      const card = tal[i];
      if (canHome(card)) third.push([1, i]);
      if (rank(card) === 13) { if (empty >= 0) third.push([3, i, empty]); continue; }
      for (let t = 0; t < 7; t++) {
        if (!tab[t].length) continue;
        if (stacks(card, tab[t][tab[t].length - 1])) third.push([3, i, t]);
      }
    }
    // A card back off a foundation: legal, rarely useful, so only when every move is wanted.
    if (all) for (let s = 0; s < 4; s++) {
      if (!fnd[s]) continue;
      const card = (fnd[s] - 1) * 4 + s;
      if (fnd[s] === 13) { if (empty >= 0) fourth.push([4, s, empty]); continue; }
      for (let t = 0; t < 7; t++) {
        if (tab[t].length && stacks(card, tab[t][tab[t].length - 1])) fourth.push([4, s, t]);
      }
    }
    return first.concat(second, third, fourth);
  }

  const seen = new Set();
  const path = [];
  let count = 0, gaveUp = false;
  // Progress: each card home counts one, each face-down card turned up two (it opens play).
  const progress = () => fnd[0] + fnd[1] + fnd[2] + fnd[3] - 2 * (down[0] + down[1] + down[2] + down[3] + down[4] + down[5] + down[6]);
  let bestScore = progress(), best = [];

  function search() {
    if (done()) return true;
    if (++count > nodes) { gaveUp = true; return false; }
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    const p = progress();
    if (p > bestScore || (p === bestScore && best.length && path.length < best.length)) { bestScore = p; best = path.slice(); }
    for (const m of generate()) {
      const kind = m[0];
      let card, oldDown, oldPos, moved;
      if (kind === 0) {
        const col = tab[m[1]];
        card = col.pop(); fnd[card & 3]++;
        oldDown = down[m[1]];
        if (down[m[1]] === col.length && col.length) down[m[1]]--;
        path.push({ from: T[m[1]], count: 1, to: 'f' });
      } else if (kind === 1) {
        card = tal[m[1]]; tal.splice(m[1], 1); fnd[card & 3]++;
        oldPos = pos; pos = m[1];
        path.push({ talon: card, to: 'f' });
      } else if (kind === 2) {
        const col = tab[m[1]];
        moved = col.splice(m[2]);
        for (const c of moved) tab[m[3]].push(c);
        oldDown = down[m[1]];
        if (down[m[1]] === col.length && col.length) down[m[1]]--;
        path.push({ from: T[m[1]], count: moved.length, to: T[m[3]] });
      } else if (kind === 3) {
        card = tal[m[1]]; tal.splice(m[1], 1); tab[m[2]].push(card);
        oldPos = pos; pos = m[1];
        path.push({ talon: card, to: T[m[2]] });
      } else {
        fnd[m[1]]--; card = fnd[m[1]] * 4 + m[1]; tab[m[2]].push(card);
        path.push({ back: card, to: T[m[2]] });
      }
      if (search()) return true;
      path.pop();
      if (kind === 0) { down[m[1]] = oldDown; fnd[card & 3]--; tab[m[1]].push(card); }
      else if (kind === 1) { pos = oldPos; fnd[card & 3]--; tal.splice(m[1], 0, card); }
      else if (kind === 2) { down[m[1]] = oldDown; tab[m[3]].length -= moved.length; for (const c of moved) tab[m[1]].push(c); }
      else if (kind === 3) { pos = oldPos; tab[m[2]].pop(); tal.splice(m[1], 0, card); }
      else { tab[m[2]].pop(); fnd[m[1]]++; }
      if (gaveUp) return false;
    }
    return false;
  }

  const won = search();
  return won ? { moves: path.slice(), nodes: count } : { moves: null, gaveUp, best, nodes: count };
}
