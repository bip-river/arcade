// Mines: clear the field without digging up a mine.
// Touch: tap digs, long-press flags, or switch the toolbar to Flag. Mouse: right-click flags.

import { guideHint } from '../guides/index.js';
import { el, fmtTime, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { layMines, safeSquare, workOut } from '../solve/mines.js';
import { puzzleTitle } from '../guides/puzzlerun.js';

export const LEVELS = {
  beginner: { name: 'Beginner', cols: 9, rows: 9, mines: 10 },
  intermediate: { name: 'Intermediate', cols: 16, rows: 16, mines: 40 },
  expert: { name: 'Expert', cols: 30, rows: 16, mines: 99 },
};

// ---------- rules (no DOM) ----------

export function newBoard(cols, rows, mines, level = 'custom') {
  const n = cols * rows;
  const zeros = () => new Array(n).fill(0);
  return {
    level, cols, rows, mines, placed: false,
    mine: zeros(), adj: zeros(), open: zeros(), flag: zeros(),
    opened: 0, flags: 0, over: false, won: false, hit: -1, time: 0, counted: false,
  };
}

export function neighbors(B, i) {
  const x = i % B.cols, y = (i / B.cols) | 0, out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < B.cols && ny >= 0 && ny < B.rows) out.push(ny * B.cols + nx);
  }
  return out;
}

// Mines go down after the first dig, so the first dig is always safe and, where
// there is room, opens a clearing. They are laid so the board can then be
// finished by reasoning alone: no guess is ever forced, though the reasoning may
// be long (see solve/mines.js).
export function placeMines(B, safe, rnd = Math.random) {
  const n = B.cols * B.rows;
  const laid = layMines(B.cols, B.rows, B.mines, safe, rnd);
  for (let i = 0; i < n; i++) B.mine[i] = laid[i];
  for (let i = 0; i < n; i++) B.adj[i] = neighbors(B, i).reduce((s, j) => s + B.mine[j], 0);
  B.placed = true;
}

// Returns the cells that changed.
export function reveal(B, i, rnd) {
  if (B.over || B.open[i] || B.flag[i]) return [];
  if (!B.placed) placeMines(B, i, rnd);
  if (B.mine[i]) { B.over = true; B.hit = i; return [i]; }
  const out = [], stack = [i];
  while (stack.length) {
    const j = stack.pop();
    if (B.open[j] || B.flag[j]) continue;
    B.open[j] = 1; B.opened++; out.push(j);
    if (B.adj[j] === 0) for (const k of neighbors(B, j)) if (!B.open[k] && !B.flag[k]) stack.push(k);
  }
  if (B.opened === B.cols * B.rows - B.mines) { B.won = true; B.over = true; }
  return out;
}

// For a hint: a square that can be worked out to be safe from the numbers showing,
// the numbers that show it, and any mines that proof relies on: { cell, from, mines },
// or null if nothing is certain.
// The player's flags are not trusted; only open squares are used.
export function hintFor(B) {
  if (B.over || !B.placed) return null;
  return safeSquare(B.cols, B.rows, B.mines, B.open, B.adj);
}

// A lesson's board (js/guides/mines.js): its mines laid and the squares shown opened.
export function lessonBoard(L) {
  const rows = L.mines.length, cols = L.mines[0].length;
  const B = newBoard(cols, rows, L.mines.join('').split('*').length - 1, 'lesson');
  for (let i = 0; i < cols * rows; i++) B.mine[i] = L.mines[(i / cols) | 0][i % cols] === '*' ? 1 : 0;
  for (let i = 0; i < cols * rows; i++) B.adj[i] = neighbors(B, i).reduce((s, j) => s + B.mine[j], 0);
  for (let i = 0; i < cols * rows; i++) if (L.shown[(i / cols) | 0][i % cols] !== '#') { B.open[i] = 1; B.opened++; }
  B.placed = true;
  B.counted = true;          // nothing in a lesson is counted
  return B;
}

