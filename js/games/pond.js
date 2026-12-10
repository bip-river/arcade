// The pond behind Klondike: three koi under the cards, ripples that spread from
// each move, and one koi that comes up when a card goes home. It holds still for
// reduced motion.
//
// A small game of its own (Jack, 2026-12-08: "essentially, this is like a mini game in
// klondike"): a tap on open water makes a ripple and now and then drops food (a small
// handful each deal), which floats a moment and then sinks; koi startle at a splash close
// by, come to look at one further off, and swim up to eat food, floating or sinking. Tapped
// too hard, a koi dies and rolls belly up: three quick taps on it, or, where the device can
// feel pressure (an App Store build, a pen), three hard presses. Dead koi come back one at a
// time every few minutes, and all at once on a win, a reload, or a new deal. A lost game
// kills them all, one of five ways; a won game is one of five scenes.
//
// Jack's ideas list, all here: a koi shows Hint (it swims under the card to move, facing
// where it goes); koi grow with what they eat; they learn where you tap and keep near it;
// a long pause brings rain; a win streak of three or more brings blossom petals; a koi
// follows a card you carry. And the hidden ones: tap the moon's reflection (at night)
// seven times for a ghost koi; every 52nd pellet eaten brings a golden koi; draw a circle
// on the water and the koi swim it; now and then a turtle comes up for a look; press and
// hold a koi for its name and age; a dragonfly lands on the king of hearts if it lies
// untouched a minute.
//
// In depth (Jack, 2026-12-08: "Respect 3D positions and movements for all objects and also
// collateral effects"): each koi swims at a depth, by what it is doing; deep, it is seen
// small, soft and tinted through the water, its shadow close under it on the bottom; just
// under the surface it is sharp, leaves a wake, and bumps the lily pads, which a deep koi
// passes under. The surface is one: every ring, wake and splash spreads through it, and
// it carries and rocks what floats (pads, food, petals, flowers, lanterns, a dead koi) and
// breaks up the moon's light, as does a koi passing just under it. Startled at the surface,
// a koi slaps the water with its tail and dives; it gulps food at the surface; deep down it
// breathes out bubbles. The ghost and golden koi belong to the deal they came in.
//
// A koi is drawn fresh each frame from the path its head has swum: the body
// follows that path, so it bends through turns, and a swimming wave runs down it
// that grows with speed. Most of the time a koi rests, sculling its fins; now and
// then it swims slowly to another spot in open water.

import { el, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { DEFS, TURTLE, PETAL, LOTUS, LANTERN, MOON, PAD } from './pondart.js';
import { extend } from './pondplay.js';
import { PondWater, STYLE } from './pondwater.js';
import { extend as lifeExtend } from './pondlife.js';

const NS = 'http://www.w3.org/2000/svg';
const SEG = 22;            // points along one side of the body
// How far a body may bend, nose to tail: a koi turns into a soft C, never a fold
// (Jack, 2026-12-08: "sometimes they ... fold in on themselves").
const BEND = 1.9, STEP_BEND = BEND / SEG;
const TAU = Math.PI * 2;
const f1 = v => v.toFixed(1);
// Rings by kind: how far (px), how long (s), how strong, how thick, and a second ring behind.
// `amp`: how hard it moves the water (and so everything floating on it).
const RINGS = {
  '': { r: 62, life: 2.8, o: 0.75, w: 1.3, twin: true, amp: 0.9 },
  faint: { r: 70, life: 3.4, o: 0.4, w: 1.1, twin: true, amp: 0.35 },
  win: { r: 190, life: 4.6, o: 0.85, w: 1.8, twin: true, amp: 1.6 },
  lift: { r: 46, life: 1.6, o: 0.55, w: 1.1, twin: false, amp: 0.55 },
  trace: { r: 26, life: 2.0, o: 0.55, w: 1, twin: false, amp: 0.25 },
  rain: { r: 17, life: 1.4, o: 0.6, w: 0.9, twin: false, amp: 0.2 },
  surface: { r: 90, life: 3.2, o: 0.8, w: 1.5, twin: true, amp: 1.2 },
  wake: { r: 24, life: 1.7, o: 0.32, w: 0.8, twin: false, amp: 0.22 },
};
// Depth: 0 is just under the surface, 1 the bottom of the pond. Where a koi goes, by what
// it is doing (a range, or a number).
const DEPTH = { rest: [0.35, 0.85], swim: [0.25, 0.75], visit: 0.14, follow: 0.16, circle: 0.12, leave: 0.35, flee: 0.92 };
// Lily pads, where the painting of the water had them (tools/pond/make.mjs draws the water
// at 780 by 1700 and the board shows it "cover", from the bottom): x, y, radius, turn,
// a flower, a bud.
const PADS = [[620, 1090, 72, 20, true, false], [130, 1180, 54, 200, false, true], [670, 1480, 62, 120, false, false],
  [330, 1630, 48, 290, true, false], [95, 880, 40, 60, false, false], [470, 1360, 30, 170, false, false]];
const SQ = 0.58;                        // how flat a circle on the water looks, seen at a slant
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const svg = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

// Half-width of the body along its length, as a share of the length (0 = nose).
// A koi from above is a long torpedo: a rounded snout, widest at the shoulders (about a
// quarter of its length across), a long taper to a slim tail root.
const halfWidth = t => t < 0.3
  ? 0.012 + 0.058 * Math.sin(Math.min(1, t / 0.3) * Math.PI / 2) ** 0.62
  : 0.017 + 0.053 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - 0.3) / 0.66))) ** 0.95;

// Three kinds of koi: where their colour sits along the body (share of length,
// size, which colour). Colours come from css/pond.css so day and night differ.
const KINDS = {
  // marks: [share of length, across (share of half-width), half-length, half-width, colour]
  // kohaku (Hana): red over white, a cap on the head and a broken red back
  kohaku: { len: 66, name: 'Hana', marks: [[0.12, 0, 0.075, 0.055, 'r'], [0.31, 0.22, 0.11, 0.06, 'r'], [0.36, -0.28, 0.07, 0.05, 'r'],
    [0.5, 0.05, 0.12, 0.07, 'r'], [0.6, -0.35, 0.05, 0.035, 'r'], [0.73, 0.12, 0.07, 0.04, 'r']] },
  // tancho (Yuki): pure white, one red crown on the head
  tancho: { len: 54, name: 'Yuki', marks: [[0.115, 0, 0.06, 0.058, 'r']] },
  // ogon (Kin): one metal colour all over; the marks are its shine
  ogon:   { len: 44, name: 'Kin', marks: [[0.22, 0, 0.16, 0.05, 'p'], [0.5, 0.1, 0.14, 0.04, 'p']] },
  // visitors: they cannot be hurt, and do not stay
  ghost:  { len: 58, name: 'Tsuki', marks: [] },
  // fry (Jack's easter egg 6), and the koi they grow into: Sora (shusui, blue-grey, red
  // along the sides) and Kumo (chagoi, tea-brown, friendly)
  fry: { len: 10, name: 'Fry', marks: [] },
  shusui: { len: 56, name: 'Sora', marks: [[0.3, 0.75, 0.16, 0.035, 'r'], [0.3, -0.75, 0.16, 0.035, 'r'], [0.55, 0.7, 0.12, 0.03, 'r'], [0.55, -0.7, 0.12, 0.03, 'r']] },
  chagoi: { len: 60, name: 'Kumo', marks: [] },
  golden: { len: 62, name: 'Taiyo', marks: [[0.22, 0, 0.18, 0.055, 'p'], [0.52, 0.1, 0.15, 0.045, 'p']] },
};
const HOME = ['kohaku', 'tancho', 'ogon'];
// with any koi grown from fry, kept between visits
// those that have died of old age are gone for good (pondlife.js)
const homeKinds = () => HOME.concat(store.get('pond:extra', [])).filter(k => KINDS[k] && !store.get('pond:gone', []).includes(k));
const WINS = ['circle', 'leap', 'lotus', 'lanterns', 'spiral'];
const LOSSES = ['still', 'ink', 'rain', 'slow', 'fog'];
const KING_OF_HEARTS = 50;                 // (13 - 1) * 4 + hearts

let uid = 0;

// How the koi move (Jack, 2026-12-10: "sometimes their movements and behaviors appear glitchy
// and otherwise unrefined"). `fix`: the repairs (no head snapping back as it stops, no gliding
// on out of the water at rest, no sticking behind another koi, no head shake as it steers
// round one, no swim given up the moment it starts, no being pushed sideways fast).
// `natural`: it kicks and glides (a few beats of the tail, then a coast, the tail nearly
// still), each at its own pace; a pectoral fin opens on the inside of a turn, both as it
// brakes. Both can be switched off, to compare in the preview.
// (feed: Jack, 2026-12-10, "the koi and fry feeding/eating animation needs refinement", his
// picks a to e: food taken at the lips, a real approach, suction at the surface, fry that eat
// like fry, no circling a pellet)
export const MOTION = { fix: true, natural: true, feed: true };
const clampTo = (v, m) => Math.max(-m, Math.min(m, v));

class Koi {
  constructor(pond, kind, x, y, visitor = false) {
    this.pond = pond;
    this.kind = kind;
    this.breed = KINDS[kind].breed || kind;      // a koi hatched in the pond looks like its breed
    this.visitor = visitor;
    this.base = this.L = KINDS[kind].len;
    this.x = x; this.y = y;
    this.h = rand(0, TAU);
    this.v = 0;
    this.phase = rand(0, TAU);
    this.fin = rand(0, TAU);
    this.seed = rand(0, 100);
    this.gait = rand(0.85, 1.2); this.push = 0; this.lean = 0; this.brake = 0; this.kickT = 0; this.kickOn = false; this.legT = 0;
    this.mode = 'rest';
    this.wait = rand(2, 9);
    this.z = this.zWant = rand(0.3, 0.8);   // depth: 0 just under the surface, 1 the bottom
    this.fade = 1;
    this.target = null;
    this.pokes = [];
    this.trail = [];
    for (let i = 0; i <= 12; i++) this.trail.push([x - Math.cos(this.h) * i * this.L / 10, y - Math.sin(this.h) * i * this.L / 10]);
    this.build();
  }

  build() {
    const id = 'koi' + (++uid);
    const S = (cls, tag = 'path', at = {}) => svg(tag, { class: cls, ...at });
    this.g = svg('g', { class: 'koi koi-' + this.kind + (this.breed !== this.kind ? ' koi-' + this.breed : '') + (this.visitor ? ' visitor' : '') });
    // seen through the water: the deeper it swims, the smaller, softer and more the colour
    // of the water it looks. Its own filter, so each koi can be at its own depth.
    this.d = svg('g');
    this.fx = svg('filter', { id: id + 'd', x: '-15%', y: '-15%', width: '130%', height: '130%', 'color-interpolation-filters': 'sRGB' });
    this.blur = svg('feGaussianBlur', { stdDeviation: 0 });
    this.tint = svg('feColorMatrix', { type: 'matrix' });
    this.fx.append(this.blur, this.tint);
    this.fxId = `url(#${id}d)`;
    // and its shadow on the bottom of the pond: close under it when it swims deep, further
    // off and fainter when it comes up
    this.shadow = svg('path', { class: 'koi-shadow' });
    this.clip = svg('clipPath', { id });
    this.clipPath = svg('path');
    this.clip.append(this.clipPath);
    // fins: a translucent web with its rays, each in its own small drawing, placed per frame
    const fin = (shape, rays) => { const g = svg('g'); g.append(S('koi-fin', 'path', { d: shape }), S('koi-ray', 'path', { d: rays })); return g; };
    const PEC = 'M0 0C7-7 21-19 38-25 47-28 54-25 53-18 51-10 41-3 27 2 17 5 6 5 0 3Z';
    const PEC_RAYS = 'M2 1 38-24M2 1 46-22M2 1 51-17M2 1 50-11M2 1 42-4M2 1 29 1';
    this.tail = fin('M0-4C10-9 24-20 44-32 58-41 74-43 80-37 84-31 77-24 70-18 62-10 58-5 57 0 58 5 62 10 70 18 77 24 84 31 80 37 74 43 58 41 44 32 24 20 10 9 0 4Z',
      'M1 0 60-38M1 0 72-34M1 0 70-22M1 0 62-11M1 0 58 0M1 0 62 11M1 0 70 22M1 0 72 34M1 0 60 38');
    this.tail.setAttribute('class', 'koi-tail');
    this.finL = fin(PEC, PEC_RAYS); this.finR = fin(PEC, PEC_RAYS);
    // pelvic fins: a smaller, more pointed pair on the belly, further back
    const PEL = 'M0 0C6-5 15-12 28-16 34-17 37-14 34-10 27-4 15 1 0 3Z';
    const PEL_RAYS = 'M2 1 28-15M2 1 34-14M2 1 33-9M2 1 24-3';
    this.pelL = fin(PEL, PEL_RAYS); this.pelR = fin(PEL, PEL_RAYS);
    // the anal fin: one, on the belly's midline behind the vent; seen from above it shows
    // only as it swings out past the body with each beat of the tail
    this.anal = S('koi-anal');
    this.body = S('koi-body');
    this.marks = svg('g', { class: 'koi-marks', 'clip-path': `url(#${id})` });
    this.dots = KINDS[this.kind].marks.map(m => { const e = svg('ellipse', { fill: `url(#pond-${m[4]})` }); this.marks.append(e); return e; });
    // light and shade, inside the body: a darker rim makes it round, a soft light runs
    // down the back, and fine scales catch it
    this.inner = svg('g', { 'clip-path': `url(#${id})` });
    this.scales = S('koi-scales');
    this.shade = S('koi-shade');
    this.sheenW = S('koi-sheen wide'); this.sheen = S('koi-sheen');
    this.inner.append(this.scales, this.shade, this.sheenW, this.sheen);
    this.dorsal = S('koi-dorsal');
    this.edge = S('koi-edge');
    // the head: eyes set at the sides, two nostrils, a mouth and its barbels
    this.eyes = [0, 1].map(() => { const g = svg('g'); g.append(S('koi-eye', 'circle'), S('koi-glint', 'circle')); return g; });
    this.face = S('koi-face'); this.barbels = S('koi-barbel'); this.mouth = S('koi-mouth', 'ellipse'); this.gape = 0;
    this.d.append(this.tail, this.barbels, this.anal, this.pelL, this.pelR, this.finL, this.finR, this.body, this.marks, this.inner, this.dorsal, this.edge, this.face, this.mouth, ...this.eyes);
    this.g.append(this.clip, this.fx, this.d);
  }

