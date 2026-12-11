// Sudoku's How to play and strategy guide. Every picture is a real position from the
// puzzle bank, and each step shown is one the solver in js/solve/sudoku.js takes there
// (tests/sudoku.test.mjs checks), so the pictures can't teach a wrong move.

import { sdFig } from './sudokufig.js';
import { withPuzzles } from './puzzlerun.js';
import { parse, candidates, digitsOf, UNITS, PEERS, boxOf, rowOf, colOf } from '../solve/sudoku.js';

// The positions (from Easy 1, Easy 78, Medium 1, Medium 2 and Expert 13 in the bank).
export const POS = {
  last: '326..78945942..716178496325.61..45329.5.2.4.12436..97.....652...12..96..65.3....7',
  hatch: '3.6..7.945.42..71.1.849.....61..45329.5.2.4.12436..97.....652...12..96..65.3....7',
  sees: '735162849816.3.725429.5.361.6..15.9..41.2.57..5.34....573...9.21842936576925...3.',
  pointing: '4815....9736192845952.8.31.3658.7.918.93.15..1..965.38..3..9684.986..1..6....895.',
  pair: '...8..941.....98.39...4.65.5..7.6139..39145...193.5..4.96.3...53.25.....15...73..',
  xwing: '6597..2818.2..675..1782596.92.36.57878..59.32..5278.49.986.732527.58.4965....2817',
};

const notesOf = (text, squares) => {
  const c = candidates(parse(text));
  return Object.fromEntries(squares.map(i => [i, digitsOf(c[i])]));
};

// Cross-hatching: lines from each d outside the box, along its row or column, across the box.
function hatchLines(text, box, d) {
  const g = parse(text), cells = UNITS[18 + box], rows = new Set(cells.map(rowOf)), cols = new Set(cells.map(colOf));
  const lines = [];
  g.forEach((v, i) => {
    if (v !== d || boxOf(i) === box) return;
    if (rows.has(rowOf(i))) { const r = rowOf(i), ends = [...cols]; lines.push([i, r * 9 + (colOf(i) < ends[0] ? ends[2] : ends[0])]); }
    if (cols.has(colOf(i))) { const c = colOf(i), ends = [...rows]; lines.push([i, (rowOf(i) < ends[0] ? ends[2] : ends[0]) * 9 + c]); }
  });
  return lines;
}

const COL6 = UNITS[9 + 6], BOX0 = UNITS[18];
const TIDY = [57, 59, 61, 76, 77];

const lastFig = mode => sdFig({
  g: POS.last, mode,
  alt: 'Column seven holds eight digits. The empty square at its foot takes the missing 1.',
  start: 'Every row, column and box holds 1 to 9.',
  script: [
    { say: 'This box has 1 to 9, once each.', shade: BOX0 },
    { say: 'This column is missing one digit.', shade: COL6 },
    { say: 'Only 1 is left. Fill it in!', shade: COL6, put: [78, 1] },
  ],
});

const hatchFig = mode => sdFig({
  g: POS.hatch, mode,
  alt: 'Lines run from each 7 outside the top-left box through it. They cover every empty square but one, and the 7 goes there.',
  start: 'Where does 7 go in this box?',
  script: [
    { say: 'Where does 7 go in this box?', shade: BOX0 },
    { say: 'Each 7 rules out its row and column.', shade: BOX0, lines: hatchLines(POS.hatch, 0, 7) },
    { say: 'One square is left. It’s a 7!', shade: BOX0, lines: hatchLines(POS.hatch, 0, 7), put: [19, 7] },
  ],
});

// How to play, in pictures.
export const howto = {
  title: 'Sudoku',
  panels: [
    { head: 'Fill the grid', fig: lastFig('play') },
    { head: 'Tap, then pick', fig: sdFig({
      g: POS.hatch,
      alt: 'A square is picked, then a 7 is placed in it.',
      start: 'Tap a square, then a digit below.',
      script: [
        { say: 'Tap a square.', shade: [19] },
        { say: 'Then tap a digit. In it goes.', shade: [19], put: [19, 7] },
        { say: 'Tap the same digit again to take it out.', shade: [19] },
      ] }) },
    { head: 'Notes', fig: sdFig({
      g: POS.sees,
      alt: 'Small notes show the digits each empty square could hold. When 8 is placed, the 8s in nearby notes are crossed out.',
      start: 'Switch to Notes to write small digits.',
      script: [
        { say: 'Notes show what could go here.', notes: notesOf(POS.sees, TIDY) },
        { say: 'Place an 8, and nearby 8s go.', notes: notesOf(POS.sees, TIDY), put: [58, 8], strike: TIDY.map(i => [i, 8]) },
      ] }) },
    { head: 'Clashes', fig: sdFig({
      g: POS.last.slice(0, 27) + '5' + POS.last.slice(28), mode: 'still',
      alt: 'Two 5s in the same row are drawn in red.',
      script: [{ say: 'Two 5s in a row turn red.', red: [27, 33], ring: [27, 33] }] }) },
  ],
  fine: 'Every puzzle has one answer and never needs a guess.\nLevels go by the hardest step a puzzle needs: Easy needs only singles, Medium pointing and pairs, Hard hidden pairs and triples, Expert wings and fish.\nHint shows the next digit you can be sure of and says why. Tap Place it to put it in. If a digit is wrong, Hint points to it first.',
};

