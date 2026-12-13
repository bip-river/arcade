// Chess, against the computer or a friend on the same phone. The rules are in
// chessrules.js and the computer player in ../solve/chess.js (both written for this
// project); the pieces are drawn in chessart.js. This file is the screen.

import { el, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { guideHint } from '../guides/index.js';
import { PuzzleRun } from '../guides/puzzlerun.js';
import {
  loadSetup, askSetup, isNew, setupLabel, makeSeats, Turns, outcome as result, record, statsGroups, LEVEL_NAMES,
} from '../core/opponents.js';
import {
  Position, outcome, san, from, to, promo, kind, sqName, sqOf, WHITE, BLACK,
  PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, EP, CASTLE_K, CASTLE_Q,
} from './chessrules.js';
import { choose, hint as findHint } from '../solve/chess.js';
import { pieceSvg, STYLES, WOOD_DEFS } from './chessart.js';

// The look. Three were drawn ('wood', 'ink', 'flat'); Jack chose wood (2026-12-07).
export const STYLE = 'wood';

export const SIDES = ['White', 'Black'];
export const PIECE_NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const WORTH = [0, 1, 3, 3, 5, 9, 0];
const START_COUNT = [0, 8, 2, 2, 2, 1, 1];
const cap1 = s => s[0].toUpperCase() + s.slice(1);

// ---------- words (no screen needed, so Node can test them) ----------

// A move said plainly: "Knight takes the bishop on c6", "Pawn to e4", "Castle short".
export function moveWords(pos, m) {
  const k = kind(m), piece = PIECE_NAMES[pos.b[from(m)] & 7];
  if (k === CASTLE_K) return 'Castle on the king’s side';
  if (k === CASTLE_Q) return 'Castle on the queen’s side';
  const taken = k === EP ? PAWN : pos.b[to(m)] & 7;
  let s = taken ? `${cap1(piece)} takes the ${PIECE_NAMES[taken]} on ${sqName(to(m))}` : `${cap1(piece)} to ${sqName(to(m))}`;
  if (promo(m)) s += ` and becomes a ${PIECE_NAMES[promo(m)]}`;
  return s;
}

// What the Hint button says about the move it shows. `h` comes from hint() in solve/chess.js.
export function hintWords(pos, h) {
  const m = h.move, words = moveWords(pos, m), type = pos.b[from(m)] & 7;
  switch (h.why) {
    case 'mate': return `${words}. That’s checkmate.`;
    case 'check-escape': return `You’re in check. ${words} gets out of it.`;
    case 'promote': return `${words}.`;
    case 'wins': return `${words}. It wins the ${PIECE_NAMES[h.piece]}.`;
    case 'trade': return `${words}. It’s a fair trade.`;
    case 'castle': return `${words}. It tucks the king away and brings a rook out.`;
    case 'saves': return `Your ${PIECE_NAMES[h.piece]} on ${sqName(from(m))} is under attack. Move it to ${sqName(to(m))}.`;
    case 'check': return `${words}. It gives check.`;
    default: {
      const home = pos.turn ? 7 : 0, t = to(m);
      if ((type === KNIGHT || type === BISHOP) && (from(m) >> 4) === home && pos.moveCount() < 24) return `${words}. It brings a new piece into play.`;
      if (type === PAWN && [0x33, 0x34, 0x43, 0x44].includes(t) && pos.moveCount() < 16) return `${words}. It takes space in the center.`;
      return `${words}.`;
    }
  }
}

// Why a game ended, as a sentence. `side` is who was to move at the end (or who resigned):
// "White", "Black" or "You".
export function endWords(over, side) {
  const you = side === 'You';
  if (over === 'mate') return 'Checkmate.';
  if (over === 'resign') return `${side} resigned.`;
  if (over === 'stalemate') return `Stalemate. ${side} ${you ? 'have' : 'has'} no legal move and ${you ? 'aren’t' : 'isn’t'} in check, so the game is a draw.`;
  if (over === 'repeat') return 'The same position came up three times, so the game is a draw.';
  if (over === 'fifty') return 'Fifty moves each went by with no capture and no pawn move, so the game is a draw.';
  if (over === 'bare') return 'Neither side has enough pieces left to checkmate, so the game is a draw.';
  return '';
}

// The pieces each side has lost, most valuable first, and who is ahead by how much.
export function losses(pos) {
  const have = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const pc = pos.b[sq];
    if (pc) have[pc >> 3][pc & 7]++;
  }
  const lost = [[], []], total = [0, 0];
  for (let c = 0; c < 2; c++) {
    for (const t of [QUEEN, ROOK, BISHOP, KNIGHT, PAWN]) {
      for (let n = have[c][t]; n < START_COUNT[t]; n++) lost[c].push(t);
      total[c] += have[c][t] * WORTH[t];
    }
  }
  return { lost, lead: total[0] - total[1], left: total[0] + total[1] };
}

