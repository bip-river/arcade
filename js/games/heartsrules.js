// Hearts: the rules and the computer players, with no screen. Four players, one deck,
// thirteen cards each. Lowest score wins.
//
// Seats go round the table in the order play goes: 0 is you (bottom), 1 on your left,
// 2 across, 3 on your right. A card is 0..51 as in core/cards.js: rank (id >> 2) + 1,
// suit id & 3 (0 clubs, 1 diamonds, 2 hearts, 3 spades). Aces are high.
//
// Options (G.opts), from the New game sheet and the house rules:
//   target  100 or 50: the game ends when someone reaches it; 0: one hand only
//   moon    'choose' (the shooter takes 26 off or gives everyone else 26), 'others'
//           (everyone else gets 26), 'off' (hearts always count)
//   pass    'rotate' (left, right, across, keep), 'left', 'none'
//   jd      the jack of diamonds takes 10 off whoever wins it
//   first   no hearts or queen of spades on the first trick
//   lead    hearts can't be led until one has been played

import { mulberry32, shuffle } from '../core/util.js';

export const LEVELS = ['easy', 'medium', 'hard'];
export const CLUBS = 0, DIAMONDS = 1, HEARTS = 2, SPADES = 3;
export const card = (rank, suit) => ((rank - 1) << 2) | suit;   // rank 1..13, ace = 1
export const suitOf = c => c & 3;
export const rankOf = c => (c >> 2) + 1;
export const high = c => { const r = rankOf(c); return r === 1 ? 14 : r; };   // ace high
export const TWO_CLUBS = card(2, CLUBS);
export const QUEEN = card(12, SPADES);
export const JACK_D = card(11, DIAMONDS);
export const DEFAULTS = { target: 100, moon: 'choose', pass: 'rotate', jd: false, first: true, lead: true };
export const PASS_NAMES = ['left', 'right', 'across', 'keep'];
const OFFSET = { left: 1, right: 3, across: 2 };

export const isPoint = c => suitOf(c) === HEARTS || c === QUEEN;
export const cardPoints = (c, opts = DEFAULTS) => (suitOf(c) === HEARTS ? 1 : c === QUEEN ? 13 : opts.jd && c === JACK_D ? -10 : 0);
export const sortHand = h => h.slice().sort((a, b) => (suitOf(a) - suitOf(b)) || (high(a) - high(b)));

export function newMatch({ seed = 1, ...opts } = {}) {
  const G = { seed, opts: { ...DEFAULTS, ...opts }, hand: 0, scores: [0, 0, 0, 0], won: null, history: [] };
  deal(G);
  return G;
}

// Which way the cards go this hand: 'left', 'right', 'across' or 'keep'.
export function passWay(G) {
  if (G.opts.pass === 'none') return 'keep';
  if (G.opts.pass === 'left') return 'left';
  return PASS_NAMES[(G.hand - 1) % 4];
}
export const passTo = (G, p) => (p + OFFSET[passWay(G)]) % 4;

export function deal(G) {
  G.hand += 1;
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i), mulberry32(G.seed * 7919 + G.hand));
  G.hands = [0, 1, 2, 3].map(p => sortHand(deck.slice(p * 13, p * 13 + 13)));
  G.taken = [[], [], [], []];
  G.trick = [];          // [{ p, c }] in the order played
  G.last = null;         // the last finished trick: { cards: [{p, c}], winner }
  G.tricks = 0;
  G.broken = false;
  G.played = [];         // every card played this hand, in order
  G.voids = [0, 1, 2, 3].map(() => [false, false, false, false]);   // [player][suit], as seen by everyone
  G.passing = passWay(G) === 'keep' ? null : [null, null, null, null];   // chosen cards, until all four have chosen
  G.received = null;     // after the pass: what each player was given
  G.passed = null;       // after the pass: what each player gave
  G.over = null;         // the hand's result once all 13 tricks are played
  G.moonAsk = null;      // a person who shot the moon and must choose
  G.turn = G.passing ? null : G.hands.findIndex(h => h.includes(TWO_CLUBS));
  return G;
}