const P = POS.pointing, PAIR = POS.pair, X = POS.xwing;

export const guide = {
  game: 'sudoku',
  title: 'Playing Sudoku well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
      { head: 'Look for a group with one gap.', text: 'A row, column or box with eight digits needs just the ninth.', fig: lastFig('still') },
      { head: 'Cross-hatch a box.', text: 'Follow one digit’s rows and columns through a box: where no line reaches, it goes.', fig: hatchFig('play') },
      { head: 'Count what a square sees.', text: 'If eight different digits share a row, column or box with a square, the ninth goes there.', fig: sdFig({
        g: POS.sees, mode: 'play',
        alt: 'The square’s row, column and box hold every digit but 8, so 8 goes there.',
        start: 'What can go in this square?',
        script: [
          { say: 'This square sees eight digits.', shade: PEERS[58], ring: [58] },
          { say: 'Only 8 is missing. It goes here!', shade: PEERS[58], put: [58, 8] },
        ] }) },
      { head: 'Go through the digits, 1 to 9.', text: 'Cross-hatch every box for one digit, then the next, so nothing is missed.' },
    ] },
    { name: 'Intermediate', tips: [
      { head: 'Write notes when the easy digits run out.', text: 'Fill notes writes them all at once, and they tidy themselves as you go.' },
      { head: 'Pointing: a box rules out a line.', text: 'If a digit fits only in one line of a box, it can’t go anywhere else in that line.', fig: sdFig({
        g: P, mode: 'steps',
        alt: 'In the middle-left box, 2 fits only in two squares of the second column, so the 2s lower in that column are crossed out.',
        start: 'Where can 2 go in this box?',
        script: [
          { say: 'In this box, 2 fits only here.', notes: notesOf(P, [37, 46, 55, 73]), shade: UNITS[21], ring: [37, 46] },
          { say: 'So no other 2 in that column.', notes: notesOf(P, [37, 46, 55, 73]), shade: UNITS[10], ring: [37, 46], strike: [[55, 2], [73, 2]] },
        ] }) },
      { head: 'A pair in two squares locks them.', text: 'Two squares in a group that can hold only the same two digits take those digits from the rest of it.', fig: sdFig({
        g: PAIR, mode: 'steps',
        alt: 'Two squares in the third column can hold only 4 and 8, so 4 and 8 are crossed out of the column’s other notes.',
        start: 'Look at the notes in this column.',
        script: [
          { say: 'These two hold only 4 and 8.', notes: notesOf(PAIR, [11, 20, 29, 74]), shade: UNITS[11], ring: [29, 74] },
          { say: 'So 4 and 8 go nowhere else here.', notes: notesOf(PAIR, [11, 20, 29, 74]), shade: UNITS[11], ring: [29, 74], strike: [[11, 4], [20, 8]] },
        ] }) },
      { head: 'Box and line works the other way too.', text: 'If a digit fits in a row only inside one box, it can’t go elsewhere in that box.' },
    ] },
    { name: 'Advanced', tips: [
      { head: 'Hidden pairs hide among the notes.', text: 'Two digits that fit in only the same two squares of a group fill them. Cross out every other note there.' },
      { head: 'X-wing: two lines that line up.', text: 'If a digit fits in just two squares in each of two rows, and they share columns, it’s in those squares. It can’t go elsewhere in those columns.', fig: sdFig({
        g: X, mode: 'steps',
        alt: 'In two rows, 1 fits only in the same two columns, forming a rectangle. So 1 is crossed out of the rest of those columns.',
        start: 'Find the 1s in these two rows.',
        script: [
          { say: 'In these rows, 1 fits only here.', notes: notesOf(X, [29, 32, 38, 65, 68]), shade: [...UNITS[3], ...UNITS[7]], ring: [29, 32, 65, 68] },
          { say: 'So no other 1 in these columns.', notes: notesOf(X, [29, 32, 38, 65, 68]), shade: [...UNITS[11], ...UNITS[14]], ring: [29, 32, 65, 68], strike: [[38, 1]] },
        ] }) },
      { head: 'Y-wing: three squares of two notes each.', text: 'A square holding only X or Y sees one with X or Z and one with Y or Z. One of those two is Z, so any square seeing both can’t be.' },
      { head: 'Stuck? Ask Hint what it would do.', text: 'It names the step it uses, so you can look for the same pattern next time.' },
    ] },
  ]),
  fine: 'Every puzzle has exactly one answer, and the solver behind Hint finishes each one with the steps in this guide, so you never need to guess. The levels go by the hardest step a puzzle needs.',
};
