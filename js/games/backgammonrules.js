// Backgammon's rules, with nothing in them that touches the screen (so Node can test them).
//
// Each player counts the points their own way: 24 is where their farthest checkers
// start, 6 down to 1 is their home, 25 is the bar and 0 is home for good (borne off).
// A board is two arrays of 26 counts, c[0] and c[1], each in its owner's numbering,
// so one player's point n is the other's point 25 - n.

export const BAR = 25, OFF = 0, MEN = 15;

export function startBoard() {
  const side = () => { const a = new Array(26).fill(0); a[24] = 2; a[13] = 5; a[8] = 3; a[6] = 5; return a; };
  return [side(), side()];
}
export const copyBoard = c => [c[0].slice(), c[1].slice()];

// How far a side still has to go, in pips.
export function pips(own) { let n = 0; for (let i = 1; i <= 25; i++) n += i * own[i]; return n; }

export function allHome(own) { for (let i = 7; i <= 25; i++) if (own[i]) return false; return true; }

// Every step `who` could take with one die, ignoring the other dice.
export function stepsFor(c, who, die) {
  const own = c[who], opp = c[1 - who], out = [];
  const home = allHome(own);
  const hi = own[BAR] ? BAR : 24, lo = own[BAR] ? BAR : 1;
  for (let f = hi; f >= lo; f--) {
    if (!own[f]) continue;
    const to = f - die;
    if (to >= 1) {
      const there = opp[25 - to];
      if (there >= 2) continue;
      out.push({ from: f, to, die, hit: there === 1 });
    } else if (home) {
      if (to < 0) { let higher = false; for (let i = f + 1; i <= 6; i++) if (own[i]) { higher = true; break; } if (higher) continue; }
      out.push({ from: f, to: OFF, die, hit: false });
    }
  }
  return out;
}

export function apply(c, who, s) {
  c[who][s.from]--; c[who][s.to]++;
  if (s.hit) { c[1 - who][25 - s.to]--; c[1 - who][BAR]++; }
}
export function unapply(c, who, s) {
  c[who][s.from]++; c[who][s.to]--;
  if (s.hit) { c[1 - who][25 - s.to]++; c[1 - who][BAR]--; }
}

// The most dice of `dice` (those not yet played) that can be played from here.
export function maxPlay(c, who, dice) {
  if (!dice.length) return 0;
  let best = 0;
  const tried = [];
  for (let k = 0; k < dice.length; k++) {
    const d = dice[k];
    if (tried.includes(d)) continue;
    tried.push(d);
    const steps = stepsFor(c, who, d);
    if (!steps.length) continue;
    if (dice.length === 1) return 1;
    const rest = dice.slice(0, k).concat(dice.slice(k + 1));
    for (const s of steps) {
      apply(c, who, s);
      const n = 1 + maxPlay(c, who, rest);
      unapply(c, who, s);
      if (n > best) best = n;
      if (best === dice.length) return best;
    }
  }
  return best;
}

// The steps allowed now. The rules: play as many dice as you can; if you can play
// either die but not both, play the larger.
export function legalSteps(c, who, dice) {
  const most = maxPlay(c, who, dice);
  if (!most) return [];
  let out = [];
  const tried = [];
  for (let k = 0; k < dice.length; k++) {
    const d = dice[k];
    if (tried.includes(d)) continue;
    tried.push(d);
    const rest = dice.slice(0, k).concat(dice.slice(k + 1));
    for (const s of stepsFor(c, who, d)) {
      apply(c, who, s);
      const ok = 1 + maxPlay(c, who, rest) === most;
      unapply(c, who, s);
      if (ok) out.push(s);
    }
  }
  if (most === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(dice[0], dice[1]);
    if (out.some(s => s.die === big)) out = out.filter(s => s.die === big);
  }
  return out;
}

export const boardKey = c => c[0].join(',') + '|' + c[1].join(',');

// Every different place a whole turn can end, each with one way of playing it:
// [{ steps, board }]. One entry with no steps when nothing can be played.
export function allTurns(c, who, dice) {
  const seen = new Set(), ends = new Map();
  const walk = (left, steps) => {
    const key = boardKey(c) + '/' + left.length;
    if (seen.has(key)) return;
    seen.add(key);
    const next = left.length ? legalSteps(c, who, left) : [];
    if (!next.length) {
      const k = boardKey(c);
      if (!ends.has(k)) ends.set(k, { steps: steps.slice(), board: copyBoard(c) });
      return;
    }
    for (const s of next) {
      const k = left.indexOf(s.die), rest = left.slice(0, k).concat(left.slice(k + 1));
      apply(c, who, s); steps.push(s);
      walk(rest, steps);
      steps.pop(); unapply(c, who, s);
    }
  };
  walk(dice, []);
  return [...ends.values()];
}

export const diceList = (a, b) => (a === b ? [a, a, a, a] : [a, b]);

// What a finished game is worth before the cube: 1, 2 for a gammon (the loser has
// taken no checker off), 3 for a backgammon (and still has one on the bar or in the
// winner's home).
export function winValue(c, winner) {
  const lost = c[1 - winner];
  if (lost[OFF]) return 1;
  if (lost[BAR]) return 3;
  for (let i = 19; i <= 24; i++) if (lost[i]) return 3;
  return 2;
}

