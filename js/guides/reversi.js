// Reversi: How to play and the strategy guide, taught mostly in pictures on small boards
// drawn in the game's own look. tests/reversi.test.mjs checks that every picture's turned
// discs are what the game's own rules turn.

import { withPuzzles } from './puzzlerun.js';
import { LOOKS, LOOK, discG } from '../games/reversiart.js';
import { flipsFor } from '../solve/reversi.js';

const L = LOOKS[LOOK];
const [A, B] = L.sides;                  // the names of the two sides, as the game says them

// A board drawn from rows of text: 'A' a disc of the side that moves first, 'B' the other,
// '.' empty. Steps: { say, put: [row, col, 'A' | 'B'] (a finger taps; the disc lands and
// the discs it traps turn, as the rules say), dot: [[row, col]] (dots), ring: [[row, col]],
// set: 'rows' (the whole board as written) }.
export function rvFig({ rows, steps, mode = 'play', alt, start, still, maxW = 230 }) {
  const n = rows.length, cell = 90 / n, at = (r, c) => [5 + (c + 0.5) * cell, 5 + (r + 0.5) * cell];
  let lines = '';
  for (let k = 1; k < n; k++) lines += `M${5 + k * cell} 5V95M5 ${5 + k * cell}H95`;
  const ground = `<rect x="1.5" y="1.5" width="97" height="97" rx="2" fill="${L.frame}"/><rect x="5" y="5" width="90" height="90" fill="${L.board}"/>` +
    `<path d="${lines}" stroke="${L.line}" stroke-width=".5" opacity=".8"/>`;
  const read = rs => rs.map(r => [...r].map(ch => (ch === 'A' ? 1 : ch === 'B' ? -1 : 0))).flat();
  const face = v => discG(v > 0 ? 'a' : 'b', cell * 0.4);
  let b = read(rows);
  const items = {};
  for (let sq = 0; sq < n * n; sq++) items['d' + sq] = { svg: face(b[sq] || 1), at: at((sq / n) | 0, sq % n), r: cell * 0.46, hide: !b[sq] };
  const out = [];
  for (const s of steps) {
    const st = { say: s.say, set: {}, ring: [] };
    if (s.set) {
      b = read(s.set);
      b.forEach((v, sq) => { st.set['d' + sq] = v ? { hide: false, svg: face(v) } : { hide: true }; });
    }
    if (s.put) {
      const [r, c, who] = s.put, side = who === 'A' ? 1 : -1, sq = r * n + c;
      const f = flipsFor(b, n, sq, side);
      if (!f.length) throw new Error(`Reversi picture: ${who} can't play at ${r},${c}`);
      b[sq] = side;
      for (const x of f) b[x] = side;
      st.set['d' + sq] = { hide: false, svg: face(side) };
      for (const x of f) st.set['d' + x] = { svg: face(side) };
      st.tap = at(r, c);
      st.turned = f.length;
    }
    let marks = '';
    for (const [r, c] of s.dot || []) { const [x, y] = at(r, c); marks += `<circle cx="${x}" cy="${y}" r="${cell * 0.1}" fill="${L.star}" opacity=".8"/>`; }
    for (const [r, c] of s.ring || []) { const [x, y] = at(r, c); marks += `<circle cx="${x}" cy="${y}" r="${cell * 0.46}" fill="none" stroke="${L.star}" stroke-width="1.4" stroke-dasharray="2.5 2"/>`; }
    st.marks = marks;
    out.push(st);
  }
  return { kind: 'scene', mode, alt, start, still, maxW, tapR: cell * 0.42, view: [0, 0, 100, 100], ground, items, steps: out, end: b };
}

