// Slalom's skier in three-quarter view (Jack, 2026-12-12: the face-plant seen from straight
// above was "shapes I could follow but couldn't name"). Like most top-down games draw people:
// the hill is seen from above, but the skier is tilted toward you, so you see a face, arms and
// legs. Skiing down the screen, they face you. Up the screen is up in the air.
// Picked by VIEW.skier = 'tilt'; 'top' is the skier from straight above (slalomskier.js).
//
// Moving like a real skier (Jack, 2026-12-12: "more lifelike and realistic animation, movements,
// behaviors"). A small body model, springs with a little overshoot, driven by what the run does:
//   turns     the legs lean into the turn and the skis tip onto their edges while the upper body
//             stays upright (angulation); the skier rises between turns and sinks through them;
//             the inside ski leads; hard turns skid the tails out
//   balance   the body lags a moment behind a change of direction and settles; the head stays
//             level and looks toward the next gate
//   poles     the hand reaches forward, the pole plants ahead as a turn begins, then drags back
//             past the boot and swings ahead again
//   terrain   knees soak up bumps; arms out in the air and a squat on landing; low and bobbing in
//             deep snow; arms wider and a chatter on ice
//   speed     a double-pole push when slow; a tuck with the hands forward when fast
//   start     before going: breathing, a breath cloud, looking about, fixing the goggles
//   falls     a plain fall: down on one side, rolls onto the knees, pushes up on a pole, stands,
//             side-steps back on line; the face-plant: head in the snow, legs kicking up
// Drawing only: nothing here knows the rules. Units are the skier's own (as drawSkier).

import * as P from './slalompaper.js';
import { hash } from './slalomfun.js';

export const VIEW = { skier: 'top' };   // 'tilt': three-quarter view; 'top' as before
export const setView = o => Object.assign(VIEW, o);
// how much of the lifelike motion: 1 all of it, 0 the stiff round-3 figure (to compare)
export const MOTION = { life: 1 };
export const setMotion = o => Object.assign(MOTION, o);

const INK = '#1c1917', POLE = '#675d4f', NAVY = '#213a5c', SKIN = '#e8c29d', PANTS = '#3e5878', LENS = '#4f86ad';
const SHD = 'rgba(96,120,150,.32)', RIM = 'rgba(110,132,160,.75)';
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = q => q * q * (3 - 2 * q);
const FEET = 1.4;        // where the boots stand, below the run's point

// The body's springs, kept per skier (per skierStep state) from frame to frame.
const bodies = new WeakMap();
const spring = (s, target, k, z, dt) => { s.v += (k * (target - s.x) - 2 * z * Math.sqrt(k) * s.v) * dt; s.x += s.v * dt; return s.x; };
function bodyOf(st) {
  let b = bodies.get(st);
  if (!b) bodies.set(st, b = { t: -1, edge: { x: 0, v: 0 }, crouch: { x: 0.2, v: 0 }, lag: { x: 0, v: 0 }, lead: { x: 0, v: 0 }, look: { x: 0, v: 0 }, pull: 0 });
  return b;
}

