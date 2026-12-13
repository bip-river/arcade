// Slalom's skier, seen from above in cut paper. Ways of drawing them, picked by
// SKIER.style; 'today' is the skier as it was through 0.50.0 (SKIER_V1), kept exactly.
//   style     'today' | 'racer' (a low tuck) | 'carver' (upright, carving, planting poles)
//             | 'auto' (carves in turns, drops into the tuck running straight and fast)
//   jacket, helmet   colors
//   size      how big the skier is drawn (TUNE.pole, the pole touch, is sized for 1)
//   heading   how far the skis turn toward where the skier is going (1 = all the way, as real skis)
//   counter   how much the upper body keeps facing down the hill while the skis turn (0 none)
//   plant     the inside pole touches the snow as each turn begins
//   lean      how far the body shifts to the inside of a turn
// Nothing here knows the rules.

import * as P from './slalompaper.js';
import * as F from './slalomfun.js';
import { VIEW, drawTilted } from './slalomtilt.js';

const INK = '#1c1917', NAVY = '#213a5c', POLE = '#675d4f', SHADE = 'rgba(126,150,172,.42)';
export const SKIER_V1 = { style: 'today', jacket: '#a52a21', helmet: '#c9a55b', size: 1, heading: 0.9, counter: 0, plant: false, lean: 0 };
// Jack's picks (2026-12-12): the carver that tucks, plum jacket (the red and navy are the
// gates' own), brass helmet, skis all the way along the heading, shoulders half back toward
// the fall line, a little lean, pole plants on, today's size.
export const SKIER_PICK = { style: 'auto', jacket: '#5e3557', helmet: '#c9a55b', size: 1, heading: 1, counter: 0.5, plant: true, lean: 0.35 };
export const SKIER = { ...SKIER_PICK };
export const setSkier = o => Object.assign(SKIER, o);
// A fallen skier. look: 'today' (skis crossed, poles flung, as through 0.50.0), 'sit' (sat
// back in the snow, skis across the hill), 'yard' (face down, skis and poles strewn back up
// the slide, gathered up again while getting up), 'speed' (yard when the fall was fast, else
// sit). The rules say when they are down and where (FALL in slalom.js).
export const FALLEN_V1 = { look: 'today' };
export const FALLEN = { look: 'speed' };   // Jack's pick, 2026-12-12
export const setFallen = o => Object.assign(FALLEN, o);
const ease = q => q * q * (3 - 2 * q);

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
};

const BLEND = 0.22;               // seconds to go down into the tuck or come up out of it
// What the skier is doing, kept from frame to frame: which way they are turning, and when
// the last pole plant began. A turn begins when the pull across the hill changes side.
const mine = { t: -1, vx: 0, pull: 0, side: 0, plant: null, calm: 0, tuck: false, mix: 0 };
export const skierState = () => ({ t: -1, vx: 0, pull: 0, side: 0, plant: null, calm: 0, tuck: false, mix: 0 });
export function skierStep(S, st = mine) {
  if (S.time === st.t) return st;
  const dt = S.time - st.t;
  if (dt <= 0 || dt > 0.25 || S.down > 0) { Object.assign(st, { t: S.time, vx: S.vx, pull: 0, side: 0, plant: null, calm: 0, tuck: false, mix: 0 }); return st; }
  const a = (S.vx - st.vx) / dt;
  st.pull += (a - st.pull) * Math.min(1, dt * 10);
  const side = Math.abs(st.pull) > 25 ? Math.sign(st.pull) : st.side;
  if (side && side !== st.side && S.speed > 10 && !(S.air > 0)) st.plant = { side, at: S.time };
  // running straight and fast for a moment: tuck; any real turn: stand up
  const straight = Math.abs(S.vx) < 9 && Math.abs(st.pull) < 30 && S.speed > 24;
  st.calm = straight ? (st.calm || 0) + dt : 0;
  st.tuck = st.tuck ? st.calm > 0 || Math.abs(S.vx) < 14 : st.calm > 0.45;
  st.mix = Math.max(0, Math.min(1, st.mix + (st.tuck ? dt : -dt) / BLEND));
  st.side = side; st.vx = S.vx; st.t = S.time;
  return st;
}
const PLANT = 0.32;               // seconds a pole stays in the snow

