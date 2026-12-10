// Pinball: the rules and the physics, with nothing in them that touches the screen, so Node
// can test them. The table is 1 unit wide and 2 tall (a real playfield is about 1 to 2, and
// so is an iPhone held upright), with y running down the table. One unit is about 0.535 m.
//
// The game is a window to finish as much as a score to beat: every pane (star) the ball
// crosses lights and stays lit; a ball that has just struck something glows with that
// part's color and lights a wider path. Light every pane in a section and the section is finished; finish every
// section and the window is done, and the next window on the ladder opens. Three balls.
//
// Everything is in fixed steps (tick), with a seeded generator inside the state, so the
// same state stepped the same way always gives the same game.

import { mulberry32 } from '../core/util.js';
import { MACHINES, MACHINE_ORDER, LANE, ORBIT_X, OUT_L, OUT_R, ARCH, SLINGS, smooth, seg } from './pinballmachines.js';
import { FIGURES, KINDS, KIND_ORDER, PALETTES, BACKDROP, SIZE_MIN, SIZE_MAX, LEG, TWISTS, LEGS, legOf, legInfo, isDaily, partAt, STEPS, STORIES, STORY_NONE } from './pinballsky.js';

export const W = 1, H = 2;
export const R = 0.022;                 // the ball
export { LANE, ORBIT_X, OUT_L, OUT_R, ARCH, SLINGS, MACHINES, MACHINE_ORDER };
export const BALLS = 3;
// Finishing a chart earns a ball (Jack's pick, 2026-12-09), up to this many in a game.
export const EXTRA_MAX = 2;
export const ballsOf = S => BALLS + (S.extra || 0);
export const SAVE_SECS = 10;            // ball save after each launch
export const GENTLE = { save: 20, speed: 0.85 };   // the gentle table: a longer ball save, and a slower ball (speed is for the UI's clock)
export const SUB = 8;                   // physics steps to each tick
export let DRAG = 0.35, VMAX = 5.5;        // rolling loss per second, and the fastest a ball goes
export const tune = o => { if (o.drag != null) DRAG = o.drag; if (o.vmax != null) VMAX = o.vmax; };

// How it plays. Jack's picks on the options page (2026-12-09): a 6.5 degree slope at 80%
// speed, flipper snap 28 rad/s, bounce 45%, bumper kick 100%.
export const FEEL = { slope: 6.5, speed: 0.72, snap: 28, bounce: 0.45, kick: 1 };
export const gravity = (f = FEEL) => 9.81 * Math.sin(f.slope * Math.PI / 180) / 0.535;

// Points: the score is a record; the window is the goal.
// Things to chase. The multiplier: each orbit raises everything scored by one step, up to
// ×5, and it falls back to ×1 after `secs` without an orbit or when the ball drains.
// Jackpots: lit on the ramp whenever two or more balls are in play; planets struck meanwhile
// add to the value. Two collected light a super jackpot on the orbit for a while.
// Hurry-ups: every third figure drawn lights one shot (orbit and ramp by turns) with a value that
// counts down; reach it in time to collect. Star chains: stars lit close together run into a
// chain; every fifth link pays a growing bonus. Stars lit by a comet, a
// falling star or a nova's burst don't count: a chain is the ball's own sweep.
export const MULT = { max: 5, secs: 30 };
export const JACKPOT = { base: 5000, step: 2500, planet: 250, superAfter: 2, superSecs: 20, superX: 3 };
export const HURRY = { start: 5000, end: 1000, secs: 20, add: 2500, max: 12500, figs: 3 };
export const CHAIN = { gap: 0.6, every: 5, bonus: 250 };
// One thing at a time (Jack, 2026-12-09: "the game is throwing everything at you at once").
// A mission, a hurry-up, a comet and a meteor shower each ask something of the player, so
// only one of them runs at once, and never during multiball or the Grand Alignment. After
// one ends the table is quiet for CALM.gap seconds. A figure drawn while the table is busy
// gives no hurry-up; a shower that comes due waits its turn; so does a comet. A planet
// offers its mission whenever nothing else is running (the player chooses when, so no
// quiet gap is needed first).
export const CALM = { gap: 6 };
export function featured(S) {
  if (S.ms && S.ms.on) return 'mission';
  if (S.hurry) return 'hurry';
  if (S.comet) return 'comet';
  if (S.shower) return 'shower';
  if (S.align === 'on') return 'align';
  if (S.multi === 'on') return 'multi';
  return null;
}
export const isFree = S => !featured(S) && S.t >= ((S.calm && S.calm.until) || 0);
// The figure whose mission the sun offers (its section on the chart), or -1 when the sun
// is dark or something else is running (the art and the shot hands read this).
export const offering = S => { const M = S.ms; return M && M.sun && !M.on && S.align === 'off' && !featured(S) ? storyFig(S) : -1; };
// The sun takes a shot: to start a mission, as a mission's step, or for the Grand Alignment.
export const sunOpen = S => !S.tilt && (S.align === 'lit' || offering(S) >= 0 || !!(S.ms.on && S.ms.on.steps[S.ms.on.k].ev === 'sun'));
// The table parts on in this game (see PARTS); a game made without a list has them all.
// A part counts when the machine has it and, on a voyage, when it has arrived.
const HAS = { moons: () => TARGETS.length > 0, lock: () => !!RAMP, spinner: () => !!SPINNER };
export const partOn = (S, id) => (!HAS[id] || HAS[id]()) && (!S.parts || S.parts.includes(id));
// A machine's own words for the shared ones (the Astrolabe's hub is Orrery's sun).
export const word = t => (MACHINE && MACHINE.words && t ? MACHINE.words.reduce((s, [a, b]) => s.split(a).join(b), t) : t);
export const multOf = S => (S.mult && S.t < S.mult.until ? S.mult.x : 1);
export const hurryValue = (h, t) => Math.round((HURRY.end + (h.value - HURRY.end) * Math.max(0, 1 - (t - h.t0) / HURRY.secs)) / 10) * 10;
// Everything scored goes through here, so the multiplier counts for all of it.
function pay(S, base) { const p = Math.round(base * multOf(S)); S.score += p; return p; }
export const POINTS = { dial: 300, drum: 20, tune: 2500, spin: 40, lock: 500, bumper: 10, sling: 5, pane: 25, target: 100, bank: 750, loop: 200, climb: 300, figure: 500, picture: 5000, skill: 1000, mission: 2500, align: 10000, sun: 250 };

// ---------- the table ----------

// The machine in play (pinballmachines.js): its walls, flippers, planets, ramp and parts.
// Each is exported as a live binding, so the drawing and the robot read the same table.
const rampOf = r => {
  if (!r) return null;
  const pts = smooth(r.pts), len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1], mouth: r.mouth };
};
export let MACHINE, RAMP, BUMPERS, SUN, ARMS, TARGETS, FLIPPERS, SPINNER, WALLS, SPOTS, SHOTS, RING, DRUM, BEAM, DENSITY, blocked;
export const TURN = 100;
// Puts a machine on the table. Everything below reads it.
export function useMachine(id = 'orrery', again = false) {
  const M = MACHINES[id] || MACHINES.orrery;
  if (M === MACHINE && !again) return M;
  return setTable(M);
}
// A machine's chart may change its moving parts (Jack, 2026-12-10: "alter the machine a bit
// for each chart"): each hand-made chart (a plate) has its own version of the machine.
export const plateOf = n => { const B = MACHINES[MACHINE.id]; return B && B.variants ? B.variants[(Math.max(1, n | 0) - 1) % B.variants.length] : B; };
export function usePlate(n) { const V = plateOf(n); if (V && V !== MACHINE) setTable(V); return MACHINE; }
function setTable(M) {
  MACHINE = M;
  RAMP = rampOf(M.ramp);
  BUMPERS = M.planets; SUN = M.sun; TARGETS = M.targets; FLIPPERS = M.flippers; SPINNER = M.spinner;
  ARMS = BUMPERS.map(B => ({ r: Math.hypot(B.x - SUN.x, B.y - SUN.y), a: Math.atan2(B.y - SUN.y, B.x - SUN.x) }));
  WALLS = M.walls; SPOTS = M.spots; SHOTS = M.shots; RING = M.ring; DRUM = M.drum; BEAM = M.beam; DENSITY = M.density; blocked = M.blocked;
  return M;
}
export function onRamp(s) {
  const { pts, len } = RAMP;
  let i = 1;
  while (i < len.length - 1 && len[i] < s) i++;
  const a = pts[i - 1], b = pts[i], f = (s - len[i - 1]) / (len[i] - len[i - 1] || 1);
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * f, y: a[1] + dy * f, tx: dx / d, ty: dy / d };
}

// The planets turn round the sun together on their brass arms, once in TURN seconds; the
// BUMPERS above are where they start. During the Grand Alignment they turn three times as fast.
export const planetAt = (S, i) => { if (!MACHINE.turn || BUMPERS[i].fixed) return BUMPERS[i]; const a = ARMS[i].a + (S ? S.turn || 0 : 0); return { x: SUN.x + ARMS[i].r * Math.cos(a), y: SUN.y + ARMS[i].r * Math.sin(a), r: BUMPERS[i].r }; };

// Missions: one planet at a time glows; strike it to take on its task. Finish all three
// and the ramp lights for the Grand Alignment. Each round after asks half as much again.
// The planets change with each leg of the voyage (see LEGS); a later lap asks more.
export const MISSIONS = LEGS[0].planets;
export const missionsOf = S => { const L = legInfo(S ? S.win : 1); return LEGS[L.index % LEGS.length].planets.map(m => ({ ...m, need: Math.ceil(m.need * (1 + 0.25 * L.lap)) })); };
export const ALIGN_SECS = 45;
// Missions: shoot the sun to start one. After one, light RELIGHT.stars more stars to light
// the sun again (or wait RELIGHT.secs when the chart has fewer dark stars than that). No
// clock: finished within SPEED.secs pays up to the mission's value again. Three missions
// light the Grand Alignment, started from the sun too. Finishing one relights the ball save
// for GRACE seconds (the sun's grace). The skill shot brings STARLIGHT: for its seconds every
// star lights from twice as far.
export const RELIGHT = { stars: 12, secs: 30 }, SPEED = { secs: 60 }, GRACE = 15, STARLIGHT = { secs: 20, x: 2 }, MISSIONS_TO_ALIGN = 3;
export const SUN_R = 0.04, SUN_HOLD = 0.9;
// The bonus count as a ball ends: stars, figures and missions this ball, times one more for
// each mission. A tilted ball loses it.
export const BONUS = { star: 10, fig: 250, mission: 1000, maxX: 5 };
export const newMissions = (round = 0) => ({ sun: true, on: null, used: [], count: 0, round, relight: 0, offAt: 0 });
export const FLIP_LEN = 0.14, FLIP_R = 0.017;

