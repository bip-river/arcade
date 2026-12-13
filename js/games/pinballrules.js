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
import { FIGURES, KINDS, KIND_ORDER, PALETTES, BACKDROP, SIZE_MIN, SIZE_MAX, LEG, TWISTS, LEGS, legOf, legInfo, isDaily, partAt, STEPS, STORIES, STORY_NONE, HIDDEN } from './pinballsky.js';
import { realForChart, realForNight, nightOf, realStories } from './pinballreal.js';

export const W = 1, H = 2;
export const R = 0.022;                 // the ball
export const LANE = 0.885;              // the plunger lane runs from here to the right wall
// The plunger's tip, where a waiting ball rests: high enough that the rod and its spring show
// below it on the screen as they are drawn back.
export const LANE_FLOOR = 1.87;
export const BALLS = 3;
// Finishing a chart earns a ball (Jack's pick, 2026-12-09), up to this many in a game.
export const EXTRA_MAX = 2;
export const ballsOf = S => BALLS + (S.extra || 0);
export const SAVE_SECS = 10;            // ball save after each launch
export const GENTLE = { save: 20, speed: 0.85 };   // the gentle table: a longer ball save, and a slower ball (speed is for the UI's clock)
export const SPINNER = { x: 0.0775, y: 0.755, w: 0.062 };   // the spinner across the left orbit lane (see ORBIT_LOOK)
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
export const partOn = (S, id) => !S.parts || S.parts.includes(id);
export const multOf = S => (S.mult && S.t < S.mult.until ? S.mult.x : 1);
export const hurryValue = (h, t) => Math.round((HURRY.end + (h.value - HURRY.end) * Math.max(0, 1 - (t - h.t0) / HURRY.secs)) / 10) * 10;
// Everything scored goes through here, so the multiplier counts for all of it.
function pay(S, base) { const p = Math.round(base * multOf(S)); S.score += p; return p; }
export const POINTS = { spin: 40, lock: 500, bumper: 10, sling: 5, pane: 25, target: 100, bank: 750, loop: 200, climb: 300, figure: 500, picture: 5000, skill: 1000, mission: 2500, align: 10000, sun: 250, lane: 100, lanes: 1000, chime: 150, chimes: 1500, hole: 1500, moon: 500, fullmoon: 5000 };
// The orbit and its spinner (refined 2026-12-11; first build in the _V1 consts).
//   spinner  'plate' a gilt plate off the wall above the lane | 'blade' a blade on a wire between
//            two brackets, inside the lane, flickering edge-on as it turns
//   lane     'rod' the lane's guide alone | 'channel' the lane's floor engraved, its foot a brass flap
//   path     'none' | 'marks' arrows along the arch and a star where the orbit counts |
//            'lamps' the same, with lamps along the arch that run after a made orbit
//   tally    false a points pop at each half turn | true a tick each half turn and one pop
//            with the total as it stops
// ORBIT_FEEL: spin = points a half turn, loop = points for going round, up = the spinner
// is turned only by a ball going up the lane (a ball falling back passes it by).
export const ORBIT_LOOK = { spinner: 'blade', lane: 'channel', path: 'marks', tally: true };
export const ORBIT_LOOK_V1 = { spinner: 'plate', lane: 'rod', path: 'none', tally: false };
export const ORBIT_FEEL = { spin: 20, loop: 600, up: false };
export const ORBIT_FEEL_V1 = { spin: 40, loop: 200, up: false };
export function setOrbitLook(o) { Object.assign(ORBIT_LOOK, o); Object.assign(SPINNER, ORBIT_LOOK.spinner === 'plate' ? { x: 0.075, y: 0.5, w: 0.07 } : { x: 0.0775, y: 0.755, w: 0.062 }); }
export function setOrbitFeel(o) { Object.assign(ORBIT_FEEL, o); POINTS.spin = ORBIT_FEEL.spin; POINTS.loop = ORBIT_FEEL.loop; }
setOrbitFeel({});

// ---------- the table ----------

const seg = (x1, y1, x2, y2, o = {}) => ({ x1, y1, x2, y2, ...o });

// The arch over the top, as short straight pieces.
export const ARCH = { cx: 0.5, cy: 0.36, rx: 0.46, ry: 0.32 };
function arch(n = 32) {
  const out = [];
  let px, py;
  for (let i = 0; i <= n; i++) {
    const t = Math.PI + Math.PI * i / n, x = ARCH.cx + ARCH.rx * Math.cos(t), y = ARCH.cy + ARCH.ry * Math.sin(t);
    if (i) out.push(seg(px, py, x, y));
    px = x; py = y;
  }
  return out;
}

