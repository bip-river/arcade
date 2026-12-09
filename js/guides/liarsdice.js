// Liar's Dice: How to play and the strategy guide. The rules and the countable tips are
// taught in pictures; the tips about reading people stay in words, since there is nothing
// to draw. Every count shown comes from the game's own rule (see liarsdicefig.js).

import { ldFig } from './liarsdicefig.js';
import { withPuzzles } from './puzzlerun.js';

// How to play depends on how the game is set: `o` is { wild, spot } (1s wild; what "Spot on" does).
export const howto = (o = {}) => {
  const wild = o.wild !== false, spot = o.spot || 'others';
  return {
    title: 'Liar’s Dice',
    panels: [
      { head: 'Roll in secret', fig: ldFig({
        mine: [5, 5, 2, 1, 3], theirs: [5, 6, 4, 4, 2], wild, mode: 'still', alt: 'Your five dice face up, and another player’s five dice hidden.',
        script: [{ say: 'You see only your own dice.' }],
      }) },
      { head: 'Bid', fig: ldFig({
        mine: [5, 5, 2, 1, 3], theirs: [5, 6, 4, 4, 2], wild, alt: 'A bid of three 5s, raised to four 5s, then to four 6s.',
        start: 'Guess how many 5s are on the whole table.',
        script: [
          { bid: [3, 5], say: 'A bid: “three 5s on the table.”' },
          { bid: [4, 5], say: 'Raise it with more dice…' },
          { bid: [4, 6], say: '…or a higher number.' },
        ],
      }) },
      { head: 'Call “Liar!”', fig: ldFig({
        mine: [5, 5, 2, 1, 3], theirs: [5, 6, 4, 4, 2], wild, stepMs: 2300, alt: 'The bid is five 5s. All dice are shown and counted. There are fewer, so the bidder loses a die.',
        start: 'Too high? Call “Liar!”',
        script: [
          { bid: [5, 5], say: 'They bid five 5s. Too high? Call “Liar!”' },
          { reveal: true, say: 'All the dice are shown.' },
          { count: 5, say: wild ? 'Count the 5s. A 1 is wild: it counts.' : 'Count the 5s.' },
          { count: 5, lose: 'them', say: 'Not enough! The bidder loses a die.' },
        ],
      }) },
      { head: 'Good bid', fig: ldFig({
        mine: [5, 5, 2, 1, 3], theirs: [5, 6, 4, 4, 2], wild, alt: 'The bid is three 5s. The dice are shown, there are enough, and the caller loses a die.',
        start: 'But if the bid was good…',
        script: [
          { bid: [3, 5], reveal: true, count: 5, say: 'Enough 5s? The bid was good.' },
          { count: 5, lose: 'you', say: 'Then the caller loses a die.' },
        ],
      }) },
    ],
    fine: 'Lose all your dice and you’re out. The last player with dice wins.\nWhoever lost a die starts the next round.' +
      (wild ? '\nA bid on 1s counts only the 1s.' : '') +
      (spot === 'none' ? '' : `\nSpot on: call it when you think the bid is exactly right. Right, and ${spot === 'others' ? 'every other player loses a die' : 'you win a die back'}. Wrong, and you lose one.`) +
      '\nHint suggests a move and gives the odds behind it. It knows only what you know.',
  };
};

// Three levels (Jack, 2026-12-09). No puzzles: the dice are hidden, so no one bid can
// be proven right.
export const guide = {
  game: 'liarsdice',
  title: 'Playing Liar’s Dice well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Bid what you hold.', text: 'Your own dice are the only ones you know, and nobody else can tell.', fig: ldFig({
      mine: [5, 5, 5, 2, 6], mode: 'still', alt: 'Your dice, with three 5s circled.',
      script: [{ ring: [0, 1, 2], say: 'Three 5s in your hand: bid on 5s.' }],
    }) },
    { head: 'Count a third of the dice you can’t see.', text: 'With 1s wild, about one hidden die in three counts toward any number.', fig: ldFig({
      theirs: [4, 2, 1, 6, 3, 5], mine: [], mode: 'still', alt: 'Six hidden dice turned up. Two of them count as 4s.',
      script: [{ reveal: true, count: 4, say: 'Six hidden dice: about two count.' }],
    }) },
    { head: 'Add your own dice to that.', text: 'One more than that is true about a third of the time, and one fewer about two thirds.', fig: ldFig({
      theirs: [4, 2, 1, 6, 3, 4], mine: [4, 4, 6, 2, 3], mode: 'still', alt: 'You hold two 4s. With six dice hidden, a bid of four 4s is about even.',
      script: [{ bid: [4, 4], ring: [0, 1], say: 'Your two, plus about two hidden: four.' }],
    }) },
    { head: 'Fewer dice, lower bids.', text: 'Every die lost shrinks the table, so count the dice before each bid.', fig: ldFig({
      theirs: [3, 6, 2], mine: [4, 1], mode: 'still', alt: 'Only five dice left on the table, and a bid of four 4s.',
      script: [{ bid: [4, 4], say: 'Five dice left: four 4s is a stretch.' }],
    }) },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Listen to the bids.', text: 'A player who keeps raising on a number probably holds some of it.' },
    { head: 'Raise when the raise is safe. Call when it isn’t.', text: 'Call when every raise open to you is less likely than the bid in front of you.' },
    { head: 'Bid 1s with care.', text: 'Only about one die in six is a 1, so half as many makes a strong bid.', fig: ldFig({
      theirs: [1, 4, 1, 6, 3, 2], mine: [], mode: 'still', alt: 'Six dice turned up. Only the two 1s count toward a bid on 1s.',
      script: [{ reveal: true, count: 1, say: 'A bid on 1s counts only the 1s.' }],
    }) },
    ] },
    { name: 'Advanced', tips: [
    { head: 'A safe raise passes the problem on.', text: 'With three or four at the table, a small raise you believe in makes the next player choose. The die is lost by whoever is finally wrong, and it needn’t be you.' },
    { head: 'Bluff sometimes, not always.', text: 'A bid on a number you don’t hold can pull others onto it, and then you call. Do it every round and they stop believing you.' },
    { head: 'Save “Spot on” for small tables.', text: 'Any one exact count is a long shot with many dice hidden. With five or six dice left on the table and a bid that matches what you expect, it’s right often enough to try.' },
    ] },
  ]),
  fine: 'Hint weighs each choice by its odds from your own dice and the bids so far, the same way the Hard computer player does. It never sees dice you can’t. The Easy player goes by its own dice and trusts bids too long; Medium knows the odds; Hard also reads the bids and remembers who has bluffed.',
};