useMachine('orrery');

// Inside the table (for panes and for drawing): under the arch and between the walls.
export function inTable(x, y) {
  if (x < 0.04 || x > 0.96 || y > 2.05) return false;
  if (y >= ARCH.cy) return true;
  const dx = (x - ARCH.cx) / ARCH.rx, dy = (y - ARCH.cy) / ARCH.ry;
  return dx * dx + dy * dy <= 1;
}
// Where panes can be lit: the playfield, not the plunger lane or the drain.
export const inField = (x, y) => inTable(x, y) && x < LANE - 0.01 && y < 1.64;

// ---------- skies ----------

// Chart n: its stars, grouped into constellations, each with a name and the lines that
// join it. The same n always gives the same sky. A lit ball lights every star it passes
// near; light all of a constellation's stars and it is drawn in; draw in every
// constellation and the chart is finished, and the next opens.
// Fixed parts a star must not sit under: the spinner, and each shot's pointing hand with the
// words written under it (see SHOTS in pinballfx.js). [x, y, clear radius]
// SPOTS (the machine's): fixed parts a star must not sit under: the spinner, and each shot's
// pointing hand with the words written under it. [x, y, clear radius]
export const NEAR = 0.025;              // how near a lit ball must pass to light a star
const OBJECTS = ['Lantern', 'Heron', 'Kettle', 'Anchor', 'Fox', 'Bell', 'Key', 'Sailboat', 'Willow', 'Hare', 'Comb', 'Kite',
  'Ladder', 'Fiddle', 'Owl', 'Teapot', 'Thimble', 'Pear', 'Swan', 'Compass', 'Spindle', 'Acorn', 'Lighthouse', 'Wren',
  'Shell', 'Mitten', 'Snail', 'Harp', 'Oar', 'Feather', 'Beehive', 'Tortoise', 'Moth', 'Hourglass', 'Pinecone', 'Otter',
  'Locket', 'Windmill', 'Sparrow', 'Candle', 'Trowel', 'Gull', 'Clover', 'Spoon', 'Stag', 'Bellows', 'Quill', 'Fern'];
// blocked(x, y) (the machine's): where a star would sit under a part, or where no ball can pass.
// Where the ball spends its time: seconds a minute in each 0.05 cell of the field, as a
// digit on a doubling scale (0 = never). Measured with the robot player over 80 games
// (tools: /tests/pinball.test.mjs checks the stars it gives are all within reach).
export const density = (x, y) => { const r = DENSITY[Math.floor(y * 20)]; return r ? +r[Math.max(0, Math.min(19, Math.floor(x * 20)))] || 0 : 0; };
export const STARS = 52;
// The charts as they were before 2026-12-09 (one scatter, eight clusters): kept so
// pictures kept then still draw as they were.
export function makeChart1(n) {
  const k = Math.max(1, n | 0), rnd = mulberry32(k * 7919 + 3);
  const stars = [], gap = 0.1;
  const add = (x, y, aim) => {
    if (!inField(x, y) || y > 1.58 || blocked(x, y)) return false;
    if (stars.some(q => Math.hypot(q.x - x, q.y - y) < gap)) return false;
    stars.push({ x, y, sec: -1, c: Math.floor(rnd() * 6), mag: 0.6 + rnd() * 0.4, aim: !!aim });
    return true;
  };
  // Stars for aimed shots: along the ramp, which a ball on it lights as it climbs, and up the
  // orbit lane. A good shot lights a run of them at once.
  const start = 0.08 + rnd() * 0.06;
  for (let f = start, put = 0; f < 0.96 && put < 9; f += 0.085 + rnd() * 0.03) {
    const p = onRamp(f * RAMP.total);
    if (add(p.x, p.y, true)) put++;
  }
  for (let y = 0.66 + rnd() * 0.05, put = 0; y < 1.0 && put < 3; y += 0.12) if (add(0.077, y, true)) put++;
  // The rest where the ball goes often enough that skill, not luck, finds them.
  for (let tries = 0; tries < 6000 && stars.length < STARS; tries++) {
    const x = 0.07 + rnd() * (LANE - 0.1), y = 0.08 + rnd() * 1.5, d = density(x, y);
    if (d < 5 || rnd() > (d - 3) / 4) continue;
    add(x, y, false);
  }
  // Constellations: seeds far apart, each star to its nearest seed.
  const m = 8, seeds = [stars[Math.floor(rnd() * stars.length)]];
  while (seeds.length < m) {
    let best = null, bd = -1;
    for (const q of stars) { const d = Math.min(...seeds.map(s => Math.hypot(s.x - q.x, s.y - q.y))); if (d > bd) { bd = d; best = q; } }
    seeds.push(best);
  }
  stars.forEach(q => { let bi = 0, bd = 9; seeds.forEach((s, i) => { const d = Math.hypot(s.x - q.x, s.y - q.y); if (d < bd) { bd = d; bi = i; } }); q.sec = bi; });
  const pool = OBJECTS.slice();
  const sections = seeds.map((s, i) => {
    const idx = stars.map((q, j) => (q.sec === i ? j : -1)).filter(j => j >= 0);
    // Joined by the shortest lines that link them all (a minimum spanning tree).
    const lines = [], tree = [idx[0]];
    while (tree.length < idx.length) {
      let best = null, bd = 9;
      for (const a of tree) for (const b of idx) if (!tree.includes(b)) { const d = Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y); if (d < bd) { bd = d; best = [a, b]; } }
      lines.push(best); tree.push(best[1]);
    }
    return { name: 'The ' + pool.splice(Math.floor(rnd() * pool.length), 1)[0], panes: idx, lines, col: i % 6 };
  });
  return { n: k, panes: stars, sections, near: (x, y, r = NEAR) => { const out = []; stars.forEach((q, i) => { if (Math.abs(q.x - x) < r && Math.abs(q.y - y) < r && Math.hypot(q.x - x, q.y - y) < r) out.push(i); }); return out; } };
}
// Chart n: a kind (where its stars gather), a painted sky, and constellations that are
// real figures (a heron, a lantern), each placed whole where a ball can reach it. Loose
// stars fill the kind's shape between them, and a run along the ramp and up the orbit
// lane is always there for aimed shots. Every star lit finishes the chart.
export function kindOf(n) {
  const k = Math.max(1, n | 0);
  if (k <= KIND_ORDER.length) return KIND_ORDER[k - 1];
  if (isDaily(k)) return KIND_ORDER[Math.floor(mulberry32(k * 131 + 7)() * KIND_ORDER.length)];
  // After the first meeting, a mix that never repeats the chart before.
  const rnd = mulberry32(k * 131 + 7), prev = kindOf(k - 1);
  const pool = KIND_ORDER.filter(x => x !== prev);
  return pool[Math.floor(rnd() * pool.length)];
}
export function twistOf(n) {
  const k = Math.max(1, n | 0), at = partAt('twists');
  if (isDaily(k)) return TWISTS[Math.floor(mulberry32(k * 977 + 1)() * TWISTS.length)];
  if (k < at) return null;
  if (k < at + TWISTS.length) return TWISTS[k - at];
  const rnd = mulberry32(k * 977 + 1), prev = twistOf(k - 1), pool = TWISTS.filter(x => x !== prev);
  return pool[Math.floor(rnd() * pool.length)];
}
// A pulsing star is bright a little more than half the time.
export const varOn = (q, t) => !q.vary || Math.sin(t * 2 * Math.PI / q.vary[0] + q.vary[1]) > -0.25;
// The turning sky sways round the sun, a third of a radian each way.
export const chartAngle = (C, t) => C.twist === 'turn' ? 0.3 * Math.sin(t * 2 * Math.PI / 40) : 0;
export const NOVA_R = 0.17;