  // Points down the spine, following the swum path, with the swimming wave added.
  spine() {
    const L = this.L, tr = this.trail, pts = [];
    const amp = this.mode === 'dead' ? L * 0.11 * Math.max(0, 1 - this.die / 1.0) ** 0.7 : L * 0.045 * (MOTION.natural ? 0.14 + 0.95 * this.push * Math.min(1, 0.45 + this.v / 40) : 0.22 + Math.min(1, this.v / 28));
    let i = 0, acc = 0, ax = tr[0][0], ay = tr[0][1];
    for (let n = 0; n <= SEG; n++) {
      const s = n / SEG * L;
      while (i < tr.length - 1) {
        const [bx, by] = tr[i + 1], d = Math.hypot(bx - ax, by - ay);
        if (acc + d >= s) { const f = d ? (s - acc) / d : 0; pts.push([ax + (bx - ax) * f, ay + (by - ay) * f]); break; }
        acc += d; ax = bx; ay = by; i++;
      }
      if (pts.length <= n) {
        const [px, py] = tr[tr.length - 2] || [ax + 1, ay], dx = ax - px, dy = ay - py, d = Math.hypot(dx, dy) || 1;
        pts.push([ax + dx / d * (s - acc), ay + dy / d * (s - acc)]);
      }
    }
    // the body bends no more than BEND in all, and no more than its share at any one point:
    // where the swum path turns more sharply, the tail swings wide of it instead of folding
    let total = 0;
    for (let n = 1; n < SEG; n++) {
      const a0 = Math.atan2(pts[n][1] - pts[n - 1][1], pts[n][0] - pts[n - 1][0]);
      const a1 = Math.atan2(pts[n + 1][1] - pts[n][1], pts[n + 1][0] - pts[n][0]);
      let d = wrap(a1 - a0);
      const room = Math.max(0, BEND - total);
      d = Math.max(-Math.min(STEP_BEND * 1.6, room), Math.min(Math.min(STEP_BEND * 1.6, room), d));
      total += Math.abs(d);
      const len = L / SEG, a = a0 + d;
      pts[n + 1] = [pts[n][0] + Math.cos(a) * len, pts[n][1] + Math.sin(a) * len];
    }
    // tangents, then the wave along the normal
    const out = pts.map((p, n) => {
      const a = pts[Math.max(0, n - 1)], b = pts[Math.min(SEG, n + 1)];
      const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);       // points toward the head
      const t = n / SEG, off = amp * t ** 1.6 * Math.sin(this.phase - t * 5);
      return [p[0] - Math.sin(ang) * off, p[1] + Math.cos(ang) * off, ang];
    });
    for (let n = 0; n <= SEG; n++) {                            // tangents again, after the wave
      const a = out[Math.max(0, n - 1)], b = out[Math.min(SEG, n + 1)];
      out[n][2] = Math.atan2(a[1] - b[1], a[0] - b[0]);
    }
    return out;
  }

  draw() {
    const L = this.L, sp = this.sp = this.spine(), f = v => v.toFixed(1);
    const dead = this.mode === 'dead', die = dead ? this.die : 0;
    // rolling over: seen from above the body narrows to its edge as it turns, then widens
    // again, pale belly up
    const roll = dead ? Math.max(0, Math.min(1, (die - 0.9) / 1.3)) : 0;
    // a tapped koi may roll half over and back, flashing its side
    const flash = this.rollT > 0 ? Math.sin(Math.PI * (1 - this.rollT / this.rollDur)) : 0;
    const flat = dead ? Math.max(0.2, Math.abs(Math.cos(Math.PI * roll))) : 1 - 0.6 * flash;
    const belly = dead && roll >= 0.5;
    if (belly !== this.belly) { this.belly = belly; this.g.classList.toggle('belly', belly); }
    const W = n => halfWidth(n / SEG) * L * 2 * flat * (this.girth || 1);
    const left = [], right = [];
    sp.forEach(([x, y, a], n) => {
      const w = W(n), nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
      left.push([x + nx, y + ny]); right.push([x - nx, y - ny]);
    });
    const ring = left.concat(right.reverse());
    let d = `M${f(ring[0][0])} ${f(ring[0][1])}`;
    for (let n = 1; n < ring.length; n++) {
      const [x0, y0] = ring[n - 1], [x1, y1] = ring[n];
      d += `Q${f(x0)} ${f(y0)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)}`;
    }
    d += 'Z';
    this.body.setAttribute('d', d);
    this.edge.setAttribute('d', d);
    this.clipPath.setAttribute('d', d);
    this.shade.setAttribute('d', d);
    this.shade.setAttribute('stroke-width', f(L * 0.13 * flat));
    // light down the back, a little off the spine
    const line = (a0, a1, off) => sp.slice(Math.round(a0 * SEG), Math.round(a1 * SEG) + 1).map(([x, y, a], n, all) => {
      const w = W(Math.round(a0 * SEG) + n) * off;
      return (n ? 'L' : 'M') + f(x - Math.sin(a) * w) + ' ' + f(y + Math.cos(a) * w);
    }).join('');
    const sheen = line(0.06, 0.8, -0.18);
    this.sheenW.setAttribute('d', sheen); this.sheenW.setAttribute('stroke-width', f(L * 0.1 * flat));
    this.sheen.setAttribute('d', sheen); this.sheen.setAttribute('stroke-width', f(L * 0.035 * flat));
    // scales: rows of small arcs, open toward the head, from the shoulders to the tail
    let sc = '';
    const sz = L * 0.016;
    if (!this.fry) for (let n = 5; n <= 16; n++) {
      const [x, y, a] = sp[n], c = Math.cos(a), s = Math.sin(a), w = W(n);
      for (const side of (n % 2 ? [-0.45, 0, 0.45] : [-0.22, 0.22])) {
        if (Math.abs(side) * w > w - sz) continue;
        const cx = x - s * w * side, cy = y + c * w * side;
        sc += `M${f(cx - s * sz)} ${f(cy + c * sz)}Q${f(cx - c * sz * 1.4)} ${f(cy - s * sz * 1.4)} ${f(cx + s * sz)} ${f(cy - c * sz)}`;
      }
    }
    this.scales.setAttribute('d', sc);
    // the dorsal fin, seen from above: a thin fin standing up along the back, swaying a little
    const sway = Math.sin(this.phase * 0.9) * 0.6;
    const top = [], bot = [];
    for (let n = Math.round(0.28 * SEG); n <= Math.round(0.64 * SEG); n++) {
      const [x, y, a] = sp[n], t = (n / SEG - 0.28) / 0.36, h = Math.sin(Math.PI * Math.min(1, t * 1.15)) * L * 0.026, o = sway * h;
      top.push([x - Math.sin(a) * (o + h), y + Math.cos(a) * (o + h)]); bot.push([x - Math.sin(a) * (o - h * 0.4), y + Math.cos(a) * (o - h * 0.4)]);
    }
    this.dorsal.setAttribute('d', top.concat(bot.reverse()).map(([x, y], n) => (n ? 'L' : 'M') + f(x) + ' ' + f(y)).join('') + 'Z');

    // Colour marks ride along the spine: each a few soft-edged patches, set off centre.
    KINDS[this.kind].marks.forEach(([t, side, rx, ry], i) => {
      const n = Math.round(t * SEG), [x, y, a] = sp[n], w = W(n) / flat;
      const e = this.dots[i], cx = x - Math.sin(a) * w * side, cy = y + Math.cos(a) * w * side;
      e.setAttribute('cx', f(cx)); e.setAttribute('cy', f(cy));
      e.setAttribute('rx', f(rx * L)); e.setAttribute('ry', f(ry * L * flat));
      e.setAttribute('transform', `rotate(${f(a * 180 / Math.PI)} ${f(cx)} ${f(cy)})`);
    });

    // The head: eyes at the sides just behind the snout, nostrils, mouth and barbels.
    const [hx, hy, ha] = sp[0], ch = Math.cos(ha), shh = Math.sin(ha);
    const [ex, ey, ea] = sp[2], ew = W(2) * 0.72;
    this.eyes.forEach((g, i) => {
      const sg = i ? -1 : 1, x = ex - Math.sin(ea) * ew * sg, y = ey + Math.cos(ea) * ew * sg;
      g.children[0].setAttribute('cx', f(x)); g.children[0].setAttribute('cy', f(y)); g.children[0].setAttribute('r', (L * 0.014).toFixed(2));
      g.children[1].setAttribute('cx', f(x + Math.cos(ea) * L * 0.006)); g.children[1].setAttribute('cy', f(y + Math.sin(ea) * L * 0.006)); g.children[1].setAttribute('r', (L * 0.005).toFixed(2));
    });
    const pt = (fwd, side) => [hx + ch * fwd - shh * side, hy + shh * fwd + ch * side];
    let fd = '', bd = '';
    // two pairs of barbels: a long pair from the corners of the mouth, trailing back a
    // little as it swims, and a short pair on the upper lip
    const drift = Math.min(1, this.v / 30), tw = 0.004 * Math.sin(this.fin * 0.7);
    for (const sg of [1, -1]) {
      // (they hang from under the snout, drawn beneath the head: from above, only the part
      // reaching past its outline shows)
      const [ax, ay] = pt(-L * 0.01, L * 0.03 * sg * flat), [qx, qy] = pt(-L * (0.002 + 0.01 * drift), L * (0.075 + tw) * sg), [bx, by] = pt(-L * (0.034 + 0.026 * drift) * (this.whisk || 1), L * (0.098 - 0.014 * drift) * sg * (this.whisk || 1));
      bd += `M${f(ax)} ${f(ay)}Q${f(qx)} ${f(qy)} ${f(bx)} ${f(by)}`;                       // long barbel
      const [cx, cy] = pt(L * 0.002, L * 0.012 * sg * flat), [rx, ry] = pt(L * 0.016, L * 0.03 * sg), [ux, uy] = pt(L * (0.008 - 0.01 * drift), L * 0.05 * sg);
      bd += `M${f(cx)} ${f(cy)}Q${f(rx)} ${f(ry)} ${f(ux)} ${f(uy)}`;                       // short barbel
    }
    const [m0x, m0y] = pt(-L * 0.01, L * 0.014 * flat), [m1x, m1y] = pt(-L * 0.01, -L * 0.014 * flat), [mcx, mcy] = pt(L * 0.002, 0);
    fd += `M${f(m0x)} ${f(m0y)}Q${f(mcx)} ${f(mcy)} ${f(m1x)} ${f(m1y)}`;                    // the lip of the mouth
    this.face.setAttribute('d', fd);
    // the mouth, open as it takes food (round, pushed forward: a koi's mouth is a tube)
    if (this.gape > 0.02) {
      const [ox, oy] = pt(L * 0.006 * this.gape, 0);
      this.mouth.setAttribute('cx', f(ox)); this.mouth.setAttribute('cy', f(oy));
      this.mouth.setAttribute('rx', (L * 0.011 * this.gape + 0.3).toFixed(2)); this.mouth.setAttribute('ry', (L * 0.017 * this.gape * flat + 0.3).toFixed(2));
      this.mouth.setAttribute('transform', `rotate(${f(ha * 180 / Math.PI)} ${f(ox)} ${f(oy)})`);
      this.mouth.style.opacity = Math.min(1, this.gape * 1.4).toFixed(2);
    } else if (this.mouth.style.opacity !== '0') this.mouth.style.opacity = '0';
    this.barbels.setAttribute('d', bd);

    // Tail: a soft, deep fork from the end of the spine, lagging a little behind the body.
    const [tx, ty, ta] = sp[SEG], [, , tb] = sp[SEG - 3];
    const swish = wrap(ta - tb) * 1.4;
    const tang = ta + Math.PI + swish, k = L / 200;
    this.tail.setAttribute('transform', `translate(${f(tx)} ${f(ty)}) rotate(${f(tang * 180 / Math.PI)}) scale(${(k * 0.82).toFixed(3)} ${(k * 0.82 * (0.4 + 0.6 * flat)).toFixed(3)})`);

    // Pectoral fins: slow sculling at rest, tucked in when swimming; belly up, splayed and
    // limp. Pelvic fins: smaller, further back, following the same beat.
    const tuck = Math.min(1, this.v / 24);
    const open = dead ? 1.25 + 0.1 * Math.sin(this.fin * 0.3) : 0.95 - 0.55 * tuck + 0.22 * Math.sin(this.fin) * (1 - tuck * 0.7);
    // (natural: the fin on the inside of a turn opens, to steer; both open as it brakes)
    const steer = sgn => (MOTION.natural && !dead ? Math.min(0.55, Math.max(0, this.lean * sgn) * 0.5) + Math.min(0.4, this.brake) : 0);
    const place = (el, t, sgn, size, spread0, lag) => {
      const spread = spread0 + (t < 0.4 ? steer(sgn) : steer(sgn) * 0.4);
      const [fx, fy, fa] = sp[Math.round(t * SEG)], fw = W(Math.round(t * SEG)) * 0.8;
      const ang = fa + Math.PI - sgn * spread + lag;
      const bx = fx - Math.sin(fa) * fw * sgn, by = fy + Math.cos(fa) * fw * sgn;
      el.setAttribute('transform', `translate(${f(bx)} ${f(by)}) rotate(${f(ang * 180 / Math.PI)}) scale(${(k * size).toFixed(3)} ${(-k * size * sgn).toFixed(3)})`);
    };
    place(this.finL, 0.24, 1, 1.05, open, 0); place(this.finR, 0.24, -1, 1.05, open, 0);
    const po = dead ? 1.1 : 0.55 - 0.3 * tuck + 0.12 * Math.sin(this.fin - 1.2);
    place(this.pelL, 0.52, 1, 0.8, po, 0); place(this.pelR, 0.52, -1, 0.8, po, 0);
    // anal fin: a short fin hanging under the midline from 0.66 to 0.78, carried sideways by
    // the body's own wave; drawn under the body, so only what swings past its edge shows
    {
      const n0 = Math.round(0.66 * SEG), n1 = Math.round(0.78 * SEG), swing = dead ? 0.5 : Math.sin(this.phase - 3.6);
      const side = swing >= 0 ? 1 : -1, reach = 0.35 + 0.65 * Math.abs(swing), a = [], b = [];
      for (let n = n0; n <= n1; n++) {
        const [x, y, an] = sp[n], t = (n - n0) / (n1 - n0), w = W(n), h = w * (0.9 + 1.0 * reach) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95));
        a.push([x, y]); b.push([x - Math.sin(an) * h * side, y + Math.cos(an) * h * side]);
      }
      this.anal.setAttribute('d', a.concat(b.reverse()).map(([x, y], n) => (n ? 'L' : 'M') + f(x) + ' ' + f(y)).join('') + 'Z');
    }

    // up out of the water (a leap), or a dead koi risen to the surface: seen from above it
    // grows toward the eye, and its shadow falls away on the water below
    let lift = 0;
    if (this.leap) lift = Math.sin(Math.PI * Math.min(1, this.leap.t / this.leap.dur)) * (this.leap.high || 1);
    const rise = dead ? Math.max(0, Math.min(1, (die - 1.6) / 1.4)) * 0.06 : 0;
    // depth: smaller, softer and tinted with the water the deeper it is; its shadow on the
    // bottom of the pond close under it when deep, further off and fainter when shallow
    const z = Math.max(0, Math.min(1, this.z)), [mx0, my0] = sp[Math.round(SEG * 0.4)], ds = 1 - 0.13 * z;
    const about = sc => `translate(${f(mx0)} ${f(my0)}) scale(${sc.toFixed(3)}) translate(${f(-mx0)} ${f(-my0)})`;
    this.d.setAttribute('transform', ds < 0.998 ? about(ds) : '');
    const deep = this.leap || this.fry ? 0 : Math.max(0, (z - 0.3) / 0.7), q = Math.round(deep * 40);
    if (q > 0) {
      if (q !== this.q) {
        const b = 0.45 * deep, a = (1 - b).toFixed(3), [wr, wg, wb] = this.pond.waterTint();
        this.blur.setAttribute('stdDeviation', (1.5 * deep * Math.min(1.3, L / 55)).toFixed(2));
        this.tint.setAttribute('values', `${a} 0 0 0 ${(wr * b).toFixed(3)} 0 ${a} 0 0 ${(wg * b).toFixed(3)} 0 0 ${a} 0 ${(wb * b).toFixed(3)} 0 0 0 1 0`);
      }
      if (!this.q) this.d.setAttribute('filter', this.fxId);
    } else if (this.q) this.d.removeAttribute('filter');
    this.q = q;
    this.d.style.opacity = ((1 - 0.3 * z) * this.fade).toFixed(3);
    const shw = this.shadow;
    if (this.leap || this.fade < 0.05) shw.style.opacity = '0';
    else {
      const off = 4 + 17 * (1 - z);
      shw.setAttribute('d', d);
      shw.setAttribute('transform', `translate(${f(off * 0.5)} ${f(off)}) ` + about(ds * (1 + 0.08 * (1 - z))));
      shw.style.opacity = ((this.pond.isNight ? 0.13 : 0.24) * (0.45 + 0.55 * z) * this.fade).toFixed(3);
    }

    // under real water, a koi wobbles as waves pass over it (light bends: more for a deep one)
    const R = this.pond.real, wob = R && !this.leap ? R.slope(this.x, this.y) : null, wk = 0.4 + 0.8 * z;
    const wo = wob && (Math.abs(wob[0]) + Math.abs(wob[1]) > 0.05) ? `translate(${f(wob[0] * wk)} ${f(wob[1] * wk)}) ` : '';
    if (lift > 0.001 || rise > 0) {
      const [mx, my] = sp[Math.round(SEG * 0.4)], sc2 = 1 + 0.5 * lift + rise;
      this.g.setAttribute('transform', wo + `translate(${f(mx)} ${f(my)}) scale(${sc2.toFixed(3)}) translate(${f(-mx)} ${f(-my)})`);
      this.g.style.filter = lift > 0.001 ? `drop-shadow(${f(10 * lift)}px ${f(26 * lift)}px ${f(2 + 5 * lift)}px rgba(8,24,32,${(0.35 - 0.12 * lift).toFixed(2)}))` : '';
      this.lifted = true;
    } else if (wo) { this.g.setAttribute('transform', wo); this.g.style.filter = ''; this.lifted = true; }
    else if (this.lifted) { this.g.removeAttribute('transform'); this.g.style.filter = ''; this.lifted = false; }
  }

  // Grows a little with all it has eaten, up to a third longer (Jack's "koi grow").
  grow(fed) { this.L = this.base * (1 + Math.min(0.3, fed / 300)); }

  step(dt, time) {
    const P = this.pond;
    if (this.rollT > 0) this.rollT = Math.max(0, this.rollT - dt);
    const M = MOTION, h00 = this.h, v00 = this.v;
    if (this.mode !== this.modeWas) { this.modeWas = this.mode; this.legT = 0; if (this.mode === 'rest') this.blocked = 0; }
    this.legT += dt;
    if (this.mode === 'dead') {
      // it thrashes, hard, for a second; goes still; rolls over, slowly, belly up; rises
      // and breaks the surface; then floats, turning a little, carried by the water
      const was = this.die;
      this.die += dt;
      const thrash = Math.max(0, 1 - this.die / 1.0);
      this.v += ((thrash > 0 ? 20 * thrash : 0) - this.v) * Math.min(1, dt * 3);
      this.phase += dt * (34 * thrash + 0.6);
      if (thrash > 0) {
        this.h += Math.sin(this.die * 23 + this.seed) * 3.2 * thrash * dt;
        this.x += Math.cos(this.h) * this.v * dt; this.y += Math.sin(this.h) * this.v * dt;
        this.trail.unshift([this.x, this.y]); if (this.trail.length > 90) this.trail.length = 90;
        if (Math.floor(was * 5) !== Math.floor(this.die * 5)) P.splashAt(this.x, this.y, 'thrash');
      }
      // up it comes: from where it died to the surface, breaking it
      if (this.die > 1.4) this.z += (0 - this.z) * Math.min(1, dt * 2.4);
      if (was < 2.9 && this.die >= 2.9) { this.z = 0; P.splashAt(this.x, this.y, 'surface'); }
      // afloat, the water carries it: rings push it, a koi passing just under nudges it
      if (this.die > 2.9) { const w = P.sample(this.x, this.y, this); this.shift(w.px * 16 * dt, w.py * 16 * dt); }
      if (this.die > 3 && time > (this.bob || 0)) { this.bob = time + rand(4, 9); if (this.die < 90) P.ring(P.water, this.x, this.y, 'faint'); }
      this.h += Math.sin(time * 0.11 + this.seed) * 0.05 * dt;
      this.shift(Math.sin(time * 0.07 + this.seed) * 2.2 * dt, Math.cos(time * 0.05 + this.seed * 2) * 1.5 * dt);
      return;
    }
    if (M.feed) this.gape += ((this.gapeTo || 0) - this.gape) * Math.min(1, dt * ((this.gapeTo || 0) > this.gape ? 16 : 5));
    this.gapeTo = 0;
    if (this.sated > 0) this.sated -= dt;
    if (this.mode === 'feed' && M.feed) this.feedStep(dt, time);
    else if (this.mode === 'feed') {
      const f = this.food;
      if (!f || f.gone) { this.mode = 'rest'; this.wait = rand(0.5, 2); this.food = null; }
      else {
        this.target = [f.x, f.y];
        // eats what is at its mouth, or just ahead of it: a koi sucks food in from a little way
        // off, so it does not circle a pellet it cannot quite turn onto
        const fd = Math.hypot(f.x - this.x, f.y - this.y), ahead = Math.abs(wrap(Math.atan2(f.y - this.y, f.x - this.x) - this.h)) < 1.1;
        if (fd < this.L * 0.12 + 5 || (ahead && fd < this.L * 0.32 + 6)) { P.eat(f, this); this.mode = 'rest'; this.wait = rand(1, 3.5); this.food = null; }
      }
    }
    if (this.leap) {
      this.leap.t += dt;
      if (this.leap.t >= this.leap.dur) { this.leap = null; P.splash(this); }
    }
    if (this.mode === 'follow') {
      // keeps under a card being carried, or behind the koi ahead in a line
      const d = Math.hypot(this.target[0] - this.x, this.target[1] - this.y);
      this.cruise = Math.min(80, 10 + d * 0.55);
    }
    if (this.mode === 'rest') {
      this.v += (0 - this.v) * Math.min(1, dt * (M.fix && this.v > 18 ? 1.8 : 1.1));   // (come to rest fast, it brakes: it does not coast the length of the pond)
      this.h += Math.sin(time * 0.23 + this.seed) * 0.06 * dt;  // a slow, small drift of the nose
      const [hx, hy] = this.trail[0], [bx, by] = this.trail[Math.min(6, this.trail.length - 1)];
      const body = Math.atan2(hy - by, hx - bx), off = wrap(this.h - body);
      // never turned across its own body (eased back, not snapped: a head that has got
      // ahead of its body comes round over a moment, and the steering below keeps it from getting there)
      if (Math.abs(off) > 0.35) { if (M.fix) this.h += clampTo(wrap(body + Math.sign(off) * 0.35 - this.h), 1.8 * dt); else this.h = body + Math.sign(off) * 0.35; }
      if (M.fix && this.v > 2) {
        // still gliding: it keeps to the water, turning in from an edge it is headed for
        const [W, H] = P.size(), top = P.openTop(), m = this.L * 0.35, ax = this.x + Math.cos(this.h) * this.L * 0.9, ay = this.y + Math.sin(this.h) * this.L * 0.9;
        if (ax < m || ax > W - m || ay > H - m || (ay < top - this.L * 0.3 && Math.sin(this.h) < 0)) {
          this.h += clampTo(wrap(Math.atan2((top + H) / 2 - this.y, W / 2 - this.x) - this.h), 1.5 * dt);
          this.v += (0 - this.v) * Math.min(1, dt * 2.5);
        }
      }
      this.push += (0.1 - this.push) * Math.min(1, dt * 3);
      this.wait -= dt;
      if (this.wait <= 0) {
        this.mode = 'swim';
        this.cruise = rand(9, 22);
        this.turn = rand(0.5, 1.1);
        this.target = P.wander(this, Math.random() < 0.35 ? 70 : 220);
      }
    } else {
      if (this.mode === 'circle') {
        // the win: swimming round together, each a third of the way round from the next
        const C = this.ring;
        C.a += C.w * dt;
        C.r += (C.grow || 0) * dt;
        if (C.min) C.r = Math.max(C.min, Math.min(C.max || 1e9, C.r));
        this.target = [C.x + Math.cos(C.a) * C.r, C.y + Math.sin(C.a) * C.r * (C.sy || 0.8)];
        this.cruise = Math.min(75, Math.abs(C.w) * C.r * 1.1 + Math.hypot(this.target[0] - this.x, this.target[1] - this.y) * 0.6);
      }
      const [gx, gy] = this.target;
      const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
      // steer around the other koi: away from any body ahead, slowing as it comes close
      let near = this.mode === 'circle' ? { turn: 0, slow: 1, close: 0 } : P.avoid(this, dt);
      // (the push away from another koi changes side from frame to frame as its body points pass: smoothed, so the head does not shake)
      if (M.fix) { this.av = (this.av || 0) + (near.turn - (this.av || 0)) * Math.min(1, dt * 5); near = { ...near, turn: this.av }; }
      if (this.guide) near = { turn: near.turn * 0.5, slow: Math.max(0.75, near.slow), close: 0 };   // showing Hint: it goes, and the others make room
      const want = Math.atan2(dy, dx) + near.turn;
      const turn = wrap(want - this.h);
      // a koi turns in an arc no tighter than about half its length: slowly when slow
      const [W, H] = P.size(), ex = this.x + Math.cos(this.h) * this.L, ey = this.y + Math.sin(this.h) * this.L;
      const edge = this.mode !== 'leave' && (ex < 0 || ex > W || ey > H);                   // heading out of the water: turn as hard as it can
      const most = edge ? this.turn + 0.6 : Math.min(this.turn, 0.12 + this.v / (this.L * 0.45));
      let swing = Math.max(-most * dt, Math.min(most * dt, turn)), held = false;
      if (M.fix && !edge) {
        // the head leads a turn by so much and no more: past that it waits for the body to
        // come round behind it (which takes swimming on, so it keeps a little way on)
        const [hx, hy] = this.trail[0], [bx, by] = this.trail[Math.min(6, this.trail.length - 1)];
        if (Math.hypot(hx - bx, hy - by) > 3) {
          const body = Math.atan2(hy - by, hx - bx), was = Math.abs(wrap(this.h - body)), will = Math.abs(wrap(this.h + swing - body)), lim = this.mode === 'flee' ? 1.3 : 0.65;
          if (will > lim && will > was) { swing = 0; held = true; }
        }
      }
      this.h += swing;
      if (near.close > 1.5 && !this.guide && this.mode !== 'circle' && this.mode !== 'follow' && this.mode !== 'leave') {                                    // blocked: go somewhere else, or (come up to a card) stop here
        if (this.mode === 'swim') { this.target = P.spot(this, 160); if (M.fix) this.blocked = 0; }       // (one new place, then it tries that: not a new one every frame)
        else if (dist < this.L * 2.5) this.target = [this.x, this.y];
        else if (M.fix && near.close > 4 && (this.mode === 'visit' || this.mode === 'feed')) { this.target = [this.x, this.y]; this.food = null; }     // it cannot get there: it gives up, and rests
      }
      // ease off when the turn is sharp, and slow down on arrival
      const quick = this.mode === 'visit' || this.mode === 'flee' || this.mode === 'feed' || this.mode === 'follow';
      // natural: it kicks (a few beats of the tail) and glides, each koi at its own pace; in a hurry the glides are short
      let pace = 1 + 0.22 * Math.sin(time * 0.6 + this.seed);
      const hurry = quick || this.mode === 'circle' || this.mode === 'leave';
      if (M.natural) {
        this.kickT -= dt;
        if (this.kickT <= 0) { this.kickOn = !this.kickOn; this.kickT = this.kickOn ? rand(0.55, 1.0) : rand(0.9, 2.3) * (hurry ? 0.3 : 1) / this.gait; }
        pace = (this.kickOn ? 1.32 : hurry ? 0.9 : 0.6) * this.gait;
        this.push += ((this.kickOn ? 1 : 0.1) - this.push) * Math.min(1, dt * (this.kickOn ? 7 : 3));
      }
      let v = this.cruise * pace * (1 - 0.6 * Math.min(1, Math.abs(turn) / 2)) * near.slow;
      const going = this.mode === 'circle' || this.mode === 'feed' || this.mode === 'leave';
      const via = this.path && this.path.length;
      if (!going && !via) v *= Math.min(1, dist / (quick ? 70 : 50));
      if (held) v = Math.max(v, 7);
      this.v += (v - this.v) * Math.min(1, dt * (this.mode === 'flee' ? 4 : quick ? 1.6 : M.natural ? (v > this.v ? 1.7 : 0.55) : 0.8));
      // (fix: going nowhere and not at rest, for three seconds: a swim picks another place, a visit ends)
      if (M.fix && !going && this.mode !== 'follow' && this.v < 2.5 && !via) { this.creep = (this.creep || 0) + dt; if (this.creep > 3) { this.creep = 0; if (this.mode === 'swim') this.target = P.spot(this, 160); else this.target = [this.x, this.y]; } } else this.creep = 0;
      const dist2 = Math.hypot(this.target[0] - this.x, this.target[1] - this.y);
      // arrived: at the place, or (fix) just past it, with the place now behind: it does not turn back on the spot for it
      const there = dist2 < (this.guide ? 12 : M.fix ? 8 : 5) || (M.fix && !this.guide && dist2 < 24 && Math.abs(turn) > 1.2 && (this.mode === 'swim' || this.mode === 'visit'));
      if (via && dist < 16) this.target = this.path.shift();            // on to the next point of its way
      else if (!going && this.mode !== 'follow' && (there || (this.mode === 'swim' && (!M.fix || this.legT > 2.5) && Math.random() < dt * 0.04))) {
        // arrived, or simply lost interest on the way
        this.mode = 'rest';
        this.guide = false;
        this.wait = this.after || rand(6, 18);
        this.after = 0;
      }
    }
    this.x += Math.cos(this.h) * this.v * dt;
    this.y += Math.sin(this.h) * this.v * dt;
    this.phase += dt * (M.natural ? 1.2 + this.push * (3.2 + this.v * 0.22) + this.v * 0.1 : 1.6 + this.v * 0.32);
    this.fin += dt * (this.mode === 'rest' ? 2.2 : 3.2);
    // how it is turning and slowing, for the fins
    this.lean += (clampTo(wrap(this.h - h00) / Math.max(dt, 1e-3), 2) - this.lean) * Math.min(1, dt * 4);
    this.brake += (Math.max(0, Math.min(1, (v00 - this.v) / Math.max(dt, 1e-3) / 30)) - this.brake) * Math.min(1, dt * 5);
    // The path it has swum, a point every 1.2 pixels, which its body lies along. (fix: measured
    // from the last point laid down, trail[1]; trail[0] is the nose itself, moved every frame.
    // Measured from trail[0] it was one frame's travel, under 1.2 pixels at any speed below
    // 72 a second on a 60 Hz screen: no point was ever laid, and the body was drawn along a
    // line to wherever the koi had last been fast, not along its path.)
    const [lx, ly] = this.trail[M.fix ? 1 : 0];
    if (Math.hypot(this.x - lx, this.y - ly) >= 1.2) {
      if (M.fix) this.trail[0] = [this.x, this.y];
      this.trail.unshift([this.x, this.y]);
      if (this.trail.length > 90) this.trail.length = 90;
    } else {
      // at rest the nose still turns a little; keep the head point at the nose
      this.trail[0] = [this.x, this.y];
    }
    // up and down: each thing it does has its depth; it dives fast, rises slowly
    const want = this.depth(), rate = this.leapRun ? 3 : this.mode === 'flee' ? 2.4 : this.mode === 'feed' ? 1.3 : want < this.z ? 0.45 : 0.6;
    this.z += (want - this.z) * Math.min(1, dt * rate);
    // just under the surface and moving, it leaves a wake; deep down, now and then, a breath
    // of bubbles rises from it
    if (this.z < 0.22 && this.v > 12 && !this.leap && time > (this.wakeAt || 0)) {
      this.wakeAt = time + Math.max(0.2, 0.55 - this.v / 220) * (0.6 + this.z * 3);
      P.ring(P.water, this.x + Math.cos(this.h) * this.L * 0.06, this.y + Math.sin(this.h) * this.L * 0.06, 'wake');
    }
    if (this.z > 0.55 && !this.visitor && Math.random() < dt / 16) P.bubbles(this.x + Math.cos(this.h) * this.L * 0.08, this.y + Math.sin(this.h) * this.L * 0.08, this.z);
  }

  // How deep it wants to be, for what it is doing.
  depth() {
    if (this.leapRun) return 0;
    if (this.sinking) return 1.1;
    const m = this.mode;
    if (m === 'feed') return this.food ? Math.min(0.9, 0.02 + (this.food.depth || 0) * 0.85) : 0.3;
    if (this.guide) return 0.1;
    if (this.visitor && m !== 'circle') return this.kind === 'golden' ? 0.16 : 0.26;
    const D = DEPTH[m];
    if (!Array.isArray(D)) return D ?? 0.4;
    if (this.zFor !== m) {
      this.zFor = m;
      this.zPick = rand(D[0], D[1]);
      if (m === 'rest' && Math.random() < 0.2) this.zPick = rand(0.04, 0.12);  // basking, just under the surface
    }
    return this.zPick;
  }

  // Moved by the water, whole: nose, body and the path it is following.
  shift(dx, dy) {
    this.x += dx; this.y += dy;
    for (const p of this.trail) { p[0] += dx; p[1] += dy; }
  }

  // Startled by a splash: a quick dart away from it, then rest.
  startle(x, y) {
    // near the surface it slaps the water with its tail as it dives
    if (this.z < 0.3 && this.sp && this.mode !== 'flee') { const [tx, ty] = this.sp[SEG]; this.pond.splashAt(tx, ty, 'slap', 1 - this.z * 2); }
    const a = Math.atan2(this.y - y, this.x - x) + rand(-0.5, 0.5), d = rand(60, 120);
    this.mode = 'flee';
    this.path = null; this.guide = false;
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = rand(55, 80);
    this.turn = rand(2.2, 3);
    this.after = rand(2, 5);
  }

  // Curious: comes to see where the water moved, slowly, and stops short of it.
  look(x, y) {
    const a = Math.atan2(this.y - y, this.x - x), d = this.L * rand(0.5, 0.9);
    this.mode = 'visit';
    this.path = null;
    this.target = this.pond.inWater(this, x + Math.cos(a) * d, y + Math.sin(a) * d);
    this.cruise = rand(18, 30);
    this.turn = rand(0.9, 1.5);
    this.after = rand(3, 8);
  }

  // Goes for food it has noticed.
  hunt(f) {
    this.mode = 'feed';
    this.path = null;
    this.food = f;
    this.cruise = rand(42, 60);
    this.turn = rand(1.6, 2.2);
    if (MOTION.feed) {
      this.rush = this.cruise; this.ft = 0; this.hLast = this.h;
      // (fry at their own size: a couple of lengths a second, in darts, turning tight)
      if (this.fry) { this.rush = this.L * rand(1.8, 2.6) + 6; this.turn = rand(2.6, 3.2); this.dartT = 0; this.dartOn = true; }
    }
  }

  // Feeding, as a koi feeds (MOTION.feed). It comes on fast, slows over its last length, and
  // opens its mouth; from a little way off it sucks the pellet in (the pellet slides to its
  // lips: Pond.tend), and it glides on. Fry pick at a pellet instead, bite by bite.
  feedStep(dt, time) {
    const P = this.pond, f = this.food;
    if (!f || f.gone || (f.suck && f.suck.k !== this)) { if (!(this.sucking > 0)) this.letGo(); return; }
    this.target = [f.x, f.y];
    if (f.suck) { this.gapeTo = 1; this.cruise = Math.max(8, this.rush * 0.25); return; }       // in it comes: it keeps gliding
    if ((this.blocked || 0) > 2.5) { this.letGo(); return; }                                  // others are in the way: it leaves it to them
    const fd = Math.hypot(f.x - this.x, f.y - this.y), ang = Math.abs(wrap(Math.atan2(f.y - this.y, f.x - this.x) - this.h));
    // (e: no circling: one wide arc round to it at most; past that, or past the pellet and
    // close, it lets it go)
    this.ft += Math.abs(wrap(this.h - this.hLast)); this.hLast = this.h;
    if (this.ft > Math.PI * 1.3 || (!this.fry && ang > 1.9 && fd < this.L * 0.7)) { this.letGo(); return; }      // (a fry just turns back: it is small enough)
    if (this.fry) {
      // short darts and pauses; within reach, a peck: the pellet is smaller, and it backs off a moment
      this.dartT -= dt;
      if (this.dartT <= 0) { this.dartOn = !this.dartOn; this.dartT = this.dartOn ? rand(0.22, 0.42) : rand(0.25, 0.6); }
      const reach = this.L * 0.6 + 3;
      this.cruise = this.rush * (this.dartOn ? 1.6 : 0.22) * Math.max(0.35, Math.min(1, (fd - reach) / (this.L * 2)));
      if (fd < reach + 4 && ang < 1.3) this.gapeTo = 0.8;
      if (fd < reach && ang < 1.2 && time > (this.peckAt || 0)) {
        this.peckAt = time + rand(0.35, 0.7); this.gape = 1; this.v *= 0.3; this.ft = 0;
        f.r *= rand(0.66, 0.78);
        if (P.real && (f.depth || 0) < 0.15) P.real.poke(f.x, f.y, 1.1, 0.025);
        if (f.r < 1.3) { P.eat(f, this); this.afterMeal(); }
      }
      return;
    }
    // the fry scatter from a big koi coming in to the food
    for (const o of P.koi) if (o.fry && o.alive && o.mode !== 'flee' && Math.hypot(o.x - this.x, o.y - this.y) < this.L * 1.1) o.scatter(this.x, this.y);
    const reach = this.L * 0.32 + 6;
    this.cruise = this.rush * Math.max(0.35, Math.min(1, (fd - reach) / this.L));            // b: slows over its last length
    if (fd < reach * 1.7 && ang < 1.1) this.gapeTo = 0.45;
    if (fd < reach && ang < 1.1) P.suck(this, f);                                            // a, c
  }

  // Done eating: it glides on a little way and rests (it does not stop dead at the food).
  afterMeal() {
    this.food = null; this.sucking = 0; this.sated = rand(0.8, 1.6);
    const a = this.h + rand(-0.35, 0.35), d = this.L * rand(1.2, 2);
    this.mode = 'swim'; this.path = null;
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = Math.max(9, Math.min(22, this.v * 0.8)); this.turn = rand(0.5, 0.9);
    this.after = rand(1, 3.5);
  }
  // Lost the food (another got it, it sank away, or it swam past): it veers off, easing up.
  letGo() {
    this.food = null; this.sucking = 0; this.sated = rand(1.5, 3);       // (and it does not turn straight back for it)
    const a = this.h + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 0.95), d = this.L * rand(1.4, 2.4);
    this.mode = 'swim'; this.path = null;
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = Math.max(10, Math.min(26, this.v * 0.7)); this.turn = rand(0.7, 1.1);
    this.after = rand(0.5, 2);
  }
  // A fry, as a big koi comes: a quick dart away, at its own size.
  scatter(x, y) {
    const a = Math.atan2(this.y - y, this.x - x) + rand(-0.6, 0.6), d = this.L * rand(3, 5) + 10;
    this.mode = 'flee'; this.path = null; this.food = null;
    this.target = this.pond.inWater(this, this.x + Math.cos(a) * d, this.y + Math.sin(a) * d);
    this.cruise = this.L * rand(4, 6) + 10; this.turn = 3.2; this.after = rand(1, 2.5);
  }

  kill(now = false) {
    if (this.visitor) return;
    this.mode = 'dead';
    this.path = null;
    if (this.leap) { this.leap = null; this.pond.splash(this); }
    this.die = now ? 99 : 0;
    if (now) this.z = 0;
    this.food = null;
    this.g.classList.add('dead');
  }

  revive() {
    if (this.mode !== 'dead') return;
    this.g.classList.remove('dead');
    this.mode = 'rest';
    this.zFor = null;                   // and down it goes again
    this.wait = rand(0.5, 2);
    this.pokes = [];
  }

  get alive() { return this.mode !== 'dead'; }

  // Swims over when a card goes home: from wherever it is, at its own pace.
  visit(x, y) {
    this.mode = 'visit';
    this.path = null;
    this.guide = false;
    this.target = [x, y];
    this.cruise = rand(30, 55);
    this.turn = rand(1.2, 2.0);
    this.after = rand(4, 10);
  }
}

