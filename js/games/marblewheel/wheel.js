// Marble wheel: the rules, with nothing that touches the screen, so Node can test them.
//
// A wide wheel turns slowly at the top of the room, its face covered in holes: a row of holes
// to each eighth note, a column to each bell. The player taps a hole to set a marble in it.
// As the wheel turns, each row reaches the bottom and lets its marbles go; they fall straight
// onto the bells below (the column is the note, the place round the wheel is the time), bounce
// into the gutter, roll to the lift, ride it up, and drop back into the wheel at the top.
// One turn of the wheel is the whole tune, so it plays round and round.
//
// Seen from the front, a point on the wheel's face at angle ψ (0 facing us, growing downward)
// is at y = cy + R sin ψ. Time is kept in rows (eighth notes) as τ, counting on without
// wrapping; a row's marbles strike their bells when τ reaches the row. So that they strike on
// the beat, a row lets go a fall's time earlier, at the release angle REL.

import { tuneWheel, TUNE_BY, FIVE, midiAt, harmonize, needOf } from './tunes.js';

export const W = 400;                    // the room is 400 wide; its height follows the screen
export const REL = 1.2;                  // where a row lets its marbles go (radians below the front)
export const TAP_MAX = 1.1;              // how far round from the front a hole can be tapped

// The feel, in one place, so the options page can set it live. Today's values are my read.
//   look      'brass' (night), 'wood' (day), 'glass' (lit from inside)
//   inst      the bells: 'handbell', 'musicbox', 'bowl'
//   lift      'buckets' (a chain of buckets), 'screw' (a turning screw), 'none' (marbles sink away)
//   scale     'seven': the player can add any note of the tune's key; 'five': only the five
//             that never clash (the fourth and seventh columns take no new marbles)
//   band      'follow' (chords worked out from the marbles), 'tune' (the tune's own), 'off'
//   marbles   'note' (each marble the color of its bell) or 'silver'
//   cols      bells on the wheel: 8 (one octave of the key) or 10
//   g, gap, bounce   fall speed, the drop from the wheel to the bells, bounce off a bell
//   size      the wheel's size against the room
//   ring, room, bandLvl, speed   ring length, room echo, band level, tempo (x the tune's own)
//   scrub     notes ring while the wheel is turned by hand
//   prompts   gentle prompts at the foot of the room
export const TUNE = {
  look: 'brass', inst: 'handbell', lift: 'buckets', scale: 'seven', band: 'follow', marbles: 'note', cols: 8,
  g: 980, gap: 54, bounce: 0.38, size: 1, ring: 1, room: 0.24, bandLvl: 1, speed: 1, scrub: true, prompts: true,
};
export const TODAY = { ...TUNE };

// A bell's color by its column: low notes warm, high notes cool, round the color wheel.
export const hueOf = (c, cols = 8) => 18 + c * (300 / Math.max(1, cols - 1)) * 0.86;

// ---- the room's layout, for a room `H` tall (in room units, the width being W) ----
export function layout(H) {
  const top = 30;                                     // the rail the marbles come back along
  const below = TUNE.gap + 40 + 34 + 46;              // drop, bells, gutter, the prompt card
  const R = Math.max(110, Math.min(300, ((H - top - 18 - below) / 2) * TUNE.size));
  const cy = top + 14 + R;
  const L = 24, Rx = 326, liftX = 364;
  const relY = cy + R * Math.sin(REL);
  const bellY = cy + R + TUNE.gap;                    // the top of every bell
  const gut0 = bellY + 46, gut1 = bellY + 60;         // the gutter: higher on the left, down to the lift
  return { H, top, R, cy, L, Rx, liftX, relY, bellY, gut0, gut1, railY: top };
}
export const colW = (lay, cols) => (lay.Rx - lay.L) / cols;
export const colX = (lay, cols, c) => lay.L + colW(lay, cols) * (c + 0.5);
export const gutterY = (lay, x) => lay.gut0 + (lay.gut1 - lay.gut0) * Math.max(0, Math.min(1, (x - lay.L) / (lay.liftX - lay.L)));
export const marbleR = (lay, rows, cols) => Math.max(4.5, Math.min(8.5, (2 * Math.PI * lay.R / rows) * 0.34, colW(lay, cols) * 0.24));

// How long a marble takes to fall from the wheel to its bell, in seconds.
export const fallTime = (lay, r) => Math.sqrt(2 * Math.max(4, lay.bellY - r - lay.relY) / TUNE.g);