export const howto = {
  title: 'Reversi',
  panels: [
    { head: 'Trap to turn', fig: rvFig({
      alt: `${A} places a disc so a ${B} disc lies between two ${A} discs. The ${B} disc turns over.`,
      rows: ['.....', '.....', '.AB..', '.....', '.....'],
      start: `${A} goes first.`,
      steps: [
        { say: `Trap the other side’s discs in a line…`, dot: [[2, 3]] },
        { say: '…and they turn to your color!', put: [2, 3, 'A'] },
      ] }) },
    { head: 'Every way at once', fig: rvFig({
      alt: `${B} places one disc that traps ${A} discs across, down and corner to corner. All of them turn.`,
      rows: ['B.B..', '.AA..', 'BA...', '.....', '.....'],
      start: 'Lines go across, down and corner to corner.',
      steps: [
        { say: 'One disc can trap in several lines.', ring: [[2, 2]] },
        { say: 'Every trapped line turns!', put: [2, 2, 'B'] },
      ] }) },
    { head: 'Pass', fig: rvFig({
      mode: 'still', alt: `${B} has no square that traps anything, so ${A} goes again.`,
      rows: ['AAAAA', 'AAAAA', 'AAAAA', 'AAAB.', 'AAA..'],
      steps: [{ say: 'No square turns a disc? Then you pass.', ring: [[3, 3]] }] }) },
    { head: 'Win', fig: rvFig({
      mode: 'still', alt: `A full board. ${A} has more discs than ${B}.`,
      rows: ['AAAAB', 'ABBAB', 'AABBB', 'AAABB', 'AAAAA'],
      steps: [{ say: 'When no one can move, most discs wins.' }] }) },
  ],
  fine: 'Every move has to turn at least one disc. The dots show where you can play.\nIf neither side can move, the game ends, even with empty squares left.\nHint shows a good square and says why. Near the end it sees every move to the last square.',
};

const MID = ['......', '......', '..AB..', '..BA..', '......', '......'];

// Three levels (Jack, 2026-12-09). No puzzles yet.
export const guide = {
  game: 'reversi',
  title: 'Playing Reversi well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Corners can never be turned.', text: 'Nothing can trap a disc in a corner, so take one when you can.', fig: rvFig({
        mode: 'still', alt: 'A disc in the corner, with no square beyond it in any direction.',
        rows: ['A.....', '......', '..AB..', '..BA..', '......', '......'],
        steps: [{ say: 'Nothing lies beyond a corner to trap it.', ring: [[0, 0]] }] }) },
      { head: 'Stay off the squares next to an empty corner.', text: 'A disc there often lets the other side into the corner.', fig: rvFig({
        mode: 'play', alt: `${A} plays next to an empty corner. ${B} then takes the corner.`,
        rows: ['......', '......', '..BA..', '..BA..', '....B.', '......'],
        start: 'The corner is empty.',
        steps: [
          { say: `${A} plays next to it…`, put: [1, 1, 'A'] },
          { say: `…and ${B} takes the corner!`, put: [0, 0, 'B'] },
        ] }) },
      { head: 'More discs now isn’t better.', text: 'Turning many discs early gives the other side more to trap, and only the final count matters.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Count the moves, not the discs.', text: 'Leave the other side few choices, so they have to give you something.' },
      { head: 'Turn discs in the middle.', text: 'Discs beside empty squares give the other side places to play, so turn discs on the inside.', fig: rvFig({
        mode: 'still', alt: 'A move that turns one disc in the middle, surrounded by other discs.',
        rows: MID,
        steps: [{ say: 'Early on, quiet moves in the middle are best.', dot: [[2, 4], [4, 2], [1, 3], [3, 1]] }] }) },
      { head: 'Take edges with care.', text: 'An edge disc can still be trapped along the edge until it reaches your corner.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Build out from your corners.', text: 'Discs in a filled line from your corner can’t be turned either. These safe discs decide close games.' },
      { head: 'Make them pass.', text: 'If the other side has no move, you play twice in a row. Leaving them only bad squares is nearly as good.' },
      { head: 'Aim for the last move in each gap.', text: 'Near the end, the board splits into small empty areas. Playing last in an area means nothing you take there can be taken back.' },
      { head: 'Near the end, count it out.', text: 'With a dozen squares left, Hint sees every move to the end and tells you the exact result of best play.' },
    ] },
  ]),
  fine: 'Hint looks several moves ahead, and with twelve or fewer squares left it sees to the end. It says why in plain words when it can.',
};
