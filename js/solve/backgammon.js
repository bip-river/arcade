// The Backgammon computer player. It judges a position with a small neural network
// that was trained for this project by playing against itself (tools/backgammon/train.mjs);
// the numbers it learned are in backgammonnet.js. Nothing here touches the screen.
//
// The network looks at a position from the side about to roll and gives three chances:
// that side wins, wins a gammon, loses a gammon.

import { allTurns, pips, isRace, BAR, OFF } from '../games/backgammonrules.js';

export const NIN = 198, NOUT = 3;

// The position as the network sees it: for each side, four numbers a point (one checker,
// two, three, more), then the bar and the checkers home. Fills idx/val with the inputs
// that aren't zero and returns how many.
export function encode(c, onRoll, idx, val) {
  let n = 0;
  for (let side = 0; side < 2; side++) {
    const a = c[side === 0 ? onRoll : 1 - onRoll], base = side * 99;
    for (let i = 1; i <= 24; i++) {
      const k = a[i];
      if (!k) continue;
      const at = base + (i - 1) * 4;
      idx[n] = at; val[n++] = 1;
      if (k >= 2) { idx[n] = at + 1; val[n++] = 1; }
      if (k >= 3) { idx[n] = at + 2; val[n++] = 1; }
      if (k > 3) { idx[n] = at + 3; val[n++] = (k - 3) / 2; }
    }
    if (a[BAR]) { idx[n] = base + 96; val[n++] = a[BAR] / 2; }
    if (a[OFF]) { idx[n] = base + 97; val[n++] = a[OFF] / 15; }
    idx[n] = base + 98; val[n++] = pips(a) / 167;
  }
  return n;
}

export function makeNet(H, rnd = Math.random) {
  const r = n => Float32Array.from({ length: n }, () => (rnd() - 0.5) * 0.2);
  return { H, w1: r(H * NIN), b1: r(H), w2: r(NOUT * H), b2: r(NOUT), h: new Float32Array(H), out: new Float32Array(NOUT) };
}

const IDX = new Int16Array(64), VAL = new Float32Array(64);
const sig = x => 1 / (1 + Math.exp(-x));

// Runs the network on inputs already encoded. Leaves the hidden layer in net.h and
// the three chances in net.out.
export function forward(net, idx, val, n) {
  const { H, w1, b1, w2, b2, h, out } = net;
  for (let j = 0; j < H; j++) h[j] = b1[j];
  for (let k = 0; k < n; k++) {
    const row = idx[k] * H, v = val[k];
    for (let j = 0; j < H; j++) h[j] += w1[row + j] * v;
  }
  for (let j = 0; j < H; j++) h[j] = sig(h[j]);
  for (let o = 0; o < NOUT; o++) {
    let s = b2[o];
    const row = o * H;
    for (let j = 0; j < H; j++) s += w2[row + j] * h[j];
    out[o] = sig(s);
  }
  return out;
}

export function chances(net, c, onRoll) {
  const n = encode(c, onRoll, IDX, VAL);
  const o = forward(net, IDX, VAL, n);
  return [o[0], Math.min(o[0], o[1]), Math.min(1 - o[0], o[2])];
}

// What a position is worth to the side on roll: from -1 (lost) to 1 (won) when only
// winning counts, and from -2 to 2 when gammons count double.
export function worth(net, c, onRoll, gammons) {
  const [w, wg, lg] = chances(net, c, onRoll);
  return gammons ? 2 * w - 1 + wg - lg : 2 * w - 1;
}

// Every way to play the roll, best first: [{ steps, board, value }], where value is
// what the position is worth to `who` afterwards.
export function rank(net, c, who, dice, { gammons = false, deep = false } = {}) {
  const ends = allTurns(c, who, dice);
  for (const e of ends) {
    if (e.board[who][OFF] === 15) { e.value = 3; continue; }
    e.value = -worth(net, e.board, 1 - who, gammons);
  }
  ends.sort((a, b) => b.value - a.value);
  if (deep && ends.length > 1) {
    // Look a roll further for the most promising few: the other side's best answer
    // to each of the 21 rolls, weighed by how often each comes up.
    const top = ends.slice(0, 5).filter(e => e.value < 3 && e.value > ends[0].value - 0.16);
    for (const e of top) {
      let sum = 0;
      for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
        const replies = allTurns(e.board, 1 - who, a === b ? [a, a, a, a] : [a, b]);
        let best = -9;
        for (const r of replies) {
          const v = r.board[1 - who][OFF] === 15 ? 3 : -worth(net, r.board, who, gammons);
          if (v > best) best = v;
        }
        sum += (a === b ? 1 : 2) * best;
      }
      e.value = -sum / 36;
      e.deep = true;
    }
    ends.sort((a, b) => (b.deep ? 1 : 0) - (a.deep ? 1 : 0) || b.value - a.value);
  }
  return ends;
}

// A plain rule-of-thumb player, with no network: run ahead, make points, don't leave
// checkers alone where they can be hit. Easy plays this way.
export function thumb(c, who) {
  const own = c[who], opp = c[1 - who];
  let v = (pips(opp) - pips(own)) * 1.0;
  if (isRace(c)) return v + own[OFF] * 2;
  let oppBack = 0;                                     // the farthest-back enemy checker, in my numbering
  if (opp[BAR]) oppBack = 0; else for (let i = 24; i >= 1; i--) if (opp[i]) { oppBack = 25 - i; break; }
  for (let i = 1; i <= 24; i++) {
    const k = own[i];
    if (k === 1 && i > oppBack) {
      // A lone checker the other side can reach. Count the enemy checkers within a roll of it.
      let shots = opp[BAR] ? 1 : 0;
      for (let j = Math.max(1, i - 11); j < i; j++) if (opp[25 - j]) shots += i - j <= 6 ? 1 : 0.35;
      v -= shots * (4 + (25 - i) * 0.45);
    } else if (k >= 2) {
      v += i <= 8 && i >= 3 ? 4.5 : i >= 18 && i <= 21 ? 3 : 1.5;
      if (k > 4) v -= (k - 4) * 1.5;
    }
  }
  v += opp[BAR] * 6;
  return v;
}

