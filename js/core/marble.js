// A marble on a board: rolling, walls and holes. Shared by the tilt games with a ball in
// them (the marble labyrinth first; the marble run and Marbles after it). Nothing here
// touches the screen or the phone, so a game's rules can be tested in Node.
//
//   import { marble, stepMarble, wall, box, rect } from '../core/marble.js';
//
//   const world = {
//     walls: [...box(0, 0, 300, 480, 4), wall(40, 80, 200, 80, 4), ...rect(90, 200, 60, 20)],
//     holes: [{ x: 120, y: 300, r: 11 }, { x: 260, y: 440, r: 13, goal: true }],
//   };
//   const ball = marble(30, 30, 8);
//
//   // once a fixed step (js/core/realtime.js calls tick with dt = 1/60):
//   const events = stepMarble(ball, world, lean.x, lean.y, dt);
//
// `lean` is which way is downhill and how steeply: x right, y down the screen, each from
// -1 to 1 (js/core/motion.js `steer()` gives exactly this, from tilt, touch or keys).
//
// Lengths are in whatever units the game draws its board in; a wall of thickness 4 beside
// a ball of radius 8 is that shape at any size on screen. Times are seconds.
//
// What comes back, in the order it happened (usually nothing):
//   { type: 'hit', speed, x, y, nx, ny, wall }   the ball met a wall at `speed` (units a
//                                                second, into the wall), at x,y; nx,ny
//                                                points from the wall to the ball
//   { type: 'hole', hole }                       the ball dropped into world.holes[n]
// After 'hole' the ball has `ball.fell = hole` and no longer moves: the game decides what
// a hole means (a loss, the goal, a way to the next board) and puts the ball back with
// place().
//
// The world:
//   walls   [{ x1, y1, x2, y2, t }]  straight pieces with round ends, t thick. Any angle,
//           so a slope or a funnel is just walls. box() and rect() make the usual sets.
//   holes   [{ x, y, r, ... }]  the ball drops when its center is over the hole (see
//           `catch`). Anything else on the object is the game's own (goal, id, ...).
//   Optional, per world, else the defaults in FEEL:
//     pull     units/s² at full lean (how hard the slope pulls)
//     drag     per second: rolling loss that grows with speed (sets the top speed, pull/drag)
//     grip     units/s²: the small constant loss that brings a slow ball to rest
//     bounce   0 to 1: how much speed comes back off a wall
//     rim      units/s²: how hard a hole's edge pulls a ball that hangs over it
//     catch    0 to 1: how far inside the hole's edge (as a part of its radius) the ball's
//              center must be to drop. 1 drops the moment the center crosses the edge.
//
// How it stays sound:
//   - A fast ball can't pass through a thin wall: each step is cut into pieces no longer
//     than a third of the ball's radius.
//   - Same input, same result, on every phone: no clocks, no random numbers.
//   - The ball's spin for drawing is in ball.rx, ball.ry (radians rolled about each axis).

export const FEEL = { pull: 900, drag: 0.9, grip: 14, bounce: 0.38, rim: 500, catch: 0.92 };

export const marble = (x, y, r = 8) => ({ x, y, r, vx: 0, vy: 0, rx: 0, ry: 0, fell: null });

// Puts the ball somewhere, at rest.
export function place(ball, x, y) {
  ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0; ball.fell = null;
  return ball;
}

export const wall = (x1, y1, x2, y2, t = 4) => ({ x1, y1, x2, y2, t });

// The four walls around a board whose inside runs from x,y to x+w,y+h.
export function box(x, y, w, h, t = 4) {
  const o = t / 2;
  return [
    wall(x - o, y - o, x + w + o, y - o, t), wall(x + w + o, y - o, x + w + o, y + h + o, t),
    wall(x + w + o, y + h + o, x - o, y + h + o, t), wall(x - o, y + h + o, x - o, y - o, t),
  ];
}

// A solid block, as the walls of its outline (corners rounded by `round`).
export function rect(x, y, w, h, round = 2) {
  const t = Math.min(round * 2, w, h), o = t / 2;
  const a = x + o, b = y + o, c = x + w - o, d = y + h - o;
  const m = Math.min(w, h) / 2;           // and one piece down the middle, so the inside is solid too
  const fill = w >= h ? wall(x + m, y + h / 2, x + w - m, y + h / 2, h - 0.01) : wall(x + w / 2, y + m, x + w / 2, y + h - m, w - 0.01);
  return [wall(a, b, c, b, t), wall(c, b, c, d, t), wall(c, d, a, d, t), wall(a, d, a, b, t), fill];
}

