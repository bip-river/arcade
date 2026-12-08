// How the three levels fare against each other, with the network in the app (or one
// given as a file): node tools/backgammon/levels.mjs [games] [net.json]
import { readFileSync } from 'node:fs';
import { startBoard, diceList, OFF } from '../../js/games/backgammonrules.js';
import { choose, unpackNet } from '../../js/solve/backgammon.js';
import { NET } from '../../js/solve/backgammonnet.js';
const GAMES = +process.argv[2] || 300;
const net = unpackNet(process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : NET);
const die = () => 1 + Math.floor(Math.random() * 6);
function match(a, b) {
  let won = 0;
  for (let g = 0; g < GAMES; g++) {
    let c = startBoard(), who = g % 2, x = die(), y = die();
    while (x === y) { x = die(); y = die(); }
    for (;;) {
      c = choose(net, c, who, diceList(x, y), who === 0 ? a : b).board;
      if (c[who][OFF] === 15) { if (who === 0) won++; break; }
      who = 1 - who; x = die(); y = die();
    }
  }
  return (100 * won / GAMES).toFixed(0) + '%';
}
for (const [a, b] of [['medium', 'easy'], ['hard', 'easy'], ['hard', 'medium']]) console.log(`${a} beats ${b} in ${match(a, b)} of ${GAMES} games`);