export function makeChart(n) {
  const k = Math.max(1, n | 0), rnd = mulberry32(k * 7919 + 3 + MACHINE.salt), PL = MACHINE.plate, kind = (PL && PL.kind) || kindOf(k), K = KINDS[kind];
  const gauss = () => { let a = 0; for (let i = 0; i < 4; i++) a += rnd(); return (a - 2) / 0.577; };
  const stars = [];
  // The last chart of each leg is a grand one, the first after it a little smaller.
  const grand = k % LEG === 0;
  const size0 = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round((K.size + (rnd() - 0.5) * 8) * (grand ? 1.3 : 1)))), size = PL && PL.size ? PL.size : size0;
  const big = kind === 'giants';
  const okAt = (x, y, d0) => inField(x, y) && y <= 1.58 && !blocked(x, y) && density(x, y) >= d0;
  const clear = (x, y, gap, skip) => !stars.some((q, i) => (skip == null || q.fig !== skip) && Math.hypot(q.x - x, q.y - y) < gap);
  const put = (x, y, o = {}) => { stars.push({ x, y, sec: -1, c: Math.floor(rnd() * 6), mag: big ? 1 : 0.55 + rnd() * 0.4, aim: false, big, ...o }); };

  // The shape: where figures sit (anchors) and where loose stars gather (loose()).
  const flip = rnd() < 0.5;
  let shape = { kind };
  let anchors = [], loose;
  if (kind === 'band') {
    const a = [0.12, 1.45], b = [0.8, 0.18];
    if (flip) { a[0] = 0.82; b[0] = 0.12; }
    const at = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    shape = { kind, a, b, w: 0.11 };
    for (let i = 0; i < K.figures; i++) { const [x, y] = at((i + 0.5) / K.figures); const o = (i % 2 ? 1 : -1) * 0.07; anchors.push([x + nx * o, y + ny * o]); }
    loose = () => { const [x, y] = at(rnd()), o = gauss() * 0.065; return [x + nx * o, y + ny * o]; };
  } else if (kind === 'spiral') {
    const a0 = rnd() * Math.PI * 2, turn = flip ? -1 : 1;
    const arm = (j, f) => { const r = 0.12 + f * 0.5, a = a0 + j * Math.PI + turn * f * 4.2; return [SUN.x + Math.cos(a) * r * 0.85, SUN.y + Math.sin(a) * r * 1.35]; };
    shape = { kind, a0, turn };
    for (let i = 0; i < K.figures; i++) anchors.push(arm(i % 2, 0.25 + 0.7 * (i / K.figures)));
    loose = () => { const [x, y] = arm(rnd() < 0.5 ? 0 : 1, rnd()); return [x + gauss() * 0.025, y + gauss() * 0.03]; };
  } else {
    // Far-apart spots the ball visits: the figures' places (and the clusters' middles).
    const cand = [];
    for (let t = 0; t < 400; t++) { const x = 0.1 + rnd() * 0.68, y = 0.15 + rnd() * 1.35; if (okAt(x, y, 5)) cand.push([x, y]); }
    anchors = [cand[Math.floor(rnd() * cand.length)]];
    while (anchors.length < K.figures) {
      let best = null, bd = -1;
      for (const c of cand) { const d = Math.min(...anchors.map(q => Math.hypot(q[0] - c[0], (q[1] - c[1]) * 0.8))); if (d > bd) { bd = d; best = c; } }
      anchors.push(best);
    }
    if (kind === 'clusters') { shape = { kind, at: anchors.map(a => [...a]) }; loose = () => { const c = anchors[Math.floor(rnd() * anchors.length)]; return [c[0] + gauss() * 0.075, c[1] + gauss() * 0.1]; }; }
    else { shape = { kind, moon: [flip ? 0.24 : 0.7, 0.3] }; loose = () => [0.07 + rnd() * (LANE - 0.1), 0.08 + rnd() * 1.5]; }
  }

  // The figures: each placed whole, turned a little, near its anchor.
  if (PL && PL.figures != null) anchors = anchors.slice(0, PL.figures);
  const pool = FIGURES.slice(), sections = [];
  const scale = big ? 0.17 : kind === 'clusters' ? 0.11 : 0.13;
  // A machine may ask for a least number of figures: where the kind's anchors fall short (a
  // crowded table), more anchors are tried where the ball goes often, away from the figures.
  const least = Math.min(MACHINE.figures || 0, PL && PL.figures != null ? PL.figures : 99), spare = () => {
    const cand = [];
    for (let y = 0.15; y < 1.5; y += 0.05) for (let x = 0.1; x < LANE - 0.05; x += 0.05) if (okAt(x, y, 5) && clear(x, y, 0.16)) cand.push([x, y]);
    return cand.length ? cand[Math.floor(rnd() * cand.length)] : [0.47, 0.6];
  };
  for (let f = 0; pool.length && (f < anchors.length || (sections.length < least && f < anchors.length + 12)); f++) {
    if (f >= anchors.length) anchors.push(spare());
    // A machine may keep one figure inside a part (the Astrolabe's ring): the first figure
    // goes there, smaller, where the ball goes less often.
    const IN = f === 0 && MACHINE.inner, d0 = IN ? IN.d0 : 4, sc0 = IN ? IN.scale : 1;
    if (IN) anchors[0] = [IN.x, IN.y];
    const F = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    let placed = null, placedRot = 0, placedMir = 1;
    for (let t = 0; t < 80 && !placed; t++) {
      const j = 0.02 + t * 0.003, cx = anchors[f][0] + gauss() * j, cy = anchors[f][1] + gauss() * j * 1.3;
      const rot = (rnd() - 0.5) * 0.7, sc = sc0 * scale * (0.95 + rnd() * 0.2) * (1 - t * 0.003), mir = rnd() < 0.5 ? -1 : 1;
      const pts = F.p.map(([px, py]) => { const x0 = px * mir, X = x0 * Math.cos(rot) - py * Math.sin(rot), Y = x0 * Math.sin(rot) + py * Math.cos(rot); return [cx + X * sc, cy + Y * sc * 1.05]; });
      if (pts.every(([x, y]) => okAt(x, y, d0) && clear(x, y, 0.06) && (!IN || Math.hypot(x - IN.x0, y - IN.y0) < IN.r))) { placed = pts; placedRot = rot; placedMir = mir; }
    }
    if (!placed) continue;
    const sec = sections.length, idx = [];
    placed.forEach(([x, y], j) => { idx.push(stars.length); put(x, y, { sec, fig: sec, tp: [F.p[j][0] * placedMir, F.p[j][1]] }); });
    sections.push({ name: 'The ' + F.name, figure: F.name, move: F.move || 'glow', rot: placedRot, mir: placedMir, panes: idx, lines: F.l.map(([a, b]) => [idx[a], idx[b]]), col: sec % 6 });
  }
  // A hand-made chart adds its own stars (circles, stars riding a part, hidden ones).
  if (PL && PL.make) PL.make({ stars, sections, put, clear, okAt, rnd, gauss, RING, SUN, BUMPERS, inField, blocked, density });
  // Stars for aimed shots: up the ramp, and up the orbit lane.
  const start = 0.1 + rnd() * 0.05;
  for (let f = start, n2 = 0; RAMP && f < 0.96 && n2 < 6; f += 0.12 + rnd() * 0.03) {
    const p = onRamp(f * RAMP.total);
    if (inField(p.x, p.y) && !blocked(p.x, p.y) && clear(p.x, p.y, 0.08)) { put(p.x, p.y, { aim: true, big: false }); n2++; }
  }
  for (let y = 0.66 + rnd() * 0.05, n2 = 0; y < 1.0 && n2 < 2; y += 0.16) if (inField(0.077, y) && !blocked(0.077, y) && clear(0.077, y, 0.08)) { put(0.077, y, { aim: true, big: false }); n2++; }
  // Loose stars in the kind's shape, where the ball goes often enough to find them.
  for (let t = 0; t < 8000 && stars.length < size; t++) {
    const [x, y] = loose();
    const d = density(x, y);
    if (!okAt(x, y, 4) || (d < 5 && rnd() < 0.5) || !clear(x, y, big ? 0.1 : 0.065)) continue;
    put(x, y);
  }
  if (PL && PL.after) PL.after({ stars, sections, rnd });
  const pal = PALETTES[(k * 5 + (kind.length)) % PALETTES.length];
  // The chart's twist.
  const twist = PL ? PL.twist || null : twistOf(k), rt = mulberry32(k * 613 + 9);
  if (twist === 'variable') stars.forEach(q => { if (!q.aim && rt() < 0.4) q.vary = [3.5 + rt() * 2, rt() * 6.283]; });
  if (twist === 'double') stars.forEach(q => { if (!q.aim && rt() < 0.4) q.dbl = true; });
  if (twist === 'order' && sections.length) {
    // the biggest figure, in the order its lines run, from an end
    const sec = sections.reduce((a, b) => (b.panes.length > a.panes.length ? b : a));
    const deg = i => sec.lines.filter(l => l.includes(i)).length;
    const first = sec.panes.find(i => deg(i) === 1) ?? sec.panes[0], seq = [], stack = [first];
    while (stack.length) { const i = stack.pop(); if (seq.includes(i)) continue; seq.push(i); sec.lines.filter(l => l.includes(i)).map(l => (l[0] === i ? l[1] : l[0])).reverse().forEach(j => stack.push(j)); }
    sec.seq = seq; seq.forEach((i, o) => { stars[i].ord = o; });
  }
  if (twist === 'nova') {
    let best = -1, bn = -1;
    stars.forEach((q, i) => { if (q.sec >= 0 || q.aim) return; const m = stars.filter(o => Math.hypot(o.x - q.x, o.y - q.y) < NOVA_R).length; if (m > bn) { bn = m; best = i; } });
    if (best >= 0) Object.assign(stars[best], { nova: true, big: true });
  }
  // The third chart of each leg asks for something other than every star (once the voyage
  // has reached the special goals).
  let goal = { type: 'all' }, goalStars = stars.map((_, i) => i);
  if (k % LEG === 3 && k >= partAt('gold') && sections.length >= 3) {
    if (legOf(k) % 2 === 0) {
      const pick = sections.map((_, i) => i).sort((a, b) => sections[b].panes.length - sections[a].panes.length).slice(0, 3).sort((a, b) => a - b);
      goal = { type: 'figures', secs: pick, names: pick.map(i => sections[i].name.replace(/^The /, 'the ')) };
      goalStars = pick.flatMap(i => sections[i].panes);
    } else {
      const cand = stars.map((q, i) => i).filter(i => !stars[i].aim && !stars[i].nova);
      for (let j = cand.length - 1; j > 0; j--) { const r = Math.floor(rt() * (j + 1)); [cand[j], cand[r]] = [cand[r], cand[j]]; }
      goalStars = cand.slice(0, 10).sort((a, b) => a - b);
      goalStars.forEach(i => { stars[i].gold = true; });
      goal = { type: 'gold', n: goalStars.length };
    }
  }
  // No star under a fixed part: the spinner, or a pointing hand and the words under it.
  // A star that landed there is moved just clear of it (it keeps its place in the chart, so
  // stars lit on a saved chart stay lit). Under the ramp is fine: it's glass.
  const free = (x, y, q) => inField(x, y) && y <= 1.58 && !blocked(x, y) && (q.aim || density(x, y) >= 4) && SPOTS.every(([sx, sy, r]) => Math.hypot(x - sx, y - sy) >= r - 1e-9);
  for (const q of stars) {
    if (!SPOTS.some(([sx, sy, r]) => Math.hypot(q.x - sx, q.y - sy) < r)) continue;
    // the nearest clear place, looking outward in rings
    let best = null;
    for (let d = 0.01; d < 0.16 && !best; d += 0.01) for (let a = 0; a < 16 && !best; a++) {
      const x = q.x + Math.cos(a * Math.PI / 8) * d, y = q.y + Math.sin(a * Math.PI / 8) * d;
      if (free(x, y, q)) best = [x, y];
    }
    if (best) { q.x = best[0]; q.y = best[1]; }
  }
  return {
    n: k, v: 2, kind, title: PL ? PL.title : K.title, rule: PL ? PL.rule : null, grand, shape, twist, goal, goalStars, machine: MACHINE.id, tune: MACHINE.bells ? tuneOf(k, BUMPERS.length) : null,
    leg: MACHINE.sketch ? { ...LEGS[0], index: 0, lap: 0, name: MACHINE.name, first: 1, last: MACHINE.charts } : legInfo(k), backdrop: BACKDROP[kind], palette: pal, col: pal.col,
    panes: stars, sections,
    near: (x, y, r = NEAR) => { const out = []; stars.forEach((q, i) => { const rr = q.big ? r * 1.5 : r; if (Math.abs(q.x - x) < rr && Math.abs(q.y - y) < rr && Math.hypot(q.x - x, q.y - y) < rr) out.push(i); }); return out; },
  };
}
const charts = new Map(), charts1 = new Map();
const cache = (m, f, n, id = '') => { const key = id + ':' + n; if (!m.has(key)) { m.set(key, f(n)); if (m.size > 6) m.delete(m.keys().next().value); } return m.get(key); };
const madeOnPlate = n => { const was = MACHINE, V = plateOf(n); if (V === was) return makeChart(n); setTable(V); try { return makeChart(n); } finally { setTable(was); } };
export const chartOf = (n, v = 2) => v === 1 ? cache(charts1, makeChart1, n) : cache(charts, madeOnPlate, n, MACHINE.id + ':' + (plateOf(n).v || ''));
export const windowOf = chartOf;

