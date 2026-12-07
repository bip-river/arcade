// The stretch of play every music audition is set to: a made-up but ordinary Klondike
// session. [seconds, action, rank]. Same as in music.mjs (Music 1 to 3).
export const play = [];
let t = 0.4;
const at = (gap, what, rank) => { t += gap; play.push([t, what, rank]); };
at(0, 'deal');
for (const [gap, what, rank] of [
  [2.2, 'place'], [0.9, 'place'], [0.15, 'flip'], [1.0, 'draw'], [0.7, 'draw'], [0.9, 'place'], [0.9, 'home', 1], [1.0, 'place'], [0.15, 'flip'],
  [1.0, 'draw'], [0.8, 'place'], [0.8, 'home', 2], [1.0, 'place'], [1.1, 'invalid'], [1.2, 'place'], [1.0, 'undo'], [1.0, 'place'], [0.15, 'flip'],
  [0.9, 'home', 1], [0.9, 'draw'], [0.6, 'draw'], [0.6, 'draw'], [0.9, 'place'], [0.8, 'home', 2], [0.7, 'home', 3], [1.0, 'place'], [0.15, 'flip'],
  [0.9, 'place'], [0.8, 'place'], [1.0, 'draw'], [0.8, 'place'], [0.8, 'home', 3], [0.9, 'place'], [0.8, 'home', 4],
  [0.9, 'home', 5], [0.4, 'home', 6], [0.4, 'home', 7], [0.4, 'home', 8], [0.4, 'home', 9], [1.0, 'win'],
]) at(gap, what, rank);
export const LENGTH = t + 9;
export const HOMES = play.filter(e => e[1] === 'home').length;
