// Slalom's comedy (Jack, 2026-12-12: "falls and wobbles and bumps and near misses comedic and
// variable"). The skier's acting when things go a little wrong, or nearly do, and small life
// on the hill. Drawing only: the rules don't know any of this, so a funny fall takes exactly
// as long as a plain one and nothing here costs or saves time.
//   on      the comedy at all (off: the game exactly as before, FUN_V1)
//   w       which gags are on and how often, by id: 0 off, 0.4 rare, 1 normal, 2 often
//   big     the bigger gags (BIG) come this much as often as the small ones
//   hat     'helmet' (as before) or 'varies' (a different hat each run; a bobble hat's pom bounces)
//   zoom    how far the camera leans in on a gag that needs it (1 none)
//   force   the next fall / wobble / near miss uses this gag if it can (the options page)
// Variety: a gag is picked by weight from those that fit (what was hit, how fast), never the
// same one twice running, from a hash of the run's seed and time, so a replay picks the same.
// Ids (the numbers on the options page):
//   falls     1a yard sale, 1b face-plant, 1c timber, 1d bum slide, 1e snow angel, 1f stuck ski,
//             1g snow cone, 1h tree hug (trees), 1i buried in snow (trees), 1j hop on one
//             foot (rocks), 1k somersault (logs)
//   wobbles   2a windmill arms, 2b one ski up, 2c goggles slip, 2d helmet pops off
//   bumps     3a knees pump, 3b "oof" puffs, 3c pom-pom bounces (bobble hat), 3d crossed skis in the air
//   near      4a tree dumps its snow, 4b birds burst out, 4c tummy in, 4d phew, 4e flag cloth slaps
//   life      6a hare races you, 6b marmot whistles, 6c snowman (new pose each run), 6d owl at
//             night, 6e photographer's flash
//   words     9a captions, 9b fall judges hold up cards

import * as P from './slalompaper.js';

export const FUN_V1 = { on: false, w: {}, big: 0.35, hat: 'helmet', force: null, zoom: 1 };
const ALL = ['1a', '1b', '1c', '1d', '1e', '1f', '1g', '1h', '1i', '1j', '1k', '2a', '2b', '2c', '2d', '3a', '3b', '3c', '3d', '4a', '4b', '4c', '4d', '4e', '6a', '6b', '6c', '6d', '6e', '9a', '9b'];
// My picks for Jack to try: everything on at normal except words.
// Jack (2026-12-12): no captions, no judges.
export const FUN_PICK = { on: true, big: 0.35, hat: 'varies', force: null, zoom: 1, w: Object.fromEntries(ALL.map(id => [id, id[0] === '9' ? 0 : 1])) };
// Round 2 (Jack chose "one gag done right first", 2026-12-12): the face-plant alone, every fall, with the close-up.
export const FUN_ONE = { on: true, big: 1, hat: 'helmet', force: null, zoom: 2.2, w: { '1b': 1 } };
export const FUN = { ...FUN_V1, w: {} };
export const setFun = o => Object.assign(FUN, o);
export const FUN_IDS = ALL;
const wOf = id => (FUN.on ? FUN.w[id] || 0 : 0);
const has = id => wOf(id) > 0;
const BIG = new Set(['1e', '1g', '1h', '1i', '4a', '4b', '3d']);
const HATS = ['helmet', 'bobble', 'earflap', 'propeller', 'bobble', 'earflap', 'horns'];