// ---------- a game ----------

const LANE_X = 0.9225, LANE_Y = 1.965 - R;

export function newGame(seed = 1, windowN = 1) {
  usePlate(windowN);
  const S = {
    seed: seed | 0, r: seed | 0, t: 0, score: 0, ball: 1, over: false,
    win: windowN, lit: {}, half: {}, done: [], windows: 0, extra: 0,
    balls: [], wait: true, saveUntil: 0, saves: 0, skill: 0.5,
    flip: FLIPPERS.map(F => ({ a: F.rest, w: 0 })),
    targets: TARGETS.map(() => true), machine: MACHINE.id, ring: 0, tune: 0, beam: null, bankAt: 0, climbs: 0, multi: 'off',
    nudges: [], tilt: 0, path: [], hits: { bumper: 0, sling: 0, climb: 0, loop: 0, bank: 0, mission: 0, align: 0 },
    spin: { a: 0, w: 0, n: 0 }, locked: 0, mult: { x: 1, until: 0 }, jack: null, hurry: null, hurries: 0, calm: { until: 0, was: null, shower: false, hurry: false }, chain: { n: 0, t: -99, best: 0 }, gentle: false, help: { save: 0, reach: 1 }, lives: [], launchedAt: 0, turn: 0, ms: newMissions(0), align: 'off', alignUntil: 0, starlight: 0, tally: { stars: 0, figs: 0, missions: 0 },
  };
  newBall(S);
  return S;
}

export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const makeBall = (x, y) => ({ x, y, vx: 0, vy: 0, on: 'table', s: 0, v: 0, charge: 0, col: 0, orb: 0, id: 0 });

// A fresh ball in the lane, waiting for the plunger; the skill-shot band moves each time.
export function newBall(S) {
  S.balls = [makeBall(LANE_X, LANE_Y)];
  S.wait = true;
  S.tilt = 0;
  S.kick = true;                          // the kickback in the left outlane, lit for each new ball
  if (S.mult) S.mult = { x: 1, until: 0 }; // a new ball starts at ×1
  S.nudges = [];
  S.skill = 0.3 + rand(S) * 0.5;
  S.path.push(null);
}

export const SKILL_BAND = 0.1;
// Lets the plunger go with power p (0 to 1). Returns the events.
export function launch(S, p, f = FEEL) {
  if (!S.wait || S.over) return [];
  const b = S.balls.find(q => q.x > LANE && q.y > 1.8);
  if (!b) { S.wait = false; return []; }
  const v = (2.5 + 1.5 * Math.max(0, Math.min(1, p))) * Math.sqrt(gravity(f) / 2.07);
  b.vy = -v; b.vx = 0;
  S.wait = false;
  S.launchedAt = S.t;
  S.saveUntil = S.t + (S.gentle ? GENTLE.save : SAVE_SECS) + (S.help ? S.help.save : 0);
  b.charge = 1; b.col = 5;                 // the launch lights the ball for its trip over the top
  const out = [{ type: 'plunge', p }];
  if (Math.abs(p - S.skill) <= SKILL_BAND / 2) {
    out.push({ type: 'skill', pts: pay(S, POINTS.skill) });
    S.starlight = S.t + STARLIGHT.secs;
    out.push({ type: 'starlight', secs: STARLIGHT.secs });
  }
  return out;
}

// A bump of the table from below. Three inside five seconds tilt it: the flippers go dead
// until this ball drains.
export function nudge(S) {
  if (S.wait || S.over || S.tilt) return [];
  S.nudges = S.nudges.filter(t => S.t - t < 5);
  S.nudges.push(S.t);
  for (const b of S.balls) if (b.on === 'table') { b.vy -= 0.45; b.vx += (b.x < 0.46 ? 0.12 : -0.12); }
  if (S.nudges.length >= 3) { S.tilt = 1; return [{ type: 'tilt' }]; }
  return [{ type: 'nudge', warn: S.nudges.length === 2 }];
}

const COLORS = { bumper: [0, 2, 4], sling: 3, target: 1, climb: 4, loop: 5, lane: 5 };

function charge(b, col) { b.charge = 1; b.col = col; }

// One fixed step of play. `keys` is [left held, right held]. Returns what happened.
export function tick(S, dt, keys = [false, false], f = FEEL) {
  const out = [];
  if (S.over) return out;
  const g = gravity(f), h = dt / SUB, e = f.bounce;
  S.t += dt;
  for (let n = 0; n < SUB; n++) {
    // flippers
    FLIPPERS.forEach((F, i) => {
      const st = S.flip[i], on = keys[F.side ?? i] && !S.tilt, target = on ? F.up : F.rest, sp = f.snap * (on ? 1 : 0.6);
      const d = target - st.a;
      if (Math.abs(d) <= sp * h) { st.a = target; st.w = 0; } else { st.w = Math.sign(d) * sp; st.a += st.w * h; }
    });
    for (const b of S.balls) {
      if (b.on === 'ramp') { rampStep(S, b, h, g, out); continue; }
      if (b.on === 'sun') { if (S.t >= b.until) sunEject(S, b); continue; }
      b.vy += g * h;
      const dr = 1 - DRAG * h; b.vx *= dr; b.vy *= dr;
      b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > VMAX) { b.vx *= VMAX / sp; b.vy *= VMAX / sp; }
      collide(S, b, e, g, f, out);
      if (RING) ringCross(S, b, out);
      b.charge = Math.max(0, b.charge - h * 1.2);
      // A ball come to rest anywhere but a flipper or the lane is shaken loose.
      if (Math.hypot(b.vx, b.vy) < 0.03 && b.y < 1.6 && b.x < LANE) { b.still = (b.still || 0) + h; if (b.still > 3) { b.still = 0; b.vy = -0.6; b.vx = b.x < 0.46 ? 0.4 : -0.4; } } else b.still = 0;
    }
    if (n % 2) for (const b of S.balls) if (b.on !== 'sun') light(S, b, out);
    if (S.balls.length > 1) ballsMeet(S.balls, e);
  }
  S.turn = (S.turn + dt * 2 * Math.PI / (MACHINE.turnSecs || TURN) * (S.align === 'on' ? 3 : 1)) % (2 * Math.PI);
  if (RING) S.ring = ((S.ring || 0) + dt * 2 * Math.PI / RING.period) % (2 * Math.PI);
  if (MACHINE.plate && MACHINE.plate.moving) moveStars(S, chartOf(S.win));
  if (BEAM && S.beam) beamStep(S, out);
  sunTimer(S, out);
  if (S.align === 'on' && (S.t > S.alignUntil || (S.balls.length < 2 && S.t > S.alignUntil - ALIGN_SECS + 4))) endAlign(S, out);
  if (S.mult.x > 1 && S.t >= S.mult.until) { S.mult = { x: 1, until: 0 }; out.push({ type: 'multend' }); }
  if (S.hurry && S.t - S.hurry.t0 > HURRY.secs) { S.hurry = null; out.push({ type: 'hurryend' }); }
  if (S.jack && S.balls.length < 2 && !S.wait) endJack(S, out);
  // targets come back up a while after the bank is cleared
  if (S.bankAt && S.t > S.bankAt) { S.targets = TARGETS.map(() => true); S.bankAt = 0; out.push({ type: 'reset' }); }
  for (const b of S.balls) {
    if (b.on === 'table') sense(S, b, out);
    if (b.on === 'table' && S.t > (b.sunCool || 0) && Math.hypot(b.x - SUN.x, b.y - SUN.y) < (MACHINE.sunCatch || SUN_R) && sunOpen(S)) sunCatch(S, b, out);
    trace(S, b);
  }
  spinTurn(S, dt, out);
  calmStep(S, out);
  skyEvents(S, out);
  drains(S, out);
  return out;
}

const calmOf = S => S.calm || (S.calm = { until: 0, was: null, shower: false, hurry: false });
// When the featured thing ends, a few quiet seconds; then a hurry-up or a shower that came
// due while the table was busy starts, one at a time.
function calmStep(S, out) {
  const c = calmOf(S), now = featured(S);
  if (c.was && !now) c.until = S.t + CALM.gap;
  c.was = now;
  if (S.wait || S.tilt || !isFree(S)) return;
  if (c.hurry) { c.hurry = false; startHurry(S, out); c.was = 'hurry'; }
  else if (c.shower) { c.shower = false; startShower(S, out); c.was = 'shower'; }
}

