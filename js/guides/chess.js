// Chess: How to play and the strategy guide, taught mostly in pictures. Every move in a
// picture is played by the game's own rules as it is built (see chessfig.js).

import { chFig } from './chessfig.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const lone = row4 => `8/8/k7/8/${row4}/8/7K/8 w - - 0 1`;      // one piece on d4, the kings out of its way

export const howto = {
  title: 'Chess',
  panels: [
    { head: 'Move', fig: chFig({
      fen: START, crop: [2, 4, 4, 4], alt: 'White taps a pawn, then a dot, and the pawn moves two squares.',
      start: 'White goes first.',
      script: [
        { tap: 'e2', say: 'Tap a piece.' },
        { go: 'e2 e4', say: 'Tap a dot. It moves!' },
      ],
    }) },
    { head: 'The pieces', fig: chFig({
      fen: lone('3R4'), alt: 'Where each piece can go: rook, bishop, queen, knight, king and pawn.',
      start: 'Each piece moves its own way.', stepMs: 2300,
      script: [
        { dots: 'd4', say: 'Rook: in straight lines.' },
        { reset: lone('3B4'), dots: 'd4', say: 'Bishop: corner to corner.' },
        { reset: lone('3Q4'), dots: 'd4', say: 'Queen: any straight line.' },
        { reset: lone('3N4'), dots: 'd4', say: 'Knight: an L shape. It can jump.' },
        { reset: '8/8/k7/8/3K4/8/8/8 w - - 0 1', dots: 'd4', say: 'King: one square, any way.' },
        { reset: '8/8/k7/8/8/8/4P2K/8 w - - 0 1', dots: 'e2', say: 'Pawn: ahead one, or two at first.' },
      ],
    }) },
    { head: 'Take', fig: chFig({
      fen: '8/8/k7/5n2/8/3B4/7K/8 w - - 0 1', crop: [1, 1, 6, 6], alt: 'A bishop lands on a knight and takes it. Then a pawn takes a pawn on a slant.',
      start: 'Land on a piece to take it.',
      script: [
        { go: 'd3 f5', say: 'Land on a piece to take it.' },
        { reset: '8/8/k7/3p4/4P3/8/7K/8 w - - 0 1', say: 'Pawns take on a slant.' },
        { go: 'e4 d5', say: 'Pawns take on a slant.' },
      ],
    }) },
    { head: 'Checkmate', fig: chFig({
      fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', alt: 'A rook moves to the far row. The black king is attacked and can’t escape: checkmate.',
      start: 'Trap the king to win.',
      script: [
        { go: 'a1 a8', say: 'Check! The king is attacked.' },
        { bad: 'g8', arrows: 'a8-g8', say: 'No way out. Checkmate! You win.' },
      ],
    }) },
    { head: 'Castle', fig: chFig({
      fen: '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', crop: [3, 5, 5, 3], alt: 'The king moves two squares toward the rook, and the rook hops over it.',
      start: 'Once a game, the king can castle.',
      script: [
        { tap: 'e1', say: 'Move the king two squares…' },
        { go: 'e1 g1', say: '…and the rook hops over.' },
      ],
    }) },
    { head: 'New queen', fig: chFig({
      fen: '8/4P3/k7/8/8/8/7K/8 w - - 0 1', crop: [2, 0, 5, 3], alt: 'A pawn reaches the far row and becomes a queen.',
      start: 'A pawn on the far row…',
      script: [{ go: 'e7 e8', say: 'Far row? Your pawn becomes a queen!' }],
    }) },
  ],
  fine: 'In check, your move must end the attack.\nCastle only if the king and rook haven’t moved, nothing is between them, and the king isn’t in check or crossing an attacked square.\nA pawn can take a pawn that just moved two squares past it, as if it had moved one.\nA draw: no legal move but not in check, the same position three times, 50 moves each with no capture or pawn move, or too few pieces to checkmate.\nHint shows a good move and says what it does.',
};