// ---------- passing ----------

export function choosePass(G, p, cards) {
  if (!G.passing || G.passing[p]) throw new Error('not passing');
  if (cards.length !== 3 || new Set(cards).size !== 3 || !cards.every(c => G.hands[p].includes(c))) throw new Error('pass three of your cards');
  G.passing[p] = cards.slice();
  if (G.passing.every(Boolean)) {
    const got = [[], [], [], []];
    for (let q = 0; q < 4; q++) {
      const to = passTo(G, q);
      got[to] = G.passing[q];
      G.hands[q] = G.hands[q].filter(c => !G.passing[q].includes(c));
    }
    for (let q = 0; q < 4; q++) G.hands[q] = sortHand([...G.hands[q], ...got[q]]);
    G.received = got;
    G.passed = G.passing;
    G.passing = null;
    G.turn = G.hands.findIndex(h => h.includes(TWO_CLUBS));
  }
  return G;
}

// ---------- playing ----------

export const led = G => (G.trick.length ? suitOf(G.trick[0].c) : null);

export function legal(G, p = G.turn) {
  if (G.passing || G.over || p !== G.turn) return [];
  const h = G.hands[p], o = G.opts;
  if (!G.trick.length) {
    if (G.tricks === 0) return h.includes(TWO_CLUBS) ? [TWO_CLUBS] : h.slice();
    if (o.lead && !G.broken) {
      const safe = h.filter(c => suitOf(c) !== HEARTS);
      if (safe.length) return safe;
    }
    return h.slice();
  }
  const follow = h.filter(c => suitOf(c) === led(G));
  if (follow.length) return follow;
  if (G.tricks === 0 && o.first) {
    const clean = h.filter(c => !isPoint(c));
    if (clean.length) return clean;
  }
  return h.slice();
}

// The player who is winning the trick so far.
export function winning(trick) {
  if (!trick.length) return null;
  const s = suitOf(trick[0].c);
  let w = trick[0];
  for (const t of trick) if (suitOf(t.c) === s && high(t.c) > high(w.c)) w = t;
  return w.p;
}
export const trickPoints = (cards, opts = DEFAULTS) => cards.reduce((n, c) => n + cardPoints(c, opts), 0);

// Play a card. Returns what happened: { type: 'play', p, c, done?: { winner, points }, over? }
export function play(G, c) {
  const p = G.turn;
  if (!legal(G).includes(c)) throw new Error('not a legal card');
  if (G.trick.length && suitOf(c) !== led(G)) G.voids[p][led(G)] = true;
  G.hands[p] = G.hands[p].filter(x => x !== c);
  G.trick.push({ p, c });
  G.played.push(c);
  if (suitOf(c) === HEARTS) G.broken = true;
  const ev = { type: 'play', p, c };
  if (G.trick.length < 4) { G.turn = (p + 1) % 4; return ev; }
  const w = winning(G.trick), cards = G.trick.map(t => t.c);
  G.taken[w].push(...cards);
  G.last = { cards: G.trick, winner: w };
  ev.done = { winner: w, points: trickPoints(cards, G.opts), queen: cards.includes(QUEEN), hearts: cards.filter(x => suitOf(x) === HEARTS).length };
  G.trick = [];
  G.tricks += 1;
  G.turn = w;
  if (G.tricks === 13) ev.over = endHand(G);
  return ev;
}

// Points each player took this hand, before any moon.
export const handPoints = G => G.taken.map(t => trickPoints(t, G.opts));
const pureMoon = t => t.includes(QUEEN) && t.filter(c => suitOf(c) === HEARTS).length === 13;

function endHand(G) {
  const raw = handPoints(G);
  const shooter = G.opts.moon === 'off' ? -1 : G.taken.findIndex(pureMoon);
  const o = { raw, shooter: shooter < 0 ? null : shooter, add: raw.slice(), way: null };
  G.over = o;
  G.turn = null;
  if (o.shooter == null) return finishHand(G);
  if (G.opts.moon === 'others') return applyMoon(G, 'others');
  return o;   // 'choose': the screen asks a person (moonAsk) or calls bestMoon for a computer
}

