// Mines' strategy guide: principles, and lessons played on small boards.
//
// A lesson is a small board part way through. `mines` is the board row by row ("*" a
// mine), `shown` the same rows as the player sees them ("#" closed, anything else open,
// with the numbers written out so the file can be read). `look` are squares ringed to
// point at (counted from 0, left to right, top to bottom). `answer` are the squares that
// can be proved safe from what is showing, and `how` the kind of reasoning that proves
// it; tests/guides.test.mjs checks both with the app's own reasoning (js/solve/mines.js).

import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. One small board, its numbers worked out from where the mines
// are, so every picture shows what the game would.
const COLS = 5, ROWS = 4, MINES = [4, 15, 19];
function shown(digs) {
  const M = new Set(MINES), open = new Set();
  const near = k => {
    const out = [], x = k % COLS, y = (k / COLS) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if ((dx || dy) && xx >= 0 && xx < COLS && yy >= 0 && yy < ROWS) out.push(yy * COLS + xx);
    }
    return out;
  };
  const count = k => near(k).filter(j => M.has(j)).length;
  const dig = k => { if (open.has(k)) return; open.add(k); if (!M.has(k) && !count(k)) near(k).forEach(dig); };
  digs.forEach(dig);
  return Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => {
    const k = y * COLS + x;
    return !open.has(k) ? '#' : M.has(k) ? '*' : count(k) ? String(count(k)) : '.';
  }).join(''));
}
export const howto = {
  title: 'Mines',
  panels: [
    { head: 'Dig', fig: {
      kind: 'mines', mode: 'play', alt: 'A square is tapped and a patch of the board opens, with numbers along its edge.',
      board: shown([]),
      start: 'Mines hide under some squares.',
      steps: [
        { say: 'Tap a square to dig.', tap: 6 },
        { say: 'Safe squares open. Numbers appear.', board: shown([6]) },
      ] } },
    { head: 'Numbers', fig: {
      kind: 'mines', mode: 'play', alt: 'A 1 touches only one closed square, so that square is a mine.',
      board: shown([6]),
      start: 'A number counts the mines touching it.',
      steps: [
        { say: 'This 1 touches one mine…', why: [10] },
        { say: '…and only one closed square.', why: [10], ring: [15] },
        { say: 'So that square is the mine!', why: [10], must: [15] },
      ] } },
    { head: 'Flag', fig: {
      kind: 'mines', mode: 'play', alt: 'A flag is put on the square that must be a mine.',
      board: shown([6]),
      start: 'Found a mine? Mark it.',
      steps: [
        { say: 'Press and hold to plant a flag.', tap: 15, flag: [15] },
        { say: 'Now you won’t dig there by mistake.', flag: [15] },
      ] } },
    { head: 'Don’t dig mines', fig: {
      kind: 'mines', mode: 'play', alt: 'A mine is dug up and the game ends.',
      board: shown([6]),
      start: 'Dig only where you’re sure.',
      steps: [
        { say: 'Dig a mine…', tap: 4, flag: [15] },
        { say: '…and the game is over.', board: shown([6, 4]), flag: [15] },
      ] } },
    { head: 'Win', fig: {
      kind: 'mines', mode: 'play', alt: 'The last safe squares are opened and only the mines are left.',
      board: shown([6]),
      start: 'Open every safe square to win.',
      steps: [
        { say: 'This one is safe…', tap: 14, board: shown([6, 14]), flag: [15] },
        { say: '…and this one.', tap: 9, board: shown([6, 14, 9]), flag: [15, 19] },
        { say: 'Only mines are left. You win!', board: shown([6, 14, 9]), flag: [4, 15, 19] },
      ] } },
  ],
  fine: 'You can also switch the toolbar to Flag and tap. With a mouse, right-click to flag.\nTap a number whose mines are all flagged to open the squares around it.\nYour first dig is always safe, and you never need to guess. Hint rings a square you can work out.',
};

