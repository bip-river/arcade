// Checkers' strategy guide: principles only, for now. They are written for the rule
// that a jump must be taken, which is what most of them rest on.

export const guide = {
  game: 'checkers',
  title: 'Playing Checkers well',
  tips: [
    { head: 'Keep your back row at home.', text: 'A piece on your back row stops the other side from making a king there. Move those pieces last.' },
    { head: 'Play toward the middle.', text: 'A piece in the middle can go two ways. A piece on the edge can go only one.' },
    { head: 'Move in pairs.', text: 'A piece with a friend right behind it can’t be jumped. A piece out alone can.' },
    { head: 'Look before you step.', text: 'Before each move, check the square you’re moving to. If a piece can jump you there and you can’t jump back, pick another move.' },
    { head: 'Make them jump.', text: 'When jumps must be taken, you can offer a piece to pull one of theirs out of place. Give one away when it lets you take two.' },
    { head: 'Trade when you’re ahead.', text: 'One piece up matters more as the board empties. Ahead by one, swap piece for piece whenever you can.' },
    { head: 'Get the first king.', text: 'A king moves both ways and can come back to hunt. Find the gap in their back row and head for it.' },
    { head: 'Leave them no move.', text: 'You also win when the other side can’t move. Late in the game, count their safe moves. Sometimes you can take away the last one.' },
  ],
  fine: 'Hint shows the move the computer would play at its strongest, and says why.',
};