export function hash(n) { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
// A weighted pick among ids that are on, never `last` again unless it is the only one.
export function choose(ids, seed, last = null) {
  if (FUN.force && ids.includes(FUN.force) && has(FUN.force)) { const f = FUN.force; FUN.force = null; return f; }
  let on = ids.filter(has);
  if (on.length > 1) on = on.filter(id => id !== last);
  if (!on.length) return null;
  const w = on.map(id => wOf(id) * (BIG.has(id) ? FUN.big : 1)), sum = w.reduce((a, b) => a + b, 0);
  let r = hash(seed) * sum;
  for (let i = 0; i < on.length; i++) if ((r -= w[i]) <= 0) return on[i];
  return on[on.length - 1];
}

const CAPTIONS = {
  '1a': ['Yard sale!', 'Everything, everywhere!'], '1b': ['Face-first!', 'Snow taste test.'], '1c': ['Timber!'],
  '1d': ['Wheee!', 'The scenic route.'], '1e': ['Snow angel!', 'Might as well.'], '1f': ['Lost a ski!', 'Wait for me, ski!'],
  '1g': ['Brrr!', 'Snow hat!'], '1h': ['Tree hug!', 'Hello, tree.'], '1i': ['Where did they go?', 'Snowed under!'],
  '1j': ['Ow, ow, ow!', 'That rock!'], '1k': ['Flip!', 'Ten out of ten.'],
  near: ['Phew!', 'Close one!', 'Just made it!'], wobble: ['Whoa!', 'Easy, easy...', 'Steady!'],
};

// What is going on for each run, kept out of the run itself (and out of saves).
const runs = new WeakMap();
const gags = new WeakMap();          // a fall -> its gag
export function memo(S) {
  let m = runs.get(S);
  if (!m) runs.set(S, m = { t: -1, fall: null, last: null, stumble: null, fx: [], marks: [], near: new Map(), bump: 0, bumpV: 0, pom: { x: 0, y: 0, vx: 0, vy: 0 }, squeeze: null, wobble: null, lastBump: -9, cap: null, judge: null, air: null, life: null, flapAt: new WeakMap() });
  return m;
}
// forget a run's comedy (after the switches change), so life on the hill is placed again
export const funReset = S => runs.delete(S);
export const gagOf = f => (f && gags.get(f)) || null;
export const hatOf = S => (!FUN.on || FUN.hat !== 'varies' ? 'helmet' : HATS[Math.floor(hash((S.seed | 0) * 7 + (S.course | 0) * 131 + 5) * HATS.length)]);

// Each frame, before drawing: notices what happened since the last one.
// near: [thing, gap] for the trees and rocks close by, gap = how far the skier's edge is from it.
export function funStep(S, near = []) {
  const m = memo(S);
  if (!FUN.on || S.time === m.t) return m;
  const dt = m.t < 0 ? 0 : Math.min(0.1, Math.max(0, S.time - m.t));
  m.t = S.time;
  const seed = (S.seed | 0) * 31 + Math.round(S.time * 60);
  if (!m.life) m.life = lifeOf(S);
  // a new fall: which gag
  if (S.fall && S.fall !== m.fall) {
    m.fall = S.fall;
    const f = S.fall, what = f.what;
    // fast falls throw you about (yard sale, face-plant); slow ones are sit-downs (bum slide)
    const fits = what === 'ridge' ? ['1a', '1d', '1f'] : [...(f.hard ? ['1a', '1b', '1c', '1e', '1f', '1g'] : ['1c', '1d', '1e', '1f', '1g']), ...(FUN.force === '1d' || FUN.force === '1b' || FUN.force === '1a' ? [FUN.force] : []),
      ...(what === 'tree' || what === 'birch' ? ['1h', '1i'] : []), ...(what === 'rock' ? ['1j'] : []), ...(what === 'log' ? ['1k'] : [])];
    const pick = choose(fits, seed, m.last);
    if (pick) { gags.set(f, pick); m.last = pick; }
    // words on about half the falls at normal (all at often); judges on a quarter of the big or fast ones
    if (pick && has('9a') && hash(seed + 19) < 0.5 * wOf('9a')) caption(m, S, pick, seed);
    if (pick && has('9b') && (BIG.has(pick) || f.hard) && hash(seed + 21) < 0.25 * wOf('9b')) {
      m.judge = { at: S.time + Math.max(0.2, f.t), cards: [0, 1, 2].map(i => (4.5 + Math.round(hash(seed + 40 + i) * 15) / 10).toFixed(1)) };
    }
    if (pick === '1h' && has('4a')) m.fx.push({ kind: 'dump', x: f.x, y: f.y - 1, to: { x: f.x, y: f.y }, at: S.time + 0.1 });
    if (pick === '1e') m.marks.push({ kind: 'angel', x: f.x + f.dx * f.dist, y: f.y + f.dist, at: S.time + f.t });
  }
  // a new wobble (a graze, or square into a mogul face)
  if (S.stumble && S.stumble !== m.stumble) {
    m.stumble = S.stumble;
    const pick = choose(['2a', '2b', '2c', '2d'], seed + 7, m.wobble && m.wobble.gag);
    m.wobble = pick ? { gag: pick, at: S.time, side: S.stumble.side || 1 } : null;
    if (pick && has('9a') && hash(seed + 3) < 0.4) caption(m, S, 'wobble', seed);
  }
  // bumps: how high the skier rides, and a pom-pom on a spring that lags behind
  const b = S.down > 0 ? 0 : S.bump || 0;
  m.bumpV = dt ? (b - m.bump) / dt : 0; m.bump = b;
  if (has('3b') && m.bumpV < -2.5 && S.time - m.lastBump > 0.6 && b > 0.3) { m.lastBump = S.time; m.fx.push({ kind: 'oof', x: S.x, y: S.y, at: S.time }); }
  if (has('3d') && !m.air && b > 0.75 && S.speed > 30 && m.bumpV > 3 && hash(seed + 17) < 0.06 * wOf('3d') * FUN.big * 3) m.air = { at: S.time };
  if (m.air && S.time - m.air.at > 0.5) m.air = null;
  const Pm = m.pom, kick = dt ? -m.bumpV * 0.25 : 0;
  if (dt) {
    Pm.vy += (-Pm.y * 160 - Pm.vy * 7) * dt + kick * dt * 60; Pm.y += Pm.vy * dt;
    Pm.vx += (-Pm.x * 160 - Pm.vx * 7) * dt - ((S.vx || 0) - (m.vx || 0)) * 0.02; Pm.x += Pm.vx * dt;
    Pm.x = Math.max(-1, Math.min(1, Pm.x)); Pm.y = Math.max(-1, Math.min(1, Pm.y));
  }
  m.vx = S.vx || 0;
  // near misses: something passed close and wasn't hit
  if (S.down === 0 && !(S.air > 0)) {
    for (const [o, gap] of near) {
      if (o.hit) continue;
      const was = m.near.get(o);
      if (gap < 1.6 && (!was || gap < was.gap)) m.near.set(o, { gap, side: Math.sign(S.x - o.x) || 1 });
      if (gap < 0.9 && o.kind !== 'log' && !m.squeeze && has('4c') && (FUN.force === '4c' || hash(seed + 9) < 0.7)) { m.squeeze = { at: S.time, side: Math.sign(S.x - o.x) || 1 }; if (FUN.force === '4c') FUN.force = null; }
    }
  }
  for (const [o, n] of m.near) {
    if (o.y > S.y - 1.5) continue;                    // not past it yet
    m.near.delete(o);
    if (o.hit || S.down > 0) continue;
    const tree = o.kind === 'tree' || o.kind === 'birch';
    const kind = choose(tree ? ['4a', '4b', '4d'] : ['4d'], seed + 11, m.lastNear);
    m.lastNear = kind;
    if (kind === '4a') m.fx.push({ kind: 'dump', x: o.x, y: o.y - 1, at: S.time });
    if (kind === '4b') m.fx.push({ kind: 'birds', x: o.x, y: o.y, at: S.time, side: -n.side });
    if (kind === '4d') m.fx.push({ kind: 'phew', at: S.time });
    if (kind && has('9a') && hash(seed + 5) < 0.45) caption(m, S, 'near', seed + 1);
  }
  // a gate flag's cloth brushed (the rules' gate.flap): sometimes it slaps the face
  if (has('4e')) for (const q of S.gates || []) {
    if (!q.flap || m.flapAt.get(q) === q.flap.at) continue;
    m.flapAt.set(q, q.flap.at);
    if (S.time - q.flap.at < 0.1 && hash(seed + q.n * 3) < 0.5 * wOf('4e')) m.fx.push({ kind: 'slap', at: S.time, side: Math.sign(S.x - q.x) || 1 });
  }
  if (m.squeeze && S.time - m.squeeze.at > 0.5) m.squeeze = null;
  m.fx = m.fx.filter(f => S.time - f.at < 2.4);
  m.marks = m.marks.filter(k => k.y > S.y - 70);
  if (m.cap && S.time - m.cap.at > 1.6) m.cap = null;
  if (m.judge && S.time - m.judge.at > 2.6) m.judge = null;
  return m;
}
function caption(m, S, key, seed) {
  const list = CAPTIONS[key]; if (!list) return;
  m.cap = { text: list[Math.floor(hash(seed + 13) * list.length)], at: S.time };
}

// How the skier acts now, for drawSkier: { gag, hat, arms, liftSki, goggles, helmetOff, pom, squeeze, pump, snowcap, air, slap }
export function acting(S) {
  if (!FUN.on) return null;
  const m = memo(S);
  const out = { gag: S.down > 0 && S.fall ? gagOf(S.fall) : null, hat: hatOf(S), t: S.time };
  const w = m.wobble, a = w ? S.time - w.at : 9;
  if (w && a >= 0 && a < 0.8) {
    const k = 1 - a / 0.8;
    if (w.gag === '2a') out.arms = { spin: a * 24 * w.side, k };
    if (w.gag === '2b') out.liftSki = { side: w.side, k, kick: Math.sin(a * 30) };
    if (w.gag === '2c') out.goggles = Math.sin(Math.min(1, a / 0.8) * Math.PI);
  }
  if (w && w.gag === '2d' && a >= 0 && a < 3) out.helmetOff = { a, side: w.side };
  if (has('3c') && out.hat === 'bobble') out.pom = m.pom;
  if (has('3a') && (S.bump || 0) > 0.05 && S.down === 0) out.pump = S.bump;
  if (m.squeeze) { const q = (S.time - m.squeeze.at) / 0.5; out.squeeze = 1 - 0.4 * Math.sin(Math.PI * Math.min(1, q)); }
  const dump = m.fx.find(f => f.kind === 'dump' && S.time - f.at > 0.25 && S.time - f.at < 2.2);
  if (dump && S.down === 0) out.snowcap = Math.min(1, (2.2 - (S.time - dump.at)) / 0.4);
  if (m.air) out.air = Math.sin(Math.PI * Math.min(1, (S.time - m.air.at) / 0.5));
  const slap = m.fx.find(f => f.kind === 'slap' && S.time - f.at < 0.5);
  if (slap) out.slap = { k: 1 - (S.time - slap.at) / 0.5, side: slap.side };
  return out;
}

// --- the skier's acting, drawn inside drawSkier (skier units, tips down the hill = +y) ---
// kit: { strip, blob, shade, k (SKIER), INK, POLE, NAVY }

// Before the pose: squeeze in, pump the knees, cross the skis in the air.
export function pre(g, act) {
  if (!act) return;
  if (act.squeeze) g.scale(act.squeeze, 1);
  if (act.pump) { const s = Math.sin(act.pump * Math.PI); g.scale(1 + 0.1 * s, 1 - 0.14 * s); }
  if (act.air) { g.translate(0, -act.air * 1.2); g.scale(1 + act.air * 0.2, 1 + act.air * 0.2); }
}
// After the pose: arms, hats, goggles, snow on the head. hy: where the head is (it moves forward in a tuck).
export function over(g, u, act, kit, hy = 0.7) {
  if (!act) return;
  const { strip, blob, shade, k, INK, NAVY } = kit;
  if (act.air) { strip(-1.6, -2.6, 1.6, 3.6, 0.7, INK); strip(1.6, -2.6, -1.6, 3.6, 0.7, INK); }
  if (act.liftSki) {
    // one leg kicks out sideways, its ski off the snow (drawn bigger: nearer the eye)
    const s = act.liftSki.side, x = s * (2.2 + act.liftSki.k * 1.4), y = 0.6 + act.liftSki.kick * 0.8;
    strip(s * 1.1, 0.2, x, y, 0.75, shade(k.jacket, 0.5));
    strip(x - 0.4 * s, y - 4.0, x + 0.4 * s, y + 4.0, 0.85, INK);
  }
  if (act.arms) {
    // arms windmilling: two arms spinning round the shoulders
    for (const sd of [-1, 1]) {
      const a = act.arms.spin * sd + (sd > 0 ? Math.PI : 0), L = 2.4;
      strip(sd * 1.9, 1.0, sd * 1.9 + Math.cos(a) * L, 1.0 + Math.sin(a) * L, 0.6, k.jacket);
      blob(sd * 1.9 + Math.cos(a) * L, 1.0 + Math.sin(a) * L, 0.42, 0.42, shade(k.jacket, 0.55));
    }
  }
  if (act.helmetOff) {
    // the helmet pops off, flies up spinning, lands back on backwards (the stripe at the back)
    const a = act.helmetOff.a, fly = Math.min(1, a / 0.55);
    if (fly < 1) {
      blob(0, hy, 0.85, 0.85, '#6b4a2e', 'accent', 0.2);                 // hair, for a moment
      const up = Math.sin(fly * Math.PI) * 2.8;
      g.save(); g.translate(act.helmetOff.side * fly * 0.6 * u, (hy - up) * u); g.rotate(fly * Math.PI); g.scale(1 + up * 0.18, 1 + up * 0.18);
      blob(0, 0, 0.95, 0.95, k.helmet, 'accent', 0.6 + up);
      P.layer(g, u, () => g.rect(-0.95 * u, 0.3 * u, 1.9 * u, 0.3 * u), 'accent', NAVY, 0.12);
      g.restore();
    } else P.layer(g, u, () => g.rect(-0.95 * u, (hy - 0.6) * u, 1.9 * u, 0.3 * u), 'accent', NAVY, 0.12);
  }
  hat(g, u, act, kit, hy);
  if (act.goggles) P.layer(g, u, () => g.rect(-0.95 * u, (hy + 0.3 + act.goggles * 0.5) * u, 1.9 * u, (0.3 + act.goggles * 0.35) * u), 'accent', NAVY, 0.12);
  if (act.snowcap) {
    const s = act.snowcap;
    blob(0, hy - 0.1, 1.25 * s, 1.1 * s, '#ffffff', 'accent', 0.35);
    blob(0.3, hy - 0.5, 0.7 * s, 0.6 * s, '#ffffff', 'accent', 0.5);
  }
  if (act.slap) {
    // a flag's cloth slapped across the face for a moment
    g.save(); g.globalAlpha *= act.slap.k;
    P.layer(g, u, () => { const s = act.slap.side; g.moveTo(-s * 2.6 * u, (hy - 0.6) * u); g.lineTo(s * 0.9 * u, (hy - 0.2) * u); g.lineTo(s * 0.9 * u, (hy + 0.9) * u); g.lineTo(-s * 2.6 * u, (hy + 1.6) * u); g.closePath(); }, 'accent', '#a52a21', 0.3);
    g.restore();
  }
}
function hat(g, u, act, kit, hy) {
  const { blob, shade, k } = kit;
  if (!act.hat || act.hat === 'helmet' || (act.helmetOff && act.helmetOff.a < 0.55)) return;
  if (act.hat === 'bobble') {
    blob(0, hy, 1.0, 1.0, '#d9a441', 'accent', 0.4);
    P.layer(g, u, () => g.rect(-1.0 * u, (hy - 0.15) * u, 2.0 * u, 0.3 * u), 'accent', '#f3f1ea', 0.1);
    const pm = act.pom || { x: 0, y: 0 };
    blob(pm.x * 1.6, hy - 1.0 + pm.y * 1.4, 0.5, 0.5, '#f3f1ea', 'accent', 0.6);
  } else if (act.hat === 'earflap') {
    blob(-1.0, hy - 0.1, 0.4, 0.6, shade('#3f6a4f', 0.8)); blob(1.0, hy - 0.1, 0.4, 0.6, shade('#3f6a4f', 0.8));
    blob(0, hy, 1.0, 1.0, '#3f6a4f', 'accent', 0.4);
  } else if (act.hat === 'propeller') {
    blob(0, hy, 1.0, 1.0, '#2f5d8a', 'accent', 0.4);
    const a = (act.t || 0) * 16;
    g.save(); g.translate(0, hy * u); g.rotate(a);
    P.layer(g, u, () => g.ellipse(0, 0, 1.6 * u, 0.28 * u, 0, 0, 7), 'accent', '#d9a441', 0.8);
    g.restore();
    blob(0, hy, 0.25, 0.25, '#a52a21', 'accent', 0.9);
  } else if (act.hat === 'horns') {
    blob(0, hy, 1.0, 1.0, '#8a8f96', 'accent', 0.4);
    for (const sd of [-1, 1]) P.layer(g, u, () => { g.moveTo(sd * 0.8 * u, (hy - 0.2) * u); g.quadraticCurveTo(sd * 1.9 * u, (hy - 0.4) * u, sd * 1.8 * u, (hy - 1.5) * u); g.lineTo(sd * 0.9 * u, (hy + 0.3) * u); g.closePath(); }, 'accent', '#f3ead2', 0.5);
  }
  void k;
}

// A fallen skier acting out their gag. Returns false to draw the plain fall instead.
// info: { fall, p (0-1 through getting up), time, back (to where they fell, skier units) }
export function fallen(g, u, info, kit) {
  const f = info.fall, gag = info.act && info.act.gag;
  if (!f || !gag || gag === '1a') return false;
  const { strip, blob, shade, k, INK, POLE } = kit;
  const e = info.time - f.at, sliding = e < f.t, sq = f.t > 0 ? Math.min(1, e / f.t) : 1, p = info.p || 0;
  const up = p > 0.55, q = up ? (p - 0.55) / 0.45 : 0, side = Math.sign(f.dx || f.vx) || 1, back = info.back || { x: 0, y: 0 };
  const head = (y = 0.7) => { blob(0, y, 0.95, 0.95, k.helmet, 'accent', 0.4); hat(g, u, { hat: info.act.hat, t: info.time }, kit, y); };
  const body = (y = 0.4) => { blob(0, y - 0.6, 1.4, 1.1, shade(k.jacket, 0.7), 'base', 0.4); blob(0, y, 2.15, 1.25, k.jacket, 'base', 0.6); };
  const skis = (dy = 0, gap = 1.1) => { for (const x of [-gap, gap]) { strip(x, -3.3 + dy, x, 3.9 + dy, 0.7, INK); blob(x, 4.1 + dy, 0.36, 0.42, INK, 'base', 0.5); } };
  const poles = () => { for (const sd of [-1, 1]) strip(sd * 1.9, 1.3, sd * 2.8, 3.0, 0.28, POLE); };
  // standing up again, side-stepping as in the plain fall
  const stand = (o = {}) => {
    const st = Math.sin(q * Math.PI * 6) * 0.35;
    if (o.hop) { const h = Math.abs(Math.sin(q * Math.PI * 4)); g.translate(0, -h * 0.9 * u); g.scale(1 + h * 0.12, 1 + h * 0.12); }
    if (o.shake) g.rotate(Math.sin(q * 40) * 0.25 * (1 - q));
    if (o.hop) { strip(-1.1, -3.3, -1.1, 3.9, 0.7, INK); strip(1.6, -2.2, 2.2, 3.0, 0.8, INK); }
    else for (const [x, d] of [[-1.1, st], [1.1, -st]]) { strip(x, -3.3 + d, x, 3.9 + d, 0.7, INK); blob(x, 4.1 + d, 0.36, 0.42, INK, 'base', 0.5); }
    poles(); body(); blob(-1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55)); blob(1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55));
    head();
  };
  const sit = (arms) => {
    for (const y of [1.0, 1.9]) { strip(-3.4 * side, y, 3.4 * side, y + 0.2, 0.7, INK); blob(3.6 * side, y + 0.2, 0.42, 0.36, INK, 'base', 0.4); }
    blob(0, -0.2, 1.8, 1.3, k.jacket, 'base', 0.4);
    if (arms) for (const sd of [-1, 1]) { const w = Math.sin(info.time * 14 + sd) * 0.5; strip(sd * 1.4, -0.4, sd * 2.6, -2.6 + w, 0.6, k.jacket); blob(sd * 2.6, -2.8 + w, 0.45, 0.45, shade(k.jacket, 0.55)); }
    else blob(-1.7 * side, 0.2, 0.45, 0.45, shade(k.jacket, 0.55));
    head(-1.5);
  };
  switch (gag) {
    case '1b': return facePlant(g, u, info, kit, { e, sliding, p, up, back });
    case '1c': {   // timber: a stiff topple downhill, lie flat a moment, then spring up
      if (up) { const s = 1 + 0.25 * Math.sin(q * Math.PI * 3) * (1 - q); g.scale(1 / s, s); stand(); return true; }
      const t = Math.min(1, e / 0.45), tip = t * t;
      g.translate(0, tip * 2.4 * u); g.scale(1 - tip * 0.15, 1 + tip * 0.9);
      skis(0, 0.7); blob(0, 0.2, 1.5, 1.2, k.jacket, 'base', 0.5);
      for (const sd of [-1, 1]) strip(sd * 1.5, -0.6, sd * 1.5, 1.6, 0.45, shade(k.jacket, 0.6));
      head(1.4);
      return true;
    }
    case '1d': {   // bum slide, arms up, enjoying it
      if (up) { stand(); return true; }
      sit(sliding || p < 0.35);
      return true;
    }
    case '1e': {   // snow angel: on their back, arms and legs sweeping
      if (up) { stand(); return true; }
      const sw = sliding ? 0 : Math.sin(e * 9) * 0.5;
      for (const sd of [-1, 1]) {
        strip(sd * 0.6, 1.0, sd * (1.6 + sw * 1.4), 4.2, 0.7, INK);
        strip(sd * 1.5, -0.6, sd * 3.2, -1.4 - sw * 1.6, 0.6, k.jacket);
        blob(sd * 3.3, -1.5 - sw * 1.6, 0.42, 0.42, shade(k.jacket, 0.55));
      }
      blob(0, 0, 1.6, 1.9, k.jacket, 'base', 0.4);
      head(-2.0);
      return true;
    }
    case '1f': {   // a ski stuck upright back up the slide; hops back to it
      const at = { x: back.x * 0.6, y: back.y * 0.6 }, come = up ? q : 0;
      const sx = at.x * (1 - come) + 1.6 * come, sy2 = at.y * (1 - come);
      g.save(); g.translate(sx * u, sy2 * u);
      P.layer(g, u, () => g.ellipse(0, 0, 0.5 * u, 0.4 * u, 0, 0, 7), 'base', INK, 2.5);
      P.layer(g, u, () => g.rect(-0.35 * u, -0.25 * u, 0.7 * u, 0.5 * u), 'accent', shade('#1c1917', 1.6), 3);
      g.restore();
      if (up) { stand({ hop: true }); return true; }
      for (const y of [1.0]) strip(-3.4 * side, y, 3.4 * side, y + 0.2, 0.7, INK);
      blob(0, -0.2, 1.8, 1.3, k.jacket, 'base', 0.4);
      blob(-1.7 * side, 0.2, 0.45, 0.45, shade(k.jacket, 0.55));
      head(-1.5);
      return true;
    }
    case '1g': {   // gets up with a cone of snow on the head, shakes it off like a dog
      if (!up) { sit(false); blob(0, -1.5, 1.2, 1.2, '#ffffff', 'accent', 0.5); return true; }
      stand({ shake: q > 0.35 });
      if (q < 0.55) { blob(0, 0.6, 1.3, 1.3, '#ffffff', 'accent', 0.6); blob(0, 0.1, 0.8, 0.8, '#ffffff', 'accent', 1.1); blob(0, -0.3, 0.4, 0.4, '#ffffff', 'accent', 1.5); }
      return true;
    }
    case '1h': {   // hugs the tree, arms round the trunk, then slides down off it
      const peel = up ? 1 : Math.max(0, (p - 0.2) / 0.35);
      if (up) { stand(); return true; }
      const hx = back.x * (1 - peel), hy = back.y * (1 - peel) - 2.2 * (1 - peel);
      g.save(); g.translate(hx * u, hy * u);
      skis(0.5, 0.9);
      blob(0, 0.4, 2.0, 1.2, k.jacket, 'base', 0.6);
      for (const sd of [-1, 1]) { strip(sd * 1.7, 0.6, sd * 0.6, -1.4, 0.6, k.jacket); blob(sd * 0.5, -1.5, 0.4, 0.4, shade(k.jacket, 0.55)); }
      head(-0.2);
      g.restore();
      return true;
    }
    case '1i': {   // buried in snow from the branches: only the head and pole tips show
      if (up && q > 0.25) { stand(); return true; }
      strip(-2.6, -1.0, -3.0, -3.4, 0.28, POLE); strip(2.4, -0.6, 3.2, -3.0, 0.28, POLE);
      const s = up ? 1 + q * 2 : 1;
      g.save(); g.globalAlpha *= up ? 1 - q * 4 : 1;
      blob(0, 0.6, 3.4 * s, 3.8 * s, '#ffffff', 'base', 0.6);
      blob(-1.4 * s, 1.6, 1.8 * s, 1.6 * s, '#f6f8fa', 'accent', 0.4);
      blob(1.5 * s, -0.4, 1.6 * s, 1.5 * s, '#f6f8fa', 'accent', 0.4);
      g.restore();
      head(0.2);
      return true;
    }
    case '1j': {   // sat by the rock, then hops on one foot, holding the other
      if (up) { stand({ hop: true }); return true; }
      sit(false);
      return true;
    }
    case '1k': {   // a somersault over the log, landing sat in the snow
      if (sliding || e < 0.5) {
        const r = Math.min(1, e / Math.max(0.5, f.t)), c = Math.cos(r * Math.PI * 2);
        g.translate(0, -Math.sin(r * Math.PI) * 1.5 * u); g.scale(1 + Math.sin(r * Math.PI) * 0.25, c * (1 + Math.sin(r * Math.PI) * 0.25) || 0.05);
        skis(); body(); head();
        return true;
      }
      if (up) { stand(); return true; }
      sit(false);
      return true;
    }
  }
  return false;
}

