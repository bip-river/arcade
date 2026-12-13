// Mahjong: take the tiles off in matching pairs. The rules come first, with nothing in
// them that touches the screen (so Node can test them); the screen is at the end.
//
// A layout is a list of places. A place is [x, y, z]: x and y count half tiles from the
// top left (a tile is 2 wide and 2 tall), z is the layer, 0 at the bottom. A tile is free
// when nothing lies on it and its left side or its right side is open.

import { el, shuffle, mulberry32, randomSeed, fmtTime, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { solveMahjong, isFree } from '../solve/mahjong.js';
import { faceSvg } from './mahjongart.js';

const rect = (x0, y0, cols, rows, z) => {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([(x0 + c) * 2, (y0 + r) * 2, z]);
  return out;
};
const cells = (list, z) => list.map(([c, r]) => [c * 2, r * 2, z]);

// Shapes made for a tall screen: each is 84 tiles, at most 6 across and 8 down.
export const LAYOUTS = {
  tower: {
    name: 'Tower',
    places: [...rect(0, 0, 6, 8, 0), ...rect(1, 1, 4, 6, 1), ...rect(2, 2, 2, 4, 2), ...rect(2, 3, 2, 2, 3)],
  },
  steps: {
    name: 'Steps',
    places: [...rect(0, 0, 6, 8, 0), ...rect(0, 0, 4, 6, 1), ...rect(0, 0, 2, 4, 2), ...rect(0, 0, 2, 2, 3)],
  },
  gate: {
    name: 'Gate',
    places: [
      ...rect(0, 0, 6, 8, 0).filter(([x, y]) => !(x >= 4 && x <= 6 && y >= 6 && y <= 12)),
      ...rect(0, 0, 6, 2, 1), ...rect(0, 2, 2, 6, 1), ...rect(4, 2, 2, 6, 1),
      ...rect(1, 0, 4, 2, 2),
    ],
  },
  castle: {
    name: 'Castle',
    places: [
      ...rect(0, 0, 6, 8, 0),
      ...rect(0, 0, 2, 3, 1), ...rect(4, 0, 2, 3, 1), ...rect(0, 5, 2, 3, 1), ...rect(4, 5, 2, 3, 1),
      ...rect(0, 0, 1, 2, 2), ...rect(5, 0, 1, 2, 2), ...rect(0, 6, 1, 2, 2), ...rect(5, 6, 1, 2, 2),
      ...cells([[0, 0.5], [5, 0.5], [0, 6.5], [5, 6.5]], 3),
    ],
  },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);

// For each place: what lies on it, what it lies on, what is beside it, and every place
// whose freedom can change when it goes.
const GEO = new Map();
export function geometry(places) {
  if (GEO.has(places)) return GEO.get(places);
  const n = places.length;
  const g = { above: [], below: [], left: [], right: [], near: [], cols: 0, rows: 0, layers: 0 };
  for (let i = 0; i < n; i++) { g.above.push([]); g.below.push([]); g.left.push([]); g.right.push([]); }
  for (let i = 0; i < n; i++) {
    const [x, y, z] = places[i];
    g.cols = Math.max(g.cols, x / 2 + 1); g.rows = Math.max(g.rows, y / 2 + 1); g.layers = Math.max(g.layers, z + 1);
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const [u, v, w] = places[j];
      if (w === z + 1 && Math.abs(u - x) < 2 && Math.abs(v - y) < 2) { g.above[i].push(j); g.below[j].push(i); }
      if (w === z && Math.abs(v - y) < 2) { if (u === x - 2) g.left[i].push(j); else if (u === x + 2) g.right[i].push(j); }
    }
  }
  for (let i = 0; i < n; i++) g.near.push([...new Set([...g.below[i], ...g.left[i], ...g.right[i]])]);
  GEO.set(places, g);
  return g;
}
export const geoOf = S => geometry(LAYOUTS[S.layout].places);

