// Orrery's progress across games: seals, ranks, firsts and bests (Jack's picks, 2026-12-10,
// "progress should feel earned", "pride without anger").
//
// Every chart has three seals. Seal 1: meet the chart's goal; lit stars carry over from
// game to game, so it is always reachable, and it is the only seal anything waits for.
// Seals 2 and 3 are feats, and count only on a run: a chart lit from its first star to its
// goal within one game. The voyage is in machines (today the voyage's legs stand in for
// them); the next opens once the one before holds OPEN of its seals. Your seals add up to a
// rank. Nothing is ever taken away.
//
// No screen here, so the tests and the robot can use it. A chart is named by an id,
// 'orrery:12' (machine id, then the chart's number), so machines can come later.

import { LEG, LEGS, legInfo, isDaily, partAt, partsAt, partNew } from './pinballsky.js';

export const OPEN = 7 / 15;            // share of a machine's seals that opens the next
export const MACHINE = 'orrery';
export const chartId = n => `${MACHINE}:${n}`;
export const machineOf = n => Math.floor((Math.max(1, n | 0) - 1) / LEG);   // stand-in: a voyage leg
export const LEG_CHARTS = LEG;
export const chartsOf = m => Array.from({ length: LEG_CHARTS }, (_, i) => m * LEG_CHARTS + i + 1);
export const needToOpen = m => Math.ceil(chartsOf(m).length * 3 * OPEN);
export const machineName = m => legInfo(m * LEG + 1).name;

// ---------- table parts ----------
// The parts on in a game: those the voyage has reached (`frontier`, the voyage's chart), and
// any that the chart's own missions need (Tonight's sky can bring a leg's planets early).
const NEEDS = { bank: 'moons' };
export function partsFor(frontier, n) {
  const have = partsAt(Math.max(1, frontier | 0));
  for (const m of LEGS[legInfo(n).index % LEGS.length].planets) if (NEEDS[m.kind] && !have.includes(NEEDS[m.kind])) have.push(NEEDS[m.kind]);
  return have;
}
// The part a chart brings, to show in its demo the first time the voyage reaches it.
export const partOf = n => (isDaily(n) ? null : partNew(n));

