// Go's strategy guide: principles, with small pictures where a picture says it faster.
// No lessons yet: the computer player can't prove a move right, so a lesson would have
// nothing certain to check an answer against.

export const guide = {
  game: 'go',
  title: 'Playing Go well',
  tips: [
    { head: 'Count the empty points around your stones.', text: 'A group lives on the empty points next to it. A group down to one can be captured on the next move.', fig: {
      kind: 'go', mode: 'steps', alt: 'A black stone with white stones closing in.',
      board: ['.....', '.....', '..X..', '.....', '.....'],
      start: 'A stone in the open has four empty points next to it.',
      steps: [
        { say: 'Its four empty points are marked.', dot: [[2, 1], [3, 2], [2, 3], [1, 2]] },
        { say: 'White has filled three. <b>One left:</b> Black must add a stone there or lose this one.', board: ['.....', '..O..', '.OXO.', '.....', '.....'], dot: [[2, 3]] },
        { say: 'White fills the last and takes the stone off the board.', board: ['.....', '..O..', '.O.O.', '..O..', '.....'] },
      ] } },
    { head: 'Start in the corners, then the sides.', text: 'A corner needs the fewest stones to wall off, because two edges do half the work. The middle needs the most.' },
    { head: 'Early on, play three or four lines in from the edge.', text: 'The first two lines hold too little to be worth an early move. Farther in than four leaves room underneath for the other side.' },
    { head: 'Keep your stones connected.', text: 'Stones that touch along a line share their empty points, so they’re harder to capture. Stones that only touch at a corner can be cut apart.', fig: {
      kind: 'go', mode: 'still', alt: 'Two black stones joined along a line, and two that touch only at a corner.',
      board: ['.....', '.XX..', '.....', '..X..', '...X.'],
      steps: [{ say: 'The top two are joined. The bottom two aren’t yet: White can play at either marked point.', dot: [[3, 3], [2, 4]] }] } },
    { head: 'A group with two eyes can’t be captured.', text: 'An eye is an empty point your group surrounds. The other side can’t play in one unless it captures, and it can’t fill two at once.', fig: {
      kind: 'go', mode: 'still', alt: 'A black group surrounded by white, with two separate empty points inside it.',
      board: ['.OOOOO.', 'OOXXXOO', 'OXX.XXO', 'OX.XXXO', 'OXXXOO.', 'OOOO...', '.......'],
      steps: [{ say: 'White has it surrounded, but neither marked point can be filled. This black group is safe for good.', dot: [[3, 2], [2, 3]] }] } },
    { head: 'Don’t save every stone.', text: 'A stone that’s nearly caught often costs more to rescue than it’s worth. Play somewhere bigger and let it go.' },
    { head: 'Don’t play inside what’s already yours or already theirs.', text: 'A stone in your own safe area adds nothing. A stone deep in theirs that can’t make two eyes will just be captured.' },
    { head: 'Pass when nothing is left to gain.', text: 'When the borders between the two sides are closed, more stones change nothing. The game ends when both sides pass.' },
  ],
  fine: 'The computer plays each position out thousands of times and picks the move that wins most often. It’s a modest player: it can miss a capture that takes several moves to set up. Hint uses the same method, so treat it as a suggestion.',
};