function rampStep(S, b, h, g, out) {
  const p = onRamp(b.s);
  b.v += g * p.ty * h - 0.12 * b.v * h;
  b.s += b.v * h;
  if (b.s >= RAMP.total) {
    const end = onRamp(RAMP.total - 1e-6);
    b.on = 'table'; b.x = end.x; b.y = end.y; b.vx = end.tx * b.v; b.vy = end.ty * b.v;
    S.climbs++; S.hits.climb++;
    if (BEAM) { S.beam = { t0: S.t, until: S.t + BEAM.secs, last: 0, n: 0 }; out.push({ type: 'beam' }); }
    charge(b, COLORS.climb);
    out.push({ type: 'climb', n: S.climbs, pts: pay(S, POINTS.climb) });
    jackpot(S, out);
    hurryShot(S, 'ramp', out);
    mission(S, 'climb', -1, out);
    if (S.multi === 'off' && S.balls.length === 1 && S.locked < 2 && partOn(S, 'lock')) lock(S, b, out);
    else if (S.multi === 'lit') startMulti(S, out);
  } else if (b.s <= 0) {
    b.on = 'table'; b.x = 0.22; b.y = RAMP.mouth.y + 0.01; b.vx = 0; b.vy = Math.max(0.3, -b.v);
  } else { b.x = p.x; b.y = p.y; }
}

// ---------- missions ----------
// The story the sun offers next: a figure of this chart whose mission hasn't been told on it
// yet, one not yet drawn in first; when every figure has had its turn, they come round again.
function storyFig(S) {
  const C = chartOf(S.win), M = S.ms, n = C.sections.length;
  if (!n) return 0;
  let free = C.sections.map((_, i) => i).filter(i => !M.used.includes(i));
  if (!free.length) { M.used = []; free = C.sections.map((_, i) => i); }
  return free.find(i => !S.done.includes(i)) ?? free[0];
}
// A story's steps for this round: three in the first round of a game, four after. A step
// for a part not yet on the table gives way to one that is; lighting a figure already drawn
// becomes lighting stars anywhere.
export function storyOf(S, sec) {
  const C = chartOf(S.win), F = C.sections[sec], [title, raw] = (F && STORIES[F.figure]) || STORY_NONE;
  const steps = raw.slice(0, S.ms.round >= 1 ? 4 : 3).map(([kind, text]) => {
    let K = STEPS[kind];
    if (K.part && !partOn(S, K.part)) { kind = K.or; text = STEPS[kind].text; K = STEPS[kind]; }
    let need = K.n;
    if (kind === 'fig') {
      need = F ? Math.min(K.n, F.panes.filter(i => S.lit[i] == null).length) : 0;
      if (!need) { kind = 'stars'; text = STEPS.stars.text; need = STEPS.stars.n; }
    }
    return { kind, ev: STEPS[kind].ev, need, text };
  });
  return { sec, title, steps };
}
function startMission(S, sec, out) {
  const M = S.ms, st = storyOf(S, sec);
  M.on = { ...st, k: 0, have: 0, t0: S.t };
  out.push({ type: 'mstart', sec, title: st.title, steps: st.steps.length, text: st.steps[0].text, need: st.steps[0].need });
}
// Something happened that a mission's step may count: `kind` is the event, `i` its detail
// (the planet struck, the figure of the star lit, the spinner's half turns).
function mission(S, kind, i, out) {
  const M = S.ms, on = M.on;
  if (!on || S.tilt || S.align === 'on') return;
  const step = on.steps[on.k];
  if (step.ev !== kind || (step.kind === 'fig' && i !== on.sec)) return;
  on.have += kind === 'spin' ? i : 1;
  if (on.have < step.need) { out.push({ type: 'mstep', have: on.have, need: step.need }); return; }
  on.k++; on.have = 0;
  if (on.k < on.steps.length) { const nx = on.steps[on.k]; out.push({ type: 'mnext', k: on.k, steps: on.steps.length, text: nx.text, need: nx.need }); return; }
  missionDone(S, out);
}
function missionDone(S, out) {
  const M = S.ms, on = M.on, base = POINTS.mission * (M.round + 1);
  const speed = Math.round(base * Math.max(0, 1 - (S.t - on.t0) / SPEED.secs) / 10) * 10;
  M.on = null; M.used.push(on.sec); M.count++;
  M.sun = false; M.relight = RELIGHT.stars; M.offAt = S.t;
  S.hits.mission++; if (S.tally) S.tally.missions++;
  out.push({ type: 'mdone', sec: on.sec, title: on.title, pts: pay(S, base), speed: speed ? pay(S, speed) : 0 });
  // the sun's grace: the ball save, lit again
  S.saveUntil = Math.max(S.saveUntil, S.t + GRACE);
  out.push({ type: 'grace', secs: GRACE });
  if (M.count >= MISSIONS_TO_ALIGN) { S.align = 'lit'; out.push({ type: 'alignlit' }); }
}
// The sun lights again after enough stars, or on a timer when the chart is running short.
function sunStar(S, out) {
  const M = S.ms;
  if (M.sun || M.on || S.align !== 'off') return;
  if (--M.relight <= 0) { M.sun = true; out.push({ type: 'sunlit' }); }
}
function sunTimer(S, out) {
  const M = S.ms;
  if (M.sun || M.on || S.align !== 'off' || S.t - M.offAt < RELIGHT.secs) return;
  const C = chartOf(S.win), dark = C.goalStars.filter(i => S.lit[i] == null).length;
  if (dark < M.relight) { M.sun = true; out.push({ type: 'sunlit' }); }
}
// The sun holds a ball a moment, then sends it back toward a flipper.
function sunCatch(S, b, out) {
  if (!S.shown) { S.shown = true; if (chartOf(S.win).panes.some(q => q.hide)) out.push({ type: 'shown' }); }
  Object.assign(b, { on: 'sun', x: SUN.x, y: SUN.y, vx: 0, vy: 0, until: S.t + SUN_HOLD });
  out.push({ type: 'sun', pts: pay(S, POINTS.sun) });
  if (S.align === 'lit') startAlign(S, out);
  else if (S.ms.on) mission(S, 'sun', -1, out);
  else { const f = offering(S); if (f >= 0) startMission(S, f, out); }
}
// Stars that ride a moving part: on the ring (rete) or a pointer's tip (ptr).
function moveStars(S, C) {
  for (const q of C.panes) {
    if (q.rete) { const a = q.rete.a + (S.ring || 0); q.x = RING.x + Math.cos(a) * q.rete.r; q.y = RING.y + Math.sin(a) * q.rete.r; }
    else if (q.ptr != null) { const p = planetAt(S, q.ptr), a = Math.atan2(p.y - SUN.y, p.x - SUN.x), d = p.r + 0.045; q.x = p.x + Math.cos(a) * d; q.y = p.y + Math.sin(a) * d; }
  }
}
export { moveStars };
function sunEject(S, b) {
  let tx = rand(S) < 0.5 ? 0.3 : 0.64, ty = 1.45;
  // inside a ring, the hub sends the ball out through the gate lowest on the table
  if (RING && Math.hypot(SUN.x - RING.x, SUN.y - RING.y) < RING.r) {
    const step = 2 * Math.PI / RING.gaps; let best = 0;
    for (let i = 0; i < RING.gaps; i++) { const a = (S.ring || 0) + i * step + step * 0; if (Math.sin(a) > Math.sin((S.ring || 0) + best * step)) best = i; }
    const a = (S.ring || 0) + best * step + 0.12; tx = SUN.x + Math.cos(a); ty = SUN.y + Math.sin(a);
  }
  const dx = tx - SUN.x, dy = ty - SUN.y, d = Math.hypot(dx, dy), v = 1.3 * Math.sqrt(gravity() / 2.07);
  Object.assign(b, { on: 'table', vx: dx / d * v, vy: dy / d * v, sunCool: S.t + 0.8, charge: 1, col: 0 });
}

// The Grand Alignment: three balls, the planets turning fast, every star lit in gold and
// worth three times as much, until the time runs out or one ball is left.
function startAlign(S, out) {
  S.align = 'on';
  S.alignUntil = S.t + ALIGN_SECS;
  S.hits.align++;
  const pts = pay(S, POINTS.align * (S.ms.round + 1));
  for (let k = 0; S.balls.length < 3; k++) {
    const nb = makeBall(LANE_X, LANE_Y - k * 0.05);
    nb.vy = -(3.3 + k * 0.25); nb.id = S.balls.length + 10;
    S.balls.push(nb);
  }
  S.saveUntil = S.t + 15;
  out.push({ type: 'align', pts });
  lightJack(S, out);
}
function endAlign(S, out) {
  S.align = 'off';
  // a new round of missions, each a step longer; free play first, until the stars light the sun
  S.ms = { ...newMissions(S.ms.round + 1), used: S.ms.used, sun: false, relight: RELIGHT.stars, offAt: S.t };
  out.push({ type: 'alignend' });
}

// The ramp's cradle holds a ball after each of the first two climbs, and a new ball comes to
// the lane. Two held, and the next climb lets them both go: multiball.
function lock(S, b, out) {
  S.locked++;
  pay(S, POINTS.lock);
  S.balls = [makeBall(LANE_X, LANE_Y)];
  S.wait = true;
  S.skill = 0.3 + rand(S) * 0.5;
  out.push({ type: 'lock', n: S.locked });
  if (S.locked >= 2) { S.multi = 'lit'; out.push({ type: 'lit' }); }
}

// The spinner: a ball through the orbit lane sets it turning, faster for a faster ball; each
// half turn scores.
function spinHit(S, v, out) {
  if (!partOn(S, 'spinner')) return;
  S.spin.w = Math.min(14, S.spin.w + v * 5);
}
function spinTurn(S, dt, out) {
  const sp = S.spin;
  if (sp.w < 0.05) { sp.w = 0; return; }
  const before = Math.floor(sp.a * 2);
  sp.a += sp.w * dt; sp.w *= Math.exp(-1.4 * dt);
  const halves = Math.floor(sp.a * 2) - before;
  if (halves > 0) { sp.n += halves; out.push({ type: 'spin', n: halves, pts: pay(S, POINTS.spin * halves) }); mission(S, 'spin', halves, out); }
}