export class Pond {
  constructor(table, game = null) {
    this.table = table;
    this.game = game;
    const board = table.board;
    this.water = el('div', { class: 'pond-water', 'aria-hidden': 'true' });
    this.top = el('div', { class: 'pond-top', 'aria-hidden': 'true' });
    this.moon = el('div', { class: 'pond-moon', html: MOON });
    // In depth, bottom to top: shadows on the bottom of the pond; the koi, deepest first;
    // the turtle when it comes up; food sinking, bubbles rising. Then the surface: the moon's
    // light lying on it, its rings, lily pads, food afloat, petals and flowers.
    this.svg = svg('svg', { class: 'pond-koi' });
    this.svg.append(this.defs());
    this.shadows = svg('g', { class: 'pond-shadows' });
    this.school = svg('g', { class: 'pond-school' });
    this.under = svg('g', { class: 'pond-under' });
    this.sunk = svg('g', { class: 'pond-food sunk' });
    this.bub = svg('g', { class: 'pond-bubbles' });
    this.svg.append(this.shadows, this.school, this.under, this.sunk, this.bub);
    this.surf = svg('svg', { class: 'pond-koi pond-surf' });
    this.water.append(this.svg, this.moon, this.surf);
    this.waves = [];                    // every ring on the water, while it spreads
    this.isNight = this.night();
    // the air above the cards: a leaping koi, and the drops it throws, pass over everything
    this.air = svg('svg', { class: 'pond-koi pond-air' });
    this.top.append(this.air);
    board.prepend(this.water);
    board.append(this.top);
    this.still = reducedMotion();
    // real water (Jack's "Real water, inked", 2026-12-09): a wave simulation drawn with
    // WebGL, the floor bent under the koi and the light over them (pondwater.js). Without
    // WebGL, with motion reduced, or on a phone too slow for it, the drawn rings stay.
    // (pond:flat keeps the drawn rings: for the timing checks, whose test browser draws WebGL in software)
    this.real = this.still || store.get('pond:flat', false) ? null : PondWater.make(this);
    if (this.real) { this.real.mount(this.water, this.svg); this.real.paint(this.isNight); }
    this.timers = new Set();
    this.dead = false;
    this.last = 0;
    this.lastVisitor = null;
    this.chance = rand(0.2, 0.5);
    this.pellets = 10;
    this.acts = [];                     // things that run each frame: petals, lotus, lanterns, the turtle
    this.feel = new Set();              // pressure readings seen: real ones vary
    this.idleAt = performance.now();
    this.moonTaps = [];
    this.ages = store.get('pond:age', {});
    this.fed = store.get('pond:fed', {});
    this.home = store.get('pond:spot', null);
    const [W, H] = this.size();
    this.koi = homeKinds().map((k, i) => new Koi(this, k, rand(0.15, 0.85) * W, (0.6 + Math.min(i, 3) * 0.1) * H));
    // food floats on the surface, over the koi; petals, flowers and lanterns over that
    this.feed = svg('g', { class: 'pond-food' });
    this.over = svg('g', { class: 'pond-over' });
    this.rip = svg('g', { class: 'pond-rings' });
    this.padG = svg('g', { class: 'pond-pads' });
    this.surf.append(this.rip, this.padG, this.feed, this.over);
    this.food = [];
    for (const k of this.koi) { k.grow(this.fed[k.kind] || 0); this.add(k); }
    this.makePads();
    this.playInit();
    this.lifeInit();
    // koi come back on a reload, as on a win or a new deal (Jack, 2026-12-08: "koi should
    // revive one at a time, every few minutes and on wins, reloads, and new deals")
    // (koi die only of old age now, Jack 2026-12-09: any left from the old tap game are simply well again)
    if (store.get('pond:dead', []).length) store.set('pond:dead', []);
    // any touch anywhere on the table ends a pause (and the rain with it); a press on the
    // king of hearts, or on the dragonfly resting there, sends the dragonfly off
    this.woke = e => {
      this.wake();
      const F = this.fly;
      if (!e) return;
      const w = this.water.getBoundingClientRect(), wx = e.clientX - w.left, wy = e.clientY - w.top;
      if (this.fireflies.length) this.fireflyAt(wx, wy);
      const card = e.target && e.target.closest && e.target.closest('.card');
      const r = F ? F.el.getBoundingClientRect() : { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
      const onFly = e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6;
      const king = card && +card.dataset.id === KING_OF_HEARTS;
      if (king) this.king = null;                                    // touched: its wait starts again
      const M = this.mate;
      if (M && Math.hypot(wx - M.x, wy - M.y) < 34) this.mateOff(true);     // the second dragonfly, touched: gone for the deal
      if (!F || !e) return;
      if (onFly || king) this.flyOff(true);
      else if (this.flyNear(wx, wy)) this.flyHop();                  // a near miss: it hops up and settles again
    };
    board.addEventListener('pointerdown', this.woke, true);
    this.frame = this.frame.bind(this);
    // pads and the moon keep their places on the painted water as the board changes size
    this.fit();
    if (typeof ResizeObserver !== 'undefined') { this.sizer = new ResizeObserver(() => this.fit()); this.sizer.observe(this.water); }
    if (!this.still) {
      this.raf = requestAnimationFrame(this.frame);
      this.later(() => this.drip(), rand(4000, 8000));
      this.later(() => this.tick(), 1000);
    }
    this.reviveLater();
  }

  defs() {
    const d = svg('defs');
    for (const [id, cls] of [['pond-r', 'r'], ['pond-k', 'k'], ['pond-p', 'p']]) {
      const g = svg('radialGradient', { id });
      g.append(svg('stop', { offset: '0', class: 'm-' + cls }), svg('stop', { offset: '.6', class: 'm-' + cls + ' mid' }), svg('stop', { offset: '1', class: 'm-' + cls + ' out' }));
      d.append(g);
    }
    d.insertAdjacentHTML('beforeend', DEFS);
    return d;
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const t of this.timers) clearTimeout(t);
    this.table.board.removeEventListener('pointerdown', this.woke, true);
    if (this.sizer) this.sizer.disconnect();
    if (this.pressing) this.pressing.end();
    if (this.real) this.real.unmount();
    this.water.remove();
    this.top.remove();
  }

