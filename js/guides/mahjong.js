// Mahjong's strategy guide: principles only, for now. Tiles under other tiles are hidden,
// so a position cannot be judged for certain by eye; the principles are what the search
// behind Hint bears out most often.

import { mjFig } from './mahjongfig.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures. Faces: 0-8 dots, 9-17 bars, 18-26 numbers, 27-30 winds,
// 31-33 dragons, 34-37 flowers, 38-41 seasons.
export const howto = {
  title: 'Mahjong',
  panels: [
    { head: 'Match pairs', fig: mjFig({
      alt: 'Two tiles with the same face are tapped and leave. Then the next two.',
      tiles: { a: { f: 4, x: 0, y: 0 }, b: { f: 31, x: 1, y: 0 }, c: { f: 31, x: 2, y: 0 }, d: { f: 4, x: 3, y: 0 } },
      start: 'Find two tiles with the same face.',
      script: [
        { say: 'Tap one…', pick: 'a' },
        { say: '…then its twin. Off they go!', take: ['a', 'd'] },
        { say: 'Now these two are free.', pick: 'b' },
        { say: 'Clear every tile to win!', take: ['b', 'c'] },
      ] }) },
    { head: 'Free tiles', fig: mjFig({
      alt: 'Two tiles lie under another and one has tiles on both sides, so they are stuck. The other two are free.',
      tiles: { a: { f: 10, x: 0, y: 0 }, b: { f: 22, x: 1, y: 0 }, c: { f: 2, x: 2, y: 0 }, d: { f: 28, x: 3, y: 0 }, t: { f: 33, x: 0.5, y: 0, z: 1 } },
      start: 'You can only take free tiles.',
      script: [
        { say: 'A tile on top? Stuck.', bad: ['a', 'b'] },
        { say: 'Tiles on both sides? Stuck.', bad: ['c'] },
        { say: 'These are free: an open side, nothing on top.', ok: ['d', 't'] },
      ] }) },
    { head: 'Flowers and seasons', fig: mjFig({
      alt: 'Two different flowers are taken as a pair, then two different seasons.',
      tiles: { f1: { f: 34, x: 0, y: 0 }, f2: { f: 36, x: 1.5, y: 0 }, s1: { f: 38, x: 3, y: 0 }, s2: { f: 41, x: 4.5, y: 0 } },
      start: 'Flowers and seasons are special.',
      script: [
        { say: 'Any flower goes with any flower.', pick: 'f1' },
        { say: 'Any flower goes with any flower.', take: ['f1', 'f2'] },
        { say: 'Any season goes with any season.', pick: 's1' },
        { say: 'Any season goes with any season.', take: ['s1', 's2'] },
      ] }) },
  ],
  fine: 'Seasons are the signs in a brass ring. Each face appears four times.\nTiles underneath stay hidden until you uncover them.\nEvery deal can be cleared, but not every way. Hint shows a safe pair and says why. Undo goes back as far as you like, and Shuffle mixes the tiles that are left.',
};

// Three levels (Jack, 2026-12-09). No puzzles yet: a board's answer depends on tiles
// hidden under others.
export const guide = {
  game: 'mahjong',
  title: 'Playing Mahjong well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Take from the tall stacks and the long rows first.', text: 'They hide the most tiles, so a pair there uncovers more.' },
    { head: 'Flowers and seasons are your loosest tiles.', text: 'Any flower goes with any flower and any season with any season, so choose the two that free the most.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Before you take a pair, find the rest of its kind.', text: 'Each face appears four times, and where the other two lie tells you if the pair is safe.' },
    { head: 'All four free? Take all four.', text: 'Taking them can never hurt, and the same goes for the last two of a kind.', fig: mjFig({
      alt: 'Four matching tiles are all free, and are taken two at a time.',
      tiles: { a: { f: 31, x: 0, y: 0 }, b: { f: 31, x: 1.5, y: 0 }, c: { f: 31, x: 3, y: 0 }, d: { f: 31, x: 4.5, y: 0 } },
      start: 'All four are free.',
      script: [
        { say: 'Take two…', pick: 'a' },
        { say: 'Take two…', take: ['a', 'b'] },
        { say: '…and the other two.', pick: 'c' },
        { say: 'Nothing is left waiting.', take: ['c', 'd'] },
      ] }) },
    { head: 'A pair that opens nothing can wait.', text: 'It will still be there later, and one of its tiles may be the partner you need for something better.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Three free is the real decision.', text: 'You can take only two, and the one you leave waits for the fourth. Leave the one doing the least harm where it is.', fig: mjFig({
      alt: 'Three matching tiles are free. The one sitting on another tile is taken, which uncovers the tile under it.',
      tiles: { p: { f: 12, x: 0, y: 0 }, t: { f: 31, x: 0, y: 0, z: 1 }, e1: { f: 31, x: 1.5, y: 0 }, e2: { f: 31, x: 3, y: 0 } },
      start: 'Three match. You can take two.',
      script: [
        { say: 'Take the one sitting on another tile.', pick: 't' },
        { say: 'Take the one sitting on another tile.', take: ['t', 'e1'] },
        { say: 'That uncovers a new tile.', ok: ['p'] },
      ] }) },
    { head: 'A tile on its twin needs another partner.', text: 'The one underneath can’t be free while the top one sits there. So keep one of the other two for it.' },
    { head: 'When you’re stuck, undo before you shuffle.', text: 'Undo goes back as far as you like, and every board as dealt can be cleared. Best times count only without Shuffle.' },
    ] },
  ]),
  fine: 'Every deal can be cleared: a shuffle is only dealt if a quick search finds a way through. Hint knows the hidden tiles, so the pair it rings always keeps the board clearable.',
};