// The face-plant, made to read at phone size (Jack, 2026-12-12: "darn near impossible to tell
// what is going on"). Seen from above, height is only shown by shadows and by things nearer the
// eye drawing bigger, so everything off the snow casts a shadow down and to the right, and white
// snow gets a grey edge so it shows on white. Beats: pitch forward, head into the snow with a
// burst, plow on face down with the legs swinging up, kick in the air, pop the head out with a
// face full of snow, stand, shake it off. All inside the time the fall already takes.
const RIM = 'rgba(110,132,160,.75)', SHD = 'rgba(96,120,150,.32)';
function facePlant(g, u, info, kit, { e, sliding, p, up, back }) {
  const { strip, blob, shade, k, INK, POLE } = kit, f = info.fall, T = info.time;
  const snow = (x, y, rx, ry, h = 0.4) => {
    P.layer(g, u, () => g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7), 'accent', '#ffffff', h);
    g.strokeStyle = RIM; g.lineWidth = Math.max(1, 0.14 * u); g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, 7); g.stroke();
  };
  const shadow = (x0, y0, x1, y1, w, h0, h1) => {
    // a ski or leg in the air: its shadow on the snow, off to the lower right by its height
    g.strokeStyle = SHD; g.lineWidth = w * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo((x0 + h0 * 0.6) * u, (y0 + h0 * 0.45) * u); g.lineTo((x1 + h1 * 0.6) * u, (y1 + h1 * 0.45) * u); g.stroke();
  };
  const PITCH = 0.16;
  const at = { x: (back ? back.x : 0), y: (back ? back.y : 0) + 3.2 };   // where the head went in
  // the burst of snow where the head went in: chunks fly up and out, fall back, settle
  const burst = (t0, n, spd, cx, cy) => {
    const a = T - t0; if (a < 0 || a > 0.9) return;
    for (let i = 0; i < n; i++) {
      const ang = hash(i * 31 + 7) * Math.PI * 2, v = spd * (0.5 + hash(i * 13 + 3)), up0 = 5 + 5 * hash(i * 7 + 1);
      const r = 0.35 + 0.45 * hash(i * 5 + 2), x = cx + Math.cos(ang) * v * a, y = cy + Math.sin(ang) * v * a * 0.8, h = Math.max(0, up0 * a - 14 * a * a);
      const fade = Math.max(0, 1 - Math.max(0, a - 0.5) / 0.4);
      g.globalAlpha = fade * 0.9; g.fillStyle = SHD; g.beginPath(); g.arc((x + h * 0.6) * u, (y + h * 0.45) * u, r * u, 0, 7); g.fill();
      g.globalAlpha = fade; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x * u, (y - h * 0.5) * u, r * (1 + h * 0.08) * u, 0, 7); g.fill();
      g.strokeStyle = RIM; g.lineWidth = Math.max(0.8, 0.1 * u); g.stroke();
    }
    g.globalAlpha = 1;
  };
  if (!up && e < PITCH) {
    // pitching forward: skis catch, the body flings down the hill, arms out in front
    const q = e / PITCH, s2 = q * q;
    for (const x of [-1.1, 1.1]) { strip(x, -3.3, x, 3.9, 0.7, INK); blob(x, 4.1, 0.36, 0.42, INK, 'base', 0.5); }
    g.save(); g.translate(0, s2 * 2.6 * u); g.scale(1, 1 + s2 * 0.5);
    for (const sd of [-1, 1]) strip(sd * 1.6, 0.8, sd * (1.4 + s2), 2.8 + s2 * 1.6, 0.6, k.jacket);
    blob(0, 0.4, 2.15, 1.25, k.jacket, 'base', 0.6 + s2);
    blob(0, 0.7 + s2 * 1.2, 0.95, 0.95, k.helmet, 'accent', 0.4 + s2);
    g.restore();
    return true;
  }
  if (!up && p < 0.42) {
    // face down, head in the snow; the legs swing up and kick, skis scissoring in the air
    const legs = p < 0.3 ? Math.min(1, (e - PITCH) / 0.3) : Math.max(0, 1 - (p - 0.3) / 0.12);
    const kick = sliding ? 0 : Math.sin(T * 17);
    // the furrow behind and the bow wave of snow in front of the head while plowing on
    if (sliding) { const k2 = 1 - Math.min(1, (e - PITCH) / Math.max(0.1, f.t - PITCH)); snow(0, 4.4, 2.2 + 0.8 * k2, 1.0 + 0.5 * k2, 0.3); }
    blob(0, -0.6, 1.4, 1.0, shade(k.jacket, 0.7), 'base', 0.3);
    blob(0, 0.9, 1.9, 1.6, k.jacket, 'base', 0.4);
    for (const sd of [-1, 1]) { strip(sd * 1.5, 1.6, sd * 2.6, 3.4, 0.6, k.jacket); blob(sd * 2.7, 3.6, 0.45, 0.45, shade(k.jacket, 0.55)); }
    snow(0, 3.0, 1.5, 1.2, 0.5);                                           // the head is in there
    const poles = [[-1, -0.8], [1, 0.6]];
    for (const [sd, a] of poles) strip(sd * 2.4, 2.0, sd * 2.4 + Math.cos(a) * 3, 2.0 - Math.sin(a) * 3, 0.26, POLE);
    // the legs: hinged at the hips, swinging up toward the eye; nearer things draw bigger
    for (const sd of [-1, 1]) {
      const ang = legs * 1.3 + kick * 0.18 * sd * legs, L = 2.6, hx = sd * 0.7, hy = -1.2;
      const fx = hx + sd * 0.25 * legs, fy = hy - L * Math.cos(ang), fh = L * Math.sin(ang);
      const sc = 1 + fh * 0.07;
      shadow(hx, hy, fx, fy, 0.75, 0, fh);
      // the ski, crosswise under the boot, swinging (scissors) as the legs kick
      const sa = Math.PI / 2 + sd * (0.35 + kick * 0.45 * legs), half = 3.6;
      const s0x = fx - Math.cos(sa) * half * 0.35, s0y = fy - Math.sin(sa) * half, s1x = fx + Math.cos(sa) * half * 0.35, s1y = fy + Math.sin(sa) * half;
      shadow(s0x, s0y, s1x, s1y, 0.7, fh, fh);
      g.save(); g.translate(fx * u, fy * u); g.scale(sc, sc); g.translate(-fx * u, -fy * u);
      strip(hx, hy, fx, fy, 0.75, shade(k.jacket, 0.45));
      strip(s0x, s0y, s1x, s1y, 0.75, INK);
      blob(s1x, s1y, 0.38, 0.42, INK, 'base', 0.5);
      g.restore();
    }
    burst(f.at + PITCH, 16, 9, at.x, at.y);
    if (p >= 0.3) {
      // the head pops out, face full of snow
      const q = (p - 0.3) / 0.12, pop = Math.sin(q * Math.PI) * 0.35;
      g.save(); g.translate(0, 3.0 * u); g.scale(1 + pop, 1 + pop);
      blob(0, -0.2, 0.95, 0.95, k.helmet, 'accent', 0.6 + pop * 3);
      snow(0, 0.35, 0.85, 0.6, 0.5);
      g.restore();
      burst(f.at + f.t + 0.3 * 1.1, 8, 6, 0, 3.0);
    }
    return true;
  }
  // up again: a face and helmet full of snow, then a shake like a wet dog that flings it off
  const q = Math.max(0, (p - 0.42) / 0.58), shaking = q > 0.08 && q < 0.6, sh = shaking ? Math.sin(q * 70) * 0.32 * (1 - q) : 0;
  const st = Math.sin(q * Math.PI * 6) * 0.35;
  for (const [x, d] of [[-1.1, st], [1.1, -st]]) { strip(x, -3.3 + d, x, 3.9 + d, 0.7, INK); blob(x, 4.1 + d, 0.36, 0.42, INK, 'base', 0.5); }
  for (const sd of [-1, 1]) strip(sd * 1.9, 1.3, sd * 2.8, 3.0, 0.28, POLE);
  g.save(); g.rotate(sh);
  blob(0, -0.2, 1.4, 1.1, shade(k.jacket, 0.7), 'base', 0.4);
  blob(0, 0.4, 2.15, 1.25, k.jacket, 'base', 0.6);
  blob(-1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55)); blob(1.9, 1.3, 0.45, 0.45, shade(k.jacket, 0.55));
  blob(0, 0.7, 0.95, 0.95, k.helmet, 'accent', 0.4);
  hat(g, u, { hat: info.act.hat, t: T }, kit, 0.7);
  const left = q < 0.08 ? 1 : shaking ? 1 - (q - 0.08) / 0.52 : 0;
  if (left > 0.02) { snow(0, 0.5, 1.15 * left + 0.2, 0.95 * left + 0.15, 0.5); }
  g.restore();
  // the snow flung off by the shake
  if (q > 0.08 && q < 0.85) {
    const a = (q - 0.08) * 1.1 * 0.58 / 0.58;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + hash(i) * 0.4, d = 1.4 + a * (6 + 4 * hash(i + 5)), r = 0.3 + 0.3 * hash(i + 9), h = Math.max(0, 2.5 * a * 4 - 10 * a * a * 4);
      g.globalAlpha = Math.max(0, 1 - a * 1.4);
      g.fillStyle = SHD; g.beginPath(); g.arc((Math.cos(ang) * d + h * 0.6) * u, (0.6 + Math.sin(ang) * d + h * 0.45) * u, r * u, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(Math.cos(ang) * d * u, (0.6 + Math.sin(ang) * d - h * 0.4) * u, r * u, 0, 7); g.fill();
      g.strokeStyle = RIM; g.lineWidth = Math.max(0.8, 0.1 * u); g.stroke();
    }
    g.globalAlpha = 1;
  }
  return true;
}