  // Real water on or off (the preview's switch, to compare by feel; off is the drawn rings).
  realWater(on) {
    if (on && !this.real && !this.still) {
      this.real = PondWater.make(this);
      if (this.real) { this.real.mount(this.water, this.svg); this.real.paint(this.isNight); }
    } else if (!on && this.real) { this.real.unmount(); this.real = null; }
    return !!this.real;
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  size() { const s = this.table.stage; return [s.clientWidth || 390, s.clientHeight || 700]; }

  // A koi into the water: its body with the others, its shadow on the bottom.
  add(k) {
    this.school.append(k.g);
    this.shadows.append(k.shadow);
    k.draw();
  }

  // The colour of the water a deep koi takes on (0 to 1 each), by day and by night.
  waterTint() { return this.isNight ? [0.07, 0.19, 0.25] : [0.5, 0.7, 0.69]; }

  // ---- the water's surface ----

  // How the surface moves at a point: its height (a ring's crest is up, its trough down),
  // which way it pushes what floats there, and how stirred up it is. Rings spread out as
  // the ones drawn do; a koi just under the surface lifts and pushes the water over it, one
  // swimming deep does nothing. `skip`: a koi to leave out (the one eating this food).
  sample(x, y, skip = null) {
    let h = 0, px = 0, py = 0, a = 0;
    for (const w of this.waves) {
      const p = w.t / w.life;
      if (p >= 1) continue;
      const r = 2 + w.max * (1 - (1 - p) ** 2.2), dx = x - w.x, dy = (y - w.y) / SQ, d = Math.hypot(dx, dy) || 0.01;
      const wide = 8 + r * 0.12, band = (d - r) / wide;
      if (band > 2.6 || band < -3.5) continue;
      const e = w.amp * (1 - p) ** 1.3 * Math.exp(-band * band);
      h += e * Math.cos(band * 2.2);
      px += e * dx / d; py += e * dy / d * SQ;
      a += e;
    }
    for (const k of this.koi) {
      if (k === skip || k.fry || k.leap || k.fade < 0.3) continue;
      const sh = 1 - k.z / 0.4;
      if (sh <= 0) continue;
      const dx = x - k.x, dy = y - k.y, d = Math.hypot(dx, dy) || 0.01, g = Math.exp(-((d / (k.L * 0.7)) ** 2));
      if (g < 0.02) continue;
      const stir = sh * g * (0.3 + k.v / 35);
      h += stir * 0.6; a += stir;
      px += dx / d * sh * g * (0.15 + k.v / 50); py += dy / d * sh * g * (0.15 + k.v / 50);
    }
    // and what strokes and a whirlpool do to it (pondplay.js)
    return this.extraWater(x, y, { h, px, py, a });
  }

  // Where the pads and the moon sit on the painted water: the painting covers the board
  // from the bottom, so they move with it.
  fit() {
    const W = this.water.clientWidth || this.size()[0], H = this.water.clientHeight || this.size()[1];
    if (W === this.fitW && H === this.fitH) return;
    this.fitW = W; this.fitH = H;
    const k = Math.max(W / 780, H / 1700), ox = (W - 780 * k) / 2, oy = H - 1700 * k;
    for (const p of this.lilies || []) {
      const ax = ox + p.ix * k, ay = oy + p.iy * k;
      p.x += ax - (p.ax ?? ax); p.y += ay - (p.ay ?? ay);
      p.ax = ax; p.ay = ay; p.k = k; p.r = p.ir * k;
      this.drawPad(p);
    }
    this.mx = W * 0.78; this.my = H - 64;
    this.moon.style.left = this.mx + 'px'; this.moon.style.top = this.my + 'px';
  }

  // The lily pads: they float, each held loosely by its stem. Waves rock and carry them,
  // a koi swimming just under the surface bumps them aside, and one swimming deep passes
  // under without touching them.
  makePads() {
    this.lilies = [];
    PADS.forEach((p, i) => this.addPad(p, 11 + i * 7));
  }

  // One pad, [ix, iy, ir, rot, flower, bud] in the painting's coordinates. Pads added after
  // the pond is fitted (a maturing pond grows more) are placed at once.
  addPad([ix, iy, ir, rot, flower, bud], seed) {
    const art = PAD(ir, seed, flower, bud);
    const g = svg('g', { class: 'pad' }), disc = svg('g'), top = svg('g');
    disc.innerHTML = art.pad; top.innerHTML = art.top;
    g.append(disc, top);
    const shade = svg('ellipse', { class: 'pad-shadow', fill: 'url(#pa-shade)' });
    this.padG.append(g); this.shadows.append(shade);
    const p = { ix, iy, ir, rot, g, disc, top, shade, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, dip: 0, dv: 0, h: 0, hit: 0, ph: rand(0, TAU) };
    this.lilies.push(p);
    if (this.padsReady) this.padExtras(p);
    if (this.fitW) { this.fitW = null; this.fit(); p.x = p.ax; p.y = p.ay; this.drawPad(p); }
    return p;
  }

  drawPad(p) {
    const tilt = Math.max(-0.08, Math.min(0.08, p.h * 0.04 - p.dip * 0.05));
    const s = p.k * (1 + tilt);
    p.g.setAttribute('transform', `translate(${f1(p.x)} ${f1(p.y)}) scale(${s.toFixed(3)})`);
    // tipped (a tap at its edge): seen foreshortened across the way it tips
    const tl = Math.abs(p.tl || 0), ta = ((p.tang || 0) * 180 / Math.PI).toFixed(1);
    const tip = tl > 0.01 ? `rotate(${ta}) scale(${(1 - 0.2 * tl).toFixed(3)} 1) rotate(${-ta}) ` : '';
    p.disc.setAttribute('transform', `${tip}scale(1 ${(SQ * (1 - tilt * 0.6)).toFixed(3)}) rotate(${(p.rot + p.a).toFixed(1)})`);
    p.top.setAttribute('transform', `${tip}rotate(${(p.a * 0.35 + (p.nod || 0) * 14).toFixed(1)})`);
    const r = p.r, off = 7 + 3 * p.dip;
    p.shade.setAttribute('cx', f1(p.x + off * 0.5)); p.shade.setAttribute('cy', f1(p.y + off));
    p.shade.setAttribute('rx', f1(r * 1.08)); p.shade.setAttribute('ry', f1(r * SQ * 1.08));
    // under real water, lit by its light as it rocks, and its shadow as dark as the look asks
    const R = this.real;
    if (R && (STYLE.padLight > 0 || STYLE.padShadow !== 1)) {
      p.g.style.filter = STYLE.padLight > 0 ? `brightness(${R.lightAt(p.x, p.y).toFixed(3)})` : '';
      p.shade.style.opacity = Math.min(1, STYLE.padShadow).toFixed(2);
      if (STYLE.padShadow > 1) p.shade.setAttribute('rx', f1(r * (1.08 + 0.1 * (STYLE.padShadow - 1))));
      p.styled = true;
    } else if (p.styled) { p.g.style.filter = ''; p.shade.style.opacity = ''; p.styled = false; }
  }

  // Each frame: the water moves the pads, and anything at the surface pushes them.
  padStep(dt, time) {
    const bodies = [];
    for (const k of this.koi) {
      if (k.leap || k.fry || k.fade < 0.3) continue;
      const sh = 1 - k.z / 0.42;
      if (sh > 0) bodies.push({ k, sh, pts: Pond.body(k), vx: Math.cos(k.h) * k.v, vy: Math.sin(k.h) * k.v });
    }
    const T = this.shell;
    if (T && T.up > 0.6) bodies.push({ sh: T.up, pts: [[T.x, T.y, 24 * T.s]], vx: 0, vy: 0 });
    for (const p of this.lilies) {
      const w = this.sample(p.x, p.y);
      // carried by the water and pulled back by the stem, slowly, the way a pad drifts
      p.vx += (w.px * 70 - (p.x - p.ax) * 1.5 - p.vx * 1.2) * dt;
      p.vy += (w.py * 70 - (p.y - p.ay) * 1.5 - p.vy * 1.2) * dt;
      p.va += ((w.px * Math.sin(p.ph) - w.py * Math.cos(p.ph)) * 60 + Math.sin(time * 0.13 + p.ph) * 0.8 - p.a * 0.12 - p.va * 0.9) * dt;
      p.h += (w.h - p.h) * Math.min(1, dt * 6);
      p.dv += (-p.dip * 26 - p.dv * 4.5) * dt;
      // bumped: by a koi just under the surface, a dead one afloat, the turtle
      for (const B of bodies) {
        let over = 0, nx = 0, ny = 0;
        for (const [qx, qy, qr] of B.pts) {
          const dx = (qx - p.x), dy = (qy - p.y) / SQ, d = Math.hypot(dx, dy) || 0.01, o = p.r + qr * 0.5 - d;
          if (o > over) { over = o; nx = dx / d; ny = dy / d; }
        }
        if (over <= 0) continue;
        const push = Math.min(over, 14) * B.sh;
        // shoved mostly aside, not along: the koi slides under its edge, lifting it
        const sp = Math.hypot(B.vx, B.vy) || 1, ux = B.vx / sp, uy = B.vy / sp, al = -nx * ux - ny * uy * SQ;
        const sx = -nx - 0.75 * al * ux, sy = -ny * SQ - 0.75 * al * uy;
        p.vx += sx * push * 55 * dt; p.vy += sy * push * 55 * dt;
        p.va += (B.vx * -ny + B.vy * nx) * 2 * B.sh * dt;               // a glancing bump turns it
        p.dv -= push * 0.25 + Math.hypot(B.vx, B.vy) * 0.01 * B.sh;
        if (B.k && B.k.alive) B.k.v *= 1 - 0.25 * B.sh * Math.min(1, over / 12);   // it noses through, a little slowed
        if (push > 2.5 && time - p.hit > 1.4) {
          p.hit = time;
          this.ring(this.water, p.x - nx * p.r * 0.9, p.y - ny * p.r * 0.9 * SQ, Math.hypot(B.vx, B.vy) > 45 ? '' : 'faint');
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.dip += p.dv * dt;
      this.drawPad(p);
    }
    // pads do not ride over one another
    for (let i = 0; i < this.lilies.length; i++) for (let j = i + 1; j < this.lilies.length; j++) {
      const a = this.lilies[i], b = this.lilies[j], dx = b.x - a.x, dy = (b.y - a.y) / SQ, d = Math.hypot(dx, dy) || 0.01, o = a.r + b.r - d;
      if (o > 0) { const m = Math.min(o, 3) * 0.5; a.x -= dx / d * m; a.y -= dy / d * m * SQ; b.x += dx / d * m; b.y += dy / d * m * SQ; }
    }
  }

  // The lily pad at a point, if any.
  padAt(x, y) {
    return (this.lilies || []).find(p => Math.hypot(x - p.x, (y - p.y) / SQ) < p.r);
  }

  // The moon's light lying on the water, broken into slivers. Still water holds it nearly
  // whole; a ring passing through, or a koi just under it, breaks it up and scatters it.
  moonStep(dt, time) {
    if (!this.isNight) return;
    if (!this.slivers) this.slivers = [...this.moon.querySelectorAll('.mo-s')].map((e, i) => ({ e, i, cx: +e.getAttribute('cx'), cy: +e.getAttribute('cy'), rx: +e.getAttribute('rx'), o: +(e.style.opacity || 0.4) }));
    this.moonKick = (this.moonKick || 0) * Math.exp(-dt * (this.moonCalm || 1.6));
    if (this.moonKick < 0.1) this.moonCalm = 0;
    const mx = this.mx || 0, my = this.my || 0;
    for (const S of this.slivers) {
      const w = this.sample(mx + S.cx, my + S.cy), a = Math.min(1.6, w.a * 0.9 + Math.abs(w.h) * 0.8 + this.moonKick);
      const i = S.i, ph = time * (1.3 + (i % 5) * 0.17) + i * 2.1;
      // a calm shimmer always; stirred up, the slivers swing apart, shorten and flicker
      const swing = (0.9 + 7 * a) * Math.sin(ph) * (i % 2 ? 1 : -1) + w.px * 9;
      const len = 1 + 0.1 * Math.sin(ph * 0.7) - 0.35 * Math.min(1, a) * Math.abs(Math.sin(ph * 1.9));
      const flick = 1 - 0.55 * Math.min(1, a) * Math.abs(Math.sin(ph * 2.7 + i));
      S.e.setAttribute('cx', (S.cx + swing).toFixed(2));
      S.e.setAttribute('cy', (S.cy + w.h * 2.2 + a * 1.4 * Math.sin(ph * 1.3)).toFixed(2));
      S.e.setAttribute('rx', Math.max(0.6, S.rx * len).toFixed(2));
      S.e.style.opacity = (S.o * flick).toFixed(3);
    }
  }

  // A breath of bubbles from a koi deep down: they rise, swelling a little and catching the
  // light as they near the surface, and burst there in tiny rings.
  bubbles(x, y, z = 0.8, n = 0) {
    if (this.still || this.bub.childNodes.length > 24) return;
    n = n || 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.later(() => {
      const b = svg('circle', { class: 'bubble' });
      this.bub.append(b);
      const B = { x: x + rand(-3, 3), y: y + rand(-3, 3), t: 0, life: 0.6 + z * 1.8, r: rand(1, 2.1), ph: rand(0, TAU) };
      this.acts.push((dt, time) => {
        B.t += dt;
        const p = B.t / B.life;
        if (p >= 1) { b.remove(); this.ring(this.water, B.x, B.y, 'rain'); return false; }
        B.x += Math.sin(time * 5 + B.ph) * 6 * dt;
        b.setAttribute('cx', f1(B.x)); b.setAttribute('cy', f1(B.y));
        b.setAttribute('r', (B.r * (0.55 + 0.45 * p)).toFixed(2));
        b.style.opacity = (0.25 + 0.65 * p).toFixed(2);
      });
    }, i * rand(140, 320));
  }

  // Top of the open water: just below the lowest card on the table.
  openTop() {
    const [, H] = this.size(), L = this.table.L;
    let low = H * 0.45;
    if (L) for (const c of this.table.cards.values()) low = Math.max(low, c.y + L.ch);
    return Math.min(low + 24, H * 0.82);
  }

  night() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }

  // Points down another koi's body, with how wide it is there (from its last drawn shape).
  static body(o) {
    const sp = o.sp || o.spine(), out = [];
    for (let n = 0; n <= SEG; n += 2) out.push([sp[n][0], sp[n][1], halfWidth(n / SEG) * o.L * 2 * (o.girth || 1)]);
    return out;
  }

  // Which way to steer, and how much to slow, to keep clear of the other koi: points just
  // ahead of the nose are kept a body's width from every other body.
  avoid(k, dt = 1 / 60) {
    const c = Math.cos(k.h), s = Math.sin(k.h), gap = k.L * 0.3 + 10;
    let turn = 0, slow = 1;
    for (const o of this.koi) {
      if (o === k || o.fry || Math.abs(o.z - k.z) > 0.5) continue;            // well above or below: it passes over or under
      for (const [qx, qy, r] of Pond.body(o)) for (const [f, w] of [[0.15, 1], [0.6, 0.8], [1.1, 0.5]]) {
        const px = k.x + c * k.L * f, py = k.y + s * k.L * f, d = Math.hypot(qx - px, qy - py) - r, reach = gap * 2.2;
        if (d >= reach) continue;
        const push = w * (1 - Math.max(0, d) / reach);
        const side = c * (qy - k.y) - s * (qx - k.x);                // which side of the nose it lies
        turn += (side >= 0 ? -1 : 1) * push * 1.4;
        slow = Math.min(slow, 0.35 + 0.65 * Math.max(0, d) / reach);
      }
    }
    turn = Math.max(-1.4, Math.min(1.4, turn));
    k.blocked = slow < 0.5 ? (k.blocked || 0) + (MOTION.fix ? dt * 2 : 1 / 30) : 0;       // (by the clock, not by the frame: the same on a 120 Hz screen)
    return { turn, slow, close: k.blocked };
  }

  // Where two koi still touch (one turned its tail into another, or swam up beside one at
  // rest), the water eases them apart: each drifts a little away from the other, whole,
  // a few pixels a frame, until there is clear water between them.
  settle() {
    const bodies = this.koi.map(k => { k.sp = k.spine(); return Pond.body(k); });
    for (let i = 0; i < this.koi.length; i++) for (let j = i + 1; j < this.koi.length; j++) {
      const a = this.koi[i], b = this.koi[j];
      if (a.leap || b.leap || a.fry || b.fry) continue;                   // one is in the air (fry are too small to matter)
      const dz = Math.abs(a.z - b.z);
      if (dz > 0.75) continue;                                            // far apart in depth
      let px = 0, py = 0, deep = 0;
      for (const [ax, ay, ar] of bodies[i]) for (const [bx, by, br] of bodies[j]) {
        const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || 0.001, over = ar + br + 3 - d;
        if (over > deep) { deep = over; px = dx / d; py = dy / d; }
      }
      if (deep <= 0) continue;
      if (dz > 0.4) {
        // one swims over the other: they keep their depths apart until they have passed,
        // and only if they come close in depth does the water ease them apart
        const up = a.z < b.z ? a : b, down = up === a ? b : a;
        up.z = Math.max(0, up.z - 0.012); down.z = Math.min(1, down.z + 0.012);
        if (dz > 0.52) continue;
      }
      // gently (at most about 45 pixels a second), and never out of the water: one at an
      // edge stays put and the other moves for both
      const m = Math.min(deep * 0.2, MOTION.fix ? 0.7 : 1.5);                    // (eased apart slowly: a koi is not seen sliding sideways)
      const fa = this.room(a, px, py) && !a.guide, fb = this.room(b, -px, -py) && !b.guide, wa = fa === fb ? 1 : fa ? 2 : 0, wb = fa === fb ? 1 : fb ? 2 : 0;
      a.shift(px * m * wa, py * m * wa); b.shift(-px * m * wb, -py * m * wb);
    }
  }

  // Whether a koi may be moved this way without leaving the water.
  room(k, dx, dy) {
    const [W, H] = this.size(), m = k.L * 0.4, x = k.x + dx * 4, y = k.y + dy * 4;
    return x > m && x < W - m && y < H - m * 0.5 && y > this.openTop() - k.L * 0.5;
  }

  // Somewhere in open water, within `reach` of the koi, away from the edges.
  spot(k, reach) {
    const [W, H] = this.size(), top = this.openTop(), m = k.L * 0.6;
    for (let i = 0; i < 8; i++) {
      const a = rand(0, TAU), r = rand(reach * 0.3, reach);
      const x = k.x + Math.cos(a) * r, y = k.y + Math.sin(a) * r;
      if (x > m && x < W - m && y > top && y < H - m * 0.6 && !this.crowded(k, x, y)) return [x, y];
    }
    return [rand(m, W - m), rand(top, Math.max(top + 1, H - m))];
  }

  crowded(k, x, y, f = 0.8) {
    return this.koi.some(o => o !== k && (Math.hypot(o.x - x, o.y - y) < (o.L + k.L) * f || (o.mode !== 'rest' && o.target && Math.hypot(o.target[0] - x, o.target[1] - y) < (o.L + k.L) * f)));
  }

  // Where a koi goes when it simply swims: mostly anywhere, but now and then back to where
  // you usually tap, once it has learned that (Jack's "they learn your spot").
  wander(k, reach) {
    const S = this.home;
    if (S && S.n >= 5 && !k.visitor && Math.random() < 0.3) {
      const [W, H] = this.size(), top = this.openTop();
      const x = S.x * W + rand(-45, 45), y = top + S.y * (H - top) + rand(-35, 35);
      if (!this.crowded(k, x, y)) return this.inWater(k, x, y);
    }
    return this.spot(k, reach);
  }

  // Remembers where taps land, as a slowly moving average.
  learn(x, y) {
    const [W, H] = this.size(), top = this.openTop();
    if (y < top) return;
    const sx = x / W, sy = (y - top) / Math.max(1, H - top), S = this.home || { x: sx, y: sy, n: 0 };
    const w = S.n ? 0.15 : 1;
    this.home = { x: S.x + (sx - S.x) * w, y: S.y + (sy - S.y) * w, n: Math.min(99, S.n + 1) };
    store.set('pond:spot', this.home);
  }

  frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < 30) return;                       // about 30 frames a second is plenty
    const dt = Math.min(0.06, (now - (this.last || now)) / 1000);
    this.last = now;
    const time = now / 1000, t0 = performance.now();
    for (const w of this.waves) w.t += dt;
    this.waves = this.waves.filter(w => w.t < w.life);
    this.tend(dt);
    this.acts = this.acts.filter(a => a(dt, time) !== false);
    for (const k of this.koi) k.step(dt, time);
    this.settle();
    for (const k of this.koi) {
      // a visitor sent away on a new deal sinks out of sight
      if (k.sinking) { k.fade -= dt / 2.6; if (k.fade <= 0) { this.part(k); continue; } }
      k.draw();
    }
    this.playStep(dt, time);
    this.padStep(dt, time);
    this.moonStep(dt, time);
    if (this.real) {
      const R = this.real;
      R.size(this.water.clientWidth || this.size()[0], this.water.clientHeight || this.size()[1]);
      R.paint(this.isNight);
      R.step(dt); R.draw(this.isNight);
    }
    // the deeper koi are drawn first, so one passing over another is seen over it
    const order = this.koi.filter(k => k.g.parentNode === this.school).sort((a, b) => b.z - a.z);
    if (order.some((k, i) => this.school.children[i] !== k.g)) for (const k of order) this.school.append(k.g);
    // a visitor on its way out is gone once it is past the edge
    const [W] = this.size();
    for (const k of this.koi.slice()) if (k.mode === 'leave' && (k.x < -k.L * 1.5 || k.x > W + k.L * 1.5)) this.part(k);
    if (!document.hidden) {
      this.frameMs.push(performance.now() - t0); if (this.frameMs.length > 120) this.frameMs.shift();
      this.gaps.push(dt * 1000); if (this.gaps.length > 90) this.gaps.shift();      // the time between drawn frames
    }
  }

