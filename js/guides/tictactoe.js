// Tic-tac-toe: How to play and the strategy guide, taught mostly in pictures drawn in the
// game's own chalk. Every principle is what a search of the whole game bears out
// (tests/tictactoe.test.mjs checks the ones that name a move; tests/guides.test.mjs checks
// that each picture's lines are real).

import { winner } from '../solve/tictactoe.js';
import { withPuzzles } from './puzzlerun.js';
import { strokes, center, CHALK, GRID } from '../games/tictactoeart.js';

// Squares by name: t top, b bottom, l left, r right, c center.
const CELLS = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
const cell = n => { const i = CELLS.indexOf(n); if (i < 0) throw new Error('No square ' + n); return i; };
const names = t => (t ? t.trim().split(/\s+/).map(cell) : []);
const SLATE = 'radial-gradient(120% 90% at 50% 20%, #343d44 0%, #2c343a 55%, #252c31 100%)';
const mark = (m, i) => `<g class="ttt-mark ttt-${m.toLowerCase()}" filter="url(#ttt-chalk)">${strokes(m, i).map(d => `<path d="${d}" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
const line = (a, c, m, faint) => {
  const [x1, y1] = center(a), [x2, y2] = center(c);
  const dx = Math.sign(x2 - x1) * 34, dy = Math.sign(y2 - y1) * 34;
  return `<path class="ttt-line ttt-${m.toLowerCase()}" filter="url(#ttt-chalk)" fill="none" stroke-linecap="round"${faint ? ' stroke-dasharray="4 14" opacity=".7"' : ''} d="M${x1 - dx} ${y1 - dy}Q${(x1 + x2) / 2 + dy * 0.12} ${(y1 + y2) / 2 - dx * 0.12} ${x2 + dx} ${y2 + dy}"/>`;
};
const spot = i => { const [x, y] = center(i); return `<circle class="ttt-hint" cx="${x}" cy="${y}" r="38" fill="none"/>`; };
const label = (i, text) => { const [x, y] = center(i); return `<text x="${x}" y="${y + 17}" text-anchor="middle" font-size="50" fill="#f0d67a" font-family="inherit">${text}</text>`; };

//   x, o     squares already marked at the start, such as 'tl c'
//   script   steps { say, put: 'X c' (a finger taps, the mark appears), reset: { x, o },
//            spot: 'tr' (a dashed circle), lines: 'tl c br' (squares of a line, three at a
//            time, drawn faint unless the line is won), text: { c: '4' } }
export function tttFig({ x = '', o = '', script, mode = 'play', alt, start, still }) {
  const items = {}, steps = [];
  for (let i = 0; i < 9; i++) for (const m of 'XO') items[m + i] = { svg: mark(m, i), at: [0, 0], hide: true, r: 0 };
  let b = new Array(9).fill(null);
  const setBoard = (xs, os, set) => {
    for (let i = 0; i < 9; i++) for (const m of 'XO') set[m + i] = { hide: true };
    b = new Array(9).fill(null);
    for (const i of names(xs)) { b[i] = 'X'; set['X' + i] = { hide: false }; }
    for (const i of names(os)) { if (b[i]) throw new Error('Two marks on one square'); b[i] = 'O'; set['O' + i] = { hide: false }; }
  };
  const first = {};
  setBoard(x, o, first);
  for (const k in first) items[k].hide = first[k].hide;
  for (const s of script) {
    const st = { say: s.say, set: {} };
    if (s.reset) setBoard(s.reset.x || '', s.reset.o || '', st.set);
    if (s.put) {
      const [m, n] = s.put.split(' '), i = cell(n);
      if (b[i]) throw new Error(`Square ${n} is taken`);
      b[i] = m;
      st.set[m + i] = { hide: false };
      st.tap = center(i);
    }
    let marks = names(s.spot).map(spot).join('');
    const ls = names(s.lines);
    for (let k = 0; k < ls.length; k += 3) {
      const [a, m2, c] = ls.slice(k, k + 3), w = winner(b);
      const won = w && w.line.join() === [a, m2, c].sort((p, q) => p - q).join();
      marks += line(a, c, b[a] || b[m2] || b[c] || 'X', !won);
    }
    for (const [n, t] of Object.entries(s.text || {})) marks += label(cell(n), t);
    st.marks = marks;
    steps.push(st);
  }
  return { kind: 'scene', mode, alt, start, still, view: [-10, -10, 320, 320], ground: CHALK + GRID, bg: SLATE, items, steps, maxW: 230, tapR: 30, end: b };
}

export const howto = {
  title: 'Tic-tac-toe',
  panels: [
    { head: 'Take turns', fig: tttFig({
      alt: 'X marks the center, then O marks a corner, then X again.', start: 'X goes first.',
      script: [
        { put: 'X c', say: 'X goes first. Tap a square.' },
        { put: 'O tl', say: 'Then O.' },
        { put: 'X r', say: 'Take turns.' },
      ],
    }) },
    { head: 'Three in a row', fig: tttFig({
      x: 'tl c', o: 'tr t', alt: 'X makes three in a row, corner to corner, and wins.', start: 'Get three in a row to win.',
      script: [
        { put: 'X br', say: 'Get three in a row to win.' },
        { lines: 'tl c br', say: 'Three in a row wins!' },
        { reset: { x: 'l c r', o: 'tl br' }, lines: 'l c r', say: 'Across,' },
        { reset: { x: 't c b', o: 'tl br' }, lines: 't c b', say: 'down,' },
        { reset: { x: 'tr c bl', o: 'tl br' }, lines: 'tr c bl', say: 'or corner to corner.' },
      ],
    }) },
    { head: 'Tie', fig: tttFig({
      x: 'tl tr l b', o: 't c r bl', alt: 'The board fills up with no three in a row: a tie.', start: 'One square left.',
      script: [
        { put: 'X br', say: 'Full, and no line? It’s a tie.' },
      ],
    }) },
  ],
  fine: 'Play the computer on Easy, Medium or Hard, or a friend on this phone.\nHint marks a good square and says why. Hard never loses, so a tie with it is the best result.',
};

