// Go: the screen. The rules are in gorules.js, the computer player in ../solve/go.js,
// the drawing in goart.js, and who plays whom in ../core/opponents.js.
//
// Against the computer the boards are 9 by 9 and 13 by 13 (it is a modest player, and
// weaker still on anything larger). Two people can also play the full 19 by 19.
//
// A stone is placed by touching the board, sliding to the point and lifting. Where the
// points are closer together than a fingertip (the full board on a phone) a magnifier
// shows the point under the finger.
//
// Jack's picks (2026-12-07, from the options sheet): honey wood with shiny stones (STYLE),
// slide and lift with a magnifier on the full board, and counting by area (RULE).

import { el, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';
import { loadSetup, askSetup, isNew, setupLabel, makeSeats, Turns, turnText, outcome, record, showStats } from '../core/opponents.js';
import { replay, step, refusal, over, score, KOMI, BLACK, WHITE, PASS, NAME, other } from './gorules.js';
import { think, deadStones, reason } from '../solve/go.js';
import { boardSvg, stoneSvg, lastSvg, ownerSvg, side, px, PAD } from './goart.js';

export const STYLE = 'wood';
export const RULE = 'area';
export const SIZES = { computer: [9, 13], friend: [9, 13, 19] };
const LOUPE_UNDER = 26;        // show the magnifier when points are closer than this, in CSS pixels
const LOUPE = 132, ZOOM = 2.4;
const NAMES = ['Black', 'White'];

const fmtPts = v => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const stonesWord = k => (k === 1 ? '1 stone' : `${k} stones`);

// The board size a setup asks for.
export const sizeOf = s => {
  const want = +(s.mode === 'computer' ? s.size : s.sizeFriend);
  return SIZES[s.mode === 'computer' ? 'computer' : 'friend'].includes(want) ? want : 9;
};

// A saved game is good if its moves play through on its board.
export function valid(S) {
  if (!S || typeof S !== 'object' || !S.setup || !Array.isArray(S.moves)) return false;
  if (![9, 13, 19].includes(S.n)) return false;
  return replay(S.n, S.moves).count === S.moves.length;
}

// What a stone tells the music (core/sound.js, and Go's own Score): whose it is, how far in from
// the edge it stands (line 1 is the edge; lines is the middle line), its column (pan, -1 to 1) and
// row, stones it captured, the other side's stones it leaves one move from capture (atari), and
// stones of its own it brings out of atari (saved). Call before the move (before) and after (heard).
const besideInAtari = (b, p, color) => { const s = new Set(); for (let k = 0; k < 4; k++) { const q = p + b.d[k]; if (b.color[q] === color && b.atari(b.head[q])) s.add(b.head[q]); } return s; };
export function before(G, m) { const b = G.board, p = b.at(m); let n = 0; for (const g of besideInAtari(b, p, G.turn)) n += b.size[g]; return n; }
export function heard(G, m, mover, who, was, captured) {
  const b = G.board, n = G.n, p = b.at(m), r = Math.floor(m / n), c = m % n;
  let atari = 0; for (const g of besideInAtari(b, p, other(mover))) atari += b.size[g];
  return { color: mover, who, line: Math.min(r, c, n - 1 - r, n - 1 - c) + 1, lines: Math.ceil(n / 2), pan: +((c / (n - 1)) * 2 - 1).toFixed(2), row: +(r / (n - 1)).toFixed(2),
    captured, atari, saved: was && !b.atari(b.head[p]) ? was : 0, ...(who === 'cpu' ? { tapped: false } : {}) };
}

// What the Hint says about a move.
export function hintWords(why, mover, rival) {
  if (why === 'pass') return 'Nothing left to gain. Pass.';
  if (why.takes) return `This captures ${stonesWord(why.takes)}.`;
  if (why.saves) return `This saves ${why.saves === 1 ? 'a stone' : `${why.saves} stones`} of ${mover} from capture.`;
  if (why.threat) return `This leaves ${stonesWord(why.threat)} of ${rival} one move from capture.`;
  return 'The computer would play here.';
}

export default class Go {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.S = null;            // what is saved: { n, setup, moves, phase, dead, done }
    this.G = null;            // where the game stands (from replay)
    this.fresh = PASS;        // the stone to fade in
    this.gone = [];           // stones to fade out: [point, color]
    this.hinted = null;
    this.stopper = { now: false };

    this.wrap = el('div', { class: 'go-wrap' });
    this.boardEl = el('div', { class: 'go-board' });
    this.note = el('p', { class: 'go-note', 'aria-live': 'polite' });
    this.wrap.append(this.boardEl, this.note);
    this.stage.append(this.wrap);
    this.loupe = el('div', { class: 'go-loupe', hidden: true });
    document.body.append(this.loupe);

    const b = this.boardEl;
    b.addEventListener('pointerdown', e => this.down(e));
    b.addEventListener('pointermove', e => this.move(e));
    b.addEventListener('pointerup', e => this.up(e));
    b.addEventListener('pointercancel', () => this.dropTouch());
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: End with more of the board than the other side: your stones plus the empty points they surround.\n' +
      'Play: Black goes first. Take turns placing one stone on an empty point where lines cross. Stones don’t move. Touch the board, slide to the point you want, and lift.\n' +
      'Capture: A stone needs an empty point next to it, along a line. Stones of one color that touch along lines share theirs. Fill the last one and those stones come off the board.\n' +
      'Not allowed: A stone that would have no empty point next to it, unless it captures. A move that puts the board back the way it was a turn ago.\n' +
      `End: Pass when no move would help. Two passes in a row end the game. Stones that could not avoid capture are taken off, and each side counts its stones and the empty points only it surrounds. White gets ${KOMI[RULE]} extra for going second.\n\n` +
      'Hint shows where the computer would play and says why when it can.';
  }

  // ----- starting and stopping -----

  start() {
    this.playTools();
    const saved = store.get('save:go');
    if (valid(saved) && !saved.done) {
      this.S = saved;
      this.open();
    } else {
      this.begin(loadSetup('go', { size: 9, sizeFriend: 9, color: 'black' }));
      if (isNew('go')) this.askNew();
    }
  }

  playTools() {
    this.counting = false;
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'pass', label: 'Pass', onTap: () => this.pass() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
  }

  countTools() {
    this.counting = true;
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'back', label: 'Keep playing', onTap: () => this.keepPlaying() },
      { id: 'done', label: 'Done', primary: true, onTap: () => this.finish() },
    ]);
  }

  destroy() {
    this.dead = true;
    this.halt();
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.save();
    this.loupe.remove();
    this.wrap.remove();
  }

  pause() { this.save(); }

  save() {
    const S = this.S;
    if (!S) return;
    if (S.done || !S.moves.length) store.del('save:go');
    else store.set('save:go', S);
  }

  // Stops any move the computer is working out.
  halt() {
    this.stopper.now = true;
    this.stopper = { now: false };
    if (this.turns) this.turns.stop();
    this.hinting = false;
  }

  askNew() {
    askSetup({
      id: 'go',
      setup: loadSetup('go', { size: 9, sizeFriend: 9, color: 'black' }),
      options: [
        { key: 'size', label: 'Board', when: s => s.mode === 'computer', choices: SIZES.computer.map(n => [n, `${n} by ${n}`]) },
        { key: 'sizeFriend', label: 'Board', when: s => s.mode === 'friend', choices: SIZES.friend.map(n => [n, `${n} by ${n}`]) },
        { key: 'color', label: 'You play', when: s => s.mode === 'computer', choices: [['black', 'Black, first'], ['white', 'White']] },
      ],
      onStart: s => this.begin(s),
    });
  }

  begin(setup) {
    this.halt();
    this.S = { n: sizeOf(setup), setup, moves: [], phase: 'play', dead: [], done: false };
    store.del('save:go');
    sound.play('deal');
    this.open();
  }

  // Sets the screen up for the game in this.S.
  open() {
    const S = this.S;
    this.G = replay(S.n, S.moves);
    this.seats = makeSeats(S.setup, { names: NAMES, human: S.setup.color === 'white' ? 1 : 0 });
    this.turns = new Turns(this.seats, { first: this.G.turn - 1 });
    this.fresh = PASS; this.gone = []; this.hinted = null;
    this.built = 0;
    this.fit();
    if (S.phase === 'count') { this.countTools(); } else this.playTools();
    this.paint();
    this.refresh();
    sound.progress(this.progress());
    this.maybeThink();
  }

  progress() { return clamp(this.G.count / (this.S.n * this.S.n * 0.8), 0, 1); }

  // ----- drawing -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H || !this.S) return;
    const size = Math.floor(clamp(Math.min(W - 12, H - 76), 200, 620));
    this.px = size;
    this.boardEl.style.width = this.boardEl.style.height = size + 'px';
    this.cell = (size * 100) / side(this.S.n);
  }

  // The whole picture: board, stones, marks. Small enough to redraw on every move.
  picture() {
    const S = this.S, G = this.G, n = S.n, b = G.board;
    const dead = S.phase === 'play' ? null : new Set(S.dead);
    let stones = '', marks = '';
    for (let i = 0; i < n * n; i++) {
      const c = b.color[b.at(i)];
      if (!c) continue;
      const g = stoneSvg(i % n, Math.floor(i / n), c, STYLE, !!dead && dead.has(i));
      stones += i === this.fresh ? `<g class="go-new">${g}</g>` : g;
    }
    for (const [i, c] of this.gone) stones += `<g class="go-gone">${stoneSvg(i % n, Math.floor(i / n), c, STYLE)}</g>`;
    if (dead) {
      const sc = score(G, dead, RULE);
      for (let i = 0; i < n * n; i++) {
        const c = b.color[b.at(i)];
        if (sc.owner[i] && (!c || dead.has(i))) marks += ownerSvg(i % n, Math.floor(i / n), sc.owner[i]);
      }
    } else if (G.last >= 0) marks += lastSvg(G.last % n, Math.floor(G.last / n), other(G.turn), STYLE);
    if (this.hinted != null && this.hinted >= 0) {
      const x = px(this.hinted % n), y = px(Math.floor(this.hinted / n));
      marks += `<circle class="go-hint" cx="${x}" cy="${y}" r="40" fill="none" stroke="#f8f3e4" stroke-width="13"/><circle class="go-hint" cx="${x}" cy="${y}" r="40" fill="none" stroke="#a52a21" stroke-width="7"/>`;
    }
    return boardSvg(n, STYLE) + stones + marks;
  }

  paint() {
    const n = this.S.n, s = side(n);
    const body = this.picture();
    this.body = body;
    this.boardEl.innerHTML = `<svg viewBox="0 0 ${s} ${s}" role="img" aria-label="Go board, ${n} by ${n}">${body}<g class="go-ghost"></g></svg>`;
    this.ghostEl = this.boardEl.querySelector('.go-ghost');
  }

  status() {
    const G = this.G, S = this.S, vs = S.setup.mode === 'computer';
    const who = c => (vs ? this.seats[c - 1].name : NAME[c]);
    let first;
    if (S.done) first = ['', 'Game over'];
    else if (S.phase === 'count') first = ['', 'Counting'];
    else if (this.turns.isComputer) first = ['Computer ', 'is thinking'];
    else first = ['', vs ? 'Your turn' : turnText(this.turns.seat)];
    return [first, [`${who(BLACK)} took`, G.caps[BLACK]], [`${who(WHITE)} took`, G.caps[WHITE]]];
  }

  refresh() {
    const S = this.S, G = this.G;
    this.shell.status(this.status());
    if (!this.counting) {
      const mine = !S.done && S.phase === 'play' && this.turns.isHuman;
      this.shell.tool('pass', { disabled: !mine });
      this.shell.tool('hint', { disabled: !mine || this.hinting });
      this.shell.tool('undo', { disabled: !this.canUndo() });
    } else {
      this.shell.tool('back', { hidden: !!S.done });
      this.shell.tool('done', { hidden: !!S.done });
    }
    this.note.textContent = this.noteText();
    this.wrap.classList.toggle('thinking', !S.done && S.phase === 'play' && this.turns.isComputer);
  }

  noteText() {
    const S = this.S, G = this.G;
    if (S.phase !== 'play') {
      const sc = score(G, new Set(S.dead), RULE);
      const line = `Black ${fmtPts(sc.black)} · White ${fmtPts(sc.white)}, with ${sc.komi} for going second.`;
      return S.done ? line : `Faded stones count as captured. Tap any group that’s marked wrong, then tap Done.\n${line}`;
    }
    if (G.last === PASS && G.count) {
      const passer = S.setup.mode === 'computer' ? this.seats[other(G.turn) - 1].name : NAME[other(G.turn)];
      return `${passer} passed. Pass too to end the game, or play on.`;
    }
    return '';
  }

  // ----- touch: slide to a point, lift to play -----

  pointAt(e) {
    const r = this.boardEl.getBoundingClientRect(), n = this.S.n, s = side(n);
    const x = ((e.clientX - r.left) / r.width) * s, y = ((e.clientY - r.top) / r.height) * s;
    const c = Math.round((x - PAD) / 100), w = Math.round((y - PAD) / 100);
    if (c < 0 || w < 0 || c >= n || w >= n) {
      // A little beyond the outer line still counts as the outer line.
      if (x < -20 || y < -20 || x > s + 20 || y > s + 20) return -1;
    }
    return clamp(w, 0, n - 1) * n + clamp(c, 0, n - 1);
  }

  canTouch() {
    const S = this.S;
    if (this.dead || !S || S.done) return false;
    return S.phase === 'count' || this.turns.isHuman;
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!this.canTouch()) return;
    e.preventDefault();
    try { this.boardEl.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
    this.touch = { id: e.pointerId, i: -1, lens: e.pointerType !== 'mouse' && this.cell < LOUPE_UNDER };
    if (this.touch.lens) {
      const s = side(this.S.n);
      this.loupe.innerHTML = `<svg viewBox="0 0 ${s} ${s}">${this.body}<g class="go-ghost"></g></svg>`;
      this.loupeGhost = this.loupe.querySelector('.go-ghost');
    }
    this.move(e);
  }

  move(e) {
    const t = this.touch;
    if (!t || t.id !== e.pointerId) return;
    const i = this.pointAt(e);
    if (i !== t.i) {
      t.i = i;
      this.ghost(i);
    }
    if (t.lens) this.placeLoupe(e, i);
  }

  up(e) {
    const t = this.touch;
    if (!t || t.id !== e.pointerId) return;
    const i = this.pointAt(e);
    this.dropTouch();
    if (i < 0) return;
    if (this.S.phase === 'count') this.toggleDead(i);
    else this.tryPlay(i);
  }

  dropTouch() {
    this.touch = null;
    this.loupe.hidden = true;
    if (this.ghostEl) this.ghostEl.innerHTML = '';
  }

  ghost(i) {
    const S = this.S, n = S.n;
    let html = '';
    if (i >= 0) {
      const c = i % n, r = Math.floor(i / n), x = px(c), y = px(r);
      if (S.phase === 'count') html = `<circle cx="${x}" cy="${y}" r="52" fill="none" stroke="#a52a21" stroke-width="8"/>`;
      else if (!this.G.board.color[this.G.board.at(i)]) html = stoneSvg(c, r, this.G.turn, STYLE, true) + `<path d="M${x - 70} ${y}H${x + 70}M${x} ${y - 70}V${y + 70}" stroke="#a52a21" stroke-width="5"/>`;
    }
    this.ghostEl.innerHTML = html;
    if (this.touch && this.touch.lens && this.loupeGhost) this.loupeGhost.innerHTML = html;
  }

  // The magnifier sits above the finger, or beside it near the top of the screen.
  placeLoupe(e, i) {
    const L = this.loupe, n = this.S.n, s = side(n);
    if (i < 0) { L.hidden = true; return; }
    const view = (LOUPE / (this.px * ZOOM)) * s;
    L.firstChild.setAttribute('viewBox', `${px(i % n) - view / 2} ${px(Math.floor(i / n)) - view / 2} ${view} ${view}`);
    let x = e.clientX - LOUPE / 2, y = e.clientY - LOUPE - 44;
    if (y < 6) { y = Math.max(6, e.clientY - LOUPE / 2); x = e.clientX > innerWidth / 2 ? e.clientX - LOUPE - 54 : e.clientX + 54; }
    L.style.transform = `translate3d(${clamp(x, 4, innerWidth - LOUPE - 4)}px,${y}px,0)`;
    L.hidden = false;
  }

  // ----- play -----

  tryPlay(i) {
    const G = this.G;
    const why = refusal(G, i);
    if (why) {
      sound.play('invalid');
      if (why === 'suicide') this.shell.toast('A stone there would have no empty point next to it.');
      else if (why === 'ko') this.shell.toast('That would put the board back the way it was. Play somewhere else first.');
      return;
    }
    this.apply(i);
  }

  pass() {
    const S = this.S;
    if (this.dead || !S || S.done || S.phase !== 'play' || !this.turns.isHuman) return;
    this.apply(PASS);
  }

  // Makes a move for whoever's turn it is.
  apply(m) {
    const S = this.S, G = this.G, mover = G.turn;
    const who = S.setup.mode === 'computer' ? (this.turns.isComputer ? 'cpu' : 'you') : 'friend', was = m === PASS ? 0 : before(G, m);
    const res = step(G, m);
    if (!res.ok) return false;
    this.halt();
    S.moves.push(m);
    this.setHint(null, true);
    this.fresh = m;
    this.gone = res.captured.map(i => [i, other(mover)]);
    if (m === PASS) sound.play('pass', { pass: true, color: mover, who, end: over(G), ...(who === 'cpu' ? { tapped: false } : {}) });
    else sound.play('stone', heard(G, m, mover, who, was, res.captured.length));
    sound.progress(this.progress());
    if (over(G)) return this.startCount();
    this.turns.set(G.turn - 1);
    this.paint();
    this.refresh();
    this.save();
    this.maybeThink();
    return true;
  }

  maybeThink() {
    const S = this.S, G = this.G;
    if (this.dead || S.done || S.phase !== 'play' || !this.turns.isComputer) return;
    const stop = this.stopper, level = this.turns.seat.level;
    this.turns.think(
      () => think(G, level, { rule: RULE, stop }),
      r => { if (r && !stop.now && !this.dead && this.S === S) this.apply(r.move); },
    ).catch(err => console.error(err));
  }

  canUndo() {
    const S = this.S;
    if (!S || S.done || !S.moves.length) return false;
    if (S.setup.mode !== 'computer') return true;
    // Against the computer, there must be a move of the player's own to take back.
    const mine = S.setup.color === 'white' ? 1 : 0;
    return S.moves.length > mine;
  }

  // Takes back a move: one with a friend; against the computer, back to the player's last turn.
  undo() {
    const S = this.S;
    if (this.dead || !this.canUndo()) return;
    this.halt();
    S.moves.pop();
    if (S.setup.mode === 'computer') {
      const mine = S.setup.color === 'white' ? 1 : 0;
      while (S.moves.length && S.moves.length % 2 !== mine) S.moves.pop();
    }
    S.phase = 'play'; S.dead = [];
    sound.play('undo');
    const wasCounting = this.counting;
    this.G = replay(S.n, S.moves);
    this.turns.set(this.G.turn - 1);
    this.fresh = PASS; this.gone = []; this.hinted = null;
    if (wasCounting) this.playTools();
    this.paint();
    this.refresh();
    this.save();
    sound.progress(this.progress());
    this.maybeThink();
  }

  // ----- hint -----

  async showHint() {
    const S = this.S, G = this.G;
    if (this.dead || S.done || S.phase !== 'play' || !this.turns.isHuman || this.hinting) return;
    this.hinting = true;
    this.refresh();
    const stop = this.stopper;
    const r = await think(G, 'medium', { rule: RULE, stop });
    if (!r || stop.now || this.dead || this.S !== S || this.G !== G) return;
    this.hinting = false;
    sound.play('select', { hint: true });
    const vs = S.setup.mode === 'computer';
    const mover = vs ? 'yours' : NAME[G.turn], rival = vs ? 'the computer’s' : NAME[other(G.turn)];
    this.shell.toast(hintWords(reason(G, r.move), mover, rival));
    this.setHint(r.move);
    this.refresh();
  }

  setHint(i, quiet = false) {
    clearTimeout(this.hintTimer);
    this.hinted = i;
    if (i != null && i >= 0) this.hintTimer = setTimeout(() => this.setHint(null), 5000);
    if (!quiet) { this.fresh = PASS; this.gone = []; this.paint(); }
  }

  // ----- the end: agree which stones are dead, then count -----

  startCount() {
    const S = this.S, G = this.G;
    S.phase = 'count';
    S.dead = [...deadStones(G.board, G.turn, { playouts: S.n > 13 ? 200 : 400, seed: S.moves.length + 1, komi: KOMI[RULE] })];
    this.countTools();
    this.paint();
    this.refresh();
    this.save();
    return true;
  }

  toggleDead(i) {
    const S = this.S, b = this.G.board, p = b.at(i);
    if (!b.color[p]) return;
    const chain = b.chain(p).map(q => b.pt(q)), dead = new Set(S.dead);
    const on = !dead.has(i);
    for (const j of chain) { if (on) dead.add(j); else dead.delete(j); }
    S.dead = [...dead];
    sound.play('select', { mark: true, un: !on });
    this.fresh = PASS; this.gone = [];
    this.paint();
    this.refresh();
    this.save();
  }

  keepPlaying() {
    const S = this.S;
    if (S.done) return;
    while (S.moves.length && S.moves[S.moves.length - 1] === PASS) S.moves.pop();
    S.phase = 'play'; S.dead = [];
    this.G = replay(S.n, S.moves);
    this.turns.set(this.G.turn - 1);
    this.fresh = PASS; this.gone = [];
    this.playTools();
    this.paint();
    this.refresh();
    this.save();
    // After the two passes it's the same side's turn again. If that's the computer, it
    // would only pass again, so the turn goes to the player.
    if (this.turns.isComputer) { S.moves.push(PASS); this.G = replay(S.n, S.moves); this.turns.set(this.G.turn - 1); this.refresh(); }
  }

  finish() {
    const S = this.S, G = this.G;
    if (S.done) return;
    const sc = score(G, new Set(S.dead), RULE);
    S.done = true;
    store.del('save:go');
    const end = outcome(this.seats, sc.winner ? sc.winner - 1 : null);
    const rec = record('go', S.setup, end.result);
    const vs = S.setup.mode === 'computer';
    sound.play(end.result === 'lost' && vs ? 'over' : 'win', { delay: 0.2 });
    this.refresh();
    const rows = [
      ['Black', fmtPts(sc.black)],
      ['White', `${fmtPts(sc.white)} (with ${sc.komi})`],
    ];
    if (vs) rows.push([`Won on ${setupLabel(S.setup).replace('Computer, ', '')}`, rec.stats.won], ['Streak', rec.stats.streak]);
    this.shell.dialog({
      title: end.title,
      text: `${NAME[sc.winner]} wins by ${fmtPts(sc.margin)}.` + (rec.newBestStreak ? ' New best streak!' : ''),
      center: true,
      rows,
      actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.askNew() }],
    });
  }

  // ----- menu and keys -----

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Playing', hint: setupLabel(this.S.setup), onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => showStats(this.shell, 'go', { names: NAMES, ties: false }) },
      { label: 'How to play', onTap: () => this.shell.howto('go', 'Go', this.rules) },
      { label: 'Strategy', hint: guideHint('go'), onTap: () => this.shell.guide('go') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'p') this.pass();
    else if (k === 'u' || (k === 'z' && (e.metaKey || e.ctrlKey))) this.undo();
    else if (k === 'h') this.showHint();
  }
}
