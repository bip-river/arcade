// Dominoes: How to play and the strategy guide, taught mostly in pictures. Half the tiles
// are hidden in a real hand, so there is no position a lesson could settle for certain.

import { domFig } from './dominoesfig.js';
import { withPuzzles } from './puzzlerun.js';

// How to play depends on the game chosen: in Block you pass where Draw draws, and Fives
// scores on the ends. `o` is { variant, target }.
export const howto = (o = {}) => ({
  title: 'Dominoes',
  panels: [
    { head: 'Match an end', fig: domFig({
      line: '6-6', hand: '6-4 3-1 4-2', opp: 3, alt: 'You play the 6-4 on the double 6, then the other player plays, then you play the 4-2.',
      start: 'The line has two ends.',
      script: [
        { ends: true, say: 'The line has two ends.' },
        { play: '6-4', say: 'Tap a tile that matches an end.' },
        { theirs: '6-5', end: 'L', say: 'Take turns.' },
        { play: '4-2', ends: true, say: 'Fits? It joins the line.' },
      ],
    }) },
    o.variant === 'block'
      ? { head: 'Stuck?', fig: domFig({
        line: '5-5 5-2', hand: '6-4 3-1', opp: 3, mode: 'still', alt: 'Neither of your tiles has a 5 or a 2.',
        script: [{ ends: true, bad: '6-4 3-1', say: 'Nothing fits? You pass.' }],
      }) }
      : { head: 'Stuck?', fig: domFig({
        line: '5-5 5-2', hand: '6-4 3-1', opp: 3, alt: 'Nothing in your hand fits, so you draw a tile, and it fits.',
        start: 'Nothing fits a 5 or a 2.',
        script: [
          { ends: true, bad: '6-4 3-1', say: 'Nothing fits a 5 or a 2.' },
          { draw: '2-0', say: 'Draw until a tile fits.' },
          { play: '2-0', say: 'Draw until a tile fits.' },
        ],
      }) },
    ...(o.variant === 'fives' ? [{ head: 'Fives', fig: domFig({
      line: '4-4 4-1', hand: '1-1 2-0', opp: 3, alt: 'The ends add to 9. You play the double 1, the ends add to 10, and you score 10.',
      start: 'Add up the two ends.',
      script: [
        { ends: true, note: '8 + 1 = 9', say: 'Add up the two ends.' },
        { play: '1-1', ends: true, note: '8 + 2 = 10', say: 'A 5, 10, 15 or 20? You score it!' },
      ],
    }) }] : []),
    { head: 'Win the hand', fig: domFig({
      line: '4-1 1-1 1-5 5-3', hand: '3-2', opp: '6-2 4-0', alt: 'You play your last tile. The other player’s tiles have 12 spots, so you score 12.',
      start: 'One tile left…',
      script: [
        { play: '3-2', say: 'Play all your tiles first.' },
        { ok: '6-2 4-0', note: 'You score 12', say: 'You score the spots they have left.' },
      ],
    }) },
  ],
  fine: (o.target ? `The first to ${o.target} points wins.\n` : '') +
    'Fits both ends? Tap the end you want.\n' + (o.variant === 'fives' ? 'In Fives, a double on an end counts both halves.\n' : '') + 'If nobody can play, the hand with fewer spots scores the difference.\nThe highest double starts the first hand. After that, the winner of a hand starts the next.\nHint shows a good tile and says why. It sees only what you can see.',
});

// Two levels (Jack, 2026-12-09: two to four by game). No puzzles: hidden tiles mean no
// one play can be proven right.
export const guide = {
  game: 'dominoes',
  title: 'Playing Dominoes well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Play heavy tiles first.', text: 'Spots left in your hand count against you.', fig: domFig({
      line: '4-4 4-5', hand: '6-5 5-0', alt: 'Both tiles fit. You play the 6-5, which has more spots.',
      start: 'Both fit. 11 spots, or 5?',
      script: [
        { ring: '6-5 5-0', say: 'Both fit. 11 spots, or 5?' },
        { play: '6-5', say: 'Play the heavy one.' },
      ],
    }) },
    { head: 'Play doubles early.', text: 'Play one while its number is open.', fig: domFig({
      line: '6-2 2-5', hand: '5-5 5-1 3-0', mode: 'still', alt: 'A double 5 in your hand, circled, while a 5 is open on the line.',
      script: [{ ring: '5-5', ends: true, say: 'A double fits only one number.' }],
    }) },
    { head: 'Keep a choice at both ends.', text: 'A hand with only two numbers gets stuck.', fig: domFig({
      line: '5-5 5-3', hand: '3-2 3-1 1-4 1-6', alt: 'Two tiles fit. Playing the 3-1 leaves your other tiles fitting next turn.',
      start: 'Two of your tiles fit. Which one?',
      script: [
        { ring: '3-2 3-1', say: 'Two of your tiles fit. Which one?' },
        { play: '3-1', say: 'This one!' },
        { ok: '1-4 1-6', ends: true, say: 'Now two more of your tiles fit.' },
      ],
    }) },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Count each number.', text: 'Once six tiles with a number are out, only one is left, and you know who doesn’t have it.', fig: domFig({
      hand: '4-0 4-1 4-2 4-3 4-4 5-4 6-4', mode: 'still', alt: 'The seven tiles that have a 4 on them.',
      script: [{ say: 'Each number is on 7 tiles.' }],
    }) },
    { head: 'Remember what stopped them.', text: 'Keep those numbers on the ends when you can.', fig: domFig({
      line: '3-5 5-5 5-2', hand: '2-2 6-1', opp: 3, alt: 'The other player draws a tile, so they have no 3 and no 2.',
      start: 'The ends are 3 and 2.',
      script: [
        { ends: true, say: 'The ends are 3 and 2.' },
        { oppDraw: true, ends: true, say: 'They draw. So: no 3s and no 2s.' },
        { play: '2-2', ends: true, say: 'Keep those numbers on the ends.' },
      ],
    }) },
    { head: 'Lead with your long number.', text: 'You can keep playing it, and they often can’t.', fig: domFig({
      hand: '3-0 3-2 3-3 5-3 6-3 4-1', mode: 'still', alt: 'A hand with five tiles that have a 3.',
      script: [{ ring: '3-0 3-2 3-3 5-3 6-3', say: 'Five 3s: put 3s on the ends.' }],
    }) },
    { head: 'Know when to close the line.', text: 'If nobody can play, the lighter hand scores, so close it only when yours is lighter.', fig: domFig({
      line: '6-1 1-1 1-4 4-6', hand: '1-0', opp: '5-5 5-3', mode: 'still', alt: 'Both ends show a 6, and nobody has a 6. Your hand has 1 spot and theirs has 18.',
      script: [{ ends: true, ok: '1-0', say: 'Nobody has a 6. You have fewer spots.' }],
    }) },
    ] },
  ]),
  fine: 'Hint sees only your tiles and the line. It tries each play against many guesses at the hidden tiles and picks the one that comes out best, so it’s good advice, not a sure thing.',
};