function startMulti(S, out) {
  S.multi = 'on';
  S.locked = 0;
  for (let k = 0; k < 2; k++) {
    const nb = makeBall(LANE_X, LANE_Y - k * 0.05);
    nb.vy = -(3.3 + k * 0.25); nb.id = S.balls.length + k;
    S.balls.push(nb);
  }
  S.saveUntil = S.t + (S.gentle ? GENTLE.save : SAVE_SECS);
  out.push({ type: 'multi' });
  lightJack(S, out);
}

// Jackpots, lit whenever two or more balls are in play (multiball, the Grand Alignment).
function lightJack(S, out) {
  if (S.jack || !partOn(S, 'jack')) return;
  S.jack = { value: JACKPOT.base, n: 0, superUntil: 0 };
  out.push({ type: 'jacklit', value: S.jack.value });
}
function jackpot(S, out) {
  const J = S.jack;
  if (!J || S.balls.length < 2 || S.tilt) return;
  const pts = pay(S, J.value);
  J.n++; S.hits.jackpot = (S.hits.jackpot || 0) + 1;
  J.value = JACKPOT.base + JACKPOT.step * J.n;
  out.push({ type: 'jackpot', n: J.n, pts });
  if (J.n === JACKPOT.superAfter) { J.superUntil = S.t + JACKPOT.superSecs; J.superPts = Math.round(pts / multOf(S)) * JACKPOT.superX; out.push({ type: 'superlit', value: J.superPts }); }
}
function superJackpot(S, out) {
  const J = S.jack;
  if (!J || !J.superUntil || S.t > J.superUntil || S.tilt) return;
  J.superUntil = 0; S.hits.superjack = (S.hits.superjack || 0) + 1;
  out.push({ type: 'superjack', pts: pay(S, J.superPts) });
}
function endJack(S, out) {
  if (!S.jack) return;
  S.jack = null; out.push({ type: 'jackend' });
}

// The multiplier, raised by each orbit.
function raiseMult(S, out) {
  const x = Math.min(MULT.max, multOf(S) + 1);
  S.mult = { x, until: S.t + MULT.secs };
  out.push({ type: 'mult', x });
}

// A hurry-up: a figure drawn lights a shot with a value counting down.
function startHurry(S, out) {
  if (S.hurry) {
    S.hurry = { ...S.hurry, value: Math.min(HURRY.max, hurryValue(S.hurry, S.t) + HURRY.add), t0: S.t };
  } else {
    S.hurry = { at: S.hurries % 2 ? 'ramp' : 'orbit', value: HURRY.start, t0: S.t };
    S.hurries++;
  }
  out.push({ type: 'hurry', at: S.hurry.at, value: S.hurry.value });
}
function hurryShot(S, at, out) {
  const h = S.hurry;
  if (!h || h.at !== at || S.tilt) return;
  S.hurry = null; S.hits.hurry = (S.hits.hurry || 0) + 1;
  out.push({ type: 'hurrygot', at, pts: pay(S, hurryValue(h, S.t)) });
}

// Closest point on a segment, and the ball pushed out of it. Returns the normal and the
// speed toward it, or null.
function contact(b, x1, y1, x2, y2, rad) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  let t = ((b.x - x1) * dx + (b.y - y1) * dy) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = x1 + t * dx, qy = y1 + t * dy, nx0 = b.x - qx, ny0 = b.y - qy, d = Math.hypot(nx0, ny0);
  if (d >= rad || d < 1e-9) return null;
  return { nx: nx0 / d, ny: ny0 / d, qx, qy, t, d };
}
function bounce(b, nx, ny, e) {
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
  return vn;
}

function collide(S, b, e, g, f, out) {
  const kickScale = Math.sqrt(g / 2.07) * f.kick;
  for (const s of WALLS) {
    const c = contact(b, s.x1, s.y1, s.x2, s.y2, R);
    if (!c) continue;
    if (s.oneway && c.nx * s.oneway[0] + c.ny * s.oneway[1] <= 0) continue;
    b.x = c.qx + c.nx * R; b.y = c.qy + c.ny * R;
    const vn = bounce(b, c.nx, c.ny, e);
    if (s.sling != null && vn < -0.15 && !S.tilt) {
      const k = 1.1 * kickScale;
      b.vx += c.nx * k; b.vy += c.ny * k;
      charge(b, COLORS.sling);
      S.hits.sling++; mission(S, 'sling', -1, out);
      out.push({ type: 'sling', i: s.sling, pts: pay(S, POINTS.sling) });
    }
  }
  if (partOn(S, 'moons')) TARGETS.forEach((T, i) => {
    if (!S.targets[i]) return;
    const c = contact(b, T.x, T.y1, T.x, T.y2, R);
    if (!c || c.nx > 0) return;
    b.x = c.qx + c.nx * R; b.y = c.qy + c.ny * R;
    const vn = bounce(b, c.nx, c.ny, e);
    if (vn < -0.25 && !S.tilt) {
      S.targets[i] = false;
      charge(b, COLORS.target);
      out.push({ type: 'target', i, pts: pay(S, POINTS.target) });
      if (S.targets.every(x => !x)) { S.hits.bank++; mission(S, 'bank', -1, out); S.bankAt = S.t + 3; out.push({ type: 'bank', pts: pay(S, POINTS.bank) }); if (!S.kick) { S.kick = true; out.push({ type: 'kicklit' }); } }
    }
  });
  BUMPERS.forEach((B0, i) => {
    const B = planetAt(S, i), nx0 = b.x - B.x, ny0 = b.y - B.y, d = Math.hypot(nx0, ny0);
    if (d >= R + B.r || d < 1e-9) return;
    const nx = nx0 / d, ny = ny0 / d;
    b.x = B.x + nx * (R + B.r); b.y = B.y + ny * (R + B.r);
    bounce(b, nx, ny, e);
    if (S.tilt) return;
    const k = 1.5 * kickScale;
    b.vx += nx * k; b.vy += ny * k;
    charge(b, COLORS.bumper[i]);
    S.hits.bumper++;
    out.push({ type: 'bumper', i, pts: pay(S, POINTS.bumper) });
    if (MACHINE.bells) bell(S, i, out);
    if (S.jack && S.balls.length > 1) S.jack.value += JACKPOT.planet;
    mission(S, 'bumper', i, out);
    { const C = chartOf(S.win); C.panes.forEach((q, j) => { if (q.ptr === i && S.lit[j] == null) { lightOne(S, C, j, null, out); charted(S, C, out); } }); }
  });
  FLIPPERS.forEach((F, i) => {
    const st = S.flip[i], L = F.len || FLIP_LEN, ex = Math.cos(st.a) * L, ey = Math.sin(st.a) * L;
    const dx = ex, dy = ey, L2 = dx * dx + dy * dy;
    let t = ((b.x - F.x) * dx + (b.y - F.y) * dy) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = F.x + t * dx, qy = F.y + t * dy, rr = FLIP_R * (1 - 0.45 * t), nx0 = b.x - qx, ny0 = b.y - qy, d = Math.hypot(nx0, ny0);
    if (d >= R + rr || d < 1e-9) return;
    const nx = nx0 / d, ny = ny0 / d;
    b.x = qx + nx * (R + rr); b.y = qy + ny * (R + rr);
    const rx = qx - F.x, ry = qy - F.y, sx = -st.w * ry, sy = st.w * rx;
    let ux = b.vx - sx, uy = b.vy - sy;
    const vn = ux * nx + uy * ny, ee = Math.min(e, 0.4);
    if (vn < 0) { ux -= (1 + ee) * vn * nx; uy -= (1 + ee) * vn * ny; b.vx = ux + sx; b.vy = uy + sy; }
  });
  if (RING) ringHit(S, b, e, out);
  if (DRUM) drumHit(S, b, e, kickScale, out);
  // into the ramp's mouth, going up
  const m = RAMP && RAMP.mouth;
  if (m && b.x > m.x1 && b.x < m.x2 && b.y < m.y && b.y > m.y - 0.05 && b.vy < 0) {
    b.on = 'ramp'; b.s = 0.001; b.v = Math.hypot(b.vx, b.vy) * 0.92;
  }
}