// The point of wall s nearest to x,y.
function nearest(s, x, y) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / len)) : 0;
  return [s.x1 + dx * k, s.y1 + dy * k];
}

const HIT_MIN = 12;      // slower touches than this aren't reported (a ball resting on a wall)

// Moves the ball on by dt seconds with the board leaning ax, ay. Returns what happened.
export function stepMarble(ball, world, ax, ay, dt) {
  const out = [];
  if (ball.fell || !(dt > 0)) return out;
  const F = FEEL;
  const pull = world.pull ?? F.pull, drag = world.drag ?? F.drag, grip = world.grip ?? F.grip;
  const bounce = world.bounce ?? F.bounce, rim = world.rim ?? F.rim, katch = world.catch ?? F.catch;
  const walls = world.walls || [], holes = world.holes || [];
  // A lean is never more than full, whichever way it points.
  const m = Math.hypot(ax, ay);
  if (m > 1) { ax /= m; ay /= m; }

  const speed = Math.hypot(ball.vx, ball.vy) + pull * dt;
  const n = Math.max(1, Math.min(24, Math.ceil(speed * dt / (ball.r / 3))));
  const h = dt / n;
  const reported = new Set();
  for (let k = 0; k < n; k++) {
    let fx = ax * pull, fy = ay * pull;
    // A ball hanging over a hole's edge is drawn in.
    for (const o of holes) {
      const dx = o.x - ball.x, dy = o.y - ball.y, d = Math.hypot(dx, dy);
      if (d < o.r + ball.r * 0.5 && d > 1e-6) {
        const over = Math.min(1, (o.r + ball.r * 0.5 - d) / ball.r);
        fx += dx / d * rim * over; fy += dy / d * rim * over;
      }
    }
    ball.vx += fx * h; ball.vy += fy * h;
    // Rolling loss: part grows with speed, part is constant and stops a slow ball on the level.
    const v = Math.hypot(ball.vx, ball.vy);
    if (v > 0) {
      const push = Math.hypot(fx, fy);
      let nv = v * Math.exp(-drag * h);
      if (push < grip * 2) nv = Math.max(0, nv - grip * h);
      ball.vx *= nv / v; ball.vy *= nv / v;
    }
    const mx = ball.vx * h, my = ball.vy * h;
    ball.x += mx; ball.y += my;
    ball.rx += my / ball.r; ball.ry += mx / ball.r;

    // Walls: push the ball out, and turn back the part of its speed that goes into the wall.
    for (let pass = 0; pass < 3; pass++) {
      let touched = false;
      for (let i = 0; i < walls.length; i++) {
        const s = walls[i], reach = ball.r + (s.t || 0) / 2;
        const [px, py] = nearest(s, ball.x, ball.y);
        let dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
        if (d >= reach) continue;
        if (d < 1e-6) {                               // dead center on the wall's line: back the way it came
          const back = Math.hypot(mx, my) || 1;
          dx = -mx / back; dy = -my / back; d = 0;
          if (!mx && !my) { dx = 0; dy = -1; }
        } else { dx /= d; dy /= d; }
        ball.x += dx * (reach - d); ball.y += dy * (reach - d);
        const into = ball.vx * dx + ball.vy * dy;
        if (into < 0) {
          // A ball pressed against a wall "hits" it every step by what the slope just
          // added; that is resting, not a hit.
          const rest = Math.hypot(fx, fy) * dt;
          const back = -into > HIT_MIN * 3 + rest ? bounce : 0;
          ball.vx -= (1 + back) * into * dx; ball.vy -= (1 + back) * into * dy;
          if (-into >= HIT_MIN + rest && !reported.has(i)) {
            reported.add(i);
            out.push({ type: 'hit', speed: -into, x: px, y: py, nx: dx, ny: dy, wall: s });
          }
        }
        touched = true;
      }
      if (!touched) break;
    }

    for (const o of holes) {
      if (Math.hypot(o.x - ball.x, o.y - ball.y) < o.r * katch) {
        ball.fell = o; ball.vx = 0; ball.vy = 0;
        out.push({ type: 'hole', hole: o });
        return out;
      }
    }
  }
  return out;
}

// True if a ball of radius r at x,y touches no wall and hangs over no hole: for placing
// a start, and for checking a board a game has made.
export function clear(world, x, y, r) {
  for (const s of world.walls || []) {
    const [px, py] = nearest(s, x, y);
    if (Math.hypot(x - px, y - py) < r + (s.t || 0) / 2) return false;
  }
  for (const o of world.holes || []) if (Math.hypot(o.x - x, o.y - y) < o.r + r) return false;
  return true;
}
