// Tic-tac-toe: chalk on a slate, against the computer or a friend on the same phone.
// The rules and the computer players are in js/solve/tictactoe.js; who is playing, whose
// turn it is and the statistics come from js/core/opponents.js.

import { guideHint } from '../guides/index.js';
import { el, fmtNum, clamp, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { LEVEL_NAMES, loadSetup, isNew, askSetup, setupLabel, makeSeats, Turns, turnText, outcome, record, vsStats, statsKey, showStats } from '../core/opponents.js';
import { empty, winner, full, choose, hint, LINES } from '../solve/tictactoe.js';

const ID = 'tictactoe';
const MARKS = ['X', 'O'];
const PLACE = ['Top left', 'Top center', 'Top right', 'Middle left', 'Center', 'Middle right', 'Bottom left', 'Bottom center', 'Bottom right'];
const DRAW_MS = 330;              // a mark draws itself in about a third of a second
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
const center = i => [(i % 3) * 100 + 50, Math.floor(i / 3) * 100 + 50];

// Each stroke of a mark, as a path. Drawn by hand, so none is quite straight or round.
function strokes(mark, i) {
  const [x, y] = center(i);
  return mark === 'X'
    ? [`M${x - 27} ${y - 28}q28 26 55 56`, `M${x + 28} ${y - 27}q-30 27-56 55`]
    : [`M${x + 4} ${y - 30}c-38-6-44 54-6 60 40 4 44-56 2-61`];
}

// Who moves first in a game against the computer: the setup says, or the two take turns.
export function firstIsHuman(setup, gameNumber) {
  if (setup.first === 'you') return true;
  if (setup.first === 'computer') return false;
  return gameNumber % 2 === 0;
}

export default class TicTacToe {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.setup = loadSetup(ID, { first: 'turns' });
    this.count = store.get('ttt:count', 0) || 0;     // games started, for taking turns to go first
    this.board = empty();
    this.moves = [];                                 // squares in the order they were marked
    this.human = 0;                                  // the person's seat against the computer
    this.done = null;                                // the result once the game is over
    this.timers = new Set();

    // The slate takes over the whole game screen, not only the table.
    this.playEl = this.stage.closest('.play');
    if (this.playEl) this.playEl.classList.add('ttt-on');

    this.wrap = el('div', { class: 'ttt' });
    this.frame = el('div', { class: 'ttt-frame' });
    this.svg = svgEl('svg', { viewBox: '0 0 300 300', class: 'ttt-svg', 'aria-hidden': 'true' });
    this.svg.innerHTML =
      '<defs><filter id="ttt-chalk" filterUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="340"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter></defs>' +
      '<g class="ttt-grid" filter="url(#ttt-chalk)"><path d="M100 8q3 140-1 284M200 10q-4 150 2 282M8 100q150-4 284 1M9 200q140 4 283-2"/></g>' +
      '<g class="ttt-marks" filter="url(#ttt-chalk)"></g><g class="ttt-over" filter="url(#ttt-chalk)"></g>';
    this.marksEl = this.svg.querySelector('.ttt-marks');
    this.overEl = this.svg.querySelector('.ttt-over');
    this.cellsEl = el('div', { class: 'ttt-cells' });
    this.cells = PLACE.map((name, i) => {
      const b = el('button', { class: 'ttt-cell', type: 'button', 'aria-label': `${name}, empty` });
      b.addEventListener('click', () => this.tap(i));
      this.cellsEl.append(b);
      return b;
    });
    this.frame.append(this.svg, this.cellsEl);
    this.wrap.append(this.frame);
    this.stage.append(this.wrap);

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Get three of your marks in a row: across, down or corner to corner.\nPlay: X goes first. Take turns marking an empty square. If the board fills with no line, the game is a tie.\nPlayers: Play the computer on Easy, Medium or Hard, or play a friend on this phone.\n\nUndo takes back your last move. Hint marks a good square and says why. Hard never loses, so a tie against it is the best result.';
  }

  // ---------- starting and saving ----------

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.newGame() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    this.fit();
    const s = store.get('save:' + ID);
    if (s && Array.isArray(s.moves) && s.moves.length <= 9 && s.moves.every(i => Number.isInteger(i) && i >= 0 && i < 9) && new Set(s.moves).size === s.moves.length) {
      this.human = s.human === 1 ? 1 : 0;
      this.begin();
      for (const i of s.moves) { if (winner(this.board)) break; this.board[i] = MARKS[this.moves.length % 2]; this.moves.push(i); }
      this.turns.index = this.moves.length % 2;
      this.done = winner(this.board) || full(this.board) ? s.done || this.result() : null;
      this.redraw();
      this.refresh();
      this.go();
    } else this.newGame(true);
    if (isNew(ID)) this.pickPlayers();
  }

  // The seats and turns for the setup as it stands, on an empty board.
  begin() {
    this.stopTimers();
    if (this.turns) this.turns.stop();
    this.board = empty();
    this.moves = [];
    this.done = null;
    this.seats = makeSeats(this.setup, { names: MARKS, human: this.human });
    this.turns = new Turns(this.seats, { first: 0 });
  }

  newGame(quiet = false) {
    if (this.dead) return;
    this.human = this.setup.mode === 'computer' && !firstIsHuman(this.setup, this.count) ? 1 : 0;
    this.count++;
    store.set('ttt:count', this.count);
    this.begin();
    this.redraw();
    this.refresh();
    if (!quiet) sound.play('deal');
    sound.progress(0);
    this.save();
    this.go();
  }

  pickPlayers() {
    askSetup({
      id: ID, setup: this.setup,
      options: [{ key: 'first', label: 'First move', when: s => s.mode === 'computer', choices: [['turns', 'Take turns'], ['you', 'You'], ['computer', 'Computer']] }],
      onStart: s => { this.setup = s; this.newGame(); },
    });
  }

  save() { store.set('save:' + ID, { moves: this.moves, human: this.human, done: this.done }); }
  pause() { if (!this.dead) this.save(); }

  destroy() {
    this.dead = true;
    this.save();
    this.stopTimers();
    if (this.turns) this.turns.stop();
    this.ro.disconnect();
    if (this.playEl) this.playEl.classList.remove('ttt-on');
    this.wrap.remove();
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }
  stopTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }

  // ---------- play ----------

  get mark() { return MARKS[this.moves.length % 2]; }

  // Whoever is to move: the computer works its move out, a person is waited for.
  go() {
    if (this.dead || this.done || !this.turns.isComputer) return;
    const mark = this.mark, level = this.turns.seat.level;
    this.turns.think(() => choose(this.board, mark, level), i => this.place(i), { pause: reducedMotion() ? 500 : 750 }).catch(err => console.error(err));
    this.refresh();
  }

  tap(i) {
    if (this.dead || this.done) return;
    if (!this.turns.isHuman || this.turns.thinking) return;
    if (this.board[i]) { sound.play('invalid'); return; }
    this.place(i);
  }

  place(i) {
    if (this.dead || this.done || this.board[i]) return;
    const mark = this.mark;
    this.clearHint();
    this.board[i] = mark;
    this.moves.push(i);
    this.drawMark(mark, i, true);
    // X and O answer each other: one side carries the tune, the other replies lower.
    // Against the computer the tune is yours; between friends it is X's.
    const tune = this.setup.mode === 'computer' ? this.turns.isHuman : mark === 'X';
    sound.progress(this.moves.length / 9);
    sound.play(tune ? 'mark' : 'reply');
    const win = winner(this.board);
    if (win || full(this.board)) { this.finish(win); return; }
    this.turns.next();
    this.refresh();
    this.save();
    this.go();
  }

  result() {
    const win = winner(this.board);
    return outcome(this.seats, win ? MARKS.indexOf(win.player) : null);
  }

  finish(win) {
    const end = this.result();
    this.done = end;
    const r = record(ID, this.setup, end.result);
    this.refresh();
    this.save();
    this.drawEnd(win, true);
    const cheer = end.result === 'won' || (win && this.setup.mode === 'friend');
    sound.play(cheer ? 'win' : 'over', { delay: win ? 0.5 : 0.35 });
    const s = r.stats, vs = this.setup.mode === 'computer';
    const board = this.board;
    this.later(() => {
      if (this.board !== board) return;
      this.shell.dialog({
        title: end.title,
        text: vs && end.result === 'tied' && this.setup.level === 'hard' ? 'Hard never loses. A tie is the best result.' : r.newBestStreak ? 'New best streak!' : '',
        center: true,
        rows: vs
          ? [['Level', LEVEL_NAMES[this.setup.level]], ['Won', fmtNum(s.won)], ['Lost', fmtNum(s.lost)], ['Tied', fmtNum(s.tied)], ...(s.streak > 1 ? [['Streak', fmtNum(s.streak)]] : [])]
          : [['X won', fmtNum(s.won)], ['O won', fmtNum(s.lost)], ['Tied', fmtNum(s.tied)]],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, win ? 1250 : 800);
  }

  // Takes back the last move; against the computer, its reply as well, so it is your turn again.
  undo() {
    if (this.dead || this.done || !this.canUndo()) return;
    this.turns.stop();
    this.stopTimers();
    this.clearHint();
    let n = 1;
    if (this.setup.mode === 'computer') n = this.turns.isHuman ? 2 : 1;
    for (let k = 0; k < n && this.moves.length; k++) this.board[this.moves.pop()] = null;
    this.turns.index = this.moves.length % 2;
    this.redraw();
    this.refresh();
    sound.play('undo');
    sound.progress(this.moves.length / 9);
    this.save();
    this.go();
  }

  canUndo() {
    if (this.done || !this.moves.length) return false;
    if (this.setup.mode !== 'computer') return true;
    // there must be a move of the person's own to take back
    return this.moves.some((_, k) => k % 2 === this.human);
  }

  showHint() {
    if (this.dead || this.done || !this.turns.isHuman || this.turns.thinking) return;
    const h = hint(this.board, this.mark);
    if (!h) return;
    this.clearHint();
    const [x, y] = center(h.move);
    this.hintEl = svgEl('circle', { cx: x, cy: y, r: 38, class: 'ttt-hint' });
    this.overEl.append(this.hintEl);
    sound.play('select');
    this.shell.toast(`${PLACE[h.move]}. ${h.why}`);
  }
  clearHint() { if (this.hintEl) { this.hintEl.remove(); this.hintEl = null; } }

  // ---------- drawing ----------

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    this.frame.style.setProperty('--size', Math.floor(clamp(Math.min(W - 44, H - 44), 180, 440)) + 'px');
  }

  drawMark(mark, i, animate) {
    const g = svgEl('g', { class: 'ttt-mark ttt-' + mark.toLowerCase() });
    g.dataset.cell = i;
    const paths = strokes(mark, i), each = DRAW_MS / paths.length;
    paths.forEach((d, k) => {
      const p = svgEl('path', { d, pathLength: 1 });
      if (animate && !reducedMotion()) {
        p.style.strokeDasharray = '1 1';
        p.style.strokeDashoffset = '1';
        p.style.animation = `ttt-draw ${each}ms ease-out ${k * each}ms forwards`;
      }
      g.append(p);
    });
    this.marksEl.append(g);
    this.cells[i].setAttribute('aria-label', `${PLACE[i]}, ${mark}`);
  }

  // The chalk line through three in a row; the marks off it fade back.
  drawEnd(win, animate) {
    this.overEl.replaceChildren();
    this.wrap.classList.toggle('ttt-done', true);
    for (const g of this.marksEl.children) g.classList.toggle('ttt-off', !!win && !win.line.includes(+g.dataset.cell));
    if (!win) return;
    const [a, , c] = win.line, [x1, y1] = center(a), [x2, y2] = center(c);
    const dx = Math.sign(x2 - x1) * 34, dy = Math.sign(y2 - y1) * 34;
    const p = svgEl('path', { d: `M${x1 - dx} ${y1 - dy}Q${(x1 + x2) / 2 + dy * 0.12} ${(y1 + y2) / 2 - dx * 0.12} ${x2 + dx} ${y2 + dy}`, pathLength: 1, class: 'ttt-line ttt-' + win.player.toLowerCase() });
    if (animate && !reducedMotion()) {
      p.style.strokeDasharray = '1 1';
      p.style.strokeDashoffset = '1';
      p.style.animation = `ttt-draw 420ms ease-out ${DRAW_MS + 120}ms forwards`;
    }
    this.overEl.append(p);
  }

  redraw() {
    this.hintEl = null;
    this.marksEl.replaceChildren();
    this.overEl.replaceChildren();
    this.wrap.classList.remove('ttt-done');
    this.cells.forEach((b, i) => b.setAttribute('aria-label', `${PLACE[i]}, empty`));
    this.board.forEach((m, i) => { if (m) this.drawMark(m, i, false); });
    if (this.done) this.drawEnd(winner(this.board), false);
  }

  refresh() {
    const vs = this.setup.mode === 'computer';
    const who = this.done ? ['Result', this.done.title.replace(/!$/, '')] : [turnText(this.turns.seat), this.mark];
    this.shell.status([who, vs ? ['Computer', LEVEL_NAMES[this.setup.level]] : ['Playing', 'A friend']]);
    this.shell.tool('undo', { disabled: !this.canUndo() });
    this.shell.tool('hint', { disabled: !!this.done || !this.turns.isHuman });
    this.wrap.classList.toggle('ttt-wait', !this.done && !this.turns.isHuman);
  }

  // ---------- menu ----------

  menu() {
    return [
      { label: 'New game', onTap: () => this.newGame() },
      { label: 'Players', hint: setupLabel(this.setup), onTap: () => this.pickPlayers() },
      { label: 'Statistics', onTap: () => showStats(this.shell, ID, { names: MARKS }) },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Tic-tac-toe', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  onKey(e) {
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); } return; }
    if (/^[1-9]$/.test(e.key)) { this.tap(+e.key - 1); return; }
    const k = e.key.toLowerCase();
    if (k === 'u') this.undo();
    else if (k === 'n') this.newGame();
    else if (k === 'h') this.showHint();
  }

  // For the browser checks.
  get state() { return { board: this.board.slice(), moves: this.moves.slice(), human: this.human, done: this.done, turn: this.turns.index, thinking: this.turns.thinking, stats: vsStats(statsKey(ID, this.setup)) }; }
}

export { LINES };
