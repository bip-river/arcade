// Sliding blocks: slide the wooden blocks aside until the red one can leave by the gap.
// The rules come first, with nothing in them that touches the screen (so Node can test
// them); the screen is at the end. The search is in js/solve/slide.js.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { SIZE, EXIT_ROW, parseLevel, startOf, solved, grid, reach, chart, bestMoves, keyOf } from '../solve/slide.js';
import { LADDER } from './slidelevels.js';

// The ladder, easiest first: { text, fewest } for level 1, 2, 3...
export const LEVELS = LADDER.flatMap(([fewest, list]) => list.split(' ').map(text => ({ text, fewest })));
export const COUNT = LEVELS.length;

// A game: one level, where its blocks are now, and the moves made. A move is
// [block, from, to]. Sliding the same block twice running is one move, and sliding it
// back where it came from takes the move away again.
export function begin(level) {
  const blocks = parseLevel(LEVELS[level - 1].text);
  return { level, pos: startOf(blocks), hist: [], far: 0 };
}
export const blocksOf = S => parseLevel(LEVELS[S.level - 1].text);
export const fewestOf = S => LEVELS[S.level - 1].fewest;

// Slides block i to `to`. Returns false, changing nothing, if something is in the way.
export function slide(S, blocks, i, to) {
  const [lo, hi] = reach(blocks, S.pos, i);
  if (to === S.pos[i] || to < lo || to > hi) return false;
  const last = S.hist[S.hist.length - 1];
  if (last && last[0] === i) {
    if (last[1] === to) S.hist.pop(); else last[2] = to;
  } else S.hist.push([i, S.pos[i], to]);
  S.pos[i] = to;
  return true;
}

export function undo(S) {
  const m = S.hist.pop();
  if (!m) return null;
  S.pos[m[0]] = m[1];
  return m;
}

// What to suggest from here, given the level's chart: a move on a shortest way out.
//   move   [block, new position]
//   left   the fewest moves from here, this one included
//   why    'out'    the way is clear: the red block goes out
//          'red'    the red block moves up, or back, to make room
//          'way'    this block is in the red block's way and gets out of it
//          'room'   this block makes room for others
// Returns null when the level is solved. Among equally short ways it prefers the red
// block going out, then a block leaving the red block's way.
export function hintFor(S, blocks, ch) {
  const best = bestMoves(blocks, S.pos, ch);
  if (!best.length) return null;
  const left = ch.dist.get(keyOf(S.pos));
  const inWay = ([i, to]) => {
    const b = blocks[i];
    if (b.h || b.c < S.pos[0] + 2) return false;
    const covers = p => p <= EXIT_ROW && EXIT_ROW < p + b.len;
    return covers(S.pos[i]) && !covers(to);
  };
  const rank = m => (m[0] === 0 ? (m[1] === SIZE - 2 ? 0 : 2) : inWay(m) ? 1 : 3);
  const move = best.slice().sort((a, b) => rank(a) - rank(b))[0];
  return { move, left, why: ['out', 'way', 'red', 'room'][rank(move)] };
}

// What a hint says, in words.
export function hintWords(S, blocks, h) {
  if (!h) return '';
  const [i, to] = h.move, by = Math.abs(to - S.pos[i]);
  const dir = blocks[i].h ? (to > S.pos[i] ? 'right' : 'left') : (to > S.pos[i] ? 'down' : 'up');
  const go = `${by} ${by === 1 ? 'square' : 'squares'} ${dir}`;
  const more = h.left === 1 ? '' : ` ${h.left} moves to go at best.`;
  if (h.why === 'out') return 'The way is clear. Slide the red block out.';
  if (h.why === 'way') return `This block is in the red block’s way. Slide it ${go}.${more}`;
  if (h.why === 'red') return `Slide the red block ${go} to make room.${more}`;
  return `Slide this block ${go} to make room.${more}`;
}

// The best result on each level solved: { level: moves }.
export const records = () => store.get('slide:best', {});
// The level to open: the first one not yet solved (the last, once all are).
export function nextUnsolved(best = records(), from = 1) {
  for (let n = from; n <= COUNT; n++) if (best[n] == null) return n;
  for (let n = 1; n < from; n++) if (best[n] == null) return n;
  return COUNT;
}

