// A made-up Dominoes match, as the game would report it to the music (round 1 drafts).
// Seat 0 is you (played by the Hard computer, thinking a human while), seat 1 the computer.
// Returns [seconds since the last event, name, options, progress] rows.
import { newMatch, deal, legal, choose, apply, ends } from '../../../js/games/dominoesrules.js';

export function progress(G) {
  const inHand = Math.max(0, Math.min(1, 1 - Math.min(G.hands[0].length, G.hands[1].length) / 7));
  return Math.max(0, Math.min(1, Math.max(...G.scores) / G.target * 0.8 + inHand * 0.2));
}
// what a played tile reports: who played it, the number it joins on (a) and the one it leaves open (b)
export function report(G, move, p) {
  const e = G.line.length ? ends(G) : null, [x, y] = move.tile;
  let a = x, b = y, first = !e;
  if (e) { const end = move.side === 'L' ? e[0] : e[1]; a = end; b = x === end ? y : x; if (x === end && y === end) b = end; }
  return { who: p, a, b, double: x === y, first, pan: first ? 0 : move.side === 'L' ? -0.6 : 0.6 };
}

export function simulate({ seed = 7, target = 50, think = [1.2, 3.2], fast = false, from = 0, want = null, maxHands = 12 } = {}) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = newMatch({ variant: 'draw', target, seed });
  const rows = [[0, 'deal', {}, progress(G)]];
  let hands = 0, gap = 1;
  const push = (g, name, o) => rows.push([g, name, o, progress(G)]);
  for (let guard = 0; guard < 5000; guard++) {
    const p = G.turn, ms = legal(G), human = p === 0;
    const move = human ? choose(G, 'hard', rnd, 30) : choose(G, 'medium', rnd);
    let g = human ? (fast ? 0.35 + rnd() * 0.35 : think[0] + rnd() * think[1]) : (move.type === 'draw' ? 0.62 : 1.0);
    if (human && move.type === 'draw') g = fast ? 0.4 : 0.7 + rnd() * 0.5;
    if (human && ms.length === 1 && move.type === 'play' && !fast) g *= 0.6;
    g += gap; gap = 0;
    const o = move.type === 'play' ? report(G, move, p) : { who: p };
    const ev = apply(G, move);
    if (ev.type === 'play') push(g, 'domino', { ...o, left: G.hands[p].length, out: !!(ev.over && !ev.over.blocked) });
    else push(g, ev.type === 'draw' ? 'draw' : 'pass', o);
    if (G.over) {
      hands++;
      const you = G.over.winner === 0;
      if (G.won != null || hands >= maxHands) { push(0.3, G.won === 0 ? 'win' : 'over', { delay: 0 }); break; }
      push(0.3, 'hand', { won: you, blocked: G.over.blocked });
      deal(G);
      push(fast ? 2.5 : 4.0, 'deal', {});
      gap = G.turn === 1 ? 0 : 0.4;
    }
  }
  const out = { rows, scores: G.scores.slice(), won: G.won, hands };
  if (from) {       // only the last hand(s): from the n-th deal from the end
    const deals = rows.map((r, i) => (r[1] === 'deal' ? i : -1)).filter(i => i >= 0);
    out.rows = rows.slice(deals[Math.max(0, deals.length - from)]); out.rows[0] = [0, 'deal', {}, out.rows[0][3]];
  }
  out.seconds = out.rows.reduce((a, r) => a + r[0], 0);
  return out;
}