// What a moon shot does: 'others' gives the other three 26 each; 'self' takes 26 off the
// shooter. A jack of diamonds still counts for whoever won it.
export function moonAdds(G, way) {
  const s = G.over.shooter, jd = G.opts.jd;
  return [0, 1, 2, 3].map(p => {
    const j = jd && G.taken[p].includes(JACK_D) ? -10 : 0;
    if (way === 'others') return p === s ? j : 26 + j;
    return p === s ? -26 + j : G.over.raw[p];
  });
}
export function applyMoon(G, way) {
  const o = G.over;
  o.way = way;
  o.add = moonAdds(G, way);
  G.moonAsk = null;
  return finishHand(G);
}
// For a shooter who is a computer: the way that leaves it best placed.
export function bestMoon(G) {
  const s = G.over.shooter;
  const rate = way => {
    const add = moonAdds(G, way), sc = G.scores.map((v, p) => v + add[p]);
    const ends = G.opts.target === 0 || sc.some(v => v >= G.opts.target);
    const lowOther = Math.min(...sc.filter((_, p) => p !== s));
    if (ends) return sc[s] < lowOther ? 1000 : sc[s] === lowOther ? 0 : -1000 + (lowOther - sc[s]);
    return lowOther - sc[s];
  };
  const a = rate('others'), b = rate('self');
  // Equal otherwise: a leader wants the game over sooner, so gives the 26 away.
  if (a === b) return G.scores[s] < Math.min(...G.scores.filter((_, p) => p !== s)) ? 'others' : 'self';
  return a > b ? 'others' : 'self';
}

function finishHand(G) {
  const o = G.over;
  G.scores = G.scores.map((v, p) => v + o.add[p]);
  G.history.push(o.add.slice());
  const t = G.opts.target;
  if (t === 0 || G.scores.some(v => v >= t)) {
    const low = Math.min(...G.scores), best = [0, 1, 2, 3].filter(p => G.scores[p] === low);
    // With a target, a tie for lowest plays on; one hand only ends as it is.
    if (t === 0 || best.length === 1) { G.won = best.length === 1 ? best[0] : -1; G.winners = best; }
  }
  return o;
}

// ---------- the computer players ----------
//
// None of them looks at another hand. What they know is their own cards, the cards played,
// and who has shown they are out of a suit (G.voids). Easy plays what's safe this moment;
// Medium ducks, dumps danger and passes well; Hard also remembers what is still out,
// leads cards that can't win, and plays for and against the moon.

// Switches for measuring (tools/opponents/hearts.mjs); all on in the game.
export const TUNE = { moonPass: true, moon: true, spoil: true, hardLead: true, hardFollow: true, search: true };

const rnd = (G, p, salt) => mulberry32((G.seed * 31 + G.hand * 977 + G.played.length * 53 + p * 7 + salt) >>> 0)();
const bySuit = (h, s) => h.filter(c => suitOf(c) === s);
const lowest = cs => cs.reduce((a, b) => (high(b) < high(a) ? b : a));
const highest = cs => cs.reduce((a, b) => (high(b) > high(a) ? b : a));
// Cards of a suit that p hasn't seen: not in p's hand, not played.
export const outstanding = (G, p, s) => {
  const out = [];
  for (let r = 1; r <= 13; r++) { const c = card(r, s); if (!G.hands[p].includes(c) && !G.played.includes(c)) out.push(c); }
  return out;
};
const queenOut = (G, p) => !G.played.includes(QUEEN) && !G.hands[p].includes(QUEEN);