// The squares that can be proved safe from what is showing, and how: { safe, how }.
export function provable(B) {
  const w = workOut(B.cols, B.rows, B.mines, B.open, B.adj);
  return { safe: w.safe, how: w.hint ? w.hint.how : '' };
}

// What a hint says about the square it rings: the reasoning, in a sentence.
export function hintWords(B, h) {
  if (B.flag[h.cell]) return 'That flag is on a safe square. Remove it.';
  const n = h.from.length ? B.adj[h.from[0]] : 0, mines = n === 1 ? '1 mine' : `${n} mines`;
  const unmarked = h.mines.some(i => !B.flag[i]);
  if (h.how === 'count' || !h.from.length) return 'Safe. These numbers already account for every mine left, so the squares they don’t touch are clear.';
  if (h.how === 'every') return 'Safe. However the mines fit these numbers, this square is clear.';
  if (h.how === 'pair') return 'Safe. One ringed number’s mines must be in the squares both numbers touch. That’s every mine the other number needs, so its other squares are clear.';
  if (unmarked) return `Safe. The ${h.mines.length === 1 ? 'square' : 'squares'} ringed in red must be ${h.mines.length === 1 ? 'a mine' : 'mines'}, so the ${n} already has its ${mines}.`;
  return `Safe. The ringed ${n} already touches ${mines}.`;
}

// Tap an open number whose flags are all placed to open the rest around it.
export function chord(B, i) {
  if (B.over || !B.open[i] || !B.adj[i]) return [];
  const nb = neighbors(B, i);
  if (nb.filter(j => B.flag[j]).length !== B.adj[i]) return [];
  let out = [];
  for (const j of nb) {
    if (B.open[j] || B.flag[j]) continue;
    out = out.concat(reveal(B, j));
    if (B.over) break;
  }
  return out;
}

export function toggleFlag(B, i) {
  if (B.over || B.open[i]) return false;
  B.flag[i] = B.flag[i] ? 0 : 1;
  B.flags += B.flag[i] ? 1 : -1;
  return true;
}

// ---------- screen ----------

// The face on the New button: at ease, pleased, or undone. Drawn here rather than borrowed from emoji.
const FACE = {
  play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.6"/><circle cx="8.9" cy="10" r=".9" fill="currentColor"/><circle cx="15.1" cy="10" r=".9" fill="currentColor"/><path d="M8.4 14.3Q12 17 15.6 14.3"/></svg>',
  won: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.6"/><path d="M7.6 10.5Q8.9 8.9 10.2 10.5M13.8 10.5Q15.1 8.9 16.4 10.5M7.9 13.7Q12 18 16.1 13.7"/></svg>',
  lost: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.6"/><path d="M7.8 8.9 10 11.1M10 8.9 7.8 11.1M14 8.9 16.2 11.1M16.2 8.9 14 11.1M8.8 16Q12 13.6 15.2 16"/></svg>',
};

export default class Mines {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.level = LEVELS[store.get('opt:mines:level')] ? store.get('opt:mines:level') : 'beginner';
    this.fitScreen = !!store.get('opt:mines:fit', false);
    this.mode = 'dig';
    this.B = null;
    this.cells = [];
    this.dead = false;
    this.press = null;
    this.pressTimer = 0;
    this.suppressClick = false;
    this.lastLong = 0;

    this.wrap = el('div', { class: 'mines-wrap' });
    this.boardEl = el('div', { class: 'mines-board' });
    this.wrap.append(this.boardEl);
    this.stage.append(this.wrap);
    this.bind();

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  get rules() {
    return 'Goal: Open every square that doesn’t hide a mine.\nNumbers: A number shows how many mines touch that square.\nPlay: Tap to dig. Press and hold to flag, or switch the toolbar to Flag and tap. With a mouse, right-click to flag. Tap a number whose mines are all flagged to open the squares around it.\n\nYour first dig is always safe, and you never need to guess. There’s always a square you can work out, though some take thought. Hint rings one, along with the numbers that prove it.';
  }

  key(level = this.B.level) { return 'mines-' + level; }

