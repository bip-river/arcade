// Go: How to play and the strategy guide, taught mostly in pictures on small boards.
// No lessons yet: the computer player can't prove a move right, so a lesson would have
// nothing certain to check an answer against. tests/go.test.mjs checks the pictures'
// captures and counts with the game's own rules.

import { withPuzzles } from './puzzlerun.js';

const E5 = ['.....', '.....', '.....', '.....', '.....'];

export const howto = {
  title: 'Go',
  panels: [
    { head: 'Place a stone', fig: {
      kind: 'go', mode: 'play', alt: 'Black places a stone, then White places one.', board: E5,
      start: 'Black goes first.',
      steps: [
        { say: 'Tap a point where lines cross.', tap: [1, 1], board: ['.....', '.X...', '.....', '.....', '.....'] },
        { say: 'Then White. Stones don’t move.', tap: [3, 2], board: ['.....', '.X...', '...O.', '.....', '.....'] },
      ] } },
    { head: 'Capture', fig: {
      kind: 'go', mode: 'play', alt: 'White surrounds a black stone on all four sides and takes it off the board.',
      board: ['.....', '..O..', '.OXO.', '.....', '.....'],
      start: 'Each stone needs an empty point beside it.',
      steps: [
        { say: 'This stone has one left.', dot: [[2, 3]], ring: [[2, 2]] },
        { say: 'White fills it…', tap: [2, 3], board: ['.....', '..O..', '.OXO.', '..O..', '.....'] },
        { say: '…and takes the stone!', board: ['.....', '..O..', '.O.O.', '..O..', '.....'] },
      ] } },
    { head: 'Not allowed', fig: {
      kind: 'go', mode: 'still', alt: 'An empty point with white stones on every side. Black may not play there.',
      board: ['.....', '..O..', '.O.O.', '..O..', '.....'],
      steps: [{ say: 'No empty point beside it? You can’t play there.', cross: [[2, 2]] }] } },
    { head: 'Win', fig: {
      kind: 'go', mode: 'still', alt: 'A finished small board. Each side’s surrounded points are marked.', maxW: 250,
      board: ['..XO...', '..XO...', '.XXO...', 'XX.XO..', '...XOOO', 'XXXXO..', '...XO..'],
      steps: [{ say: 'Count your stones and the points they surround.',
        own: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1], [2, 3, 1], [0, 4, 1], [1, 4, 1], [2, 4, 1], [0, 6, 1], [1, 6, 1], [2, 6, 1],
          [4, 0, 2], [5, 0, 2], [6, 0, 2], [4, 1, 2], [5, 1, 2], [6, 1, 2], [4, 2, 2], [5, 2, 2], [6, 2, 2], [5, 3, 2], [6, 3, 2], [5, 5, 2], [6, 5, 2], [5, 6, 2], [6, 6, 2]] }] } },
  ],
  fine: 'When no move helps, pass. Two passes in a row end the game. Stones that can’t escape are taken off, then each side counts. White gets a few extra points for going second.\nYou can’t make a move that puts the board back the way it was a turn ago.\nHint shows where the computer would play and says why when it can.',
};

const E9 = Array(9).fill('.........');
const CORNER = ['...X.....', '...X.....', '...X.....', 'XXX.OOO..', '...O...O.', '...O...O.', '...O...O.', '....OOO..', '.........'];