// The move a level makes. rnd is only used by the levels that sometimes slip.
//   easy    rule of thumb, and one move in four is picked from the better half at random
//   medium  the network, but it settles for any move it thinks is close to best
//   hard    the network, looking a roll further
export function choose(net, c, who, dice, level, { gammons = false, rnd = Math.random } = {}) {
  if (level === 'easy') {
    const ends = allTurns(c, who, dice);
    for (const e of ends) e.value = e.board[who][OFF] === 15 ? 1e6 : thumb(e.board, who);
    ends.sort((a, b) => b.value - a.value);
    if (ends.length > 1 && rnd() < 0.25) return ends[Math.floor(rnd() * Math.ceil(ends.length / 2))];
    return ends[0];
  }
  const ends = rank(net, c, who, dice, { gammons, deep: level === 'hard' });
  if (level === 'medium') {
    const near = ends.filter(e => e.value > ends[0].value - 0.07);
    return near[Math.floor(rnd() * near.length)];
  }
  return ends[0];
}

// A play as marks for the board: a checker moved by two dice in a row is one mark, from
// where it started to where it ends.
export function joined(steps) {
  const out = [];
  for (const s of steps) {
    const on = out.find(m => m.to === s.from && m.to !== OFF);
    if (on) on.to = s.to; else out.push({ from: s.from, to: s.to });
  }
  return out;
}

// Own checkers standing alone where the other side could still hit them.
function alone(c, who) {
  if (isRace(c)) return 0;
  const own = c[who], opp = c[1 - who];
  let back = 0;
  if (!opp[BAR]) for (let i = 24; i >= 1; i--) if (opp[i]) { back = 25 - i; break; }
  let n = 0;
  for (let i = 1; i <= 24; i++) if (own[i] === 1 && i > back) n++;
  return n;
}

// What Hint says about the play it marks: what the play does, in a sentence.
// `best` is an entry from rank(); `plays` how many different plays there were.
export function hintWords(c, best, who, plays = 2) {
  const before = c[who], after = best.board[who], marks = joined(best.steps);
  const lead = `Move the ringed ${marks.length === 1 ? 'checker' : 'checkers'} to the marked ${marks.length === 1 ? 'spot' : 'spots'}.`;
  if (plays === 1) return `${lead} It’s the only play these dice allow.`;
  const why = [];
  const hits = best.steps.filter(s => s.hit).length;
  if (hits) why.push(hits > 1 ? 'hits two checkers' : 'hits a checker');
  let made = 0, home = 0;
  for (let i = 1; i <= 24; i++) if (after[i] >= 2 && before[i] < 2) { made++; if (i <= 6) home++; }
  if (made) why.push(home ? 'makes a point in your home' : 'makes a new point');
  const off = after[OFF] - before[OFF];
  if (off) why.push(`takes ${off} off`);
  if (!why.length) {
    const a = alone(best.board, who), b = alone(c, who);
    if (isRace(best.board)) return `${lead} It’s a plain race now, and this play wastes the fewest pips.`;
    if (b && !a) why.push('leaves no checker alone');
    else if (a < b) why.push('leaves fewer checkers alone');
    else return `${lead} Of the ${plays} plays these dice allow, this one keeps your checkers working together best.`;
  }
  return `${lead} This ${why.join(' and ')}.`;
}

// Should the side on roll double, and should the other side take? Rules of thumb on
// the network's chances, not an exact reckoning of the match score: double when well
// ahead (a little further ahead to double again, since that hands the cube over), but
// not when a gammon is likely enough that playing on is worth more; take when the
// chances left, less the risk of a gammon, are about one in four or better.
export function cubeAdvice(net, c, onRoll, again = false) {
  const [w, wg, lg] = chances(net, c, onRoll);
  const tooGood = w > 0.85 && wg > 0.45;
  const take = (1 - w) + lg * 0.5 - wg * 0.5 >= 0.23;
  return { win: w, double: w >= (again ? 0.73 : 0.69) && !tooGood, tooGood, take };
}

// Packs and unpacks the network's numbers as text, so they can live in a module.
export function packNet(net) {
  const all = [net.w1, net.b1, net.w2, net.b2];
  let max = 0;
  for (const a of all) for (const v of a) max = Math.max(max, Math.abs(v));
  const scale = max / 32767, total = all.reduce((t, a) => t + a.length, 0);
  const q = new Int16Array(total);
  let k = 0;
  for (const a of all) for (const v of a) q[k++] = Math.round(v / scale);
  const bytes = new Uint8Array(q.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return { H: net.H, scale, data: btoa(s) };
}
export function unpackNet(p) {
  const s = atob(p.data), bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  const q = new Int16Array(bytes.buffer), H = p.H;
  const net = { H, h: new Float32Array(H), out: new Float32Array(NOUT) };
  let k = 0;
  const take = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = q[k++] * p.scale; return a; };
  net.w1 = take(H * NIN); net.b1 = take(H); net.w2 = take(NOUT * H); net.b2 = take(NOUT);
  return net;
}
