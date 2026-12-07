// 2048: slide the tiles; equal tiles that meet become one tile of twice the value.

import { guideHint } from '../guides/index.js';
import { el, fmtNum, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';

const SIZE = 4;
const VEC = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };

// ---------- rules (no DOM) ----------

export function newState(rnd = Math.random) {
  const S = { tiles: [], nextId: 1, score: 0, moves: 0, won: false, keep: false, over: false };
  addRandom(S, rnd);
  addRandom(S, rnd);
  for (const t of S.tiles) delete t.fresh;
  return S;
}

export function addRandom(S, rnd = Math.random) {
  const taken = new Set(S.tiles.map(t => t.r * SIZE + t.c));
  const free = [];
  for (let i = 0; i < SIZE * SIZE; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = free[Math.floor(rnd() * free.length)];
  const t = { id: S.nextId++, v: rnd() < 0.9 ? 2 : 4, r: (i / SIZE) | 0, c: i % SIZE, fresh: true };
  S.tiles.push(t);
  return t;
}

function gridOf(S) {
  const g = Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
  for (const t of S.tiles) g[t.r][t.c] = t;
  return g;
}

// Slides every tile. Returns { moved, gained, ghosts } where ghosts are the tiles
// that were absorbed by a merge, with the cell they slid into.
export function slide(S, dir) {
  const [dr, dc] = VEC[dir];
  const g = gridOf(S);
  for (const t of S.tiles) { delete t.fresh; delete t.merged; }
  const seq = [0, 1, 2, 3];
  const rows = dr === 1 ? [3, 2, 1, 0] : seq, cols = dc === 1 ? [3, 2, 1, 0] : seq;
  const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  const ghosts = [];
  let moved = false, gained = 0;
  for (const r of rows) for (const c of cols) {
    const t = g[r][c];
    if (!t) continue;
    let nr = r, nc = c;
    while (inside(nr + dr, nc + dc) && !g[nr + dr][nc + dc]) { nr += dr; nc += dc; }
    const br = nr + dr, bc = nc + dc;
    const other = inside(br, bc) ? g[br][bc] : null;
    if (other && other.v === t.v && !other.merged) {
      g[r][c] = null;
      ghosts.push({ id: t.id, v: t.v, r: br, c: bc }, { id: other.id, v: other.v, r: br, c: bc });
      g[br][bc] = { id: S.nextId++, v: t.v * 2, r: br, c: bc, merged: true };
      gained += t.v * 2;
      moved = true;
    } else if (nr !== r || nc !== c) {
      g[r][c] = null; g[nr][nc] = t;
      t.r = nr; t.c = nc;
      moved = true;
    }
  }
  if (moved) {
    S.tiles = g.flat().filter(Boolean);
    S.score += gained;
    S.moves++;
  }
  return { moved, gained, ghosts };
}

// A suggestion by rule of thumb, not a solver: for each way the board can slide, look
// at where the new tile might land and the best reply, and prefer boards that stay
// open, with neighbouring tiles close in size and the biggest tile in a corner.
// Returns 'left', 'right', 'up', 'down', or null when nothing can move.
export function suggest(S) {
  const copy = X => JSON.parse(JSON.stringify(X));
  const worth = X => {
    const g = gridOf(X), lg = t => (t ? Math.log2(t.v) : 0);
    let empty = 0, rough = 0, top = 0, corner = false;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const t = g[r][c];
      if (!t) { empty++; continue; }
      if (t.v > top) { top = t.v; corner = (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1); }
      else if (t.v === top && (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1)) corner = true;
      if (c + 1 < SIZE && g[r][c + 1]) rough += Math.abs(lg(t) - lg(g[r][c + 1]));
      if (r + 1 < SIZE && g[r + 1][c]) rough += Math.abs(lg(t) - lg(g[r + 1][c]));
    }
    return empty * 12 - rough * 2 + (corner ? 3 * Math.log2(top || 2) : 0);
  };
  let best = null, bestScore = -Infinity;
  for (const dir of Object.keys(VEC)) {
    const A = copy(S), first = slide(A, dir);
    if (!first.moved) continue;
    const taken = new Set(A.tiles.map(t => t.r * SIZE + t.c));
    let total = 0, spots = 0;
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (taken.has(i)) continue;
      spots++;
      for (const [v, chance] of [[2, 0.9], [4, 0.1]]) {
        const B = copy(A);
        B.tiles.push({ id: B.nextId++, v, r: (i / SIZE) | 0, c: i % SIZE });
        let reply = -200;                         // no reply at all: the game would be over
        for (const d of Object.keys(VEC)) {
          const C = copy(B), next = slide(C, d);
          if (next.moved) reply = Math.max(reply, Math.log2(next.gained + 1) * 2 + worth(C));
        }
        total += chance * reply;
      }
    }
    const score = Math.log2(first.gained + 1) * 2 + (spots ? total / spots : worth(A));
    if (score > bestScore) { bestScore = score; best = dir; }
  }
  return best;
}