// The lessons, played on real positions; each level lists its own.
const LESSONS = [
    {
      title: 'No room, then full',
      mines: ['*.....', '..*...', '...*..', '*.....', '......', '*.....'],
      shown: ['###1..', '###21.', '####1.', '#1111.', '#2....', '#1....'],
      look: [16, 20],
      how: 'number',
      answer: [13, 14],
      ask: 'Two 1s are ringed. The upper one touches a single closed square. Decide what that makes it, then look at the lower 1 and dig a square that must be safe.',
      right: 'Right! The upper 1 has only one closed square beside it, so that square is its mine. The same square is the lower 1’s one mine, so everything else beside the lower 1 is clear.',
      mine: 'That square hides a mine. It’s the only closed square beside the upper 1, so it has to be. Try again: which squares does that clear beside the lower 1?',
    },
    {
      title: 'Two numbers side by side',
      mines: ['*.....', '......', '......', '.*..*.', '.**.*.', '......'],
      shown: ['#1....', '#1....', '#11111', '######', '######', '######'],
      look: [1, 7],
      how: 'pair',
      answer: [12],
      ask: 'Two 1s are ringed. The top one touches two closed squares, and one of them is a mine. The 1 below it touches those same two and one more. Dig the square that must be safe.',
      right: 'Right! The top 1 puts one mine in its two squares. Those two are also beside the second 1, so its one mine is already there, and its third square must be clear.',
      mine: 'That square hides a mine. The top 1 says one of its two squares is mined, but not which. Try again: look for the square the second 1 rules out.',
    },
    {
      title: 'Count the mines',
      mines: ['.....', '....*', '.....', '**...', '.*...'],
      shown: ['...11', '...1#', '22111', '##2..', '##2..'],
      look: [],
      how: 'count',
      answer: [20],
      ask: 'This board has 4 mines, as the count above says. Work out where the numbers put them, then dig the square that’s left over.',
      right: 'Right! The 1s at the top need their one closed square. The 2s on the left need both squares beside them, and the lower 2 needs the one below as well. That’s all four mines, so the corner, which touches no number, must be clear.',
      mine: 'That square hides a mine. Try again: place the mines the numbers demand, count them, and see which closed square is left.',
    },
  ];

// Three levels (Jack, 2026-12-09); the three lessons are the puzzles.
export const guide = {
  game: 'mines',
  title: 'Playing Mines well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Start with the numbers that have no room.', text: 'If a number touches exactly that many closed squares, every one of them is a mine.', fig: {
      kind: 'mines', mode: 'still', alt: 'A 1 with only one closed square beside it. That square is marked as a mine.',
      board: shown([6]),
      steps: [{ say: 'This 1 touches just one closed square. That’s its mine.', why: [10], must: [15] }] } },
    { head: 'Then the numbers that are full.', text: 'If a number already touches that many mines, every other square around it is safe.', fig: {
      kind: 'mines', mode: 'still', alt: 'A 1 with a flag beside it. Its other closed square is marked safe.',
      board: shown([6]),
      steps: [{ say: 'This 1 already has its flag. Its other square is safe.', why: [18], flag: [19], safe: [14] }] } },
    { head: 'Flag only what you’ve proved.', text: 'A flag on a guess will mislead you later, and tapping a number opens squares based on its flags.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Never guess.', text: 'Every board here can be finished by reasoning, and Hint rings a square you can work out.' },
    { head: 'Compare two numbers side by side.', text: 'What one number says about the squares they share limits what the other can have in the squares it doesn’t share.', fig: {
      kind: 'mines', mode: 'steps', alt: 'A row of numbers 1, 2, 2, 1 below four closed squares',
      board: ['####', '1221', '....'],
      start: 'Four closed squares above a row of numbers. Tap Next.',
      steps: [
        { say: 'Look at the <b>1</b> and the <b>2</b> beside it.', why: [4, 5] },
        { say: 'The 2 has two mines in three squares, and the 1 takes one of the first two. So the square only the 2 can see is a mine.', why: [4, 5], must: [2] },
        { say: 'The 1 on the right has found its mine, so the square beside it is safe.', why: [7], flag: [2], safe: [3] },
        { say: 'That 2 now has its mines: the square left of the first one is a mine too.', why: [6], flag: [1, 2], safe: [3] },
        { say: 'And the 1 on the left has its mine, so its other square is safe as well.', why: [4], flag: [1, 2], safe: [0, 3] },
      ],
    } },
    ], puzzles: [LESSONS[0], LESSONS[1]] },
    { name: 'Advanced', tips: [
    { head: 'Learn the 1-2-1.', text: 'Numbers 1, 2, 1 in a row along closed squares: the mines are right next to the 1s. The square next to the 2 is safe.', fig: {
      kind: 'mines', mode: 'still', alt: 'Numbers 1, 2, 1 under three closed squares. The outer two are mines, the middle one is safe.',
      board: ['###', '121', '...'],
      steps: [{ say: 'Mines by both 1s. By the 2 is safe.', why: [3, 4, 5], must: [0, 2], safe: [1] }] } },
    { head: 'Near the end, count.', text: 'The status line shows how many mines are left. When the numbers account for all of them, every other closed square is safe.'},
    ], puzzles: [LESSONS[2]] },
  ]),
  fine: 'Lessons don’t count in your statistics. Lessons and hints use the same reasoning to check each answer.',
};