// The Astrolabe's ring: a brass rim turning round its dial, open at its gaps. A ball meets
// the rim from inside or out unless it is passing through a gap.
// Which gate an angle (from the ring's own start) is nearest: gate i is centered at i * step.
const gateAt = (a, step) => ((Math.round(a / step) % RING.gaps) + RING.gaps) % RING.gaps;
export const gateOpen = (S, i) => !RING.shut || i === (S.gate || 0);
export const ringGap = (S, x, y) => { const a = Math.atan2(y - RING.y, x - RING.x) - (S.ring || 0), step = 2 * Math.PI / RING.gaps, d = ((a % step) + step) % step; if (RING.shut && gateAt(a, step) !== (S.gate || 0)) return false; return d < RING.gap / 2 || d > step - RING.gap / 2; };
function ringHit(S, b, e, out) {
  const dx = b.x - RING.x, dy = b.y - RING.y, d = Math.hypot(dx, dy), w = R + RING.w;
  if (Math.abs(d - RING.r) >= w || d < 1e-9) return;
  if (ringGap(S, b.x, b.y)) return;
  const sgn = d > RING.r ? 1 : -1, nx = dx / d * sgn, ny = dy / d * sgn;
  const rr = RING.r + sgn * w;
  b.x = RING.x + dx / d * rr; b.y = RING.y + dy / d * rr;
  bounce(b, nx, ny, e);
}
// Crossing the rim through a gap, inward: the shot into the dial.
function ringCross(S, b, out) {
  const inside = Math.hypot(b.x - RING.x, b.y - RING.y) < RING.r;
  if (b.inRing === false && inside) { S.hits.dial = (S.hits.dial || 0) + 1; charge(b, COLORS.climb); out.push({ type: 'dial', pts: pay(S, POINTS.dial) }); hurryShot(S, 'ramp', out); jackpot(S, out); mission(S, 'climb', -1, out);
    // every third pass through a gate starts a mission, if one is on offer, as the hub would
    if (RING.shut) S.gate = ((S.gate || 0) + 1) % RING.gaps;
    if (!S.shown) { S.shown = true; if (chartOf(S.win).panes.some(q => q.hide)) out.push({ type: 'shown' }); }
    S.gates = (S.gates || 0) + 1;
    if (S.gates >= 3 && !S.ms.on) { const f = offering(S); if (f >= 0) { S.gates = 0; startMission(S, f, out); } }
  }
  b.inRing = inside;
}
// The Carillon's drum: a turning barrel set with pins. It throws the ball along its length,
// one way and then the other as it turns.
function drumHit(S, b, e, kickScale, out) {
  const D = DRUM, x = Math.max(D.x1, Math.min(D.x2, b.x)), dx = b.x - x, dy = b.y - D.y, d = Math.hypot(dx, dy);
  if (d >= R + D.r || d < 1e-9) return;
  const nx = dx / d, ny = dy / d;
  b.x = x + nx * (R + D.r); b.y = D.y + ny * (R + D.r);
  const vn = bounce(b, nx, ny, e);
  if (vn > -0.1 || S.tilt) return;
  const dir = Math.sin(S.t * 2 * Math.PI / D.period) >= 0 ? 1 : -1;
  b.vx += dir * 0.9 * kickScale; b.vy += ny * 0.4 * kickScale;
  charge(b, COLORS.sling);
  out.push({ type: 'drum', dir, pts: pay(S, POINTS.drum) });
}
// The Carillon's bells: each chart has a tune, an order of the bells. Ring the next bell of
// it to go on; ring the whole tune for its bonus. A wrong bell starts the tune again.
export function tuneOf(n, bells) {
  const r = mulberry32(n * 4231 + 17), t = [];
  for (let i = 0; i < 4; i++) { let b; do b = Math.floor(r() * bells); while (b === t[t.length - 1]); t.push(b); }
  return t;
}
function bell(S, i, out) {
  if (S.tilt) return;
  const T = chartOf(S.win).tune; if (!T) return;
  // A wrong bell costs nothing: the tune waits for its next note (five bells this close
  // would make a clean run of four luck, not aim).
  if (i === T[S.tune]) { S.tune++; out.push({ type: 'note', i, k: S.tune, of: T.length }); }
  if (S.tune >= T.length) { S.tune = 0; S.hits.tune = (S.hits.tune || 0) + 1; out.push({ type: 'tune', pts: pay(S, POINTS.tune) }); mission(S, 'climb', -1, out); }
}
// The Lighthouse's lamp: lit by a climb of the stair, its beam sweeps the sky and lights
// the stars it crosses, a few a second, until it goes out.
export const beamAngle = (S, t = S.t) => { const B = BEAM, f = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - S.beam.t0) / B.sweep); return B.from + (B.to - B.from) * f; };
function beamStep(S, out) {
  if (S.t > S.beam.until) { S.beam = null; out.push({ type: 'beamend' }); return; }
  if (S.t - S.beam.last < BEAM.every || S.beam.n >= (BEAM.most || 99)) return;
  const C = chartOf(S.win), a = beamAngle(S), ux = Math.cos(a), uy = Math.sin(a);
  let best = -1, bd = 1e9;
  C.panes.forEach((q, i) => { if (S.lit[i] != null) return; const dx = q.x - BEAM.x, dy = q.y - BEAM.y, along = dx * ux + dy * uy; if (along < 0) return; const off = Math.abs(dx * uy - dy * ux); if (off < BEAM.width && along < bd) { bd = along; best = i; } });
  if (best < 0) return;
  S.beam.last = S.t; S.beam.n++;
  lightOne(S, C, best, 4, out);
  charted(S, C, out);
}

function ballsMeet(balls, e) {
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j];
    if (a.on !== 'table' || b.on !== 'table') continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= 2 * R || d < 1e-9) continue;
    const nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn < 0) { const j2 = -(1 + e) * vn / 2; a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny; }
  }
}

// The orbit: up the left lane and over the top. The lane itself lights the ball.
function sense(S, b, out) {
  if (b.x < ORBIT_X && b.y < 0.62 && b.y > 0.45 && b.vy < 0) { if (!b.orb) charge(b, COLORS.lane); b.orb = S.t; }
  if (b.orb && b.y < 0.14 && b.x > 0.62 && S.t - b.orb < 2.5) {
    b.orb = 0; S.hits.loop++;
    charge(b, COLORS.loop);
    out.push({ type: 'loop', pts: pay(S, POINTS.loop) });
    if (partOn(S, 'mult')) raiseMult(S, out);
    superJackpot(S, out);
    hurryShot(S, 'orbit', out);
    mission(S, 'loop', -1, out);
  }
  if (b.orb && (b.y > 0.75 || S.t - b.orb > 2.5)) b.orb = 0;
  if (b.x < ORBIT_X && b.ly != null && (b.ly - SPINNER.y) * (b.y - SPINNER.y) < 0) spinHit(S, Math.abs(b.vy), out);
  b.ly = b.y;
  // The kickback: a lit crescent at the foot of the left outlane throws the ball back up.
  if (S.kick && !S.tilt && b.x < OUT_L && b.y > 1.74 && b.vy > 0) {
    S.kick = false; b.y = 1.74; b.vx = 0; b.vy = -2.6 * Math.sqrt(gravity() / 2.07);
    charge(b, COLORS.lane);
    out.push({ type: 'kickback' });
  }
  if (S.wait && b.x > LANE && b.y > 1.9 && Math.abs(b.vy) < 0.05) { b.vx = 0; b.vy = 0; }
  if (!S.wait && S.balls.length === 1 && b.x > LANE && b.y > 1.9 && Math.abs(b.vy) < 0.03) S.wait = true;   // fell back down the lane
}

// Every star the ball passes lights. A ball that has just struck something carries that
// part's color, and lights a wider swath. Near the end of a chart the last stars reach out
// a little further, so finishing never comes down to one star nobody can reach.
export const starReach = (f, charged) => NEAR * (charged ? 1.6 : 1) * (1 + 1.8 * f ** 8);   // f: share of the chart lit
export function reach(S, b) {
  const C = chartOf(S.win);
  const g = goalOf(S);
  return starReach(g.all ? g.lit / g.all : 0, b.charge > 0.4) * (S.help ? S.help.reach : 1) * (S.t < (S.starlight || 0) ? STARLIGHT.x : 1);
}
function light(S, b, out) {
  if (S.tilt) return;
  const C = chartOf(S.win);
  const gold = S.align === 'on';
  // On a turning sky, the ball is turned back to find where it is among the stars.
  let bx = b.x, by = b.y;
  const ang = chartAngle(C, S.t);
  if (ang) { const dx = b.x - SUN.x, dy = b.y - SUN.y, c = Math.cos(-ang), sn = Math.sin(-ang); bx = SUN.x + dx * c - dy * sn; by = SUN.y + dx * sn + dy * c; }
  const one = i => lightOne(S, C, i, b.charge > 0.4 ? b.col : null, out);
  for (const i of C.near(bx, by, reach(S, b) * (gold ? 1.5 : 1))) {
    if (S.lit[i] != null) continue;
    const q = C.panes[i];
    if (q.hide && !S.shown) continue;
    if (!gold) {
      if (q.vary && !varOn(q, S.t)) continue;
      if (q.dbl) {
        if (S.half[i] == null) { S.half[i] = S.t; out.push({ type: 'half', i }); continue; }
        if (S.t - S.half[i] < 0.6) continue;           // the same pass doesn't count twice
      }
      if (q.ord != null && C.sections[q.sec].seq.find(j => S.lit[j] == null) !== i) continue;
    }
    one(i);
    chainStar(S, out);                      // only stars the ball itself lights make a chain
    if (q.nova) {
      C.panes.forEach((o, j) => { if (S.lit[j] == null && Math.hypot(o.x - q.x, o.y - q.y) < NOVA_R) one(j); });
      out.push({ type: 'nova', i });
    }
  }
  charted(S, C, out);
}

// One star lit: by the ball, a comet or a falling star. `col` is the glowing ball's color, if any.
function lightOne(S, C, i, col, out) {
  const q = C.panes[i], gold = S.align === 'on';
  S.lit[i] = gold ? 0 : col != null ? col : q.sec >= 0 ? C.sections[q.sec].col : C.col;
  const pts = pay(S, POINTS.pane * (gold ? 3 : 1) * (q.big ? 3 : 1) * (S.shower && S.t < S.shower.until ? 2 : 1));
  out.push({ type: 'star', i, col: col != null ? col : 3, pts });
  mission(S, 'star', q.sec, out);
  sunStar(S, out);
  if (S.tally) S.tally.stars++;
  const all = q.sec >= 0 && C.sections[q.sec];
  if (all && !S.done.includes(q.sec) && all.panes.every(j => S.lit[j] != null)) {
    S.done.push(q.sec);
    S.figs = (S.figs || 0) + 1;
    out.push({ type: 'constellation', sec: q.sec, name: all.name, n: S.done.length, of: C.sections.length, pts: pay(S, POINTS.figure) });
    // every third figure a hurry-up (or a top-up of the one running); on a busy table it waits its turn
    if (partOn(S, 'hurry') && S.figs % HURRY.figs === 0) { if (S.hurry || isFree(S)) startHurry(S, out); else calmOf(S).hurry = true; }
    if (S.tally) S.tally.figs++;
    // every fourth figure drawn in a game brings a meteor shower, when the table is free
    if (partOn(S, 'shower') && S.figs % SHOWER.figs === 0 && !S.shower) { if (isFree(S)) startShower(S, out); else calmOf(S).shower = true; }
  }
}

// A star chain: each star lit within CHAIN.gap seconds of the last adds a link.
function chainStar(S, out) {
  if (!partOn(S, 'chain')) return;
  const c = S.chain;
  c.n = S.t - c.t <= CHAIN.gap ? c.n + 1 : 1; c.t = S.t;
  if (c.n > c.best) c.best = c.n;
  if (c.n % CHAIN.every === 0) { const step = c.n / CHAIN.every; out.push({ type: 'chain', n: c.n, pts: pay(S, CHAIN.bonus * step * step) }); }
}

function charted(S, C, out) {
  if (!S.charted && C.goalStars.every(i => S.lit[i] != null)) {
    S.charted = true;
    const pts = pay(S, POINTS.picture * S.win);
    S.windows++;
    if ((S.extra || 0) < EXTRA_MAX) { S.extra = (S.extra || 0) + 1; out.push({ type: 'extra', balls: ballsOf(S) - S.ball + 1 }); }
    out.push({ type: 'chart', n: S.win, pts });
  }
}