const valid = S => S && S.level >= 1 && S.level <= COUNT && Array.isArray(S.pos) && Array.isArray(S.hist) &&
  (() => { const b = blocksOf(S); return S.pos.length === b.length && !!grid(b, S.pos); })();

// ---------- screen ----------

export default class Slide {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.blocks = [];
    this.chart = null;
    this.els = [];
    this.drag = null;
    this.dead = false;
    this.cell = 50;

    this.wrap = el('div', { class: 'sb-wrap' });
    this.boardEl = el('div', { class: 'sb-board' });
    this.gapEl = el('div', { class: 'sb-gap', html: '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
    this.ghostEl = el('div', { class: 'sb-ghost', hidden: '' });
    this.blocksEl = el('div', { class: 'sb-blocks' });
    this.boardEl.append(this.gapEl, this.ghostEl, this.blocksEl);
    this.wrap.append(this.boardEl);
    this.stage.append(this.wrap);

    this.wrap.addEventListener('pointerdown', e => this.down(e));
    this.wrap.addEventListener('pointermove', e => this.moveDrag(e));
    const end = e => this.up(e);
    this.wrap.addEventListener('pointerup', end);
    this.wrap.addEventListener('pointercancel', end);
    this.wrap.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Slide the red block out through the gap on the right.\nBlocks: Each block slides only along its length. Blocks lying across slide left and right, and upright blocks slide up and down. Drag a block to slide it.\nMoves: One slide of any distance is one move. Sliding the same block again right away doesn’t add a move.\nLevels: The levels get harder as the numbers go up. Each shows the fewest moves it can be solved in. You can play any level at any time.\n\nHint shows a move on a shortest way out and says what it’s for. Undo goes back as far as you like, and Reset puts the level back as it started.';
  }

  start() {
    this.shell.tools([
      { id: 'levels', label: 'Levels', onTap: () => this.chooseLevel() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'reset', label: 'Reset', onTap: () => this.reset() },
    ]);
    const saved = store.get('save:slide');
    if (valid(saved) && !saved.won) { this.S = saved; this.open(); } else this.load(nextUnsolved());
  }

  destroy() {
    this.dead = true;
    clearTimeout(this.hintTimer);
    clearTimeout(this.chartTimer);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.won) store.set('save:slide', this.S); }

  load(level) {
    this.S = begin(clamp(level, 1, COUNT));
    sound.play('deal');
    this.open();
    this.pause();
  }

  // Draws the level in this.S and charts it. The chart (every position, with its
  // distance from a way out) is made a moment after the level appears; a hint asked
  // for before then makes it on the spot.
  open() {
    const S = this.S;
    this.blocks = blocksOf(S);
    this.chart = null;
    this.setHint(null);
    this.drag = null;
    this.boardEl.classList.remove('won');
    this.els = this.blocks.map((b, i) => {
      const n = el('div', { class: 'sb-block' + (i === 0 ? ' red' : '') + (b.h ? ' across' : ' upright') });
      n.dataset.i = i;
      n.style.setProperty('--len', b.len);
      return n;
    });
    this.blocksEl.replaceChildren(...this.els);
    this.fit();
    this.refresh();
    clearTimeout(this.chartTimer);
    this.chartTimer = setTimeout(() => { if (!this.dead && this.S === S) { this.charted(); this.tellProgress(); } }, 120);
  }

  charted() {
    if (!this.chart) this.chart = chart(this.blocks, this.S.pos);
    return this.chart;
  }

  // How far along: the share of the level's fewest moves no longer needed.
  tellProgress() {
    const S = this.S, ch = this.chart;
    if (!ch) return;
    const d = ch.dist.get(keyOf(S.pos));
    if (d != null) sound.progress(clamp(1 - d / Math.max(1, fewestOf(S)), 0, 1));
  }

  // Blocks as large as the stage allows, with room at the right for the gap's arrow.
  fit() {
    if (!this.S) return;
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (W <= 0 || H <= 0) return;
    const cell = Math.floor(clamp(Math.min((W - 52) / SIZE, (H - 40) / SIZE), 24, 84));
    this.cell = cell;
    this.boardEl.style.setProperty('--cell', cell + 'px');
    this.els.forEach((n, i) => this.place(i));
  }

  xy(i, p = this.S.pos[i]) {
    const b = this.blocks[i];
    return b.h ? [p * this.cell, b.r * this.cell] : [b.c * this.cell, p * this.cell];
  }