// Three levels (Jack, 2026-12-09). No puzzles yet: the computer plays by trying
// positions out, which can’t prove one answer right.
export const guide = {
  game: 'go',
  title: 'Playing Go well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Count the empty points around your stones.', text: 'With one empty point left, save the group now, or it’s gone next move.', fig: {
      kind: 'go', mode: 'steps', alt: 'A black stone with white stones closing in.',
      board: ['.....', '.....', '..X..', '.....', '.....'],
      start: 'A stone in the open has 4 empty points.',
      steps: [
        { say: 'Here they are.', dot: [[2, 1], [3, 2], [2, 3], [1, 2]] },
        { say: '<b>One left!</b> Add a stone there, or lose it.', board: ['.....', '..O..', '.OXO.', '.....', '.....'], dot: [[2, 3]] },
        { say: 'White fills it and takes the stone.', board: ['.....', '..O..', '.O.O.', '..O..', '.....'] },
      ] } },
    { head: 'Start in the corners, then the sides.', text: 'The middle needs the most stones.', fig: {
      kind: 'go', mode: 'still', maxW: 260, alt: 'In the corner, 6 black stones wall off 9 points. In the middle, white needs 12 stones for 9 points.',
      board: CORNER,
      steps: [{ say: 'Corner: 6 stones for 9 points. Middle: 12.',
        own: [[0, 0, 1], [1, 0, 1], [2, 0, 1], [0, 1, 1], [1, 1, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1],
          [4, 4, 2], [5, 4, 2], [6, 4, 2], [4, 5, 2], [5, 5, 2], [6, 5, 2], [4, 6, 2], [5, 6, 2], [6, 6, 2]] }] } },
    { head: 'Keep your stones connected.', text: 'Joined stones share their empty points.', fig: {
      kind: 'go', mode: 'still', alt: 'Two black stones joined along a line, and two that touch only at a corner.',
      board: ['.....', '.XX..', '.....', '..X..', '...X.'],
      steps: [{ say: 'Top: joined. Bottom: White can cut here.', dot: [[3, 3], [2, 4]] }] } },
    { head: 'Pass when nothing is left to gain.', text: 'Both players pass, and the game ends.', fig: {
      kind: 'go', mode: 'still', alt: 'A finished board: the border between black and white is closed.', maxW: 250,
      board: ['..XO...', '..XO...', '.XXO...', 'XX.XO..', '...XOOO', 'XXXXO..', '...XO..'],
      steps: [{ say: 'The border is closed. Nothing left? Pass.' }] } },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Early on, play three or four lines in.', text: 'Closer to the edge holds too little, and farther in leaves room under you.', fig: {
      kind: 'go', mode: 'still', maxW: 260, alt: 'The points three and four lines in from the edge, marked.',
      board: E9,
      steps: [{ say: 'Good first moves are about here.', dot: [[2, 2], [3, 3], [6, 2], [5, 3], [2, 6], [3, 5], [6, 6], [5, 5], [2, 3], [3, 2], [6, 3], [5, 2], [2, 5], [3, 6], [6, 5], [5, 6]] }] } },
    { head: 'Two eyes and a group is safe.', text: 'An eye is an empty point your group surrounds, and the other side can fill only one at a time.', fig: {
      kind: 'go', mode: 'still', alt: 'A black group surrounded by white, with two separate empty points inside it.',
      board: ['.OOOOO.', 'OOXXXOO', 'OXX.XXO', 'OX.XXXO', 'OXXXOO.', 'OOOO...', '.......'],
      steps: [{ say: 'Two eyes: this group can never be taken.', dot: [[3, 2], [2, 3]] }] } },
    { head: 'Don’t play inside what’s already settled.', text: 'A stone in your own safe area adds nothing, and one deep in theirs that can’t make two eyes will be taken.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Don’t save every stone.', text: 'A stone that’s nearly caught often costs more to save than it’s worth. Play somewhere bigger.' },
    { head: 'Check a ladder’s path first.', text: 'A stone chased in a zigzag down the board escapes if one of its friends stands in the way. Look along the path before you chase.' },
    { head: 'Play the moves they must answer first.', text: 'A move that needs an answer keeps the turn yours. Then go where a stone is worth the most.' },
    ] },
  ]),
  fine: 'The computer plays each position out thousands of times and picks the move that wins most often. It’s a modest player: it can miss a capture that takes several moves to set up. Hint uses the same method, so treat it as a suggestion.',
};