// The camera leans in on a gag that needs it (ZOOMED), then back out before you're up and
// steering again: 1 = no zoom. Drawing only; the rules don't know.
const ZOOMED = new Set(['1b']);
export function zoomOf(S) {
  if (!FUN.on || !(FUN.zoom > 1) || !S.fall || !(S.down > 0)) return 1;
  const gag = gagOf(S.fall);
  if (!gag || !ZOOMED.has(gag)) return 1;
  const e = S.time - S.fall.at, k = Math.min(1, e / 0.25) * Math.min(1, S.down / 0.45), s = k * k * (3 - 2 * k);
  return 1 + (FUN.zoom - 1) * s;
}

// --- life on the hill: placed off to the sides, per run from its seed; never in the way ---
function lifeOf(S) {
  const r = i => hash((S.seed | 0) * 13 + (S.course | 0) * 977 + i * 7919);
  const len = S.finish || 2000, list = [];
  const side = i => (r(i) < 0.5 ? 5 + r(i + 1) * 4 : 91 + r(i + 1) * 4);
  if (has('6c')) list.push({ kind: 'snowman', x: side(1), y: 60 + r(2) * Math.max(60, len * 0.6), pose: Math.floor(r(3) * 4) });
  if (has('6e')) list.push({ kind: 'photo', x: side(4), y: 120 + r(5) * Math.max(60, len * 0.5) });
  if (has('6b')) list.push({ kind: 'marmot', x: side(6), y: 90 + r(7) * Math.max(80, len * 0.7) });
  if (has('6a')) list.push({ kind: 'hare', y0: 140 + r(8) * Math.max(60, len * 0.4), side: r(9) < 0.5 ? -1 : 1 });
  if (has('6d') && S.light) list.push({ kind: 'owl', x: side(10), y: 100 + r(11) * Math.max(60, len * 0.6) });
  return list;
}

