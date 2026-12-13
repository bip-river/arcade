// What every solitaire shares: dealing, undo, saving your place, the clock,
// statistics and the win sequence. A game subclass supplies the rules.

import { CardTable } from './cards.js';
import { store, stats } from './store.js';
import { fmtTime, fmtNum } from './util.js';
import { cascade } from './winfx.js';
import { sound } from './sound.js';
import { hasGuide, guideHint } from '../guides/index.js';
import { puzzleTitle } from '../guides/puzzlerun.js';

const UNDO_LIMIT = 300;
const UNDO_SAVED = 60;

export class CardGame {
  constructor(ctx) {
    this.ctx = ctx;
    this.id = ctx.id;
    this.shell = ctx.shell;
    this.state = null;
    this.undoStack = [];
    this.snap = null;
    this.sel = null;
    this.dead = false;
    this.running = false;
    this.fx = null;
    this.table = new CardTable(ctx.stage, this);
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  // ---- rules a subclass provides -------------------------------------------
  deal() { throw new Error('deal() not implemented'); }
  layout() { throw new Error('layout() not implemented'); }
  grab() { return 0; }
  canDrop() { return false; }
  drop() {}
  tap() {}
  isWon() { return false; }
  statusItems() { return []; }
  statsKey() { return this.id; }
  dealFrom() { return 'stock'; }
  async afterMove() {}
  extraTools() { return []; }
  extraMenu() { return []; }
  winOrder() { return []; }
  winRows() { return []; }
  finalScore() { return null; }
  get rules() { return ''; }
  // A game with lessons in its strategy guide also provides these (see Golf):
  //   lessonState(lesson)  the position a lesson starts from, as a state
  //   lessonVerdict()      'win', 'lost' or 'unknown': can the deal still be won from here?
  // and sets this.lastMoved to the card it just played ("7d") or to 'stock'.
  lessonState() { throw new Error('lessonState() not implemented'); }
  lessonVerdict() { return 'unknown'; }
  async lessonAfterMove() {}

  // No moves are accepted once a deal is won or out of moves, or a lesson is answered.
  get locked() { return !this.state || !!this.state.won || !!this.state.over || !!this.state.lessonDone; }

  // A saved deal is only resumed if it still holds one full deck.
  usable(saved) {
    const S = saved && saved.state;
    if (!S || !S.piles || S.won || S.over) return false;
    const ids = new Set();
    for (const k in S.piles) { if (!Array.isArray(S.piles[k])) return false; for (const v of S.piles[k]) ids.add(v >> 1); }
    return ids.size === 52;
  }

  // ---- lifecycle -----------------------------------------------------------
  start() {
    const saved = store.get('save:' + this.id);
    if (this.usable(saved)) {
      this.state = saved.state;
      this.undoStack = Array.isArray(saved.undo) ? saved.undo : [];
      this.running = !!this.state.counted;
      this.buildTools();
      this.table.relayout();
      this.refresh();
      this.resumed();
    } else {
      this.buildTools();
      this.newGame();
    }
  }

  resumed() {}

  destroy() {
    this.dead = true;
    clearInterval(this.ticker);
    this.stopFx();
    this.table.hint(null);
    if (this.state && this.state.over) this.closeOut();     // left at a dead end: the deal is lost
    if (this.state && !this.state.won && !this.state.over) this.save();
    this.table.destroy();
  }

  newGame(opts = {}) {
    if (this.table.busy) return;
    this.closeOut();
    this.stopFx();
    this.table.hint(null);
    this.state = this.deal(opts);
    this.undoStack = [];
    this.snap = null;
    this.sel = null;
    this.running = false;
    this.table.select(null);
    this.table.relayout({ deal: this.dealFrom() });
    sound.play('deal');
    this.save();
    this.refresh();
  }

  restart() {
    if (this.lesson) { this.startLesson(this.lesson.guide, this.lesson.n); return; }
    this.newGame({ seed: this.state.seed });
  }

  // The same deal from the start. It ends this game, so it counts as a loss, like New game.
  askRestart() {
    if (!this.underway()) { this.restart(); return; }
    this.shell.dialog({
      title: 'Restart this deal?',
      text: 'This one will count as a loss.',
      center: true,
      actions: [{ label: 'Keep playing' }, { label: 'Restart', primary: true, onTap: () => this.restart() }],
    });
  }

  pause() { if (this.state && !this.state.won && !this.state.over) this.save(); }

  // A deal that was started and then dropped ends the winning streak.
  closeOut() {
    if (this.lesson) return;
    const S = this.state;
    if (S && S.counted && !S.won && !S.closed) stats.lost(this.statsKey());
  }

  stopFx() { if (this.fx) { this.fx.stop(); this.fx = null; } }

  // ---- moves ---------------------------------------------------------------
  begin() { this.snap = JSON.stringify(this.state); }

  async commit({ count = true } = {}) {
    const S = this.state;
    if (this.snap) {
      this.undoStack.push(this.snap);
      if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
      this.snap = null;
    }
    if (count) S.moves++;
    if (!S.counted) { S.counted = true; stats.played(this.statsKey()); }
    this.running = true;
    this.sel = null;
    this.table.select(null);
    this.table.hint(null);
    this.table.render();
    this.refresh();
    if (this.lesson) {
      // A lesson has no endings of its own: only what the game does by itself after a move.
      await this.lessonAfterMove();
      if (!this.dead && this.state === S && this.lesson) this.lessonCheck();
      return;
    }
    await this.afterMove();
    if (this.dead || this.state !== S) return;
    if (!S.won && this.isWon()) { this.win(); return; }
    this.save();
    this.refresh();
  }

  undo() {
    if (this.table.busy || !this.undoStack.length || this.state.won) return;
    const time = this.state.time;
    this.state = JSON.parse(this.undoStack.pop());
    this.state.time = time;
    this.state.counted = true;
    this.sel = null;
    this.table.select(null);
    this.table.hint(null);
    this.table.render();
    sound.play('undo');
    this.save();
    this.refresh();
    if (this.lesson) this.lessonAsk();
  }

  save() {
    if (this.lesson) return;               // a lesson is never saved: the deal in progress stays as it was
    store.set('save:' + this.id, { state: this.state, undo: this.undoStack.slice(-UNDO_SAVED) });
  }

  tick() {
    const S = this.state;
    if (!S || !this.running || S.won || S.over || this.dead || document.hidden) return;
    S.time++;
    this.onTick();
    this.refreshStatus();
    if (S.time % 5 === 0) this.save();
  }

  onTick() {}

  // ---- endings -------------------------------------------------------------
  win() {
    const S = this.state;
    S.won = true;
    this.running = false;
    const rows = this.winRows();
    const rec = stats.won(this.statsKey(), { time: S.time, score: this.finalScore(), ...this.scoreOrder() });
    this.undoStack = [];
    store.del('save:' + this.id);
    this.refresh();
    const order = this.winOrder();
    sound.play('win', { delay: 0.3, ...(this.endHeard ? this.endHeard() : {}) });
    if (order.length) this.fx = this.celebrate(order);
    const S0 = S;
    setTimeout(() => {
      if (this.dead || this.state !== S0) return;
      this.shell.dialog({
        title: 'You won!',
        rows: [
          ['Time', fmtTime(S.time) + (rec.newBestTime ? ' · New best!' : '')],
          ['Moves', fmtNum(S.moves) + (rec.newBestMoves ? ' · New best!' : '')],
          ...rows,
          ['Win streak', fmtNum(rec.stats.streak)],
        ],
        actions: [
          { label: 'Close' },
          { label: 'Deal again', primary: true, onTap: () => this.newGame() },
        ],
      });
    }, order.length ? (this.fx && this.fx.wait) || 1600 : 500);
  }

  scoreOrder() { return {}; }

  // How a win is celebrated: the cards leaving the homes and bouncing across the table,
  // unless a game has its own (Klondike's pond). Returns { stop(), wait? } (wait: ms before
  // the "You won!" sheet).
  celebrate(order) { return cascade(this.ctx.stage, this.table, order); }

  // Out of moves without winning. While a move can still be taken back the deal is
  // not counted as lost: that happens when it is given up (closeOut), so undoing out
  // of a dead end does not break a winning streak.
  gameOver(title, rows = []) {
    const S = this.state;
    if (S.over) return;
    S.over = true;
    this.running = false;
    const canUndo = this.undoStack.length > 0;
    if (!canUndo) { S.closed = true; stats.lost(this.statsKey()); }
    store.del('save:' + this.id);
    this.table.hint(null);
    this.refresh();
    sound.play('over', this.endHeard ? this.endHeard() : undefined);
    this.shell.dialog({
      title,
      rows,
      actions: [
        canUndo ? { label: 'Undo', onTap: () => this.undoFromOver() } : { label: 'Close' },
        { label: 'Deal again', primary: true, onTap: () => this.newGame() },
      ],
    });
  }

  undoFromOver() {
    const S = this.state;
    S.over = false;
    this.running = true;
    this.undo();
  }

  // ---- chrome --------------------------------------------------------------
  buildTools() {
    // In a lesson the point is to decide for yourself, so there is no Hint; New becomes Leave.
    if (this.lesson) {
      this.shell.tools([
        { id: 'new', label: 'Leave', onTap: () => this.endLesson() },
        { id: 'undo', label: 'Undo', onTap: () => this.undo() },
        { id: 'hint', label: 'Hint', hidden: true, onTap: () => {} },
      ]);
      return;
    }
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      ...this.extraTools(),
    ]);
  }

  // Shows a suggestion: the cards to move are raised and where they go is ringed.
  // Each game says what to suggest in hint(), which returns { lift, aim, say } or null.
  showHint() {
    const S = this.state;
    if (this.table.busy || !S || S.won || S.over || this.lesson) return;
    const h = this.hint();
    this.sel = null;
    this.table.select(null);
    this.table.hint(h);
    if (!h) { this.shell.toast('No move to suggest'); return; }
    if ((h.lift && h.lift.length) || (h.aim && h.aim.length)) sound.play('select');
    if (h.say) this.shell.toast(h.say);
  }

  hint() { return null; }

  // For a hint that finds the position lost: was the deal lost before a card was played?
  // Then Undo cannot help, and the hint should say so. `check` answers for the fresh
  // deal; it is asked once per deal.
  lostFromStart(check) {
    const S = this.state;
    if (!this.undoStack.length) return true;
    if (!this.startLost || this.startLost.seed !== S.seed) this.startLost = { seed: S.seed, lost: !!check() };
    return this.startLost.lost;
  }

  // A game far enough along that giving it up should be asked about: it counts as a loss.
  underway() {
    const S = this.state;
    return !this.lesson && !!(S && S.counted && !S.won && !S.over && !S.closed && S.moves > 3);
  }

  askNew() {
    if (this.lesson) return;
    if (this.underway()) {
      this.shell.dialog({
        title: 'Deal a new game?',
        text: 'This one will count as a loss.',
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  // How far along the game is, from 0 to 1 (a Score moves through its sections by this).
  // Here: the share of the pack on the foundations. Games without foundations say their own.
  progress() { const P = this.state.piles; let n = 0; for (const f of ['f0', 'f1', 'f2', 'f3']) n += P[f] ? P[f].length : 0; return n / 52; }

  refresh() {
    this.refreshStatus();
    const S = this.state;
    sound.progress(this.progress());
    this.shell.tool('undo', { disabled: !this.undoStack.length || S.won });
    this.shell.tool('hint', { disabled: !!(S.won || S.over) });
    this.refreshTools();
  }

  refreshTools() {}

  refreshStatus() { this.shell.status(this.statusItems()); }

  menu() {
    const guide = hasGuide(this.id) ? [{ label: 'Strategy', hint: guideHint(this.id), onTap: () => this.shell.guide(this.id) }] : [];
    if (this.lesson) {
      return [
        { label: 'Leave the lesson', onTap: () => this.endLesson() },
        { label: 'Restart the lesson', onTap: () => this.restart() },
        ...guide,
        { label: 'How to play', onTap: () => this.shell.howto(this.ctx.def.id, this.ctx.def.name, this.rules, this.howtoOpts ? this.howtoOpts() : {}) },
      ];
    }
    return [
      ...this.extraMenu(),
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Restart this deal', onTap: () => this.askRestart() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto(this.ctx.def.id, this.ctx.def.name, this.rules, this.howtoOpts ? this.howtoOpts() : {}) },
      ...guide,
    ];
  }

  // ---- lessons -------------------------------------------------------------
  // A lesson sets up a position from the strategy guide and checks each move. Nothing in
  // it is saved or counted in the statistics: the deal in progress stays saved, and comes
  // back when the lesson ends.
  startLesson(guide, n) {
    const L = guide.lessons[n];
    if (!L) return;
    if (!this.lesson && this.state && !this.state.won && !this.state.over) this.save();
    this.stopFx();
    this.table.busy = false;
    this.table.hint(null);
    this.lesson = { guide, n };
    this.state = { ...this.lessonState(L), moves: 0, time: 0, won: false, counted: true, lesson: true };
    this.undoStack = [];
    this.snap = null;
    this.sel = null;
    this.running = false;
    this.lastMoved = null;
    this.table.select(null);
    this.buildTools();
    this.table.relayout({ deal: this.dealFrom() });
    sound.play('deal');
    this.refresh();
    this.lessonAsk();
  }

  lessonTitle() {
    const { guide, n } = this.lesson;
    if (guide.levels) return puzzleTitle(guide, n, 'lesson');
    return `Lesson ${n + 1} of ${guide.lessons.length}: ${guide.lessons[n].title}`;
  }

  lessonAsk() {
    const L = this.lesson.guide.lessons[this.lesson.n];
    this.shell.lesson({ title: this.lessonTitle(), text: L.ask });
  }

  // After each move: can the deal still be won, and was this the move the lesson is about?
  lessonCheck() {
    const { guide, n } = this.lesson, L = guide.lessons[n], S = this.state, moved = this.lastMoved;
    this.shell.lesson({ title: this.lessonTitle(), text: 'Checking…' });
    // Let the move show before the search, which can take a moment on a phone.
    setTimeout(() => {
      if (this.dead || this.state !== S || !this.lesson) return;
      const v = this.lessonVerdict();
      const undo = { label: 'Undo', primary: true, onTap: () => this.undo() };
      if (v === 'win' && [].concat(L.answer).includes(moved)) {
        S.lessonDone = true;
        this.running = false;
        this.refresh();
        sound.play('select');
        const more = n + 1 < guide.lessons.length;
        this.shell.lesson({
          title: this.lessonTitle(), text: L.right, good: true,
          actions: [
            { label: 'Done', onTap: () => this.endLesson() },
            more ? { label: 'Next lesson', primary: true, onTap: () => this.startLesson(guide, n + 1) } : { label: 'All lessons', primary: true, onTap: () => { this.endLesson(); this.shell.guide(this.id); } },
          ],
        });
      } else if (v === 'lost') {
        this.shell.lesson({ title: this.lessonTitle(), text: (L.wrong && L.wrong[moved]) || 'Now the deal can’t be won. Undo and try again.', actions: [undo] });
      } else if (v === 'win') {
        this.shell.lesson({ title: this.lessonTitle(), text: L.other || 'The deal can still be won, but this lesson is about a different move. Undo and try again.', actions: [undo] });
      } else {
        this.shell.lesson({ title: this.lessonTitle(), text: 'The check took too long to give an answer. Undo and try again.', actions: [undo] });
      }
    }, 60);
  }

  // Back to the deal that was in progress (or a new one, if there was none).
  endLesson() {
    if (!this.lesson) return;
    this.lesson = null;
    this.shell.lesson(null);
    this.table.hint(null);
    this.start();
  }

  statRows(key) {
    const s = stats.get(key);
    const pct = s.played ? Math.round((s.won / s.played) * 100) + '%' : '–';
    return [
      ['Played', fmtNum(s.played)],
      ['Won', `${fmtNum(s.won)} (${pct})`],
      ['Streak', fmtNum(s.streak)],
      ['Longest streak', fmtNum(s.bestStreak)],
      ['Best time', s.bestTime == null ? '–' : fmtTime(s.bestTime)],
    ];
  }

  showStats() {
    this.shell.dialog({
      title: 'Statistics',
      rows: this.statRows(this.statsKey()),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u' || k === 'backspace') { e.preventDefault(); this.undo(); }
    else if (k === 'n' && !e.ctrlKey && !e.metaKey) this.askNew();
    else if (k === 'h' && !e.ctrlKey && !e.metaKey) this.showHint();
  }
}

// Geometry helper shared by the column games: a row of `cols` equal columns.
export function columns(W, H, cols, { maxCw = 112, rowsTall = 3.4 } = {}) {
  const gap = Math.max(3, Math.round(W * 0.011));
  const pad = Math.max(5, Math.round(W * 0.016));
  let cw = Math.floor((W - pad * 2 - gap * (cols - 1)) / cols);
  cw = Math.max(24, Math.min(cw, maxCw, Math.floor((H - pad * 2) / rowsTall / 1.4)));
  const ch = Math.round(cw * 1.4);
  const x0 = Math.round((W - (cols * cw + (cols - 1) * gap)) / 2);
  return { cw, ch, gap, pad, x0, col: i => Math.round(x0 + i * (cw + gap)) };
}