// The 42 faces. 0 to 8 are the 1 to 9 of dots, 9 to 17 of bars, 18 to 26 of numbers;
// 27 to 30 the winds (east, south, west, north); 31 to 33 the dragons (red, green,
// white); 34 to 37 the flowers and 38 to 41 the seasons. A tile matches its own face,
// except that any flower matches any flower and any season any season.
export const FACES = 42, KINDS = 36;
export const kindOf = f => (f < 34 ? f : f < 38 ? 34 : 35);
const WINDS = ['east wind', 'south wind', 'west wind', 'north wind'], DRAGONS = ['red dragon', 'green dragon', 'white dragon'];
export function faceName(f) {
  if (f < 9) return `${f + 1} of dots`;
  if (f < 18) return `${f - 8} of bars`;
  if (f < 27) return `${f - 17} of numbers`;
  if (f < 31) return WINDS[f - 27];
  if (f < 34) return DRAGONS[f - 31];
  return f < 38 ? 'flower' : 'season';
}
// The same, for several of them: "3s of dots", "east winds", "flowers".
export function kindName(k) {
  if (k < 27) return faceName(k).replace(' of', 's of');
  return faceName(k === 34 ? 34 : k === 35 ? 38 : k) + 's';
}

// A plain shuffle: the kinds for this deal (four tiles of each), laid at random.
export function shuffled(layout, seed) {
  const places = LAYOUTS[layout].places, rnd = mulberry32(seed);
  const kinds = shuffle(Array.from({ length: KINDS }, (_, k) => k), rnd).slice(0, places.length / 4);
  const bag = [];
  for (const k of kinds) for (let c = 0; c < 4; c++) bag.push(k < 34 ? k : (k === 34 ? 34 : 38) + c);
  return { layout, seed, face: shuffle(bag, rnd), gone: new Array(places.length).fill(0), hist: [], time: 0, shuffles: 0, hints: 0 };
}

export const kindsOf = S => S.face.map(kindOf);
export const solve = (S, nodes = 60000) => solveMahjong(geoOf(S), kindsOf(S), S.gone, { nodes });

// A deal: plain shuffles, taking the first one that is known to be clearable. (Most are;
// tools/deals/mahjong.mjs measures how many are passed over.)
export function dealMahjong(layout, seed) {
  for (let s = seed; ; s = (s % 2147483646) + 1) {
    const S = shuffled(layout, s), r = solve(S, 6000);
    if (r.moves) { LINES.set(S, r.moves); return S; }
  }
}
// The line that showed a fresh deal could be cleared (see keepLine), or null.
const LINES = new WeakMap();
export const lineOf = S => LINES.get(S) || null;

// A line that clears the board stays good when its pairs are taken in another order:
// taking tiles only ever frees others. So after the player takes a and b, a known line
// is kept if it has that pair; if it paired them differently (a with c, b with d), the
// two left over are tried as a pair of their own, placed where either partner stood.
// Returns the line from the new position, or null if it no longer shows a way through.
// `S` is the position after the pair was taken.
export function keepLine(S, line, a, b) {
  if (!line) return null;
  const has = (m, i) => m[0] === i || m[1] === i;
  const ia = line.findIndex(m => has(m, a)), ib = line.findIndex(m => has(m, b));
  if (ia < 0 || ib < 0) return null;
  if (ia === ib) return line.filter((m, i) => i !== ia);
  const c = line[ia][0] === a ? line[ia][1] : line[ia][0], d = line[ib][0] === b ? line[ib][1] : line[ib][0];
  const rest = line.filter((m, i) => i !== ia && i !== ib);
  for (const at of [Math.max(ia, ib) - 1, Math.min(ia, ib), rest.length]) {
    const tryLine = [...rest.slice(0, at), [c, d], ...rest.slice(at)];
    if (replay({ ...S, gone: S.gone.slice(), hist: [] }, tryLine)) return tryLine;
  }
  return null;
}

export const free = (S, i) => isFree(geoOf(S), S.gone, i);
export const left = S => S.gone.reduce((n, g) => n + (g ? 0 : 1), 0);
export const matches = (S, a, b) => a !== b && kindOf(S.face[a]) === kindOf(S.face[b]);

// Every pair that can be taken now.
export function pairs(S) {
  const by = new Map(), out = [];
  for (let i = 0; i < S.face.length; i++) if (free(S, i)) { const k = kindOf(S.face[i]); if (by.has(k)) by.get(k).push(i); else by.set(k, [i]); }
  for (const list of by.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) out.push([list[i], list[j]]);
  return out;
}