// How far along the game is, for the music: pieces traded off, or moves played.
export const progress = pos => clamp(Math.max((78 - losses(pos).left) / 60, pos.moveCount() / 120), 0, 1);
// What the music is told of a move (its own Score hears every piece): who moved (side 0 White,
// 1 Black; who 'you', 'cpu' or 'friend'), the piece, how far up the board it landed and came from
// (0 its own back rank, 7 the far one), its file (pan, -1 left to 1 right as White sees it), the
// pieces left on the board (their worth), and what was taken, check, castling and a crowned pawn.
export const rankFor = (sq, side) => (side ? 7 - (sq >> 4) : sq >> 4);
export const panOf = sq => Math.round(((sq & 7) / 7 * 2 - 1) * 100) / 100;
export function heard(pos, m, who) {
  const side = pos.turn, f = from(m), t = to(m), k = kind(m), piece = pos.b[f] & 7;
  const capSq = k === EP ? t + (side ? 16 : -16) : pos.b[t] ? t : -1, taken = capSq >= 0 ? pos.b[capSq] & 7 : 0;
  const o = { side, who, piece, rank: rankFor(t, side), from: rankFor(f, side), pan: panOf(t) };
  if (taken) { o.taken = taken; o.takenRank = rankFor(capSq, side ^ 1); }
  if (k === CASTLE_K || k === CASTLE_Q) o.castle = k === CASTLE_K ? 'king' : 'queen';
  if (promo(m)) o.promo = promo(m);
  return o;
}

const DEFAULTS = { side: 'white', view: 'table' };     // Jack, 2026-12-07: wood pieces, face to face
const OPTIONS = [
  { key: 'side', label: 'You play', when: s => s.mode === 'computer', choices: [['white', 'White'], ['black', 'Black'], ['random', 'Either']] },
  { key: 'view', label: 'The board', when: s => s.mode === 'friend', choices: [['table', 'Face to face'], ['fixed', 'Stays put'], ['turn', 'Turns to you']] },
];

// ---------- screen ----------

export default class Chess {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.pos = new Position();
    this.setup = loadSetup('chess', DEFAULTS);
    this.human = WHITE;
    this.over = null;
    this.sel = -1;
    this.targets = [];
    this.hinted = null;
    this.pieces = new Map();
    this.flipped = false;
    this.jobs = new Map();
    this.jobId = 0;

    const st = STYLES[STYLE];
    this.wrap = el('div', { class: 'ch-wrap ch-' + STYLE });
    this.wrap.style.setProperty('--ch-light', st.light);
    this.wrap.style.setProperty('--ch-dark', st.dark);
    this.wrap.style.setProperty('--ch-frame', st.frame);
    this.defs = el('div', { html: WOOD_DEFS });
    this.rowTop = el('div', { class: 'ch-row' });
    this.rowBottom = el('div', { class: 'ch-row' });
    this.boardEl = el('div', { class: 'ch-board' });
    this.marks = el('div', { class: 'ch-marks' });
    this.layer = el('div', { class: 'ch-pieces' });
    this.pick = el('div', { class: 'ch-promo', hidden: true });
    this.boardEl.append(this.marks, this.layer, this.pick);
    this.wrap.append(this.defs, this.rowTop, this.boardEl, this.rowBottom);
    this.stage.append(this.wrap);

