// Backgammon: How to play and the strategy guide, taught mostly in pictures on the game's
// own board. Every move shown is one the rules allow with the die shown (backgammonfig.js).

import { bgFig } from './backgammonfig.js';
import { withPuzzles } from './puzzlerun.js';

const START = { 24: 2, 13: 5, 8: 3, 6: 5 };

export const howto = {
  title: 'Backgammon',
  panels: [
    { head: 'The way home', fig: bgFig({
      you: START, them: START, mode: 'still', alt: 'The board at the start. Your checkers travel from the top right, around the left side, to the bottom right.',
      script: [{ path: true, say: 'Bring your light checkers around to here.' }],
    }) },
    { head: 'Move', fig: bgFig({
      you: START, them: START, alt: 'You roll a 3 and a 1. One checker moves three points and another moves one.',
      start: 'Tap the dice to roll.',
      script: [
        { dice: [3, 1], say: 'Each die moves one checker.' },
        { tap: 8, say: 'Tap a checker, then a marked point.' },
        { move: [8, 3], say: 'The 3 moves it three points.' },
        { move: [6, 1], ok: [5], say: 'The 1 moves another one point.' },
      ],
    }) },
    { head: 'Blocked', fig: bgFig({
      you: { 12: 1, 6: 2 }, them: { 15: 2, 6: 2 }, crop: 'bottom', mode: 'still', alt: 'You rolled a 2, but two dark checkers sit two points ahead. Your checker can’t land there.',
      script: [{ dice: [2], ring: [12], theirs: [15], say: 'Two or more of theirs? You can’t land there.' }],
    }) },
    { head: 'Hit', fig: bgFig({
      you: { 8: 2, 4: 2 }, them: { 19: 1, 13: 2 }, alt: 'Your checker lands on a single dark checker, which goes to the bar in the middle.',
      start: 'One of theirs, alone…',
      script: [
        { dice: [2, 5], theirs: [19], say: 'One of theirs, alone…' },
        { move: [8, 2], say: 'Land on it! It goes to the bar.' },
        { say: 'It has to start again from the far end.' },
      ],
    }) },
    { head: 'Take off', fig: bgFig({
      you: { 6: 2, 5: 1, 3: 2, 1: 1 }, them: { 6: 3, 4: 2 }, crop: 'home', alt: 'All your checkers are in your home. A 6 and a 3 each take one off the board.',
      start: 'All your checkers home?',
      script: [
        { dice: [6, 3], say: 'All home? Each die takes one off.' },
        { move: [6, 6], say: 'All home? Each die takes one off.' },
        { move: [3, 3], say: 'Take all 15 off first to win!' },
      ],
    }) },
  ],
  fine: 'Doubles are played four times. You must use both dice if you can.\nTap Done, or the dice, to end your turn. Undo takes back a move.\nA match is played to 3, 5 or 7 points. A game is worth 1 point, 2 if the loser took no checkers off, 3 if the loser also had a checker on the bar or in the winner’s home.\nBefore rolling, you can double what the game is worth. The other side takes it, or gives up the game. Whoever took it is the only one who can double next.\nWith a friend, the board turns to face whoever is moving.\nHint shows the play the computer thinks is best and says why.',
};

// Three levels (Jack, 2026-12-09). No puzzles: the dice decide too much for one answer
// to be proven right.
export const guide = {
  game: 'backgammon',
  title: 'Playing Backgammon well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Make points, in pairs.', text: 'One alone can be hit and sent to the bar.', fig: bgFig({
      you: START, them: START, crop: 'bottom', alt: 'With a 3 and a 1, two checkers land together on your 5 point.',
      start: 'You roll 3 and 1.',
      script: [
        { dice: [3, 1], say: 'You roll 3 and 1.' },
        { move: [8, 3], say: 'One here…' },
        { move: [6, 1], ok: [5], say: '…and one more. Two together are safe!' },
      ],
    }) },
    { head: 'The best points are in and next to your home.', text: 'They block the other side’s two back checkers.', fig: bgFig({
      you: START, them: START, crop: 'bottom', mode: 'still', alt: 'Your 4 point, 5 point and the point just outside your home, marked.',
      script: [{ lit: [4, 5, 7], say: 'Make these three points first.' }],
    }) },
    { head: 'Hit when it costs little.', text: 'They lose the distance that checker had come, and half a roll getting back in.', fig: bgFig({
      you: { 8: 2, 4: 2 }, them: { 19: 1, 13: 2 }, alt: 'Your checker hits a single dark checker and sends it to the bar.',
      start: 'Early in the game, a hit is usually right.',
      script: [
        { dice: [2, 5], theirs: [19], say: 'A checker alone.' },
        { move: [8, 2], say: 'Hit it!' },
      ],
    }) },
    { head: 'Don’t stack.', text: 'Spread spares where they can make new points next turn.', fig: bgFig({
      you: { 6: 6, 8: 1, 5: 1 }, them: { 24: 2 }, crop: 'bottom', mode: 'still', alt: 'Six of your checkers piled on one point.',
      script: [{ bad: [6], say: 'Six here do no more than two.' }],
    }) },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Build a wall.', text: 'Points side by side are worth more than points apart.', fig: bgFig({
      you: { 8: 2, 7: 2, 6: 2, 5: 2, 4: 2, 3: 2 }, them: { 24: 2 }, crop: 'bottom', mode: 'still', alt: 'Six of your points in a row, with two dark checkers stuck behind them.',
      script: [{ theirs: [24], say: 'Six in a row. They can’t get past!' }],
    }) },
    { head: 'Count the rolls that hit you.', text: 'If a checker must stand alone, put it far away, or where a hit costs little.', fig: bgFig({
      you: { 10: 1, 14: 1 }, them: { 19: 2 }, mode: 'still', alt: 'Two of your checkers stand alone. One is 4 points in front of a dark checker, the other 8.',
      script: [{ bad: [10], ok: [14], say: '4 away: often hit. 8 away: rarely.' }],
    }) },
    { head: 'Move your back checkers before they’re shut in.', text: 'Move them up together, so they stay safe.', fig: bgFig({
      you: START, them: START, mode: 'still', alt: 'Your two checkers that start farthest from home, circled.',
      script: [{ ring: [24], path: true, say: 'These two have the longest trip.' }],
    }) },
    { head: 'Taking off: fill the gaps first.', text: 'Bring every checker home, then take one off with each die when you can.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'A checker hit early loses little.', text: 'One hit near its start has lost only a few pips, so take your risks early. One hit in your home has lost most of a trip around.' },
    { head: 'Ahead in the count? Race.', text: 'The numbers under the board show how far each side has to go. If yours is lower, race past; if it’s higher, hold your points and wait for a shot.' },
    { head: 'Six away is the most dangerous.', text: 'A lone checker 6 points in front of theirs is hit by 17 rolls in 36. Farther than 6, the odds drop fast: 7 away, only 6 rolls.' },
    ] },
  ]),
  fine: 'Hint shows the play the Hard computer would make. It learned by playing against itself, so it judges by what tends to win, and the dice can still prove it wrong.',
};