// Takes a pair. Returns false, changing nothing, if the rules do not allow it.
export function take(S, a, b) {
  if (!matches(S, a, b) || !free(S, a) || !free(S, b)) return false;
  S.gone[a] = 1; S.gone[b] = 1;
  S.hist.push([a, b]);
  return true;
}

// Mixes the tiles still on the board among the places still filled, so that the board
// can be cleared again. Kept in the history, so Undo puts the old arrangement back.
export function reshuffle(S, rnd = Math.random) {
  const at = [];
  for (let i = 0; i < S.face.length; i++) if (!S.gone[i]) at.push(i);
  const old = S.face.slice();
  let face = null;
  for (let tries = 0; tries < 400 && !face; tries++) {
    const bag = shuffle(at.map(i => old[i]), rnd), f = old.slice();
    at.forEach((i, k) => { f[i] = bag[k]; });
    const T = { ...S, face: f }, r = pairs(T).length ? solve(T, 4000) : null;
    if (r && r.moves) { face = f; LINES.set(S, r.moves); }
  }
  if (!face) return false;
  S.hist.push({ faces: old });
  S.face = face;
  S.shuffles++;
  return true;
}

export function undo(S) {
  const m = S.hist.pop();
  if (!m) return null;
  if (Array.isArray(m)) { S.gone[m[0]] = 0; S.gone[m[1]] = 0; } else { S.face = m.faces; S.shuffles--; }
  return m;
}

// Plays a line of pairs through the rules, and says whether it clears the board.
export function replay(S, moves) {
  for (const [a, b] of moves) if (!take(S, a, b)) return false;
  return left(S) === 0;
}

// What to suggest from here.
//   kind 'win'   `move` starts a line that clears the board; `why` says what kind of choice it is:
//                'all'    every tile of this kind still on the board is free, so taking them cannot hurt
//                'three'  three are free and it matters which two go: `spare` is the one to leave,
//                         and `bad` counts the other choices of two that would lose
//                'line'   two are free, the others still buried
//   kind 'lost'  the board cannot be cleared from here (`move` is null)
//   kind 'any'   the search ran out of room: `move` is the pair that sets most tiles free
//   kind 'none'  nothing to take, or nothing left
// `known` is a line already known to clear the board from here, if there is one.
export function hintFor(S, known = null, nodes = 12000) {
  const all = pairs(S);
  if (!all.length) return { kind: left(S) ? 'lost' : 'none', move: null, stuck: true };
  const r = known && known.length && replay({ ...S, gone: S.gone.slice(), hist: [] }, known) ? { moves: known } : solve(S, nodes);
  if (!r.moves) {
    if (!r.gaveUp) return { kind: 'lost', move: null };
    const geo = geoOf(S), gain = ([a, b]) => { const g = S.gone.slice(); g[a] = 1; g[b] = 1; return geo.near[a].concat(geo.near[b]).filter(i => isFree(geo, g, i)).length; };
    return { kind: 'any', move: all.slice().sort((p, q) => gain(q) - gain(p))[0] };
  }
  const move = r.moves[0], k = kindOf(S.face[move[0]]);
  const mine = [], remaining = S.face.reduce((n, f, i) => n + (!S.gone[i] && kindOf(f) === k ? 1 : 0), 0);
  for (let i = 0; i < S.face.length; i++) if (kindOf(S.face[i]) === k && free(S, i)) mine.push(i);
  if (mine.length === remaining) return { kind: 'win', move, why: 'all', line: r.moves };
  if (mine.length === 3) {
    const spare = mine.find(i => !move.includes(i));
    let bad = 0;
    for (const other of mine) {
      if (other === spare) continue;
      const T = { ...S, gone: S.gone.slice(), hist: [] };
      take(T, ...mine.filter(i => i !== other));
      const v = solve(T, nodes / 2);
      if (!v.moves && !v.gaveUp) bad++;
    }
    return { kind: 'win', move, why: 'three', spare, bad, line: r.moves };
  }
  return { kind: 'win', move, why: 'line', line: r.moves };
}