// Whether the two sides can still touch. Once they can't, the game is a race.
export function isRace(c) {
  if (c[0][BAR] || c[1][BAR]) return false;
  let back0 = 0;
  for (let i = 24; i >= 1; i--) if (c[0][i]) { back0 = i; break; }
  let front1 = 25;                      // player 1's farthest-back checker, in player 0's numbering
  for (let i = 24; i >= 1; i--) if (c[1][i]) { front1 = 25 - i; break; }
  return back0 < front1;
}

// ---------- a game ----------
//
// S.phase: 'open' (the first roll decides who starts), 'roll' (the side to move may
// double, then rolls), 'offer' (a double waits for an answer), 'move', 'over'.
// opts: { cube: bool, to: points the match is played to (1 is a single game) }

export const rollDie = rnd => 1 + Math.floor(rnd() * 6);

export function newMatch(opts = {}) {
  const S = { cubeOn: !!opts.cube, to: opts.to || 1, score: [0, 0], crawford: false, hadCrawford: false, games: 0 };
  return newGame(S);
}

export function newGame(S) {
  S.c = startBoard();
  S.phase = 'open'; S.turn = -1; S.dice = null; S.left = []; S.played = [];
  S.cube = 1; S.owner = -1; S.winner = -1; S.value = 0; S.resigned = false; S.turns = 0;
  S.open = null;
  return S;
}

// The first roll: one die each, higher goes first and plays both. Ties roll again.
export function openingRoll(S, rnd = Math.random) {
  let a, b;
  do { a = rollDie(rnd); b = rollDie(rnd); } while (a === b);
  S.open = [a, b];
  S.turn = a > b ? 0 : 1;
  setDice(S, a, b);
  return S.open;
}

function setDice(S, a, b) {
  S.dice = [a, b]; S.left = diceList(a, b); S.played = []; S.phase = 'move';
}

export function roll(S, rnd = Math.random) {
  if (S.phase !== 'roll') return null;
  setDice(S, rollDie(rnd), rollDie(rnd));
  return S.dice;
}

export const steps = S => (S.phase === 'move' ? legalSteps(S.c, S.turn, S.left) : []);

export function play(S, s) {
  const ok = steps(S).find(x => x.from === s.from && x.to === s.to && x.die === s.die);
  if (!ok) return null;
  apply(S.c, S.turn, ok);
  S.left.splice(S.left.indexOf(ok.die), 1);
  S.played.push(ok);
  return ok;
}

// Takes back the last step of this turn.
export function takeBack(S) {
  if (S.phase !== 'move' || !S.played.length) return null;
  const s = S.played.pop();
  unapply(S.c, S.turn, s);
  S.left.push(s.die);
  return s;
}

export const turnDone = S => S.phase === 'move' && !steps(S).length;

// Ends the turn once no step is left. Returns 'over' if that won the game.
export function endTurn(S) {
  if (!turnDone(S)) return null;
  S.turns++;
  if (S.c[S.turn][OFF] === MEN) return finish(S, S.turn, winValue(S.c, S.turn) * S.cube);
  S.turn = 1 - S.turn; S.dice = null; S.left = []; S.played = []; S.phase = 'roll';
  return 'next';
}

function finish(S, winner, value) {
  S.phase = 'over'; S.winner = winner; S.value = value;
  S.games++;
  S.score[winner] += value;
  // The Crawford rule: in the first game after a side comes within a point of the
  // match, the cube is put away.
  if (S.to > 1) {
    const near = S.score[winner] === S.to - 1 && S.score[1 - winner] < S.to - 1;
    S.crawford = !S.hadCrawford && near;
    if (S.crawford) S.hadCrawford = true;
  }
  return 'over';
}

export const matchOver = S => S.phase === 'over' && S.score[S.winner] >= S.to;

// May the side to move double before rolling?
export function canDouble(S) {
  return S.cubeOn && S.phase === 'roll' && !S.crawford && (S.owner < 0 || S.owner === S.turn) &&
    S.cube < 64 && S.score[S.turn] + S.cube < S.to;
}
export function offerDouble(S) { if (!canDouble(S)) return false; S.phase = 'offer'; return true; }
export function answerDouble(S, take) {
  if (S.phase !== 'offer') return null;
  if (!take) return finish(S, S.turn, S.cube);
  S.cube *= 2; S.owner = 1 - S.turn; S.phase = 'roll';
  return 'taken';
}

export function valid(S) {
  if (!S || !Array.isArray(S.c) || S.c.length !== 2) return false;
  for (const side of S.c) {
    if (!Array.isArray(side) || side.length !== 26) return false;
    let n = 0;
    for (const v of side) { if (!Number.isInteger(v) || v < 0) return false; n += v; }
    if (n !== MEN) return false;
  }
  for (let i = 1; i <= 24; i++) if (S.c[0][i] && S.c[1][25 - i]) return false;
  return ['open', 'roll', 'offer', 'move', 'over'].includes(S.phase) && Array.isArray(S.left) && Array.isArray(S.score);
}
