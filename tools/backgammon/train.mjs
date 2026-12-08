// Trains the Backgammon network by self-play (temporal-difference learning: after each
// move, nudge the judgment of the position before toward the judgment of the one after,
// and at the end toward what really happened).
//   node tools/backgammon/train.mjs [games] [hidden] [out.json] [resume.json]
// Every so often it plays the rule-of-thumb player and prints how often it wins.
import { writeFileSync, readFileSync } from 'node:fs';
import { startBoard, allTurns, diceList, winValue, OFF } from '../../js/games/backgammonrules.js';
import { NIN, NOUT, encode, forward, makeNet, worth, thumb, packNet, unpackNet } from '../../js/solve/backgammon.js';

const GAMES = +process.argv[2] || 100000, H = +process.argv[3] || 40, OUT = process.argv[4] || '/tmp/bgnet.json';
let seed = 12345;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const die = () => 1 + Math.floor(rnd() * 6);
const net = process.argv[5] ? unpackNet(JSON.parse(readFileSync(process.argv[5], 'utf8'))) : makeNet(H, rnd);

const idx = new Int16Array(64), val = new Float32Array(64), err = new Float32Array(NOUT), back = new Float32Array(net.H);
function learn(n, target, alpha) {
  const { H, w1, b1, w2, b2, h } = net;
  const out = forward(net, idx, val, n);
  for (let o = 0; o < NOUT; o++) err[o] = target[o] - out[o];
  for (let j = 0; j < H; j++) {
    let s = 0;
    for (let o = 0; o < NOUT; o++) s += err[o] * w2[o * H + j];
    back[j] = s * h[j] * (1 - h[j]);
  }
  for (let o = 0; o < NOUT; o++) { const e = alpha * err[o], row = o * H; b2[o] += e; for (let j = 0; j < H; j++) w2[row + j] += e * h[j]; }
  for (let j = 0; j < H; j++) b1[j] += alpha * back[j];
  for (let k = 0; k < n; k++) { const row = idx[k] * H, v = alpha * val[k]; for (let j = 0; j < H; j++) w1[row + j] += v * back[j]; }
}

function bestEnd(c, who, dice) {
  const ends = allTurns(c, who, dice);
  let best = null, bv = -9;
  for (const e of ends) {
    const v = e.board[who][OFF] === 15 ? 5 + winValue(e.board, who) : -worth(net, e.board, 1 - who, true);
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}

function selfPlay(alpha) {
  let c = startBoard(), who = rnd() < 0.5 ? 0 : 1, a = die(), b = die();
  while (a === b) { a = die(); b = die(); }
  const target = new Float32Array(NOUT);
  for (let t = 0; t < 4000; t++) {
    const n = encode(c, who, idx, val);
    const keepI = idx.slice(0, n), keepV = val.slice(0, n);
    const e = bestEnd(c, who, diceList(a, b));
    c = e.board;
    if (c[who][OFF] === 15) {
      const g = winValue(c, who) > 1 ? 1 : 0;
      idx.set(keepI); val.set(keepV);
      target[0] = 1; target[1] = g; target[2] = 0;
      learn(n, target, alpha);
      // The loser's last position, seen from the loser about to roll.
      return t;
    }
    const m = encode(c, 1 - who, idx, val);
    const o = forward(net, idx, val, m);
    target[0] = 1 - o[0]; target[1] = o[2]; target[2] = o[1];
    idx.set(keepI); val.set(keepV);
    learn(n, target, alpha);
    who = 1 - who; a = die(); b = die();
  }
  return -1;
}

export function versus(games, pick0, pick1) {
  let won = 0;
  for (let g = 0; g < games; g++) {
    let c = startBoard(), who = g % 2, a = die(), b = die();
    while (a === b) { a = die(); b = die(); }
    for (;;) {
      const e = (who === 0 ? pick0 : pick1)(c, who, diceList(a, b));
      c = e.board;
      if (c[who][OFF] === 15) { if (who === 0) won++; break; }
      who = 1 - who; a = die(); b = die();
    }
  }
  return won / games;
}
const thumbPick = (c, who, dice) => { let best = null, bv = -1e9; for (const e of allTurns(c, who, dice)) { const v = e.board[who][OFF] === 15 ? 1e6 : thumb(e.board, who); if (v > bv) { bv = v; best = e; } } return best; };

const t0 = Date.now();
for (let g = 1; g <= GAMES; g++) {
  const alpha = g < GAMES * 0.6 ? 0.1 : g < GAMES * 0.85 ? 0.05 : 0.02;
  selfPlay(alpha);
  if (g % 20000 === 0 || g === GAMES) {
    writeFileSync(OUT, JSON.stringify(packNet(net)));
    const w = versus(600, bestEnd, thumbPick);
    console.log(`${g} games, ${((Date.now() - t0) / 60000).toFixed(1)} min, beats rule of thumb ${(w * 100).toFixed(1)}%`);
  }
}