// Can the board still be cleared? 'win', 'lost', or 'unknown' if the search ran out of room.
export function verdict(S, nodes = 400000) {
  if (!left(S)) return 'win';
  const r = solve(S, nodes);
  return r.moves ? 'win' : r.gaveUp ? 'unknown' : 'lost';
}

// What a hint says, in words.
export function hintWords(S, h) {
  if (h.kind === 'lost') return h.stuck ? 'No two free tiles match. Undo to try another way, or tap Shuffle.' : 'The board can’t be cleared from here. Undo to try another way, or tap Shuffle.';
  if (h.kind === 'any') return 'No sure way through found in time. This pair frees the most tiles.';
  if (h.kind !== 'win') return '';
  const name = kindName(kindOf(S.face[h.move[0]]));
  if (h.why === 'all') return `Safe to take. Every one of the ${name} left on the board is free.`;
  if (h.why === 'three') {
    if (h.bad === 2) return `Three ${name} are free, and it matters which two you take. Only this pair keeps the board clearable.`;
    if (h.bad === 1) return `Three ${name} are free, and it matters which two you take. This pair is safe. One of the other pairs would lose.`;
    return `Three ${name} are free. This pair keeps the board clearable.`;
  }
  return `This pair keeps the board clearable. The other ${name} aren’t free yet.`;
}

// How many layers have been cleared away entirely.
export function layersGone(S) {
  const places = LAYOUTS[S.layout].places, here = new Set();
  for (let i = 0; i < places.length; i++) if (!S.gone[i]) here.add(places[i][2]);
  return geoOf(S).layers - here.size;
}

const valid = S => S && LAYOUTS[S.layout] && Array.isArray(S.face) && Array.isArray(S.gone) && Array.isArray(S.hist) &&
  S.face.length === LAYOUTS[S.layout].places.length && S.gone.length === S.face.length;

// ---------- screen ----------

// How the board shows which tiles can be taken. `setLook` changes it live (the options
// page uses it); the defaults are what players get.
//   mark    'dim'   blocked tiles sit in shade, free tiles stay bright
//           'lift'  free tiles are lit and raised, blocked tiles stay as they are
//           'both'  both of those
//           'none'  no marking: only the stacking tells
//   which   'all'      every blocked tile is shaded
//           'covered'  only tiles with a tile on top; a tile held in at both sides looks
//                      free, so the side rule is still the player's to read
//   when    'always', or 'idle' (shade fades in after `idle` seconds without a move,
//           and lifts at the next touch)
//   dim     how deep the shade on a blocked tile is, 0 to 1
//   side    how thick each tile's side is, as a share of its width
//   shade   how much darker each layer is than the one above it, 0 to 1
//   blocked what tapping a blocked tile does: 'shake', or 'show' (shake, and outline
//           the tiles holding it in)
//   mates   'none'; 'pick' (once a tile is picked, its free matches glint); 'always'
//           (every free tile that has a free match glints)
//   switch  the menu's "Shade blocked tiles" switch: 'on' (shown, on to start), 'off'
//           (shown, off to start) or 'fixed' (not shown, marking always on)
export const LOOK_V1 = { mark: 'none', which: 'all', when: 'always', idle: 15, dim: 0, side: 0.11, shade: 0, blocked: 'shake', mates: 'none', switch: 'fixed' };
// 0.51 (PR 135): every blocked tile shaded, always, at 0.4.
export const LOOK_135 = { mark: 'dim', which: 'all', when: 'always', idle: 15, dim: 0.4, side: 0.16, shade: 0.3, blocked: 'show', mates: 'none', switch: 'on' };
export const LOOK = { ...LOOK_135, which: 'covered' };

// The tiles that keep tile i from being taken: those lying on it, or else the nearest
// tile on each side.
export function blockers(S, i) {
  const g = geoOf(S), on = g.above[i].filter(j => !S.gone[j]);
  if (on.length) return on;
  return [...g.left[i], ...g.right[i]].filter(j => !S.gone[j]);
}