// Two levels (Jack, 2026-12-09: two to four by game, Claude decides). Tic-tac-toe has no
// third: past forks and their answers, good play from both sides always ties.
const beginner = [
    { head: 'Win first.', text: 'If you can finish a line, do it, even if they could too.', fig: tttFig({
      x: 'tl t', o: 'c l', alt: 'X and O both have two in a row. X finishes its line and wins.', start: 'You’re X. You both have two in a row.',
      script: [
        { spot: 'tr r', say: 'You both have two in a row.' },
        { put: 'X tr', say: 'Win first!' },
        { lines: 'tl t tr', say: 'Win first!' },
      ],
    }) },
    { head: 'Then block.', text: 'If they have two in a row, take the third square now.', fig: tttFig({
      x: 'tl r', o: 'c t', alt: 'O has two in a row down the middle. X takes the bottom square to block it.', start: 'You’re X. O has two in a row.',
      script: [
        { lines: 't c b', say: 'O has two in a row.' },
        { put: 'X b', say: 'Block it!' },
      ],
    }) },
    { head: 'Start in a corner or the center.', text: 'They’re on more lines than the edges.', fig: tttFig({
      mode: 'still', alt: 'How many lines each square is on: the center 4, each corner 3, each edge 2.',
      script: [{ text: { c: '4', tl: '3', tr: '3', bl: '3', br: '3', t: '2', l: '2', r: '2', b: '2' }, say: 'How many lines each square is on.' }],
    }) },
];
const intermediate = [
    { head: 'Make two lines at once.', text: 'They can block only one of them.', fig: tttFig({
      x: 'tl br', o: 'c tr', alt: 'X takes the bottom-left corner and has two lines to finish. O blocks one, X finishes the other.', start: 'You’re X. Where’s the best square?',
      script: [
        { put: 'X bl', say: 'This square makes two lines.' },
        { lines: 'tl l bl bl b br', say: 'Two ways to win!' },
        { put: 'O l', lines: 'bl b br', say: 'They can block only one.' },
        { put: 'X b', lines: 'bl b br', say: 'You win!' },
      ],
    }) },
    { head: 'Answer a corner with the center.', text: 'Every other answer loses to good play.', fig: tttFig({
      alt: 'X takes a corner, and O answers in the center.', start: 'They start in a corner…',
      script: [
        { put: 'X tl', say: 'They start in a corner…' },
        { put: 'O c', say: '…so you take the center.' },
      ],
    }) },
    { head: 'Watch for opposite corners.', text: 'If you have the center and they have two opposite corners, take an edge.', fig: tttFig({
      x: 'tl br', o: 'c', alt: 'X holds two opposite corners. O takes an edge, not a corner.', start: 'You’re O. They have opposite corners.',
      script: [
        { spot: 'tr bl', say: 'A corner here lets them make two lines.' },
        { put: 'O t', say: 'Take an edge instead.' },
      ],
    }) },
    { head: 'Going first? Take a corner.', text: 'Only the center answer holds the tie, so it sets the most traps.', fig: tttFig({
      x: 'tl', alt: 'X has a corner. Only O in the center holds the tie; every other square loses.', mode: 'still',
      script: [{ spot: 'c', say: 'Only this answer holds the tie.' }],
    }) },
    { head: 'Going second? Play for the tie.', text: 'Block their lines, and take a win if they slip.', fig: tttFig({
      x: 'tl tr l b br', o: 't c r bl', alt: 'A full board with no three in a row.', mode: 'still',
      script: [{ say: 'A tie is a good result.' }],
    }) },
];

// Puzzles: marks already on the board (the side to move is yours), and the line of moves
// in turn (any of '|' is right). tests/tictactoe.test.mjs checks each against the full game.
const puzzles = [
  { title: 'Make two lines', x: 'tl tr', o: 't br', line: ['bl', 'c', 'l'],
    ask: 'You’re X. Find the square that makes two lines.', right: 'Yes! They could block only one.', wrong: 'Not this one. Look for a square on two of your open lines.' },
  { title: 'Stop the trap', x: 'tl br', o: 'c', line: ['t|l|r|b'],
    ask: 'You’re O. They have opposite corners. Where now?', right: 'Yes! An edge makes them block you, and the trap is gone.', wrong: 'Not this one. A corner here lets them make two lines.' },
];

export const guide = {
  game: 'tictactoe',
  title: 'Playing Tic-tac-toe well',
  ...withPuzzles([
    { name: 'Beginner', tips: beginner },
    { name: 'Intermediate', tips: intermediate, puzzles },
  ]),
  fine: 'With good play from both sides every game is a tie. Hard never loses. Easy often misses a line about to be finished, and Medium never misses one but doesn’t plan ahead every time.',
};