// Pass three cards.
export function pickPass(G, p, level = 'medium') {
  const h = G.hands[p].slice();
  if (level === 'easy') return h.slice().sort((a, b) => high(b) - high(a) + (rnd(G, p, high(a)) - 0.5) * 6).slice(0, 3);
  if (level === 'hard' && TUNE.moonPass && moonHand(h)) return h.slice().sort((a, b) => high(a) - high(b)).slice(0, 3);
  const keep = new Set(), give = [];
  const spades = bySuit(h, SPADES), lowSpades = spades.filter(c => high(c) < 12).length;
  const danger = c => {
    const s = suitOf(c), v = high(c);
    if (c === QUEEN) return lowSpades >= 4 ? 2 : 40;
    if (s === SPADES && v > 12) return h.includes(QUEEN) || lowSpades < 4 ? 30 + v : 4;
    if (s === SPADES) return 0;
    let d = v;
    if (s === HEARTS) d += v > 10 ? 6 : 0;
    // short clubs and diamonds are worth emptying, so you can throw away early
    const n = bySuit(h, s).length;
    if (s !== HEARTS && n <= 2) d += 8 - n * 2;
    if (c === TWO_CLUBS) d -= 20;
    if (G.opts.jd && c === JACK_D) d -= 15;
    return d;
  };
  const order = h.filter(c => !keep.has(c)).sort((a, b) => danger(b) - danger(a));
  for (const c of order) { if (give.length < 3) give.push(c); }
  return give;
}
// A hand worth trying to take every point with (Hard only).
const moonHand = h => {
  const hearts = bySuit(h, HEARTS), top = h.filter(c => high(c) >= 12).length;
  return hearts.length >= 6 && hearts.filter(c => high(c) >= 11).length >= 3 && top >= 7;
};

// Who has taken points so far this hand.
const takers = G => [0, 1, 2, 3].filter(p => G.taken[p].some(isPoint));

// The card a computer plays, with a short reason a hint can show.
export function chooseCard(G, level = 'medium') {
  const p = G.turn, ms = legal(G, p);
  if (ms.length === 1) return { c: ms[0], why: ms[0] === TWO_CLUBS ? 'The 2 of clubs always starts the hand.' : 'It’s your only card that can be played.' };
  if (level === 'easy') return easyCard(G, p, ms);
  const quick = smartCard(G, p, ms, level === 'hard');
  if (level !== 'hard' || !TUNE.search) return quick;
  const c = search(G, p, ms);
  return { c, why: c === quick.c ? quick.why : explain(G, p, c) };
}

// ---------- Hard: look ahead ----------
//
// Hard deals the unseen cards out many ways that fit what it knows (who is out of which
// suit, and where the three cards it passed went), plays each one out with the Medium
// player's rules for everyone, and keeps the card that cost it least on average. It never
// looks at the real hands.

export const SAMPLES = 28;

function search(G, p, ms) {
  const rand = mulberry32((G.seed * 131 + G.hand * 7 + G.played.length * 977 + p) >>> 0);
  const cost = new Map(ms.map(c => [c, 0]));
  for (let k = 0; k < SAMPLES; k++) {
    const hands = guessHands(G, p, rand);
    if (!hands) break;
    for (const c of ms) cost.set(c, cost.get(c) + rollout(G, p, hands, c));
  }
  let best = ms[0];
  for (const c of ms) if (cost.get(c) < cost.get(best) - 1e-9) best = c;
  return best;
}

// One way the unseen cards could lie, or null if none fits after a few tries.
export function guessHands(G, p, rand) {
  const seen = new Set([...G.hands[p], ...G.played]);
  const need = G.hands.map(h => h.length);
  const out = [[], [], [], []];
  out[p] = G.hands[p].slice();
  // the cards p passed are with the player they went to, until played
  const pinned = new Set();
  if (G.passed && G.passed[p]) {
    const to = passTo(G, p);
    for (const c of G.passed[p]) if (!G.played.includes(c)) { out[to].push(c); pinned.add(c); }
  }
  const rest = [];
  for (let c = 0; c < 52; c++) if (!seen.has(c) && !pinned.has(c)) rest.push(c);
  for (let t = 0; t < 30; t++) {
    const h = out.map(x => x.slice());
    const cards = shuffle(rest.slice(), rand);
    // most constrained suits first
    cards.sort((a, b) => count(G, p, a) - count(G, p, b));
    let ok = true;
    for (const c of cards) {
      const s = suitOf(c);
      const can = [0, 1, 2, 3].filter(q => q !== p && h[q].length < need[q] && !G.voids[q][s]);
      if (!can.length) { ok = false; break; }
      h[can[Math.floor(rand() * can.length)]].push(c);
    }
    if (ok) return h;
  }
  return null;
}
const count = (G, p, c) => [0, 1, 2, 3].filter(q => q !== p && !G.voids[q][suitOf(c)]).length;