// Effects around the skier and life on the hill (hill units, drawn with sx/sy), and words over them.
// o: where the skier is drawn; view width w for the judges' cards.
export function funDraw(g, u, sx, sy, S, o, w) {
  const m = runs.get(S);
  if (!FUN.on || !m) return;
  const T = S.time;
  for (const k of m.marks) {
    if (k.kind !== 'angel' || T < k.at) continue;
    // the angel's print in the snow, left behind
    g.save(); g.translate(sx(k.x), sy(k.y) - 1.4 * u * 1.4);
    g.fillStyle = 'rgba(150,172,193,.25)';
    g.beginPath(); g.ellipse(0, 0, 4.2 * u, 2.2 * u, 0, Math.PI, 0); g.fill();
    g.beginPath(); g.moveTo(-1.6 * u, 0); g.lineTo(1.6 * u, 0); g.lineTo(2.6 * u, 5.4 * u); g.lineTo(-2.6 * u, 5.4 * u); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -2.4 * u, 1.2 * u, 0, 7); g.fill();
    g.restore();
  }
  for (const L of m.life || []) {
    if (L.kind === 'hare') hare(g, u, sx, sy, S, o, L);
    else if (L.y > o.y - 40 && L.y < o.y + 120) critter(g, u, sx(L.x), sy(L.y), L, S, o);
  }
  for (const f of m.fx) {
    const a = T - f.at;
    if (a < 0) continue;
    g.save();
    if (f.kind === 'dump') {
      // a branch-load of snow sliding off onto the skier
      const to = f.to || o;
      for (let i = 0; i < 16; i++) {
        const t = Math.min(1, a / 0.3), r = hash(i * 17 + 1), x = f.x + (to.x - f.x) * t + (r - 0.5) * 3, y = f.y + (to.y - f.y) * t + (hash(i * 5) - 0.5) * 3 - (1 - t) * 3;
        g.globalAlpha = Math.max(0, 1 - a / 0.9) * 0.95;
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx(x), sy(y), (0.35 + 0.45 * r) * u, 0, 7); g.fill();
      }
    } else if (f.kind === 'birds') {
      for (let i = 0; i < 3; i++) {
        const x = f.x + f.side * a * (9 + 4 * i), y = f.y - a * (10 + 5 * hash(i + 9)) - i * 1.5, flap = Math.sin(T * 26 + i * 2) * 0.6;
        g.globalAlpha = Math.max(0, 1 - a / 2);
        g.strokeStyle = '#3a3330'; g.lineWidth = 0.32 * u; g.lineCap = 'round';
        g.beginPath(); g.moveTo(sx(x - 1), sy(y - flap)); g.lineTo(sx(x), sy(y)); g.lineTo(sx(x + 1), sy(y - flap)); g.stroke();
      }
    } else if (f.kind === 'oof' || f.kind === 'phew') {
      const x = o.x, y = o.y + 2.4;
      for (let i = 0; i < 3; i++) {
        const t = a - i * 0.08; if (t < 0) continue;
        g.globalAlpha = Math.max(0, 0.8 - t / 0.8);
        g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(126,150,172,.6)'; g.lineWidth = 0.12 * u;
        g.beginPath(); g.arc(sx(x + (i - 1) * 0.9 + t * 3 * (i - 1)), sy(y + t * 4), (0.4 + t * 1.2) * u, 0, 7); g.fill(); g.stroke();
      }
    }
    g.restore();
  }
  if (m.cap) {
    // a small paper tag over the skier, rising and fading
    const a = T - m.cap.at, al = Math.min(1, a / 0.15) * Math.max(0, 1 - Math.max(0, a - 1.1) / 0.5);
    g.save(); g.globalAlpha = al;
    g.font = `600 ${Math.max(12, 3.4 * u)}px "Source Sans 3", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = g.measureText(m.cap.text).width, x = sx(o.x), y = sy(o.y) - 9 * u - a * 1.5 * u;
    g.fillStyle = 'rgba(126,150,172,.35)'; g.beginPath(); g.roundRect(x - tw / 2 - 7 + 2, y - 11 + 2, tw + 14, 22, 11); g.fill();
    g.fillStyle = '#fdfcf8'; g.beginPath(); g.roundRect(x - tw / 2 - 7, y - 11, tw + 14, 22, 11); g.fill();
    g.fillStyle = '#1c1917'; g.fillText(m.cap.text, x, y + 1);
    g.restore();
  }
  if (m.judge && T >= m.judge.at) {
    // three little paper judges' cards pop up at the top corner, one after another
    const a = T - m.judge.at, cw = Math.min(40, Math.max(28, 7 * u)), ch = cw * 0.72;
    g.save();
    g.font = `700 ${Math.round(ch * 0.55)}px "Libre Caslon Text", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    m.judge.cards.forEach((c, i) => {
      const t = a - i * 0.18; if (t < 0) return;
      const pop = Math.min(1, t / 0.15), fade = Math.max(0, 1 - Math.max(0, a - 2.1) / 0.5);
      const x = w - (3 - i) * (cw + 6) - 6, y = 56 + (1 - pop) * 10;
      g.globalAlpha = fade * pop;
      g.fillStyle = 'rgba(126,150,172,.35)'; g.fillRect(x + 2, y + 2, cw, ch);
      g.fillStyle = '#fdfcf8'; g.fillRect(x, y, cw, ch);
      g.fillStyle = '#675d4f'; g.fillRect(x + cw / 2 - 1, y + ch, 2, ch * 0.5);
      g.fillStyle = '#1c1917'; g.fillText(c, x + cw / 2, y + ch / 2 + 1);
    });
    g.restore();
  }
}