// The ramp: a raised track from its mouth on the left, up and over the top, down the right
// side to the right inlane. A ball goes up only if it is going fast enough.
const RAMP_PTS = [[0.22, 0.99], [0.215, 0.74], [0.215, 0.5], [0.29, 0.33], [0.44, 0.25], [0.6, 0.27], [0.73, 0.37], [0.81, 0.56], [0.835, 0.8], [0.84, 1.08], [0.835, 1.34], [0.82, 1.47]];
// the refined end: the ramp comes down into the middle of the right inlane, clear of its post
const RAMP_PTS_INLANE = [[0.22, 0.99], [0.215, 0.74], [0.215, 0.5], [0.29, 0.33], [0.44, 0.25], [0.6, 0.27], [0.73, 0.37], [0.81, 0.56], [0.835, 0.8], [0.84, 1.08], [0.832, 1.3], [0.795, 1.44]];
function smooth(pts, per = 10) {
  const out = [];
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
// The ramp refined (2026-12-11, Jack's picks): a mouth a third wider and a little less speed
// needed to climb; a ball that falls back rides a short wire return onto the left inlane (it
// used to drop straight down the middle between the flippers); and the ride ends slowed, so
// the ball rolls down the right inlane to the flipper for a calm catch.
export const RAMP_FEEL = { enter: 1.0, drag: 0.1, exitV: 1.0 };
function track(raw) {
  const pts = smooth(raw), len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
}
// The ramp's entrance, exit and hold, refined (2026-12-11). Each can be set back to how it
// was (the first value in each comment), for comparing:
//   mouth   'posts' two loose posts either side | 'funnel' the posts become a funnel's sides
//   glide   false: the ball jumps to the ramp's middle | true: it eases in from where it came
//   ret     'centre' the wire return starts inside the mouth | 'lip' it leaves from under the lip
//   exit    'post' the ramp ends over the inlane's post | 'inlane' it comes down into the inlane
//   hold    'track' held balls sit on the ramp's own track | 'crest' a cradle above the crest
//   release 'lane' multiball balls come from the plunger | 'cradle' the held balls roll out
export const RAMP_LOOK = { mouth: 'funnel', glide: true, ret: 'lip', exit: 'inlane', hold: 'crest', release: 'cradle' };
export const RAMP_V1 = { mouth: 'posts', glide: false, ret: 'centre', exit: 'post', hold: 'track', release: 'lane' };
// The drain, refined (2026-12-11): an apron with a brass lip across the foot of the table
// that a lost ball sinks under (first build: no apron; a ball rolled off the bottom of the
// screen), and a lamp in the lip's middle that is lit while the ball save is on.
//   apron 'none' | 'lip'     sink false | true     lamp false | true
export const DRAIN_LOOK = { apron: 'lip', sink: true, lamp: true };
export const DRAIN_V1 = { apron: 'none', sink: false, lamp: false };
export const DRAIN = { lip: 1.85, sink: 0.32 };
export function setDrainLook(o) { Object.assign(DRAIN_LOOK, o); }
export const RAMP = { mouth: { x1: 0.16, x2: 0.28, y: 0.955, top: 0.9, in1: 0.197, in2: 0.243 } };
export const RAMP_BACK = {};
// The path stars are laid along when a chart is drawn up: always the first ramp's, so every
// chart (and every saved one) keeps its stars where they were.
const RAMP_STARS = track(RAMP_PTS);
function shapeRamp() {
  const L = RAMP_LOOK;
  Object.assign(RAMP, track(L.exit === 'inlane' ? RAMP_PTS_INLANE : RAMP_PTS));
  // how far along the ramp its highest point is (the click as a ball tips over it)
  let j = 0; RAMP.pts.forEach((p, i) => { if (p[1] < RAMP.pts[j][1]) j = i; }); RAMP.top = RAMP.len[j];
  // the wire return from the ramp's mouth, down past the slingshot onto the left inlane
  Object.assign(RAMP_BACK, track(L.ret === 'lip'
    ? [[0.195, 1.0], [0.18, 1.1], [0.15, 1.25], [0.124, 1.4], [0.13, 1.53]]
    : [[0.22, 0.975], [0.2, 1.1], [0.15, 1.27], [0.122, 1.42], [0.13, 1.53]]));
  // the mouth's two sides: upright posts, or a funnel narrowing to the ramp's own rails
  const m = RAMP.mouth, f = L.mouth === 'funnel';
  Object.assign(MOUTH[0], { x1: m.x1, y1: 1.0, x2: f ? m.in1 : m.x1, y2: m.top });
  Object.assign(MOUTH[1], { x1: m.x2, y1: 1.0, x2: f ? m.in2 : m.x2, y2: m.top });
  // the cradle: two cups just over the crest, or (as first built) two places on the track
  const T = onRamp(RAMP.top);
  CRADLE.length = 0;
  for (let i = 0; i < 2; i++) CRADLE.push(L.hold === 'crest'
    ? { x: T.x - 0.028 + i * 0.056, y: T.y - 0.068, s: RAMP.top + 0.004 }
    : { ...onRamp(RAMP.total - 0.07 - i * 0.055), s: RAMP.total - 0.07 - i * 0.055 });
}
const MOUTH = [{}, {}];
export const CRADLE = [];
export function setRampLook(o) { Object.assign(RAMP_LOOK, o); shapeRamp(); }
// the open width of the mouth at height y (the funnel narrows as it rises)
export function mouthAt(y) {
  const m = RAMP.mouth;
  if (RAMP_LOOK.mouth !== 'funnel') return [m.x1, m.x2];
  const f = Math.max(0, Math.min(1, (1.0 - y) / (1.0 - m.top)));
  return [m.x1 + (m.in1 - m.x1) * f, m.x2 + (m.in2 - m.x2) * f];
}
export function onRamp(s, T = RAMP) {
  const { pts, len } = T;
  let i = 1;
  while (i < len.length - 1 && len[i] < s) i++;
  const a = pts[i - 1], b = pts[i], f = (s - len[i - 1]) / (len[i] - len[i - 1] || 1);
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  return { x: a[0] + dx * f, y: a[1] + dy * f, tx: dx / d, ty: dy / d };
}

export const BUMPERS = [{ x: 0.33, y: 0.6, r: 0.056 }, { x: 0.6, y: 0.57, r: 0.056 }, { x: 0.47, y: 0.8, r: 0.056 }];
// The planets turn round the sun together on their brass arms, once in TURN seconds; the
// BUMPERS above are where they start. During the Grand Alignment they turn three times as fast.
export const SUN = { x: 0.47, y: 0.66 }, TURN = 100;
export const ARMS = BUMPERS.map(B => ({ r: Math.hypot(B.x - SUN.x, B.y - SUN.y), a: Math.atan2(B.y - SUN.y, B.x - SUN.x) }));
// How the planets play (refined 2026-12-11; the first build's values in PLANET_V1):
//   kick   the push a struck planet gives, on top of the bounce
//   arm    how far out on their arms the planets ride (1 = where BUMPERS puts them)
//   rest   a planet's pause after a kick before it can kick again, in seconds
export const PLANET_FEEL = { kick: 1.5, arm: 1, rest: 0 };
export const PLANET_V1 = { kick: 1.5, arm: 1, rest: 0 };
// How the planets look (refined 2026-12-11; first build in PLANET_LOOK_V1):
//   hit    'bleach' a struck planet washes pale | 'ring' it keeps its colour, rims in gilt, rings out
//   rings  'wide' Saturn's ring and the moons reach far past what the ball can hit | 'tucked'
//   arms   'under' the ball rolls over the brass arms | 'over' the arms ride above it
//   paths  false | true: each planet's orbit engraved faintly round the sun
export const PLANET_LOOK = { hit: 'ring', rings: 'tucked', arms: 'over', paths: true };
export const PLANET_LOOK_V1 = { hit: 'bleach', rings: 'wide', arms: 'under', paths: false };
export const planetAt = (S, i) => { const a = ARMS[i].a + (S ? S.turn || 0 : 0), r = ARMS[i].r * PLANET_FEEL.arm; return { x: SUN.x + r * Math.cos(a), y: SUN.y + r * Math.sin(a), r: BUMPERS[i].r }; };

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
// How the sun looks (refined 2026-12-11; first build in SUN_LOOK_V1):
//   rays   'page' the rays are painted on the page and gilt rays turn over them when the sun
//          is open | 'light' the rays are the sun's own: faint ink while it is dark, gilt and
//          glowing and slowly turning while it is open (vermilion for the Alignment)
//   beacon false | true: a ring pulses on the table round the open sun
//   over   false the ball rolls over the hub | true the hub and sun stand above the ball, as
//          the raised arms do, and a caught ball goes in under the sun, which flares
//   studs  'dots' three pale dots | 'sockets' three engraved sockets that fill with gilt stars
// SUN_FEEL: r = how near the ball must pass to be caught, hold = seconds the sun keeps it.
export const SUN_LOOK = { rays: 'light', beacon: false, over: true, studs: 'sockets' };
export const SUN_LOOK_V1 = { rays: 'page', beacon: false, over: false, studs: 'dots' };
export const SUN_FEEL = { r: 0.04, hold: 0.9 };
export const SUN_FEEL_V1 = { r: 0.04, hold: 0.9 };
// The bonus count as a ball ends: stars, figures and missions this ball, times one more for
// each mission. A tilted ball loses it.
export const BONUS = { star: 10, fig: 250, mission: 1000, maxX: 5 };
export const newMissions = (round = 0) => ({ sun: true, on: null, used: [], count: 0, round, relight: 0, offAt: 0 });
export const SLINGS = [[[0.155, 1.4], [0.155, 1.555], [0.255, 1.625]], [[0.76, 1.4], [0.76, 1.555], [0.66, 1.625]]];
export const TARGETS = [0, 1, 2].map(i => ({ x: 0.79, y1: 0.985 + i * 0.077, y2: 1.052 + i * 0.077 }));
// The moon targets (refined 2026-12-11; first build in the _V1 consts):
//   face   'real' last night's, tonight's and tomorrow's real moon (often dark) | 'phases' a
//          crescent, a half and a full moon, top to bottom, always lit
//   down   'dashed' a dropped target leaves a dashed outline | 'slot' it sinks into a dark slot
//          in the brass, and rises again with a glint when the bank resets
//   frame  'card' paper cards standing out in front of the face | 'brass' slim cards in brass
//          edging, their faces where the ball meets them
// TARGET_FEEL: hit = how hard (speed into the face) a ball must strike to drop one; reset =
// seconds before a dropped bank stands up again.
export const TARGET_LOOK = { face: 'phases', down: 'slot', frame: 'brass' };
export const TARGET_LOOK_V1 = { face: 'real', down: 'dashed', frame: 'card' };
export const TARGET_FEEL = { hit: 0.25, reset: 3 };
export const TARGET_FEEL_V1 = { hit: 0.25, reset: 3 };
// The top lanes, "the three windows" (2026-12-13): short lanes under the arch. A ball rolling
// through a dark window lights it; light them all and they ring out, go dark, and give a step
// of end-of-ball bonus (and a star of the figure you're working on). A flipper press shifts the
// lit windows one place left or right, so you can move a dark window under a falling ball.
//   place   'top' under the arch | 'low' above the planets
//   n       how many windows      change  flippers shift the lit windows
//   bonus   bonus x a full set gives       stars  stars lit by a full set
//   keep    lit windows stay lit from one ball to the next
//   skill   'window' once the windows are on the table, the plunger's lit landing is a lit
//           window instead (a launch that drops through it pays the landing) | 'spot' as before
// Measured: up top under the arch, the posts turn away launches coming off the arch; lower
// down (above the planets) a soft or middling pull drops through a window, so they sit there.
export const LANES = { place: 'low', n: 3, change: true, bonus: 1, stars: 1, keep: true, look: 'windows', skill: 'window', w: 0.085, post: 0.008 };
export const LANES_PLACE = { top: { y1: 0.145, y2: 0.215, cx: 0.47 }, low: { y1: 0.355, y2: 0.425, cx: 0.47 } };
export const LANE_POSTS = [];
// where the windows' guides stand: n + 1 posts, a lane width apart, round the middle
export function setLanes(o = {}) {
  Object.assign(LANES, o);
  const P0 = LANES_PLACE[LANES.place], x0 = P0.cx - LANES.w * LANES.n / 2;
  LANE_POSTS.length = 0;
  for (let i = 0; i <= LANES.n; i++) LANE_POSTS.push({ x: x0 + i * LANES.w, y1: P0.y1, y2: P0.y2 });
  LANES.y1 = P0.y1; LANES.y2 = P0.y2; LANES.mid = (P0.y1 + P0.y2) / 2; LANES.x0 = x0; LANES.x1 = x0 + LANES.w * LANES.n;
}
setLanes();
// the plunger's lit landing is a window, while the windows are on the table
export const windowShot = S => LANES.skill === 'window' && partOn(S, 'lanes');
export const laneOf = x => { const i = Math.floor((x - LANES.x0) / LANES.w); return i >= 0 && i < LANES.n && Math.abs(x - (LANES.x0 + (i + 0.5) * LANES.w)) < LANES.w / 2 - LANES.post ? i : -1; };
// The chime posts (round 2 of the playfield items, 2026-12-13): three stand-up targets. A lit
// post sinks flush until the chord (Jack's pick: standing posts blocked 15-20% of the planet
// and sun shots). A post struck firmly from the front rings its note, lights, and lights the
// dark goal star nearest it on the chart. All three lit ring a chord, go dark, and pay the set.
// place: where they stand; hit: what one post lights ('near' the star nearest, 'none');
// set: what a full set gives ('sun' lights the sun, 'kick' relights the kickback, 'save' ten
// seconds of ball save, 'points' only points); lit: what a lit post does ('stand' stays up,
// 'sink' drops flush into the table until the chord, so the way to the orrery opens as you
// ring them); speed: how hard a hit must be.
export const CHIMES = { place: 'wide', hit: 'near', set: 'sun', lit: 'sink', speed: 0.25, len: 0.05, post: 0.006, save: 10 };
// Each post: centre, and the way its face looks (toward the flipper it is shot from).
export const CHIMES_PLACE = {
  spread: [{ x: 0.305, y: 1.075, to: [0.56, 1.74] }, { x: 0.47, y: 0.935, to: [0.46, 1.74] }, { x: 0.645, y: 1.075, to: [0.36, 1.74] }],
  arc: [{ x: 0.385, y: 0.93, to: [0.52, 1.74] }, { x: 0.47, y: 0.955, to: [0.46, 1.74] }, { x: 0.555, y: 0.93, to: [0.40, 1.74] }],
  wide: [{ x: 0.355, y: 0.975, to: [0.56, 1.74] }, { x: 0.47, y: 0.945, to: [0.46, 1.74] }, { x: 0.6, y: 0.975, to: [0.36, 1.74] }],
  right: [{ x: 0.752, y: 0.64, to: [0.3, 1.74] }, { x: 0.752, y: 0.72, to: [0.3, 1.74] }, { x: 0.752, y: 0.80, to: [0.3, 1.74] }],
};
// The black hole (round 3 of the playfield items, 2026-12-13): a dark well set in the table.
// A ball that rolls near is pulled toward it; slow enough at the middle, it is swallowed, spirals
// down and is held a moment, then flung out. While it's held, a flipper chooses the way out:
// left flipper round the left orbit, right flipper up through the windows; no flipper, a soft
// roll down to the left flipper. A swallow lights the dark stars round it (its "horizon").
// place: where it sits; open: 'always', or 'lit' (only after a chord of the chime posts);
// reach: how far its pull is felt; pull: how hard; vcap: how slow a ball must be to be caught;
// hold: seconds held (the spiral included); stars: how many dark stars round it light;
// ways: 'flip' (a flipper chooses), 'random' (it picks a way itself), 'soft' (always the soft roll).
// grab: how near a slow ball must come to be caught; it then circles in (turns, over `spiral`
// seconds) before it drops; tug: extra pull on a slow ball (0 = the same pull for every speed);
// idle: the way out when no flipper is held ('left' hurls it round the orbit, 'soft' a gentle
// roll to the left flipper, 'pick' either strong way at random).
export const HOLE = { place: 'right', open: 'always', ways: 'flip', reach: 0.085, pull: 1.6, vcap: 0.75, r: 0.024, hold: 2.0, spiral: 1.1, turns: 2, grab: 0.055, tug: 2, idle: 'left', stars: 3, horizon: 0.14, cool: 1.2 };
export const HOLE_PLACE = {
  right: { x: 0.63, y: 1.2, exit: { soft: [-0.75, 0.66, 0.55], left: [-0.971, -0.238, 4.6], right: [0.423, -0.906, 2.4] }, to: { left: 'orbit', right: 'windows' } },
  low: { x: 0.47, y: 1.235, exit: { soft: [-0.6, 0.4, 0.55], left: [-0.932, -0.362, 4.6], right: [0.866, -0.5, 2.4] }, to: { left: 'orbit', right: 'moons' } },
};
// the ways out (direction and speed before gravity scaling), measured from each place to make their shot
export const HOLE_EXIT = {};
export function setHole(o = {}) { Object.assign(HOLE, o); const Pl = HOLE_PLACE[HOLE.place]; HOLE.x = Pl.x; HOLE.y = Pl.y; HOLE.to = Pl.to; Object.assign(HOLE_EXIT, Pl.exit); }
setHole();
export const holeOpen = S => partOn(S, 'hole') && !S.tilt && (HOLE.open === 'always' || !!S.holeLit);
// The orbiting moon (round 4 of the playfield items): a small moon going round one planet as
// the planets turn round the sun. Clip it for a moonshot.
//   host    0 | 1 | 2 the planet it circles, or 'sun' (a wide path round the whole orrery)
//   orbit   its distance from the host's middle; r its size
//   period  seconds for one trip round; dwell 0..1 how much it lingers at the front of its
//           path (the side nearest the flippers), so a shot can be timed
//   kind    'solid' the ball bounces off it | 'pass' the ball rolls over it (it never blocks)
//   give    'phase' each moonshot waxes it a phase; full, it brings moonlight (`light` seconds:
//           every planet strike pays double and lights the dark star nearest it) |
//           'stars' each moonshot lights the `stars` dark stars nearest it | 'points' a
//           moonshot pays more each time
export const MOON = { host: 1, orbit: 0.085, r: 0.016, period: 7, dwell: 0, kind: 'solid', give: 'phase', phases: 4, light: 20, stars: 2, cool: 0.4 };
export const MOON_HOSTS = ['sun', 0, 1, 2];
export function setMoon(o = {}) { Object.assign(MOON, o); }
export function moonAt(S) {
  const H = MOON.host === 'sun' ? SUN : planetAt(S, MOON.host), a = S ? S.moonA || 0 : 0;
  return { x: H.x + Math.cos(a) * MOON.orbit, y: H.y + Math.sin(a) * MOON.orbit, r: MOON.r, a };
}
// It goes round at its own pace, slower at the front of its path when it dwells.
function moonTurn(S, dt) {
  const a = S.moonA || 0, front = Math.max(0, Math.cos(a - Math.PI / 2));
  S.moonA = (a + dt * 2 * Math.PI / MOON.period * (1 - 0.8 * MOON.dwell * front * front) * (S.align === 'on' ? 2 : 1)) % (2 * Math.PI);
}
export const moonlit = S => !!S.moonUntil && S.t < S.moonUntil;
export const CHIME_POSTS = [];
export function setChimes(o = {}) {
  Object.assign(CHIMES, o);
  CHIME_POSTS.length = 0;
  for (const q of CHIMES_PLACE[CHIMES.place]) {
    const dx = q.to[0] - q.x, dy = q.to[1] - q.y, L = Math.hypot(dx, dy), nx = dx / L, ny = dy / L, h = CHIMES.len / 2;
    CHIME_POSTS.push({ x: q.x, y: q.y, nx, ny, x1: q.x - ny * h, y1: q.y + nx * h, x2: q.x + ny * h, y2: q.y - nx * h });
  }
}
setChimes();
export const FLIPPERS = [
  { x: 0.29, y: 1.735, rest: 0.58, up: -0.54 },
  { x: 0.625, y: 1.735, rest: Math.PI - 0.58, up: Math.PI + 0.54 },
];
// A little longer than a real flipper's share of the table, with a wider swing: more reach and
// flatter cross shots. The rest angle droops a touch more so the gap between the tips stays
// about one and a half balls.
export const FLIP_LEN = 0.152, FLIP_R = 0.017;
// The rubber. catch: how much a held, still flipper gives back when a ball lands on it (a real
// held flipper is soft, so a ball settles instead of bouncing off). grip: how much of the ball's
// slide along a swinging flipper the rubber takes away, so a flip from one spot sends the ball
// out along the flipper's face, the same way each time. drag: 0.4how much of a landing ball's slide
// a held flipper's rubber takes away, so a fast ball doesn't skid off the end.
export const FLIP = { catch: 0.06, grip: 0.35, drag: 0.4 };
export const ORBIT_X = 0.115;            // the left orbit lane is between the wall and this guide
export const OUT_L = 0.09, OUT_R = 0.826;   // the posts between the outlanes and the inlanes
// The kickback (refined 2026-12-11, Jack's picks): lit at the start of a game and earned again
// (the moon bank, or a figure drawn before the moons are reached); it waits while the ball save
// is on; its throw meets a deflector at the outlane's top and goes out onto the upper left.
export const KICK = { v: 2.4, defl: [1.34, 1.20, 0.06] };
KICK.under = (() => { const dx = KICK.defl[2], dy = KICK.defl[1] - KICK.defl[0], L = Math.hypot(dx, dy); return [-dy / L, dx / L]; })();

export const WALLS = [
  ...arch(),
  seg(0.04, 0.36, 0.04, 2.1), seg(0.96, 0.36, 0.96, 2.05), seg(LANE, 0.5, LANE, 2.0),
  // the posts between each outlane (which drains) and inlane (which feeds a flipper)
  // each inlane ends a hair above the resting flipper's top, so a ball rolls on without a bump
  seg(OUT_L, 1.4, OUT_L, 2.1), seg(OUT_L, 1.59, 0.27, 1.7),
  seg(OUT_R, 1.4, OUT_R, 2.1), seg(OUT_R, 1.59, 0.645, 1.7),
  seg(LANE, 1.3, 0.852, 1.355),           // a lip over the right outlane, so a ball dropping down the wall is not sure to drain
  seg(LANE, LANE_FLOOR, 0.96, LANE_FLOOR),
  // the one-way gate at the top of the lane: a ball coming down the arch goes onto the table
  seg(0.96, 0.4, LANE, 0.5, { oneway: [-0.8, -0.6] }),
  // the left orbit lane's guide
  seg(ORBIT_X, 0.56, ORBIT_X, 1.03),
  // under it, a slant that turns a ball coming down the lane back onto the table
  seg(0.04, 1.07, 0.112, 1.135, { oneway: [0.67, -0.74] }),
  // at the top of the left outlane, a deflector a rising ball meets from below: the kickback's
  // throw goes out over the post onto the table, not on up the orbit lane (a falling ball passes)
  seg(0.04, KICK.defl[0], 0.04 + KICK.defl[2], KICK.defl[1], { oneway: KICK.under }),
  // the ramp's mouth: its two sides
  MOUTH[0], MOUTH[1],
  // the block behind the drop targets
  seg(0.79, 0.975, LANE, 0.9), seg(0.805, 1.22, LANE, 1.15), seg(0.805, 0.975, 0.805, 1.22),
  ...SLINGS.flatMap((t, i) => [seg(...t[0], ...t[2], { sling: i }), seg(...t[0], ...t[1]), seg(...t[1], ...t[2])]),
];
shapeRamp();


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
export const SPOTS = [[0.075, 0.5, 0.045], ...[[0.078, 0.925], [0.22, 1.03], [0.47, 0.965], [0.705, 1.095]].flatMap(([x, y]) => [[x, y, 0.04], [x, y + 0.06, 0.055]])];
export const NEAR = 0.025;              // how near a lit ball must pass to light a star
const OBJECTS = ['Lantern', 'Heron', 'Kettle', 'Anchor', 'Fox', 'Bell', 'Key', 'Sailboat', 'Willow', 'Hare', 'Comb', 'Kite',
  'Ladder', 'Fiddle', 'Owl', 'Teapot', 'Thimble', 'Pear', 'Swan', 'Compass', 'Spindle', 'Acorn', 'Lighthouse', 'Wren',
  'Shell', 'Mitten', 'Snail', 'Harp', 'Oar', 'Feather', 'Beehive', 'Tortoise', 'Moth', 'Hourglass', 'Pinecone', 'Otter',
  'Locket', 'Windmill', 'Sparrow', 'Candle', 'Trowel', 'Gull', 'Clover', 'Spoon', 'Stag', 'Bellows', 'Quill', 'Fern'];
// Inside a triangle, or within m of its edges.
function inTri(x, y, t, m) {
  let inside = true;
  for (let i = 0; i < 3; i++) {
    const [x1, y1] = t[i], [x2, y2] = t[(i + 1) % 3], [x3, y3] = t[(i + 2) % 3];
    const side = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1), ref = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
    if (side * ref < 0) inside = false;
  }
  if (inside) return true;
  for (let i = 0; i < 3; i++) { const [x1, y1] = t[i], [x2, y2] = t[(i + 1) % 3], dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))); if (Math.hypot(x - x1 - u * dx, y - y1 - u * dy) < m) return true; }
  return false;
}
// Where a star would sit under a part, or where no ball can pass.
export function blocked(x, y) {
  if (Math.hypot(SUN.x - x, SUN.y - y) < 0.075) return true;     // the sun (the planets turn over the stars)
  if (x > 0.77 && y > 0.86 && y < 1.34) return true;             // the drop-target block
  if (x > 0.15 && x < 0.29 && y > 0.86 && y < 1.03) return true;  // the ramp's mouth
  if (Math.abs(x - ORBIT_X) < 0.03 && y > 0.53 && y < 1.06) return true;
  if (x > LANE - 0.04) return true;
  if (x > LANES.x0 - 0.03 && x < LANES.x1 + 0.03 && y > LANES.y1 - 0.03 && y < LANES.y2 + 0.015) return true;   // the top lanes
  if (CHIME_POSTS.some(Q => Math.hypot(x - Q.x, y - Q.y) < 0.045)) return true;   // the chime posts
  if (Math.hypot(x - HOLE.x, y - HOLE.y) < 0.04) return true;   // the black hole's well (its horizon stars sit round it)
  if (SLINGS.some(t => inTri(x, y, t, 0.03))) return true;            // under a slingshot
  return false;
}
// Where the ball spends its time: seconds a minute in each 0.05 cell of the field, as a
// digit on a doubling scale (0 = never). Measured with the robot player over 80 games
// (tools: /tests/pinball.test.mjs checks the stars it gives are all within reach).
const DENSITY = ["00000000000000000000","00000145555555100000","00015555555556651000","00365544555555566300","02555454545555555600","05555555445454555400","05554445454444555400","05555545555445555400","06555555555455555500","07555555555455556500","07555544554005566400","06465200554004666400","06465200544236666400","06465544555566566500","06465555444566666500","06565555103566666400","06566666103666666400","06566666645666667500","06545566666666776000","07546466666667760000","07667666666667760000","07877666666666760000","05777666666666660000","06677777666666660000","06667677667666666600","06677767677666677500","06677767777766677200","06667777777776776300","04557777777777663400","04607777777777465300","04705777777776075300","04851677777775485300","04587677887776861300"];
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
    const p = onRamp(f * RAMP_STARS.total, RAMP_STARS);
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
  const k = Math.max(1, n | 0), rnd = mulberry32(k * 7919 + 3), kind = kindOf(k), K = KINDS[kind];
  const gauss = () => { let a = 0; for (let i = 0; i < 4; i++) a += rnd(); return (a - 2) / 0.577; };
  const stars = [];
  // The last chart of each leg is a grand one, the first after it a little smaller.
  const grand = k % LEG === 0;
  // Tonight's sky follows the real calendar (pinballreal.js): the longest night brings a long chart.
  const night = isDaily(k) ? nightOf(k) : null;
  const size = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round((K.size + (rnd() - 0.5) * 8) * (grand ? 1.3 : 1)))) + (night && night.kind === 'longest' ? 24 : 0);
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
  const pool = FIGURES.slice(), sections = [];
  const scale = big ? 0.17 : kind === 'clusters' ? 0.11 : 0.13;
  for (let f = 0; f < anchors.length && pool.length; f++) {
    const F = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    let placed = null, placedRot = 0, placedMir = 1;
    for (let t = 0; t < 80 && !placed; t++) {
      const j = 0.02 + t * 0.003, cx = anchors[f][0] + gauss() * j, cy = anchors[f][1] + gauss() * j * 1.3;
      const rot = (rnd() - 0.5) * 0.7, sc = scale * (0.95 + rnd() * 0.2) * (1 - t * 0.003), mir = rnd() < 0.5 ? -1 : 1;
      const pts = F.p.map(([px, py]) => { const x0 = px * mir, X = x0 * Math.cos(rot) - py * Math.sin(rot), Y = x0 * Math.sin(rot) + py * Math.cos(rot); return [cx + X * sc, cy + Y * sc * 1.05]; });
      if (pts.every(([x, y]) => okAt(x, y, 4) && clear(x, y, 0.06))) { placed = pts; placedRot = rot; placedMir = mir; }
    }
    if (!placed) continue;
    const sec = sections.length, idx = [];
    placed.forEach(([x, y], j) => { idx.push(stars.length); put(x, y, { sec, fig: sec, tp: [F.p[j][0] * placedMir, F.p[j][1]] }); });
    sections.push({ name: 'The ' + F.name, figure: F.name, move: F.move || 'glow', rot: placedRot, mir: placedMir, panes: idx, lines: F.l.map(([a, b]) => [idx[a], idx[b]]), col: sec % 6 });
  }
  // Stars for aimed shots: up the ramp, and up the orbit lane.
  const start = 0.1 + rnd() * 0.05;
  for (let f = start, n2 = 0; f < 0.96 && n2 < 6; f += 0.05 + rnd() * 0.02) {
    const p = onRamp(f * RAMP_STARS.total, RAMP_STARS);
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
  const pal = PALETTES[(k * 5 + (kind.length)) % PALETTES.length];
  // The chart's twist.
  const twist = twistOf(k), rt = mulberry32(k * 613 + 9);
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
  // A real constellation (pinballreal.js), on every other voyage chart and every night's:
  // its stars where they stand in the sky, never turned over, set in after everything else
  // so the chart's own stars keep their places (a saved chart's lit stars stay lit). A loose
  // star in its way steps aside; a figure in its way means another spot.
  const R = isDaily(k) ? realForNight(k) : realForChart(k);
  if (R) placeReal(R, stars, sections, put, mulberry32(k * 1777 + 41));
  // Now and then a figure in no list hides among the loose stars, undotted (a moment of wonder).
  const H = hiddenFor(k);
  if (H) for (const F of [H, ...HIDDEN.filter(f => f !== H)]) if (placeReal({ ...F, mag: F.p.map(() => 3.2) }, stars, sections, put, mulberry32(k * 3191 + 7), { hidden: true, name: 'The ' + F.name, figure: F.name, move: F.move, real: false })) break;
  return {
    n: k, v: 2, kind, title: K.title, grand, shape, twist, goal, goalStars, night, real: R ? R.name : null, leg: legInfo(k), backdrop: BACKDROP[kind], palette: pal, col: pal.col,
    panes: stars, sections,
    near: (x, y, r = NEAR) => { const out = []; stars.forEach((q, i) => { const rr = q.big ? r * 1.5 : r; if (Math.abs(q.x - x) < rr && Math.abs(q.y - y) < rr && Math.hypot(q.x - x, q.y - y) < rr) out.push(i); }); return out; },
  };
}
// Where a real constellation goes: a spot, tried at random, where every star of it is on the
// field, off the fixed parts, and clear of every figure's stars; then loose stars too near
// one of its stars move just clear (keeping their places in the chart).
export const REAL_SCALE = 0.2;
// The chart a hidden figure lies in: about one chart in twelve from chart 3 (5, 14, 27…), and
// one Tonight's sky in twenty.
const pickOf = (n, salt) => { let t = (n * 2654435761 + salt * 40503) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519) >>> 0; t = (t ^ (t >>> 13)) >>> 0; return t / 4294967296; };
export const hiddenFor = k => (k >= 3 && pickOf(k, 77) < (isDaily(k) ? 1 / 20 : 1 / 12) ? HIDDEN[k % HIDDEN.length] : null);
function placeReal(R, stars, sections, put, rnd, as = null) {
  const okAt = (x, y) => inField(x, y) && y <= 1.58 && !blocked(x, y) && density(x, y) >= 4 && SPOTS.every(([sx, sy, r]) => Math.hypot(x - sx, y - sy) >= r);
  let best = null, bestBump = Infinity;
  for (let t = 0; t < 800; t++) {   // 800 tries: the table's parts leave less room for the big ones
    const cx = 0.14 + rnd() * 0.6, cy = 0.2 + rnd() * 1.25, rot = (rnd() - 0.5) * 0.5, sc = REAL_SCALE * (1 - Math.min(0.4, t * 0.0012));
    const pts = R.p.map(([px, py]) => { const X = px * Math.cos(rot) - py * Math.sin(rot), Y = px * Math.sin(rot) + py * Math.cos(rot); return [cx + X * sc, cy + Y * sc * 1.05]; });
    if (!pts.every(([x, y]) => okAt(x, y))) continue;
    if (stars.some(q => (q.fig != null || q.aim) && pts.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < 0.05))) continue;
    const bump = stars.filter(q => pts.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < 0.05)).length;
    if (bump < bestBump) { best = { pts, rot }; bestBump = bump; if (!bump) break; }
  }
  if (!best) return false;
  const sec = sections.length, idx = [];
  best.pts.forEach(([x, y], j) => { idx.push(stars.length); put(x, y, { sec, fig: sec, real: !as, tp: [R.p[j][0], R.p[j][1]], mag: Math.max(0.45, 1.05 - (R.mag[j] || 3) * 0.13), big: false }); });
  sections.push({ name: R.name, figure: R.name, real: true, id: R.id, move: 'glow', rot: best.rot, mir: 1, panes: idx, lines: R.l.map(([a, b]) => [idx[a], idx[b]]), col: sec % 6, ...(as || {}) });
  const mine = new Set(idx);
  for (let i = 0; i < stars.length; i++) {
    const q = stars[i];
    if (mine.has(i) || q.fig != null || q.aim || !best.pts.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < 0.05)) continue;
    let to = null;
    for (let d = 0.02; d < 0.2 && !to; d += 0.01) for (let a = 0; a < 16 && !to; a++) {
      const x = q.x + Math.cos(a * Math.PI / 8) * d, y = q.y + Math.sin(a * Math.PI / 8) * d;
      if (okAt(x, y) && best.pts.every(([px, py]) => Math.hypot(px - x, py - y) >= 0.05) && stars.every((o, j) => j === i || Math.hypot(o.x - x, o.y - y) >= 0.04)) to = [x, y];
    }
    if (to) { q.x = to[0]; q.y = to[1]; }
  }
  return true;
}
const charts = new Map(), charts1 = new Map();
const cache = (m, f, n) => { if (!m.has(n)) { m.set(n, f(n)); if (m.size > 6) m.delete(m.keys().next().value); } return m.get(n); };
export const chartOf = (n, v = 2) => v === 1 ? cache(charts1, makeChart1, n) : cache(charts, makeChart, n);
export const windowOf = chartOf;

