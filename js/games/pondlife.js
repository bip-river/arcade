// Koi lives (Jack, 2026-12-09, picks "6abcd 7c"): each koi becomes who it is from what
// happens to it, grows broader and deeper in colour with age, makes friends with the koi
// it swims beside, and has a short story to tell on a long press. And the pond itself
// matures over a player's first hundred games: more pads, reeds at the bank, a second
// lotus.
//
// Kept between visits in `pond:life`:
//   games            deals seen by this pond
//   koi[kind]        { born, startles, whirls, spots: [6 counts], friend }
//   pairs['a|b']     seconds two koi have spent swimming side by side
// How often each was fed by hand is the existing `pond:fed`; age in games is `pond:age`.
//
// Installed onto Pond and Koi by extend() at the end of pond.js, after pondplay.js.

import { store } from '../core/store.js';

const FRIENDS_AFTER = 900;            // seconds side by side (a few days of play) to become friends
const SPOT_WORDS = [
  ['in the top left corner', 'in the middle of the top', 'in the top right corner'],
  ['near the bottom on the left', 'at the bottom in the middle', 'near the bottom on the right'],
];
// Pads that grow in as the pond matures, in the painting's coordinates (see PADS in pond.js),
// with the game that brings each: [x, y, r, rot, flower, bud, game].
export const LATE_PADS = [[300, 1560, 46, 40, false, true, 15], [560, 1250, 40, 300, false, false, 35],
  [90, 1420, 50, 160, true, false, 60], [720, 1290, 38, 80, false, false, 85]];

