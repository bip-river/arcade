// A made-up Walls run, played by a bot on the real rules (js/games/walls.js), as the list of
// what the game would report: [seconds, name, options, progress]. For the auditions.
//   play({ seed, boards, from, careless, think })
//     boards   how many boards to play before stopping (the run may end sooner)
//     from     the board to start on (later boards have more balls)
//     careless how often the bot starts a wall that isn't safe (0 to 1)
//     think    [least, extra] seconds between walls
import { newGame, newBoard, tick, startWall, tryWall, hint, solidAt, progress, DT, GROW, COLS, ROWS, TARGET } from '../../../js/games/walls.js';

const roomOf = (S, c, r, dir, k) => { const dc = dir === 'h' ? (k ? 1 : -1) : 0, dr = dir === 'v' ? (k ? 1 : -1) : 0; let n = 0; while (!solidAt(S, c + dc * (n + 1), r + dr * (n + 1))) n++; return n; };
export const panOf = c => +((c + 0.5) / COLS * 2 - 1).toFixed(2);

export function play({ seed = 7, boards = 3, from = 1, careless = 0.6, think = [2.2, 3.5], limit = 400 } = {}) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const S = newGame(seed);
  while (S.board < from) { S.cleared++; newBoard(S); }
  const out = [], t = () => +S_t.toFixed(3);
  let S_t = 0.6, lastBounce = -9;
  const say = (name, o = {}) => out.push([t(), name, o, +progress(S).toFixed(3)]);
  say('deal');
  let played = 0;
  for (;;) {
    S_t += 1.6;                         // the banner, then a tap to go
    let next = S_t + 0.8 + rnd() * 1.2, wallEnds = null;
    while (!S.ended && !S.done && S_t < limit) {
      if (!S.wall && S_t >= next) {
        // a wall: the safest the bot can see, or now and then one picked by eye
        let pick = rnd() < careless ? null : hint(S);
        if (!pick) for (let k = 0; k < 40 && !pick; k++) { const c = Math.floor(rnd() * COLS), r = Math.floor(rnd() * ROWS), dir = rnd() < 0.5 ? 'h' : 'v'; if (!solidAt(S, c, r)) { const tw = tryWall(S, c, r, dir); if (tw && tw.gain > 0) pick = tw; } }
        if (pick && startWall(S, pick.c, pick.r, pick.dir)) {
          const secs = [0, 1].map(k => +(roomOf(S, pick.c, pick.r, pick.dir, k) / GROW).toFixed(2));
          wallEnds = { done: 0 };
          say('grow', { secs, pan: panOf(pick.c), dir: pick.dir });
        }
        next = S_t + think[0] + rnd() * think[1] * (S.balls.length > 4 ? 0.8 : 1);
      }
      for (const e of tick(S)) {
        if (e.bounce != null) { if (S_t - lastBounce >= 0.12) { lastBounce = S_t; say('bounce', { ball: e.bounce, pan: panOf(e.x), y: +(e.y / ROWS).toFixed(2) }); } }
        else if (e.broke != null) { if (wallEnds) wallEnds.done++; say('crack', { pan: panOf(e.rect[0]), lives: S.lives }); }
        else if (e.built != null) {
          if (wallEnds) wallEnds.done++;
          const both = !S.wall || (wallEnds && wallEnds.done >= 2), n = Math.round(e.fenced / (COLS * ROWS) * 100);
          if (e.fenced) say('fence', { n: Math.max(1, n), pan: panOf((e.rect[0] + e.rect[2]) / 2), both });
          else say('set', { end: e.built, pan: panOf((e.rect[0] + e.rect[2]) / 2), both });
        } else if (e.cleared != null) say('cleared', { board: e.cleared });
        else if (e.lost) {}
      }
      S_t += DT;
    }
    if (S.ended || S_t >= limit) break;
    played++;
    if (played >= boards) { S_t += 4; break; }
    S_t += 2.2;
    newBoard(S);
    say('board', { n: S.board, balls: S.balls.length });
  }
  if (S.ended) say('over', { delay: 0.3 });
  return { events: out, board: S.board, cleared: S.cleared, lost: S.ended, seconds: S_t };
}

// what each report becomes in a Score (as js/core/sound.js will map them in the PR)
export const WAY = {
  deal: o => ['deal', o],
  grow: o => ['place', o],
  set: o => ['flip', o],
  bounce: o => ['flip', { ...o, bounce: true, tapped: false }],
  fence: o => (o.n >= 4 ? ['home', { ...o, peal: Math.max(2, Math.min(7, Math.round(o.n / 4) + 1)) }] : ['home', { ...o, rank: 1 + o.n }]),
  crack: o => ['invalid', o],
  cleared: o => ['home', { ...o, cleared: true, peal: 8 }],
  board: o => ['stock', o],
  over: o => ['over', o],
  win: o => ['win', o],
};

if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) {
  const r = play({ seed: +(process.argv[2] || 7), boards: +(process.argv[3] || 3), from: +(process.argv[4] || 1) });
  const count = {}; for (const [, n] of r.events) count[n] = (count[n] || 0) + 1;
  console.log(JSON.stringify({ board: r.board, cleared: r.cleared, lost: r.lost, seconds: +r.seconds.toFixed(1), count }));
}
