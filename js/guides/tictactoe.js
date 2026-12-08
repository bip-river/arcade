// Tic-tac-toe's strategy guide: principles only. Every one is what a search of the whole
// game bears out (tests/tictactoe.test.mjs checks the ones that name a move).

export const guide = {
  game: 'tictactoe',
  title: 'Playing Tic-tac-toe well',
  tips: [
    { head: 'Finish your line first.', text: 'If you have two in a row with the third square empty, take it. Winning comes before blocking.' },
    { head: 'Then block.', text: 'If the other side has two in a row with the third square empty, take that square now.' },
    { head: 'Make two lines at once.', text: 'A mark that gives you two different lines of two can only be blocked on one. This is how games are won.' },
    { head: 'Open in a corner or the center.', text: 'A corner is on three lines and the center on four. An edge square is on only two.' },
    { head: 'Answer a corner with the center.', text: 'If the other side opens in a corner, take the center. Every other reply loses to good play.' },
    { head: 'Watch for opposite corners.', text: 'If you hold the center and the other side holds two opposite corners, take an edge, not a corner. A corner lets them make two lines at once.' },
    { head: 'Going second, play for the tie.', text: 'The player who goes second can’t force a win. Block, wait for a slip, and take the win when it’s offered.' },
  ],
  fine: 'With good play from both sides every game is a tie. Hard never loses. Easy often misses a line about to be finished, and Medium never misses one but doesn’t plan ahead every time.',
};
