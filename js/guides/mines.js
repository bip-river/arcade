// Mines' strategy guide: principles, and lessons played on small boards.
//
// A lesson is a small board part way through. `mines` is the board row by row ("*" a
// mine), `shown` the same rows as the player sees them ("#" closed, anything else open,
// with the numbers written out so the file can be read). `look` are squares ringed to
// point at (counted from 0, left to right, top to bottom). `answer` are the squares that
// can be proved safe from what is showing, and `how` the kind of reasoning that proves
// it; tests/guides.test.mjs checks both with the app's own reasoning (js/solve/mines.js).

export const guide = {
  game: 'mines',
  title: 'Playing Mines well',
  tips: [
    { head: 'Never guess.', text: 'After your first dig, every board here can be finished by reasoning alone. If you feel forced to guess, there is a square somewhere that can be worked out. Hint rings one and says why.' },
    { head: 'Start with the numbers that have no room.', text: 'A number that touches exactly that many closed squares makes every one of them a mine.' },
    { head: 'Then the numbers that are full.', text: 'A number that already touches that many mines has nothing else to hide: every other square around it is safe.', lesson: 0 },
    { head: 'Compare two numbers side by side.', text: 'What one number says about the squares they share limits what the other can have in the squares it does not share.', lesson: 1 , fig: {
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
    { head: 'Flag only what you have proved.', text: 'A flag on a guess will mislead you later, and tapping a number opens squares on the strength of its flags.' },
    { head: 'Near the end, count.', text: 'The status line shows how many mines are left. When the numbers account for all of them, every other closed square is safe.', lesson: 2 },
  ],
  fine: 'Lessons do not count in your statistics. Each answer is checked by the same reasoning the hints use.',
  lessons: [
    {
      title: 'No room, then full',
      mines: ['*.....', '..*...', '...*..', '*.....', '......', '*.....'],
      shown: ['###1..', '###21.', '####1.', '#1111.', '#2....', '#1....'],
      look: [16, 20],
      how: 'number',
      answer: [13, 14],
      ask: 'Two 1s are ringed. The upper one touches a single closed square. Decide what that makes it, then look at the lower 1 and dig a square that must be safe.',
      right: 'Right. The upper 1 has only one closed square beside it, so that square is its mine. The same square is the lower 1’s one mine, so everything else beside the lower 1 is clear.',
      mine: 'That square hides a mine. It is the only closed square beside the upper 1, so it has to be. Try again: which squares does that clear beside the lower 1?',
    },
    {
      title: 'Two numbers side by side',
      mines: ['*.....', '......', '......', '.*..*.', '.**.*.', '......'],
      shown: ['#1....', '#1....', '#11111', '######', '######', '######'],
      look: [1, 7],
      how: 'pair',
      answer: [12],
      ask: 'Two 1s are ringed. The top one touches two closed squares, and one of them is a mine. The 1 below it touches those same two and one more. Dig the square that must be safe.',
      right: 'Right. The top 1 puts one mine in its two squares. Those two are also beside the second 1, so its one mine is already there, and its third square must be clear.',
      mine: 'That square hides a mine. The top 1 says one of its two squares is mined, but not which. Try again: look for the square the second 1 rules out.',
    },
    {
      title: 'Count the mines',
      mines: ['.....', '....*', '.....', '**...', '.*...'],
      shown: ['...11', '...1#', '22111', '##2..', '##2..'],
      look: [],
      how: 'count',
      answer: [20],
      ask: 'This board has 4 mines, as the count above says. Work out where the numbers put them, then dig the square that is left over.',
      right: 'Right. The 1s at the top need their one closed square. The 2s on the left need both squares beside them, and the lower 2 needs the one below as well. That is all four mines, so the corner, which touches no number, must be clear.',
      mine: 'That square hides a mine. Try again: place the mines the numbers demand, count them, and see which closed square is left.',
    },
  ],
};