  place(i, p) {
    const [x, y] = this.xy(i, p);
    this.els[i].style.transform = `translate3d(${x}px,${y}px,0)`;
  }

  refresh() {
    const S = this.S, best = records()[S.level];
    this.shell.status([['Level', fmtNum(S.level)], ['Moves', S.hist.length], ['Fewest', fewestOf(S)], ...(best != null ? [['Best', best]] : [])]);
    this.shell.tool('undo', { disabled: !S.hist.length || !!S.won });
    this.shell.tool('reset', { disabled: !S.hist.length || !!S.won });
    this.shell.tool('hint', { disabled: !!S.won });
  }

  // ---- dragging: a block follows the finger along its length, as far as it is free ----

  down(e) {
    if (this.dead || this.S.won || this.drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target.closest ? e.target.closest('.sb-block') : null;
    if (!t) return;
    const i = +t.dataset.i, b = this.blocks[i], [lo, hi] = reach(this.blocks, this.S.pos, i);
    this.drag = { i, id: e.pointerId, from: this.S.pos[i], lo, hi, at: this.S.pos[i], start: b.h ? e.clientX : e.clientY };
    t.classList.add('held');
    if (lo === hi) this.shake(i);
    try { this.wrap.setPointerCapture(e.pointerId); } catch { /* not every browser needs it */ }
  }

  moveDrag(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const b = this.blocks[d.i], by = ((b.h ? e.clientX : e.clientY) - d.start) / this.cell;
    d.at = clamp(d.from + by, d.lo, d.hi);
    this.place(d.i, d.at);
  }

  up(e) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    this.drag = null;
    this.els[d.i].classList.remove('held');
    const to = Math.round(d.at);
    if (to !== d.from) this.move(d.i, to); else this.place(d.i);
  }

  shake(i) {
    const t = this.els[i];
    t.classList.remove('shake');
    void t.offsetWidth;
    t.classList.add('shake');
  }

  move(i, to) {
    const S = this.S;
    if (this.dead || S.won || !slide(S, this.blocks, i, to)) return false;
    if (!S.counted) { S.counted = true; stats.played('slide'); }
    this.setHint(null);
    this.place(i);
    this.refresh();
    this.tellProgress();
    if (solved(S.pos)) { this.win(); return true; }
    // In a Score every slide is the next note of the tune. The red block rings a bell
    // when it moves, and each time it gets nearer the gap than ever before on this
    // level is a landmark.
    const red = i === 0, reachNew = red && to > (S.far || 0) && to > startOf(this.blocks)[0];
    if (reachNew) S.far = to;
    sound.play('shift', reachNew ? { reach: to } : red ? { red: true } : undefined);
    this.pause();
    return true;
  }