export function extend(Pond, Koi, H) {
  const { svg, rand } = H;
  const KINDS = H.KINDS;

  const load = () => {
    const L = store.get('pond:life', null) || {};
    L.games = L.games || 0; L.koi = L.koi || {}; L.pairs = L.pairs || {};
    return L;
  };
  const rec = (L, kind) => (L.koi[kind] = L.koi[kind] || { born: null, startles: 0, whirls: 0, spots: [0, 0, 0, 0, 0, 0], friend: null });
  const pairKey = (a, b) => [a, b].sort().join('|');

  // ---- what happens to a koi shapes it ----

  // Temperament drifts from the koi's nature with what it lives through: fed often by hand,
  // it grows bolder, greedier and more curious; startled often, shyer. (Read by pondplay.js.)
  Pond.prototype.lifeTemper = function (k, base) {
    if (k.visitor || !this.life) return base;
    const r = this.life.koi[k.kind];
    if (!r) return base;
    const fed = this.fed[k.kind] || 0, sc = r.startles || 0;
    const c = v => Math.max(0, Math.min(1, v));
    return {
      curious: c(base.curious + Math.min(0.2, fed / 150) - Math.min(0.15, sc / 200)),
      shy: c(base.shy + Math.min(0.3, sc / 80) - Math.min(0.25, fed / 120)),
      greedy: c(base.greedy + Math.min(0.2, fed / 200)),
      bold: c(base.bold + Math.min(0.25, fed / 160) + Math.min(0.15, (r.whirls || 0) / 20) - Math.min(0.2, sc / 100)),
    };
  };

  const startle0 = Koi.prototype.startle;
  Koi.prototype.startle = function (x, y) {
    const P = this.pond;
    if (P.life && !this.visitor) { rec(P.life, this.kind).startles++; P.lifeDirty = true; }
    return startle0.call(this, x, y);
  };

  // ---- age: broader, and the colour deepens ----

  const grow0 = Koi.prototype.grow;
  Koi.prototype.grow = function (fed) {
    grow0.call(this, fed);
    const P = this.pond, age = this.visitor || !P.ages ? 0 : P.ages[this.kind] || 0;
    this.L *= 1 + Math.min(0.12, age / 500);
    this.girth = 1 + Math.min(0.14, age / 600);
    if (this.g) this.g.style.setProperty('--deep', (0.8 + 0.2 * Math.min(1, age / 150)).toFixed(3));
  };

  // ---- each second: who swims beside whom, and where each likes to be ----

  Pond.prototype.lifeTick = function () {
    const L = this.life;
    if (!L || this.ending) return;
    this.mature();                       // reeds follow the board's size
    const home = this.koi.filter(k => k.alive && !k.visitor && !k.fry);
    const [W, H] = this.size(), top = this.openTop();
    for (const k of home) {
      if (k.mode === 'rest' && k.y > top) {
        const col = Math.max(0, Math.min(2, Math.floor(k.x / W * 3))), row = k.y - top < (H - top) / 2 ? 0 : 1;
        rec(L, k.kind).spots[row * 3 + col]++;
      }
    }
    for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) {
      const a = home[i], b = home[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.L + b.L) * 1.1 && Math.abs(a.z - b.z) < 0.35) {
        const key = pairKey(a.kind, b.kind);
        L.pairs[key] = (L.pairs[key] || 0) + 1;
        if (L.pairs[key] === FRIENDS_AFTER) this.befriend(a, b);
      }
    }
    // the whirlpool: who rode it this time
    const Wh = this.whirl;
    if (Wh && !Wh.counted && Wh.met && Wh.met.size) {
      Wh.counted = true;
      for (const k of Wh.met) if (!k.visitor && k.alive) rec(L, k.kind).whirls++;
    }
    // friends: when one sets off, the other often goes too, a little behind
    for (const a of home) {
      const f = rec(L, a.kind).friend, b = f && home.find(k => k.kind === f);
      if (!b || a.mode !== 'swim' || !a.target || b.mode !== 'rest' || this.busy(b) || b.zHold || Math.random() > 0.3) continue;
      const back = a.L * 1.2;
      b.mode = 'swim'; b.cruise = (a.cruise || 15) * 1.1; b.turn = 0.9;
      b.target = this.inWater(b, a.target[0] - Math.cos(a.h) * back + rand(-12, 12), a.target[1] - Math.sin(a.h) * back + rand(-12, 12));
    }
    if (++this.lifeBeat % 10 === 0 || this.lifeDirty) { store.set('pond:life', L); this.lifeDirty = false; }
  };

  Pond.prototype.befriend = function (a, b) {
    const L = this.life, ra = rec(L, a.kind), rb = rec(L, b.kind);
    if (ra.friend || rb.friend) return;
    ra.friend = b.kind; rb.friend = a.kind;
    store.set('pond:life', L);
    // the first time: they swim a slow turn together
    if (!this.still && !this.busy(a) && !this.busy(b)) {
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      this.swimRing && this.swimRing(cx, cy, Math.max(a.L, b.L) * 1.1, Math.random() < 0.5 ? 1 : -1);
    }
  };

  // ---- the story, on a long press ----

  Pond.prototype.story = function (k) {
    const name = KINDS[k.kind].name;
    if (k.visitor || !this.life) return [name + ' · ' + this.age(k)];
    const r = rec(this.life, k.kind), T = this.lifeTemper(k, this.temperOf ? this.temperOf(k) : { curious: 0.5, shy: 0.5, greedy: 0.4, bold: 0.4 });
    const lines = [name + ' · ' + this.age(k)];
    const top = Object.entries(T).sort((a, b) => b[1] - a[1])[0][0];
    const fed = this.fed[k.kind] || 0;
    lines.push({ bold: fed > 10 ? 'Bold. Eats from your hand.' : 'Bold.', curious: 'Curious. Comes to look.', shy: 'Shy. Keeps to the deep.', greedy: fed > 5 ? 'Always hungry.' : 'Hungry.' }[top]);
    const most = r.spots.indexOf(Math.max(...r.spots));
    if (r.spots[most] > 30) lines.push('Likes to rest ' + SPOT_WORDS[most >= 3 ? 1 : 0][most % 3] + '.');
    if (r.friend && KINDS[r.friend]) lines.push('Friends with ' + KINDS[r.friend].name + '.');
    if (r.whirls) lines.push(r.whirls === 1 ? 'Rode out a whirlpool.' : 'Rode out ' + r.whirls + ' whirlpools.');
    if (r.born != null) lines.push(r.born === 0 ? 'Here before you came.' : 'Hatched in game ' + r.born + '.');
    return lines;
  };

  const held0 = Pond.prototype.held;
  Pond.prototype.held = function (x, y) {
    if (this.dead) return held0.call(this, x, y);
    if (this.moonAt && this.moonAt(x, y)) return held0.call(this, x, y);
    const k = this.koiAt(x, y);
    if (!k) return held0.call(this, x, y);
    this.storyTag(k.x, k.y - k.L * 0.45, this.story(k));
    return true;
  };

  Pond.prototype.storyTag = function (x, y, lines) {
    if (lines.length < 2) { this.tag(x, y, lines[0]); return; }
    const t = H.el('div', { class: 'pond-tag story' });
    for (const [i, s] of lines.entries()) t.append(H.el(i ? 'span' : 'b', { text: s }));
    const [W] = this.size();
    t.style.left = Math.max(122, Math.min(W - 122, x)) + 'px'; t.style.top = Math.max(16 + lines.length * 17, y) + 'px';
    this.top.append(t);
    t.addEventListener('animationend', () => t.remove(), { once: true });
    if (this.still) this.later(() => t.remove(), 6000);
  };

  // ---- the pond matures over the first hundred games ----

  Pond.prototype.mature = function () {
    const n = this.life ? this.life.games : 0;
    // pads that have grown in by now join the others (once each)
    this.latePads = this.latePads || new Set();
    for (const [i, p] of LATE_PADS.entries()) {
      if (n < p[6] || this.latePads.has(i)) continue;
      this.latePads.add(i);
      if (this.addPad) this.addPad(p.slice(0, 6), 101 + i * 13);
    }
    // reeds at the banks, taller and thicker with the years
    const m = Math.min(1, n / 100);
    if (!this.reeds) { this.reeds = svg('g', { class: 'pond-reeds' }); this.surf.append(this.reeds); }
    const want = m < 0.08 ? 0 : Math.round(3 + m * 9), [W, H] = this.size(), key = [want, Math.round(m * 20), W, H].join();
    if (this.reedKey === key) return;
    this.reedKey = key;
    let s = 97;
    const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
    let d = '', tips = '';
    for (let i = 0; i < want; i++) {
      // two clumps: the bottom left and right banks
      const left = i % 2 === 0, x0 = left ? 6 + r() * 46 : W - 6 - r() * 46, y0 = H + 4;
      const h = (40 + r() * 50) * (0.45 + 0.55 * m), lean = (left ? 1 : -1) * (4 + r() * 10);
      d += `M${x0.toFixed(1)} ${y0}Q${(x0 + lean * 0.3).toFixed(1)} ${(y0 - h * 0.6).toFixed(1)} ${(x0 + lean).toFixed(1)} ${(y0 - h).toFixed(1)}`;
      if (r() < 0.35 * m) tips += `M${(x0 + lean * 0.85).toFixed(1)} ${(y0 - h * 0.84).toFixed(1)}l${(lean * 0.06).toFixed(1)} -9`;
    }
    this.reeds.innerHTML = `<path class="reed" d="${d}"/><path class="reed-head" d="${tips}"/>`;
  };

  const dealt0 = Pond.prototype.dealt;
  Pond.prototype.dealt = function () {
    dealt0.call(this);
    if (!this.life) return;
    this.life.games++;
    for (const k of this.koi) if (!k.visitor && !k.fry) { const r = rec(this.life, k.kind); if (r.born == null) r.born = ['kohaku', 'tancho', 'ogon'].includes(k.kind) ? 0 : this.life.games; k.grow(this.fed[k.kind] || 0); }
    store.set('pond:life', this.life);
    this.mature();
  };

  Pond.prototype.lifeInit = function () {
    this.life = load();
    this.lifeBeat = 0;
    for (const k of this.koi) if (!k.visitor && !k.fry) { const r = rec(this.life, k.kind); if (r.born == null) r.born = ['kohaku', 'tancho', 'ogon'].includes(k.kind) ? 0 : this.life.games; k.grow(this.fed[k.kind] || 0); }
    this.mature();
  };
}