// Play the hand out from here with c, everyone on Medium's rules. Returns what it cost p:
// its points less the others' average, so a moon shot counts as it should.
function rollout(G, p, hands, c) {
  const R = {
    seed: G.seed, hand: G.hand, opts: { ...G.opts, moon: 'off' }, scores: [0, 0, 0, 0], history: [], won: null,
    hands: hands.map(h => h.slice()), taken: G.taken.map(t => t.slice()), trick: G.trick.slice(), last: null, tricks: G.tricks, broken: G.broken,
    played: G.played.slice(), voids: G.voids.map(v => v.slice()), passing: null, passed: G.passed, over: null, turn: p,
  };
  play(R, c);
  while (!R.over) {
    const q = R.turn, ls = legal(R, q);
    play(R, ls.length === 1 ? ls[0] : smartCard(R, q, ls, false).c);
  }
  const raw = handPoints(R);
  const shot = G.opts.moon === 'off' ? -1 : R.taken.findIndex(pureMoon);
  if (shot >= 0) return shot === p ? -26 : 26 - 52 / 3;
  return raw[p] - (raw.reduce((a, b) => a + b) - raw[p]) / 3;
}

// Words for a card Hard chose by looking ahead.
function explain(G, p, c) {
  if (!G.trick.length) return `Lead the ${nameOf(c)}. Played out many ways, it costs you the fewest points.`;
  const w = G.trick.find(t => t.p === winning(G.trick)).c;
  if (suitOf(c) === led(G)) {
    if (high(c) < high(w)) return `Play under the ${nameOf(w)} so you don’t take the trick.`;
    return `Take it with the ${nameOf(c)}. Played out many ways, that costs you the fewest points.`;
  }
  if (c === QUEEN) return `You’re out of ${SUIT_WORDS[led(G)]}. Get rid of the queen of spades.`;
  return `You’re out of ${SUIT_WORDS[led(G)]}. Throw away the ${nameOf(c)}.`;
}

function easyCard(G, p, ms) {
  const r = rnd(G, p, 5);
  if (r < 0.3) return { c: ms[Math.floor(rnd(G, p, 9) * ms.length)], why: '' };
  if (!G.trick.length) return { c: lowest(ms), why: '' };
  if (suitOf(ms[0]) === led(G) || ms.every(c => suitOf(c) === led(G))) {
    const w = G.trick.find(t => t.p === winning(G.trick)).c, under = ms.filter(c => high(c) < high(w));
    return { c: under.length ? highest(under) : lowest(ms), why: '' };
  }
  const pts = ms.filter(isPoint);
  return { c: pts.length && r < 0.75 ? highest(pts) : highest(ms), why: '' };
}