  win() {
    const S = this.S, moves = S.hist.length, fewest = fewestOf(S);
    S.won = true;
    store.del('save:slide');
    this.boardEl.classList.add('won');
    this.els[0].style.transform = `translate3d(${(SIZE + 1.2) * this.cell}px,${EXIT_ROW * this.cell}px,0)`;
    sound.play('win', { delay: 0.15 });
    const best = records(), old = best[S.level];
    const newBest = old == null || moves < old;
    if (newBest) { best[S.level] = moves; store.set('slide:best', best); }
    const rec = stats.won('slide');
    this.refresh();
    const next = nextUnsolved(best, S.level);
    const done = Object.keys(best).length;
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: 'Solved!',
        text: moves <= fewest ? 'You found the shortest way out!' : '',
        center: true,
        rows: [
          ['Level', fmtNum(S.level)],
          ['Moves', moves + (newBest && old != null ? ' · New best!' : '')],
          ['Fewest possible', fewest],
          ['Levels solved', `${fmtNum(done)} of ${fmtNum(COUNT)}`],
          ['Solved in a row', fmtNum(rec.stats.streak)],
        ],
        actions: [
          { label: 'Play again', onTap: () => this.load(S.level) },
          done >= COUNT && best[next] != null ? { label: 'Close' } : { label: 'Next level', primary: true, onTap: () => this.load(next) },
        ],
      });
    }, 650);
  }

  undo() {
    const S = this.S;
    if (this.dead || S.won || !S.hist.length) return;
    const m = undo(S);
    this.setHint(null);
    sound.play('undo');
    this.place(m[0]);
    this.refresh();
    this.tellProgress();
    this.pause();
  }

  reset() {
    const S = this.S;
    if (this.dead || S.won || !S.hist.length) return;
    S.pos = startOf(this.blocks);
    S.hist = [];
    S.far = 0;
    this.setHint(null);
    sound.play('gather');
    this.els.forEach((n, i) => this.place(i));
    this.refresh();
    this.tellProgress();
    this.pause();
  }

  // Rings the block to slide, shows where it goes, and says what the move is for.
  showHint() {
    const S = this.S;
    if (this.dead || S.won) return;
    const h = hintFor(S, this.blocks, this.charted());
    if (!h) return;
    this.setHint(h.move);
    sound.play('select');
    this.shell.toast(hintWords(S, this.blocks, h));
  }

  setHint(move) {
    clearTimeout(this.hintTimer);
    if (this.hinted != null && this.els[this.hinted]) this.els[this.hinted].classList.remove('hint');
    this.hinted = move ? move[0] : null;
    this.ghostEl.hidden = !move;
    if (!move) return;
    const [i, to] = move, b = this.blocks[i], [x, y] = this.xy(i, to);
    this.els[i].classList.add('hint');
    this.ghostEl.className = 'sb-ghost ' + (b.h ? 'across' : 'upright');
    this.ghostEl.style.setProperty('--len', b.len);
    this.ghostEl.style.transform = `translate3d(${x}px,${y}px,0)`;
    this.hintTimer = setTimeout(() => this.setHint(null), 5000);
  }

  askLeave(go) {
    const S = this.S;
    if (S && S.counted && !S.won && S.hist.length > 3) {
      this.shell.dialog({
        title: 'Leave this level?',
        text: `You’ll lose your ${S.hist.length} moves on level ${fmtNum(S.level)}.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'Leave', primary: true, onTap: go }],
      });
    } else go();
  }

  goTo(level) {
    if (!(level >= 1 && level <= COUNT)) return;
    this.askLeave(() => { const S = this.S; if (S && S.counted && !S.won) stats.lost('slide'); this.load(level); });
  }

  chooseLevel() {
    const S = this.S, best = records(), done = Object.keys(best).length, open = nextUnsolved(best);
    let close = null;
    const jump = n => { close(); this.goTo(n); };
    close = this.shell.dialog({
      title: 'Levels',
      text: `You’re on level ${fmtNum(S.level)} of ${fmtNum(COUNT)}, and you’ve solved ${fmtNum(done)}. Pick any level by number.`,
      center: true,
      buttons: [
        ...(S.level > 1 ? [{ label: `Previous: level ${fmtNum(S.level - 1)}`, onTap: () => jump(S.level - 1) }] : []),
        ...(S.level < COUNT ? [{ label: `Next: level ${fmtNum(S.level + 1)}`, onTap: () => jump(S.level + 1) }] : []),
        ...(best[open] == null && open !== S.level ? [{ label: `First unsolved: level ${fmtNum(open)}`, onTap: () => jump(open) }] : []),
      ],
      keypad: { max: COUNT, placeholder: 'Level number' },
      actions: [
        { label: 'Close' },
        {
          label: 'Go', primary: true, onTap: typed => {
            const n = parseInt(typed, 10);
            if (!(n >= 1 && n <= COUNT)) { this.shell.toast(`Pick a number from 1 to ${fmtNum(COUNT)}`); return false; }
            this.goTo(n);
            return true;
          },
        },
      ],
    });
  }

  menu() {
    return [
      { label: 'Choose a level', onTap: () => this.chooseLevel() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Sliding blocks', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint('slide'), onTap: () => this.shell.guide('slide') },
    ];
  }

  showStats() {
    const best = records(), solvedLevels = Object.keys(best).map(Number);
    const shortest = solvedLevels.filter(n => LEVELS[n - 1] && best[n] <= LEVELS[n - 1].fewest).length;
    const s = stats.get('slide');
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Levels solved', `${fmtNum(solvedLevels.length)} of ${fmtNum(COUNT)}`],
        ['Solved in the fewest moves', fmtNum(shortest)],
        ['Highest level solved', solvedLevels.length ? fmtNum(Math.max(...solvedLevels)) : '–'],
        ['Most solved in a row', fmtNum(s.bestStreak)],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'h') this.showHint();
    else if (k === 'r') this.reset();
    else if (k === 'l') this.chooseLevel();
  }
}