  // A ring on the water: a bright crest with its dark trough just inside, and a second,
  // fainter pair following, spreading and thinning as it goes. On the water layer it lies
  // over the koi; on the top layer, over the cards.
  ring(layer, x, y, cls = '') {
    if (this.still) return;
    const kind = cls.split(' ').find(c => RINGS[c]) || '', K = RINGS[kind];
    // real water: the drop goes into the simulation, which makes its own rings. The
    // floats still feel it (this.waves), and rings over the cards are still drawn.
    if (this.real) {
      const s = this.tapPower ?? 0.6; this.tapPower = null;
      this.real.drop(x, y, s, kind);
      if (layer !== this.top) { if (this.waves.length < 40) this.waves.push({ x, y, t: 0, life: K.life, max: K.r, amp: K.amp }); return; }
    }
    const g = svg('g', { class: 'ring ' + cls }), parts = [];
    for (let i = 0; i < (K.twin ? 2 : 1); i++) {
      const crest = svg('ellipse', { class: 'crest' }), trough = svg('ellipse', { class: 'trough' });
      g.append(trough, crest);
      parts.push([crest, trough, i]);
    }
    (layer === this.top ? this.air : this.rip).append(g);
    let t = 0;
    const life = K.life * rand(0.9, 1.1), max = K.r * rand(0.85, 1.15);
    // and the water itself moves: everything afloat feels it as it passes
    if (this.waves.length < 40) this.waves.push({ x, y, t: 0, life, max, amp: K.amp });
    this.acts.push(dt => {
      t += dt;
      const p = Math.min(1, t / life);
      if (p >= 1 || !g.isConnected) { g.remove(); return false; }
      for (const [crest, trough, i] of parts) {
        const q = Math.max(0, p - i * 0.18) / (1 - i * 0.18), r = 2 + max * (1 - (1 - q) ** 2.2);
        const o = K.o * (q < 0.1 ? q / 0.1 : (1 - q) ** 1.3) * (i ? 0.55 : 1), w = K.w * (1 - 0.6 * q);
        for (const [e, dr] of [[crest, 0], [trough, -Math.max(1.2, w * 1.4)]]) {
          e.setAttribute('cx', f1(x)); e.setAttribute('cy', f1(y));
          e.setAttribute('rx', f1(Math.max(0.5, r + dr))); e.setAttribute('ry', f1(Math.max(0.3, (r + dr) * SQ)));
          e.setAttribute('stroke-width', w.toFixed(2));
          e.style.opacity = o.toFixed(3);
        }
      }
    });
  }

  drip() {
    const [W, H] = this.size(), top = this.openTop();
    if (!document.hidden) this.ring(this.water, rand(0.1, 0.9) * W, rand(top, H - 20), 'faint');
    this.later(() => this.drip(), rand(7000, 14000));
  }

  // Once a second: the moon's place, rain after a long pause, petals on a streak, and the
  // dragonfly.
  tick() {
    this.later(() => this.tick(), 1000);
    const now = performance.now();
    this.isNight = this.night();
    this.fit();
    if (document.hidden) return;
    if (!this.raining && !this.ending && now - this.idleAt > 40000) this.rain();
    if ((this.streak || 0) >= 3 && Math.random() < 1 / 25) this.petal();
    this.watchKing(now);
    this.playTick(now / 1000);
    this.lifeTick();
    // now and then, as real koi do, one jumps clean out of the water (about every three minutes)
    if (!this.ending && Math.random() < 1 / 180) { const k = pick(this.koi.filter(k => k.alive && !this.busy(k))); if (k) this.leapNow(k); }
  }

  // ---- what the cards do to the water ----