export function canMove(S) {
  if (S.tiles.length < SIZE * SIZE) return true;
  const g = gridOf(S);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    if (c + 1 < SIZE && g[r][c].v === g[r][c + 1].v) return true;
    if (r + 1 < SIZE && g[r][c].v === g[r + 1][c].v) return true;
  }
  return false;
}

export const maxTile = S => S.tiles.reduce((m, t) => Math.max(m, t.v), 0);

// ---------- screen ----------

export default class Game2048 {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.prev = null;
    this.best = store.get('2048:best', 0) || 0;
    this.els = new Map();
    this.dead = false;
    this.swipe = null;
    this.cell = 0; this.gap = 0;

    this.wrap = el('div', { class: 'g2048' });
    this.boardEl = el('div', { class: 'g2048-board' });
    for (let i = 0; i < SIZE * SIZE; i++) this.boardEl.append(el('i', { class: 'g2048-slot' }));
    this.tilesEl = el('div', { class: 'g2048-tiles' });
    this.boardEl.append(this.tilesEl);
    this.wrap.append(this.boardEl);
    this.stage.append(this.wrap);

    this.wrap.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.swipe = { x: e.clientX, y: e.clientY, done: false };
    });
    this.wrap.addEventListener('pointermove', e => {
      const s = this.swipe;
      if (!s || s.done) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      s.done = true;
      this.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    this.wrap.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    const end = () => { this.swipe = null; };
    this.wrap.addEventListener('pointerup', end);
    this.wrap.addEventListener('pointercancel', end);

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Swipe to slide every tile as far as it will go. On a keyboard, use the arrow keys. When two tiles with the same number meet they join into one tile worth double. Each move adds a new 2 or 4. Reach the 2048 tile to win; you can keep going after that. The game ends when the board is full and nothing can join. Undo takes back your last move only. Hint suggests a direction by rule of thumb: keep the board open and the biggest tile in a corner.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const saved = store.get('save:2048');
    if (saved && saved.S && Array.isArray(saved.S.tiles) && saved.S.tiles.length && !saved.S.over) {
      this.S = saved.S;
      this.prev = saved.prev || null;
      for (const t of this.S.tiles) { delete t.fresh; delete t.merged; }
    } else this.S = newState();
    this.fit();
    this.refresh();
  }

  destroy() {
    this.dead = true;
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.over) store.set('save:2048', { S: this.S, prev: this.prev }); }

  askNew() {
    const S = this.S;
    if (S && !S.over && S.moves > 8) {
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You will lose this board. Your score is ${fmtNum(S.score)}.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame() {
    this.recordEnd();
    this.S = newState();
    this.prev = null;
    sound.play('deal');
    for (const node of this.els.values()) node.remove();
    this.els.clear();
    this.render([]);
    this.refresh();
    this.pause();
  }

  // Counts a finished or abandoned board toward the statistics, once per board.
  recordEnd() {
    const S = this.S;
    if (!S || !S.moves) return;
    const st = store.get('2048:stats', { played: 0, wins: 0, bestTile: 0 });
    if (!S.recorded) { S.recorded = true; st.played++; }
    if (S.won && !S.winRecorded) { S.winRecorded = true; st.wins++; }
    st.bestTile = Math.max(st.bestTile || 0, maxTile(S));
    store.set('2048:stats', st);
  }

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const size = Math.floor(clamp(Math.min(W - 28, H - 28), 160, 520));
    this.gap = Math.round(size * 0.028);
    this.cell = (size - this.gap * (SIZE + 1)) / SIZE;
    const s = this.boardEl.style;
    s.setProperty('--size', size + 'px');
    s.setProperty('--gap', this.gap + 'px');
    s.setProperty('--cell', this.cell + 'px');
    this.tilesEl.classList.add('no-anim');
    this.render([]);
    void this.tilesEl.offsetWidth;
    this.tilesEl.classList.remove('no-anim');
  }

  pos(t) {
    const step = this.cell + this.gap;
    return `translate3d(${this.gap + t.c * step}px,${this.gap + t.r * step}px,0)`;
  }

  render(ghosts) {
    if (!this.S) return;
    const keep = new Set();
    for (const g of ghosts) {
      const node = this.els.get(g.id);
      if (!node) continue;
      node.style.transform = this.pos(g);
      node.style.zIndex = 1;
      this.els.delete(g.id);
      setTimeout(() => node.remove(), 150);
    }
    for (const t of this.S.tiles) {
      keep.add(t.id);
      let node = this.els.get(t.id);
      if (!node) {
        const digits = String(t.v).length;
        node = el('div', { class: `tile v${t.v > 2048 ? 'max' : t.v} d${Math.min(digits, 5)}${t.merged ? ' merged' : ''}${t.fresh ? ' fresh' : ''}` },
          el('div', { class: 'tile-in', text: String(t.v) }));
        node.style.transform = this.pos(t);
        node.style.zIndex = t.merged ? 3 : 2;
        this.tilesEl.append(node);
        this.els.set(t.id, node);
      } else {
        node.style.transform = this.pos(t);
      }
    }
    for (const [id, node] of this.els) if (!keep.has(id)) { node.remove(); this.els.delete(id); }
  }

  refresh() {
    const S = this.S;
    if (S.score > this.best) { this.best = S.score; store.set('2048:best', this.best); }
    this.shell.status([['Score', fmtNum(S.score)], ['Best', fmtNum(this.best)]]);
    this.shell.tool('undo', { disabled: !this.prev });
  }

  showHint() {
    if (this.dead || this.S.over) return;
    const dir = suggest(this.S);
    if (!dir) return;
    sound.play('select');
    this.shell.toast(`Try sliding ${dir}.`);
  }

  move(dir) {
    const S = this.S;
    if (this.dead || S.over) return;
    const before = JSON.stringify(S);
    const top = maxTile(S);
    const res = slide(S, dir);
    if (!res.moved) return;
    this.prev = before;
    const made = S.tiles.filter(t => t.merged).map(t => t.v).sort((a, b) => a - b);
    addRandom(S);
    this.render(res.ghosts);
    this.refresh();
    // Tiles that join play their notes; a move that only slides plays one low note.
    // (With a Score: every slide is the tune, a join a bell over it, a new largest tile a landmark.)
    // How far along: nothing until the 4 tile, a third at 32, two thirds at 256, all of it at 2048.
    sound.progress(Math.max(0, Math.min(1, (Math.log2(Math.max(4, maxTile(S))) - 2) / 9)));
    if (made.length) sound.play('merge', { values: made, best: maxTile(S) > top && maxTile(S) >= 16 }); else sound.play('slide');
    if (!S.won && maxTile(S) >= 2048) {
      S.won = true;
      sound.play('win', { delay: 0.35 });
      setTimeout(() => {
        if (this.dead || this.S !== S) return;
        this.shell.dialog({
          title: 'You made 2048',
          rows: [['Score', fmtNum(S.score)], ['Moves', fmtNum(S.moves)]],
          actions: [{ label: 'New game', onTap: () => this.newGame() }, { label: 'Keep going', primary: true }],
        });
      }, 500);
    } else if (!canMove(S)) {
      S.over = true;
      sound.play('over', { delay: 0.45 });
      this.recordEnd();
      store.del('save:2048');
      setTimeout(() => {
        if (this.dead || this.S !== S) return;
        this.shell.dialog({
          title: 'No moves left',
          rows: [['Score', fmtNum(S.score)], ['Best', fmtNum(this.best)], ['Largest tile', fmtNum(maxTile(S))]],
          actions: [{ label: 'Undo', onTap: () => this.undo() }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
        });
      }, 700);
    }
    this.pause();
  }

  undo() {
    if (!this.prev) return;
    const { recorded, winRecorded } = this.S;
    this.S = JSON.parse(this.prev);
    if (recorded) this.S.recorded = true;
    if (winRecorded) this.S.winRecorded = true;
    this.prev = null;
    for (const t of this.S.tiles) { delete t.fresh; delete t.merged; }
    for (const node of this.els.values()) node.remove();
    this.els.clear();
    this.render([]);
    this.refresh();
    sound.play('undo');
    this.pause();
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: '2048', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('2048'), onTap: () => this.shell.guide('2048') },
    ];
  }

  showStats() {
    const st = store.get('2048:stats', { played: 0, wins: 0, bestTile: 0 });
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Best score', fmtNum(this.best)],
        ['Largest tile', fmtNum(Math.max(st.bestTile || 0, maxTile(this.S)))],
        ['Boards finished', fmtNum(st.played)],
        ['Reached 2048', fmtNum(st.wins)],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    const dir = map[e.key] || map[e.key.toLowerCase()];
    if (dir && !e.ctrlKey && !e.metaKey) { e.preventDefault(); this.move(dir); return; }
    const k = e.key.toLowerCase();
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
  }
}
