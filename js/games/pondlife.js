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
// Lifespans (Jack, 2026-12-09, picks "16c 17b 18a 19c 20c 21b 22c", and "koi only die of
// old age now"): a koi's age counts games, no more than ten a day. Each has a span of about
// 300 games (Hana, Yuki and Kin the longest, about 500). In its last fifth it grows old:
// slower, paler, resting deeper, its whiskers longer. When its time has come it waits for
// a win, leads the circle, and slips away into the deep, for good. Fry come from friends:
// two koi long side by side have fry now and then, the pond kept between three and six
// koi; grown, each is a koi of its parents' breed with a new name from a list, which a
// second long press can change. Taps and lost games no longer kill a koi: they stun it,
// for a while or until the next deal.
//
//   pond:members     koi hatched here: { id: { breed, name, len, parents } }
//   pond:gone        koi that died of old age
//   pond:ageDay      { day, n }: games counted toward age today
//
// Installed onto Pond and Koi by extend() at the end of pond.js, after pondplay.js.

import { store } from '../core/store.js';

const FRIENDS_AFTER = 900;            // seconds side by side (a few days of play) to become friends
const ORIGINAL = ['kohaku', 'tancho', 'ogon'];
const BREEDS = ['kohaku', 'tancho', 'ogon', 'shusui', 'chagoi'];
const MIN_KOI = 3, MAX_KOI = 6;
const AGE_A_DAY = 10;
// names for koi hatched in the pond, never used twice
export const NAMES = ['Haru', 'Natsu', 'Aki', 'Fuyu', 'Hoshi', 'Kaze', 'Ume', 'Momo', 'Nami', 'Hikari', 'Sumi', 'Ren', 'Kai', 'Mizu',
  'Yume', 'Tama', 'Riku', 'Asa', 'Yoru', 'Kiku', 'Nori', 'Beni', 'Hotaru', 'Ame', 'Kawa', 'Mori', 'Hisui', 'Sango', 'Botan',
  'Fuji', 'Tsubaki', 'Nagi', 'Shizuku', 'Kasumi', 'Akari', 'Ruri', 'Suzu'];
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
    if (!this.life.koi[k.kind]) rec(this.life, k.kind);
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
    const m = members()[k.kind];
    if (m && m.parents && m.parents.length === 2 && KINDS[m.parents[0]] && KINDS[m.parents[1]]) lines.push('Child of ' + KINDS[m.parents[0]].name + ' and ' + KINDS[m.parents[1]].name + '.');
    if (k.stunUntil) lines.push('Stunned. Leave it be a while.');
    else if (this.oldness(k) > 0.6) lines.push('Very old now.');
    else if (this.oldness(k) > 0) lines.push('Growing old.');
    lines.push('Hold again to rename.');
    return lines;
  };

  const held0 = Pond.prototype.held;
  Pond.prototype.held = function (x, y) {
    if (this.dead) return held0.call(this, x, y);
    if (this.moonAt && this.moonAt(x, y)) return held0.call(this, x, y);
    const k = this.koiAt(x, y);
    if (!k) return held0.call(this, x, y);
    const now = performance.now(), S = this.lastStory;
    if (!k.visitor && S && S.k === k && now - S.t < 7000) { this.lastStory = null; this.rename(k); return true; }
    this.lastStory = { k, t: now };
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
    // a new deal wakes the stunned; age counts at most ten games a day
    for (const k of this.koi) if (k.stunUntil) k.recover();
    const day = new Date().toDateString(), D = store.get('pond:ageDay', null) || { day, n: 0 };
    if (D.day !== day) { D.day = day; D.n = 0; }
    const ages = { ...this.ages }, counts = D.n < AGE_A_DAY;
    if (counts) D.n++;
    store.set('pond:ageDay', D);
    dealt0.call(this);
    if (!counts) { this.ages = ages; store.set('pond:age', ages); }
    if (!this.life) return;
    this.life.games++;
    for (const k of this.koi) if (!k.visitor && !k.fry) { const r = rec(this.life, k.kind); if (r.born == null) r.born = ['kohaku', 'tancho', 'ogon'].includes(k.kind) ? 0 : this.life.games; k.grow(this.fed[k.kind] || 0); }
    store.set('pond:life', this.life);
    this.mature();
    this.fryCheck();
  };

  Pond.prototype.lifeInit = function () {
    this.life = load();
    this.lifeBeat = 0;
    for (const k of this.koi) if (!k.visitor && !k.fry) { const r = rec(this.life, k.kind); if (r.born == null) r.born = ['kohaku', 'tancho', 'ogon'].includes(k.kind) ? 0 : this.life.games; k.grow(this.fed[k.kind] || 0); }
    this.mature();
  };

  // ---- koi hatched in the pond, and names ----

  const members = () => store.get('pond:members', {});
  const register = (id, m) => { KINDS[id] = { len: m.len, name: m.name, marks: KINDS[m.breed].marks, breed: m.breed }; };
  for (const [id, m] of Object.entries(members())) if (KINDS[m.breed]) register(id, m);
  // names given by the player, kept with each koi's record
  for (const [kind, r] of Object.entries((store.get('pond:life', null) || {}).koi || {})) if (r.name && KINDS[kind]) KINDS[kind].name = r.name;
  const usedNames = () => new Set(Object.values(KINDS).map(k => k.name));
  const freshNames = n => { const used = usedNames(); return NAMES.filter(x => !used.has(x)).sort(() => Math.random() - 0.5).slice(0, n); };

  // ---- age and its span ----

  const spanOf = (L, kind) => {
    const r = rec(L, kind);
    if (!r.span) r.span = Math.round(ORIGINAL.includes(kind) ? rand(420, 600) : rand(200, 400));
    return r.span;
  };
  // 0 until the last fifth of its span, then rising to 1 when its time has come
  Pond.prototype.oldness = function (k) {
    if (k.visitor || !this.life) return 0;
    const span = spanOf(this.life, k.kind), age = this.ages[k.kind] || 0;
    return Math.max(0, Math.min(1, (age - span * 0.8) / (span * 0.2)));
  };
  Pond.prototype.due = function (k) { return !k.visitor && !!this.life && (this.ages[k.kind] || 0) >= spanOf(this.life, k.kind); };

  const grow1 = Koi.prototype.grow;
  Koi.prototype.grow = function (fed) {
    grow1.call(this, fed);
    const P = this.pond, old = P.life ? P.oldness(this) : 0, age = this.visitor || !P.ages ? 0 : P.ages[this.kind] || 0;
    this.old = old;
    this.whisk = 1 + 0.6 * old;
    if (this.g) {
      this.g.style.setProperty('--deep', ((0.8 + 0.2 * Math.min(1, age / 150)) * (1 - 0.3 * old)).toFixed(3));
      this.g.classList.toggle('old', old > 0);
    }
  };

  // old: everything a little slower, and it rests deeper
  const step0 = Koi.prototype.step;
  Koi.prototype.step = function (dt, time) {
    const t = performance.now() / 1000;
    if (this.stunUntil) {
      if (t < this.stunUntil) { this.mode = this.mode === 'dead' ? 'dead' : 'rest'; this.wait = 99; this.food = null; this.path = null; }
      else this.recover();
    }
    return step0.call(this, dt * (1 - 0.3 * (this.old || 0)), time);
  };
  const depth1 = Koi.prototype.depth;
  Koi.prototype.depth = function () {
    const d = depth1.call(this);
    if (this.stunUntil) return Math.max(d, 0.72);
    return this.old && this.mode === 'rest' ? Math.max(d, 0.75 + 0.15 * this.old) : d;
  };

  // ---- stunned, not killed ----

  Koi.prototype.kill = function (now = false) {
    if (this.visitor) return;
    const P = this.pond, untilDeal = now || (P.ending && P.ending.startsWith('lose'));
    this.stunUntil = performance.now() / 1000 + (untilDeal ? 1e7 : rand(8, 45));
    this.mode = 'rest'; this.wait = 99; this.path = null; this.food = null; this.target = null;
    if (this.leap) { this.leap = null; P.splash(this); }
    this.rollT = 0.9; this.rollDur = 0.9;          // a flinch that shows its side
    this.g.classList.add('stunned');
  };
  Koi.prototype.recover = function () {
    this.stunUntil = 0;
    this.g.classList.remove('stunned');
    this.wait = rand(0.3, 1.2);
    this.pokes = [];
    if (this.pond && !this.pond.dead) this.pond.ring(this.pond.water, this.x, this.y, 'faint');
  };
  const busy0 = Pond.prototype.busy;
  Pond.prototype.busy = function (k) { return busy0.call(this, k) || !!k.stunUntil || !!k.departing; };

  // ---- a win: a koi whose time has come leads the circle, then slips away ----

  const celebrate0 = Pond.prototype.celebrate;
  Pond.prototype.celebrate = function (order, way) {
    for (const k of this.koi) if (k.stunUntil) k.recover();
    const adults = this.koi.filter(k => !k.visitor && !k.fry);
    const fryComing = !!store.get('pond:fry', null);
    // never below three: while no fry are growing, the last three wait
    const due = adults.filter(k => this.due(k) && !k.departing).sort((a, b) => this.oldness(b) - this.oldness(a))[0];
    const may = due && (adults.length > MIN_KOI || fryComing);
    if (may) {
      this.koi.splice(this.koi.indexOf(due), 1); this.koi.unshift(due);     // it leads
      this.departAfter(due, this.still ? 0 : 7000);
    }
    return celebrate0.call(this, order, way);
  };

  Pond.prototype.departAfter = function (k, ms) {
    k.departing = true;
    const gone = store.get('pond:gone', []);
    if (!gone.includes(k.kind)) store.set('pond:gone', gone.concat(k.kind));
    store.set('pond:extra', store.get('pond:extra', []).filter(x => x !== k.kind));
    if (this.life) { rec(this.life, k.kind).died = this.life.games; store.set('pond:life', this.life); }
    const go = () => {
      if (this.dead) return;
      // down into the deep, fading as it goes
      k.zHold = { z: 0.98, until: performance.now() / 1000 + 60 };
      k.mode = 'swim'; k.cruise = 9; k.turn = 0.5; k.path = null;
      const [W, H] = this.size();
      k.target = this.inWater(k, k.x + (k.x < W / 2 ? -1 : 1) * W * 0.25, Math.min(H - 20, k.y + 60));
      this.later(() => { k.sinking = true; }, 2500);
    };
    if (ms) this.later(go, ms); else go();
  };

  // ---- fry, from friends, keeping the pond between three and six ----

  Pond.prototype.fryWin = function () {};             // wins no longer bring fry: friendships do

  Pond.prototype.fryCheck = function () {
    if (this.still || store.get('pond:fry', null) || this.fry.length) return;
    const adults = this.koi.filter(k => !k.visitor && !k.fry && !k.departing);
    if (adults.length >= MAX_KOI) return;
    const L = this.life;
    const pair = adults.map(a => [a, adults.find(b => b.kind === rec(L, a.kind).friend)]).find(([, b]) => b);
    let chance = pair ? 1 / 6 : 0;
    if (adults.length < MIN_KOI) chance = Math.max(chance, 1 / 3);
    if (adults.length <= MIN_KOI && adults.some(k => this.oldness(k) > 0.5)) chance = Math.max(chance, 1 / 2);
    if (Math.random() >= chance) return;
    const parents = pair ? [pair[0].kind, pair[1].kind] : adults.slice(0, 2).map(k => k.kind);
    const F = { age: 0, n: 3 + Math.floor(Math.random() * 2), parents };
    store.set('pond:fry', F);
    this.later(() => this.spawnFry(F), 2500);
  };

  // grown: a koi of its parents' breed (now and then another), with a fresh name
  const fryDeal0 = Pond.prototype.fryDeal;
  Pond.prototype.fryDeal = function () {
    const F = store.get('pond:fry', null);
    if (!F || F.age + 1 < 30) return fryDeal0.call(this);
    store.set('pond:fry', null);
    for (const k of this.fry) this.part(k);
    this.fry = [];
    const L = this.life, ms = members();
    const from = (F.parents || []).map(p => KINDS[p] && (KINDS[p].breed || p)).filter(b => BREEDS.includes(b));
    const breed = from.length && Math.random() < 0.75 ? from[Math.floor(Math.random() * from.length)] : BREEDS[Math.floor(Math.random() * BREEDS.length)];
    const id = 'koi' + ((L.nextId = (L.nextId || 0) + 1));
    const m = { breed, name: freshNames(1)[0] || 'Koi ' + L.nextId, len: Math.round(KINDS[breed].len * rand(0.9, 1.1)), parents: F.parents || [] };
    ms[id] = m; store.set('pond:members', ms);
    register(id, m);
    store.set('pond:extra', store.get('pond:extra', []).concat(id));
    const r = rec(L, id); r.born = L.games; spanOf(L, id);
    store.set('pond:life', L);
    const [W, H] = this.size(), k = new Koi(this, id, rand(0.3, 0.7) * W, rand(this.openTop() + 30, H - 30));
    k.grow(0);
    this.koi.push(k); this.add(k);
    this.ring(this.water, k.x, k.y, 'win');
  };

  // ---- a second long press: a new name ----

  Pond.prototype.rename = function (k) {
    const shell = this.game && this.game.shell;
    if (!shell || !shell.dialog) return;
    const old = KINDS[k.kind].name;
    let close = null;
    const pickName = n => {
      KINDS[k.kind].name = n;
      rec(this.life, k.kind).name = n;
      store.set('pond:life', this.life);
      if (close) close();
      this.tag(k.x, k.y - k.L * 0.45, n);
    };
    close = shell.dialog({
      title: 'A new name for ' + old,
      buttons: freshNames(6).map(n => ({ label: n, onTap: () => pickName(n) })),
      actions: [{ label: 'Keep ' + old, primary: true }],
    });
  };
}