function smartCard(G, p, ms, hard) {
  const h = G.hands[p], trick = G.trick, lastToPlay = trick.length === 3;
  const qOut = queenOut(G, p);
  const mine = G.taken[p].some(isPoint), got = takers(G);
  // Hard: going for the moon? Only while nobody else has a point and the hand still looks strong.
  const shooting = hard && TUNE.moon && G.opts.moon !== 'off' && G.tricks >= 1 && got.length === 1 && got[0] === p &&
    trickPoints(G.taken[p]) >= 8 && h.filter(c => high(c) >= 11).length >= Math.ceil(h.length / 2);
  // Hard: someone else could shoot the moon; take a point to stop them.
  const rival = hard && TUNE.spoil && G.opts.moon !== 'off' && got.length === 1 && got[0] !== p && trickPoints(G.taken[got[0]], { jd: false }) >= 14 && G.tricks >= 6 ? got[0] : null;

  if (!trick.length) return lead(G, p, ms, hard && TUNE.hardLead, qOut, shooting);
  const s = led(G), w = trick.find(t => t.p === winning(trick)).c, pts = trickPoints(trick.map(t => t.c), G.opts);
  const following = suitOf(ms[0]) === s;

  if (following) {
    const under = ms.filter(c => high(c) < high(w));
    const over = ms.filter(c => high(c) > high(w));
    if (shooting && over.length) return { c: highest(over), why: '' };
    if (rival != null && winning(trick) === rival && over.length && pts > 0) return { c: lowest(over), why: 'Take this trick so nobody can shoot the moon.' };
    if (s === SPADES && qOut) {
      // never hand over a chance to drop the queen on your king or ace
      const safe = ms.filter(c => high(c) < 12);
      const unders = safe.filter(c => high(c) < high(w));
      if (unders.length) return { c: highest(unders), why: 'Play a low spade. The queen of spades is still out.' };
      if (safe.length && !lastToPlay) return { c: highest(safe), why: 'Keep your high spades. The queen of spades is still out.' };
    }
    if (ms.includes(QUEEN) && winning(trick) !== p && high(w) > 12) return { c: QUEEN, why: 'Someone has already played higher. Drop the queen of spades on them.' };
    if (lastToPlay && pts <= 0) {
      const top = ms.filter(c => c !== QUEEN);
      if (top.length) {
        if (hard && pts < 0) return { c: highest(top), why: 'Take this trick: it has the jack of diamonds.' };
        return { c: highest(top), why: 'You play last and this trick has no points. Take it with your highest card.' };
      }
    }
    if (under.length) {
      const pick = highest(under.filter(c => c !== QUEEN).length ? under.filter(c => c !== QUEEN) : under);
      return { c: pick, why: `Play under the ${nameOf(w)} so you don’t take the trick.` };
    }
    // must win: get rid of the highest card, but never the queen if it can be helped
    if (lastToPlay || !pts) {
      const top = ms.filter(c => c !== QUEEN);
      return { c: highest(top.length ? top : ms), why: 'You can’t stay under. You’ll take it anyway, so use your highest card.' };
    }
    if (hard && TUNE.hardFollow) {
      // will a later player be forced over us? Only if they have none of the suit lower than ours.
      const left = 3 - trick.length, out = outstanding(G, p, s);
      const top = ms.filter(c => c !== QUEEN);
      if (!out.length || left === 0) return { c: highest(top.length ? top : ms), why: 'You’ll take this trick, so use your highest card.' };
    }
    return { c: lowest(ms), why: 'You can’t stay under. Play your lowest and hope someone plays higher.' };
  }

  // Out of the suit: throw something away.
  if (shooting) return { c: lowest(ms.filter(c => !isPoint(c)).length ? ms.filter(c => !isPoint(c)) : ms), why: '' };
  if (rival != null) {
    const clean = ms.filter(c => !isPoint(c)), pts = ms.filter(isPoint);
    if (winning(trick) === rival && clean.length) return { c: highest(clean), why: 'Keep points away from the player who has them all.' };
    if (winning(trick) !== rival && pts.length) return { c: pts.includes(QUEEN) ? QUEEN : highest(pts), why: 'Give a point to someone else, so nobody can shoot the moon.' };
  }
  if (ms.includes(QUEEN)) return { c: QUEEN, why: `You’re out of ${SUIT_WORDS[s]}. Get rid of the queen of spades.` };
  const bigSpades = ms.filter(c => suitOf(c) === SPADES && high(c) > 12);
  if (bigSpades.length && qOut) return { c: highest(bigSpades), why: `You’re out of ${SUIT_WORDS[s]}. Get rid of your high spade before the queen lands on it.` };
  const hearts = ms.filter(c => suitOf(c) === HEARTS);
  if (hearts.length) return { c: highest(hearts), why: `You’re out of ${SUIT_WORDS[s]}. Throw away your highest heart.` };
  // otherwise the card most likely to win a trick later: the highest card of the shortest suit
  const rated = ms.filter(c => !(G.opts.jd && c === JACK_D)).map(c => [c, high(c) * 2 - bySuit(h, suitOf(c)).length * 3 + (suitOf(c) === HEARTS ? 4 : 0)]);
  const pick = (rated.length ? rated : ms.map(c => [c, high(c)])).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  return { c: pick, why: `You’re out of ${SUIT_WORDS[s]}. Throw away a high card that could win a trick later.` };
}