export default class Mahjong {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.sel = -1;
    this.hinted = null;
    this.plan = null;      // a line known to clear the board from here, when there is one
    this.plans = [];       // the same for each earlier position, for Undo
    this.dead = false;
    this.layout = store.get('opt:mahjong:layout', 'tower');
    if (!LAYOUTS[this.layout]) this.layout = 'tower';
    this.els = [];
    this.shaded = store.get('opt:mahjong:shade', LOOK.switch !== 'off');

    this.wrap = el('div', { class: 'mj-wrap' });
    this.boardEl = el('div', { class: 'mj-board' });
    this.wrap.append(this.boardEl);
    this.stage.append(this.wrap);
    this.boardEl.addEventListener('click', e => {
      const t = e.target.closest ? e.target.closest('.mj-tile') : null;
      if (t) this.tap(+t.dataset.i);
    });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  get rules() {
    return 'Goal: Clear the board by removing matching pairs of tiles.\nFree tiles: A tile is free when nothing is on top of it and its left or right side is open. Tap two free tiles with the same face to remove them.\nMatches: Each face appears four times. Any flower matches any other flower, and any season (the signs in a brass ring) matches any other season.\nHidden tiles: Tiles underneath stay hidden until you uncover them.\n\nEvery deal can be cleared, but not every way. When three matching tiles are free, which two you take can decide the game. Hint shows a safe pair and says why. If you’re stuck, Undo goes back as far as you like, and Shuffle mixes the tiles that are left.';
  }

