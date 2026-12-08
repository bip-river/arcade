// How far a player who only follows Hint gets in Blocks (speed ignored): rows cleared
// in up to 2,000 shapes, over 20 games.
import { newGame, hint, drop, tick, CLEAR_TIME } from '../../js/games/blocks.js';
const rows = [];
for (let seed = 1; seed <= 20; seed++) {
  const S = newGame(seed);
  let n = 0;
  while (n < 2000 && !S.over) {
    if (S.clearing) { tick(S, CLEAR_TIME + 0.02); continue; }
    const h = hint(S);
    S.cur.o = h.o; S.cur.x = h.x;
    drop(S); n++;
  }
  rows.push([S.rows, n, S.over]);
}
console.log(rows.map(r => `${r[0]} rows in ${r[1]} shapes${r[2] ? ' (ended)' : ''}`).join('\n'));
console.log('ended early:', rows.filter(r => r[2]).length, 'of', rows.length);
