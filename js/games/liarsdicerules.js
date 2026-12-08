// Liar's Dice: the rules and the computer players, with no screen.
//
// Every player rolls their dice under a cup and sees only their own. In turn, each either
// raises the bid ("at least four 5s among all the dice on the table") or challenges it.
// On a challenge every cup lifts: whoever was wrong loses a die. The last player with dice wins.
//
// Options (all three are choices put to Jack; the rules carry every one of them):
//   wild  true: a 1 counts as whatever face is bid (a bid on 1s counts only 1s)
//   spot  'none' | 'others' | 'back': the "Spot on" call (the bid is exactly right).
//         'others': right, every other player loses a die. 'back': right, the caller wins one back.
//         Wrong, either way, the caller loses a die.
//   dice  dice each to start (5)

export const START_DICE = 5;
export const LEVELS = ['easy', 'medium', 'hard'];

const rollDie = rnd => 1 + Math.floor(rnd() * 6);

// seats: [{ name, kind: 'you' | 'cpu' | 'person', level }]
export function newGame(seats, opts = {}, rnd = Math.random) {
  const G = {
    wild: opts.wild !== false,
    spot: opts.spot || 'none',
    start: opts.dice || START_DICE,
    players: seats.map(s => ({ name: s.name, kind: s.kind, level: s.level || null, n: opts.dice || START_DICE, dice: [] })),
    round: 0, turn: 0, bid: null, said: [], reveal: null, over: false, winner: -1,
    trust: seats.map(() => 0.8),       // how far each player's bids have matched their dice so far
  };
  startRound(G, Math.floor(rnd() * seats.length), rnd);
  return G;
}

export const alive = G => G.players.filter(p => p.n > 0).length;
export const totalDice = G => G.players.reduce((t, p) => t + p.n, 0);

// The next player still in the game after seat i.
export function after(G, i) {
  for (let k = 1; k <= G.players.length; k++) {
    const j = (i + k) % G.players.length;
    if (G.players[j].n > 0) return j;
  }
  return i;
}

export function startRound(G, starter, rnd = Math.random) {
  G.round++;
  for (const p of G.players) { p.dice = []; for (let i = 0; i < p.n; i++) p.dice.push(rollDie(rnd)); p.dice.sort((a, b) => a - b); }
  G.turn = G.players[starter].n > 0 ? starter : after(G, starter);
  G.bid = null; G.said = []; G.reveal = null;
}

// Does a die showing v count toward a bid on face f?
export const counts = (G, v, f) => v === f || (G.wild && v === 1 && f !== 1);
export const countIn = (G, dice, f) => dice.reduce((n, v) => n + (counts(G, v, f) ? 1 : 0), 0);
export const countAll = (G, f) => G.players.reduce((n, p) => n + countIn(G, p.dice, f), 0);

// A raise names more dice, or the same number of a higher face.
export function legalBid(G, q, f) {
  if (G.over || G.reveal) return false;
  if (!Number.isInteger(q) || !Number.isInteger(f) || f < 1 || f > 6 || q < 1 || q > totalDice(G)) return false;
  const b = G.bid;
  return !b || q > b.q || (q === b.q && f > b.f);
}

// The lowest legal bid on each face, for the picker. null where none is left.
export function lowestBid(G, f) {
  const b = G.bid, q = !b ? 1 : f > b.f ? b.q : b.q + 1;
  return q <= totalDice(G) ? q : null;
}

export function bid(G, q, f) {
  if (!legalBid(G, q, f)) return false;
  G.bid = { q, f, by: G.turn };
  G.said.push({ by: G.turn, q, f });
  G.turn = after(G, G.turn);
  return true;
}

export const canCall = G => !!G.bid && !G.over && !G.reveal;
export const canSpot = G => canCall(G) && G.spot !== 'none';

