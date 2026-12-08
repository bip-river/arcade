// Backgammon figures for How to play and the guide: the game's own board and checkers,
// moved by the game's own rules. Each move names a checker and a die; a move the rules
// don't allow with that die throws as the figure is built.
//
//   you, them  where each side's checkers are, by that side's own point numbers
//              (24 is where it starts, 1 to 6 its home), such as { 24: 2, 13: 5 }; bar: n
//   crop       'all' (default), 'home' (your home, bottom right), 'right' (the right half)
//              or 'bottom' (the bottom half)
//   script     steps, each { say, ... } with at most one of:
//                dice: [3, 1]              the dice are rolled (who: 'them' for the other side)
//                move: [13, 3]             you move a checker from 13 with the 3 (who: 'them' for theirs);
//                                          a single checker landed on goes to the bar; to: 0 takes one off
//                tap: 13                   a finger taps the top checker there; dots show where it can go
//              and any of: ring, ok, bad: [points] to circle the top checker there (theirs: [points]
//              for the other side's, by their numbers); lit: [points] to mark points; note: 'words';
//              path: true to draw the way round the board

import { geometry, checkerSvg, dieSvg, boardSvg, STYLES } from '../games/backgammonart.js';
import { stepsFor, apply, BAR, OFF } from '../games/backgammonrules.js';

const W = 340, H = 250, g = geometry('wide', W, H), st = STYLES.felt;      // the game's look and layout (backgammon.js)
const CROPS = { all: [0, 0, W, H], home: [W / 2 + 6, H / 2 - 22, W / 2 - 6, H / 2 + 22], right: [W / 2 + 6, 0, W / 2 - 6, H], bottom: [0, H / 2 - 14, W, H / 2 + 14] };
const side = o => { const a = new Array(26).fill(0); for (const k in o || {}) a[k === 'bar' ? BAR : +k] = o[k]; return a; };
const art = mine => checkerSvg(0, 0, g.d, mine, st);

export function bgFig({ you, them, crop = 'all', script, mode = 'play', alt, start, still, stepMs }) {
  const c = [side(you), side(them)], items = {}, steps = [];
  for (let p = 1; p <= 24; p++) if (c[0][p] && c[1][25 - p]) throw new Error('Both sides on point ' + p);
  // Every checker is a piece with a name; stacks[who][point] lists them, bottom first.
  const stacks = [[], []];
  let n = 0;
  for (const who of [0, 1]) for (let p = 0; p <= 25; p++) { stacks[who][p] = []; for (let k = 0; k < c[who][p]; k++) stacks[who][p].push('c' + n++); }
  // A point by the board's numbers (the bottom player's): the other side counts the other way.
  const where = (who, p, k, count) => {
    if (p === BAR) { const q = g.bar(who === 0, k); return [q.x, q.y]; }
    if (p === OFF) return [W + 30, who === 0 ? H - 30 : 30];
    const q = g.checker(who === 0 ? p : 25 - p, k, count);
    return [q.x, q.y];
  };
  const layout = () => {
    const set = {};
    for (const who of [0, 1]) for (let p = 0; p <= 25; p++) stacks[who][p].forEach((k, i) => { set[k] = { at: where(who, p, i, stacks[who][p].length), hide: p === OFF }; });
    return set;
  };
  const first = layout();
  for (const who of [0, 1]) for (let p = 0; p <= 25; p++) for (const k of stacks[who][p]) items[k] = { svg: art(who === 0), r: g.d / 2 + 2, ...first[k] };
  let dice = null, used = [], roller = 0;
  for (const s of script) {
    const who = s.who === 'them' ? 1 : 0, stp = { say: s.say };
    let marks = '', tapAt = null;
    if (s.dice) { dice = s.dice; used = []; roller = who; }
    if (s.move) {
      const [from, die] = s.move, m = stepsFor(c, who, die).find(x => x.from === from);
      if (!m) throw new Error(`${who ? 'They' : 'You'} can't move from ${from} with a ${die}`);
      apply(c, who, m);
      const k = stacks[who][from].pop();
      if (m.hit) { const hitK = stacks[1 - who][25 - m.to].pop(); stacks[1 - who][BAR].push(hitK); }
      stacks[who][m.to].push(k);
      if (dice) { const i = dice.findIndex((v, j) => v === die && !used.includes(j)); if (i >= 0) used.push(i); }
    }
    if (s.tap) {
      const k = stacks[0][s.tap][stacks[0][s.tap].length - 1];
      if (!k) throw new Error('No checker to tap on ' + s.tap);
      tapAt = where(0, s.tap, stacks[0][s.tap].length - 1, stacks[0][s.tap].length);
      stp.ring = [k];
      const left = (dice || []).filter((v, j) => !used.includes(j));
      for (const die of new Set(left)) for (const m of stepsFor(c, 0, die)) if (m.from === s.tap && m.to !== OFF) s.lit = [...(s.lit || []), m.to];
    }
    stp.set = layout();
    const top = (w, pts) => (pts || []).map(p => { const k = stacks[w][p][stacks[w][p].length - 1]; if (!k) throw new Error('No checker on ' + p); return k; });
    stp.ring = [...(stp.ring || []), ...top(0, s.ring)];
    stp.ok = [...top(0, s.ok), ...top(1, s.theirsOk)];
    stp.bad = [...top(0, s.bad), ...top(1, s.theirs)];
    for (const p of s.lit || []) { const q = g.mark(p); marks += `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="5.5" fill="${st.lit}" stroke="#0006" stroke-width="1"/>`; }
    if (dice) dice.forEach((v, i) => { const q = g.dice(roller === 0, i, dice.length); marks += dieSvg(q.x, q.y, g.d * 0.95, v, st, used.includes(i)); });
    if (s.path) {                                               // the way round the board, for the bottom player
      const x1 = g.alongAt(11.4), x0 = g.alongAt(0.5), y0 = H / 2 - 26, y1 = H / 2 + 26;
      marks += `<path d="M${x1} ${y0}H${x0}Q${x0 - 14} ${H / 2} ${x0} ${y1}H${x1 - 8}" fill="none" stroke="${st.lit}" stroke-width="5" stroke-linecap="round" opacity=".9"/>` +
        `<path d="M${x1 - 10} ${y1 - 9}L${x1 + 4} ${y1}L${x1 - 10} ${y1 + 9}Z" fill="${st.lit}"/>`;
    }
    if (s.note) marks += `<text x="${W / 2}" y="${H / 2 + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="#f8f3e4" stroke="#0008" stroke-width="3" paint-order="stroke">${s.note}</text>`;
    stp.marks = marks;
    if (tapAt) stp.tap = tapAt;
    steps.push(stp);
  }
  return { kind: 'scene', mode, alt, start, still, stepMs, view: CROPS[crop], ground: boardSvg(g, st), items, steps, maxW: 320, tapR: g.d / 2 + 1, end: c };
}