  // A card has just landed. `to` is the pile it went to.
  moved(id, to) {
    this.wake();
    if (id === KING_OF_HEARTS) this.flyOff();
    if (this.dead || this.still) return;
    this.later(() => {
      const t = this.table, L = t.L;
      if (!L) return;
      let x, y;
      const c = id == null ? null : t.cards.get(id);
      if (c) { x = c.x + L.cw / 2; y = c.y + L.ch / 2; }
      else if (L.piles[to]) { x = L.piles[to].x + L.cw / 2; y = L.piles[to].y + L.ch / 2; }
      else return;
      this.ring(this.top, x, y);
      if (id !== KING_OF_HEARTS && this.flyNear(x, y)) this.flyHop();     // a card landing right beside the dragonfly
      if (to && to[0] === 'f') {
        // a king home finishes a suit: a koi leaps for it. Otherwise one comes up to see,
        // and once in a while it leaps too
        const c2 = id != null && this.game && this.game.state && this.game.state.piles[to];
        const king = c2 && c2.length === 13;
        if (king) this.shootingStar();
        if (king || Math.random() < 0.12) { const k = this.koi.filter(k => k.alive && !this.busy(k)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (k) { this.leapNow(k, king ? 1.25 : 1); return; } }
        this.visit(x);
      }
    }, 70);
  }

  // A card was lifted off the water: a ring spreads from where it lay.
  lifted(c) {
    this.wake();
    const L = this.table.L;
    if (c && (c.id === KING_OF_HEARTS || (this.fly && this.fly.card === c))) this.flyOff(true);
    if (this.dead || this.still || !L || !c) return;
    this.ring(this.top, c.x + L.cw / 2, c.y + L.ch * 0.55, 'lift');
  }

  // A card being carried (dx, dy from where it lay), or null when it is let go. Now and
  // then the nearest koi follows it, keeping under it in the open water.
  carried(c, dx = 0, dy = 0) {
    const L = this.table.L;
    if (!c) {
      const k = this.follower;
      this.follower = undefined;
      if (k && k.mode === 'follow') { k.mode = 'rest'; k.wait = rand(1.5, 4); }
      return;
    }
    if (c.id === KING_OF_HEARTS || (this.fly && this.fly.card === c)) this.flyOff();
    if (this.dead || this.still || !L) return;
    if (this.follower === undefined) {
      const x = c.x + dx + L.cw / 2;
      const pool = this.koi.filter(k => k.alive && !this.busy(k));
      pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
      this.follower = Math.random() < 0.65 && pool[0] || null;
      if (this.follower) { const k = this.follower; k.mode = 'follow'; k.path = null; k.turn = rand(1.6, 2.2); k.target = [k.x, k.y]; }
    }
    const k = this.follower;
    if (k && k.mode === 'follow') k.target = this.inWater(k, c.x + dx + L.cw / 2, Math.max(this.openTop() + k.L * 0.3, c.y + dy + L.ch * 0.8));
  }

  // Busy: in a scene, eating, following, or on its way out.
  busy(k) { return k.mode === 'circle' || k.mode === 'feed' || k.mode === 'follow' || k.mode === 'leave' || !!k.leap; }

  // Hint (Jack's "koi as hints"): the koi nearest the card to move swims to the open water
  // under it and stops facing the place it goes. The ripple hint on the cards stays too,
  // and is all there is when no koi is alive.
  hint(h) {
    const t = this.table, L = t.L;
    if (this.dead || this.still || !L || !h || !h.lift || !h.lift.length || !this.game) return;
    const piles = this.game.state.piles, [pile, index] = h.lift[0], p = piles[pile] || [];
    const v = p[Math.max(0, index)], c = v != null && t.cards.get(v >> 1);
    if (!c) return;
    const sx = c.x + L.cw / 2;
    let tx = sx, ty = 0;
    const a = h.aim && h.aim[0], ap = a && piles[a], tc = ap && ap.length && t.cards.get(ap[ap.length - 1] >> 1);
    if (tc) { tx = tc.x + L.cw / 2; ty = tc.y + L.ch / 2; } else if (a && L.piles[a]) { tx = L.piles[a].x + L.cw / 2; ty = L.piles[a].y + L.ch / 2; }
    const pool = this.koi.filter(k => k.alive && !this.busy(k));
    if (!pool.length) return;
    pool.sort((p1, p2) => Math.abs(p1.x - sx) - Math.abs(p2.x - sx));
    const k = pool[0], [W, H] = this.size(), top = this.openTop();
    const sy = Math.min(H - k.L * 0.4, top + k.L * 0.45), x = Math.max(k.L * 0.5, Math.min(W - k.L * 0.5, sx));
    const dir = Math.atan2(ty - sy, tx - x);
    // come at it from below and a little behind, so it arrives nose up, leaning the way the
    // card goes
    const way = this.inWater(k, x - Math.cos(dir) * k.L * 0.6, sy + k.L * 1.2);
    if (Math.hypot(k.x - x, k.y - sy) < k.L * 2) { k.visit(x, sy); k.path = []; }    // already close: straight there
    else { k.visit(way[0], way[1]); k.path = [[x, sy]]; }
    k.guide = true;                                   // shows the way: it does not give up when others are near
    k.cruise = rand(55, 70);
    k.turn = 2.6;
    k.after = rand(3, 5);
    this.wake();
  }

  // ---- touch: taps, presses, circles ----

  // A press on open water (from CardTable), followed until the finger lifts: a short tap,
  // a long press (a koi says its name), or a path drawn on the water (a circle, the koi
  // swim it).
  press(e) {
    if (this.dead) return;
    const b = this.water.getBoundingClientRect(), board = this.table.board;
    const at = ev => [ev.clientX - b.left, ev.clientY - b.top];
    const P = { id: e.pointerId, pts: [at(e)], len: 0, force: this.force(e), long: false, t0: performance.now() };
    this.strokeStart(P, P.pts[0][0], P.pts[0][1]);
    const move = ev => {
      if (ev.pointerId !== P.id) return;
      const f = this.force(ev);
      if (f != null) P.force = Math.max(P.force || 0, f);
      const p = at(ev), q = P.pts[P.pts.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < 4) return;
      P.len += d; P.pts.push(p);
      this.strokeMove(P, p[0], p[1], q);                      // a wake, and the water moves with it
    };
    const up = ev => {
      if (ev.pointerId !== P.id) return;
      P.end();
      if (this.strokeEnd(P)) return;                          // a pad dragged, a fingertip, a whirlpool
      if (ev.type === 'pointercancel' && P.len < 60) return;
      if (P.long && P.len < 30) return;
      if (P.len < 14) this.tap(P.pts[0][0], P.pts[0][1], P.force, performance.now() - P.t0);
      else this.shape(P);
    };
    P.end = () => {
      clearTimeout(P.timer); this.timers.delete(P.timer);
      sound.water.swipeEnd();
      if (P.whirled) sound.water.whirlEnd(P.whirlX);
      board.removeEventListener('pointermove', move);
      board.removeEventListener('pointerup', up);
      board.removeEventListener('pointercancel', up);
      if (this.pressing === P) this.pressing = null;
    };
    if (this.pressing) this.pressing.end();
    this.pressing = P;
    board.addEventListener('pointermove', move);
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', up);
    // held still on a koi (or the turtle): its name. Held anywhere else, or moved at all, it
    // is still a tap or a path, however slowly it starts.
    P.timer = this.later(() => { if (P.len < 8 && this.pressing === P && this.held(P.pts[0][0], P.pts[0][1])) P.long = true; }, 600);
  }

  // How hard a press is, 0 to 1, where the device can tell; null where it cannot. iPhone
  // Safari reports nothing useful for a finger (0, or the same 0.5 every time); a pen,
  // some Android phones, and an App Store build do. An App Store build passes the real
  // value through window.ArcadeNative.pressure(event), if it defines that. Readings
  // count as real only once they have varied.
  force(e) {
    const N = typeof window !== 'undefined' && window.ArcadeNative;
    if (N && typeof N.pressure === 'function') {
      const p = N.pressure(e);
      if (typeof p === 'number') { this.native = true; return Math.max(0, Math.min(1, p)); }
    }
    if (!e || e.pointerType === 'mouse' || !(e.pressure > 0) || e.pressure === 0.5) return null;
    this.feel.add(Math.round(e.pressure * 20));
    return this.feel.size >= 3 ? e.pressure : null;
  }

  // A tap on open water, in page coordinates (kept for checks and older callers).
  tapAt(cx, cy, force = null) {
    const b = this.water.getBoundingClientRect();
    this.tap(cx - b.left, cy - b.top, force);
  }

  // A tap on open water, in the pond's own coordinates.
  tap(x, y, force = null, ms) {
    if (this.dead || this.still) return;
    const now = performance.now() / 1000;
    this.wake();
    // a quick, firm tap drops a bigger train of rings than a slow touch (Jack's pick)
    this.tapPower = force != null ? Math.min(1, 0.2 + 0.8 * force) : ms != null ? Math.max(0.15, Math.min(1, 1.3 - ms / 350)) : 0.6;
    this.ring(this.water, x, y);
    this.hearTap(x, y, force, ms);
    this.learn(x, y);
    if (this.atMoon(x, y)) { this.moonCalm = 0.5; return; }
    if (this.tapTurtle(x, y)) return;
    if (this.frogAt(x, y)) { this.frogTouch(x, y); return; }
    if (this.striderTouch(x, y)) return;
    const ice = this.iceAt(x, y);
    if (ice) { this.crackIce(ice, x, y); return; }
    // after many deals, the oldest koi comes up to greet the first tap of a new one
    if (this.greet) { const k = this.greet; this.greet = null; if (k.alive && !this.busy(k)) { this.beg(k, x, y); return; } }
    const hit = this.koiAt(x, y);
    if ((!hit || this.food.some(f => !f.gone && Math.hypot(f.x - x, f.y - y) < 6)) && this.tapFood(x, y)) return;
    // a pad: it dips, tips, spins or lurches (pondplay.js)
    const pad = !hit && this.padAt(x, y);
    if (pad) { this.tapPad(pad, x, y); return; }
    if (hit) {
      if (!hit.alive) { hit.shift(rand(-2, 2), rand(-2, 2)); return; }           // a dead koi only bobs
      if (hit.visitor) { this.tapKoi(hit, x, y); return; }                        // visitors cannot be hurt
      // too hard: where pressure can be felt, three hard presses (within four seconds);
      // elsewhere, three quick taps (within two)
      const felt = force != null && (this.native || this.feel.size >= 3);
      if (!felt || force >= 0.8) hit.pokes = hit.pokes.filter(t => now - t < (felt ? 4 : 2)).concat(now);
      if (hit.pokes.length >= 3) { hit.kill(); this.remember(); this.reviveLater(); return; }
      this.tapKoi(hit, x, y);
      return;
    }
    // now and then the tap drops food: a few pellets, scattered a little, from a small
    // handful each deal
    const fed = this.pellets > 0 && Math.random() < this.chance;
    this.chance = rand(0.2, 0.5);
    if (fed) {
      const n = Math.min(this.pellets, 1 + Math.floor(Math.random() * 3));
      this.pellets -= n;
      this.fedAt = performance.now() / 1000;
      for (let i = 0; i < n; i++) this.drop(x + rand(-9, 9), y + rand(-7, 7));
    }
    for (const k of this.koi) {
      if (!k.alive || this.busy(k)) continue;
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < k.L * 0.9 && k.z < 0.75) k.startle(x, y);                         // too close: a splash beside it (deep down, it hardly feels it)
      else if (!fed && d < 220 && Math.random() < 0.55) k.look(x, y);
    }
  }

  // A press held still: a koi there says its name and age.
  held(x, y) {
    if (this.dead) return;
    if (this.moonAt(x, y)) { this.wish(x, y); return true; }       // a wish: a coin for the bottom
    const k = this.koiAt(x, y);
    if (k) { this.tag(k.x, k.y - k.L * 0.45, KINDS[k.kind].name + ' · ' + this.age(k)); return true; }
    if (this.turtleAt(x, y, true)) { this.tag(this.shell.x, this.shell.y - 34, 'Kame · older than the pond'); return true; }
    return false;
  }

  age(k) {
    if (k.visitor) return 'just visiting';
    if (!k.alive) return 'back next deal';
    const n = this.ages[k.kind] || 0;
    return n === 0 ? 'first game' : n === 1 ? '1 game old' : n + ' games old';
  }

  tag(x, y, text) {
    const t = el('div', { class: 'pond-tag', text });
    const [W] = this.size();
    t.style.left = Math.max(60, Math.min(W - 60, x)) + 'px'; t.style.top = Math.max(16, y) + 'px';
    this.top.append(t);
    t.addEventListener('animationend', () => t.remove(), { once: true });
    if (this.still) this.later(() => t.remove(), 2600);
  }

  // A path drawn on the water. A rough circle: the koi swim it, a while.
  traced(pts) {
    if (this.dead || this.still || pts.length < 8 || this.ending) return;
    const n = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n;
    const rs = pts.map(p => Math.hypot(p[0] - cx, p[1] - cy)), r = rs.reduce((a, b) => a + b, 0) / n;
    const spread = Math.sqrt(rs.reduce((a, b) => a + (b - r) ** 2, 0) / n) / (r || 1);
    let sweep = 0;
    for (let i = 1; i < n; i++) sweep += wrap(Math.atan2(pts[i][1] - cy, pts[i][0] - cx) - Math.atan2(pts[i - 1][1] - cy, pts[i - 1][0] - cx));
    // a finger's circle is rarely round or closed: an oval, a spiral, a loop that stops short
    // all count, as long as it goes most of the way round
    const shut = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < r * 1.5 || Math.abs(sweep) > TAU * 0.95;
    if (r < 22 || spread > 0.5 || Math.abs(sweep) < TAU * 0.72 || !shut) return;
    this.swimRing(cx, cy, r, Math.sign(sweep));
    return true;
  }