function hare(g, u, sx, sy, S, o, L) {
  // a snowshoe hare bounds alongside for a few seconds, then darts off into the trees
  const start = L.y0;
  if (S.y < start || S.y > start + 60 || S.down > 0 && !L.t0) return;
  if (L.t0 == null) L.t0 = S.time;
  const a = S.time - L.t0;
  if (a > 4) return;
  const off = a < 3 ? 13 : 13 + (a - 3) * 45, x = Math.max(3, Math.min(97, o.x + L.side * off)), y = o.y + 2 - Math.max(0, a - 3) * 10;
  const hop = Math.abs(Math.sin(a * 11));
  g.save(); g.translate(sx(x), sy(y));
  g.fillStyle = 'rgba(126,150,172,.35)'; g.beginPath(); g.ellipse(0.4 * u, 0.6 * u, 1.3 * u, 0.6 * u, 0, 0, 7); g.fill();
  g.translate(0, -hop * 1.0 * u);
  P.layer(g, u, () => g.ellipse(0, 0, 1.0 * u, 1.5 * u, 0, 0, 7), 'base', '#f6f4ee', 0.5 + hop);
  P.layer(g, u, () => g.ellipse(0, 1.5 * u, 0.7 * u, 0.7 * u, 0, 0, 7), 'accent', '#f6f4ee', 0.5 + hop);
  for (const sd of [-1, 1]) P.layer(g, u, () => g.ellipse(sd * 0.35 * u, 0.4 * u, 0.22 * u, 0.9 * u, sd * 0.2, 0, 7), 'accent', '#e8e2d6', 0.3);
  g.fillStyle = '#1c1917'; g.beginPath(); g.arc(0, 2.0 * u, 0.12 * u, 0, 7); g.fill();
  g.restore();
}
function critter(g, u, x, y, L, S, o) {
  g.save(); g.translate(x, y);
  const T = S.time, near = Math.abs(L.y - o.y);
  if (L.kind === 'snowman') {
    // a snowman by the course, a different pose each run: waving, a ski held up, a carrot gone, your hat
    g.fillStyle = 'rgba(126,150,172,.35)'; g.beginPath(); g.ellipse(1 * u, 1.2 * u, 2.8 * u, 1.4 * u, 0, 0, 7); g.fill();
    P.layer(g, u, () => g.arc(0, 0, 2.4 * u, 0, 7), 'base', '#ffffff', 0.5);
    P.layer(g, u, () => g.arc(0, -1.2 * u, 1.6 * u, 0, 7), 'base', '#ffffff', 0.8);
    P.layer(g, u, () => g.arc(0, -2.3 * u, 1.0 * u, 0, 7), 'base', '#ffffff', 1.1);
    const wave = L.pose === 0 ? Math.sin(T * 6) * 0.6 : 0;
    g.strokeStyle = '#675d4f'; g.lineWidth = 0.3 * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1.4 * u, -1.2 * u); g.lineTo(-3.2 * u, (-2.4 - wave) * u); g.moveTo(1.4 * u, -1.2 * u); g.lineTo(3.0 * u, -0.4 * u); g.stroke();
    if (L.pose === 1) { g.strokeStyle = '#1c1917'; g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(3.0 * u, -4 * u); g.lineTo(3.0 * u, 2.5 * u); g.stroke(); }
    if (L.pose !== 2) { g.fillStyle = '#e07a2e'; g.beginPath(); g.moveTo(0, -2.1 * u); g.lineTo(0.3 * u, -2.5 * u); g.lineTo(0, -0.9 * u); g.closePath(); g.fill(); }
    if (L.pose === 3) { g.fillStyle = '#d9a441'; g.beginPath(); g.arc(0, -2.6 * u, 0.9 * u, Math.PI, 0); g.fill(); g.fillStyle = '#f3f1ea'; g.beginPath(); g.arc(0, -3.6 * u, 0.4 * u, 0, 7); g.fill(); }
  } else if (L.kind === 'photo') {
    // a photographer crouched by the course; the flash goes off as you pass
    P.layer(g, u, () => g.ellipse(0, 0, 1.6 * u, 1.3 * u, 0, 0, 7), 'base', '#2f5d8a', 0.6);
    P.layer(g, u, () => g.arc(0, -0.6 * u, 0.8 * u, 0, 7), 'accent', '#c9a55b', 0.5);
    P.layer(g, u, () => g.rect(-0.6 * u, 0.4 * u, 1.2 * u, 0.8 * u), 'accent', '#1c1917', 0.4);
    if (near < 3 && S.down === 0) { L.flash = T; }
    if (L.flash != null && T - L.flash < 0.25) {
      const k = 1 - (T - L.flash) / 0.25;
      g.globalAlpha = k * 0.85; g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(0, 0.8 * u, 6 * u * (1.2 - k * 0.4), 0, 7); g.fill();
    }
  } else if (L.kind === 'marmot') {
    // a marmot pops up from its hole as you come near, whistles, and ducks back down
    const d = L.y - o.y, up = d < 14 && d > -6 ? Math.min(1, (14 - d) / 4) * Math.min(1, (d + 6) / 3) : 0;
    g.fillStyle = 'rgba(80,95,110,.35)'; g.beginPath(); g.ellipse(0, 0.6 * u, 1.4 * u, 0.7 * u, 0, 0, 7); g.fill();
    if (up > 0) {
      g.translate(0, -up * 1.6 * u);
      P.layer(g, u, () => g.ellipse(0, 0, 0.9 * u, 1.3 * up * u + 0.1, 0, 0, 7), 'base', '#8a6a48', 0.5 + up);
      P.layer(g, u, () => g.arc(0, -0.8 * u, 0.6 * u, 0, 7), 'accent', '#9a7a58', 0.5 + up);
      if (up > 0.9) {
        g.strokeStyle = '#1c1917'; g.lineWidth = 0.18 * u;
        const t = (T * 3) % 1;
        g.globalAlpha = 1 - t;
        g.beginPath(); g.arc(1.4 * u, -2.0 * u - t * 2 * u, 0.4 * u, 0, 7); g.moveTo(1.8 * u, -2.0 * u - t * 2 * u); g.lineTo(1.8 * u, -3.4 * u - t * 2 * u); g.stroke();
      }
    }
  } else if (L.kind === 'owl') {
    // an owl on a stump turns its head to follow you
    P.layer(g, u, () => g.rect(-0.9 * u, 0.4 * u, 1.8 * u, 1.2 * u), 'base', '#675d4f', 0.4);
    P.layer(g, u, () => g.ellipse(0, -0.4 * u, 1.1 * u, 1.4 * u, 0, 0, 7), 'base', '#9c8a72', 0.6);
    const look = Math.max(-1, Math.min(1, (o.x - L.x) / 25));
    P.layer(g, u, () => g.arc(look * 0.25 * u, -1.5 * u, 0.85 * u, 0, 7), 'accent', '#a89478', 0.7);
    g.fillStyle = '#e8c547';
    for (const sd of [-1, 1]) { g.beginPath(); g.arc((look * 0.45 + sd * 0.35) * u, -1.55 * u, 0.24 * u, 0, 7); g.fill(); }
  }
  g.restore();
}
