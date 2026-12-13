// Slalom's skier in three-quarter view (Jack, 2026-12-12: the face-plant seen from straight
// above was "shapes I could follow but couldn't name"). Like most top-down games draw people:
// the hill is seen from above, but the skier is tilted toward you, so you see a face, arms and
// legs. Skiing down the screen, they face you. Up the screen is up in the air, so legs kicking
// in the air point up the screen and read as legs.
// Picked by SKIER.view = 'tilt' (slalomskier.js); 'top' is the skier from straight above.
// Units are the skier's own (as drawSkier); the feet stand a little below the run's point.
// Nothing here knows the rules.

import * as P from './slalompaper.js';
import { hash } from './slalomfun.js';

const INK = '#1c1917', POLE = '#675d4f', NAVY = '#213a5c', SKIN = '#e8c29d', PANTS = '#3e5878', LENS = '#4f86ad';
const SHD = 'rgba(96,120,150,.32)', RIM = 'rgba(110,132,160,.75)';
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const VIEW = { skier: 'top' };   // 'tilt': three-quarter view; 'top' as before
export const setView = o => Object.assign(VIEW, o);
const FEET = 1.4;        // where the boots stand, below the run's point

export function drawTilted(g, u, info, k) {
  const L = (make, color, lift = 0.4, kind = 'base') => P.layer(g, u, make, kind, color, lift);
  const seg = (x0, y0, x1, y1, w, color, lift = 0.3) => L(() => {
    const a = Math.atan2(y1 - y0, x1 - x0), dx = Math.sin(a) * w / 2, dy = -Math.cos(a) * w / 2;
    g.moveTo((x0 + dx) * u, (y0 + dy) * u); g.lineTo((x1 + dx) * u, (y1 + dy) * u); g.lineTo((x1 - dx) * u, (y1 - dy) * u); g.lineTo((x0 - dx) * u, (y0 - dy) * u); g.closePath();
  }, color, lift);
  const limb = (x0, y0, x1, y1, w, color, lift = 0.3) => { seg(x0, y0, x1, y1, w, color, lift); dot(x1, y1, w / 2, color, lift); };
  const dot = (x, y, r, color, lift = 0.3) => L(() => g.arc(x * u, y * u, r * u, 0, 7), color, lift);
  const oval = (x, y, rx, ry, color, lift = 0.4, rot = 0) => L(() => g.ellipse(x * u, y * u, rx * u, ry * u, rot, 0, 7), color, lift);
  const snow = (x, y, rx, ry, lift = 0.4) => {
    oval(x, y, rx, ry, '#ffffff', lift);
    g.strokeStyle = RIM; g.lineWidth = Math.max(1, 0.13 * u); g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.stroke();
  };
  const ground = (x, y, rx, ry) => { g.fillStyle = SHD; g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.fill(); };
  const T = info.time || 0, st = info.st || {};
  const ski = (bx, by, ang, len = 3.6, back = 1.0) => {
    // a ski under a boot, pointing along ang (0 = straight down the screen, toward you)
    const sx = Math.sin(ang), sy = Math.cos(ang) * 0.55;   // lying on the snow, pointing toward you: foreshortened
    seg(bx - sx * back, by - sy * back, bx + sx * len, by + sy * len, 0.8, INK, 0.25);
    seg(bx - sx * back, by - sy * back, bx + sx * len, by + sy * len, 0.22, '#5a534c', 0);
    dot(bx + sx * (len + 0.1), by + sy * (len + 0.1), 0.42, INK, 0.25);
  };
  const head = (x, y, o = {}) => {
    // helmet over the top, a face, goggles across; a face full of snow if o.snow
    dot(x, y, 1.05, SKIN, 0.4);
    L(() => { g.arc(x * u, y * u, 1.1 * u, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); }, k.helmet, 0.5, 'accent');
    L(() => g.roundRect((x - 0.95) * u, (y - 0.25) * u, 1.9 * u, 0.62 * u, 0.3 * u), NAVY, 0.2, 'accent');
    L(() => g.roundRect((x - 0.8) * u, (y - 0.15) * u, 1.6 * u, 0.42 * u, 0.2 * u), LENS, 0.05, 'accent');
    if (o.mouth) { g.strokeStyle = INK; g.lineWidth = Math.max(1, 0.12 * u); g.beginPath(); g.arc(x * u, (y + 0.55) * u, 0.3 * u, o.mouth > 0 ? 0.2 : Math.PI + 0.2, o.mouth > 0 ? Math.PI - 0.2 : -0.2); g.stroke(); }
    if (o.snow > 0.02) {
      const s = o.snow;
      snow(x, y + 0.2, 1.15 * s + 0.1, 1.05 * s + 0.1, 0.5);
      snow(x + 0.2, y - 1.0 * s, 0.75 * s, 0.55 * s, 0.7);
      if (s > 0.5) { g.fillStyle = INK; for (const sd of [-1, 1]) { g.beginPath(); g.arc((x + sd * 0.35) * u, (y + 0.05) * u, 0.1 * u, 0, 7); g.fill(); } }
    }
  };

  // an upright skier: c crouch (0 standing, 1 tuck), lean (radians, into the turn),
  // ang the skis' heading, arms 'poles' | 'flail' | 'shake', step 0..1 side-stepping
  function upright(o) {
    const c = o.c || 0, ang = o.ang || 0, by = FEET;
    ground(0.5, by + 0.4, 2.8, 0.9);
    const st2 = o.step != null ? Math.sin(o.step * Math.PI * 6) * 0.4 : 0;
    // skis first (behind the legs), boots on them
    ski(-0.85, by - st2, ang); ski(0.85, by + st2, ang);
    g.save(); g.translate(0, by * u); g.rotate(o.lean || 0); g.translate(0, -by * u);
    const hipY = -2.2 + c * 1.1, kneeY = -0.5 + c * 0.25, kx = 0.95 + c * 0.25;
    // legs: hip to knee to boot, knees bent more in a tuck
    for (const sd of [-1, 1]) { limb(sd * 0.55, hipY, sd * kx, kneeY, 0.78, PANTS); limb(sd * kx, kneeY, sd * 0.85, by - 0.2 + (sd < 0 ? -st2 : st2), 0.72, PANTS); dot(sd * 0.85, by - 0.1 + (sd < 0 ? -st2 : st2), 0.42, INK, 0.2); }
    const top = hipY - 2.9 + c * 0.6, ty = (hipY + top) / 2;
    g.save(); g.translate(0, hipY * u); g.rotate(o.shake || 0); g.translate(0, -hipY * u);
    // poles behind the arms
    const arms = o.arms || 'poles';
    const plant = o.plant;
    const hands = arms === 'flail' ? [[-1, -2.6 + Math.sin(T * 16) * 1.2 - 1.2], [1, -2.6 - Math.sin(T * 16) * 1.2 - 1.2]].map(([sd, y]) => [sd, sd * 2.9, top + y + 2])
      : [[-1, -1.75 - c * 0.2, hipY - 0.1], [1, 1.75 + c * 0.2, hipY - 0.1]];
    if (arms !== 'flail' && arms !== 'shake') for (const [sd, hx, hy] of hands) {
      const tip = plant === sd ? [sd * 1.6, by + 2.2] : [sd * 2.6, by + 0.9 - c * 0.5];
      seg(hx, hy, tip[0], tip[1], 0.24, POLE, 0.2);
      dot(tip[0], tip[1], 0.22, POLE, 0.1);
    }
    // body
    oval(0, ty, 1.5, (hipY - top) / 2 + 0.25, k.jacket, 0.6);
    L(() => g.rect(-0.08 * u, (top + 0.4) * u, 0.16 * u, (hipY - top - 0.5) * u), shade(k.jacket, 0.65), 0.05, 'accent');
    // arms over the body
    for (const [sd, hx, hy] of hands) {
      const sx = sd * 1.25, sy = top + 0.55;
      limb(sx, sy, hx, hy, 0.62, k.jacket, 0.5);
      dot(hx, hy, 0.36, shade(k.jacket, 0.5), 0.5);
    }
    head(0, top - 0.85 + c * 0.25, { snow: o.snow || 0, mouth: o.mouth });
    g.restore();
    g.restore();
  }

  const f = info.fall, act = info.act || {};
  const lift = info.lift || 0, rise = info.rise || 1;
  if (info.down && f) {
    const e = T - f.at, sliding = e < f.t, p = info.p || 0;
    if (act.gag === '1b') return facePlant(e, sliding, p);
    // a plain fall: sat in the snow, skis out in front, then up and stepping across
    if (p > 0.55) { upright({ step: (p - 0.55) / 0.45 }); return; }
    ground(0.4, 1.0, 3.0, 1.0);
    const side = Math.sign(f.dx || f.vx) || 1;
    ski(-0.9, 0.9, side * 0.9, 4.0, 1.2); ski(0.9, 1.3, side * 0.7, 4.0, 1.2);
    for (const sd of [-1, 1]) limb(sd * 0.5, -0.3, sd * 0.9, 1.0, 0.75, PANTS);
    oval(0, -1.2, 1.5, 1.4, k.jacket, 0.4);
    for (const sd of [-1, 1]) limb(sd * 1.2, -1.8, sd * 2.2, -0.2, 0.6, k.jacket, 0.4);
    head(0, -3.0, { mouth: -1 });
    return;
  }
  // skiing: a shadow on the snow, the skier lifted off it in the air
  if (lift) { ground(0.5 + lift * 1.6 * rise, FEET + 0.4 + lift * 1.2 * rise, 2.6, 0.8); g.translate(0, -lift * 2.2 * rise * u); }
  const ang = clamp(Math.atan2(info.vx || 0, Math.max(20, info.speed || 0)), -1.1, 1.1);
  const lean = clamp((st.pull || 0) / 320, -0.32, 0.32) * (k.lean != null ? 0.6 + k.lean : 1);
  const wob = info.stumble && T - info.stumble.at < 0.5 ? Math.sin((T - info.stumble.at) * 28) * 0.25 * (1 - (T - info.stumble.at) / 0.5) * (info.stumble.side || 1) : 0;
  const plant = k.plant && st.plant && T - st.plant.at < 0.32 ? st.plant.side : 0;
  upright({ c: st.mix || 0, ang, lean: lean + wob, plant, arms: wob ? 'flail' : 'poles' });

  // The face-plant: pitch toward you, head into the snow, legs and skis kicking up in the air,
  // head pulled out with a face full of snow, up, shake it off like a wet dog.
  function facePlant(e, sliding, p) {
    const PITCH = 0.18;
    const back = info.back || { x: 0, y: 0 };
    if (e < PITCH) {
      // tipping over the ski tips: the body swings down toward you, arms thrown out
      const q = e / PITCH;
      g.save(); g.translate(0, FEET * u); g.scale(1 + 0.15 * q, 1 - 1.7 * q * q); g.translate(0, -FEET * u);
      upright({ arms: 'flail', mouth: -1 });
      g.restore();
      return;
    }
    if (p < 0.42) {
      // upside down: head in the snow at the bottom, legs up the screen, skis scissoring
      const legs = p < 0.3 ? 1 : 1 - (p - 0.3) / 0.12;
      const kick = sliding ? 0.3 * Math.sin(T * 9) : Math.sin(T * 15);
      const hy = 2.4;                                   // the head, in the snow
      ground(0, hy + 0.3, 3.2, 1.2);
      if (sliding) { const k2 = 1 - Math.min(1, (e - PITCH) / Math.max(0.1, f.t - PITCH)); snow(0, hy + 1.2, 2.4 + k2, 0.9 + 0.4 * k2, 0.3); }
      // poles flung on the snow
      seg(-3.6, 0.6, -1.2, 2.8, 0.24, POLE, 0.1); seg(2.2, -0.2, 3.9, 2.6, 0.24, POLE, 0.1);
      // the body, head down
      oval(0, hy - 2.0, 1.45, 1.7, k.jacket, 0.5);
      // arms flapping out to the sides
      for (const sd of [-1, 1]) { const fl = Math.sin(T * 13 + sd) * 0.9; limb(sd * 1.2, hy - 1.2, sd * 2.9, hy - 1.6 - fl, 0.6, k.jacket, 0.5); dot(sd * 2.9, hy - 1.6 - fl, 0.36, shade(k.jacket, 0.5), 0.5); }
      // legs up in the air, kicking; skis on the boots, crossing
      const hip = hy - 3.6, up = 3.6 * legs + 0.6;
      for (const sd of [-1, 1]) {
        const kx = sd * (0.9 + 0.5 * kick * sd), bx = sd * (0.8 + 0.9 * kick * sd), ky = hip - up * 0.5, byy = hip - up;
        // their shadows on the snow, off to the side and lower (they are up in the air)
        g.strokeStyle = SHD; g.lineWidth = 0.7 * u; g.lineCap = 'round';
        g.beginPath(); g.moveTo((sd * 0.5 + 1.2) * u, (hip + 2.4) * u); g.lineTo((bx + 1.2 + up * 0.5) * u, (byy + 2.4 + up * 0.8) * u); g.stroke();
        limb(sd * 0.5, hip, kx, ky, 0.78, PANTS, 0.5); limb(kx, ky, bx, byy, 0.72, PANTS, 0.7);
        dot(bx, byy, 0.42, INK, 0.7);
        const sa = sd * (0.55 + 0.35 * kick * sd), len = 3.4;
        seg(bx - Math.cos(sa) * 1.2 * sd, byy + Math.sin(sa) * 1.2 * sd, bx + Math.cos(sa) * len * sd, byy - Math.sin(sa) * len * sd, 0.62, INK, 0.9);
      }
      // the head in the snow, and the burst where it went in
      snow(0, hy, 1.7, 1.05, 0.4);
      const a = T - (f.at + PITCH);
      if (a < 0.7) for (let i = 0; i < 10; i++) {
        const ang = (i % 2 ? 0 : Math.PI) + (hash(i * 31 + 7) - 0.5) * 1.4, v = 8 * (0.5 + hash(i * 13 + 3)), up0 = 3 + 3 * hash(i * 7 + 1);
        const r = 0.25 + 0.3 * hash(i * 5 + 2), x = back.x + Math.cos(ang) * v * a, gy = back.y + hy + Math.sin(ang) * v * a * 0.5, h = Math.max(0, up0 * a - 16 * a * a);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, a - 0.5) / 0.4);
        g.fillStyle = SHD; g.beginPath(); g.arc(x * u, gy * u, r * u, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x * u, (gy - h) * u, r * u, 0, 7); g.fill();
        g.strokeStyle = RIM; g.lineWidth = Math.max(0.8, 0.1 * u); g.stroke();
      }
      g.globalAlpha = 1;
      return;
    }
    // up again, a face full of snow; a shake like a wet dog flings it off
    const q = (p - 0.42) / 0.58, shaking = q > 0.1 && q < 0.6;
    const left = q < 0.1 ? 1 : shaking ? 1 - (q - 0.1) / 0.5 : 0;
    upright({ step: q, snow: left, shake: shaking ? Math.sin(q * 70) * 0.22 * (1 - q) : 0, arms: 'poles', mouth: q > 0.65 ? 1 : 0 });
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