// "Liar!" (kind 'liar') or "Spot on" (kind 'spot'). Lifts the cups: works out who was wrong and
// takes the dice. The dice stay as rolled, for the screen to show, until nextRound().
export function call(G, kind = 'liar') {
  if (kind === 'spot' ? !canSpot(G) : !canCall(G)) return null;
  const { q, f, by } = G.bid, caller = G.turn, actual = countAll(G, f);
  const R = { kind, caller, bidder: by, q, f, actual, lost: [], gained: [], out: [], right: false, next: caller };
  if (kind === 'liar') {
    R.right = actual < q;
    R.lost = [R.right ? by : caller];
  } else {
    R.right = actual === q;
    if (!R.right) R.lost = [caller];
    else if (G.spot === 'others') R.lost = G.players.map((p, i) => i).filter(i => i !== caller && G.players[i].n > 0);
    else if (G.players[caller].n < G.start) R.gained = [caller];
  }
  // What the lifted cups say about each bidder: did they hold their share of the face they last bid?
  G.players.forEach((p, i) => {
    const last = G.said.filter(s => s.by === i).pop();
    if (!last || !p.dice.length) return;
    const honest = countIn(G, p.dice, last.f) >= p.dice.length * chance(G, last.f) + 0.4;
    G.trust[i] = G.trust[i] * 0.7 + (honest ? 1 : 0) * 0.3;
  });
  for (const i of R.lost) { G.players[i].n--; if (!G.players[i].n) R.out.push(i); }
  for (const i of R.gained) G.players[i].n++;
  // Whoever lost a die starts the next round (the caller, after a Spot on); a player who is out passes it on.
  const starter = kind === 'liar' ? R.lost[0] : caller;
  R.next = G.players[starter].n > 0 ? starter : after(G, starter);
  if (alive(G) === 1) { G.over = true; G.winner = G.players.findIndex(p => p.n > 0); }
  G.reveal = R;
  return R;
}

export function nextRound(G, rnd = Math.random) {
  if (!G.reveal || G.over) return false;
  startRound(G, G.reveal.next, rnd);
  return true;
}

// ---------- odds ----------

// The chance one unseen die counts toward face f.
export const chance = (G, f) => (G.wild && f !== 1 ? 1 / 3 : 1 / 6);

// dist[k] = chance exactly k of n dice count, each with chance p.
function binom(n, p) {
  let d = [1];
  for (let i = 0; i < n; i++) {
    const e = new Array(d.length + 1).fill(0);
    for (let k = 0; k < d.length; k++) { e[k] += d[k] * (1 - p); e[k + 1] += d[k] * p; }
    d = e;
  }
  return d;
}
function mix(a, b) {
  const d = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) d[i + j] += a[i] * b[j];
  return d;
}

// How many dice of face f the players other than `me` hold: the chance of each count.
// `read` is how much a bid is believed (scaled by how honest that player's bids have proved): a player who has bid a face this round is taken to be
// likelier to hold it (0 = not at all), and one who has only bid other faces, a little less likely.
const lean = (p, by) => { const e = Math.exp(by); return p * e / (1 - p + p * e); };
export function others(G, me, f, read = 0) {
  let d = [1];
  const base = chance(G, f);
  G.players.forEach((p, i) => {
    if (i === me || !p.n) return;
    let pr = base;
    if (read) {
      const mine = G.said.filter(s => s.by === i);
      const by = read * (G.trust ? G.trust[i] : 1);
      // Whoever first named a face says the most about their dice; raising someone else's face says less.
      const first = G.said.find(s => s.f === f);
      if (mine.some(s => s.f === f)) pr = lean(base, first && first.by === i ? by : by * T.echo);
      else if (mine.length) pr = lean(base, -by / 4);
    }
    d = mix(d, binom(p.n, pr));
  });
  return d;
}

// The chance, as seat `me` sees it, that at least q dice count toward f (and that exactly q do).
export function odds(G, me, q, f, read = 0) {
  const own = countIn(G, G.players[me].dice, f), d = others(G, me, f, read);
  let atLeast = 0, exact = 0;
  for (let k = 0; k < d.length; k++) { if (own + k >= q) atLeast += d[k]; if (own + k === q) exact = d[k]; }
  return { own, atLeast, exact, unseen: d.length - 1 };
}

// What someone who has seen no dice would give the bid.
function publicOdds(G, q, f) {
  const d = binom(totalDice(G), chance(G, f));
  let t = 0;
  for (let k = q; k < d.length; k++) t += d[k];
  return t;
}