function lead(G, p, ms, hard, qOut, shooting) {
  const h = G.hands[p];
  if (shooting) return { c: highest(ms), why: '' };
  const options = ms.map(c => {
    const s = suitOf(c), v = high(c), out = outstanding(G, p, s);
    // how many of the others still have the suit (from what's been seen)
    const live = [1, 2, 3].map(k => (p + k) % 4).filter(q => !G.voids[q][s]).length;
    let cost = v;                                  // lower is better
    const below = out.filter(x => high(x) < v).length;
    if (hard) cost = below * 2 + (out.length ? 0 : -3);      // a card nobody can go under is a sure taker
    if (s === SPADES) {
      if (h.includes(QUEEN)) cost += 30;           // don't lead spades holding the queen
      else if (v >= 12 && qOut) cost += 40;        // nor the king or ace while the queen is out
      else if (qOut) cost -= 4;                    // low spades flush the queen out
    }
    if (s === HEARTS) cost += 6;
    if (hard && live < 3 && out.length) cost += 8;  // someone is out of it and can throw points on you
    if (hard && !out.length) cost += 10;           // no other card of the suit is out: you'd win it alone
    if (G.opts.jd && c === JACK_D) cost += 5;
    return [c, cost];
  });
  const c = options.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  const s = suitOf(c);
  let why = `Lead your ${nameOf(c)}: a low card is unlikely to win the trick.`;
  if (s === SPADES && qOut && high(c) < 12) why = `Lead a low spade. It may force the queen of spades out.`;
  else if (hard && outstanding(G, p, s).every(x => high(x) > high(c))) why = `Lead the ${nameOf(c)}. Every ${SUIT_WORDS[s].slice(0, -1)} still out is higher, so it can’t win.`;
  return { c, why };
}

export const SUIT_WORDS = ['clubs', 'diamonds', 'hearts', 'spades'];
const RANK_WORDS = { 1: 'ace', 11: 'jack', 12: 'queen', 13: 'king' };
export const nameOf = c => `${RANK_WORDS[rankOf(c)] || rankOf(c)} of ${SUIT_WORDS[suitOf(c)]}`;

// A hint for the person: the Hard player's choice and why.
export function hint(G) {
  if (G.passing) {
    const cards = pickPass(G, G.turn ?? 0, 'medium');
    return { pass: cards, why: 'Pass your most dangerous cards: high spades and hearts, and the last cards of a short suit.' };
  }
  const r = chooseCard(G, 'hard');
  return { c: r.c, why: r.why || 'This is the safest card here.' };
}

// How far along the game is, for the music: the match and, within it, the hand.
export function progress(G) {
  const inHand = G.tricks / 13;
  if (!G.opts.target) return inHand;
  return Math.max(0, Math.min(1, Math.max(...G.scores) / G.opts.target * 0.8 + inHand * 0.2));
}

// A saved game is used only if it is whole: 52 different cards between hands, the trick
// and the taken piles.
export function valid(G) {
  if (!G || !Array.isArray(G.hands) || G.hands.length !== 4 || !Array.isArray(G.taken) || !Array.isArray(G.trick)) return false;
  if (!Array.isArray(G.scores) || G.scores.length !== 4 || !G.opts) return false;
  const all = [...G.hands.flat(), ...G.taken.flat(), ...G.trick.map(t => t.c)];
  if (all.length !== 52 || new Set(all).size !== 52 || !all.every(c => Number.isInteger(c) && c >= 0 && c < 52)) return false;
  return true;
}