  tools() {
    if (this.lesson) {
      this.shell.tools([
        { id: 'new', label: 'Leave', onTap: () => this.endLesson() },
        { id: 'mode', label: 'Tap action', seg: [{ value: 'dig', label: 'Dig' }, { value: 'flag', label: 'Flag' }], value: this.mode, onChange: v => { this.mode = v; } },
      ]);
      return;
    }
    this.shell.tools([
      { id: 'new', label: 'New', face: FACE.play, onTap: () => this.askNew() },
      { id: 'mode', label: 'Tap action', seg: [{ value: 'dig', label: 'Dig' }, { value: 'flag', label: 'Flag' }], value: this.mode, onChange: v => { this.mode = v; } },
      { id: 'level', label: LEVELS[this.level].name, onTap: () => this.pickLevel() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
  }

  start() {
    this.tools();
    const saved = store.get('save:mines');
    if (saved && saved.mine && !saved.over && LEVELS[saved.level] && saved.mine.length === saved.cols * saved.rows) {
      this.B = saved;          // this.level stays the chosen level: it may be waiting for the next game
      this.build();
    } else this.newGame();
  }

  // ---- lessons (js/guides/mines.js) ----
  // A lesson is a small board part way through: dig a square that can be proved safe.
  // Nothing in it is saved or counted, and the game in progress comes back afterwards.
  startLesson(guide, n) {
    const L = guide.lessons[n];
    if (!L) return;
    if (!this.lesson) this.pause();
    this.lesson = { guide, n, done: false };
    this.B = lessonBoard(L);
    this.setHint(null);
    this.tools();
    this.build();
    sound.play('deal');
    this.lessonSay(L.ask);
  }

  lessonSay(text, extra = {}) {
    const { guide, n } = this.lesson;
    const title = guide.levels ? puzzleTitle(guide, n, 'lesson') : `Lesson ${n + 1} of ${guide.lessons.length}: ${guide.lessons[n].title}`;
    this.shell.lesson({ title, text, ...extra });
  }

  // A dig in a lesson: right if the square can be proved safe from what is showing.
  lessonDig(i) {
    const B = this.B, { guide, n } = this.lesson, L = guide.lessons[n];
    if (this.lesson.done || B.open[i] || B.flag[i]) return;
    if (B.mine[i]) { sound.play('invalid'); this.lessonSay(L.mine || 'That square hides a mine. Try again.'); return; }
    if (!provable(B).safe.includes(i)) {
      sound.play('invalid');
      this.lessonSay('That square is clear, but nothing showing proves it, so it was a guess. Find one you can prove.');
      return;
    }
    this.lesson.done = true;
    const changed = reveal(B, i);
    for (const j of changed) this.paint(j);
    for (const j of L.look || []) this.paint(j);
    sound.play('dig', { num: B.adj[i], pan: this.pan(i) });
    this.refresh();
    const more = n + 1 < guide.lessons.length;
    this.lessonSay(L.right, {
      good: true,
      actions: [
        { label: 'Done', onTap: () => this.endLesson() },
        more ? { label: 'Next lesson', primary: true, onTap: () => this.startLesson(guide, n + 1) } : { label: 'All lessons', primary: true, onTap: () => { this.endLesson(); this.shell.guide('mines'); } },
      ],
    });
  }

  endLesson() {
    if (!this.lesson) return;
    this.lesson = null;
    this.shell.lesson(null);
    this.B = null;
    this.start();
  }

  destroy() {
    this.dead = true;
    clearInterval(this.ticker);
    clearTimeout(this.pressTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (!this.lesson && this.B && this.B.placed && !this.B.over) store.set('save:mines', this.B); }

  newGame() {
    if (this.lesson) return;
    const old = this.B;
    if (old && old.counted && !old.over) stats.lost(this.key(old.level));
    const L = LEVELS[this.level];
    // The wide expert board is turned on its side for an upright phone.
    const tall = this.stage.clientHeight > this.stage.clientWidth;
    const cols = tall ? Math.min(L.cols, L.rows) : Math.max(L.cols, L.rows);
    const rows = tall ? Math.max(L.cols, L.rows) : Math.min(L.cols, L.rows);
    this.B = newBoard(cols, rows, L.mines, this.level);
    sound.play('deal');
    store.del('save:mines');
    this.build();
  }

  build() {
    const B = this.B;
    this.boardEl.style.gridTemplateColumns = `repeat(${B.cols}, var(--cell))`;
    const frag = document.createDocumentFragment();
    this.cells = [];
    for (let i = 0; i < B.cols * B.rows; i++) {
      const c = el('div', { class: 'cell' });
      c.dataset.i = i;
      this.cells.push(c);
      frag.append(c);
    }
    this.boardEl.replaceChildren(frag);
    this.fit();
    for (let i = 0; i < this.cells.length; i++) this.paint(i);
    this.wrap.scrollTop = 0; this.wrap.scrollLeft = 0;
    if (!this.lesson) this.shell.tool('level', { label: LEVELS[B.level].name });
    this.refresh();
  }

  fit() {
    const B = this.B;
    if (!B) return;
    const W = this.stage.clientWidth - 24, H = this.stage.clientHeight - 24;
    if (W <= 0 || H <= 0) return;
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    const fitCell = Math.floor(Math.min(W / B.cols, H / B.rows));
    const min = this.fitScreen ? 16 : coarse ? 34 : 24;
    this.boardEl.style.setProperty('--cell', clamp(fitCell, min, coarse ? 46 : 38) + 'px');
  }

  // Rings a square that can be worked out (brass), the numbers that show it (ink), and
  // any square those numbers already prove to be a mine (red).
  showHint() {
    const B = this.B;
    if (B.over || this.lesson) return;
    if (!B.placed) { this.shell.toast('Dig anywhere. The first dig is always safe.'); return; }
    const h = hintFor(B);
    this.setHint(h);
    if (!h) { this.shell.toast('Nothing can be proved safe from here.'); return; }
    sound.play('select');
    this.shell.toast(hintWords(B, h));
  }

  setHint(h) {
    clearTimeout(this.hintTimer);
    const old = this.hinted;
    this.hinted = h || null;
    for (const x of [old, h]) if (x) for (const i of [x.cell, ...x.from, ...x.mines]) if (this.cells[i]) this.paint(i);
    if (h) this.hintTimer = setTimeout(() => this.setHint(null), 3600);
  }

  paint(i) {
    const B = this.B, c = this.cells[i];
    let cls = 'cell', txt = '';
    const lost = B.over && !B.won;
    const h = this.hinted;
    if (this.lesson && (this.lesson.guide.lessons[this.lesson.n].look || []).includes(i)) cls += ' why';
    if (h && !B.over) {
      if (i === h.cell) cls += ' hint';
      else if (h.from.includes(i)) cls += ' why';
      else if (h.mines.includes(i) && !B.flag[i]) cls += ' must';
    }
    if (B.open[i]) {
      cls += ' open';
      if (B.adj[i]) { cls += ' n' + B.adj[i]; txt = String(B.adj[i]); }
    } else if (lost && B.mine[i] && !B.flag[i]) cls += ' open mine' + (i === B.hit ? ' hit' : '');
    else if (lost && B.flag[i] && !B.mine[i]) cls += ' flag wrong';
    else if (B.flag[i]) cls += ' flag';
    if (c.className !== cls) c.className = cls;
    if (c.textContent !== txt) c.textContent = txt;
  }

  refresh() {
    const B = this.B;
    if (this.lesson) { this.shell.status([['Mines', B.mines - B.flags]]); return; }
    this.shell.status([['Mines', B.mines - B.flags], ['Time', fmtTime(B.time)]]);
    this.shell.tool('new', { face: B.won ? FACE.won : B.over ? FACE.lost : FACE.play });
  }

  tick() {
    const B = this.B;
    if (!B || !B.placed || B.over || this.dead || document.hidden || this.lesson) return;
    B.time++;
    this.refresh();
    if (B.time % 5 === 0) this.pause();
  }

  // ---- input ----

  indexOf(e) {
    const c = e.target.closest ? e.target.closest('.cell') : null;
    return c ? +c.dataset.i : -1;
  }

  bind() {
    const b = this.boardEl;
    b.addEventListener('pointerdown', e => {
      this.suppressClick = false;
      clearTimeout(this.pressTimer);
      const i = this.indexOf(e);
      if (i < 0 || e.pointerType === 'mouse') { this.press = null; return; }
      this.press = { i, x: e.clientX, y: e.clientY };
      this.pressTimer = setTimeout(() => {
        if (!this.press || this.press.i !== i || this.dead) return;
        this.press = null;
        this.suppressClick = true;
        this.lastLong = performance.now();
        if (this.B.open[i]) this.doChord(i); else this.doFlag(i);
        haptics.tick();
      }, 380);
    });
    b.addEventListener('pointermove', e => {
      const p = this.press;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) this.cancelPress();
    });
    b.addEventListener('pointerup', () => this.cancelPress());
    b.addEventListener('pointercancel', () => this.cancelPress());
    b.addEventListener('pointerleave', () => this.cancelPress());
    b.addEventListener('click', e => {
      if (this.suppressClick) { this.suppressClick = false; return; }
      const i = this.indexOf(e);
      if (i >= 0) this.act(i);
    });
    b.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (performance.now() - this.lastLong < 800) return;
      const i = this.indexOf(e);
      if (i >= 0) { if (this.B.open[i]) this.doChord(i); else this.doFlag(i); }
    });
    b.addEventListener('auxclick', e => {
      if (e.button !== 1) return;
      const i = this.indexOf(e);
      if (i >= 0) this.doChord(i);
    });
  }

  cancelPress() { clearTimeout(this.pressTimer); this.press = null; }

  act(i) {
    const B = this.B;
    if (B.over) return;
    if (this.lesson) { if (this.mode === 'flag') this.doFlag(i); else this.lessonDig(i); return; }
    if (B.open[i]) this.doChord(i);
    else if (this.mode === 'flag') this.doFlag(i);
    else if (!B.flag[i]) this.doReveal(i);
  }

  doFlag(i) {
    if (this.lesson && this.lesson.done) return;
    this.setHint(null);
    if (toggleFlag(this.B, i)) {
      sound.play(this.B.flag[i] ? 'flag' : 'unflag', this.B.flag[i] ? { pan: this.pan(i) } : { un: true, pan: this.pan(i) });
      this.paint(i); this.refresh(); this.pause();
    }
  }

  doReveal(i) { this.after(reveal(this.B, i), i); }
  doChord(i) { if (!this.lesson) this.after(chord(this.B, i), i); }
  // where a square is, left (-1) to right (1): its sounds are heard from there
  pan(i) { return this.B.cols > 1 ? ((i % this.B.cols) / (this.B.cols - 1)) * 2 - 1 : 0; }

  after(changed, at = changed[0]) {
    const B = this.B;
    this.setHint(null);
    if (!changed.length) return;
    if (!B.counted) { B.counted = true; stats.played(this.key()); }
    if (B.over) return this.finish(at);
    sound.progress(B.open.reduce((a, v) => a + (v ? 1 : 0), 0) / Math.max(1, B.cols * B.rows - B.mines));
    // the number uncovered sets the note (Walnut, and the single instrument)
    if (changed.length >= 6) sound.play('clear', { n: changed.length, pan: this.pan(at) }); else sound.play('dig', { num: B.adj[changed[0]], pan: this.pan(at) });
    for (const i of changed) this.paint(i);
    this.refresh();
    this.pause();
  }

  finish(at) {
    const B = this.B;
    store.del('save:mines');
    if (B.won) {
      for (let i = 0; i < B.mine.length; i++) if (B.mine[i] && !B.flag[i]) { B.flag[i] = 1; B.flags++; }
    }
    for (let i = 0; i < this.cells.length; i++) this.paint(i);
    this.refresh();
    if (!B.won) {
      stats.lost(this.key());
      sound.play('boom', { pan: B.hit >= 0 ? this.pan(B.hit) : this.pan(at ?? 0) });
      this.shell.toast('You hit a mine. Tap New to try again.');
      return;
    }
    sound.play('win', { delay: 0.15 });
    const rec = stats.won(this.key(), { time: B.time });
    setTimeout(() => {
      if (this.dead || this.B !== B) return;
      this.shell.dialog({
        title: 'Field cleared!',
        rows: [
          ['Level', LEVELS[B.level].name],
          ['Time', fmtTime(B.time) + (rec.newBestTime ? ' · New best!' : '')],
          ['Best time', fmtTime(rec.stats.bestTime)],
        ],
        actions: [{ label: 'Close' }, { label: 'Play again', primary: true, onTap: () => this.newGame() }],
      });
    }, 450);
  }

  // ---- options ----

  // A game is under way once its first dig counts it; giving it up counts as a loss.
  underway() { const B = this.B; return !this.lesson && !!(B && B.counted && !B.over); }

  askNew() {
    if (this.lesson) return;
    if (!this.underway()) { this.newGame(); return; }
    this.shell.dialog({
      title: 'Start a new game?',
      text: 'This one will count as a loss.',
      center: true,
      actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
    });
  }

  // A level starts now or with the next game (the player's pick, when a game is under way).
  // The level already chosen does nothing.
  setLevel(level) {
    if (level === this.level) return;
    const apply = () => { this.level = level; store.set('opt:mines:level', level); };
    if (this.B && this.B.level === level) { apply(); return; }
    this.shell.change({
      title: LEVELS[level].name + '?', underway: this.underway(),
      now: () => { apply(); this.newGame(); },
      later: () => { apply(); this.shell.toast(LEVELS[level].name + ' starts with your next game'); },
    });
  }

  levelItems() {
    return Object.entries(LEVELS).map(([id, L]) => ({
      label: L.name, group: 'Level',
      hint: id === this.level && this.B && this.B.level !== id ? 'Next game' : `${Math.min(L.cols, L.rows)} × ${Math.max(L.cols, L.rows)}, ${L.mines} mines`,
      checked: id === this.level,
      onTap: () => this.setLevel(id),
    }));
  }

  pickLevel() { this.shell.sheet({ title: 'Level', items: this.levelItems() }); }

  menu() {
    if (this.lesson) {
      return [
        { label: 'Leave the lesson', onTap: () => this.endLesson() },
        { label: 'Restart the lesson', onTap: () => this.startLesson(this.lesson.guide, this.lesson.n) },
        { label: 'Strategy', hint: guideHint('mines'), onTap: () => this.shell.guide('mines') },
        { label: 'How to play', onTap: () => this.shell.howto('mines', 'Mines', this.rules) },
      ];
    }
    return [
      ...this.levelItems(),
      {
        label: 'Shrink the board to fit the screen', hint: this.fitScreen ? 'On' : 'Off', checked: this.fitScreen,
        onTap: () => { this.fitScreen = !this.fitScreen; store.set('opt:mines:fit', this.fitScreen); this.fit(); },
      },
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('mines', 'Mines', this.rules) },
      { label: 'Strategy', hint: guideHint('mines'), onTap: () => this.shell.guide('mines') },
    ];
  }

  showStats() {
    this.shell.dialog({
      title: 'Statistics',
      groups: Object.entries(LEVELS).map(([id, L]) => {
        const s = stats.get('mines-' + id);
        return {
          name: L.name,
          rows: [
            ['Played', fmtNum(s.played)],
            ['Won', `${fmtNum(s.won)} (${s.played ? Math.round((s.won / s.played) * 100) + '%' : '–'})`],
            ['Best time', s.bestTime == null ? '–' : fmtTime(s.bestTime)],
          ],
        };
      }),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (this.lesson && k !== 'f') return;
    if (k === 'n') this.newGame();
    else if (k === 'f') { this.mode = this.mode === 'flag' ? 'dig' : 'flag'; this.shell.tool('mode', { value: this.mode }); }
    else if (k === 'h') this.showHint();
  }
}