export const guide = {
  game: 'chess',
  title: 'Playing Chess well',
  tips: [
    { head: 'Look at their last move.', text: 'Ask what it attacks before you make your own plan.', fig: chFig({
      fen: 'rnbqkbnr/pppp1ppp/4p3/8/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq - 1 2', crop: [1, 1, 5, 4],
      alt: 'Black moves a pawn that attacks the white bishop.', start: 'Black moves…',
      script: [
        { go: 'd7 d5', say: 'Black moves…' },
        { arrows: 'd5-c4', bad: 'c4', say: '…and attacks your bishop!' },
      ],
    }) },
    { head: 'Know what the pieces are worth.', text: 'Trade when you get more than you give. The number beside your name shows who’s ahead.', fig: chFig({
      fen: '8/8/8/8/8/8/PNBRQ3/8 w - - 0 1', crop: [0, 6, 5, 2], mode: 'still', alt: 'Pawn 1, knight 3, bishop 3, rook 5, queen 9.',
      script: [{ text: { a1: '1', b1: '3', c1: '3', d1: '5', e1: '9' }, say: 'What each piece is worth.' }],
    }) },
    { head: 'Start in the center.', text: 'Pieces in the middle reach both sides.', fig: chFig({
      fen: START, crop: [0, 2, 8, 6], alt: 'The four middle squares light up, and white moves a center pawn two squares.',
      start: 'The middle four squares matter most.',
      script: [
        { glow: 'd4 e4 d5 e5', say: 'The middle four squares matter most.' },
        { go: 'e2 e4', glow: 'd4 e4 d5 e5', say: 'Move a center pawn two squares.' },
      ],
    }) },
    { head: 'Bring out knights and bishops.', text: 'Get each one off the back row before you move a piece twice.', fig: chFig({
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', crop: [0, 2, 8, 6],
      alt: 'White brings out a knight and a bishop, and the queen stays home.', start: 'Get your pieces out.',
      script: [
        { go: 'g1 f3', say: 'Knights out…' },
        { go: 'b8 c6', say: '…black does the same…' },
        { go: 'f1 c4', say: '…then bishops.' },
        { ring: 'd1', say: 'Keep your queen home at first.' },
      ],
    }) },
    { head: 'Castle early.', text: 'Do it in the first ten moves, and leave the pawns in front of your king alone.', fig: chFig({
      fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', crop: [3, 5, 5, 3],
      alt: 'White castles: the king tucks behind its pawns and the rook moves toward the middle.', start: 'Castle early.',
      script: [
        { go: 'e1 g1', say: 'King behind its pawns, rook to the middle.' },
        { ok: 'g1 f1', say: 'King behind its pawns, rook to the middle.' },
      ],
    }) },
    { head: 'Attack two things at once.', text: 'Checks and captures are the first moves to look at.', fig: chFig({
      fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', crop: [0, 0, 6, 5],
      alt: 'A knight checks the king and attacks the rook at the same time, then takes the rook.', start: 'Find a move that attacks two things.',
      script: [
        { go: 'd5 c7', arrows: 'c7-e8 c7-a8', say: 'Check, and the rook is attacked too.' },
        { go: 'e8 f7', say: 'The king has to move…' },
        { go: 'c7 a8', say: '…so you take the rook!' },
      ],
    }) },
    { head: 'Ahead? Trade pieces.', text: 'An extra rook counts for more with fewer pieces left. Behind? Keep pieces on.', fig: chFig({
      fen: '3qk3/8/8/8/8/8/8/R2QK3 w - - 0 1', alt: 'White is a rook ahead and trades queens. Now only the white rook is left.',
      start: 'You’re a rook ahead.',
      script: [
        { go: 'd1 d8', say: 'Trade queens…' },
        { go: 'e8 d8', say: '…and your extra rook wins easily.' },
      ],
    }) },
    { head: 'Late in the game, use your king.', text: 'With the queens gone, your king is safe to walk out.', fig: chFig({
      fen: '8/5k2/6p1/8/8/8/6PP/6K1 w - - 0 1', alt: 'With few pieces left, both kings walk toward the middle.',
      start: 'No queens? Bring your king out.',
      script: [
        { go: 'g1 f2', say: 'No queens? Bring your king out.' },
        { go: 'f7 e7', say: 'No queens? Bring your king out.' },
        { go: 'f2 e3', say: 'In the middle it helps everywhere.' },
        { go: 'e7 d6', say: 'In the middle it helps everywhere.' },
        { go: 'e3 d4', say: 'In the middle it helps everywhere.' },
      ],
    }) },
    { head: 'Put rooks on open files.', text: 'Behind its own pawn, a rook does little.', fig: chFig({
      fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', mode: 'still', alt: 'A rook on a column with no pawns reaches all the way up the board.',
      script: [{ arrows: 'd1-d7', ring: 'd1', say: 'No pawns in this column: the rook sees far.' }],
    }) },
  ],
  fine: 'Hint asks the computer at its strongest for a move, giving it under a second, and says what the move does when that can be said simply. Easy looks one move ahead and sometimes plays carelessly. Medium looks three moves ahead. Hard looks as far as it can in about a second and a half.',
};