// ---------- computer players ----------
// The numbers the players are tuned by; tools/opponents/liarsdice.mjs measures them.
export const T = { trust: 0.85, reach: 1.15, open: 0.62, called: 0.7, later: 0, steep: 10, mid: 0.25, read: 1.4, readM: 0.7, floor: 0.2, echo: 0.5 };
// Each returns { kind: 'bid', q, f } | { kind: 'liar' } | { kind: 'spot' }.

function raises(G, span = 2) {
  const out = [], b = G.bid, top = totalDice(G);
  const from = b ? b.q : 1, to = Math.min(top, (b ? b.q : 1) + span);
  for (let q = from; q <= to; q++) for (let f = 1; f <= 6; f++) if (legalBid(G, q, f)) out.push({ q, f });
  return out;
}

// Easy: plays like someone new to the game. Goes by its own dice and a rough share of the rest,
// trusts bids a little too long and raises a little past what its dice support. Never reads the table.
function easy(G, me, rnd) {
  const P = G.players[me], unseen = totalDice(G) - P.n;
  const guess = f => countIn(G, P.dice, f) + unseen * chance(G, f);
  // How far the hidden dice usually stray from that share: its slack shrinks as the table does.
  const stray = f => Math.sqrt(unseen * chance(G, f) * (1 - chance(G, f)));
  let best = 2;
  for (let f = 2; f <= 6; f++) if (countIn(G, P.dice, f) > countIn(G, P.dice, best) || (countIn(G, P.dice, f) === countIn(G, P.dice, best) && rnd() < 0.5)) best = f;
  const b = G.bid;
  if (!b) return { kind: 'bid', q: Math.max(1, Math.round(guess(best) * 0.7)), f: best };
  if (b.q > guess(b.f) + T.trust * stray(b.f) + (rnd() < 0.3 ? 1 : 0)) return { kind: 'liar' };
  const q = lowestBid(G, best);
  if (q != null && q <= guess(best) + T.reach * stray(best)) return { kind: 'bid', q, f: best };
  // its favourite face is out of reach: one more of the face already bid, if there is one to bid
  if (b.q + 1 <= guess(b.f) + T.reach * stray(b.f) && legalBid(G, b.q + 1, b.f)) return { kind: 'bid', q: b.q + 1, f: b.f };
  return { kind: 'liar' };
}

// Medium: knows the odds from its own dice. Sets the risk of calling (the bid is true) against the
// risk of its safest raise (the raise is false and gets called), and takes the smaller.
function medium(G, me, rnd) {
  const b = G.bid;
  const scored = raises(G, b ? 1 : Math.ceil(totalDice(G) / 3)).map(r => ({ ...r, p: odds(G, me, r.q, r.f, T.readM).atLeast }));
  if (!b) {
    const ok = scored.filter(r => r.p >= T.open);
    const pick = ok.length ? ok.reduce((a, r) => (r.q > a.q || (r.q === a.q && r.p > a.p) ? r : a)) : scored.reduce((a, r) => (r.p > a.p ? r : a));
    return { kind: 'bid', q: pick.q, f: pick.f };
  }
  const now = odds(G, me, b.q, b.f, T.readM);
  if (G.spot !== 'none' && now.exact > 0.45) return { kind: 'spot' };
  if (!scored.length) return { kind: 'liar' };
  let top = scored.reduce((a, r) => (r.p > a.p ? r : a));
  if (rnd() < 0.08) top = scored[Math.floor(rnd() * scored.length)];      // an honest mistake now and then
  if (now.atLeast < (1 - top.p) * T.called) return { kind: 'liar' };
  return { kind: 'bid', q: top.q, f: top.f };
}