// The angle of row `k` (0 at the front, growing downward), at time τ, on a wheel of `rows`
// rows, with the release lead `lead` (a fall's time, in rows). Kept in (-π, π].
export function rowAngle(k, tau, rows, lead) {
  const D = 2 * Math.PI / rows;
  let a = REL + (tau + lead - k) * D;
  a = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return a;
}
// The row and column under a point, or null: the nearest hole on the face we can see.
export function holeAt(lay, wheel, tau, lead, x, y) {
  const cols = wheel.cols, c = Math.floor((x - lay.L) / colW(lay, cols));
  if (c < 0 || c >= cols) return null;
  const s = (y - lay.cy) / lay.R;
  if (Math.abs(s) > Math.sin(TAP_MAX) + 0.03) return null;
  const psi = Math.asin(Math.max(-1, Math.min(1, s))), D = 2 * Math.PI / wheel.rows;
  const k = Math.round(tau + lead - (psi - REL) / D);
  const row = ((k % wheel.rows) + wheel.rows) % wheel.rows;
  if (Math.abs(rowAngle(row, tau, wheel.rows, lead)) > TAP_MAX + 0.05) return null;
  return { row, col: c };
}
// The rows whose marbles let go as time runs from τ0 to τ1 (forward only): [{ k, at }], k
// counting on (k mod rows is the row), at the τ it let go.
export function releases(tau0, tau1, lead) {
  const out = [];
  if (!(tau1 > tau0)) return out;
  for (let k = Math.floor(tau0 + lead) + 1; k <= tau1 + lead; k++) out.push({ k, at: k - lead });
  return out;
}

// ---- the wheel itself: a tune laid as marbles ----
// { v, tune, name, key, beats, bpm, rows, cols, foot, cells: ['row:col', …], chords }
export const cellKey = (r, c) => `${r}:${c}`;
export const parseCell = s => s.split(':').map(Number);
export function wheelOf(tuneId, cols = TUNE.cols) {
  const t = TUNE_BY[tuneId];
  if (!t) return null;
  const w = tuneWheel(t, Math.max(cols, needOf(t)));
  return w && { v: 1, name: t.name, ...w };
}
export const fitsOn = (tuneId, cols) => !!TUNE_BY[tuneId] && needOf(TUNE_BY[tuneId]) <= cols;
// The note a column rings.
export const midiOf = (wheel, c) => midiAt(wheel.foot + c, wheel.key);
// Can the player add a marble in this column? (TUNE.scale 'five' leaves out the fourth and seventh.)
export const addable = (wheel, c) => TUNE.scale !== 'five' || FIVE.has((((wheel.foot + c) % 7) + 7) % 7);
// The same wheel on a different number of bells, keeping every marble's note where it can.
export function recol(wheel, cols) {
  if (cols === wheel.cols) return wheel;
  const steps = wheel.cells.map(s => { const [r, c] = parseCell(s); return [r, wheel.foot + c]; });
  const lo = Math.min(...steps.map(s => s[1]), wheel.foot), hi = Math.max(...steps.map(s => s[1]), wheel.foot);
  let foot = wheel.foot;
  if (hi - lo <= cols - 1) { if (cols > wheel.cols) foot = Math.max(hi - (cols - 1), Math.min(foot, lo)); else foot = Math.min(lo, Math.max(foot, hi - (cols - 1))); }
  const cells = [...new Set(steps.map(([r, s]) => [r, s - foot]).filter(([, c]) => c >= 0 && c < cols).map(([r, c]) => cellKey(r, c)))];
  return { ...wheel, cols, foot, cells };
}
// The chords the band plays under a wheel, as [{ row, name }].
export function chordsFor(wheel) {
  if (TUNE.band === 'off') return [];
  if (TUNE.band === 'tune' && wheel.chords && wheel.chords.length) return wheel.chords;
  if (TUNE.band === 'tune') return [];
  return harmonize(wheel);
}
const goodCell = s => typeof s === 'string' && /^\d+:\d+$/.test(s);
export const validWheel = w => !!w && w.v === 1 && Number.isInteger(w.rows) && w.rows >= 8 && w.rows <= 128 && (w.beats === 3 || w.beats === 4)
  && Number.isInteger(w.cols) && w.cols >= 5 && w.cols <= 12 && Number.isInteger(w.foot) && Number.isFinite(w.key) && Number.isFinite(w.bpm)
  && Array.isArray(w.cells) && w.cells.length <= w.rows * w.cols && w.cells.every(goodCell)
  && w.cells.every(s => { const [r, c] = parseCell(s); return r < w.rows && c < w.cols; });