// ---------- a game ----------

const LANE_X = 0.9225, LANE_Y = LANE_FLOOR - R;

export function newGame(seed = 1, windowN = 1) {
  const S = {
    seed: seed | 0, r: seed | 0, t: 0, score: 0, ball: 1, over: false,
    win: windowN, lit: {}, half: {}, done: [], windows: 0, extra: 0,
    balls: [], wait: true, saveUntil: 0, saves: 0, skill: 0.5, kick: true,   // the kickback: lit at the start of a game, then earned
    flip: [{ a: FLIPPERS[0].rest, w: 0 }, { a: FLIPPERS[1].rest, w: 0 }],
    targets: [true, true, true], bankAt: 0, climbs: 0, multi: 'off',
    nudges: [], tilt: 0, path: [], hits: { bumper: 0, sling: 0, climb: 0, loop: 0, bank: 0, mission: 0, align: 0, lanes: 0, chime: 0, chimes: 0, hole: 0 },
    spin: { a: 0, w: 0, n: 0 }, locked: 0, mult: { x: 1, until: 0 }, jack: null, hurry: null, hurries: 0, calm: { until: 0, was: null, shower: false, hurry: false }, chain: { n: 0, t: -99, best: 0 }, gentle: false, help: { save: 0, reach: 1 }, lives: [], launchedAt: 0, turn: 0, ms: newMissions(0), align: 'off', alignUntil: 0, starlight: 0, tally: { stars: 0, figs: 0, missions: 0, lanes: 0 },
    lanes: [], keyWas: [false, false], chimes: [], chimeReady: [0, 0, 0],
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
  if (S.mult) S.mult = { x: 1, until: 0 }; // a new ball starts at ×1
  S.nudges = [];
  if (!LANES.keep || !S.lanes) S.lanes = [];
  freshShot(S);
  S.path.push(null);
}

export const SKILL_BAND = 0.1;
// The skill shot takes timing (Jack, 2026-12-11): the gold band drifts up and down the scale
// while a ball waits, so a pull has to be let go as the band passes it.
export const SKILL = { drift: 0.12, period: 2.6 };
export const skillAt = (S, t = S.t) => Math.max(0.12, Math.min(0.95, S.skill + SKILL.drift * Math.sin(2 * Math.PI * (t - (S.skillT0 || 0)) / SKILL.period)));
// The lit landing, a second skill shot that needs the table learned: strength picks where
// across the top the ball comes down (measured: from x 0.74 at the softest pull to about 0.09
// at 0.42; harder pulls go on round into the left orbit). Each ball one spot on that line is
// lit; a ball that comes down through it in its first seconds pays and lights the stars there.
export const AIM = { y: 0.45, r: 0.045, secs: 3, points: 2500, stars: 0.1, lo: 0.04, hi: 0.36 };
export const aimX = p => 0.74 - 1.55 * p;
// a new ball's band and lit landing (the landing from the band's draw, so no extra dice)
function freshShot(S) {
  S.skill = 0.3 + rand(S) * 0.5;
  S.skillT0 = S.t;
  const f = (S.skill * 7.31) % 1;
  S.aim = { x: aimX(AIM.lo + f * (AIM.hi - AIM.lo)), lane: Math.min(LANES.n - 1, Math.floor(f * LANES.n)), state: 'lit' };
}
// Launch speed (before gravity scaling): even the softest pull clears the lane's curve onto the
// table, and strength chooses how hard the ball comes round the top.
export const PLUNGE = { min: 3.0, span: 0.95 };
// Lets the plunger go with power p (0 to 1). Returns the events.
export function launch(S, p, f = FEEL) {
  if (!S.wait || S.over) return [];
  const b = S.balls.find(q => q.x > LANE && q.y > LANE_FLOOR - 0.16);
  if (!b) { S.wait = false; return []; }
  const v = (PLUNGE.min + PLUNGE.span * Math.max(0, Math.min(1, p))) * Math.sqrt(gravity(f) / 2.07);
  b.vy = -v; b.vx = 0;
  S.wait = false;
  S.launchedAt = S.t;
  S.saveUntil = S.t + (S.gentle ? GENTLE.save : SAVE_SECS) + (S.help ? S.help.save : 0);
  b.charge = 1; b.col = 5;                 // the launch lights the ball for its trip over the top
  b.clean = true;                          // touching nothing yet (a moment of wonder if it finds the sun)
  const out = [{ type: 'plunge', p }];
  if (S.aim && S.aim.state === 'lit') { S.aim.state = 'flying'; S.aim.until = S.t + AIM.secs; }
  if (Math.abs(p - skillAt(S)) <= SKILL_BAND / 2) {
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
  laneChange(S, keys, out);
  for (let n = 0; n < SUB; n++) {
    // flippers
    FLIPPERS.forEach((F, i) => {
      const st = S.flip[i], on = keys[i] && !S.tilt, target = on ? F.up : F.rest, sp = f.snap * (on ? 1 : 0.6);
      const d = target - st.a;
      if (Math.abs(d) <= sp * h) { st.a = target; st.w = 0; } else { st.w = Math.sign(d) * sp; st.a += st.w * h; }
    });
    for (const b of S.balls) {
      if (b.on === 'ramp') { rampStep(S, b, h, g, out); continue; }
      if (b.on === 'back') { backStep(S, b, h, g); continue; }
      if (b.on === 'lockin' || b.on === 'lockout') { cradleStep(S, b, out); continue; }
      if (b.on === 'sun') { if (S.t >= b.until) sunEject(S, b); continue; }
      if (b.on === 'sink') { b.y += (2.4 * R / DRAIN.sink) * h; continue; }
      if (b.on === 'hole') { holeStep(S, b, keys, out); continue; }
      b.vy += g * h;
      if (holeOpen(S) && S.t > (b.holeCool || 0)) holePull(S, b, h, out);
      const dr = 1 - DRAG * h; b.vx *= dr; b.vy *= dr;
      b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > VMAX) { b.vx *= VMAX / sp; b.vy *= VMAX / sp; }
      collide(S, b, e, g, f, out);
      b.charge = Math.max(0, b.charge - h * 1.2);
      // A ball come to rest anywhere but a flipper or the lane is shaken loose.
      if (Math.hypot(b.vx, b.vy) < 0.03 && b.y < 1.6 && b.x < LANE) { b.still = (b.still || 0) + h; if (b.still > 3) { b.still = 0; b.vy = -0.6; b.vx = b.x < 0.46 ? 0.4 : -0.4; } } else b.still = 0;
    }
    if (n % 2) for (const b of S.balls) if (b.on !== 'sun' && b.on !== 'lockin' && b.on !== 'lockout' && b.on !== 'sink' && b.on !== 'hole') light(S, b, out);
    if (S.balls.length > 1) ballsMeet(S.balls, e);
  }
  S.turn = (S.turn + dt * 2 * Math.PI / TURN * (S.align === 'on' ? 3 : S.t < (S.spinUntil || 0) ? 6 : 1)) % (2 * Math.PI);
  if (partOn(S, 'moon')) { moonTurn(S, dt); if (S.moonUntil && S.t >= S.moonUntil) { S.moonUntil = 0; out.push({ type: 'moonset' }); } }
  wonders(S, dt, keys, out);
  aimCheck(S, out);
  sunTimer(S, out);
  if (S.align === 'on' && (S.t > S.alignUntil || (S.balls.length < 2 && S.t > S.alignUntil - ALIGN_SECS + 4))) endAlign(S, out);
  if (S.mult.x > 1 && S.t >= S.mult.until) { S.mult = { x: 1, until: 0 }; out.push({ type: 'multend' }); }
  if (S.hurry && S.t - S.hurry.t0 > HURRY.secs) { S.hurry = null; out.push({ type: 'hurryend' }); }
  if (S.jack && S.balls.length < 2 && !S.wait) endJack(S, out);
  // targets come back up a while after the bank is cleared
  if (S.bankAt && S.t > S.bankAt) { S.targets = [true, true, true]; S.bankAt = 0; S.upAt = S.t; out.push({ type: 'reset' }); }
  for (const b of S.balls) {
    if (b.on === 'table') sense(S, b, out);
    if (b.on === 'table' && S.t > (b.sunCool || 0) && Math.hypot(b.x - SUN.x, b.y - SUN.y) < SUN_FEEL.r && sunOpen(S)) sunCatch(S, b, out);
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
  b.v += g * p.ty * h - RAMP_FEEL.drag * b.v * h;
  const was = b.s;
  b.s += b.v * h;
  if (was < RAMP.top && b.s >= RAMP.top) {
    out.push({ type: 'ramptop' });
    // over the crest, the cradle's gate: set across the track, it turns the ball into a cup
    if (RAMP_LOOK.hold === 'crest' && !b.free) {
      if (lockable(S)) { climbed(S, b, out); b.on = 'lockin'; b.t0 = S.t; b.from = { x: b.x, y: b.y }; return; }
      if (S.multi === 'lit') { b.lit = true; startMulti(S, out); }
    }
  }
  if (b.s >= RAMP.total) {
    const end = onRamp(RAMP.total - 1e-6), v = Math.min(b.v, RAMP_FEEL.exitV);
    b.on = 'table'; b.x = end.x; b.y = end.y; b.vx = end.tx * v; b.vy = end.ty * v;
    // a ball the cradle let go is not a shot; the one that let them go has had its jackpot
    if (b.free) { b.free = false; return; }
    climbed(S, b, out, b.lit);
    b.lit = false;
    if (RAMP_LOOK.hold !== 'crest') {
      if (lockable(S)) lock(S, b, out);
      else if (S.multi === 'lit') startMulti(S, out);
    }
  } else if (b.s <= 0) {
    // fell back: onto the wire return
    b.on = 'back'; b.s = 0.001; b.v = Math.max(0.3, -b.v); b.ex = 0;
    const q = onRamp(b.s, RAMP_BACK); b.x = q.x; b.y = q.y;
    out.push({ type: 'rampback' });
  } else {
    // a ball that came in off the middle eases onto the track's line over its first stretch
    const e = b.ex ? b.ex * Math.max(0, 1 - b.s / GLIDE) : 0;
    b.x = p.x + e; b.y = p.y;
  }
}
const GLIDE = 0.1;
const lockable = S => S.multi === 'off' && S.balls.length === 1 && S.locked < 2 && partOn(S, 'lock');
// A made ramp: its points, and everything that counts climbs.
function climbed(S, b, out, noJack = false) {
  S.climbs++; S.hits.climb++;
  charge(b, COLORS.climb);
  out.push({ type: 'climb', n: S.climbs, pts: pay(S, POINTS.climb) });
  if (!noJack) jackpot(S, out);
  hurryShot(S, 'ramp', out);
  mission(S, 'climb', -1, out);
}
// The cradle: a ball turned in at the crest rolls into its cup; held balls wait, then roll
// out over the crest one after another and down the ramp.
export const CRADLE_FEEL = { roll: 0.35, first: 0.3, gap: 0.45, v: 0.5 };
function cradleStep(S, b, out) {
  if (b.on === 'lockin') {
    const c = CRADLE[Math.min(1, S.locked)], f = Math.min(1, (S.t - b.t0) / CRADLE_FEEL.roll), e = f * f * (3 - 2 * f);
    b.x = b.from.x + (c.x - b.from.x) * e; b.y = b.from.y + (c.y - b.from.y) * e - Math.sin(Math.PI * f) * 0.02;
    if (f >= 1) lock(S, b, out);
  } else if (S.t >= b.at) {
    b.on = 'ramp'; b.s = b.slot.s; b.v = CRADLE_FEEL.v; b.ex = 0;
    out.push({ type: 'cradleout' });
  }
}
function backStep(S, b, h, g) {
  const p = onRamp(b.s, RAMP_BACK);
  b.v = Math.max(0.2, b.v + g * p.ty * h - 0.5 * b.v * h);
  b.s += b.v * h;
  if (b.s >= RAMP_BACK.total) { const e = onRamp(RAMP_BACK.total - 1e-6, RAMP_BACK); b.on = 'table'; b.x = e.x; b.y = e.y; b.vx = e.tx * b.v; b.vy = e.ty * b.v; }
  else { b.x = p.x; b.y = p.y; }
}

// ---------- missions ----------
// The story the sun offers next: a figure of this chart whose mission hasn't been told on it
// yet, one not yet drawn in first; when every figure has had its turn, they come round again.
function storyFig(S) {
  const C = chartOf(S.win), M = S.ms, n = C.sections.length;
  if (!n) return 0;
  const told = C.sections.map((_, i) => i).filter(i => !C.sections[i].hidden);   // a hidden figure is never offered
  if (!told.length) return 0;
  let free = told.filter(i => !M.used.includes(i));
  if (!free.length) { M.used = []; free = told; }
  return free.find(i => !S.done.includes(i)) ?? free[0];
}
// A story's steps for this round: three in the first round of a game, four after. A step
// for a part not yet on the table gives way to one that is; lighting a figure already drawn
// becomes lighting stars anywhere.
export function storyOf(S, sec) {
  const C = chartOf(S.win), F = C.sections[sec], [title, raw] = (F && (STORIES[F.figure] || realStories[F.figure])) || STORY_NONE;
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
// The black hole's pull: felt inside its reach, stronger nearer the middle and stronger on a
// slow ball. A ball slow enough inside its grab is caught and circles in.
function holePull(S, b, h, out) {
  const dx = HOLE.x - b.x, dy = HOLE.y - b.y, d = Math.hypot(dx, dy);
  if (d > HOLE.reach || d < 1e-6) return;
  const k = Math.sqrt(gravity() / 2.07), v = Math.hypot(b.vx, b.vy), cap = HOLE.vcap * k;
  const a = HOLE.pull * (1 - d / HOLE.reach) * k * (1 + HOLE.tug * Math.max(0, 1 - v / (1.5 * cap)));
  b.vx += dx / d * a * h; b.vy += dy / d * a * h;
  if (d < HOLE.grab && v < cap) holeSwallow(S, b, out);
}
function holeSwallow(S, b, out) {
  const rx = b.x - HOLE.x, ry = b.y - HOLE.y, ang = Math.atan2(ry, rx), d = Math.max(0.01, Math.hypot(rx, ry));
  // circle the way it was already going round; start at the speed it had along the circle
  const turn = rx * b.vy - ry * b.vx, dir = turn < 0 ? -1 : 1, w0 = Math.max(4, Math.abs(turn) / (d * d));
  Object.assign(b, { on: 'hole', held: S.t, until: S.t + HOLE.hold, ang, d0: d, dir, w0: Math.min(w0, 14), way: null, charge: 1, col: 4 });
  b.vx = 0; b.vy = 0;
  S.hits.hole = (S.hits.hole || 0) + 1; S.holeAt = S.t;
  if (HOLE.open === 'lit') S.holeLit = false;
  const C = chartOf(S.win), [cx, cy] = toChart(S, C, HOLE.x, HOLE.y), dark = [];
  for (const j of C.near(cx, cy, HOLE.horizon)) if (S.lit[j] == null) dark.push([j, Math.hypot(C.panes[j].x - cx, C.panes[j].y - cy)]);
  dark.sort((p, q) => p[1] - q[1]);
  let n = 0;
  for (const [j] of dark.slice(0, HOLE.stars)) { lightOne(S, C, j, 4, out); n++; }
  out.push({ type: 'hole', n, pts: pay(S, POINTS.hole) });
  mission(S, 'hole', -1, out);
  charted(S, C, out);
}
// Where a caught ball is, t seconds after the catch: circling in, faster as it nears the middle.
export function holeAt(b, t) {
  const f = Math.max(0, Math.min(1, t / HOLE.spiral)), extra = Math.max(0, HOLE.turns * 2 * Math.PI - b.w0 * HOLE.spiral);
  const ang = b.ang + b.dir * (b.w0 * Math.min(t, HOLE.spiral) + extra * f * f * f), d = b.d0 * (1 - f * f);
  return { x: HOLE.x + Math.cos(ang) * d, y: HOLE.y + Math.sin(ang) * d, f };
}
// Caught: the ball circles in and drops, then waits; a flipper pressed picks the way out.
function holeStep(S, b, keys, out) {
  const p = holeAt(b, S.t - b.held); b.x = p.x; b.y = p.y;
  if (!S.tilt && HOLE.ways === 'flip') { const w = keys[0] ? 'left' : keys[1] ? 'right' : null; if (w && w !== b.way) { b.way = w; out.push({ type: 'holeway', way: w, to: HOLE.to[w] }); } }
  if (S.t >= b.until) {
    if (HOLE.ways === 'random' || (!b.way && HOLE.idle === 'pick')) b.way = rand(S) < 0.5 ? 'left' : 'right';
    else if (HOLE.ways === 'soft') b.way = 'soft';
    else if (!b.way) b.way = HOLE.idle === 'soft' ? 'soft' : 'left';
    holeFling(S, b); out.push({ type: 'holeout', way: b.way, to: HOLE.to[b.way] || 'flipper' });
  }
}
function holeFling(S, b) {
  const [ex, ey, v0] = HOLE_EXIT[b.way], L = Math.hypot(ex, ey), v = v0 * Math.sqrt(gravity() / 2.07);
  Object.assign(b, { on: 'table', x: HOLE.x, y: HOLE.y, vx: ex / L * v, vy: ey / L * v, holeCool: S.t + HOLE.cool, charge: 1, col: 4 });
  b.flung = { way: b.way, t: S.t };
  (S.holeOut || (S.holeOut = [])).push({ way: b.way, t: S.t });
  S.holeWay = { way: b.way, t: S.t };
}
// The sun holds a ball a moment, then sends it back toward a flipper.
function sunCatch(S, b, out) {
  if (b.clean) { b.clean = false; out.push({ type: 'wonder', id: 'plunger' }); }
  Object.assign(b, { on: 'sun', x: SUN.x, y: SUN.y, vx: 0, vy: 0, until: S.t + SUN_FEEL.hold, caught: S.t });
  out.push({ type: 'sun', pts: pay(S, POINTS.sun) });
  if (S.align === 'lit') startAlign(S, out);
  else if (S.ms.on) mission(S, 'sun', -1, out);
  else { const f = offering(S); if (f >= 0) startMission(S, f, out); }
}
// ---------- moments of wonder ----------
// Nothing to win: each gives a moment and a page in the star atlas (WONDERS in pinballsky.js).
// S.sky is the real date's sky, set by the screen: { shower, solstice } (pinballreal.js).
export const WONDER = { idle: 20, spin: 8, loops: 3, loopSecs: 10, slings: 3, slingSecs: 5, fire: [20, 50] };
function wonders(S, dt, keys, out) {
  const W = S.won || (S.won = { loops: [], slings: [], idle: 0, seen: [] });
  const once = id => { if (W.seen.includes(id)) return false; W.seen.push(id); return true; };
  for (const e of out) {
    if (['bumper', 'sling', 'target', 'spin', 'loop', 'climb'].includes(e.type)) for (const b of S.balls) b.clean = false;
    if (e.type === 'loop') {
      W.loops = W.loops.filter(t => S.t - t < WONDER.loopSecs); W.loops.push(S.t);
      if (W.loops.length >= WONDER.loops) { W.loops = []; out.push({ type: 'wonder', id: 'orbits' }); if (!S.comet) { S.comet = newComet(S); out.push({ type: 'cometin' }); } }
    }
    if (e.type === 'bumper' || (e.type === 'sling' && e.i !== 0)) W.slings = [];
    if (e.type === 'sling' && e.i === 0) {
      W.slings = W.slings.filter(t => S.t - t < WONDER.slingSecs); W.slings.push(S.t);
      if (W.slings.length >= WONDER.slings) { W.slings = []; S.monster = S.t; out.push({ type: 'wonder', id: 'monster' }); }
    }
    if (e.type === 'drain') { W.loops = []; W.slings = []; }
  }
  // the idle orrery: a ball waiting in the lane, nothing touched for a while
  if (S.wait && !keys[0] && !keys[1] && !S.pulling) { W.idle += dt; if (W.idle >= WONDER.idle && once('idle')) { S.spinUntil = S.t + WONDER.spin; out.push({ type: 'wonder', id: 'idle' }); } }
  else W.idle = 0;
  const sky = S.sky || {};
  if (sky.solstice && S.t > 0.3 && once('restsun')) { S.restUntil = S.t + 5; out.push({ type: 'wonder', id: 'restsun' }); }
  if (sky.shower && !S.wait) {
    if (W.fireAt == null) W.fireAt = S.t + WONDER.fire[0] + rand(S) * (WONDER.fire[1] - WONDER.fire[0]);
    if (S.t >= W.fireAt && once('fireball')) { S.fireball = S.t; out.push({ type: 'wonder', id: 'fireball' }); }
  }
}
export const idleOf = S => (S.won ? S.won.idle : 0);
function sunEject(S, b) {
  const left = rand(S) < 0.5, tx = left ? 0.3 : 0.64, ty = 1.45, dx = tx - SUN.x, dy = ty - SUN.y, d = Math.hypot(dx, dy), v = 1.3 * Math.sqrt(gravity() / 2.07);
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
  freshShot(S);
  out.push({ type: 'lock', n: S.locked, at: CRADLE[S.locked - 1] });
  if (S.locked >= 2) { S.multi = 'lit'; out.push({ type: 'lit' }); }
}

// The top lanes. A ball crossing a window's middle line lights it (either way, as a rollover
// switch would); a full set rings, goes dark, and pays.
function laneRoll(S, b, out) {
  if (!partOn(S, 'lanes') || S.tilt) return;
  const i = laneOf(b.x);
  if (i < 0) return;
  const L = S.lanes || (S.lanes = []);
  if (L[i]) { out.push({ type: 'lane', i, lit: false, pts: pay(S, 10) }); return; }
  lightLane(S, i, b, out);
}
// The plunger's lit window: a launch's first fall past the windows' tops decides it. Over the
// lit window (its posts included) it pays the landing, lights the stars round it and the window.
function windowLand(S, b, out) {
  const A = S.aim, k = A.lane % LANES.n, lo = LANE_POSTS[k].x - LANES.post, hi = LANE_POSTS[k + 1].x + LANES.post;
  if (b.x < lo || b.x > hi) { A.state = 'missed'; return; }
  A.state = 'hit';
  const C = chartOf(S.win), n0 = Object.keys(S.lit).length, x = LANES.x0 + (k + 0.5) * LANES.w;
  const [cx, cy] = toChart(S, C, x, LANES.mid);
  for (const j of C.near(cx, cy, AIM.stars * 1.6)) if (S.lit[j] == null) lightOne(S, C, j, 3, out);
  out.push({ type: 'aimshot', x, y: LANES.mid, lane: k, n: Object.keys(S.lit).length - n0, pts: pay(S, AIM.points) });
  if (!(S.lanes || (S.lanes = []))[k]) lightLane(S, k, b, out);
  b.skillLane = S.t;                       // its roll through the window a moment later is the same visit
  charted(S, C, out);
}
function lightLane(S, i, b, out) {
  const L = S.lanes;
  L[i] = true; S.laneAt = S.laneAt || []; S.laneAt[i] = S.t;
  charge(b, COLORS.lane);
  const n = L.filter(Boolean).length;
  out.push({ type: 'lane', i, lit: true, n, pts: pay(S, POINTS.lane) });
  if (n < LANES.n) return;
  S.lanes = []; S.lanesAt = S.t; S.hits.lanes = (S.hits.lanes || 0) + 1;
  if (S.tally) S.tally.lanes = Math.min(BONUS.maxX - 1, (S.tally.lanes || 0) + LANES.bonus);
  out.push({ type: 'lanes', x: Math.min(BONUS.maxX, 1 + (S.tally ? S.tally.missions + S.tally.lanes : 0)), pts: pay(S, POINTS.lanes) });
  const C = chartOf(S.win);
  for (let k = 0; k < LANES.stars; k++) { const i2 = laneStar(S, C); if (i2 == null) break; lightOne(S, C, i2, COLORS.lane, out); out.push({ type: 'lanestar', i: i2 }); }
  charted(S, C, out);
}
// The star a full set of windows lights: a dark goal star in the figure nearest done.
function laneStar(S, C) {
  const goal = new Set(C.goalStars || C.panes.map((_, i) => i));
  let best = null, bestF = -1;
  for (const sec of C.sections) {
    const dark = sec.panes.filter(i => S.lit[i] == null && goal.has(i));
    if (!dark.length) continue;
    const f = 1 - dark.length / sec.panes.length;
    if (f > bestF) { bestF = f; best = dark[0]; }
  }
  if (best != null) return best;
  const any = [...goal].find(i => S.lit[i] == null);
  return any == null ? null : any;
}
// A chime post struck: it rings and lights, and lights the dark goal star nearest it; the
// third lit post rings the chord and pays the set.
function chimeHit(S, i, b, out) {
  const L = S.chimes || (S.chimes = []), Q = CHIME_POSTS[i], C = chartOf(S.win);
  S.hits.chime = (S.hits.chime || 0) + 1;
  (S.chimeAt || (S.chimeAt = []))[i] = S.t;
  charge(b, COLORS.lane);
  const was = !!L[i]; L[i] = true;
  const n = L.filter(Boolean).length;
  out.push({ type: 'chime', i, lit: !was, n, x: Q.x, y: Q.y, pts: pay(S, POINTS.chime) });
  mission(S, 'chime', i, out);
  if (CHIMES.hit === 'near') { const j = nearStar(S, C, Q.x, Q.y); if (j != null) { lightOne(S, C, j, COLORS.lane, out); out.push({ type: 'chimestar', i, star: j }); } }
  if (n >= CHIME_POSTS.length) {
    S.chimes = []; S.chimesAt = S.t; S.hits.chimes = (S.hits.chimes || 0) + 1;
    const set = { type: 'chimes', got: CHIMES.set, pts: pay(S, POINTS.chimes) };
    if (CHIMES.set === 'sun') { const M = S.ms; if (!M.sun && !M.on && S.align === 'off') { M.sun = true; out.push({ type: 'sunlit', by: 'chimes' }); } else set.got = 'points'; }
    else if (CHIMES.set === 'kick') { if (!S.kick) { S.kick = true; out.push({ type: 'kicklit', by: 'chimes' }); } else set.got = 'points'; }
    else if (CHIMES.set === 'save') { S.saveUntil = Math.max(S.saveUntil, S.t + CHIMES.save); }
    if (HOLE.open === 'lit' && partOn(S, 'hole') && !S.holeLit) { S.holeLit = true; out.push({ type: 'holelit' }); }
    out.push(set);
  }
  charted(S, C, out);
}
// The dark goal star nearest a spot on the table.
function nearStar(S, C, x, y) {
  const [cx, cy] = toChart(S, C, x, y), goal = C.goalStars || C.panes.map((_, k) => k);
  let best = null, bd = 1e9;
  for (const k of goal) { if (S.lit[k] != null) continue; const p = C.panes[k], d = Math.hypot(p.x - cx, p.y - cy); if (d < bd) { bd = d; best = k; } }
  return best;
}
// A flipper pressed (not held) shifts the lit windows one place: left flipper left, right
// flipper right, round the end.
function laneChange(S, keys, out) {
  const was = S.keyWas || (S.keyWas = [false, false]);
  for (let i = 0; i < 2; i++) {
    if (keys[i] && !was[i] && LANES.change && partOn(S, 'lanes') && !S.tilt && (S.lanes || []).some(Boolean) && S.lanes.filter(Boolean).length < LANES.n) {
      const L = Array.from({ length: LANES.n }, (_, k) => !!S.lanes[k]);
      S.lanes = i === 0 ? [...L.slice(1), L[0]] : [L[LANES.n - 1], ...L.slice(0, -1)];
      S.laneShift = { t: S.t, dir: i === 0 ? -1 : 1 };
      out.push({ type: 'lanechange', dir: i === 0 ? -1 : 1 });
    }
    was[i] = !!keys[i];
  }
}

// The spinner: a ball through the orbit lane sets it turning, faster for a faster ball; each
// half turn scores.
function spinHit(S, vy, out) {
  if (!partOn(S, 'spinner') || (ORBIT_FEEL.up && vy > 0)) return;
  S.spin.w = Math.min(14, S.spin.w + Math.abs(vy) * 5);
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
    let nb;
    if (RAMP_LOOK.release === 'cradle') {
      // the held balls roll out of the cradle, one after the other
      const c = CRADLE[k];
      nb = makeBall(c.x, c.y);
      Object.assign(nb, { on: 'lockout', at: S.t + CRADLE_FEEL.first + k * CRADLE_FEEL.gap, slot: c, free: true });
    } else { nb = makeBall(LANE_X, LANE_Y - k * 0.05); nb.vy = -(3.3 + k * 0.25); }
    nb.id = S.balls.length + k;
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
// The slingshots (refined 2026-12-11, Jack's picks): only the middle of the rubber fires the
// kick, as on a real table where the corners are dead posts; the kick is added to the bounce,
// out from the face but tipped up the table (fewer straight across to the other sling); and the
// coil needs a moment to recover, so a ball can't be kicked twice at once.
export const SLING = { mid: [0.15, 0.85], kick: 1.1, up: 0.35, rest: 0.12 };
function slingKick(s) {
  if (s.kick) return s.kick;
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy);
  let nx = dy / L, ny = -dx / L;
  const mx = (s.x1 + s.x2) / 2;
  if ((nx > 0) !== (mx < 0.46)) { nx = -nx; ny = -ny; }   // out toward the middle of the table
  const ux = nx, uy = ny - SLING.up, U = Math.hypot(ux, uy);
  return (s.kick = [ux / U, uy / U]);
}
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

// The moon met: a solid moon bounces the ball; either kind counts a clip as a moonshot.
function moonCollide(S, b, e, out) {
  const M = moonAt(S), nx0 = b.x - M.x, ny0 = b.y - M.y, d = Math.hypot(nx0, ny0);
  if (d >= R + M.r || d < 1e-9) return;
  const nx = nx0 / d, ny = ny0 / d;
  let vn = b.vx * nx + b.vy * ny;
  if (MOON.kind === 'solid') { b.x = M.x + nx * (R + M.r); b.y = M.y + ny * (R + M.r); vn = bounce(b, nx, ny, e); }
  if (S.tilt || S.t < (S.moonReady || 0)) return;
  if (MOON.kind === 'solid' && vn > -0.25) return;
  S.moonReady = S.t + MOON.cool;
  moonHit(S, b, M, out);
}
function moonHit(S, b, M, out) {
  const C = chartOf(S.win);
  S.hits.moon = (S.hits.moon || 0) + 1; S.moonAt = S.t;
  charge(b, COLORS.lane);
  const n = S.hits.moon, ev = { type: 'moon', x: M.x, y: M.y, n };
  if (MOON.give === 'phase') {
    if (moonlit(S)) { ev.pts = pay(S, POINTS.moon * 2); ev.ph = MOON.phases; }
    else {
      S.moonPh = (S.moonPh || 0) + 1; ev.ph = S.moonPh; ev.pts = pay(S, POINTS.moon);
      if (S.moonPh >= MOON.phases) { S.moonPh = 0; S.moonUntil = S.t + MOON.light; S.hits.fullmoon = (S.hits.fullmoon || 0) + 1; out.push(ev); out.push({ type: 'fullmoon', pts: pay(S, POINTS.fullmoon) }); mission(S, 'moon', -1, out); charted(S, C, out); return; }
    }
  } else if (MOON.give === 'stars') {
    ev.pts = pay(S, POINTS.moon); ev.lit = 0;
    for (let k = 0; k < MOON.stars; k++) { const j = nearStar(S, C, M.x, M.y); if (j == null) break; lightOne(S, C, j, COLORS.lane, out); ev.lit++; }
  } else ev.pts = pay(S, POINTS.moon * Math.min(10, n));
  out.push(ev);
  mission(S, 'moon', -1, out);
  charted(S, C, out);
}
function collide(S, b, e, g, f, out) {
  const kickScale = Math.sqrt(g / 2.07) * f.kick;
  for (const s of WALLS) {
    const c = contact(b, s.x1, s.y1, s.x2, s.y2, R);
    if (!c) continue;
    if (s.oneway && c.nx * s.oneway[0] + c.ny * s.oneway[1] <= 0) continue;
    b.x = c.qx + c.nx * R; b.y = c.qy + c.ny * R;
    const vn = bounce(b, c.nx, c.ny, e);
    if (s.sling != null && vn < -0.15 && !S.tilt && c.t >= SLING.mid[0] && c.t <= SLING.mid[1] && S.t >= (S.slingReady || [0, 0])[s.sling]) {
      // the kick: added to the bounce, out from the rubber's face and tipped a little up the table
      const k = SLING.kick * kickScale, [kx, ky] = slingKick(s);
      b.vx += kx * k; b.vy += ky * k;
      (S.slingReady || (S.slingReady = [0, 0]))[s.sling] = S.t + SLING.rest;
      charge(b, COLORS.sling);
      S.hits.sling++; mission(S, 'sling', -1, out);
      out.push({ type: 'sling', i: s.sling, at: c.t, pts: pay(S, POINTS.sling) });
    }
  }
  if (partOn(S, 'lanes') && b.y < LANES.y2 + 0.04 && b.y > LANES.y1 - 0.04) for (const Q of LANE_POSTS) {
    const c = contact(b, Q.x, Q.y1, Q.x, Q.y2, R + LANES.post);
    if (!c) continue;
    b.x = c.qx + c.nx * (R + LANES.post); b.y = c.qy + c.ny * (R + LANES.post);
    bounce(b, c.nx, c.ny, e);
  }
  if (partOn(S, 'chimes')) CHIME_POSTS.forEach((Q, i) => {
    const rad = R + CHIMES.post;
    if (CHIMES.lit === 'sink' && S.chimes && S.chimes[i]) return;
    if (Math.abs(b.x - Q.x) > 0.06 || Math.abs(b.y - Q.y) > 0.06) return;
    const c = contact(b, Q.x1, Q.y1, Q.x2, Q.y2, rad);
    if (!c) return;
    b.x = c.qx + c.nx * rad; b.y = c.qy + c.ny * rad;
    const vn = bounce(b, c.nx, c.ny, e);
    if (S.tilt || vn > -CHIMES.speed || c.nx * Q.nx + c.ny * Q.ny < 0.5) return;
    const ready = S.chimeReady || (S.chimeReady = [0, 0, 0]);
    if (S.t < ready[i]) return;
    ready[i] = S.t + 0.25;
    chimeHit(S, i, b, out);
  });
  if (partOn(S, 'moons')) TARGETS.forEach((T, i) => {
    if (!S.targets[i]) return;
    const c = contact(b, T.x, T.y1, T.x, T.y2, R);
    if (!c || c.nx > 0) return;
    b.x = c.qx + c.nx * R; b.y = c.qy + c.ny * R;
    const vn = bounce(b, c.nx, c.ny, e);
    if (vn < -TARGET_FEEL.hit && !S.tilt) {
      S.targets[i] = false; (S.dropAt || (S.dropAt = [-9, -9, -9]))[i] = S.t;
      charge(b, COLORS.target);
      out.push({ type: 'target', i, pts: pay(S, POINTS.target) });
      if (S.targets.every(x => !x)) { S.hits.bank++; mission(S, 'bank', -1, out); S.bankAt = S.t + TARGET_FEEL.reset; out.push({ type: 'bank', pts: pay(S, POINTS.bank * (fullMoon(S) ? 2 : 1)) }); if (!S.kick) { S.kick = true; out.push({ type: 'kicklit' }); } }
    }
  });
  BUMPERS.forEach((B0, i) => {
    const B = planetAt(S, i), nx0 = b.x - B.x, ny0 = b.y - B.y, d = Math.hypot(nx0, ny0);
    if (d >= R + B.r || d < 1e-9) return;
    const nx = nx0 / d, ny = ny0 / d;
    b.x = B.x + nx * (R + B.r); b.y = B.y + ny * (R + B.r);
    bounce(b, nx, ny, e);
    if (S.tilt) return;
    const ready = S.planetReady || (S.planetReady = [0, 0, 0]);
    if (S.t < ready[i]) return;
    ready[i] = S.t + PLANET_FEEL.rest;
    const k = PLANET_FEEL.kick * kickScale;
    b.vx += nx * k; b.vy += ny * k;
    charge(b, COLORS.bumper[i]);
    S.hits.bumper++;
    out.push({ type: 'bumper', i, pts: pay(S, POINTS.bumper) });
    if (S.jack && S.balls.length > 1) S.jack.value += JACKPOT.planet;
    if (moonlit(S)) { const C = chartOf(S.win), j = nearStar(S, C, B.x, B.y); out[out.length - 1].pts += pay(S, POINTS.bumper); if (j != null) { lightOne(S, C, j, COLORS.bumper[i], out); out.push({ type: 'moonstar', i, star: j }); charted(S, C, out); } }
    mission(S, 'bumper', i, out);
  });
  if (partOn(S, 'moon')) moonCollide(S, b, e, out);
  FLIPPERS.forEach((F, i) => {
    const st = S.flip[i], ex = Math.cos(st.a) * FLIP_LEN, ey = Math.sin(st.a) * FLIP_LEN;
    const dx = ex, dy = ey, L2 = dx * dx + dy * dy;
    let t = ((b.x - F.x) * dx + (b.y - F.y) * dy) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = F.x + t * dx, qy = F.y + t * dy, rr = FLIP_R * (1 - 0.45 * t), nx0 = b.x - qx, ny0 = b.y - qy, d = Math.hypot(nx0, ny0);
    if (d >= R + rr || d < 1e-9) return;
    const nx = nx0 / d, ny = ny0 / d;
    b.clean = false;
    b.x = qx + nx * (R + rr); b.y = qy + ny * (R + rr);
    const rx = qx - F.x, ry = qy - F.y, sx = -st.w * ry, sy = st.w * rx;
    let ux = b.vx - sx, uy = b.vy - sy;
    const held = st.w === 0 && Math.abs(st.a - F.up) < 1e-6;
    const vn = ux * nx + uy * ny, ee = held ? FLIP.catch : Math.min(e, 0.4);
    if (vn < 0) {
      ux -= (1 + ee) * vn * nx; uy -= (1 + ee) * vn * ny;
      const ut = -ux * ny + uy * nx, k = st.w !== 0 ? FLIP.grip : held && vn < -0.3 ? FLIP.drag : 0;
      ux += k * ut * ny; uy -= k * ut * nx;
      b.vx = ux + sx; b.vy = uy + sy;
    }
  });
  // into the ramp's mouth, going up
  const m = RAMP.mouth;
  const [m1, m2] = mouthAt(b.y);
  if (b.x > m1 && b.x < m2 && b.y < m.y && b.y > m.y - 0.05 && b.vy < 0) {
    b.on = 'ramp'; b.v = Math.hypot(b.vx, b.vy) * RAMP_FEEL.enter;
    if (RAMP_LOOK.glide) {
      // taken up at its own height, and eased across onto the track's line
      b.s = Math.max(0.001, RAMP.pts[0][1] - b.y); b.ex = b.x - onRamp(b.s).x;
    } else { b.s = 0.001; b.ex = 0; }
  }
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
  const yT = LANES.y1 - 0.01;
  if (S.aim && S.aim.state === 'flying' && windowShot(S) && b.lly != null && b.lly < yT && b.y >= yT) windowLand(S, b, out);
  if (b.lly != null && (b.lly - LANES.mid) * (b.y - LANES.mid) < 0 && !(S.t - (b.skillLane || -9) < 0.5)) laneRoll(S, b, out);
  b.lly = b.y;
  if (b.x < ORBIT_X && b.y < 0.62 && b.y > 0.45 && b.vy < 0) { if (!b.orb) charge(b, COLORS.lane); b.orb = S.t; }
  if (b.orb && b.y < 0.14 && b.x > 0.62 && S.t - b.orb < 2.5) {
    b.orb = 0; S.hits.loop++; S.loopAt = S.t;
    charge(b, COLORS.loop);
    out.push({ type: 'loop', pts: pay(S, POINTS.loop) });
    if (partOn(S, 'mult')) raiseMult(S, out);
    superJackpot(S, out);
    hurryShot(S, 'orbit', out);
    mission(S, 'loop', -1, out);
  }
  if (b.orb && (b.y > 0.75 || S.t - b.orb > 2.5)) b.orb = 0;
  if (b.x < ORBIT_X && b.ly != null && (b.ly - SPINNER.y) * (b.y - SPINNER.y) < 0) spinHit(S, b.vy, out);
  b.ly = b.y;
  // The kickback: a lit crescent at the foot of the left outlane throws the ball back up.
  if (S.kick && !S.tilt && S.t >= S.saveUntil && b.x < OUT_L && b.y > 1.74 && b.vy > 0) {
    S.kick = false; b.x = (0.04 + OUT_L) / 2; b.y = 1.74; b.vx = 0; b.vy = -KICK.v * Math.sqrt(gravity() / 2.07);
    charge(b, COLORS.lane);
    out.push({ type: 'kickback' });
  }
  if (S.wait && b.x > LANE && b.y > LANE_FLOOR - 0.065 && Math.abs(b.vy) < 0.05) { b.vx = 0; b.vy = 0; }
  if (!S.wait && S.balls.length === 1 && b.x > LANE && b.y > LANE_FLOOR - 0.065 && Math.abs(b.vy) < 0.03) S.wait = true;   // fell back down the lane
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
    out.push({ type: 'constellation', sec: q.sec, name: all.name, n: S.done.length, of: C.sections.filter(x => !x.hidden).length, pts: pay(S, POINTS.figure) });
    if (all.hidden) out.push({ type: 'wonder', id: all.figure.toLowerCase() });
    // before the moon targets are reached, a figure drawn relights the kickback
    if (!partOn(S, 'moons') && !S.kick) { S.kick = true; out.push({ type: 'kicklit', by: 'figure' }); }
    // every third figure a hurry-up (or a top-up of the one running); on a busy table it waits its turn
    if (partOn(S, 'hurry') && S.figs % HURRY.figs === 0) { if (S.hurry || isFree(S)) startHurry(S, out); else calmOf(S).hurry = true; }
    if (S.tally) S.tally.figs++;
    // every fourth figure drawn in a game brings a meteor shower, when the table is free
    if (partOn(S, 'shower') && showerDue(S) && !S.shower) { if (isFree(S)) startShower(S, out); else calmOf(S).shower = true; }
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
// A full moon on Tonight's sky: clearing the moon targets pays double.
export const fullMoon = S => { const N = chartOf(S.win).night; return !!N && N.kind === 'full'; };
export const SHOWER = { secs: 10, every: 2, fall: 0.5, figs: 4, peak: 2 };
// On a real shower's peak night, Tonight's sky has showers from the first figure, then every other.
const showerDue = S => { const N = chartOf(S.win).night; return N && N.kind === 'shower' ? S.figs === 1 || S.figs % SHOWER.peak === 0 : S.figs % SHOWER.figs === 0; };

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
// The lit landing: did the launched ball come down through it?
function aimCheck(S, out) {
  const A = S.aim;
  if (!A || A.state !== 'flying') return;
  if (S.t > A.until) { A.state = 'missed'; return; }
  if (windowShot(S)) return;          // the windows take the landing (laneRoll checks it)
  if (!S.balls.some(b => b.on === 'table' && b.vy > 0 && Math.hypot(b.x - A.x, b.y - AIM.y) < AIM.r)) return;
  A.state = 'hit';
  const C = chartOf(S.win), n0 = Object.keys(S.lit).length;
  const [cx, cy] = toChart(S, C, A.x, AIM.y);
  for (const i of C.near(cx, cy, AIM.stars)) if (S.lit[i] == null) lightOne(S, C, i, 3, out);
  out.push({ type: 'aimshot', x: A.x, y: AIM.y, n: Object.keys(S.lit).length - n0, pts: pay(S, AIM.points) });
  charted(S, C, out);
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
  // a ball past the apron's lip sinks under it, and is gone once it has
  for (const b of S.balls) if (b.on === 'table' && DRAIN_LOOK.sink && b.y > DRAIN.lip - 0.004 && b.y <= 2.08 && b.x > 0.04 && b.x < LANE) { b.on = 'sink'; b.t0 = S.t; b.vx = 0; b.vy = 0; }
  const gone = S.balls.filter(b => (b.on === 'table' && (b.y > 2.08 || b.x < 0 || b.x > 1)) || (b.on === 'sink' && S.t - b.t0 >= DRAIN.sink));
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
  const T = S.tally || { stars: 0, figs: 0, missions: 0 }, x = Math.min(BONUS.maxX, 1 + T.missions + (T.lanes || 0));
  const pts = S.tilt ? 0 : (T.stars * BONUS.star + T.figs * BONUS.fig + T.missions * BONUS.mission) * x;
  S.score += pts;
  out.push({ type: 'bonus', ...T, x, pts, tilt: !!S.tilt });
  S.tally = { stars: 0, figs: 0, missions: 0, lanes: 0 };
  if (S.ball >= ballsOf(S)) { S.over = true; out.push({ type: 'over' }); return; }
  S.ball++;
  newBall(S);
}

// Moves on to the next window (after one is finished). The lit panes start again.
export function nextWindow(S) {
  S.win++;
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
      const st = S.flip[i], ex = Math.cos(st.a) * FLIP_LEN, ey = Math.sin(st.a) * FLIP_LEN;
      let t = ((b.x - F.x) * ex + (b.y - F.y) * ey) / (FLIP_LEN * FLIP_LEN);
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(b.x - F.x - t * ex, b.y - F.y - t * ey);
      if (d < 0.065 && t > 0.15) keys[i] = true;
    });
  }
  return keys;
}

// For the tests only.
export const _inner = { moonHit, holeSwallow, holeFling, chimeHit, nearStar, windowLand, lightLane, laneRoll, laneChange, laneStar, wonders, mission, startMission, missionDone, sunCatch, storyFig, startAlign, endAlign, startMulti, jackpot, superJackpot, raiseMult, startHurry, hurryShot, chainStar, pay };