// ---------- feats ----------
// Two per chart, chosen by the chart's number so they never change: seal 2 from the
// gentler kinds, seal 3 from the harder. Each knows its words and how it is met.
export const FEATS = {
  first: { text: f => `Draw ${f.fig.replace(/^The /, 'the ')} first`, met: (f, r) => r.firstFig === f.fig },
  balls: { text: f => f.max === 1 ? 'Finish it on one ball' : `Finish it within ${f.max} balls`, met: (f, r) => r.drains < f.max },
  missions: { text: f => f.n === 1 ? 'Finish a mission on it' : `Finish ${f.n} missions on it`, met: (f, r) => r.missions >= f.n },
  chain: { text: f => `Light a chain of ${f.n} stars`, met: (f, r) => r.chain >= f.n },
  quick: { text: f => `Finish it within ${fmtSecs(f.secs)}`, met: (f, r) => r.secs <= f.secs },
};
const fmtSecs = s => s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} minute${s === 60 ? '' : 's'}`;
export const featText = f => FEATS[f.kind].text(f);
// Feats are tuned on the robot (tests/pinball.test.mjs measures them): seal 2 for most
// players on a good try, seal 3 for a good run.
function pick(n, salt) { let t = (n * 2654435761 + salt * 40503) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519) >>> 0; t = (t ^ (t >>> 13)) >>> 0; return t / 4294967296; }
export function featsOf(C) {
  const n = C.n, figs = (C.sections || []).filter(s => !s.real && !s.hidden).map(s => s.name);   // a real constellation came later; seals stay as they were
  const stars = (C.goalStars || C.panes || []).length;
  // a chain feat only on charts from the one that brings star chains
  const chains = isDaily(n) || n >= partAt('chain');
  const two = [
    figs.length ? { kind: 'first', fig: figs[Math.floor(pick(n, 1) * figs.length)] } : { kind: 'balls', max: 2 },
    { kind: 'balls', max: 2 },
    { kind: 'missions', n: 1 },
    chains ? { kind: 'chain', n: 10 } : { kind: 'balls', max: 2 },
  ];
  const three = [
    { kind: 'balls', max: 1 },
    { kind: 'quick', secs: Math.round(Math.max(60, stars * 2.4) / 15) * 15 },
    chains ? { kind: 'chain', n: 15 } : { kind: 'missions', n: 2 },
  ];
  const a = two[Math.floor(pick(n, 2) * two.length)];
  let b = three[Math.floor(pick(n, 3) * three.length)];
  if (b.kind === a.kind) b = three[(three.indexOf(b) + 1) % three.length];
  return [a, b];
}

// ---------- a run ----------
// What happened on a chart within this game, from its first star. Fed the rules' events.
export const newRun = (S, fresh) => ({ n: S.win, fresh, t0: S.t, score0: S.score, drains: 0, firstFig: null, missions: 0, chain: 0, comets: 0 });
export function track(run, events, S) {
  if (!run) return;
  for (const e of events) {
    if (e.type === 'drain') run.drains++;
    else if (e.type === 'constellation' && !run.firstFig) run.firstFig = e.name;
    else if (e.type === 'mdone') run.missions++;
    else if (e.type === 'comet') run.comets++;
  }
  if (S && S.chain && S.t - S.chain.t <= 1) run.chain = Math.max(run.chain, S.chain.n || 0);
}
// The result of a finished chart (its goal met), for the seals and the machines thread.
export function chartResult(S, C, run) {
  const r = run && run.fresh && run.n === C.n ? { ...run, secs: Math.round(S.t - run.t0), points: S.score - run.score0 } : null;
  return { id: chartId(C.n), n: C.n, goal: true, run: r, help: !!(S.help && (S.help.save || S.help.reach > 1)) };
}

// ---------- the record ----------
// rec = { v: 1, seals: { id: [s1, s2, s3] }, bests: { id: { points, balls, secs } }, firsts: [...] }
export const emptyRecord = () => ({ v: 1, seals: {}, bests: {}, firsts: [] });
export const sealsOf = (rec, n) => (rec.seals[chartId(n)] || [false, false, false]);
export const sealCount = rec => Object.values(rec.seals).reduce((a, s) => a + s.filter(Boolean).length, 0);
export const machineSeals = (rec, m) => chartsOf(m).reduce((a, n) => a + sealsOf(rec, n).filter(Boolean).length, 0);
export const isOpen = (rec, m) => m <= 0 || machineSeals(rec, m - 1) >= needToOpen(m - 1);
// Earns what a finished chart has earned. Returns what is new: seals (indexes) and the bests.
export function earn(rec, res, C) {
  if (isDaily(res.n)) return { seals: [], best: false, three: false };
  const id = res.id, had = [...(rec.seals[id] || [false, false, false])], now = [...had];
  now[0] = true;
  const feats = featsOf(C);
  if (res.run) feats.forEach((f, i) => { if (FEATS[f.kind].met(f, res.run)) now[i + 1] = true; });
  rec.seals[id] = now;
  let best = false;
  if (res.run) {
    const b = rec.bests[id] || {}, r = res.run;
    const nb = { points: Math.max(b.points || 0, r.points), balls: Math.min(b.balls || 99, r.drains + 1), secs: Math.min(b.secs || 1e9, r.secs) };
    best = !!rec.bests[id] && (nb.points > b.points || nb.balls < b.balls || nb.secs < b.secs);
    rec.bests[id] = nb;
  }
  const seals = now.map((s, i) => s && !had[i] ? i : -1).filter(i => i >= 0);
  return { seals, best, three: now.every(Boolean) && !had.every(Boolean), feats };
}
// A first, celebrated once: returns true the first time a key is seen.
export function first(rec, key) {
  if (rec.firsts.includes(key)) return false;
  rec.firsts.push(key);
  return true;
}

// ---------- ranks ----------
export const RANKS = [
  { name: 'Deckhand', at: 0 },
  { name: 'Lamplighter', at: 5 },
  { name: 'Navigator', at: 15 },
  { name: 'Cartographer', at: 30 },
  { name: 'Astronomer', at: 45 },
  { name: 'Master of the Orrery', at: 60 },
];
export function rankOf(rec) {
  const s = sealCount(rec);
  let i = 0;
  while (i + 1 < RANKS.length && s >= RANKS[i + 1].at) i++;
  const next = RANKS[i + 1];
  return { ...RANKS[i], index: i, seals: s, next: next ? { ...next, need: next.at - s } : null };
}

// ---------- where the voyage goes next ----------
// After chart n is finished: the next chart, or, when it would cross into a machine that
// isn't open yet, the chart of this machine with the most seals left to earn (lowest number
// first). `frontier` is the furthest chart reached.
export function nextChart(rec, n, frontier) {
  const to = n + 1, m = machineOf(to);
  if (machineOf(n) === m || isOpen(rec, m)) return { n: to, chase: to <= frontier && to !== frontier ? true : false };
  const here = chartsOf(machineOf(n));
  let best = here[0], left = -1;
  for (const c of here) { const l = sealsOf(rec, c).filter(x => !x).length; if (l > left) { left = l; best = c; } }
  return { n: best, chase: true, closed: m, need: needToOpen(machineOf(n)) - machineSeals(rec, machineOf(n)) };
}

// The kind words for a game that ended short of the goal: how close it came, and the next
// seal within reach.
export function nearMiss(rec, C, lit, need) {
  const short = need - lit;
  if (short <= 0) return '';
  const s = sealsOf(rec, C.n);
  return short <= 8 ? `${short} star${short === 1 ? '' : 's'} from finishing ${C.title}.` : s[0] ? '' : `${lit} of ${need} stars lit. They stay lit for next time.`;
}
