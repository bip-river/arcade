// Reversi, against the computer or a friend on the same phone. The rules and the computer
// player are in js/solve/reversi.js; the drawing in reversiart.js; who is playing, turns and
// the statistics come from js/core/opponents.js.

import { el, clamp, fmtNum, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';
import { setupLabel, loadSetup, askSetup, isNew, makeSeats, Turns, turnText, outcome, record, showStats, vsStats, statsKey, LEVEL_NAMES } from '../core/opponents.js';
import { newGame, moves, play, choose, hint, count, winnerOf, corners, DARK, LIGHT } from '../solve/reversi.js';
import { LOOKS, LOOK, faceSvg, boardSvg } from './reversiart.js';

const ID = 'reversi';
const SAVE = 'save:reversi';
// Choices for the options page: whether the squares you can play are dotted, how a disc
// turns, and whether the board size is offered. Kept here so a choice is one line.
export const SHOW = { dots: true, flip: 'ripple', sizes: true };
const OWN = { first: 'turns', size: 8 };
const FLIP_MS = 380;       // one disc turning over
const RIPPLE_MS = 70;      // the wait between discs one square farther from the new disc

export const WHY = {
  only: () => 'It’s your only move.',
  corner: () => 'A corner can never be turned back.',
  pass: () => 'This leaves the other side no move, so you go again.',
  safe: () => 'Most other moves let the other side take a corner. This one doesn’t.',
  squeeze: h => (h.n === 1 ? 'This leaves the other side only one move.' : `This leaves the other side only ${h.n} moves.`),
  quiet: () => 'It turns few discs, so the other side has fewer moves next.',
  plan: () => 'Looking several moves ahead, this works out best.',
  endWin: h => `With best play from here, this wins by ${h.n}.`,
  endTie: () => 'With best play from here, this ties. Nothing does better.',
  endBest: () => 'Every move loses now. This one loses by the least.',
};
export const hintWords = h => WHY[h.why](h);

// A saved game is used only if it is whole.
export function valid(save) {
  const S = save && save.S;
  return !!S && (S.n === 8 || S.n === 6) && Array.isArray(S.b) && S.b.length === S.n * S.n &&
    S.b.every(v => v === 0 || v === 1 || v === -1) && (S.turn === DARK || S.turn === LIGHT) && !S.over &&
    !!save.setup && Array.isArray(save.hist);
}

// Who moves first against the computer: the setup says, or the two take turns.
export function humanSeat(setup, gameNumber) {
  if (setup.mode !== 'computer') return 0;
  if (setup.first === 'you') return 0;
  if (setup.first === 'computer') return 1;
  return gameNumber % 2;
}

export default class Reversi {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.S = null;
    this.hist = [];
    this.timers = new Set();
    this.asks = new Map();
    this.askId = 0;
    this.count = store.get('reversi:count', 0) || 0;
    this.sides = LOOKS[LOOK].sides;

    this.wrap = el('div', { class: `rv-wrap rv-${LOOK}` });
    this.top = el('div', { class: 'rv-who top' });
    this.bottom = el('div', { class: 'rv-who' });
    this.boardEl = el('div', { class: 'rv-board' });
    this.ground = el('div', { class: 'rv-ground' });
    this.grid = el('div', { class: 'rv-grid' });
    this.boardEl.append(this.ground, this.grid);
    this.wrap.append(this.top, this.boardEl, this.bottom);
    this.stage.append(this.wrap);
    this.grid.addEventListener('click', e => {
      const t = e.target.closest ? e.target.closest('.rv-sq') : null;
      if (t) this.tap(+t.dataset.sq);
    });
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Have more discs of your color on the board when it fills up, or when neither side can move.\n' +
      'Play: Place a disc so that one or more of the other side’s discs lie in a straight line between it and another of yours: across, down or corner to corner. Those discs turn over to your color.\n' +
      'Every move has to turn at least one disc. The dots show where you can play.\n' +
      'Pass: If you have no move, the other side goes again.\n\n' +
      `${this.sides[0]} moves first. Hint shows a good square and says why.`;
  }

  // ---------- who is playing ----------

  get vsComputer() { return this.setup.mode === 'computer'; }
  seatOf(side) { return this.seats[side === DARK ? 0 : 1]; }
  get seat() { return this.seatOf(this.S.turn); }

  begin(setup, human) {
    this.setup = { ...OWN, ...setup };
    if (!SHOW.sizes) this.setup.size = 8;
    this.human = human;
    this.seats = makeSeats(this.setup, { names: this.sides, human });
    if (this.turns) this.turns.stop();
    this.turns = new Turns(this.seats, { first: 0 });
  }
  syncTurn() { this.turns.index = this.S.turn === DARK ? 0 : 1; }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const fresh = isNew(ID);
    const saved = store.get(SAVE);
    if (valid(saved)) {
      this.begin(saved.setup, saved.human === 1 ? 1 : 0);
      this.S = saved.S;
      this.hist = saved.hist;
      this.syncTurn();
      this.render();
      this.go();
    } else this.newGame(loadSetup(ID, OWN), true);
    if (fresh) this.askNew();
  }

  destroy() {
    this.dead = true;
    this.stopTimers();
    if (this.turns) this.turns.stop();
    if (this.worker) this.worker.terminate();
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }

  pause() { this.save(); }

  save() {
    if (this.S && !this.S.over && this.S.ply) store.set(SAVE, { S: this.S, setup: this.setup, human: this.human, hist: this.hist.slice(-80) });
    else if (this.S && this.S.over) store.del(SAVE);
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }
  stopTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }

  // The New game sheet. A game well under way against the computer counts as lost.
  askNew() {
    askSetup({
      id: ID, setup: this.setup || loadSetup(ID, OWN),
      options: [
        ...(SHOW.sizes ? [{ key: 'size', label: 'Board', choices: [[8, '8 by 8'], [6, '6 by 6, quick']] }] : []),
        { key: 'first', label: 'First move', when: s => s.mode === 'computer', choices: [['turns', 'Take turns'], ['you', 'You'], ['computer', 'Computer']] },
      ],
      onStart: s => {
        const S = this.S;
        if (S && !S.over && S.ply >= 10 && this.vsComputer) {
          this.shell.dialog({
            title: 'Start a new game?',
            text: 'This game will count as lost.',
            center: true,
            actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => { record(ID, this.setup, 'lost'); this.newGame(s); } }],
          });
        } else this.newGame(s);
      },
    });
  }

  newGame(setup = this.setup, quiet = false) {
    if (this.dead) return;
    this.stopTimers();
    const s = { ...OWN, ...setup };
    const human = humanSeat(s, this.count);
    this.count++;
    store.set('reversi:count', this.count);
    this.begin(s, human);
    this.S = newGame(+this.setup.size || 8);
    this.hist = [];
    store.del(SAVE);
    if (!quiet) sound.play('deal');
    this.render();
    this.go();
  }

  // ---------- drawing ----------

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const size = Math.floor(clamp(Math.min(W - 16, H - 96), 200, 620));
    this.wrap.style.setProperty('--board', size + 'px');
  }

  discEl(side) {
    const d = el('div', { class: 'rv-disc' + (side === LIGHT ? ' light' : ''), html: `<div class="rv-face a">${faceSvg('a')}</div><div class="rv-face b">${faceSvg('b')}</div>` });
    return d;
  }

  // Draws the whole board afresh, with nothing in motion.
  render() {
    const n = this.S.n;
    this.boardEl.style.setProperty('--n', n);
    if (this.ground._n !== n) { this.ground._n = n; this.ground.innerHTML = boardSvg(n); }
    this.grid.replaceChildren();
    this.cells = [];
    for (let sq = 0; sq < n * n; sq++) {
      const c = el('button', { class: 'rv-sq', type: 'button' });
      c.dataset.sq = sq;
      if (this.S.b[sq]) c.append(this.discEl(this.S.b[sq]));
      this.grid.append(c);
      this.cells.push(c);
    }
    this.hinted = null;
    this.fit();
    this.refresh();
    sound.progress(this.progress());
  }

  progress() { const c = count(this.S.b); return clamp((this.S.n * this.S.n - c.empty - 4) / (this.S.n * this.S.n - 4), 0, 1); }

  who(node, seat, now) {
    const side = seat.index === 0 ? 'a' : 'b';
    const c = count(this.S.b), n = seat.index === 0 ? c.dark : c.light;
    const text = now && !this.S.over ? turnText(seat) : seat.name;
    const html = `<span class="rv-chip">${faceSvg(side)}</span><span>${text}</span><b>${n}</b>`;
    if (node._html !== html) { node._html = html; node.innerHTML = html; }
    node.classList.toggle('on', now && !this.S.over);
  }

  refresh() {
    const S = this.S;
    // The person's own side at the bottom against the computer; the first side between friends.
    const low = this.seats[this.vsComputer ? this.human : 0], high = this.seats[this.vsComputer ? 1 - this.human : 1];
    this.who(this.bottom, low, this.seat === low);
    this.who(this.top, high, this.seat === high);
    const c = count(S.b);
    this.shell.status([
      this.vsComputer ? ['Computer', LEVEL_NAMES[this.setup.level]] : ['With', 'a friend'],
      [this.sides[0], c.dark], [this.sides[1], c.light],
    ]);
    const mine = !S.over && this.turns.isHuman && !this.busy;
    this.shell.tool('undo', { disabled: !this.canUndo() });
    this.shell.tool('hint', { disabled: !mine });
    this.marks();
  }

  // Dots on the squares the person to move can play.
  marks() {
    const S = this.S, mine = !S.over && this.turns.isHuman && !this.busy;
    const legal = new Set(mine && SHOW.dots ? moves(S).map(m => m.sq) : []);
    this.cells.forEach((c, sq) => {
      c.classList.toggle('can', legal.has(sq));
      c.classList.toggle('hint', this.hinted === sq);
      c.classList.toggle('last', !!S.last && S.last.sq === sq);
    });
    this.wrap.classList.toggle('rv-wait', !S.over && !this.turns.isHuman);
  }

  // ---------- play ----------

  go() {
    if (this.dead || this.S.over || this.busy) { this.refresh(); return; }
    this.syncTurn();
    this.refresh();
    if (!this.turns.isComputer) return;
    const level = this.turns.seat.level;
    this.turns.think(() => this.ask('move', level), sq => this.place(sq), { pause: reducedMotion() ? 450 : 700 }).catch(err => console.error(err));
  }

  tap(sq) {
    if (this.dead || this.busy || this.S.over || !this.turns.isHuman || this.turns.thinking) return;
    const m = moves(this.S).find(x => x.sq === sq);
    if (!m) {
      if (!this.S.b[sq]) {
        sound.play('invalid');
        const c = this.cells[sq];
        c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
        this.shell.toast(SHOW.dots ? 'That square turns no discs. Try a dotted one.' : 'That square turns no discs.');
      }
      return;
    }
    this.place(sq);
  }

  place(sq) {
    if (this.dead || this.S.over || sq == null) return;
    const before = this.S;
    let next;
    try { next = play(before, sq); } catch { return; }
    this.hist.push(before);
    this.S = next;
    this.hinted = null;
    const { flips, side } = next.last;
    // The new disc drops in; the ones it traps turn over, nearest first.
    const d = this.discEl(side);
    d.classList.add('drop');
    this.cells[sq].replaceChildren(d);
    const n = before.n, r0 = (sq / n) | 0, c0 = sq % n;
    const quick = reducedMotion() || SHOW.flip === 'instant';
    let longest = 0;
    for (const f of flips) {
      const dist = Math.max(Math.abs(((f / n) | 0) - r0), Math.abs((f % n) - c0));
      const wait = quick ? 0 : SHOW.flip === 'together' ? 90 : 90 + (dist - 1) * RIPPLE_MS;
      longest = Math.max(longest, wait);
      const disc = this.cells[f].firstChild;
      if (!disc) continue;
      if (quick) disc.classList.toggle('light', side === LIGHT);
      else this.later(() => disc.classList.toggle('light', side === LIGHT), wait);
    }
    const corner = corners(n).includes(sq);
    sound.progress(this.progress());
    sound.play('reversi', { n: flips.length, corner });
    this.busy = true;
    this.refresh();
    this.later(() => {
      this.busy = false;
      if (next !== this.S) return;
      if (next.over) { this.finish(); return; }
      if (next.passed) {
        const who = this.seatOf(next.passed), other = this.seatOf(-next.passed);
        this.shell.toast(who.kind === 'human' && this.vsComputer ? `You have no move, so ${other.name === 'Computer' ? 'the computer' : other.name} goes again.`
          : `${who.name} has no move, so ${other.kind === 'human' && this.vsComputer ? 'you go' : other.name + ' goes'} again.`);
      }
      this.save();
      this.go();
    }, quick ? 120 : longest + FLIP_MS);
  }

  finish() {
    const S = this.S, w = winnerOf(S);
    const end = outcome(this.seats, w === 0 ? null : w === DARK ? 0 : 1);
    const r = record(ID, this.setup, end.result);
    store.del(SAVE);
    this.refresh();
    this.wrap.classList.add('rv-done');
    const cheer = end.result === 'won' || (w !== 0 && !this.vsComputer);
    sound.play(cheer ? 'win' : 'over', { delay: 0.3 });
    const c = count(S.b), s = r.stats, vs = this.vsComputer;
    const lead = c.empty && c.dark + c.light < S.n * S.n ? ' Neither side could move.' : '';
    this.later(() => {
      if (this.S !== S) return;
      this.shell.dialog({
        title: end.title,
        text: `${this.sides[0]} ${c.dark}, ${this.sides[1]} ${c.light}.${lead}${r.newBestStreak ? '\nNew best streak!' : ''}`,
        center: true,
        rows: vs
          ? [['Level', LEVEL_NAMES[this.setup.level]], ['Won', fmtNum(s.won)], ['Lost', fmtNum(s.lost)], ['Tied', fmtNum(s.tied)], ...(s.streak > 1 ? [['Streak', fmtNum(s.streak)]] : [])]
          : [[`${this.sides[0]} won`, fmtNum(s.won)], [`${this.sides[1]} won`, fmtNum(s.lost)], ['Tied', fmtNum(s.tied)]],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 1100);
  }

  canUndo() {
    if (this.S.over || !this.hist.length || this.busy) return false;
    if (!this.vsComputer) return true;
    const mine = this.human === 0 ? DARK : LIGHT;
    return this.hist.some(h => h.turn === mine);
  }

  // Takes back moves until it is the person's turn again, before their last move.
  undo() {
    if (!this.canUndo()) return;
    this.turns.stop();
    this.stopTimers();
    this.busy = false;
    const mine = this.human === 0 ? DARK : LIGHT;
    let S = this.hist.pop();
    if (this.vsComputer) while (S.turn !== mine && this.hist.length) S = this.hist.pop();
    this.S = S;
    this.wrap.classList.remove('rv-done');
    sound.play('undo');
    this.syncTurn();
    this.render();
    this.save();
    this.go();
  }

  async showHint() {
    if (this.dead || this.S.over || !this.turns.isHuman || this.turns.thinking || this.busy) return;
    const S = this.S;
    const h = await this.ask('hint');
    if (this.S !== S || !h) return;
    this.hinted = h.move;
    this.marks();
    sound.play('select');
    this.shell.toast(hintWords(h));
  }

  // Asks the worker for a move or a hint; without a worker, works it out here.
  ask(what, level) {
    const S = { n: this.S.n, b: this.S.b, turn: this.S.turn, ply: this.S.ply, over: false, passed: 0, last: null };
    const here = () => (what === 'hint' ? hint(S) : choose(S, level));
    if (this.worker === undefined) {
      try {
        this.worker = new Worker(new URL('../solve/reversi-worker.js', import.meta.url), { type: 'module' });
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

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Playing', hint: setupLabel(this.setup), onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => showStats(this.shell, ID, { names: this.sides }) },
      { label: 'How to play', onTap: () => this.shell.howto(ID, 'Reversi', this.rules) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  onKey(e) {
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); } return; }
    const k = e.key.toLowerCase();
    if (k === 'u') this.undo();
    else if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
  }

  // For the browser checks.
  get state() {
    return { S: this.S, human: this.human, busy: this.busy, turn: this.turns.index, thinking: this.turns.thinking,
      moves: this.S.over ? [] : moves(this.S).map(m => m.sq), stats: vsStats(statsKey(ID, this.setup)) };
  }
}