  swimRing(cx, cy, r, dir) {
    const live = this.koi.filter(k => k.alive && k.mode !== 'leave');
    const start = live.length ? Math.atan2(live[0].y - cy, live[0].x - cx) : 0, w = dir * Math.min(1.3, 55 / r);
    live.forEach((k, i) => { k.mode = 'circle'; k.path = null; k.turn = 2; k.ring = { x: cx, y: cy, r, w, sy: 1, a: start - i * TAU / live.length * dir }; });
    this.ring(this.water, cx, cy, 'win');
    const ring = live.map(k => k.ring);
    this.later(() => { for (const k of live) if (k.mode === 'circle' && ring.includes(k.ring)) { k.mode = 'swim'; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); } }, rand(7000, 9000));
  }

  // ---- the mini game ----

  // A point a koi may swim to, kept in open water.
  inWater(k, x, y) {
    const [W, H] = this.size(), m = k.L * 0.5, top = this.openTop();
    return [Math.max(m, Math.min(W - m, x)), Math.max(top, Math.min(H - m * 0.6, y))];
  }

  // The koi at a point, if any (its body, a little generously).
  koiAt(x, y) {
    let best = null, bd = 1e9;
    for (const k of this.koi) for (const [qx, qy, r] of Pond.body(k)) {
      const d = Math.hypot(qx - x, qy - y) - r - 6;
      if (d < 0 && d < bd) { bd = d; best = k; }
    }
    return best;
  }

  drop(x, y) {
    const r = rand(3, 4.2), dot = svg('circle', { class: 'pellet', cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1), fill: 'url(#pa-pellet)' });
    this.feed.append(dot);
    this.food.push({ x, y, r, el: dot, age: 0, float: rand(4.5, 7), sink: rand(4, 5.5), vx: rand(-2, 2), vy: rand(-1.5, 1.5), gone: false, depth: 0 });
  }

  // Food drifts, then sinks and fades; hungry koi notice it and go for it.
  tend(dt) {
    for (const f of this.food) {
      f.age += dt;
      if (f.suck) {
        // drawn in: it slides to the koi's lips, and is gone into it
        const S = f.suck, k = S.k;
        S.t += dt;
        const u = Math.min(1, S.t / S.dur), e = u * u * (3 - 2 * u), mx = k.x + Math.cos(k.h) * k.L * 0.005, my = k.y + Math.sin(k.h) * k.L * 0.005;
        f.x = S.x0 + (mx - S.x0) * e; f.y = S.y0 + (my - S.y0) * e;
        f.el.setAttribute('cx', f.x.toFixed(1)); f.el.setAttribute('cy', f.y.toFixed(1)); f.el.setAttribute('r', (S.r0 * (1 - 0.55 * e)).toFixed(2));
        if (u >= 1 || !k.alive) {
          if (!k.alive) { f.suck = null; continue; }
          k.sucking = Math.max(0, (k.sucking || 0) - 1);
          this.eat(f, k);
          if (!k.sucking && k.mode === 'feed') k.afterMeal();
        }
        continue;
      }
      const s = Math.max(0, (f.age - f.float) / f.sink);
      if (s >= 1) { f.gone = true; f.el.remove(); continue; }
      // afloat it rides the water: rings push it out, a koi coming up under it lifts and
      // shoves it (not the one about to eat it), pads turn it aside. Sinking, the surface lets
      // it go.
      const free = 1 - Math.min(1, s * 3), w = this.sample(f.x, f.y, this.koi.find(k => k.food === f));
      f.vx += (w.px * 55 * free - f.vx * 0.6) * dt; f.vy += (w.py * 55 * free - f.vy * 0.6) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      for (const p of this.lilies) {
        const dx = f.x - p.x, dy = (f.y - p.y) / SQ, d = Math.hypot(dx, dy) || 0.01, o = p.r + 2 - d;
        if (o > 0 && free > 0.5) { f.x += dx / d * o; f.y += dy / d * o * SQ; }
      }
      if (s > 0 && f.el.parentNode !== this.sunk) this.sunk.append(f.el);         // under the surface now
      f.el.setAttribute('cx', f.x.toFixed(1)); f.el.setAttribute('cy', (f.y + w.h * 0.8 * free).toFixed(1));
      f.el.setAttribute('r', (f.r * (1 - 0.45 * s) * (1 + 0.12 * w.h * free)).toFixed(2));
      f.el.style.opacity = (1 - s * 0.9).toFixed(2);
      f.depth = s;
    }
    this.food = this.food.filter(f => !f.gone);
    if (!this.food.length) return;
    for (const k of this.koi) {
      if (!k.alive || this.busy(k) || k.sated > 0) continue;
      let best = null, bd = 1e9;
      for (const f of this.food) {
        const d = Math.hypot(f.x - k.x, f.y - k.y), sense = 460 * (1 - 0.5 * (f.depth || 0));
        const taken = f.suck || this.koi.some(o => o !== k && o.food === f && Math.hypot(f.x - o.x, f.y - o.y) < d);
        if (d < sense && d < bd && !taken) { bd = d; best = f; }
      }
      if (best && Math.random() < dt * (k.mode === 'flee' ? 1.2 : 4)) k.hunt(best);                     // a moment to notice it
    }
  }

  // A koi sucks in the pellet at its lips (MOTION.feed): at the surface the water dimples
  // and draws in toward its mouth, so a pellet close beside goes in with it.
  suck(k, f) {
    const go = o => { o.suck = { k, t: 0, dur: rand(0.14, 0.2) * (o === f ? 1 : 1.3), x0: o.x, y0: o.y, r0: o.r * (1 - 0.45 * Math.max(0, (o.age - o.float) / o.sink)) }; k.sucking = (k.sucking || 0) + 1; };
    go(f);
    k.gape = Math.max(k.gape, 0.6); k.gapeTo = 1;
    const top = (f.depth || 0) < 0.15, reach = k.L * 0.45 + 8;
    if (top && this.real) this.real.poke(k.x + Math.cos(k.h) * 3, k.y + Math.sin(k.h) * 3, 1.6, -0.05);
    let n = 0;
    for (const o of this.food) {
      if (o === f || o.gone || o.suck || n >= 2 || Math.abs((o.depth || 0) - (f.depth || 0)) > 0.2) continue;
      const d = Math.hypot(o.x - k.x, o.y - k.y), ang = Math.abs(wrap(Math.atan2(o.y - k.y, o.x - k.x) - k.h));
      if (d < reach && ang < 1.2) { go(o); n++; for (const q of this.koi) if (q !== k && q.food === o) q.food = null; }
      else if (top && d < reach * 2) { o.vx += (k.x - o.x) / d * 14; o.vy += (k.y - o.y) / d * 14; }      // further off: drawn a little toward it
    }
  }

  eat(f, k) {
    f.gone = true; f.el.remove();
    // at the surface: a gulp, the mouth breaking the water with a small pop of drops. Below
    // it: a puff of bubbles.
    if ((f.depth || 0) < 0.15) this.splashAt(f.x, f.y, 'gulp');
    else { this.ring(this.water, f.x, f.y, 'faint'); this.bubbles(f.x, f.y, 0.4, 2); }
    if (!k.visitor) {
      this.fed[k.kind] = (this.fed[k.kind] || 0) + 1;
      store.set('pond:fed', this.fed);
      k.grow(this.fed[k.kind]);
    }
    // every 52nd pellet eaten, across all games, brings the golden koi
    const all = store.get('pond:eaten', 0) + 1;
    store.set('pond:eaten', all);
    if (all % 52 === 0) this.golden();
    // the last of the deal's food: whoever ate it leaps for joy
    if (!this.pellets && !this.food.some(o => !o.gone) && k.alive && Math.random() < 0.6) this.later(() => { if (k.alive && !this.busy(k)) this.leapNow(k); }, 500);
  }

  // Keeps which koi are dead, from game to game.
  remember() { store.set('pond:dead', this.koi.filter(k => !k.alive).map(k => k.kind)); }

  // While any koi is dead, one comes back by itself every three to five minutes.
  reviveLater() {
    if (this.reviving || this.dead || !this.koi.some(k => !k.alive)) return;
    this.reviving = true;
    this.later(() => {
      this.reviving = false;
      const dead = this.koi.filter(k => !k.alive);
      if (dead.length && !this.ending) { const k = pick(dead); this.bringBack(k); this.remember(); }
      this.reviveLater();
    }, rand(180000, 300000));
  }

  bringBack(k) {
    if (k.alive) return;
    k.revive(); k.draw();
    this.ages[k.kind] = 0;
    store.set('pond:age', this.ages);
    this.ring(this.water, k.x, k.y, 'faint');
  }

  // A new deal: koi that lived through the last one are a game older; dead ones come back
  // (Jack's "2b"); a fresh handful of food; and, rarely, the turtle. The hidden visitors
  // belong to the game they came in (Jack, 2026-12-08: "Ghost koi and other similar Easter
  // eggs should not persist across deals"): the ghost sinks out of sight, the golden koi
  // swims off, the turtle goes down.
  dealt() {
    if (this.dead) return;
    this.clearEnding();
    for (const k of this.koi) if (k.visitor && !k.fry) this.dismiss(k);
    this.playDeal();
    this.shy = null; this.king = null; if (this.fly) this.flyOff(); this.shy = null; this.mateGone = false;
    if (this.shell) this.shell.dive();
    for (const k of this.koi) if (!k.visitor) {
      if (k.alive) this.ages[k.kind] = (this.ages[k.kind] || 0) + 1;
      else this.bringBack(k);
    }
    store.set('pond:age', this.ages);
    this.remember();
    this.pellets = 8 + Math.floor(Math.random() * 5);
    this.streak = this.game && this.game.streak ? this.game.streak() : 0;
    this.wake();
    if (!this.still && Math.random() < 0.02) this.later(() => this.turtle(), rand(8000, 45000));
  }

  // ---- a long pause: rain ----

  wake() {
    this.idleAt = performance.now();
    if (this.raining && !this.raining.heavy && performance.now() - this.raining.t0 > 8000) this.rainbow();
    if (this.raining) { this.raining = null; for (const r of this.top.querySelectorAll('.ring.rain')) r.remove(); }
  }

  rain(heavy = 0) {
    if (this.still) return;
    const R = this.raining = { t0: performance.now(), heavy };
    const drop = () => {
      if (this.raining !== R) return;
      const [W, H] = this.size(), k = R.heavy ? 1 : Math.min(1, (performance.now() - R.t0) / 12000);
      if (!document.hidden) {
        const onTop = Math.random() < 0.35;
        this.ring(onTop ? this.top : this.water, rand(0, W), rand(0, H), 'rain');
      }
      this.later(drop, R.heavy ? rand(25, 60) : rand(0.6, 1.4) * (900 - 650 * k));
    };
    drop();
  }

  // ---- petals, on a win streak of three or more ----

  petal(x, y) {
    if (this.still) return;
    const [W, H] = this.size();
    const p = svg('g', { class: 'petal' });
    p.innerHTML = PETAL;
    this.over.append(p);
    const P = { x: x ?? rand(-10, W * 0.3), y: y ?? rand(H * 0.1, H * 0.9), vx: rand(5, 12), vy: rand(-2, 3), a: rand(0, 360), va: rand(-30, 30), t: 0, life: rand(18, 30), s: rand(0.8, 1.25) };
    this.acts.push((dt, time) => {
      // on the water, it goes where the water goes: rings push it, and turn it as they pass
      const w = this.sample(P.x, P.y);
      P.px = (P.px || 0) + (w.px * 40 - (P.px || 0) * 0.7) * dt; P.py = (P.py || 0) + (w.py * 40 - (P.py || 0) * 0.7) * dt;
      P.t += dt; P.x += (P.vx + P.px + Math.sin(time * 0.7 + P.a) * 3) * dt; P.y += (P.vy + P.py) * dt; P.a += (P.va + w.a * 40 * Math.sign(P.va || 1)) * dt;
      const fade = Math.min(1, P.t / 1.5, (P.life - P.t) / 3);
      p.setAttribute('transform', `translate(${P.x.toFixed(1)} ${(P.y + w.h).toFixed(1)}) rotate(${P.a.toFixed(0)}) scale(${(P.s * (1 + 0.1 * w.h)).toFixed(2)})`);
      p.style.opacity = Math.max(0, fade).toFixed(2);
      if (P.t > P.life || P.x > W + 20) { p.remove(); return false; }
    });
  }

  // ---- the hidden ones ----

  // The moon's reflection (night only): seven taps within eight seconds call up a ghost koi,
  // which stays until the next deal.
  atMoon(x, y) {
    if (!this.night()) return false;
    const b = this.moon.getBoundingClientRect(), w = this.water.getBoundingClientRect();
    const mx = b.left - w.left + b.width / 2, my = b.top - w.top + b.height / 2;
    if (!b.width || Math.hypot(x - mx, (y - my) * 1.6) > 36) return false;
    const now = performance.now();
    this.moonTaps = this.moonTaps.filter(t => now - t < 8000).concat(now);
    this.moonKick = 1;                                 // the light breaks up under the finger
    if (this.moonTaps.length >= 7 && !this.koi.some(k => k.kind === 'ghost')) { this.moonTaps = []; this.ghost(true); }
    return true;
  }

  ghost(arrive) {
    const [W, H] = this.size(), b = this.moon.getBoundingClientRect(), w = this.water.getBoundingClientRect();
    const x = arrive && b.width ? b.left - w.left + b.width / 2 : rand(0.2, 0.8) * W, y = arrive && b.width ? b.top - w.top : rand(0.7, 0.9) * H;
    const k = new Koi(this, 'ghost', x, y, true);
    k.z = arrive ? 0.05 : 0.3;
    this.koi.push(k);
    this.add(k);
    if (arrive) { this.ring(this.water, x, y, 'win'); k.mode = 'swim'; k.cruise = 20; k.turn = 0.9; k.target = this.spot(k, 200); }
  }

  // Every 52nd pellet: the golden koi swims in from one side, stays about forty seconds,
  // and swims off the other way.
  golden() {
    if (this.still || this.koi.some(k => k.kind === 'golden')) return;
    const [W, H] = this.size(), top = this.openTop(), left = Math.random() < 0.5;
    const k = new Koi(this, 'golden', left ? -40 : W + 40, rand(top + 30, H - 40), true);
    k.h = left ? 0 : Math.PI;
    k.trail = k.trail.map((p, i) => [k.x - Math.cos(k.h) * i * k.L / 10, k.y]);
    k.z = 0.16;
    this.koi.push(k);
    this.add(k);
    k.mode = 'swim'; k.cruise = 26; k.turn = 0.9; k.target = this.inWater(k, left ? W * 0.35 : W * 0.65, k.y);
    this.later(() => {
      if (!this.koi.includes(k)) return;
      const out = Math.random() < 0.5;
      k.mode = 'leave'; k.path = null; k.cruise = 24; k.turn = 0.8; k.target = [out ? -k.L * 3 : W + k.L * 3, k.y];
    }, rand(38000, 48000));
  }

  // A visitor is sent away: the ghost dives and fades out where it is; the golden koi
  // swims off the nearer side, quickly. With reduced motion, simply gone.
  dismiss(k) {
    if (this.still) { this.part(k); return; }
    const [W] = this.size();
    if (k.kind === 'ghost') { k.sinking = true; k.mode = 'swim'; k.path = null; k.cruise = 22; k.turn = 1; k.target = this.spot(k, 120); return; }
    k.mode = 'leave'; k.path = null; k.cruise = 45; k.turn = 1.4; k.target = [k.x < W / 2 ? -k.L * 3 : W + k.L * 3, k.y];
  }

  // A visitor leaves the pond.
  part(k) {
    this.koi = this.koi.filter(o => o !== k);
    k.g.remove(); k.shadow.remove();
    if (this.lastVisitor === k) this.lastVisitor = null;
  }

  // The turtle: about one deal in fifty it comes up from the deep at a slant, rowing with
  // its legs in diagonal pairs as real turtles do, and spends a while at the surface: it
  // drifts, hangs still, or noses up to a lily pad, putting its head up for a breath every
  // few seconds (a small ring at its nose). Then it dives at a slant and is gone. Each one
  // has its own size, pace and nerve. Touched, it pulls in its head and legs and sinks a
  // little; a bold one peeks out again after a moment, a shy one dives straight away; a
  // second touch sends any of them down, rowing hard.
  turtle() {
    if (this.dead || this.still || this.shell) return;
    const [W, H] = this.size(), top = this.openTop();
    const T = this.shell = {
      x: rand(W * 0.2, W * 0.8), y: rand(top + 40, Math.max(top + 41, H - 50)), h: rand(0, 360), t: 0,
      size: rand(0.82, 1.18), pace: rand(0.75, 1.25), bold: Math.random(), z: 1, stroke: 0, rate: 0.5, vh: 0,
      turnTo: 0, mode: 'rise', modeT: 0, stay: rand(10, 18), breath: rand(1.5, 3), tuck: 0, tk: 0, touches: 0, up: 0, s: 1,
    };
    T.life = Infinity; T.turnTo = T.h;
    const g = svg('g', { class: 'turtle' });
    g.innerHTML = TURTLE;
    const head = g.querySelector('.t-head'), fl = [...g.querySelectorAll('.t-fl')].map(e => ({ e, x: +e.dataset.x, y: +e.dataset.y, a: +e.dataset.a, front: !!e.dataset.front }));
    this.under.append(g);
    T.g = g;
    const choose = () => {
      const pads = (this.lilies || []).filter(p => Math.hypot(p.x - T.x, p.y - T.y) < 220);
      const r = Math.random();
      T.mode = r < 0.3 + 0.3 * (1 - T.bold) ? 'hang' : pads.length && r < 0.75 ? 'browse' : 'drift';
      T.modeT = rand(3, 7);
      T.goal = T.mode === 'browse' ? pick(pads) : null;
      T.turnTo = T.h + rand(-70, 70);
    };
    T.dive = (fast = false) => { if (T.mode === 'dive') { if (fast) T.fast = true; return; } T.mode = 'dive'; T.fast = fast; T.modeT = 0; T.turnTo = T.h + rand(-30, 30); this.ring(this.water, T.x, T.y, 'faint'); };
    T.touch = () => {
      T.touches++;
      if (T.touches > 1 || T.mode === 'dive' || T.bold < 0.35) { T.tuck = 0.4; T.dive(true); return; }
      T.tuck = 1; T.z = Math.min(1, T.z + 0.15); T.peek = 1.2 + 3.5 * (1 - T.bold);
    };
    this.ring(this.water, T.x, T.y, 'faint');
    this.acts.push((dt, time) => {
      T.t += dt; T.modeT -= dt;
      const [W, H] = this.size(), top = this.openTop();
      let want = 0.5, rate = 0.45;                                // depth (0 the surface, 1 the deep) and strokes a second
      if (T.mode === 'rise') { want = 0.12; rate = 0.7; if (T.z < 0.2) choose(); }
      else if (T.mode === 'dive') { want = 1.05; rate = T.fast ? 2.2 : 1; if (T.z > 1) { g.remove(); if (this.shell === T) this.shell = null; return false; } }
      else {
        want = T.mode === 'hang' ? 0.08 : 0.15; rate = T.mode === 'hang' ? 0.12 : T.mode === 'browse' ? 0.35 : 0.5;
        if (T.goal) { const d = Math.hypot(T.goal.x - T.x, T.goal.y - T.y); T.turnTo = Math.atan2(T.goal.y - T.y, T.goal.x - T.x) * 180 / Math.PI + 90; if (d < T.goal.r + 14) { rate = 0.05; T.nibble = (T.nibble || 0) + dt; } }
        T.stay -= dt;
        if (T.stay <= 0 && !T.tuck) T.dive();
        else if (T.modeT <= 0) choose();
        // a breath: the head reaches up and a small ring spreads from the nose
        T.breath -= dt;
        if (T.breath <= 0 && T.z < 0.3 && !T.tuck) { T.breath = rand(3, 6) / T.pace; T.gasp = 0.8; const a = (T.h - 90) * Math.PI / 180; this.ring(this.water, T.x + Math.cos(a) * 30 * T.s, T.y + Math.sin(a) * 30 * T.s, 'faint'); }
      }
      if (T.tuck) { rate = T.mode === 'dive' ? rate : 0; if (T.peek != null) { T.peek -= dt; if (T.peek <= 0) { T.peek = null; T.tuck = 0; } } }
      T.gasp = Math.max(0, (T.gasp || 0) - dt);
      T.rate += (rate * T.pace - T.rate) * Math.min(1, dt * 2);
      T.z += (want - T.z) * Math.min(1, dt * (T.mode === 'dive' ? (T.fast ? 1.4 : 0.6) : 0.5));
      if (T.mode === 'dive' && T.z > 0.95) T.z += dt * 0.3;
      // steering: slowly toward where it means to go, away from the banks
      if (T.x < 40) T.turnTo = 90; if (T.x > W - 40) T.turnTo = -90; if (T.y < top + 30) T.turnTo = 180; if (T.y > H - 30) T.turnTo = 0;
      const dh = ((T.turnTo - T.h + 540) % 360) - 180;
      T.h += Math.max(-1, Math.min(1, dh / 40)) * 25 * dt;
      // a stroke pushes, then it glides: speed swells and fades with each stroke
      T.stroke += T.rate * dt;
      const push = Math.max(0, Math.sin(T.stroke * TAU)) * T.rate, sp = (push * 34 + T.rate * 6) * T.size;
      const a = (T.h - 90) * Math.PI / 180;
      T.x += Math.cos(a) * sp * dt; T.y += Math.sin(a) * sp * dt;
      T.tk += (T.tuck - T.tk) * Math.min(1, dt * 7);
      const up = Math.max(0, Math.min(1, (0.85 - T.z) / 0.7)); T.up = up;
      const s = T.size * 1.25 * (1 - 0.18 * T.z); T.s = s;
      g.setAttribute('transform', `translate(${T.x.toFixed(1)} ${T.y.toFixed(1)}) rotate(${T.h.toFixed(0)}) scale(${s.toFixed(3)})`);
      g.style.opacity = (0.92 * Math.max(0, Math.min(1, (1.02 - T.z) / 0.75))).toFixed(2);
      // legs: front-left with back-right, then the other pair; pulled in when tucked
      const ph = T.stroke * TAU;
      for (const f of fl) {
        const side = f.x < 0 ? -1 : 1, diag = (side < 0) === f.front ? 0 : Math.PI;
        const sw = Math.sin(ph + diag) * (f.front ? 32 : 18) * Math.min(1, T.rate * 1.6) * side, k = 1 - 0.65 * T.tk;
        f.e.setAttribute('transform', `translate(${(f.x * (1 - 0.3 * T.tk)).toFixed(1)} ${(f.y * (1 - 0.3 * T.tk)).toFixed(1)}) rotate(${(f.a + sw).toFixed(1)}) scale(${k.toFixed(3)})`);
      }
      const look = T.mode === 'hang' || T.nibble ? Math.sin(time * 0.9 * T.pace + T.size * 7) * 22 : Math.sin(ph) * 6;
      head.setAttribute('transform', `rotate(${(look * (1 - T.tk)).toFixed(1)} 0 -18) translate(0 ${(-1.5 * up - 3 * Math.sin(Math.PI * Math.min(1, (T.gasp || 0) / 0.8)) + 10 * T.tk).toFixed(2)}) scale(${(1 - 0.45 * T.tk).toFixed(3)})`);
    });
  }

  turtleAt(x, y, quiet = false) {
    const T = this.shell;
    if (!T || Math.hypot(x - T.x, y - T.y) > 30) return false;
    if (!quiet) T.dive();                                          // ducks back down
    return true;
  }

  // The dragonfly. It lands only on the king of hearts, and only while that card lies face
  // up with nothing on it (the top of a column, the waste or a home), after the card has
  // lain so, untouched, for a while. Anything that changes that (the card moves, a card
  // covers it, a press on the card or on the dragonfly) sends it off. Each time it is sent
  // off it waits longer before it tries again, and it may not come back this deal at all.
  exposedKing() {
    const S = this.game && this.game.state, t = this.table;
    if (!S || !S.piles || !t.L) return null;
    for (const [name, p] of Object.entries(S.piles)) {
      if (!p.length || name === 'stock') continue;
      const v = p[p.length - 1];
      if (v >> 1 === KING_OF_HEARTS) {
        const c = t.cards.get(KING_OF_HEARTS);
        return c && c.up ? { c, key: name + ':' + Math.round(c.x) + ',' + Math.round(c.y) } : null;
      }
    }
    return null;
  }

  watchKing(now) {
    const K = this.exposedKing(), key = K && K.key;
    if (!key || (this.king && this.king.key !== key)) { if (this.fly) this.flyOff(); this.king = null; }
    if (!key) return;
    if (!this.king) this.king = { key, since: now };
    const D = this.shy || (this.shy = { scares: 0, back: 60000, gone: false });
    if (D.gone || this.fly || this.ending || this.table.drag) return;
    if (now - this.king.since > D.back && (!D.left || now - D.left > D.back)) this.land(K.c);
  }

  // ---- endings ----

  clearEnding() {
    this.ending = null;
    if (this.raining && this.raining.heavy) this.raining = null;
    for (const n of this.water.querySelectorAll('.pond-ink, .pond-fog')) n.remove();
  }

  // A lost game: every koi dies, one of five ways, within about three seconds. Visitors
  // are spared: the golden koi swims off, the ghost stays.
  lose(way) {
    if (this.dead) return;
    const live = this.koi.filter(k => k.alive && !k.visitor);
    for (const k of this.koi) if (k.kind === 'golden' && k.mode !== 'leave') { k.mode = 'leave'; k.path = null; k.cruise = 40; k.turn = 1.2; k.target = [k.x < this.size()[0] / 2 ? -k.L * 3 : this.size()[0] + k.L * 3, k.y]; }
    if (this.still) { for (const k of live) k.kill(true); this.remember(); return; }
    way = way || this.pickWay('pond:lastLoss', LOSSES);
    this.ending = 'lose-' + way;
    this.wake();
    const [W, H] = this.size(), top = this.openTop(), cx = W / 2, cy = top + (H - top) * 0.5;
    const die = (k, ms) => this.later(() => { if (k.alive) { k.kill(); this.remember(); this.reviveLater(); } }, ms);
    const cloud = cls => { const c = el('div', { class: cls }); c.style.left = cx + 'px'; c.style.top = cy + 'px'; this.water.append(c); return c; };
    if (way === 'still') {
      // one after another, each simply stops
      live.forEach((k, i) => die(k, 300 + i * rand(350, 650) + rand(0, 250)));
    } else if (way === 'ink') {
      // ink blooms up through the water, and the koi die in it
      cloud('pond-ink');
      live.forEach((k, i) => { k.startle(cx, cy); die(k, 900 + i * rand(250, 450)); });
    } else if (way === 'rain') {
      // a sudden downpour; under it, one by one, they go still
      this.rain(1);
      this.later(() => { if (this.raining && this.raining.heavy) this.raining = null; }, 3200);
      live.forEach((k, i) => die(k, 1000 + i * rand(300, 500)));
    } else if (way === 'slow') {
      // they slow, and slow, and stop
      for (const k of live) { k.mode = 'rest'; k.path = null; k.wait = 99; }
      live.forEach((k, i) => die(k, 1600 + i * rand(200, 400)));
    } else {
      // fog comes down over the water; when it lifts they are gone belly up
      cloud('pond-fog');
      live.forEach((k, i) => die(k, 1100 + i * rand(120, 260)));
    }
  }

  // Five ways, never the same twice running.
  pickWay(key, ways) {
    const last = store.get(key, null), way = pick(ways.filter(w => w !== last));
    store.set(key, way);
    return way;
  }

  // A won game: one of five scenes on the water (Jack: "5 varied endings"), all timed to the
  // Pond Score's win (scores/quiet.js), which starts 0.3 s in and lands its home chord at
  // about 2 s. In each, dead koi first come back; the four kings drift down onto the water
  // and float a while before they sink, and the rest of each home dissolves like ink. A win
  // streak of three or more adds a flurry of petals. `order`: the cards, in the order they
  // leave. Returns { stop(), wait } (wait: when the "You won!" sheet may come up, in ms).
  celebrate(order, way) {
    const L = this.table.L;
    if (!this.dead) for (const k of this.koi) this.bringBack(k);
    this.remember();
    if (!this.dead) this.fryWin();
    this.clearEnding();
    if (this.dead || this.still || !L) return null;
    way = way || this.pickWay('pond:lastWin', WINS);
    this.ending = 'win-' + way;
    this.wake();
    this.streak = this.game && this.game.streak ? this.game.streak() : this.streak;
    const [W, H] = this.size(), top = this.openTop();
    const cx = W / 2, cy = top + (H - top) * 0.45, r = Math.min(W * 0.17, (H - top) * 0.22);
    const anims = [], koi = this.koi.filter(k => k.mode !== 'leave'), dir = Math.random() < 0.5 ? 1 : -1;
    for (const k of koi) { k.path = null; k.leap = null; }
    this.scene[way].call(this, { koi, cx, cy, r, W, H, top, dir });
    this.cardsAway(order, cx, cy, r, anims);
    if ((this.streak || 0) >= 3) for (let i = 0; i < 16; i++) this.later(() => this.petal(rand(-20, W * 0.5), rand(top - 120, H - 30)), 1900 + i * rand(80, 160));
    this.later(() => this.scatter(), 8000);
    return {
      wait: 6500,
      stop: () => {
        for (const a of anims) a.cancel();
        if (!this.dead) this.scatter();
      },
    };
  }

  // The four kings drift down onto the water around the middle, and the rest dissolve.
  cardsAway(order, cx, cy, r, anims) {
    const L = this.table.L, [W, H] = this.size(), top = this.openTop();
    const kings = order.slice(0, 4), rest = order.slice(4);
    const spots = [-2.5, -0.65, 0.65, 2.5].sort(() => Math.random() - 0.5);
    kings.forEach((id, i) => this.later(() => {
      const c = this.table.cards.get(id);
      if (!c) return;
      const a = spots[i] + rand(-0.15, 0.15) + Math.PI / 2, d = r * rand(2.1, 2.35);
      const tx = Math.max(4, Math.min(W - L.cw * 0.8, cx + Math.cos(a) * d * 1.15 - L.cw * 0.4));
      const ty = Math.max(top - L.ch * 0.2, Math.min(H - L.ch * 0.8, cy + Math.sin(a) * d * 0.7 - L.ch * 0.4));
      const turn = rand(-28, 28), from = `translate3d(${c.x}px,${c.y}px,0)`;
      const mid = `translate3d(${(c.x + tx) / 2}px,${Math.min(c.y, ty) - 22}px,0) rotate(${turn * 0.6}deg) scale(.9)`;
      const land = `translate3d(${tx}px,${ty}px,0) rotate(${turn}deg) scale(.8)`, bob = `translate3d(${tx}px,${ty + 3}px,0) rotate(${turn + 3}deg) scale(.79)`;
      const drift = c.el.animate([{ transform: from }, { transform: mid, offset: 0.45 }, { transform: land }], { duration: 1500, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
      anims.push(drift);
      drift.onfinish = () => {
        if (this.dead) return;
        this.ring(this.water, tx + L.cw * 0.4, ty + L.ch * 0.4);
        // floats a while, rocking on the ring it made, then slowly sinks
        anims.push(c.el.animate([{ transform: land, opacity: 1, filter: 'blur(0)' }, { transform: bob, opacity: 1, filter: 'blur(0)', offset: 0.55 },
          { transform: land.replace('scale(.8)', 'scale(.74)'), opacity: 0, filter: 'blur(3px)' }], { duration: 6500, easing: 'ease-in-out', fill: 'forwards' }));
      };
    }, 1700 + i * 260));
    rest.forEach((id, i) => this.later(() => {
      const c = this.table.cards.get(id);
      if (c) anims.push(c.el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' }));
    }, 2000 + Math.floor(i / 4) * 160));
  }

  // A koi comes down from a leap: a splash ring where it lands.
  splash(k) {
    // back in the water, under the cards again
    if (k.g.parentNode === this.air) this.school.append(k.g);
    k.z = 0.2; k.zFor = null;                           // under, and down again
    this.splashAt(k.x, k.y, 'land', k.leap0);
  }

  // A koi jumps clean out of the water: a quick run up, out and up, its shadow falling away
  // below, and down again with a splash. `high` above 1 for a bigger moment.
  leapNow(k, high = 1) {
    if (this.still || !k.alive || k.leap) return;
    const [W, H] = this.size(), top = this.openTop();
    // run toward the most open water ahead, then up
    let a = k.h;
    const room = t => { const x = k.x + Math.cos(t) * 170, y = k.y + Math.sin(t) * 170; return x > 40 && x < W - 40 && y > top + 10 && y < H - 30; };
    if (!room(a)) for (const d of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, Math.PI]) if (room(k.h + d)) { a = k.h + d; break; }
    k.mode = 'swim'; k.path = null; k.guide = false;
    k.target = this.inWater(k, k.x + Math.cos(a) * 190, k.y + Math.sin(a) * 190);
    k.cruise = 80; k.turn = 2.4; k.after = rand(2, 4);
    k.leapRun = true;                                  // up from wherever it is, fast
    this.later(() => {
      k.leapRun = false;
      if (!k.alive || k.leap) return;
      k.z = 0;
      k.leap = { t: 0, dur: 1.05 + 0.15 * high, high };
      k.leap0 = high;
      this.air.append(k.g);
      k.v = Math.max(k.v, 85);
      this.splashAt(k.x, k.y, 'leap', high);
    }, 550);
  }

  // Water thrown up: rings, a white burst, and drops flung out that fall back.
  splashAt(x, y, kind = 'land', size = 1) {
    if (this.still || this.dead) return;
    const big = { thrash: 0.45, surface: 0.7, leap: 0.8, land: 1.15, slap: 0.5, gulp: 0.3 }[kind] * size;
    this.ring(this.water, x, y, big > 0.9 ? 'win' : '');
    if (big > 0.6) this.later(() => this.ring(this.water, x + rand(-6, 6), y + rand(-4, 4), 'faint'), 220);
    const foam = svg('ellipse', { class: 'foam', cx: f1(x), cy: f1(y), rx: 2, ry: 1.2, fill: 'url(#pa-foam)' });
    this.over.append(foam);
    const drops = [];
    for (let i = 0, n = Math.round(6 + 12 * big); i < n; i++) {
      const d = svg('ellipse', { class: 'drop' });
      this.air.append(d);
      const a = rand(0, TAU), v = rand(30, 90) * big;
      drops.push({ el: d, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, z: 0, vz: rand(60, 140) * big, r: rand(0.8, 2.2) });
    }
    let t = 0;
    this.acts.push(dt => {
      t += dt;
      const fp = Math.min(1, t / 0.7);
      const fr = 4 + 26 * big * (1 - (1 - fp) ** 2);
      foam.setAttribute('rx', f1(fr)); foam.setAttribute('ry', f1(fr * 0.62));
      foam.style.opacity = (0.55 * (1 - fp)).toFixed(2);
      for (const D of drops) {
        if (D.done) continue;
        D.x += D.vx * dt; D.y += D.vy * dt; D.vz -= 320 * dt; D.z += D.vz * dt;
        if (D.z <= 0 && D.vz < 0) { D.done = true; D.el.remove(); if (Math.random() < 0.25) this.ring(this.water, D.x, D.y, 'rain'); continue; }
        // seen from above, a drop high up is a little bigger and drawn up toward the eye
        const s = 1 + D.z / 120;
        D.el.setAttribute('cx', f1(D.x)); D.el.setAttribute('cy', f1(D.y - D.z * 0.35));
        D.el.setAttribute('rx', (D.r * s).toFixed(2)); D.el.setAttribute('ry', (D.r * s * 0.8).toFixed(2));
      }
      if (fp >= 1 && drops.every(D => D.done)) { foam.remove(); return false; }
    });
  }

  // After a scene: the koi go their own ways.
  scatter() {
    this.ending = null;
    for (const k of this.koi) if (k.mode === 'circle' || (k.mode === 'follow' && k !== this.follower) || k.mode === 'leap') { k.mode = 'swim'; k.path = null; k.cruise = rand(14, 24); k.turn = rand(0.6, 1.1); k.target = this.spot(k, 200); }
  }

  // One koi comes up: not always the same one, not always the same way, and it
  // stops somewhere a little different each time, under or near that column.
  visit(x) {
    const [W, H] = this.size(), top = this.openTop();
    const pool = this.koi.filter(k => k !== this.lastVisitor && k.alive && !this.busy(k));
    if (!pool.length) return;
    // usually the nearest of the others, sometimes any of them
    pool.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const k = Math.random() < 0.6 ? pool[0] : pick(pool);
    this.lastVisitor = k;
    const m = k.L * 0.6;
    // somewhere clear of the others, where they are and where they are going
    let tx, ty, tries = 0;
    do {
      tx = Math.max(m, Math.min(W - m, x + rand(-50, 50) * (1 + tries * 0.3)));
      ty = Math.max(top, Math.min(H - m, top + rand(0.05, 0.75) * (H - top)));
    } while (this.crowded(k, tx, ty, 0.9) && ++tries < 10);
    k.visit(tx, ty);
  }
}

// The five winning scenes. Each is given the koi and the middle of the open water.
Pond.prototype.scene = {
  // the koi gather and swim round together, a wide ring on the home chord and another as
  // the theme comes back
  circle({ koi, cx, cy, r, dir }) {
    const start = koi.length ? Math.atan2(koi[0].y - cy, koi[0].x - cx) : 0;
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 1.6; k.ring = { x: cx, y: cy, r, w: dir * 0.75, a: start - i * TAU / koi.length * dir }; });
    this.later(() => this.ring(this.water, cx, cy, 'win'), 1900);
    this.later(() => this.ring(this.water, cx, cy, 'win'), 3600);
  },
  // one after another the koi dash across the middle and leap, a splash where each lands
  leap({ koi, cx, cy, r, W }) {
    koi.forEach((k, i) => this.later(() => {
      if (!k.alive) return;
      const side = k.x < cx ? 1 : -1, y = cy + rand(-r, r) * 0.6;
      k.visit(...this.inWater(k, cx - side * r * 0.9, y));
      k.path = [this.inWater(k, cx + side * r * 1.6, y + rand(-20, 20))];
      k.cruise = 70; k.turn = 2.4; k.after = rand(2, 4); k.leapRun = true;
      this.later(() => { k.leapRun = false; if (k.alive && !k.leap) { k.z = 0; k.leap = { t: 0, dur: 1.3, high: 1.4 }; k.leap0 = 1.4; this.air.append(k.g); this.splashAt(k.x, k.y, 'leap', 1.3); } }, 1100);
    }, 900 + i * 900));
  },
  // lotus flowers open on the water, one by one, and the koi come to rest among them
  lotus({ koi, cx, cy, r, W, H, top }) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.3, 0.3), x = Math.max(30, Math.min(W - 30, cx + Math.cos(a) * r * rand(1.2, 1.9))), y = Math.max(top + 20, Math.min(H - 30, cy + Math.sin(a) * r * rand(0.8, 1.2)));
      this.later(() => this.lotus(x, y), 1800 + i * rand(280, 420));
    }
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 1.2; k.ring = { x: cx, y: cy, r: r * 0.6, w: 0.35 * (i % 2 ? 1 : -1), a: i * TAU / koi.length }; });
    this.later(() => this.ring(this.water, cx, cy, 'win'), 1900);
  },
  // paper lanterns float out over the water, and the koi follow them in a line
  lanterns({ koi, cx, cy, W, H, top }) {
    const n = 6, ls = [];
    for (let i = 0; i < n; i++) this.later(() => ls.push(this.lantern(rand(W * 0.15, W * 0.85), H + 20)), 1600 + i * rand(250, 450));
    const line = koi.slice();
    line.forEach((k, i) => { k.mode = 'follow'; k.path = null; k.turn = 1.8; k.target = [k.x, k.y]; });
    let t = 0;
    this.acts.push(dt => {
      t += dt;
      if (t > 8 || this.ending !== 'win-lanterns') return false;
      const lead = ls[0], head = line[0];
      if (!head || head.mode !== 'follow') return false;
      // the first koi follows the first lantern; each one after follows the koi ahead
      head.target = lead ? this.inWater(head, lead.x, lead.y + 30) : [cx + Math.cos(t * 0.6) * W * 0.25, cy + Math.sin(t * 0.6) * (H - top) * 0.2];
      for (let i = 1; i < line.length; i++) { const p = line[i - 1].trail[Math.min(line[i - 1].trail.length - 1, 40)]; if (line[i].mode === 'follow') line[i].target = [p[0], p[1]]; }
    });
  },
  // rings open one after another along a spiral from the middle, and the koi swim it outward
  spiral({ koi, cx, cy, r, dir }) {
    for (let i = 0; i < 22; i++) this.later(() => { const a = i * 0.62 * dir, d = 8 + i * r * 0.11; this.ring(this.water, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, i % 4 ? 'faint' : ''); }, 1900 + i * 120);
    const start = koi.length ? Math.atan2(koi[0].y - cy, koi[0].x - cx) : 0;
    koi.forEach((k, i) => { k.mode = 'circle'; k.turn = 2; k.ring = { x: cx, y: cy, r: r * 0.3, grow: r * 0.32, w: dir * 1.1, a: start - i * TAU / koi.length * dir }; });
  },
};

