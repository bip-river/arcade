// Pipes' strategy guide: principles only. The pieces come at random, so there is no
// position a lesson could settle for certain.

import { pipesFig } from './pipesfig.js';

// How to play, in pictures. Squares count from 0, left to right and top to bottom.
const crossing = () => pipesFig({
  alt: 'Water runs straight through a crossing, loops around, and runs through it again the other way.',
  cols: 4, rows: 3, tank: [4, 'E'], pipes: { 5: '+', 6: 'SW', 10: 'NW', 9: 'NE', 1: 'ES', 2: 'EW' },
  start: 'A crossing has two ways through.',
  script: [
    { say: 'The water goes straight across…', flow: 1, ring: [5] },
    { say: '…around the loop…', flow: 3 },
    { say: '…and through it again. 50 extra points!', flow: 1, ok: [5] },
    { say: 'One piece, used twice.', flow: 2 },
  ] });
export const howto = (o = {}) => ({
  title: 'Pipes',
  panels: [
    { head: 'Lay pipe', fig: pipesFig({
      alt: 'Three pieces from the row at the top are laid one after another to lead away from the tank.',
      cols: 4, rows: 3, tank: [4, 'E'], queue: ['EW', 'SW', 'NE', 'NS', 'EW'],
      start: 'Build a pipe from the tank.',
      script: [
        { say: 'Tap a square. The next piece goes there.', lay: 5 },
        { say: 'Pieces come in the order shown.', lay: 6 },
        { say: 'They can’t be turned.', lay: 10 },
      ] }) },
    { head: 'Water', fig: pipesFig({
      alt: 'Water leaves the tank, runs through three pipes and spills at the open end.',
      cols: 4, rows: 3, tank: [4, 'E'], pipes: { 5: 'EW', 6: 'SW', 10: 'NE' }, queue: ['NS', 'EW', '+'],
      start: o.mode === 'steps' ? 'After a head start, each piece moves the water.' : 'When the ring runs out, the water starts.',
      script: [
        { say: 'It runs through your pipe…', flow: 1 },
        { say: '…as far as the pipe goes.', flow: 2 },
        { say: 'At an open end, the board is over.', spill: true },
      ] }) },
    { head: 'Long enough?', fig: pipesFig({
      alt: 'Water runs through a pipe of five pieces, one after another.',
      cols: 4, rows: 3, tank: [4, 'E'], pipes: { 5: 'EW', 6: 'SW', 10: 'NE', 11: 'NW', 7: 'NS' },
      start: 'Each board asks for a number of pipes.',
      script: [
        { say: 'One, two…', flow: 2 },
        { say: '…three, four, five.', flow: 3 },
        { say: 'Enough? On to the next board!', ok: [5, 6, 10, 11, 7] },
      ] }) },
    { head: 'Change a piece', fig: pipesFig({
      alt: 'A pipe that leads the wrong way is replaced by the next piece before the water gets there.',
      cols: 4, rows: 3, tank: [4, 'E'], pipes: { 5: 'EW', 6: 'NS' }, queue: ['SW', 'NE', 'EW'],
      start: 'This pipe doesn’t join up.',
      script: [
        { say: 'This pipe doesn’t join up.', bad: [6] },
        { say: 'Tap a dry pipe to lay over it.', lay: 6 },
        { say: 'Now the water has a way on.', flow: 2 },
      ] }) },
    { head: 'Crossings', fig: crossing() },
  ],
  fine: 'If the water ran through enough pipe, the next board starts. If not, the game ends. The water runs a little faster each board.\nFlow sends the water now, or hurries it once it’s running. Hint shows a good square for the next piece and says why.',
});

export const guide = {
  game: 'pipes',
  title: 'Playing Pipes well',
  tips: [
    { head: 'Read the whole row of pieces.', text: 'You can see five pieces coming. Decide where the next two or three will go before you lay the first.' },
    { head: 'Head for open space.', text: 'Turn away from edges and rocks early. A pipe that runs along an edge has only one way to go.' },
    { head: 'Park a piece that doesn’t fit yet.', text: 'Lay it a square or two beyond the end of the pipe, facing the way the pipe will come. When the pipe gets there, it’s ready.' },
    { head: 'Keep spares off your route.', text: 'A piece in the way has to be laid over, which uses up another piece. Put spares near the walls, away from where the pipe is heading.' },
    { head: 'Use each crossing twice.', text: 'Water can run through a crossing both ways, for 50 extra points. A loop that comes back through one is worth planning for.', fig: crossing() },
    { head: 'Past the target, every pipe counts double.', text: 'Once the pipe is long enough, keep laying while you have time. Tap Flow when you don’t.' },
    { head: 'Use the countdown.', text: 'The water waits while the ring around the tank runs down. That’s the time to lay the first stretch and park what doesn’t fit.' },
  ],
  fine: 'Hint looks one piece ahead. It finds a square for the next piece that adds to the pipe or gets it ready, but it doesn’t plan a whole route.',
};