// ---------- quiet help ----------
// Help that adjusts itself and says nothing. From the player's recent games: balls that
// drain fast get a longer ball save; a chart that has stalled for several games lets the
// ball light stars from a little farther away. `recent` is the last few games, newest last,
// each { lives: seconds each ball lasted, gained: stars lit on the chart that game }.
export const HELP = { quick: 30, quicker: 18, stall: 3, stallGames: 3 };
export function helpFor(recent = []) {
  const lives = recent.slice(-3).flatMap(r => r.lives || []).sort((a, b) => a - b);
  const mid = lives.length >= 4 ? lives[Math.floor(lives.length / 2)] : Infinity;
  const save = mid < HELP.quicker ? 10 : mid < HELP.quick ? 5 : 0;
  const last = recent.slice(-HELP.stallGames);
  const stalled = last.length === HELP.stallGames && last.every(r => !r.daily && (r.gained || 0) < HELP.stall);
  return { save, reach: stalled ? 1.2 : 1 };
}

// ---------- sky events ----------
// A comet crosses the upper table now and then: touch its head with the ball to catch it,
// for points and the stars along its tail. Every fourth constellation drawn in a game brings
// a meteor shower: stars fall onto the chart and light where they land, and stars are worth
// double while it lasts.
export const COMET = { every: [65, 85], secs: 9, catchR: 0.075, tail: 0.12, points: 3000 };
export const SHOWER = { secs: 10, every: 2, fall: 0.5, figs: 4 };

// where a point on the table lies among the stars of a turning sky
function toChart(S, C, x, y) {
  const ang = chartAngle(C, S.t);
  if (!ang) return [x, y];
  const dx = x - SUN.x, dy = y - SUN.y, c = Math.cos(-ang), sn = Math.sin(-ang);
  return [SUN.x + dx * c - dy * sn, SUN.y + dx * sn + dy * c];
}
export function cometAt(cm, t) {
  const f = (t - cm.t0) / COMET.secs;
  return { f, x: cm.x0 + (cm.x1 - cm.x0) * f, y: cm.y0 + (cm.y1 - cm.y0) * f };
}
function newComet(S) {
  const left = rand(S) < 0.5, y0 = 0.12 + rand(S) * 0.35, y1 = 0.35 + rand(S) * 0.6;
  return { t0: S.t, x0: left ? -0.05 : 0.86, x1: left ? 0.86 : -0.05, y0, y1 };
}
function startShower(S, out) {
  S.shower = { until: S.t + SHOWER.secs, next: S.t + 0.6, aim: null };
  out.push({ type: 'shower' });
}
function skyEvents(S, out) {
  if (S.wait || S.tilt || S.over) return;
  const C = chartOf(S.win);
  if (S.nextComet == null) S.nextComet = S.t + 30 + rand(S) * 10;
  if (!S.comet && S.t > S.nextComet && isFree(S) && partOn(S, 'comet')) { S.comet = newComet(S); out.push({ type: 'cometin' }); }
  if (S.comet) {
    const h = cometAt(S.comet, S.t);
    if (h.f >= 1) { S.comet = null; S.nextComet = S.t + COMET.every[0] + rand(S) * (COMET.every[1] - COMET.every[0]); out.push({ type: 'cometout' }); }
    else if (S.balls.some(b => b.on === 'table' && Math.hypot(b.x - h.x, b.y - h.y) < COMET.catchR)) {
      // caught: the stars along the stretch of sky it has crossed light up
      const st = cometAt(S.comet, S.comet.t0), n0 = Object.keys(S.lit).length;
      for (let k = 0; k <= 10; k++) {
        const [cx, cy] = toChart(S, C, st.x + (h.x - st.x) * k / 10, st.y + (h.y - st.y) * k / 10);
        for (const i of C.near(cx, cy, COMET.tail)) if (S.lit[i] == null) lightOne(S, C, i, 3, out);
      }
      const pts = pay(S, COMET.points);
        out.push({ type: 'comet', x: h.x, y: h.y, n: Object.keys(S.lit).length - n0, pts });
      S.comet = null; S.nextComet = S.t + COMET.every[0] + rand(S) * (COMET.every[1] - COMET.every[0]);
      charted(S, C, out);
    }
  }
  const sh = S.shower;
  if (sh) {
    if (sh.aim && S.t >= sh.aim.at) {
      if (S.lit[sh.aim.i] == null) { lightOne(S, C, sh.aim.i, 3, out); out.push({ type: 'meteor', i: sh.aim.i }); charted(S, C, out); }
      sh.aim = null;
    }
    if (!sh.aim && S.t >= sh.next && S.t < sh.until) {
      // a falling star picks a dark star, goal stars first
      const dark = C.goalStars.filter(i => S.lit[i] == null), pool = dark.length ? dark : C.panes.map((_, i) => i).filter(i => S.lit[i] == null);
      if (pool.length) sh.aim = { i: pool[Math.floor(rand(S) * pool.length)], t0: S.t, at: S.t + SHOWER.fall };
      sh.next = S.t + SHOWER.every;
    }
    if (S.t >= sh.until && !sh.aim) { S.shower = null; out.push({ type: 'showerend' }); }
  }
}

// The ball's path, kept for the picture: a point each time it has moved a little.
const PATH_MAX = 6000;
function trace(S, b) {
  const P = S.path, last = P[P.length - 1];
  if (last && Math.hypot(last[0] - b.x, last[1] - b.y) < 0.012) return;
  if (last && Math.hypot(last[0] - b.x, last[1] - b.y) > 0.2) P.push(null);
  P.push([Math.round(b.x * 1000) / 1000, Math.round(b.y * 1000) / 1000, b.charge > 0.4 ? b.col : -1]);
  if (P.length > PATH_MAX) P.splice(0, P.length - PATH_MAX);
}

function drains(S, out) {
  const gone = S.balls.filter(b => b.on === 'table' && (b.y > 2.08 || b.x < 0 || b.x > 1));
  if (!gone.length) return;
  S.balls = S.balls.filter(b => !gone.includes(b));
  if (S.balls.length) {
    if (S.balls.length === 1 && S.multi === 'on') { S.multi = 'done'; out.push({ type: 'single' }); }
    return;
  }
  if (S.t < S.saveUntil && !S.tilt) {
    S.saves++;
    S.balls = [makeBall(LANE_X, LANE_Y)];
    S.wait = true;
    out.push({ type: 'saved' });
    return;
  }
  if (S.multi === 'on') S.multi = 'done';
  S.lives.push(Math.round(S.t - S.launchedAt));
  out.push({ type: 'drain', ball: S.ball });
  // the bonus count: what this ball did, tallied (none for a tilted ball)
  const T = S.tally || { stars: 0, figs: 0, missions: 0 }, x = Math.min(BONUS.maxX, 1 + T.missions);
  const pts = S.tilt ? 0 : (T.stars * BONUS.star + T.figs * BONUS.fig + T.missions * BONUS.mission) * x;
  S.score += pts;
  out.push({ type: 'bonus', ...T, x, pts, tilt: !!S.tilt });
  S.tally = { stars: 0, figs: 0, missions: 0 };
  if (S.ball >= ballsOf(S)) { S.over = true; out.push({ type: 'over' }); return; }
  S.ball++;
  newBall(S);
}

// Moves on to the next window (after one is finished). The lit panes start again.
export function nextWindow(S) {
  S.win++;
  usePlate(S.win); S.shown = false; S.gate = 0;
  S.charted = false;
  S.half = {};
  if (S.shower) S.shower.aim = null;     // a star falling on the old chart falls no more
  // a mission carries on to the next chart; lighting its figure, which stays behind, becomes
  // lighting stars on the new one
  const on = S.ms.on;
  if (on) on.steps = on.steps.map((st, j) => (j >= on.k && st.kind === 'fig' ? { kind: 'stars', ev: 'star', need: STEPS.stars.n, text: STEPS.stars.text } : st));
  if (on && on.steps[on.k].kind === 'stars' && on.have >= on.steps[on.k].need) on.have = 0;
  S.ms.used = [];
  S.lit = {};
  S.done = [];
  // The old chart's balls leave with it: play starts again from the plunger with one ball
  // (balls held in the cradle stay held). What was running ends with the chart.
  if (S.multi === 'on') S.multi = 'done';
  if (S.align === 'on') endAlign(S, []);
  S.jack = null; S.hurry = null;
  if (S.comet) { S.comet = null; S.nextComet = S.t + COMET.every[0]; }
  newBall(S);
}

// How much of the window is lit, 0 to 1, for the music and the status line.
export function progress(S) {
  const g = goalOf(S);
  return g.all ? g.lit / g.all : 0;
}
// The stars a chart's goal asks for, and how many are lit.
export function goalOf(S, n = S.win, lit = S.lit) {
  const C = chartOf(n), G = C.goalStars || C.panes.map((_, i) => i);
  return { lit: G.filter(i => lit[i] != null).length, all: G.length, goal: C.goal || { type: 'all' } };
}

// A simple player for the tests and the browser check: flips a flipper when a ball is
// coming down onto it.
export function autoKeys(S) {
  const keys = [false, false];
  for (const b of S.balls) {
    if (b.on !== 'table' || b.vy < -0.3 || Math.hypot(b.vx, b.vy) < 0.08) continue;
    FLIPPERS.forEach((F, i) => {
      const st = S.flip[i], L = F.len || FLIP_LEN, ex = Math.cos(st.a) * L, ey = Math.sin(st.a) * L;
      let t = ((b.x - F.x) * ex + (b.y - F.y) * ey) / (L * L);
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(b.x - F.x - t * ex, b.y - F.y - t * ey);
      if (d < 0.065 && t > 0.15) keys[F.side ?? i] = true;
    });
  }
  return keys;
}

// For the tests only.
export const _inner = { mission, startMission, missionDone, sunCatch, storyFig, startAlign, endAlign, startMulti, jackpot, superJackpot, raiseMult, startHurry, hurryShot, chainStar, pay, bell };