// A lotus on its pad: it opens over a second and a half, floats, and fades.
Pond.prototype.lotus = function (x, y) {
  const g = svg('g', { class: 'lotus' });
  g.innerHTML = LOTUS;
  const bloom = g.querySelector('.bloom'), rings = ['.lo-o', '.lo-m', '.lo-i'].map(q => g.querySelector(q));
  g.querySelector('.lo-padg').setAttribute('transform', `rotate(${rand(0, 360).toFixed(0)})`);
  this.over.append(g);
  this.ring(this.water, x, y, 'faint');
  let t = 0, vx = 0, vy = 0;
  const life = rand(7, 8.5), turn = rand(-20, 20);
  this.acts.push(dt => {
    t += dt;
    // it floats: carried a little by every ring that passes, rocking on it
    const w = this.sample(x, y);
    vx += (w.px * 35 - vx * 0.8) * dt; vy += (w.py * 35 - vy * 0.8) * dt; x += vx * dt; y += vy * dt;
    const open = Math.min(1, t / 1.6), e = 1 - (1 - open) ** 3, fade = Math.max(0, Math.min(1, (life - t) / 1.5));
    g.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + Math.sin(t * 1.4) * 1.2 + w.h * 1.5).toFixed(1)}) scale(${(0.9 * (1 + 0.05 * w.h)).toFixed(3)} .72)`);
    bloom.setAttribute('transform', `rotate(${(turn * (1 - e)).toFixed(1)})`);
    // the outer petals open first, the inner ones last, each ring a little later
    rings.forEach((r, i) => { const q = Math.max(0, Math.min(1, (t - i * 0.35) / 1.4)), e2 = 1 - (1 - q) ** 3; r.setAttribute('transform', `scale(${(0.12 + 0.88 * e2).toFixed(3)}) rotate(${((1 - e2) * 25 * (i % 2 ? -1 : 1)).toFixed(1)})`); });
    g.style.opacity = fade.toFixed(2);
    if (t >= life) { g.remove(); return false; }
  });
};

// A paper lantern, glowing, carried slowly up across the water.
Pond.prototype.lantern = function (x, y) {
  const g = svg('g', { class: 'lantern' });
  g.innerHTML = LANTERN;
  this.over.append(g);
  const L = { x, y, t: 0, life: rand(8, 10), s: rand(0.85, 1.15), ph: rand(0, TAU) };
  this.acts.push((dt, time) => {
    const w = this.sample(L.x, L.y);
    L.t += dt; L.y -= (34 - w.py * 30) * dt; L.x += (Math.sin(time * 0.8 + L.ph) * 8 + w.px * 30) * dt;
    g.setAttribute('transform', `translate(${L.x.toFixed(1)} ${(L.y + w.h * 1.5).toFixed(1)}) scale(${L.s.toFixed(2)}) rotate(${(w.px * 12 + Math.sin(time * 1.1 + L.ph) * 3).toFixed(1)})`);
    g.style.opacity = Math.max(0, Math.min(1, L.t / 1.2, (L.life - L.t) / 1.5)).toFixed(2);
    if (L.t >= L.life) { g.remove(); return false; }
  });
  return L;
};

// the play added in round two: strokes, shapes, whirlpool, taps, dragonfly, easter eggs
extend(Pond, Koi, { svg, rand, pick, wrap, TAU, SQ, f1, KING_OF_HEARTS });
// koi lives: temperament from what happens, age, friends, stories; a maturing pond
lifeExtend(Pond, Koi, { svg, rand, el, KINDS });