    this.boardEl.addEventListener('pointerdown', e => this.down(e));
    this.boardEl.addEventListener('pointermove', e => this.move(e));
    this.boardEl.addEventListener('pointerup', e => this.up(e));
    this.boardEl.addEventListener('pointercancel', () => this.dropDrag(true));
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Trap the other king. A king that is attacked and can’t escape is checkmated, and the game is over.\n' +
      'Play: Tap a piece, then tap one of the marked squares. Or drag it there. White moves first.\n' +
      'Pieces: The rook moves in straight lines. The bishop moves on diagonals. The queen does both. The knight jumps in an L, two squares and one to the side. The king moves one square any way. A pawn moves one square forward (two on its first move) and takes one square diagonally forward.\n' +
      'Check: When your king is attacked, your move must end the attack.\n' +
      'Special moves: To castle, move a king that hasn’t moved two squares toward a rook that hasn’t moved. The squares between must be empty, and the king can’t be in check or cross an attacked square. A pawn that reaches the far side becomes a queen, rook, bishop or knight. A pawn can take a pawn that has just passed it with a two-square move, as if it had moved one.\n' +
      'Draws: The game is a draw if the player to move has no legal move and isn’t in check, if the same position comes up three times, if fifty moves each pass with no capture and no pawn move, or if neither side can checkmate.\n\n' +
      'Hint shows a good move and says what it does. Undo takes back your last move.';
  }

  // ----- starting, saving, leaving -----

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const saved = store.get('save:chess');
    if (!this.restore(saved)) this.newGame(this.setup, true);
    if (isNew('chess')) this.askNew();
  }

  restore(saved) {
    if (!saved || !Array.isArray(saved.moves) || !saved.setup) return false;
    try {
      const pos = new Position();
      for (const m of saved.moves) {
        if (!pos.legal().includes(m)) return false;
        pos.make(m);
      }
      this.pos = pos;
    } catch { return false; }
    this.setup = { ...loadSetup('chess', DEFAULTS), ...saved.setup };
    this.human = saved.human === BLACK ? BLACK : WHITE;
    this.over = null;
    this.begin(false);
    return true;
  }

  save() {
    if (this.puzzle) return;
    if (this.over) store.del('save:chess');
    else store.set('save:chess', { setup: this.setup, human: this.human, moves: this.pos.moves() });
  }

  destroy() {
    this.dead = true;
    if (this.turns) this.turns.stop();
    if (this.worker) this.worker.terminate();
    clearTimeout(this.hintTimer);
    clearTimeout(this.flipTimer);
    this.ro.disconnect();
    if (!this.over) this.save();
    this.wrap.remove();
  }
  pause() { if (!this.over) this.save(); }

  askNew() {
    askSetup({ id: 'chess', setup: this.setup, options: OPTIONS, onStart: s => this.newGame(s) });
  }

  newGame(setup, quiet = false) {
    if (this.puzzle) this.leavePuzzle();
    this.setup = { ...setup };
    this.human = setup.mode === 'computer' && (setup.side === 'black' || (setup.side === 'random' && Math.random() < 0.5)) ? BLACK : WHITE;
    this.pos = new Position();
    this.over = null;
    if (!quiet) sound.play('deal');
    this.begin(true);
    this.save();
  }

  // Sets the table for the position in this.pos.
  begin(fresh) {
    if (this.turns) this.turns.stop();
    this.cancelJobs();
    this.seats = makeSeats(this.setup, { names: SIDES, human: this.human });
    this.turns = new Turns(this.seats, { first: this.pos.turn });
    this.sel = -1; this.targets = []; this.hinted = null;
    this.pick.hidden = true;
    this.state = outcome(this.pos);
    this.flipped = this.viewFlipped();
    this.build();
    sound.progress(progress(this.pos));
    if (this.state.over) this.finish(this.state.over, this.state.winner, true);
    else if (this.turns.isComputer) this.think();
  }

  viewFlipped() {
    if (this.setup.mode === 'computer') return this.human === BLACK;
    return this.setup.view === 'turn' && this.pos.turn === BLACK;
  }

  // ----- drawing -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const size = Math.floor(clamp(Math.min((W - 22) / 8, (H - 108) / 8), 26, 84));
    if (size === this.size) return;
    this.size = size;
    this.wrap.style.setProperty('--cell', size + 'px');
    for (const [sq, node] of this.pieces) this.place(node, sq);
    this.paintMarks();
  }

  xy(sq) {
    const f = sq & 7, r = sq >> 4;
    return this.flipped ? [7 - f, r] : [f, 7 - r];
  }
  place(node, sq) {
    const [x, y] = this.xy(sq), s = this.size || 44;
    node.style.transform = `translate3d(${x * s}px,${y * s}px,0)`;
  }
  // In "face to face", the far side's pieces face the player sitting there.
  facing(color) { return this.setup.mode === 'friend' && this.setup.view === 'table' && color === BLACK; }

  makePiece(pc) {
    const node = el('div', { class: 'ch-piece' + (this.facing(pc >> 3) ? ' far' : ''), html: `<svg viewBox="0 0 100 100" aria-hidden="true">${pieceSvg(pc & 7, pc >> 3, STYLE)}</svg>` });
    return node;
  }

  build() {
    this.fit();
    this.layer.replaceChildren();
    this.pieces.clear();
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const pc = this.pos.b[sq];
      if (!pc) continue;
      const node = this.makePiece(pc);
      this.place(node, sq);
      this.layer.append(node);
      this.pieces.set(sq, node);
    }
    this.refresh();
  }

  paintMarks() {
    const s = this.size || 44, out = [];
    const at = (sq, cls) => { const [x, y] = this.xy(sq); out.push(`<i class="${cls}" style="transform:translate3d(${x * s}px,${y * s}px,0)"></i>`); };
    const last = this.pos.lastMove();
    if (this.pos.moveCount()) { at(from(last), 'last'); at(to(last), 'last'); }
    if (this.state && this.state.check) at(this.pos.king[this.pos.turn], 'check');
    if (this.hinted) { at(from(this.hinted), 'hint'); at(to(this.hinted), 'hint'); }
    if (this.sel >= 0) at(this.sel, 'sel');
    for (const m of this.targets) {
      if (promo(m) && promo(m) !== QUEEN) continue;
      at(to(m), this.pos.b[to(m)] || kind(m) === EP ? 'take' : 'dot');
    }
    // File letters along the bottom, rank numbers up the left side.
    for (let i = 0; i < 8; i++) {
      const file = this.flipped ? 7 - i : i, rank = this.flipped ? i : 7 - i;
      out.push(`<u class="f${(i + 1) % 2 ? ' d' : ''}" style="transform:translate3d(${i * s}px,${7 * s}px,0)">${'abcdefgh'[file]}</u>`);
      out.push(`<u class="r${i % 2 ? ' d' : ''}" style="transform:translate3d(0,${i * s}px,0)">${rank + 1}</u>`);
    }
    const html = out.join('');
    if (this.marks._html !== html) { this.marks._html = html; this.marks.innerHTML = html; }
  }

  paintRows() {
    // A puzzle starts part way through a game, so pieces missing from it weren't taken.
    const L = this.puzzle ? { lost: [[], []], lead: 0 } : losses(this.pos);
    const bottom = this.flipped ? BLACK : WHITE;
    const row = (node, color, far) => {
      const seat = this.seats[color], other = color ^ 1;
      const lead = color === WHITE ? L.lead : -L.lead;
      const tag = this.over ? '' : this.turns.thinking && this.turns.index === color ? 'thinking' : this.state.check && this.pos.turn === color ? 'in check' : '';
      const html = `<b>${seat.name}</b>` + (tag ? `<em>${tag}</em>` : '') +
        `<span class="ch-taken">${L.lost[other].map(t => `<svg viewBox="0 0 100 100" aria-hidden="true">${pieceSvg(t, other, STYLE)}</svg>`).join('')}</span>` +
        (lead > 0 ? `<span class="ch-lead">+${lead}</span>` : '');
      if (node._html !== html) { node._html = html; node.innerHTML = html; }
      node.classList.toggle('turn', !this.over && this.pos.turn === color);
      node.classList.toggle('far', far && this.facing(color));
    };
    row(this.rowBottom, bottom, false);
    row(this.rowTop, bottom ^ 1, true);
  }

  refresh() {
    const pos = this.pos, seat = this.seats[pos.turn];
    this.paintMarks();
    this.paintRows();
    this.shell.status([
      this.setup.mode === 'computer' ? ['Level', LEVEL_NAMES[this.setup.level]] : ['With', 'A friend'],
      ['Move', pos.full],
      this.over ? ['Game', 'Over'] : ['Turn', seat.name === 'You' ? 'Yours' : seat.name],
    ]);
    const mine = !this.over && this.turns.isHuman;
    this.shell.tool('hint', { disabled: !mine });
    this.shell.tool('undo', { disabled: !!this.over || !this.canUndo() });
  }

  // ----- touch -----

  squareAt(e) {
    const r = this.boardEl.getBoundingClientRect(), s = this.size || 44;
    const x = Math.floor((e.clientX - r.left) / s), y = Math.floor((e.clientY - r.top) / s);
    if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
    return this.flipped ? y * 16 + (7 - x) : (7 - y) * 16 + x;
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.dead || this.over || !this.turns.isHuman || !this.pick.hidden) return;
    e.preventDefault();
    const sq = this.squareAt(e);
    if (sq < 0) return;
    const pos = this.pos, pc = pos.b[sq];
    if (this.sel >= 0 && this.targets.some(m => to(m) === sq)) { this.choose(this.sel, sq); return; }
    if (pc && (pc >> 3) === pos.turn) {
      if (sq === this.sel) { this.drag = { sq, x: e.clientX, y: e.clientY, live: false, again: true }; }
      else {
        this.select(sq);
        this.drag = { sq, x: e.clientX, y: e.clientY, live: false };
      }
      try { this.boardEl.setPointerCapture(e.pointerId); } catch { /* not every browser */ }
      return;
    }
    if (this.sel >= 0) { this.select(-1); if (pc) sound.play('invalid'); }
  }

  move(e) {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.live && dx * dx + dy * dy < 64) return;
    const node = this.pieces.get(d.sq);
    if (!node) return;
    if (!d.live) { d.live = true; node.classList.add('drag'); }
    const [x, y] = this.xy(d.sq), s = this.size;
    node.style.transform = `translate3d(${x * s + dx}px,${y * s + dy - (e.pointerType === 'touch' ? s * 0.6 : 0)}px,0) scale(1.25)`;
  }

  up(e) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const node = this.pieces.get(d.sq);
    if (!d.live) { if (d.again) this.select(-1); return; }
    if (node) node.classList.remove('drag');
    const ev = e.pointerType === 'touch' ? { clientX: e.clientX, clientY: e.clientY - this.size * 0.6 } : e;
    const sq = this.squareAt(ev);
    if (sq >= 0 && this.targets.some(m => to(m) === sq)) this.choose(d.sq, sq, true);
    else if (node) this.place(node, d.sq);
  }

  dropDrag(back) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    const node = this.pieces.get(d.sq);
    if (node) { node.classList.remove('drag'); if (back) this.place(node, d.sq); }
  }

  select(sq) {
    this.sel = sq;
    this.targets = sq < 0 ? [] : this.state.moves.filter(m => from(m) === sq);
    if (sq >= 0) { const side = this.pos.b[sq] >> 3; sound.play('select', { side, who: this.whoIs(side), piece: this.pos.b[sq] & 7, rank: rankFor(sq, side), pan: panOf(sq) }); this.setHint(null, true); }
    this.paintMarks();
  }

  // A move from one square to another was asked for; a pawn reaching the far side asks which piece.
  choose(f, t, dropped = false) {
    const list = this.targets.filter(m => to(m) === t);
    if (!list.length) return;
    if (list.length === 1) { this.play(list[0], dropped); return; }
    const node = this.pieces.get(f);
    if (dropped && node) this.place(node, f);
    this.askPromo(list);
  }

  askPromo(list) {
    const color = this.pos.turn;
    this.pick.replaceChildren(el('p', { text: 'Make it a' }), ...[QUEEN, ROOK, BISHOP, KNIGHT].map(t => {
      const b = el('button', { type: 'button', 'aria-label': cap1(PIECE_NAMES[t]), html: `<svg viewBox="0 0 100 100" aria-hidden="true">${pieceSvg(t, color, STYLE)}</svg>` });
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        this.pick.hidden = true;
        this.play(list.find(m => promo(m) === t));
      });
      return b;
    }));
    this.pick.classList.toggle('far', this.facing(color));
    this.pick.hidden = false;
  }

  // ----- moves -----

  // Who plays a side, for the music: 'you', 'cpu' or 'friend'.
  whoIs(side) { return this.setup && this.setup.mode === 'computer' ? (side === this.human ? 'you' : 'cpu') : 'friend'; }

  play(m, dropped = false) {
    const pos = this.pos, us = pos.turn, f = from(m), t = to(m), k = kind(m);
    if (this.dead || this.over || !this.state.moves.includes(m)) return;
    const capSq = k === EP ? t + (us ? 16 : -16) : pos.b[t] ? t : -1;
    const taken = capSq >= 0 ? pos.b[capSq] & 7 : 0;
    const said = heard(pos, m, this.whoIs(us));
    pos.make(m);

    const gone = capSq >= 0 ? this.pieces.get(capSq) : null;
    if (gone) { this.pieces.delete(capSq); gone.classList.add('gone'); setTimeout(() => gone.remove(), 380); }
    const node = this.pieces.get(f);
    this.pieces.delete(f); this.pieces.set(t, node);
    if (dropped) { node.classList.add('still'); this.place(node, t); void node.offsetWidth; node.classList.remove('still'); } else this.place(node, t);
    if (k === CASTLE_K || k === CASTLE_Q) {
      const rf = k === CASTLE_K ? t + 1 : t - 2, rt = k === CASTLE_K ? t - 1 : t + 1, rook = this.pieces.get(rf);
      this.pieces.delete(rf); this.pieces.set(rt, rook); this.place(rook, rt);
    }
    if (promo(m)) {
      const html = `<svg viewBox="0 0 100 100" aria-hidden="true">${pieceSvg(promo(m), us, STYLE)}</svg>`;
      setTimeout(() => { node.innerHTML = html; }, dropped ? 0 : 240);
    }

    this.sel = -1; this.targets = [];
    this.setHint(null, true);
    this.state = outcome(pos);
    // In a Score: every move carries the tune; a capture adds a bell, higher for a bigger
    // piece; castling moves the harmony; check and promotion are landmarks.
    sound.play('chess', { ...said, taken, left: losses(pos).left, check: this.state.check, castle: k === CASTLE_K || k === CASTLE_Q ? said.castle : false, promo: promo(m) || 0 });
    sound.progress(progress(pos));
    this.turns.set(pos.turn);

    if (this.puzzle) { this.puzzleMoved(sqName(f) + ' ' + sqName(t)); return; }
    if (this.state.over) { this.refresh(); this.finish(this.state.over, this.state.winner); return; }
    this.save();
    // With a friend and a board that turns, it turns once the piece has landed.
    if (this.viewFlipped() !== this.flipped) {
      clearTimeout(this.flipTimer);
      this.flipTimer = setTimeout(() => {
        if (this.dead) return;
        this.flipped = this.viewFlipped();
        this.layer.classList.add('still');
        for (const [sq, n] of this.pieces) this.place(n, sq);
        void this.layer.offsetWidth;
        this.layer.classList.remove('still');
        this.refresh();
      }, 620);
    }
    this.refresh();
    if (this.turns.isComputer) this.think();
  }

  think() {
    if (this.puzzle) return;
    const level = this.turns.seat.level;
    this.turns.think(() => this.ask('move', level), m => { if (m) this.play(m); }, { pause: 700 })
      .catch(() => { /* a search that failed leaves the turn with the computer; Undo or New still work */ });
    this.paintRows();
  }

  // Asks the computer for a move or a hint. Runs in a worker where the browser allows,
  // else on the page itself after a moment's pause.
  ask(what, level) {
    const moves = this.pos.moves();
    const local = () => new Promise(resolve => setTimeout(() => {
      const pos = new Position();
      for (const m of moves) pos.make(m);
      resolve(what === 'hint' ? findHint(pos) : choose(pos, level));
    }, 30));
    if (this.noWorker) return local();
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('../solve/chessworker.js', import.meta.url), { type: 'module' });
        this.worker.onmessage = e => {
          const job = this.jobs.get(e.data.id);
          if (!job) return;
          this.jobs.delete(e.data.id);
          job.resolve('hint' in e.data ? e.data.hint : e.data.move);
        };
        this.worker.onerror = () => {
          this.noWorker = true;
          for (const job of this.jobs.values()) job.retry();
          this.jobs.clear();
        };
      } catch { this.noWorker = true; return local(); }
    }
    return new Promise(resolve => {
      const id = ++this.jobId;
      this.jobs.set(id, { resolve, retry: () => local().then(resolve) });
      this.worker.postMessage({ id, moves, level, what });
    });
  }
  cancelJobs() { this.jobs.clear(); }

  canUndo() {
    const n = this.pos.moveCount();
    if (this.setup.mode === 'friend') return n > 0;
    // Against the computer: back to the person's own last move.
    return this.pos.turn === this.human ? n >= 2 : n >= 1;
  }

  undo() {
    if (this.puzzle) { this.startLesson(this.puzzle.guide, this.puzzle.n); return; }
    if (this.dead || this.over || !this.canUndo()) return;
    this.turns.stop();
    this.cancelJobs();
    clearTimeout(this.flipTimer);
    const steps = this.setup.mode === 'computer' && this.pos.turn === this.human ? 2 : 1;
    for (let i = 0; i < steps; i++) this.pos.unmake();
    sound.play('undo', { side: this.pos.turn, who: this.whoIs(this.pos.turn) });
    this.turns = new Turns(this.seats, { first: this.pos.turn });
    this.sel = -1; this.targets = []; this.hinted = null;
    this.pick.hidden = true;
    this.state = outcome(this.pos);
    this.flipped = this.viewFlipped();
    this.build();
    this.save();
    if (this.turns.isComputer) this.think();
  }

  async showHint() {
    if (this.dead || this.over || !this.turns.isHuman || this.hinting) return;
    this.hinting = true;
    const count = this.pos.moveCount();
    let h = null;
    // A puzzle doesn't start from the first position, so its hint is worked out here.
    try { h = this.puzzle ? await new Promise(r => setTimeout(() => r(findHint(new Position(this.pos.fen()))), 30)) : await this.ask('hint'); } catch { /* no hint this time */ }
    this.hinting = false;
    if (this.dead || this.over || !h || this.pos.moveCount() !== count) return;
    this.select(-1);
    this.setHint(h.move);
    sound.play('select', { hint: true });
    this.shell.toast(hintWords(this.pos, h));
  }

  setHint(m, quiet = false) {
    clearTimeout(this.hintTimer);
    this.hinted = m;
    if (m) this.hintTimer = setTimeout(() => this.setHint(null), 5200);
    if (!quiet || !m) this.paintMarks();
  }

  resign() {
    if (this.over || !this.pos.moveCount()) return;
    const loser = this.setup.mode === 'computer' ? this.human : this.pos.turn;
    this.shell.dialog({
      title: 'Resign this game?',
      text: this.setup.mode === 'computer' ? 'It will count as a loss.' : `${SIDES[loser]} will lose the game.`,
      center: true,
      actions: [{ label: 'Keep playing' }, { label: 'Resign', primary: true, onTap: () => this.finish('resign', loser ^ 1, false, loser) }],
    });
  }

  // The game is over. `winner` is a color, or null for a draw.
  finish(over, winner, restored = false, loser = null) {
    this.turns.stop();
    this.cancelJobs();
    this.over = over;
    this.sel = -1; this.targets = [];
    this.setHint(null, true);
    this.save();
    this.refresh();
    if (restored) return;
    const end = result(this.seats, winner);
    const rec = record('chess', this.setup, end.result);
    const vsComputer = this.setup.mode === 'computer';
    sound.play(end.result === 'lost' && vsComputer ? 'over' : winner == null ? 'over' : 'win', { delay: 0.35, winner, draw: winner == null, who: vsComputer ? (winner === this.human ? 'you' : 'cpu') : 'friend' });
    const side = SIDES[loser != null ? loser : this.pos.turn];
    const s = rec.stats;
    setTimeout(() => {
      if (this.dead || this.over !== over) return;
      this.shell.dialog({
        title: winner == null ? 'Draw' : end.title,
        text: endWords(over, vsComputer ? (side === SIDES[this.human] ? 'You' : 'The computer') : side),
        rows: vsComputer
          ? [['Level', LEVEL_NAMES[this.setup.level]], ['Won', s.won], ['Lost', s.lost], ['Drawn', s.tied]]
          : [['White won', s.won], ['Black won', s.lost], ['Drawn', s.tied]],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame(this.setup) }],
      });
    }, 900);
  }

  // ----- menu -----

  // ----- puzzles from the strategy guide -----
  // A puzzle sets up its position with you to move; the other side's answers come from the
  // puzzle. Nothing is saved or counted, and the game in progress comes back afterwards.
  startLesson(guide, n) {
    const P = guide.lessons[n];
    if (!P) return;
    if (!this.puzzle) { if (!this.over) this.save(); this.gameSetup = this.setup; }
    clearTimeout(this.flipTimer);
    this.pos = new Position(P.fen);
    this.human = this.pos.turn;
    this.setup = { ...this.gameSetup, mode: 'computer', level: 'hard' };
    this.over = null;
    this.puzzle = new PuzzleRun(this.shell, guide, n, {
      guideId: 'chess',
      restart: () => this.startLesson(guide, n),
      next: k => this.startLesson(guide, k),
      end: () => this.endLesson(),
      play: key => {
        const [a, b] = key.split(' ').map(sqOf);
        const m = this.state.moves.find(x => from(x) === a && to(x) === b);
        if (m) this.play(m);
      },
    });
    this.begin(false);
    sound.play('deal');
  }

  puzzleMoved(key) {
    const v = this.puzzle.moved(key);
    if (v === 'wrong') sound.play('invalid');
    else if (v === 'done') sound.play('win', { delay: 0.3 });
    if (this.puzzle.step < 0) this.over = 'puzzle';     // nothing more to play here
    this.refresh();
  }

  leavePuzzle() {
    this.puzzle = null;
    this.shell.lesson(null);
    this.over = null;
    if (this.gameSetup) this.setup = this.gameSetup;
  }

  endLesson() {
    if (!this.puzzle) return;
    this.leavePuzzle();
    if (!this.restore(store.get('save:chess'))) this.newGame(this.setup, true);
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Playing', hint: setupLabel(this.setup), onTap: () => this.askNew() },
      ...(this.over || !this.pos.moveCount() ? [] : [{ label: 'Resign', onTap: () => this.resign() }]),
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('chess', 'Chess', this.rules) },
      { label: 'Strategy', hint: guideHint('chess'), onTap: () => this.shell.guide('chess') },
    ];
  }

  showStats() {
    // Chess calls a tie a draw.
    const groups = statsGroups('chess', { names: SIDES }).map(g => ({ ...g, rows: g.rows.map(([k, v]) => [k === 'Tied' ? 'Drawn' : k, v]) }));
    this.shell.dialog({ title: 'Statistics', groups, actions: [{ label: 'Close', primary: true }] });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'u' || k === 'z') this.undo();
    else if (k === 'h') this.showHint();
    else if (k === 'escape' && this.sel >= 0) this.select(-1);
  }
}