// Hard: weighs each choice by what it risks. Reads what others have bid, judges how likely the
// next player is to challenge a raise, and prefers raises that are safe or that will be believed.
// `weigh` returns every choice with its worth, best first; the Hint uses the same numbers.
export function weigh(G, me) {
  const b = G.bid, n = alive(G), gain = 1 / Math.max(1, n - 1);
  const out = [];
  if (b) {
    const now = odds(G, me, b.q, b.f, T.read);
    out.push({ kind: 'liar', p: 1 - now.atLeast, worth: -now.atLeast + gain * (1 - now.atLeast) });
    if (G.spot !== 'none') out.push({ kind: 'spot', p: now.exact, worth: -(1 - now.exact) + now.exact * (G.spot === 'others' ? 1 : 0.8) });
  }
  // Left unchallenged, the bid comes round again higher: a cost that grows as the table shrinks.
  const later = -T.later / n;
  const floor = b ? 0 : Math.max(1, Math.floor(totalDice(G) * T.floor));
  for (const r of raises(G, b ? 2 : Math.ceil(totalDice(G) / 2))) {
    if (r.q < floor) continue;
    const o = odds(G, me, r.q, r.f, T.read);
    const doubt = 1 / (1 + Math.exp(T.steep * (publicOdds(G, r.q, r.f) - T.mid)));     // how likely the next player calls
    const worth = doubt * (-(1 - o.atLeast) + gain * o.atLeast) + (1 - doubt) * later;
    out.push({ kind: 'bid', q: r.q, f: r.f, p: o.atLeast, own: o.own, doubt, worth });
  }
  return out.sort((a, c) => c.worth - a.worth);
}

function hard(G, me, rnd) {
  const all = weigh(G, me);
  // Among choices as good as the best, pick at random, so it can't be read like a table.
  const near = all.filter(c => c.worth >= all[0].worth - 0.03);
  const c = near[Math.floor(rnd() * near.length)];
  return c.kind === 'bid' ? { kind: 'bid', q: c.q, f: c.f } : { kind: c.kind };
}

export function choose(G, me, level = 'medium', rnd = Math.random) {
  const c = (level === 'easy' ? easy : level === 'hard' ? hard : medium)(G, me, rnd);
  if (c.kind === 'bid' && !legalBid(G, c.q, c.f)) return G.bid ? { kind: 'liar' } : { kind: 'bid', q: 1, f: 2 };
  if (c.kind !== 'bid' && !G.bid) return { kind: 'bid', q: 1, f: 2 };
  return c;
}

export function play(G, c) {
  return c.kind === 'bid' ? bid(G, c.q, c.f) : call(G, c.kind);
}

// ---------- words ----------

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const numWord = n => NUM[n] || String(n);
// "four 5s", "one 6"
export const bidWords = (q, f) => `${numWord(q)} ${f}${q === 1 ? '' : 's'}`;

// "about 2 times in 3"
export function oddsWords(p) {
  if (p >= 0.97) return 'almost always';
  if (p <= 0.03) return 'almost never';
  const table = [[1, 10], [1, 6], [1, 5], [1, 4], [1, 3], [2, 5], [1, 2], [3, 5], [2, 3], [3, 4], [4, 5], [5, 6], [9, 10]];
  let best = table[0];
  for (const t of table) if (Math.abs(t[0] / t[1] - p) < Math.abs(best[0] / best[1] - p)) best = t;
  return `about ${best[0]} time${best[0] === 1 ? '' : 's'} in ${best[1]}`;
}

const held = n => (n ? numWord(n) : 'none');
const rest = n => (n === 1 ? 'the other die needs' : `the other ${n} dice need`);

// The Hint: the choice Hard would make for this seat, and why, in a sentence. Where the bids
// already made change the odds from what the dice alone would give, it says so.
export function hint(G, me = G.turn) {
  if (G.over || G.reveal) return null;
  const c = weigh(G, me)[0];
  if (!c) return null;
  const b = G.bid;
  const happens = (p, plain) => `${Math.abs(p - plain) > 0.08 ? 'Going by the bids so far, that happens' : 'That happens'} ${oddsWords(p)}.`;
  if (c.kind === 'liar') {
    const o = odds(G, me, b.q, b.f);
    return { ...c, text: `Call “Liar!” You hold ${held(o.own)} toward ${bidWords(b.q, b.f)}, so ${rest(o.unseen)} ${numWord(b.q - o.own)} more. ${happens(1 - c.p, o.atLeast)}` };
  }
  if (c.kind === 'spot') return { ...c, text: `Call “Spot on.” Exactly ${bidWords(b.q, b.f)} is right ${oddsWords(c.p)}.` };
  const need = c.q - c.own;
  const why = need <= 0 ? 'Your own dice already make it true.'
    : `You hold ${held(c.own)}, so ${rest(totalDice(G) - G.players[me].n)} ${numWord(need)} more. ${happens(c.p, odds(G, me, c.q, c.f).atLeast)}`;
  return { ...c, text: `Bid ${bidWords(c.q, c.f)}. ${why}` };
}
