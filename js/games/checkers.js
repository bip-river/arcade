// Checkers, against the computer or a friend on the same phone. The rules and the
// computer player are in js/solve/checkers.js; the drawing in checkersart.js; who is
// playing, turns and the statistics come from js/core/opponents.js.

import { el, sleep, clamp, fmtNum, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';
import { setupLabel, loadSetup, askSetup, isNew, makeSeats, Turns, turnText, outcome, record, showStats, LEVEL_NAMES } from '../core/opponents.js';
import { newGame, moves, play, choose, hint, keyOf, count, lastOf, DARK, LIGHT } from '../solve/checkers.js';
import { puzzleState, puzzleStep, puzzleTitle } from '../guides/ckpuzzle.js';
import { boardSvg, pieceSvg, LOOKS, LOOK, KING } from './checkersart.js';

// Jack's choices (2026-12-07): a jump must be taken, and with two players the board
// turns to face whoever is to move. The other way of each is kept in the code and
// tested; to offer one as a choice on the New game sheet, set it to true here.
export const OFFER = { jumps: false, turn: false };
export { KING };
const OWN = { side: 'first', jumps: 'must', turn: 'turns' };
const SIDES = LOOKS[LOOK].sides;
const LEG = 300;           // one step or one jump, in ms ("Glide")
const SAVE = 'save:checkers';

export const WHY = {
  only: 'It’s your only move.',
  jump: n => (n > 1 ? `This jump takes ${n} pieces.` : 'This jump takes a piece.'),
  crown: 'This move makes a king.',
  trade: 'This gives up a piece to win more back.',
  save: 'Other moves lose a piece. This one doesn’t.',
  least: 'Every move loses something here. This one loses the least.',
  safe: 'Nothing to win yet. This move keeps your pieces safe.',
};
export const hintWords = h => (h.why === 'jump' ? WHY.jump(h.move.caps.length) : WHY[h.why]);

const END = {
  taken: (w, l) => `${l} has no pieces left.`,
  blocked: (w, l) => `${l} has no move left.`,
  repeat: () => 'The same position came up three times.',
  quiet: () => 'Forty moves each went by with no jump and no man moved.',
};

// A saved game is used only if it is whole.
export function valid(save) {
  const S = save && save.S;
  return !!S && Array.isArray(S.b) && S.b.length === 64 && S.b.every(p => p >= -2 && p <= 2) &&
    (S.turn === DARK || S.turn === LIGHT) && !!S.seen && !S.over && !!save.setup && Array.isArray(save.hist);
}

export default class Checkers {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.gen = 0;              // goes up whenever the board is replaced, to drop stale animations
    this.busy = false;
    this.sel = null;           // { from, prefix: [squares] } while a piece is chosen
    this.hinted = null;
    this.pcs = new Map();      // square -> the piece's element
    this.hist = [];
    this.asks = new Map();
    this.askId = 0;

    this.wrap = el('div', { class: 'ck-wrap' });
    this.top = el('div', { class: 'ck-who top' });
    this.bottom = el('div', { class: 'ck-who' });
    this.boardEl = el('div', { class: 'ck-board' });
    this.ground = el('div', { class: 'ck-ground', html: boardSvg(new Array(64).fill(0), { size: 100 }).replace('width="100" height="100"', '') });
    this.layer = el('div', { class: 'ck-layer' });
    this.boardEl.append(this.ground, this.layer);
    this.wrap.append(this.top, this.boardEl, this.bottom);
    this.stage.append(this.wrap);
    this.boardEl.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const t = e.target.closest ? e.target.closest('[data-sq]') : null;
      if (!t) { this.choose(null); return; }
      if (t.classList.contains('ck-dot')) this.tapDot(+t.dataset.sq); else this.tapPiece(+t.dataset.sq);
    });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    const must = this.setup.jumps === 'must';
    return 'Goal: Take all of the other side’s pieces, or leave them with no move.\n' +
      'Play: Tap a piece, then tap a dotted square. Pieces move one square diagonally, forward only.\n' +
      'Jumps: Jump over a piece next to yours to take it, if the square behind it is empty. A piece that can jump again from where it lands keeps going. ' +
      (must ? 'If you can jump, you have to. With more than one jump to choose from, any of them will do.' : 'Jumping is your choice, and you can stop part way: tap the piece again.') + '\n' +
      'Kings: A piece that reaches the far row becomes a king. Kings move and jump backward too.\n' +
      `Ties: The game is tied if the same position comes up three times, or after forty moves each with no jump and no plain piece moved.\n\n${SIDES[0]} moves first. Hint shows a good move and says why.`;
  }

  // ----- who is playing -----

  seat(turn = this.S.turn) { return this.seats[turn === DARK ? 0 : 1]; }
  get vsComputer() { return this.setup.mode === 'computer'; }
  // The board is drawn with the first side at the bottom, and turned round for a person
  // playing second, or for whoever is to move when the board turns between two players.
  get flipped() {
    if (this.vsComputer) return this.human === 1;
    return this.setup.turn === 'turns' && this.S.turn === LIGHT;
  }

  begin(setup) {
    this.setup = { ...OWN, ...setup };
    if (!OFFER.jumps) this.setup.jumps = OWN.jumps;
    if (!OFFER.turn) this.setup.turn = OWN.turn;
    this.human = this.setup.mode === 'computer' && this.setup.side === 'second' ? 1 : 0;
    this.seats = makeSeats(this.setup, { names: SIDES, human: this.human });
    if (this.turns) this.turns.stop();
    this.turns = new Turns(this.seats, { first: 0 });
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const fresh = isNew('checkers');
    const saved = store.get(SAVE);
    if (valid(saved)) {
      this.begin(saved.setup);
      this.S = saved.S;
      this.hist = saved.hist;
      this.render();
      this.turn();
    } else this.newGame(loadSetup('checkers', OWN), true);
    if (fresh) this.askNew();
  }

  destroy() {
    this.dead = true;
    this.gen++;
    if (this.turns) this.turns.stop();
    if (this.worker) this.worker.terminate();
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }

  pause() { this.save(); }

  save() {
    if (this.lesson) return;
    if (this.S && !this.S.over && this.S.ply) store.set(SAVE, { S: this.S, setup: this.setup, hist: this.hist.slice(-40) });
  }

  // The New game sheet. A game well under way against the computer counts as lost.
  askNew() {
    askSetup({
      id: 'checkers', setup: this.setup || loadSetup('checkers', OWN),
      options: [
        { key: 'side', label: 'You move', when: s => s.mode === 'computer', choices: [['first', 'First'], ['second', 'Second']] },
        ...(OFFER.jumps ? [{ key: 'jumps', label: 'Jumps', choices: [['must', 'Must jump'], ['may', 'Your choice']] }] : []),
        ...(OFFER.turn ? [{ key: 'turn', label: 'Board', when: s => s.mode === 'friend', choices: [['still', 'Stays put'], ['turns', 'Turns each move']] }] : []),
      ],
      onStart: s => {
        const S = this.S;
        if (S && !S.over && S.ply >= 8 && this.vsComputer) {
          this.shell.dialog({
            title: 'Start a new game?',
            text: 'This game will count as lost.',
            center: true,
            actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => { record('checkers', this.setup, 'lost'); this.newGame(s); } }],
          });
        } else this.newGame(s);
      },
    });
  }

  newGame(setup = this.setup, quiet = false) {
    if (this.lesson) { this.lesson = null; this.shell.lesson(null); }
    this.begin(setup);
    this.S = newGame({ forced: this.setup.jumps === 'must' });
    this.hist = [];
    store.del(SAVE);
    if (!quiet) sound.play('deal');
    this.render();
    this.turn();
  }

  // ----- drawing -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const size = Math.floor(clamp(Math.min(W - 12, H - 96), 200, 640));
    this.wrap.style.setProperty('--board', size + 'px');
  }

  place(node, sq) {
    node.style.left = 1.691 + (sq & 7) * 12.077 + '%';
    node.style.top = 1.691 + (sq >> 3) * 12.077 + '%';
  }

  pieceHtml(p) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${pieceSvg({ side: p > 0 ? 1 : -1, king: Math.abs(p) === 2 ? KING : false })}</svg>`;
  }

  // Draws the whole board afresh, with nothing in motion.
  render() {
    this.gen++;
    this.busy = false;
    this.sel = null;
    this.hinted = null;
    clearTimeout(this.hintTimer);
    this.layer.replaceChildren();
    this.pcs.clear();
    this.S.b.forEach((p, sq) => {
      if (!p) return;
      const node = el('div', { class: 'ck-pc', html: this.pieceHtml(p) });
      node.dataset.sq = sq;
      this.place(node, sq);
      this.layer.append(node);
      this.pcs.set(sq, node);
    });
    this.fit();
    this.refresh();
    sound.progress(this.progress());
  }

  progress() { const n = count(this.S.b); return clamp((24 - n.dark - n.light) / 20, 0, 1); }

  who(node, seat, turnNow) {
    const side = seat.index === 0 ? 1 : -1;
    const text = turnNow && !this.S.over ? turnText(seat) : seat.name;
    const html = `<svg viewBox="0 -8 100 116" aria-hidden="true">${pieceSvg({ side })}</svg><span>${text}</span>`;
    if (node._html !== html) { node._html = html; node.innerHTML = html; }
    node.classList.toggle('on', turnNow && !this.S.over);
  }

  refresh() {
    const S = this.S, n = count(S.b), flip = this.flipped;
    this.boardEl.classList.toggle('flip', flip);
    const low = this.seats[flip ? 1 : 0], high = this.seats[flip ? 0 : 1];
    this.who(this.bottom, low, this.seat() === low);
    this.who(this.top, high, this.seat() === high);
    // Two people facing each other across the phone: the far name reads from the far side.
    this.top.classList.toggle('across', !this.vsComputer && this.setup.turn === 'still');
    this.shell.status([
      this.vsComputer ? ['Computer', LEVEL_NAMES[this.setup.level]] : ['With', 'a friend'],
      [SIDES[0], n.dark], [SIDES[1], n.light],
    ]);
    const mine = !S.over && this.turns.isHuman;
    this.shell.tool('undo', { disabled: this.lesson ? !this.lesson.step : !!S.over || !this.hist.some(h => !this.vsComputer || h.turn === (this.human ? LIGHT : DARK)) });
    this.shell.tool('hint', { disabled: !mine });
    this.marks();
  }

  // Dots where the chosen piece can go, a ring on it, and a ring on each piece that has
  // to jump.
  marks() {
    const S = this.S;
    for (const n of [...this.layer.querySelectorAll('.ck-dot')]) n.remove();
    const mine = !S.over && this.turns.isHuman && !this.busy;
    const legal = mine ? moves(S) : [];
    const must = S.forced && legal.some(m => m.caps.length) ? new Set(legal.map(m => m.from)) : new Set();
    const at = this.sel ? (this.sel.prefix.length ? this.sel.prefix[this.sel.prefix.length - 1] : this.sel.from) : -1;
    for (const [sq, node] of this.pcs) {
      const chosen = this.sel && sq === this.sel.from;
      node.classList.toggle('sel', !!chosen);
      node.classList.toggle('must', must.has(sq) && !this.sel);
      node.classList.toggle('hint', !!this.hinted && this.hinted.from === sq);
    }
    const dots = new Set();
    if (this.sel) for (const m of this.options()) dots.add(m.path[this.sel.prefix.length]);
    if (this.hinted) dots.add(this.hinted.to);
    for (const sq of dots) {
      if (sq == null) continue;
      const d = el('div', { class: 'ck-dot' + (this.hinted && this.hinted.to === sq && !this.sel ? ' hint' : '') });
      d.dataset.sq = sq;
      this.place(d, sq);
      this.layer.prepend(d);
    }
    void at;
  }

  // The moves still open to the chosen piece, given the squares tapped so far.
  options() {
    const { from, prefix } = this.sel;
    return moves(this.S).filter(m => m.from === from && prefix.every((sq, k) => m.path[k] === sq));
  }

  // ----- play -----

  choose(sq) {
    if (this.sel && this.sel.prefix.length) { this.render(); return; }      // part way through a jump: put it back
    this.sel = sq == null ? null : { from: sq, prefix: [] };
    this.setHint(null);
    this.marks();
  }

  tapPiece(sq) {
    const S = this.S;
    if (this.lesson && this.lesson.step < 0) return;
    if (this.dead || this.busy || S.over || !this.turns.isHuman) return;
    if (this.sel && this.sel.prefix.length) {
      // Part way through a jump: tapping the piece again stops there, where the rules allow.
      if (this.pcs.get(this.sel.from) === this.pcs.get(sq) || sq === this.sel.from) {
        const stop = this.options().find(m => m.path.length === this.sel.prefix.length);
        if (stop) this.commit(stop, this.sel.prefix.length);
        return;
      }
      this.render();
    }
    const p = S.b[sq];
    if (!p || (p > 0) !== (S.turn > 0)) { this.choose(null); return; }
    if (this.sel && this.sel.from === sq) { this.choose(null); return; }
    const legal = moves(S);
    if (!legal.some(m => m.from === sq)) {
      const node = this.pcs.get(sq);
      node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake');
      sound.play('invalid');
      this.shell.toast(S.forced && legal.some(m => m.caps.length) ? 'You have to jump. The ringed pieces can.' : 'That piece can’t move.');
      this.choose(null);
      return;
    }
    sound.play('select');
    this.choose(sq);
  }

  tapDot(sq) {
    if (this.lesson && this.lesson.step < 0) return;
    if (this.dead || this.busy || this.S.over || !this.turns.isHuman) return;
    if (!this.sel) {
      // A hinted square, with nothing chosen: choose the hinted piece first.
      if (this.hinted && this.hinted.to === sq) { const h = this.hinted; this.choose(h.from); this.tapDot(sq); }
      return;
    }
    const done = this.sel.prefix.length;
    const next = this.options().filter(m => m.path[done] === sq);
    if (!next.length) return;
    if (next.length === 1) { this.commit(next[0], done); return; }
    // More than one way on from here: go this far, and ask again.
    const node = this.pcs.get(this.sel.from), m = next[0];
    this.sel.prefix.push(sq);
    this.leg(node, m, done);
    this.marks();
    if (next.some(x => x.path.length === done + 1)) this.shell.toast('Tap a dot to jump again, or the piece to stop here.');
  }

  // One step or jump of a move, on the screen: the piece goes to its next square and a
  // piece it jumped fades away.
  leg(node, m, k) {
    this.place(node, m.path[k]);
    const taken = m.caps[k];
    if (taken != null) {
      const gone = this.pcs.get(taken);
      if (gone) { this.pcs.delete(taken); gone.classList.add('gone'); setTimeout(() => gone.remove(), 420); }
      sound.play('jump', { n: k + 1 });
    } else sound.play('step');
  }

  // Plays a move for whoever's turn it is. `done` legs are on the screen already.
  async commit(m, done = 0) {
    const S = this.S, gen = ++this.gen, node = this.pcs.get(m.from);
    this.hist.push({ b: S.b.slice(), turn: S.turn, quiet: S.quiet, ply: S.ply });
    const was = S.b[m.from];
    this.busy = true;
    this.sel = null;
    this.setHint(null);
    play(S, m);
    this.save();
    this.marks();
    node.classList.add('moving');
    const wait = reducedMotion() ? 0 : LEG;
    for (let k = done; k < m.path.length; k++) {
      this.leg(node, m, k);
      if (wait) await sleep(k < m.path.length - 1 ? wait + 60 : wait);
      if (this.dead || gen !== this.gen) return;
    }
    node.classList.remove('moving');
    this.pcs.delete(m.from);
    const to = lastOf(m);
    this.pcs.set(to, node);
    node.dataset.sq = to;
    if (m.crown) { node.innerHTML = this.pieceHtml(was * 2); sound.play('crown'); }
    sound.progress(this.progress());
    this.busy = false;
    if (this.lesson) { this.lessonAfter(m); return; }
    if (S.over) { this.refresh(); this.end(); return; }
    this.turn();
  }

  // Whoever is to move: the board turns if it should, and the computer starts thinking.
  turn() {
    const S = this.S;
    this.turns.set(S.turn === DARK ? 0 : 1);
    this.refresh();
    if (S.over || !this.turns.isComputer || this.lesson) return;
    const gen = this.gen;
    this.turns.think(seat => this.ask('move', seat.level), out => {
      if (this.dead || gen !== this.gen || !out) return;
      const m = moves(S).find(x => x.from === out.move.from && x.path.join() === out.move.path.join());
      if (m) this.commit(m);
    }, { pause: 700 }).catch(err => console.error(err));
  }

  // Asks the worker for a move or a hint; without a worker, works it out here.
  ask(what, level) {
    const S = { b: this.S.b, turn: this.S.turn, forced: this.S.forced, quiet: this.S.quiet, ply: this.S.ply, seen: this.S.seen, over: null };
    const here = () => (what === 'hint' ? hint(S) : choose(S, level));
    if (this.worker === undefined) {
      try {
        this.worker = new Worker(new URL('../solve/checkers-worker.js', import.meta.url), { type: 'module' });
        this.worker.onmessage = e => { const f = this.asks.get(e.data.id); this.asks.delete(e.data.id); if (f) f(e.data.out); };
        this.worker.onerror = () => { this.worker = null; for (const f of this.asks.values()) f(undefined); this.asks.clear(); };
      } catch { this.worker = null; }
    }
    if (!this.worker) return new Promise(r => setTimeout(() => r(here()), 30));
    return new Promise(resolve => {
      const id = ++this.askId;
      this.asks.set(id, out => resolve(out === undefined ? here() : out));
      this.worker.postMessage({ id, what, S, level });
    });
  }

  undo() {
    if (this.lesson) { if (!this.busy) this.startLesson(this.lesson.guide, this.lesson.n); return; }
    const S = this.S;
    if (this.dead || S.over || !this.hist.length) return;
    const mine = this.human ? LIGHT : DARK;
    if (this.vsComputer && !this.hist.some(h => h.turn === mine)) return;
    this.turns.stop();
    for (;;) {
      const h = this.hist.pop();
      const k = keyOf(S);
      if (S.seen[k] > 1) S.seen[k]--; else delete S.seen[k];
      S.b = h.b; S.turn = h.turn; S.quiet = h.quiet; S.ply = h.ply;
      if (!this.vsComputer || h.turn === mine || !this.hist.length) break;
    }
    sound.play('undo');
    this.render();
    this.turn();
    if (S.ply) this.save(); else store.del(SAVE);
  }

  async showHint() {
    const S = this.S;
    if (this.dead || this.busy || S.over || !this.turns.isHuman || this.hinting) return;
    if (this.sel && this.sel.prefix.length) this.render();
    this.hinting = true;
    const gen = this.gen;
    let h = null;
    try { h = await this.ask('hint'); } finally { this.hinting = false; }
    if (this.dead || gen !== this.gen || !h) return;
    this.sel = null;
    this.setHint({ from: h.move.from, to: h.move.path[0] });
    sound.play('select');
    this.shell.toast(hintWords(h));
  }

  setHint(h) {
    clearTimeout(this.hintTimer);
    this.hinted = h;
    if (h) { this.marks(); this.hintTimer = setTimeout(() => { this.hinted = null; this.marks(); }, 5000); }
  }

  end() {
    const S = this.S, over = S.over;
    store.del(SAVE);
    const w = over.winner === DARK ? 0 : over.winner === LIGHT ? 1 : null;
    const res = outcome(this.seats, w);
    const rec = record('checkers', this.setup, res.result);
    const cheer = res.result === 'won' || (!this.vsComputer && w != null);
    sound.play(cheer ? 'win' : 'over', { delay: 0.3 });
    const loser = w == null ? '' : this.seats[1 - w].name;
    let text = END[over.why](w == null ? '' : this.seats[w].name, loser === 'You' ? 'You' : loser);
    if (loser === 'You') text = text.replace('You has', 'You have');
    const s = rec.stats;
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: res.title,
        text,
        center: true,
        rows: this.vsComputer
          ? [['Level', LEVEL_NAMES[this.setup.level]], ['Won', fmtNum(s.won)], ['Lost', fmtNum(s.lost)], ['Tied', fmtNum(s.tied)], [rec.newBestStreak ? 'New best streak!' : 'Streak', fmtNum(s.streak)]]
          : [[`${SIDES[0]} won`, fmtNum(s.won)], [`${SIDES[1]} won`, fmtNum(s.lost)], ['Tied', fmtNum(s.tied)]],
        actions: [{ label: 'Close' }, { label: 'Play again', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // ----- puzzles from the strategy guide -----
  // A puzzle sets up a position and checks each of the player's moves against its line;
  // the computer's answers come from the line too. Nothing is saved or counted: the game
  // in progress is kept, and comes back when the puzzle ends.
  startLesson(guide, n) {
    const P = guide.lessons[n];
    if (!P) return;
    if (!this.lesson) this.save();
    if (this.turns) this.turns.stop();
    this.lesson = { guide, n, step: 0 };
    this.begin({ mode: 'computer', side: 'first', level: 'hard' });
    this.S = puzzleState(P);
    this.hist = [];
    sound.play('deal');
    this.render();
    this.turn();
    this.shell.lesson({ title: puzzleTitle(guide, n), text: P.ask, actions: [{ label: 'Stop', onTap: () => this.endLesson() }] });
  }

  // After each move in a puzzle: was it right, and what comes next?
  async lessonAfter(m) {
    const L = this.lesson, P = L.guide.lessons[L.n], gen = this.gen;
    this.turns.set(this.S.turn === DARK ? 0 : 1);
    if (L.step < 0) { this.refresh(); return; }       // the computer's answer to a wrong move
    const v = puzzleStep(P, L.step, m);
    const title = puzzleTitle(L.guide, L.n);
    const again = { label: 'Try again', primary: true, onTap: () => this.startLesson(L.guide, L.n) };
    const stop = { label: 'Stop', onTap: () => this.endLesson() };
    if (v === 'wrong') {
      // Show why: the computer answers the way it would in a game.
      L.step = -1;
      this.shell.lesson({ title, text: P.wrong, actions: [stop, again] });
      sound.play('invalid');
      this.refresh();
      if (!this.S.over) {
        const out = await this.ask('move', 'hard');
        if (this.dead || gen !== this.gen || this.lesson !== L || !out) { this.refresh(); return; }
        const r = moves(this.S).find(x => x.from === out.move.from && x.path.join() === out.move.path.join());
        if (r) { L.step = -2; await sleep(500); if (gen === this.gen && this.lesson === L) this.commit(r); return; }
      }
      this.refresh();
      return;
    }
    L.step++;
    if (v === 'done') {
      L.step = -1;
      this.refresh();
      sound.play('win', { delay: 0.2 });
      const more = L.n + 1 < L.guide.lessons.length;
      this.shell.lesson({
        title, text: P.right, good: true,
        actions: [
          { label: 'Done', onTap: () => this.endLesson() },
          more ? { label: 'Next puzzle', primary: true, onTap: () => this.startLesson(L.guide, L.n + 1) } : { label: 'Back to guide', primary: true, onTap: () => { this.endLesson(); this.shell.guide(this.id); } },
        ],
      });
      return;
    }
    if (v === 'reply') {
      // The other side's answer, from the line.
      const r = puzzleStep(P, L.step);
      this.refresh();
      await sleep(reducedMotion() ? 200 : 650);
      if (this.dead || gen !== this.gen || this.lesson !== L) return;
      this.commit(moves(this.S).find(x => x.from === r.from && x.path.join() === r.path.join()));
      return;
    }
    this.refresh();                                    // 'next': the player's move again
  }

  // Back to the game that was in progress (or a new one).
  endLesson() {
    if (!this.lesson) return;
    this.lesson = null;
    this.shell.lesson(null);
    this.gen++;
    const saved = store.get(SAVE);
    if (valid(saved)) {
      this.begin(saved.setup);
      this.S = saved.S;
      this.hist = saved.hist;
      this.render();
      this.turn();
    } else this.newGame(loadSetup('checkers', OWN), true);
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      ...(this.setup && this.setup.mode ? [{ label: 'Playing', hint: setupLabel(this.setup), onTap: () => this.askNew() }] : []),
      { label: 'Statistics', onTap: () => showStats(this.shell, 'checkers', { names: SIDES }) },
      { label: 'How to play', onTap: () => this.shell.howto('checkers', 'Checkers', this.rules) },
      { label: 'Strategy', hint: guideHint('checkers'), onTap: () => this.shell.guide('checkers') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'u') this.undo();
    else if (k === 'h') this.showHint();
    else if (k === 'escape') this.choose(null);
  }
}