export function drawTilted(g, u, info, k) {
  const L = (make, color, lift = 0.4, kind = 'base') => P.layer(g, u, make, kind, color, lift);
  const seg = (x0, y0, x1, y1, w, color, lift = 0.3) => L(() => {
    const a = Math.atan2(y1 - y0, x1 - x0), dx = Math.sin(a) * w / 2, dy = -Math.cos(a) * w / 2;
    g.moveTo((x0 + dx) * u, (y0 + dy) * u); g.lineTo((x1 + dx) * u, (y1 + dy) * u); g.lineTo((x1 - dx) * u, (y1 - dy) * u); g.lineTo((x0 - dx) * u, (y0 - dy) * u); g.closePath();
  }, color, lift);
  const dot = (x, y, r, color, lift = 0.3) => L(() => g.arc(x * u, y * u, r * u, 0, 7), color, lift);
  const limb = (x0, y0, x1, y1, w, color, lift = 0.3) => { seg(x0, y0, x1, y1, w, color, lift); dot(x1, y1, w / 2, color, lift); };
  const oval = (x, y, rx, ry, color, lift = 0.4, rot = 0) => L(() => g.ellipse(x * u, y * u, rx * u, ry * u, rot, 0, 7), color, lift);
  const snow = (x, y, rx, ry, lift = 0.4) => {
    oval(x, y, rx, ry, '#ffffff', lift);
    g.strokeStyle = RIM; g.lineWidth = Math.max(1, 0.13 * u); g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.stroke();
  };
  const ground = (x, y, rx, ry) => { g.fillStyle = SHD; g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.fill(); };
  const T = info.time || 0, st = info.st || {}, life = MOTION.life;
  // a ski under a boot, pointing along ang (0 = straight down the screen, toward you); edge
  // 0 flat to 1 on its edge (seen narrower, its steel edge showing as a pale line)
  const ski = (bx, by, ang, len = 3.6, back = 1.0, edge = 0) => {
    const sx = Math.sin(ang), sy = Math.cos(ang) * 0.55, w = 0.8 * (1 - 0.45 * Math.abs(edge));
    seg(bx - sx * back, by - sy * back, bx + sx * len, by + sy * len, w, INK, 0.25);
    const off = -Math.sign(edge) * Math.abs(edge) * 0.3;
    seg(bx - sx * back + off, by - sy * back, bx + sx * len + off, by + sy * len, 0.2, Math.abs(edge) > 0.25 ? '#8b8f96' : '#5a534c', 0);
    dot(bx + sx * (len + 0.1), by + sy * (len + 0.1), 0.42 * (1 - 0.3 * Math.abs(edge)), INK, 0.25);
  };
  // the head: helmet, face, goggles, turned (look -1 to 1) toward where they're going
  const head = (x, y, o = {}) => {
    const lk = (o.look || 0) * 0.32;
    dot(x, y, 1.05, SKIN, 0.4);
    L(() => { g.arc(x * u, y * u, 1.1 * u, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); }, k.helmet, 0.5, 'accent');
    L(() => g.roundRect((x - 0.95 + lk) * u, (y - 0.25) * u, 1.9 * u, 0.62 * u, 0.3 * u), NAVY, 0.2, 'accent');
    L(() => g.roundRect((x - 0.8 + lk) * u, (y - 0.15) * u, 1.6 * u, 0.42 * u, 0.2 * u), LENS, 0.05, 'accent');
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect((x - 0.55 + lk) * u, (y - 0.1) * u, 0.35 * u, 0.12 * u);
    if (o.mouth) { g.strokeStyle = INK; g.lineWidth = Math.max(1, 0.12 * u); g.beginPath(); g.arc((x + lk) * u, (y + 0.55) * u, 0.3 * u, o.mouth > 0 ? 0.2 : Math.PI + 0.2, o.mouth > 0 ? Math.PI - 0.2 : -0.2); g.stroke(); }
    if (o.breath) { g.globalAlpha = o.breath * 0.6; snow(x + lk * 2, y + 1.3 + (1 - o.breath) * 0.6, 0.35 + (1 - o.breath) * 0.4, 0.25 + (1 - o.breath) * 0.3, 0); g.globalAlpha = 1; }
    if (o.snow > 0.02) {
      const s = o.snow;
      snow(x, y + 0.2, 1.15 * s + 0.1, 1.05 * s + 0.1, 0.5);
      snow(x + 0.2, y - 1.0 * s, 0.75 * s, 0.55 * s, 0.7);
      if (s > 0.5) { g.fillStyle = INK; for (const sd of [-1, 1]) { g.beginPath(); g.arc((x + sd * 0.35) * u, (y + 0.05) * u, 0.1 * u, 0, 7); g.fill(); } }
    }
  };

  // An upright skier. o: c crouch (0 tall, 1 deep), legLean (radians: legs and skis tipped into
  // the turn), torso (the upper body's own tilt), lag (upper body shifted sideways), ang ski
  // heading, edge, lead (inside ski ahead), skid, spread (stance), hands [[x, y] x2], poles
  // [[tipX, tipY] x2], look, snow, mouth, breath, breathe, step (side-stepping 0..1), chatter
  function upright(o) {
    const c = o.c || 0, ang = o.ang || 0, by = FEET, edge = o.edge || 0, spread = o.spread || 0.85;
    ground(0.5, by + 0.4, 2.8, 0.9);
    const st2 = o.step != null ? Math.sin(o.step * Math.PI * 6) * 0.4 : 0;
    const ld = o.lead || 0;
    const chat = o.chatter ? Math.sin(T * 70) * 0.06 : 0;
    const bootL = [-spread, by - st2 - ld * 0.5 + chat], bootR = [spread, by + st2 + ld * 0.5 - chat];
    // the skis on the snow, tipped a little with the legs
    g.save(); g.translate(0, by * u); g.rotate((o.legLean || 0) * 0.35); g.translate(0, -by * u);
    ski(bootL[0], bootL[1], ang + (o.skid || 0), 3.6, 1.0, edge); ski(bootR[0], bootR[1], ang + (o.skid || 0), 3.6, 1.0, edge);
    g.restore();
    // the legs lean into the turn round the feet
    g.save(); g.translate(0, by * u); g.rotate(o.legLean || 0); g.translate(0, -by * u);
    const hipY = -2.2 + c * 1.15, kneeY = -0.5 + c * 0.3, kx = spread + 0.1 + c * 0.3;
    const kneeIn = (o.legLean || 0) * 0.8;
    for (const [sd, b] of [[-1, bootL], [1, bootR]]) {
      limb(sd * 0.55, hipY, sd * kx + kneeIn, kneeY, 0.8, PANTS);
      limb(sd * kx + kneeIn, kneeY, b[0], b[1] - 0.2, 0.74, PANTS);
      dot(b[0], b[1] - 0.1, 0.44, INK, 0.2);
    }
    // the upper body, from the hips: its own tilt back toward upright, shifted by the lag
    g.translate((o.lag || 0) * u, 0);
    g.translate(0, hipY * u); g.rotate(o.torso || 0); g.translate(0, -hipY * u);
    const top = hipY - 2.9 + c * 0.7 + (o.breathe || 0), ty = (hipY + top) / 2;
    const sh = [[-1.25, top + 0.55], [1.25, top + 0.55]];
    const hands = o.hands || [[-1.75, hipY - 0.1], [1.75, hipY - 0.1]];
    (o.poles || [[-2.6, by + 0.9], [2.6, by + 0.9]]).forEach((tip, i) => {
      if (!tip) return;
      const h = hands[i];
      seg(h[0], h[1], tip[0], tip[1], 0.24, POLE, 0.2);
      dot(tip[0], tip[1], 0.22, POLE, 0.1);
    });
    oval(0, ty, 1.5, (hipY - top) / 2 + 0.25, k.jacket, 0.6);
    L(() => g.rect(-0.08 * u, (top + 0.4) * u, 0.16 * u, (hipY - top - 0.5) * u), shade(k.jacket, 0.65), 0.05, 'accent');
    hands.forEach((h, i) => {
      const s = sh[i], mx = (s[0] + h[0]) / 2 + (i ? 0.35 : -0.35), my = (s[1] + h[1]) / 2 + 0.15;   // the elbow, bent outward
      limb(s[0], s[1], mx, my, 0.62, k.jacket, 0.5); limb(mx, my, h[0], h[1], 0.58, k.jacket, 0.5);
      dot(h[0], h[1], 0.37, shade(k.jacket, 0.5), 0.55);
    });
    // the head stays level whatever the body does
    const hy = top - 0.85 + c * 0.2;
    g.translate(0, hy * u); g.rotate(-(o.torso || 0) - (o.legLean || 0) * 0.7); g.translate(0, -hy * u);
    head(0, hy, { snow: o.snow || 0, mouth: o.mouth, look: o.look || 0, breath: o.breath });
    g.restore();
  }

  const f = info.fall, act = info.act || {};
  const lift = info.lift || 0, rise = info.rise || 1;
  if (info.down && f) {
    const e = T - f.at, sliding = e < f.t, p = info.p || 0;
    if (act.gag === '1b') return facePlant(e, sliding, p);
    return getUp(e, sliding, p, Math.sign(f.dx || f.vx) || 1);
  }

  // --- skiing: the body model ---
  const b = bodyOf(st);
  const dt = b.t < 0 || T < b.t ? 1 / 60 : clamp(T - b.t, 0, 0.05);
  b.t = T;
  const speed = info.speed || 0, vx = info.vx || 0;
  const pull = st.pull || 0, turn = clamp(pull / 260, -1, 1);
  const on = info.on, air = lift > 0.05, tuck = st.mix || 0;
  const landed = info.landed != null ? info.landed : 9;
  const idle = info.started === false;
  const slow = !idle && speed < 14 && !air;
  // edges and lean follow the turn: a stiffer spring on ice, less edge in deep snow
  const edge = life ? spring(b.edge, air ? 0 : turn * (on === 'deep' ? 0.6 : 1), on === 'ice' ? 90 : 55, 0.75, dt) : 0;
  // sink through a turn, rise between; soak up bumps; low in deep snow; squat on landing
  let ct = 0.18 + 0.4 * Math.abs(edge) + 0.75 * tuck + (info.bump || 0) * 0.7 + (on === 'deep' ? 0.3 + Math.sin(T * 6.5) * 0.1 : 0) + (air ? 0.35 : 0) + (landed < 0.35 ? 0.7 * (1 - landed / 0.35) : 0);
  if (slow) ct = 0.15 + 0.45 * Math.max(0, Math.sin(T * 2.6 * Math.PI));
  if (idle) ct = 0.08;
  const c = life ? clamp(spring(b.crouch, clamp(ct, 0, 1.1), 120, 0.6, dt), 0, 1.15) : (st.mix || 0);
  // the upper body lags behind a change of direction, then settles with a little overshoot
  const lag = life ? clamp(spring(b.lag, clamp(-(pull - b.pull) * 0.02 - turn * 0.25, -0.7, 0.7), 70, 0.45, dt), -0.8, 0.8) : 0;
  b.pull += (pull - b.pull) * Math.min(1, dt * 6);
  const lead = life ? spring(b.lead, edge * 0.9, 50, 0.8, dt) : 0;
  const look = life ? spring(b.look, idle ? Math.sin(T * 0.8) * 0.9 : clamp((info.look || 0) / 25, -1, 1), 40, 0.9, dt) : 0;
  const legLean = life ? edge * 0.42 : clamp(pull / 320, -0.32, 0.32);
  const torso = life ? -edge * 0.3 : 0;
  const ang = clamp(Math.atan2(vx, Math.max(20, speed)), -1.1, 1.1);
  const skid = life && Math.abs(pull) > 180 && speed > 22 ? -Math.sign(pull) * Math.min(0.35, (Math.abs(pull) - 180) / 600) : 0;
  const hipY = -2.2 + c * 1.15, top = hipY - 2.9 + c * 0.7;
  let hands = [[-1.75, hipY - 0.1], [1.75, hipY - 0.1]], poles = [[-2.6, FEET + 0.9], [2.6, FEET + 0.9]], mouth = 0, breath = 0, breathe = 0;
  const plantSide = st.plant ? st.plant.side : 0, since = st.plant ? T - st.plant.at : 9;
  if (life) {
    // hands carried forward, toward you, a little wide; the inside hand reaches into the turn
    hands = [[-1.6, hipY + 0.5], [1.6, hipY + 0.5]];
    for (const i of [0, 1]) {
      const sd = i ? 1 : -1;
      if (plantSide === sd && since < 0.32) poles[i] = [sd * 1.5, FEET + 2.6];                 // planted ahead
      else if (plantSide === sd && since < 0.75) { const q = ease((since - 0.32) / 0.43); poles[i] = [sd * (1.5 + 1.1 * q), FEET + 2.6 - 3.0 * q + 1.3 * q * q]; }   // drags back past the boot, swings ahead
      else poles[i] = [sd * 2.6, FEET + 0.9 + (Math.sign(edge) === sd ? 0.9 * Math.abs(edge) : 0)];
      if (Math.sign(edge) === sd) hands[i] = [sd * 1.5, hipY + 0.5 + 0.6 * Math.abs(edge)];
    }
    if (on === 'ice') hands = hands.map(([x, y]) => [x * 1.35, y - 0.3]);
    if (tuck > 0.05) {
      // the tuck: hands together in front of the face, poles under the arms, tips up behind
      const t2 = ease(Math.min(1, tuck));
      hands = hands.map(([x, y], i) => [x + ((i ? 0.55 : -0.55) - x) * t2, y + ((top + 1.4) - y) * t2]);
      poles = poles.map(([x, y], i) => [x + ((i ? 2.0 : -2.0) - x) * t2, y + ((hipY - 2.6) - y) * t2]);
    }
    if (air) {
      hands = [[-2.7, top + 1.0 + Math.sin(T * 9) * 0.2], [2.7, top + 1.0 - Math.sin(T * 9) * 0.2]];
      poles = [[-3.6, top + 3.6], [3.6, top + 3.6]];
    }
    if (slow) {
      // pushing off: both poles reach ahead and plant, the body folds over them and pushes through
      const ph = (T * 1.3) % 1, reach = ph < 0.45;
      const q = reach ? ease(ph / 0.45) : ease((ph - 0.45) / 0.55);
      const hy = reach ? hipY + 0.2 - q * 1.3 : hipY - 1.1 + q * 2.0;
      hands = [[-1.4, hy], [1.4, hy]];
      poles = reach ? [[-1.9, FEET + 1.2 + q * 1.4], [1.9, FEET + 1.2 + q * 1.4]] : [[-1.9 - q * 0.4, FEET + 2.6 - q * 3.4], [1.9 + q * 0.4, FEET + 2.6 - q * 3.4]];
    }
    if (idle) {
      // waiting at the start: breathing, a breath cloud, a goggle fix now and then
      breathe = Math.sin(T * 2.2) * 0.08;
      const bp = (T * 2.2 / (2 * Math.PI)) % 1; breath = bp < 0.3 ? 1 - bp / 0.3 : 0;
      const fix = (T % 6) / 6;
      hands = [[-1.6, hipY + 0.2], [1.6, hipY + 0.2]];
      poles = [[-2.0, FEET + 1.4], [2.0, FEET + 1.4]];
      if (fix > 0.8) { const q = Math.sin((fix - 0.8) / 0.2 * Math.PI); hands[1] = [1.6 - 1.0 * q, hipY + 0.2 + (top - 0.6 - hipY - 0.2) * q]; poles[1] = [2.0 + 0.5 * q, FEET + 1.4 - 2.5 * q]; }
    }
  }
  // a graze: the upper body jolts and the arms fly out to catch it
  const sa = info.stumble ? T - info.stumble.at : 9;
  let wob = 0;
  if (sa >= 0 && sa < 0.6) {
    const q = 1 - sa / 0.6, sd = info.stumble.side || 1;
    wob = Math.sin(sa * 24) * 0.28 * q * sd;
    hands = [[-2.6, top + 1.0 - Math.sin(sa * 20) * q], [2.6, top + 1.0 + Math.sin(sa * 20) * q]];
    mouth = -1;
  }
  if (lift) { ground(0.5 + lift * 1.6 * rise, FEET + 0.4 + lift * 1.2 * rise, 2.6, 0.8); g.translate(0, -lift * 2.2 * rise * u); }
  upright({ c, ang, edge, legLean: legLean + wob * 0.5, torso: torso + wob, lag, lead, look, hands, poles, mouth, breath, breathe, skid,
    chatter: life && on === 'ice' && Math.abs(edge) > 0.3, spread: air || on === 'deep' ? 0.6 : 0.85 });

  // A plain fall: down on one side, rolls onto the knees, pushes up on a pole, stands,
  // side-steps back on line.
  function getUp(e, sliding, p, side) {
    if (p > 0.55) { const q = (p - 0.55) / 0.45; upright({ step: q, c: 0.3 * (1 - q) }); return; }
    const q1 = clamp((p - 0.15) / 0.2, 0, 1), q2 = clamp((p - 0.35) / 0.2, 0, 1);
    ground(0.2, 1.0, 3.4, 1.1);
    if (q1 < 1) {
      // on their side in the snow, skis together across the hill; rolling over onto the knees
      const r = ease(q1);
      g.save(); g.translate(0, 0.6 * u); g.rotate(side * 1.25 * (1 - r));
      ski(-0.4, 1.4, side * 1.4, 3.2, 1.2); ski(0.4, 1.6, side * 1.4, 3.2, 1.2);
      for (const sd of [-1, 1]) limb(sd * 0.45, -0.9, sd * 0.5, 1.2, 0.78, PANTS);
      oval(0, -2.0, 1.45, 1.5, k.jacket, 0.4);
      limb(side * 1.2, -2.4, side * (2.6 - r), -0.6 + r, 0.58, k.jacket, 0.4);
      head(0, -3.8, { mouth: -1, look: side });
      g.restore();
      if (sliding) snow(-side * 0.5, 2.6, 2.0, 0.6, 0.2);
      return;
    }
    // on the knees, skis across, the downhill hand pushing on the pole to stand
    const up = ease(q2);
    ski(-0.8, 1.6, side * 1.3, 3.2, 1.2); ski(0.8, 1.8, side * 1.3, 3.2, 1.2);
    const hipY = -0.6 - up * 1.6, kneeY = 0.9 - up * 0.6;
    for (const sd of [-1, 1]) { limb(sd * 0.55, hipY, sd * 0.9, kneeY, 0.8, PANTS); limb(sd * 0.9, kneeY, sd * 0.8, 1.5, 0.74, PANTS); }
    const top = hipY - 2.8;
    seg(side * 1.6, hipY - 0.4, side * 2.2, 1.9, 0.24, POLE, 0.2);
    oval(0, (hipY + top) / 2, 1.5, 1.6, k.jacket, 0.5, side * 0.25 * (1 - up));
    limb(side * 1.2, top + 0.6, side * 1.6, hipY - 0.4, 0.6, k.jacket, 0.5);
    limb(-side * 1.2, top + 0.6, -side * 1.9, hipY + 0.3, 0.6, k.jacket, 0.5);
    head(0, top - 0.8, { mouth: up > 0.6 ? 1 : 0, look: -side * 0.5 });
  }

  // The face-plant: pitch toward you, head into the snow, legs and skis kicking up in the air,
  // head pulled out with a face full of snow, up, shake it off like a wet dog.
  function facePlant(e, sliding, p) {
    const PITCH = 0.18;
    const back = info.back || { x: 0, y: 0 };
    if (e < PITCH) {
      const q = e / PITCH;
      g.save(); g.translate(0, FEET * u); g.scale(1 + 0.15 * q, 1 - 1.7 * q * q); g.translate(0, -FEET * u);
      upright({ hands: [[-2.7, -4.5], [2.7, -4.5]], mouth: -1 });
      g.restore();
      return;
    }
    if (p < 0.42) {
      const legs = p < 0.3 ? 1 : 1 - (p - 0.3) / 0.12;
      const kick = sliding ? 0.3 * Math.sin(T * 9) : Math.sin(T * 15);
      const hy = 2.4;
      ground(0, hy + 0.3, 3.2, 1.2);
      if (sliding) { const k2 = 1 - Math.min(1, (e - PITCH) / Math.max(0.1, f.t - PITCH)); snow(0, hy + 1.2, 2.4 + k2, 0.9 + 0.4 * k2, 0.3); }
      seg(-3.6, 0.6, -1.2, 2.8, 0.24, POLE, 0.1); seg(2.2, -0.2, 3.9, 2.6, 0.24, POLE, 0.1);
      oval(0, hy - 2.0, 1.45, 1.7, k.jacket, 0.5);
      for (const sd of [-1, 1]) { const fl = Math.sin(T * 13 + sd) * 0.9; limb(sd * 1.2, hy - 1.2, sd * 2.9, hy - 1.6 - fl, 0.6, k.jacket, 0.5); dot(sd * 2.9, hy - 1.6 - fl, 0.36, shade(k.jacket, 0.5), 0.5); }
      const hip = hy - 3.6, up = 3.6 * legs + 0.6;
      for (const sd of [-1, 1]) {
        const kx = sd * (0.9 + 0.5 * kick * sd), bx = sd * (0.8 + 0.9 * kick * sd), ky = hip - up * 0.5, byy = hip - up;
        g.strokeStyle = SHD; g.lineWidth = 0.7 * u; g.lineCap = 'round';
        g.beginPath(); g.moveTo((sd * 0.5 + 1.2) * u, (hip + 2.4) * u); g.lineTo((bx + 1.2 + up * 0.5) * u, (byy + 2.4 + up * 0.8) * u); g.stroke();
        limb(sd * 0.5, hip, kx, ky, 0.78, PANTS, 0.5); limb(kx, ky, bx, byy, 0.72, PANTS, 0.7);
        dot(bx, byy, 0.42, INK, 0.7);
        const sa2 = sd * (0.55 + 0.35 * kick * sd), len = 3.4;
        seg(bx - Math.cos(sa2) * 1.2 * sd, byy + Math.sin(sa2) * 1.2 * sd, bx + Math.cos(sa2) * len * sd, byy - Math.sin(sa2) * len * sd, 0.62, INK, 0.9);
      }
      snow(0, hy, 1.7, 1.05, 0.4);
      const a = T - (f.at + PITCH);
      if (a < 0.7) for (let i = 0; i < 10; i++) {
        const an = (i % 2 ? 0 : Math.PI) + (hash(i * 31 + 7) - 0.5) * 1.4, v = 8 * (0.5 + hash(i * 13 + 3)), up0 = 3 + 3 * hash(i * 7 + 1);
        const r = 0.25 + 0.3 * hash(i * 5 + 2), x = back.x + Math.cos(an) * v * a, gy = back.y + hy + Math.sin(an) * v * a * 0.5, h = Math.max(0, up0 * a - 16 * a * a);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, a - 0.5) / 0.4);
        g.fillStyle = SHD; g.beginPath(); g.arc(x * u, gy * u, r * u, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x * u, (gy - h) * u, r * u, 0, 7); g.fill();
        g.strokeStyle = RIM; g.lineWidth = Math.max(0.8, 0.1 * u); g.stroke();
      }
      g.globalAlpha = 1;
      return;
    }
    const q = (p - 0.42) / 0.58, shaking = q > 0.1 && q < 0.6;
    const left = q < 0.1 ? 1 : shaking ? 1 - (q - 0.1) / 0.5 : 0;
    upright({ step: q, snow: left, torso: shaking ? Math.sin(q * 70) * 0.22 * (1 - q) : 0, mouth: q > 0.65 ? 1 : 0 });
    if (q > 0.1 && q < 0.85) {
      const a = (q - 0.1) * 0.64;
      for (let i = 0; i < 12; i++) {
        const an = (i / 12) * Math.PI * 2 + hash(i) * 0.4, d = 1.4 + a * (12 + 6 * hash(i + 5)), r = 0.28 + 0.3 * hash(i + 9), h = Math.max(0, 9 * a - 25 * a * a);
        const x = Math.cos(an) * d, y = -4.2 + Math.sin(an) * d * 0.6;
        g.globalAlpha = Math.max(0, 1 - a * 2.2);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x * u, (y - h) * u, r * u, 0, 7); g.fill();
        g.strokeStyle = RIM; g.lineWidth = Math.max(0.8, 0.1 * u); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
}