export const sameWheel = (a, b) => a.rows === b.rows && a.key === b.key && a.foot === b.foot && a.cols === b.cols
  && [...a.cells].sort().join() === [...b.cells].sort().join();
// How far a wheel is from the tune it came from: marbles added and taken out.
export function changes(wheel) {
  const orig = wheelOf(wheel.tune, wheel.cols);
  if (!orig || orig.rows !== wheel.rows) return { added: wheel.cells.length, taken: 0 };
  const o = new Set(recol(orig, wheel.cols).cells), n = new Set(wheel.cells);
  return { added: [...n].filter(s => !o.has(s)).length, taken: [...o].filter(s => !n.has(s)).length };
}

// ---- a marble's journey once it lets go ----
// fall    straight down from the wheel; it strikes its bell at `hit` (worked out ahead, so the
//         note is on the beat), and the screen shows it exactly where gravity puts it
// bounce  off the bell and into the gutter, in front of the bells (it rings only once)
// roll    down the gutter to the lift
// wait    at the foot of the lift
// lift    up the lift (buckets or screw)
// rail    back along the top rail, to its own column
// home    dropping back into the wheel, behind its top edge
export function launch(lay, col, cols, x, r, at, now) {
  const tf = fallTime(lay, r);
  return { col, x, y: lay.relY, vx: 0, vy: 0, r, phase: 'fall', from: at, hit: at + tf, t: 0, seed: (col * 7919 + Math.round(at * 1000)) % 997 };
}
// Moves marble `m` on by `dt` seconds at clock time `now`. Returns true while it is in play.
export function fly(lay, m, dt, now) {
  const g = TUNE.g;
  if (m.phase === 'fall') {
    if (now < m.hit) { const s = Math.max(0, now - m.from); m.y = lay.relY + 0.5 * g * s * s; m.vy = g * s; return true; }
    const v = g * (m.hit - m.from);
    m.y = lay.bellY - m.r; m.vy = -v * TUNE.bounce; m.vx = 34 + (m.seed % 40);
    m.phase = 'bounce';
    dt = Math.max(0, now - m.hit);
  }
  if (m.phase === 'bounce') {
    m.vy += g * dt; m.x += m.vx * dt; m.y += m.vy * dt;
    const gy = gutterY(lay, m.x) - m.r;
    if (m.y >= gy) {
      m.y = gy;
      const slope = Math.atan2(lay.gut1 - lay.gut0, lay.liftX - lay.L);
      m.v = Math.max(20, m.vx * Math.cos(slope) + m.vy * Math.sin(slope) * 0.4);    // what's left along the gutter
      m.phase = 'roll';
    }
    return true;
  }
  if (m.phase === 'roll') {
    const slope = Math.atan2(lay.gut1 - lay.gut0, lay.liftX - lay.L);
    m.v = Math.min(260, m.v + (g * Math.sin(slope) - 6) * dt);
    m.x += m.v * Math.cos(slope) * dt; m.y = gutterY(lay, m.x) - m.r;
    m.spin = (m.spin || 0) + m.v * dt / m.r;
    if (m.x >= lay.liftX - 12) { m.x = lay.liftX - 12; m.phase = 'wait'; m.since = now; }
    return true;
  }
  return m.phase !== 'gone';
}
// The lift: buckets every LIFT_GAP room units, rising at LIFT_V a second.
export const LIFT_V = 120, LIFT_GAP = 30, BUCKET_HOLDS = 2;
// The height (room units below the top of the lift's run) of the bucket chain's phase at time t.
export const liftPhase = t => (t * LIFT_V) % LIFT_GAP;

// ---- the prompts (Jack's family pick: gentle prompts, nothing to win) ----
// The first time, the player hears a ready-made tune and is then shown how to change it.
export const PROMPTS = [
  { id: 'play', text: 'Tap Play to hear the tune.' },
  { id: 'take', text: 'Tap a marble on the wheel to take it out.' },
  { id: 'add', text: 'Tap an empty hole to add a marble.' },
  { id: 'listen', text: 'Let the wheel come round and hear your change.' },
  { id: 'end', text: 'Make the last bar your own.' },
  { id: 'turn', text: 'Drag the wheel to turn it by hand.' },
  { id: 'tune', text: 'Try another tune from Tunes.' },
  { id: 'keep', text: 'Keep a wheel you like.' },
];
