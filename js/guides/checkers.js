// Checkers: How to play and the strategy guide, taught mostly in pictures. Every move in
// a picture is played by the game's own rules as it is built (see checkersfig.js), with
// the rule that a jump must be taken.

import { ckFig, board } from './checkersfig.js';

export const howto = {
  title: 'Checkers',
  panels: [
    { head: 'Move', fig: ckFig({
      rows: board('r b2, w g7'), crop: [0, 4, 4, 4], alt: 'A red piece moves forward one square, two times.',
      start: 'You’re red, at the bottom.',
      script: [
        { tap: 'b2', say: 'Tap a piece.' },
        { go: 'b2 c3', say: 'Tap a dot. It moves!' },
        { tap: 'c3', turn: 'r', say: 'Pieces go forward,' },
        { go: 'c3 d4', say: 'one square at a time.' },
      ],
    }) },
    { head: 'Jump', fig: ckFig({
      rows: board('r b2, w c3 e5 h2'), crop: [0, 2, 6, 6], alt: 'A red piece jumps over two white pieces and takes them.',
      start: 'Jump over a piece to take it.',
      script: [
        { tap: 'b2', say: 'Tap your piece.' },
        { go: 'b2 d4 f6', say: ['Jump! That piece is yours.', 'Can it jump again? Keep going!'] },
      ],
    }) },
    { head: 'You must jump', fig: ckFig({
      rows: board('r b2 e1, w c3 h8'), crop: [0, 4, 6, 4], alt: 'One red piece can’t move because another red piece can jump.',
      start: 'If you can jump, you have to.',
      script: [
        { tap: 'e1', bad: 'e1', say: 'This one can’t move now,' },
        { tap: 'b2', say: 'because this one can jump.' },
        { go: 'b2 d4', say: 'Jump!' },
      ],
    }) },
    { head: 'King', fig: ckFig({
      rows: board('r c7, w h4'), crop: [0, 0, 4, 4], alt: 'A red piece reaches the far row, gets a crown, then moves back down.',
      start: 'Reach the far side.',
      script: [
        { go: 'c7 b8', say: 'It’s a king now!' },
        { tap: 'b8', turn: 'r', say: 'Kings can go back down, too.' },
        { go: 'b8 a7', say: 'Kings can go back down, too.' },
      ],
    }) },
    { head: 'Win', fig: ckFig({
      rows: board('r c3, w d4'), crop: [0, 3, 5, 4], alt: 'Red takes the last white piece. Then, on a new board, red leaves white with no move.',
      start: 'Take all their pieces,',
      script: [
        { go: 'c3 e5', say: 'Take all their pieces,' },
        { reset: board('r a3 c3, w a5'), say: 'or leave them no move.' },
        { go: 'a3 b4', bad: 'a5', say: 'White is stuck. You win!' },
      ],
    }) },
  ],
  fine: 'Red goes first.\nIt’s a tie if the same board comes up three times, or after 40 moves each where only kings move and nothing is taken.\nHint shows a good move and says why.',
};

export const guide = {
  game: 'checkers',
  title: 'Playing Checkers well',
  tips: [
    { head: 'Keep your back row home.', text: 'Move these last.', fig: ckFig({
      rows: board('r a1 c1 e1 g1'), crop: [0, 5, 8, 3], mode: 'still', alt: 'Four red pieces on the back row, circled.',
      script: [{ ring: 'a1 c1 e1 g1', say: 'They stop white from making kings.' }],
    }) },
    { head: 'Play toward the middle.', text: '', fig: ckFig({
      rows: board('r d4 a3'), crop: [0, 2, 6, 5], mode: 'still', alt: 'A piece in the middle has two squares to go to. A piece on the edge has one.',
      script: [{ ring: 'd4 a3', dots: 'd4 a3', say: 'Middle: 2 ways to go. Edge: just 1.' }],
    }) },
    { head: 'Move in pairs.', text: '', fig: ckFig({
      rows: board('r d4, w e5'), turn: 'w', crop: [1, 2, 5, 5], alt: 'A red piece alone gets jumped. With a red piece behind it, it’s safe.',
      start: 'A piece on its own…',
      script: [
        { go: 'e5 c3', say: '…can be jumped.' },
        { reset: board('r d4 c3, w e5'), turn: 'w', ok: 'd4 c3', say: 'With a friend behind it,' },
        { tap: 'e5', ok: 'd4 c3', say: 'white can’t jump it.' },
      ],
    }) },
    { head: 'Look before you step.', text: 'If you’ll be jumped there, pick another move.', fig: ckFig({
      rows: board('r c3, w e5'), crop: [0, 2, 6, 5], alt: 'Red steps next to a white piece and gets jumped. Stepping the other way is safe.',
      start: 'Where should red go?',
      script: [
        { go: 'c3 d4', say: 'Here?' },
        { go: 'e5 c3', say: 'Oops! White jumps it.' },
        { reset: board('r c3, w e5'), say: 'Try again.' },
        { go: 'c3 b4', say: 'Here it’s safe.' },
        { ok: 'b4', say: 'Here it’s safe.' },
      ],
    }) },
    { head: 'Give one, take two.', text: 'They have to jump, so you can set a trap.', fig: ckFig({
      rows: board('r b4 d4 a3, w b6 d6'), crop: [0, 1, 5, 5], alt: 'Red gives up one piece. White must jump it. Then red jumps two white pieces.',
      start: 'Set a trap.',
      script: [
        { go: 'b4 c5', say: 'Give them one.' },
        { go: 'd6 b4', say: 'They have to jump.' },
        { go: 'a3 c5 a7', say: ['Now you jump…', '…two!'] },
      ],
    }) },
    { head: 'Ahead? Trade.', text: 'Swap one for one. The fewer pieces left, the more your lead counts.', fig: ckFig({
      rows: board('r d4 e3 d2, w d6 a5'), crop: [0, 2, 8, 5], alt: 'Red has three pieces, white has two. After a swap, red has two and white has one.',
      start: 'You have 3. They have 2.',
      script: [
        { go: 'd4 e5', say: 'Offer one.' },
        { go: 'd6 f4', say: 'They take it.' },
        { go: 'e3 g5', say: 'Take one back. Now it’s 2 to 1.' },
      ],
    }) },
    { head: 'Get the first king.', text: 'A king moves both ways. Look for a gap in their back row.', fig: ckFig({
      rows: board('r g7 f6, w b8 d8 h8'), crop: [0, 0, 8, 3], alt: 'A red piece goes through a gap in white’s back row and becomes a king.',
      start: 'Find the gap.',
      script: [
        { ring: 'g7', dots: 'g7', say: 'There’s a gap!' },
        { go: 'g7 f8', say: 'King!' },
      ],
    }) },
    { head: 'Leave them no move.', text: 'Late in the game, count their moves. Take away the last one.', fig: ckFig({
      rows: board('r a3 c3, w a5'), crop: [0, 2, 5, 4], alt: 'White has one move left. Red blocks it, and white is stuck.',
      start: 'White has one move left.',
      script: [
        { dots: 'a5', turn: 'w', say: 'White has one move left.' },
        { go: 'a3 b4', turn: 'r', say: 'Block it.' },
        { bad: 'a5', say: 'White is stuck. You win!' },
      ],
    }) },
  ],
  fine: 'Hint shows the move the computer would play at its strongest, and says why.',
};