  key(layout = this.S.layout) { return 'mahjong-' + layout; }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'shuffle', label: 'Shuffle', onTap: () => this.shuffle() },
    ]);
    const saved = store.get('save:mahjong');
    if (valid(saved) && !saved.won) {
      this.S = saved;          // this.layout stays the chosen shape: it may be waiting for the next game
      this.plan = null;
      this.plans = [];
      this.build();
    } else this.newGame();
  }

  destroy() {
    this.dead = true;
    clearInterval(this.ticker);
    clearTimeout(this.hintTimer);
    clearTimeout(this.idleTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.won) store.set('save:mahjong', this.S); }

  askNew() {
    const S = this.S;
    if (S && S.counted && !S.won && S.hist.length > 3) {
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You’ll lose this board and its ${left(S)} remaining tiles.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame() {
    const old = this.S;
    if (old && old.counted && !old.won) stats.lost(this.key(old.layout));
    this.S = dealMahjong(this.layout, randomSeed());
    this.plan = lineOf(this.S);
    this.plans = [];
    sound.play('deal');
    this.build();
    this.pause();
  }

  build() {
    const S = this.S, places = LAYOUTS[S.layout].places, g = geoOf(S);
    this.sel = -1;
    this.setHint(null);
    const frag = document.createDocumentFragment();
    this.els = places.map(([x, y, z], i) => {
      const t = el('div', { class: 'mj-tile' }, el('div', { class: 'mj-face' }));
      t.dataset.i = i;
      t.style.zIndex = z * 2000 + y * 40 + (39 - x);
      t.style.setProperty('--zs', g.layers > 1 ? (g.layers - 1 - z) / (g.layers - 1) : 0);
      frag.append(t);
      return t;
    });
    this.boardEl.replaceChildren(frag);
    this.applyLook();
    this.refresh();
    this.poke();
    sound.progress(1 - left(S) / S.face.length);
  }

  // Tiles as large as the stage allows. Each layer is drawn a little up and to the left
  // of the one below it, and every tile shows its right and bottom edges.
  fit() {
    const S = this.S;
    if (!S) return;
    const g = geoOf(S), W = this.stage.clientWidth - 20, H = this.stage.clientHeight - 20;
    if (W <= 0 || H <= 0) return;
    const edge = LOOK.side, extra = edge * (g.layers + 1);
    const w = Math.floor(clamp(Math.min(W / (g.cols + extra), H / (g.rows * 4 / 3 + extra)), 18, 76));
    const h = Math.round(w * 4 / 3), d = Math.max(2, Math.round(w * edge));
    const s = this.boardEl.style;
    s.setProperty('--w', w + 'px'); s.setProperty('--h', h + 'px'); s.setProperty('--d', d + 'px');
    s.width = g.cols * w + (g.layers + 1) * d + 'px';
    s.height = g.rows * h + (g.layers + 1) * d + 'px';
    LAYOUTS[S.layout].places.forEach(([x, y, z], i) => {
      const lift = (g.layers - 1 - z) * d;
      this.els[i].style.transform = `translate3d(${Math.round(x / 2 * w + lift)}px,${Math.round(y / 2 * h + lift)}px,0)`;
    });
  }

  paint(i) {
    const S = this.S, t = this.els[i];
    if (!t) return;
    let cls = 'mj-tile';
    if (S.gone[i]) cls += ' gone';
    if (i === this.sel) cls += ' sel';
    if (this.hinted && this.hinted.includes(i)) cls += ' hint';
    if (!S.gone[i]) {
      cls += free(S, i) ? ' free' : ' blocked';
      if (geoOf(S).above[i].some(j => !S.gone[j])) cls += ' covered';
      if (this.mates && this.mates.has(i)) cls += ' mate';
      if (this.holding && this.holding.includes(i)) cls += ' holds';
    }
    if (t.className !== cls) t.className = cls;
    if (t._face !== S.face[i]) { t._face = S.face[i]; t.firstChild.innerHTML = faceSvg(S.face[i]); }
  }

  // Which tiles glint as a free match (see LOOK.mates).
  findMates() {
    const S = this.S, m = new Set();
    if (this.marking && LOOK.mates === 'pick' && this.sel >= 0) {
      for (let i = 0; i < S.face.length; i++) if (i !== this.sel && matches(S, this.sel, i) && free(S, i)) m.add(i);
    } else if (this.marking && LOOK.mates === 'always') for (const [a, b] of pairs(S)) { m.add(a); m.add(b); }
    this.mates = m;
  }

  paintAll() {
    if (!this.S) return;
    this.findMates();
    for (let i = 0; i < this.els.length; i++) this.paint(i);
  }

  get marking() { return LOOK.switch === 'fixed' || this.shaded; }

  // Puts LOOK on the board: marking, shade, the thickness of the sides.
  applyLook() {
    const b = this.boardEl;
    const on = this.marking && (LOOK.when !== 'idle' || this.idle);
    b.dataset.mark = on ? LOOK.mark : 'none';
    b.dataset.which = LOOK.which;
    b.dataset.when = LOOK.when;
    b.style.setProperty('--dim', on ? LOOK.dim : 0);
    b.style.setProperty('--shade', LOOK.shade * 0.32);
    this.fit();
    this.paintAll();
  }

  // With LOOK.when 'idle', the shade waits until the player has made no move for a while.
  poke() {
    clearTimeout(this.idleTimer);
    const was = this.idle;
    this.idle = false;
    if (was) this.applyLook();
    if (LOOK.when === 'idle' && !this.dead) this.idleTimer = setTimeout(() => {
      if (this.dead || !this.S || this.S.won) return;
      this.idle = true;
      this.applyLook();
    }, LOOK.idle * 1000);
  }

  setLook(o) {
    Object.assign(LOOK, o);
    if (o && ('when' in o || 'idle' in o)) this.poke();
    if (o && 'switch' in o) this.shaded = LOOK.switch !== 'off';
    if (this.S) this.applyLook();
  }

  setShaded(on) {
    this.shaded = on;
    store.set('opt:mahjong:shade', on);
    this.applyLook();
  }

  refresh() {
    const S = this.S;
    this.paintAll();
    this.shell.status([['Tiles', left(S)], ['Pairs free', pairs(S).length], ['Time', fmtTime(S.time)]]);
    this.shell.tool('undo', { disabled: !S.hist.length || !!S.won });
    this.shell.tool('shuffle', { disabled: left(S) < 4 });
    this.shell.tool('hint', { disabled: !!S.won });
  }

  tick() {
    const S = this.S;
    if (!S || !S.counted || S.won || this.dead || document.hidden) return;
    S.time++;
    this.shell.status([['Tiles', left(S)], ['Pairs free', pairs(S).length], ['Time', fmtTime(S.time)]]);
    if (S.time % 5 === 0) this.pause();
  }

  select(i) {
    const old = this.sel;
    this.sel = i;
    if (LOOK.mates === 'pick') this.paintAll();
    else { if (old >= 0) this.paint(old); if (i >= 0) this.paint(i); }
  }

  shake(i) {
    const t = this.els[i];
    t.classList.remove('shake');
    void t.offsetWidth;
    t.classList.add('shake');
  }

  // Outlines, for a moment, the tiles that keep tile i from being taken.
  showHolding(i) {
    clearTimeout(this.holdTimer);
    const old = this.holding || [];
    this.holding = blockers(this.S, i);
    for (const j of [...old, ...this.holding]) this.paint(j);
    this.holdTimer = setTimeout(() => {
      const was = this.holding || [];
      this.holding = null;
      if (!this.dead) for (const j of was) this.paint(j);
    }, 1100);
  }

  tap(i) {
    const S = this.S;
    if (this.dead || S.won || S.gone[i]) return;
    this.poke();
    if (!free(S, i)) { this.shake(i); if (LOOK.blocked === 'show') this.showHolding(i); return; }
    if (i === this.sel) { this.select(-1); return; }
    if (this.sel >= 0 && matches(S, this.sel, i)) { this.takePair(this.sel, i); return; }
    sound.play('select', this.heard(i));
    this.select(i);
  }

  // What a tile's sound needs: its kind (Mahjong's own Score plays a tile's number), and where it
  // is, left (-1) to right (1), and how high it sits (z, 0 at the bottom).
  heard(i) {
    const [x, , z] = LAYOUTS[this.S.layout].places[i], cols = geoOf(this.S).cols;
    return { kind: kindOf(this.S.face[i]), pan: cols > 1 ? Math.max(-1, Math.min(1, x / (cols - 1) - 1)) : 0, z };
  }

  takePair(a, b) {
    const S = this.S;
    const special = kindOf(S.face[a]) >= 34, before = layersGone(S);
    if (!take(S, a, b)) return;
    if (!S.counted) { S.counted = true; stats.played(this.key()); }
    // A line known to clear the board is carried along from move to move (and back
    // again on Undo), so Hint rarely has to search.
    this.plans.push(this.plan);
    this.plan = keepLine(S, this.plan, a, b);
    this.sel = -1;
    this.setHint(null);
    this.paint(a); this.paint(b);
    this.refresh();
    sound.progress(1 - left(S) / S.face.length);
    if (!left(S)) return this.win();
    // In a Score every pair is the next note of the tune. A flower or season pair rings a
    // bell over it, and the pair that clears a whole layer away is a landmark.
    const layer = layersGone(S) > before ? layersGone(S) : 0;
    sound.play('match', { ...this.heard(b), ...(layer ? { layer } : special ? { bell: true } : {}) });
    this.pause();
    if (!pairs(S).length) setTimeout(() => { if (!this.dead && this.S === S && !pairs(S).length && left(S)) this.stuck(); }, 450);
  }

  stuck() {
    const S = this.S;
    sound.play('over');
    this.shell.dialog({
      title: 'No moves left',
      text: 'No two free tiles match. Undo to try another way, or shuffle the tiles that are left.',
      rows: [['Tiles left', left(S)], ['Time', fmtTime(S.time)]],
      actions: [
        { label: 'New game', onTap: () => this.newGame() },
        { label: 'Undo', onTap: () => this.undo() },
        { label: 'Shuffle', primary: true, onTap: () => this.shuffle() },
      ],
    });
  }

  win() {
    const S = this.S;
    S.won = true;
    store.del('save:mahjong');
    sound.play('win', { delay: 0.15 });
    // A best time is for a board cleared as dealt, without shuffling.
    const rec = stats.won(this.key(), S.shuffles ? {} : { time: S.time });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: 'Board cleared!',
        rows: [
          ['Shape', LAYOUTS[S.layout].name],
          ['Time', fmtTime(S.time) + (rec.newBestTime ? ' · New best!' : '')],
          ...(S.shuffles ? [['Shuffles', S.shuffles]] : []),
          ['Best time', rec.stats.bestTime == null ? '–' : fmtTime(rec.stats.bestTime)],
          ['Win streak', fmtNum(rec.stats.streak)],
        ],
        actions: [{ label: 'Close' }, { label: 'Play again', primary: true, onTap: () => this.newGame() }],
      });
    }, 450);
  }

  undo() {
    const S = this.S;
    if (this.dead || S.won || !S.hist.length) return;
    this.poke();
    const m = undo(S);
    this.plan = this.plans.length ? this.plans.pop() : null;
    this.sel = -1;
    this.setHint(null);
    sound.play('undo');
    if (Array.isArray(m)) { this.paint(m[0]); this.paint(m[1]); } else for (let i = 0; i < this.els.length; i++) this.paint(i);
    this.refresh();
    sound.progress(1 - left(S) / S.face.length);
    this.pause();
  }

  shuffle() {
    const S = this.S;
    if (this.dead || S.won || left(S) < 4) return;
    this.poke();
    if (!reshuffle(S)) { this.shell.toast('No shuffle of these tiles can clear the board. Undo to try another way.'); return; }
    if (!S.counted) { S.counted = true; stats.played(this.key()); }
    this.plans.push(this.plan);
    this.plan = lineOf(S);
    this.sel = -1;
    this.setHint(null);
    sound.play('gather');
    for (let i = 0; i < this.els.length; i++) this.paint(i);
    this.refresh();
    this.pause();
  }

  // Rings a pair in brass and says what kind of choice it is.
  showHint() {
    const S = this.S;
    if (this.dead || S.won) return;
    const h = hintFor(S, this.plan);
    this.plan = h.line || null;
    this.select(-1);
    this.setHint(h.move);
    if (h.move) sound.play('select', this.heard(h.move[0]));
    const words = hintWords(S, h);
    if (words) this.shell.toast(words);
  }

  setHint(pair) {
    clearTimeout(this.hintTimer);
    const old = this.hinted;
    this.hinted = pair || null;
    for (const x of [old, pair]) if (x) for (const i of x) this.paint(i);
    if (pair) this.hintTimer = setTimeout(() => this.setHint(null), 4200);
  }

  // A shape starts now or with the next game (the player's pick, when a game is under way).
  // The shape already chosen does nothing.
  setLayout(id) {
    if (id === this.layout) return;
    const apply = () => { this.layout = id; store.set('opt:mahjong:layout', id); };
    const S = this.S;
    if (S && S.layout === id) { apply(); return; }
    this.shell.change({
      title: LAYOUTS[id].name + '?', underway: !!(S && S.counted && !S.won && S.hist.length > 3),
      now: () => { apply(); this.newGame(); },
      later: () => { apply(); this.shell.toast(LAYOUTS[id].name + ' starts with your next game'); },
    });
  }

  menu() {
    return [
      ...LAYOUT_IDS.map(id => ({ label: LAYOUTS[id].name, group: 'Shape', hint: id === this.layout && this.S && this.S.layout !== id ? 'Next game' : '', checked: id === this.layout, onTap: () => this.setLayout(id) })),
      { label: 'New game', onTap: () => this.askNew() },
      ...(LOOK.switch === 'fixed' ? [] : [{ label: LOOK.which === 'covered' ? 'Shade covered tiles' : 'Shade blocked tiles', checked: () => this.shaded, onTap: () => this.setShaded(!this.shaded) }]),
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('mahjong', 'Mahjong', this.rules) },
      { label: 'Strategy', hint: guideHint('mahjong'), onTap: () => this.shell.guide('mahjong') },
    ];
  }

  showStats() {
    this.shell.dialog({
      title: 'Statistics',
      groups: LAYOUT_IDS.map(id => {
        const s = stats.get('mahjong-' + id);
        return {
          name: LAYOUTS[id].name,
          rows: [
            ['Played', fmtNum(s.played)],
            ['Won', `${fmtNum(s.won)} (${s.played ? Math.round((s.won / s.played) * 100) + '%' : '–'})`],
            ['Longest streak', fmtNum(s.bestStreak)],
            ['Best time', s.bestTime == null ? '–' : fmtTime(s.bestTime)],
          ],
        };
      }),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
  }
}