// The skier at (0, 0), u a unit; info: { vx, speed, down, lift, time, st, fall, p, back,
// getup, stumble, shade, act }: st from skierStep; fall the rules' S.fall; p how far through getting up
// (0 to 1); back the way to where they fell, in the skier's own units; act the comedy's
// acting (slalomfun.js acting(), none = as before).
export function drawSkier(g, u, info) {
  const k = SKIER, lift = info.lift || 0, rise = info.rise || 1;   // rise: how high a lift of 1 is (1 as through 0.50.0)
  u *= k.size;
  if (VIEW.skier === 'tilt') { drawTilted(g, u, info.st ? info : { ...info, st: mine }, k); return; }   // three-quarter view (slalomtilt.js)
  const head = -Math.atan2(info.vx, Math.max(20, info.speed)) * k.heading;
  // its shadow: down and to the right as through 0.50.0, or (shade) cast away from the light
  // there is ({ a, k, alpha } as for trees; none by dark, where the skier's own lamp is the light)
  const sh = info.shade === undefined ? null : info.shade;
  if (!sh || sh.alpha > 0.02) {
    const ox = sh ? Math.sin(sh.a) * 1.5 * sh.k : 1.1, oy = sh ? Math.cos(sh.a) * 1.5 * sh.k : 1.0;
    g.save(); if (sh) g.globalAlpha *= Math.min(1, sh.alpha);
    g.fillStyle = SHADE;
    g.beginPath(); g.ellipse((ox + lift * 2.4 * rise) * u, (oy + lift * 4.2 * rise) * u, 2.6 * u, 1.5 * u, sh ? -sh.a + 0.83 : 0, 0, 7); g.fill();
    g.restore();
  }
  if (lift) { g.translate(0, -lift * 1.6 * rise * u); g.scale(1 + lift * 0.28 * Math.sqrt(rise), 1 + lift * 0.28 * Math.sqrt(rise)); }
  g.save();
  const strip = (x0, y0, x1, y1, w, color) => P.layer(g, u, () => {
    const a = Math.atan2(y1 - y0, x1 - x0), dx = Math.sin(a) * w / 2, dy = -Math.cos(a) * w / 2;
    g.moveTo((x0 + dx) * u, (y0 + dy) * u); g.lineTo((x1 + dx) * u, (y1 + dy) * u); g.lineTo((x1 - dx) * u, (y1 - dy) * u); g.lineTo((x0 - dx) * u, (y0 - dy) * u); g.closePath();
  }, 'base', color, 0.5);
  const blob = (x, y, rx, ry, color, kind = 'accent', lf = 0.3) => P.layer(g, u, () => g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7), kind, color, lf);
  const kit = { strip, blob, shade, k, INK, POLE, NAVY };
  if (info.down && info.act && F.fallen(g, u, info, kit)) { g.restore(); return; }
  const f = info.fall, look = !f ? 'today' : FALLEN.look === 'speed' ? (f.hard ? 'yard' : 'sit') : FALLEN.look;
  const standing = info.down && look !== 'today' && info.getup === 'steps' && info.p > 0.55;
  if (info.down && look !== 'today' && !standing) { fallen(look); g.restore(); return; }
  if (info.down && look === 'today') {
    // on the snow: skis crossed, poles flung
    strip(-3.2, -2.2, 2.6, 2.6, 0.75, INK); strip(3.0, -2.4, -1.6, 3.0, 0.75, INK);
    strip(-4.2, 1.2, -1.4, 3.6, 0.3, POLE); strip(3.6, 0.6, 4.6, 3.4, 0.3, POLE);
    g.rotate(1.1);
    blob(0, 0, 1.9, 1.5, k.jacket, 'base', 0.6);
    blob(0, 0.6, 1.0, 1.0, k.helmet, 'accent', 0.4);
    g.restore();
    return;
  }
  if (standing) {
    // up again, stepping sideways across: skis square to the hill, one foot then the other
    const q = (info.p - 0.55) / 0.45, step = Math.sin(q * Math.PI * 6) * 0.35;
    for (const [x, d] of [[-1.1, step], [1.1, -step]]) { strip(x, -3.3 + d, x, 3.9 + d, 0.7, INK); blob(x, 4.1 + d, 0.36, 0.42, INK, 'base', 0.5); }
    for (const sd of [-1, 1]) strip(sd * 1.9, 1.3, sd * 2.8, 3.0, 0.28, POLE);
    blob(0, -0.2, 1.4, 1.1, shade(k.jacket, 0.7), 'base', 0.4);
    blob(0, 0.4, 2.15, 1.25, k.jacket, 'base', 0.6);
    blob(-1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55)); blob(1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55));
    blob(0, 0.7, 0.95, 0.95, k.helmet, 'accent', 0.4);
    g.restore();
    return;
  }
  if (info.stumble) {
    // a graze: a quick wobble away from the tree, settling in under half a second
    const a = info.time - info.stumble.at;
    if (a >= 0 && a < 0.45) g.rotate(Math.sin(a * 28) * 0.22 * (1 - a / 0.45) * info.stumble.side);
  }
  const s = info.st || mine;
  const plant = k.plant && s.plant && info.time - s.plant.at < PLANT ? s.plant : null;
  const inside = s.side || 0;
  if (k.style === 'today') {
    g.rotate(head);
    for (const x of [-0.9, 0.9]) { strip(x, -3.1, x, 4.0, 0.75, INK); blob(x, -3.2, 0.38, 0.5, INK, 'base', 0.5); }
    strip(-2.3, -0.4, -3.0, -3.2, 0.3, POLE); strip(2.3, -0.4, 3.0, -3.2, 0.3, POLE);
    blob(0, 0, 1.9, 1.5, k.jacket, 'base', 0.6);
    blob(0, 1.0, 1.7, 0.5, shade(k.jacket, 0.75), 'accent', 0.2);
    blob(0, 0.6, 1.0, 1.0, k.helmet, 'accent', 0.4);
    P.layer(g, u, () => g.rect(-1.0 * u, 0.45 * u, 2.0 * u, 0.32 * u), 'accent', NAVY, 0.15);
    g.restore();
    return;
  }
  const body = -head * k.counter;            // the upper body turned back toward the fall line
  const shift = -inside * k.lean;            // and moved to the inside of the turn
  // 'auto' carves, and blends into the tuck running straight and fast (s.mix 0 to 1)
  const poses = k.style !== 'auto' ? [[k.style, 1]] : s.mix <= 0 ? [['carver', 1]] : s.mix >= 1 ? [['racer', 1]] : [['carver', 1 - s.mix], ['racer', s.mix]];
  F.pre(g, info.act);
  for (const [style, alpha] of poses) pose(style, alpha);
  if (info.act) {
    // the comedy's arms, hats and snow, over the pose (turned with the skis and body)
    g.save(); g.rotate(head); g.rotate(body); g.translate(shift * u, 0);
    F.over(g, u, info.act, kit, 0.7 + 1.5 * (k.style === 'racer' ? 1 : k.style === 'auto' ? s.mix : 0));
    g.restore();
  }
  g.restore();
  function fallen(look) {
    const side = Math.sign(f.dx || f.vx) || 1, p = info.p || 0, back = info.back || { x: 0, y: 0 };
    if (look === 'yard') {
      // skis and poles where they came off, back up the slide; gathered in while getting up
      const keep = 1 - ease(Math.min(1, p / 0.55));
      [[0.15, 'ski', 0.9], [0.4, 'pole', -0.5], [0.65, 'ski', 2.2], [0.9, 'pole', 1.4]].forEach(([at, what, a], i) => {
        const x = back.x * at * keep + (i % 2 ? -1.4 : 1.4) * (1 - keep), y = back.y * at * keep, c = Math.cos(a) / 2, sn = Math.sin(a) / 2;
        const L = what === 'ski' ? 7.2 : 5.2;
        strip(x - c * L, y - sn * L, x + c * L, y + sn * L, what === 'ski' ? 0.7 : 0.28, what === 'ski' ? INK : POLE);
      });
      // face down, head first down the hill, arms out
      g.rotate(-side * 0.35);
      strip(-0.6, -1.0, -1.1, -3.0, 0.75, shade(k.jacket, 0.45)); strip(0.6, -1.0, 1.2, -2.8, 0.75, shade(k.jacket, 0.45));
      strip(-1.2, 0.5, -3.0, 1.4, 0.6, k.jacket); strip(1.2, 0.5, 2.9, 0.9, 0.6, k.jacket);
      blob(0, 0, 1.6, 1.9, k.jacket, 'base', 0.4);
      blob(0, 2.0, 0.95, 0.95, k.helmet, 'accent', 0.3);
      return;
    }
    // sat back in the snow: skis across the hill, tips the way they slid, a pole stuck beside
    for (const y of [1.0, 1.9]) { strip(-3.4 * side, y, 3.4 * side, y + 0.2, 0.7, INK); blob(3.6 * side, y + 0.2, 0.42, 0.36, INK, 'base', 0.4); }
    strip(-2.4 * side, -0.4, -3.6 * side, 1.8, 0.28, POLE);
    blob(2.6 * side, -0.8, 0.3, 0.3, POLE, 'base', 0.8);
    blob(0, -0.2, 1.8, 1.3, k.jacket, 'base', 0.4);
    blob(-1.7 * side, 0.2, 0.45, 0.45, shade(k.jacket, 0.55));
    blob(0, -1.5, 0.95, 0.95, k.helmet, 'accent', 0.3);
  }
  function pose(style, alpha) {
    // Skis first, turned all the way with the heading, tips (turned up) down the hill.
    g.save(); g.globalAlpha *= alpha;
    g.rotate(head);
    if (style === 'racer') {
      // A low tuck: long skis close together, poles tucked back under the arms, the body a
      // compact oval with the helmet out in front, two white race-suit stripes down the back.
      for (const x of [-0.7, 0.7]) { strip(x, -3.8, x, 4.4, 0.7, INK); blob(x, 4.6, 0.36, 0.42, INK, 'base', 0.5); }
      g.rotate(body);
      if (plant) strip(plant.side * 1.2, 1.6, plant.side * 2.4, 4.0, 0.28, POLE);
      strip(-1.0, 1.9, -1.7, -3.6, 0.28, POLE); strip(1.0, 1.9, 1.7, -3.6, 0.28, POLE);
      g.translate(shift * u, 0);
      blob(0, 0.1, 1.5, 2.1, k.jacket, 'base', 0.6);
      for (const x of [-0.75, 0.55]) P.layer(g, u, () => g.rect(x * u, -1.5 * u, 0.2 * u, 2.9 * u), 'accent', '#f3f1ea', 0.1);
      blob(-1.0, 2.0, 0.42, 0.42, shade(k.jacket, 0.6)); blob(1.0, 2.0, 0.42, 0.42, shade(k.jacket, 0.6));
      blob(0, 2.2, 0.95, 0.95, k.helmet, 'accent', 0.4);
      P.layer(g, u, () => g.rect(-0.95 * u, 2.45 * u, 1.9 * u, 0.3 * u), 'accent', NAVY, 0.12);
    } else {
      // Upright and carving: skis a little apart, the inside one a little ahead; shoulders
      // square to the hill, hands forward, poles trailing until one plants at a turn.
      const lead = inside * 0.5;
      strip(-1.1, -3.3 + (inside < 0 ? lead * -1 : 0), -1.1, 3.9 + (inside < 0 ? -lead : 0), 0.7, INK);
      strip(1.1, -3.3 + (inside > 0 ? lead : 0), 1.1, 3.9 + (inside > 0 ? lead : 0), 0.7, INK);
      blob(-1.1, 4.1 + (inside < 0 ? -lead : 0), 0.36, 0.42, INK, 'base', 0.5); blob(1.1, 4.1 + (inside > 0 ? lead : 0), 0.36, 0.42, INK, 'base', 0.5);
      g.rotate(body);
      g.translate(shift * u, 0);
      for (const sd of [-1, 1]) {
        if (plant && plant.side === sd) {
          strip(sd * 1.9, 1.3, sd * 2.5, 3.9, 0.28, POLE);
          blob(sd * 2.5, 4.0, 0.45, 0.3, '#ffffff', 'accent', 0);
        } else strip(sd * 1.9, 1.3, sd * 3.1, -2.6, 0.28, POLE);
      }
      blob(0, -0.2, 1.4, 1.1, shade(k.jacket, 0.7), 'base', 0.4);        // hips, a shade darker
      blob(0, 0.4, 2.15, 1.25, k.jacket, 'base', 0.6);                      // shoulders
      blob(-1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55)); blob(1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55));
      blob(0, 0.7, 0.95, 0.95, k.helmet, 'accent', 0.4);
      P.layer(g, u, () => g.rect(-0.95 * u, 1.0 * u, 1.9 * u, 0.3 * u), 'accent', NAVY, 0.12);
    }
    g.restore();
  }
}
