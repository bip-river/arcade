// Dominoes, against the computer or a friend on the same phone. The rules and the
// computer player are in dominoesrules.js, the drawing and the folded line in
// dominoesart.js; this is the screen.
//
// Jack's picks (2026-12-07): the draw game, first to 50, ivory tiles with ink spots, the
// line folded back and forth. GAMES_OFFERED and LENGTHS_OFFERED decide what the New game
// sheet offers; the block and fives rules are written and tested but not offered.

import { el, fmtNum, clamp, randomSeed } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { setupLabel, loadSetup, askSetup, isNew, makeSeats, Turns, turnText, handOff, outcome, record, showStats } from '../core/opponents.js';
import { newMatch, deal, legal, apply, choose, hint, ends, same, VARIANTS } from './dominoesrules.js';
import { face, back, tileSvg, fit } from './dominoesart.js';

export const GAME_NAMES = { draw: 'Draw', block: 'Block', fives: 'All Fives' };
export const GAMES_OFFERED = ['draw'];
export const LENGTHS_OFFERED = [50];
const NAMES = ['Player 1', 'Player 2'];
const id = t => t[0] + '-' + t[1];

// What a played tile tells the music (Ivory, Dominoes' own Score, 2026-12-13): who played it (the
// seat), the number it joins on (a) and the one it leaves open (b), whether it is a double or the
// hand's first tile, and which end of the line it went to. Asked before the move is made.
export function heard(G, move) {
  const e = G.line.length ? ends(G) : null, [x, y] = move.tile;
  let a = x, b = y;
  if (e) { a = move.side === 'L' ? e[0] : e[1]; b = x === a ? y : x; }
  return { who: G.turn, a, b, double: x === y, first: !e, pan: !e ? 0 : move.side === 'L' ? -0.6 : 0.6 };
}

// A saved game is only used if it is whole.
export function valid(save) {
  const G = save && save.G;
  if (!G || !save.setup || !VARIANTS.includes(G.variant) || !Array.isArray(G.line) || !Array.isArray(G.yard)) return false;
  if (!Array.isArray(G.hands) || G.hands.length !== 2 || !Array.isArray(G.scores) || !Array.isArray(G.lacks)) return false;
  const all = [...G.hands[0], ...G.hands[1], ...G.yard, ...G.line];
  if (all.length !== 28 || !all.every(t => Array.isArray(t) && t.length === 2 && t.every(n => Number.isInteger(n) && n >= 0 && n <= 6))) return false;
  if (new Set(all.map(([a, b]) => (a < b ? a + '-' + b : b + '-' + a))).size !== 28) return false;
  return (G.turn === 0 || G.turn === 1) && G.start >= 0 && (G.start < G.line.length || !G.line.length);
}

// How far along the music is: the match so far, and within it the hand.
export function progress(G) {
  const inHand = clamp(1 - Math.min(G.hands[0].length, G.hands[1].length) / 7, 0, 1);
  if (!G.target) return inHand;
  return clamp(Math.max(...G.scores) / G.target * 0.8 + inHand * 0.2, 0, 1);
}

export default class Dominoes {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.G = null;
    this.dead = false;
    this.view = 0;          // whose hand is face up at the bottom; null while the phone changes hands
    this.sel = null;        // a tile picked up that fits both ends
    this.hinted = null;
    this.tiles = new Map(); // tiles on the board, by id

    this.oppEl = el('div', { class: 'dm-opp' });
    this.whoEl = el('div', { class: 'dm-who' });
    this.boardEl = el('div', { class: 'dm-board' });
    this.yardEl = el('button', { class: 'dm-yard', type: 'button' });
    this.turnEl = el('div', { class: 'dm-turn', 'aria-live': 'polite' });
    this.handEl = el('div', { class: 'dm-hand' });
    this.wrap = el('div', { class: 'dm-wrap' }, this.oppEl, this.whoEl, this.boardEl, this.handEl, el('div', { class: 'dm-mid' }, this.yardEl, this.turnEl));
    this.stage.append(this.wrap);

    this.handEl.addEventListener('click', e => {
      const b = e.target.closest ? e.target.closest('.dm-h') : null;
      if (b) this.tapHand(this.G.hands[this.view][+b.dataset.i]);
    });
    this.boardEl.addEventListener('click', e => {
      const t = e.target.closest ? e.target.closest('.dm-t.end') : null;
      if (t && this.sel) this.play({ type: 'play', tile: this.sel, side: t.dataset.side });
      else if (this.sel) { this.sel = null; this.paint(); }
    });
    this.yardEl.addEventListener('click', () => this.drawOrPass());
    this.ro = new ResizeObserver(() => { if (this.G) this.paint(); });
    this.ro.observe(this.stage);
  }

  get rules() {
    const v = this.G ? this.G.variant : 'draw', t = this.G ? this.G.target : 50;
    return 'Goal: Be the first to play all your tiles.' + (t ? ` The first to ${t} points wins.` : '') +
      '\nPlay: Tap a tile to add it to either end of the line. Its number must match that end. If it fits both ends, tap the end you want.' +
      '\nStuck: ' + (v === 'block' ? 'If nothing fits, you pass.' : 'If nothing fits, draw until a tile does. When there’s nothing left to draw, you pass.') +
      (v === 'fives' ? '\nFives: When the two ends add to a multiple of 5, you score that many. A double on an end counts both halves.' : '') +
      '\nScoring: Play your last tile and you score the spots left in the other hand. If nobody can play, the hand with fewer spots scores the difference.' +
      '\nStart: The highest double starts the first hand. After that, the winner of a hand starts the next.' +
      '\n\nHint shows a good tile and says why. It sees only what you can see.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'draw', label: 'Draw', onTap: () => this.drawOrPass() },
    ]);
    const first = isNew('dominoes');
    this.setup = this.tidy(loadSetup('dominoes', { game: GAMES_OFFERED[0], length: LENGTHS_OFFERED[0] }));
    const saved = store.get('save:dominoes');
    if (valid(saved) && saved.G.won == null) {
      this.setup = this.tidy(saved.setup);
      this.G = saved.G;
      this.begin(true);
    } else {
      this.newGame(this.setup, true);
      if (first) this.askNew(true);
    }
  }

  tidy(s) {
    if (!GAMES_OFFERED.includes(s.game)) s.game = GAMES_OFFERED[0];
    if (!LENGTHS_OFFERED.includes(+s.length)) s.length = LENGTHS_OFFERED[0];
    return s;
  }

  destroy() {
    this.dead = true;
    this.turns.stop();
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }
  pause() { this.save(); }
  save() {
    if (!this.G) return;
    if (this.G.won != null) store.del('save:dominoes');
    else store.set('save:dominoes', { G: this.G, setup: this.setup });
  }

  askNew(firstTime = false) {
    const G = this.G;
    const open = () => askSetup({
      id: 'dominoes', setup: this.setup,
      options: [
        ...(GAMES_OFFERED.length > 1 ? [{ key: 'game', label: 'Game', choices: GAMES_OFFERED.map(g => [g, GAME_NAMES[g]]) }] : []),
        ...(LENGTHS_OFFERED.length > 1 ? [{ key: 'length', label: 'Play', choices: LENGTHS_OFFERED.map(n => [n, n ? `To ${n}` : 'One hand']) }] : []),
      ],
      onStart: s => this.newGame(s),
    });
    const under = G && G.won == null && (G.hand > 1 || G.line.length > 2);
    if (under && !firstTime) {
      this.shell.dialog({
        title: 'Start a new game?', text: 'You’ll lose the game you’re playing.', center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => { open(); } }],
      });
    } else open();
  }

  newGame(setup, quiet = false) {
    this.setup = this.tidy({ ...setup });
    this.G = newMatch({ variant: this.setup.game, target: +this.setup.length, seed: randomSeed() });
    if (!quiet) sound.play('deal');
    this.begin(false);
  }

  // Seat the players for this.G and show it.
  begin(restored) {
    if (this.turns) this.turns.stop();
    this.seats = makeSeats(this.setup, { names: NAMES });
    this.turns = new Turns(this.seats, { first: this.G.turn });
    this.friend = this.setup.mode === 'friend';
    this.view = this.friend ? null : 0;
    this.sel = null; this.hinted = null;
    for (const t of this.tiles.values()) t.remove();
    this.tiles.clear();
    this.paint();
    sound.progress(progress(this.G));
    if (restored && this.G.over) this.endHand(true);
    else this.advance();
  }

  // ----- whose move -----

  // After anything changes: save, then let the computer move or hand the phone over.
  async advance() {
    const G = this.G;
    this.save();
    if (G.over) { this.paint(); this.endHand(); return; }
    this.turns.set(G.turn);
    if (this.turns.isComputer) {
      this.paint();
      const drawing = legal(G)[0].type === 'draw';
      this.turns.think(seat => choose(G, seat.level), move => this.play(move), { pause: drawing ? 420 : 800 });
      return;
    }
    if (this.friend && this.view !== G.turn) {
      this.view = null;
      this.paint();
      await handOff({ to: this.seats[G.turn].name });
      if (this.dead || this.G !== G) return;
      this.view = G.turn;
    }
    this.paint();
  }

  myTurn() { const G = this.G; return !!G && !G.over && this.turns.isHuman && this.view === G.turn && !this.turns.thinking; }

  tapHand(tile) {
    if (!tile || !this.myTurn()) return;
    const ms = legal(this.G).filter(m => m.type === 'play' && same(m.tile, tile));
    if (!ms.length) {
      sound.play('invalid');
      const e = ends(this.G), must = this.G.must;
      this.shell.toast(must ? `The ${must[0]}-${must[1]} starts this hand.` : `That tile has no ${e[0] === e[1] ? e[0] : `${e[0]} or ${e[1]}`}.`);
      return;
    }
    if (ms.length === 1) { this.play(ms[0]); return; }
    // it fits both ends: pick it up, and the two ends light up
    this.sel = this.sel && same(this.sel, tile) ? null : tile;
    sound.play('select');
    this.paint();
  }

  drawOrPass() {
    if (!this.myTurn()) return;
    const m = legal(this.G)[0];
    if (m.type === 'play') { sound.play('invalid'); this.shell.toast('You have a tile that fits.'); return; }
    this.play(m);
  }

  play(move) {
    const G = this.G;
    if (this.dead || !G || G.over) return;
    const seat = this.seats[G.turn], mine = this.view === G.turn;
    let from = null;
    if (move.type === 'play') {
      const i = G.hands[G.turn].findIndex(t => same(t, move.tile));
      const src = mine ? this.handEl.querySelector(`.dm-h[data-i="${i}"]`) : this.oppEl;
      if (src) from = src.getBoundingClientRect();
    }
    const told = move.type === 'play' ? heard(G, move) : { who: G.turn };
    let ev;
    try { ev = apply(G, move); } catch { sound.play('invalid'); return; }
    this.sel = null; this.setHint(null);
    if (ev.type === 'play') {
      this.enter = { key: id(ev.tile), from };
      sound.play('domino', { ...told, scored: ev.scored || 0, left: G.hands[ev.player].length, out: !!(ev.over && !ev.over.blocked) });
      if (ev.scored) this.shell.toast(`${seat.name === 'You' ? 'You score' : seat.name + ' scores'} ${ev.scored}.`);
    } else if (ev.type === 'draw') {
      sound.play('draw', told);
    } else {
      sound.play('pass', told);
      this.shell.toast(seat.name === 'You' ? 'Nothing fits. You pass.' : `${seat.name} passes.`);
    }
    sound.progress(progress(G));
    this.advance();
  }

  // ----- the end of a hand, and of the game -----

  endHand(restored = false) {
    const G = this.G, o = G.over, names = this.seats.map(s => s.name);
    const you = this.seats[0].name === 'You';
    const who = i => (you && i === 0 ? 'You' : names[i]);
    let text;
    if (o.blocked) {
      text = `Nobody can play. ${who(0)} had ${o.left[0]} ${o.left[0] === 1 ? 'spot' : 'spots'} left and ${you ? 'the computer' : names[1]} had ${o.left[1]}.`;
      if (o.winner == null) text += ' Nobody scores.';
    } else text = `${who(o.winner)} played ${you && o.winner === 0 ? 'your' : 'their'} last tile.`;
    const rows = [];
    if (o.winner != null) rows.push(['This hand', `${fmtNum(o.points)} to ${you && o.winner === 0 ? 'you' : names[o.winner]}`]);
    if (G.target) rows.push([names[0], fmtNum(G.scores[0])], [names[1], fmtNum(G.scores[1])]);
    const done = G.won != null || !G.target;
    if (done) {
      const end = outcome(this.seats, G.target ? G.won : o.winner);
      let rec = null;
      if (!G.recorded) { G.recorded = true; rec = record('dominoes', this.setup, end.result); }
      if (!G.target) G.won = o.winner == null ? -1 : o.winner;      // a single hand is the whole game
      store.del('save:dominoes');
      if (!restored) sound.play(end.result === 'won' || (!you && end.result !== 'tied') ? 'win' : 'over', { delay: 0.3 });
      if (rec && rec.newBestStreak) rows.push(['Wins in a row', `${fmtNum(rec.stats.streak)}. New best!`]);
      setTimeout(() => {
        if (this.dead || this.G !== G) return;
        this.shell.dialog({ title: end.title, text, rows, actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame(this.setup) }] });
      }, restored ? 0 : 900);
      return;
    }
    // the hand's end: warmer when you won it (between friends, when anyone did)
    if (!restored) sound.play('hand', { delay: 0.3, won: you ? o.winner === 0 : o.winner != null, blocked: !!o.blocked });
    const title = o.winner == null ? 'Nobody won the hand' : you && o.winner === 0 ? 'You won the hand!' : `${names[o.winner]} won the hand${you ? '' : '!'}`;
    setTimeout(() => {
      if (this.dead || this.G !== G) return;
      this.shell.dialog({
        title, text, rows, dismissable: false,
        actions: [{ label: 'Next hand', primary: true, onTap: () => { deal(G); sound.play('deal'); this.begin(false); } }],
      });
    }, restored ? 0 : 900);
  }

  // ----- hint -----

  showHint() {
    if (!this.myTurn()) return;
    const h = hint(this.G);
    if (!h) return;
    sound.play('select');
    this.setHint(h.move.type === 'play' ? h.move : null, true);
    if (h.move.type !== 'play') this.yardEl.classList.add('hint');
    this.shell.toast(h.why);
  }
  setHint(move, keep = false) {
    clearTimeout(this.hintTimer);
    this.yardEl.classList.remove('hint');
    const had = this.hinted;
    this.hinted = move;
    if (had || move) this.paint();
    if (keep) this.hintTimer = setTimeout(() => this.setHint(null), 4200);
  }

  // ----- drawing the screen -----

  paint() {
    const G = this.G;
    if (!G || this.dead) return;
    const W = this.stage.clientWidth;
    if (!W) return;
    const seats = this.seats, bottom = this.view == null ? G.turn : this.view, top = 1 - bottom;
    const my = this.myTurn(), ms = my ? legal(G) : [];
    const canPlay = t => ms.some(m => m.type === 'play' && same(m.tile, t));

    // the other hand, backs showing (faces once the hand is over)
    const oh = G.hands[top], ou = clamp(Math.floor((W - 32) / Math.max(7, oh.length) / 1.16), 9, 22);
    this.oppEl.style.setProperty('--u', ou + 'px');
    this.oppEl.innerHTML = oh.map(t => `<span class="dm-b">${tileSvg(G.over ? face(t[0], t[1], { stands: true }) : back({ stands: true }), true)}</span>`).join('');
    this.whoEl.textContent = this.friend ? seats[top].name : `Computer, ${{ easy: 'Easy', medium: 'Medium', hard: 'Hard' }[this.setup.level]}`;

    // the hand at the bottom: face up for the player holding the phone. A big hand
    // (after drawing) takes more rows and a little more of the screen.
    const hand = this.view == null ? [] : G.hands[bottom];
    const rows = hand.length <= 8 ? 1 : hand.length <= 16 ? 2 : 3, per = Math.ceil(hand.length / rows) || 1;
    const tall = [112, 150, 186][rows - 1];
    const hu = Math.floor(clamp(Math.min((W - 20) / Math.max(per, 6) / 1.2, (tall - 12) / rows / 2.2), 12, 40));
    this.handEl.style.setProperty('--u', hu + 'px');
    this.handEl.style.height = tall + 'px';
    this.handEl.style.padding = `0 ${Math.max(0, Math.floor((W - 16 - per * hu * 1.2 - 2) / 2))}px 4px`;
    this.handEl.dataset.rows = rows;
    this.handEl.replaceChildren(...hand.map((t, i) => {
      const can = canPlay(t), on = this.sel && same(this.sel, t), hinted = this.hinted && same(this.hinted.tile, t);
      const b = el('button', { class: 'dm-h' + (can ? ' can' : '') + (on ? ' sel' : '') + (hinted ? ' hint' : ''), type: 'button', 'aria-label': `${t[0]} and ${t[1]}${can ? ', fits' : ''}`, html: tileSvg(face(t[0], t[1], { stands: true }), true) });
      b.dataset.i = i;
      return b;
    }));

    // the line
    const bw = this.boardEl.clientWidth, bh = this.boardEl.clientHeight;
    const { u, boxes } = fit(G.line, G.start, bw - 8, bh - 8, { max: 30 });
    const want = new Set(), e = ends(G), br = this.boardEl.getBoundingClientRect();
    G.line.forEach(([l, r], i) => {
      const key = l <= r ? l + '-' + r : r + '-' + l, b = boxes[i];
      want.add(key);
      let n = this.tiles.get(key);
      const fresh = !n;
      if (fresh) {
        n = el('div', { class: 'dm-t' });
        this.tiles.set(key, n);
        const en = this.enter && this.enter.key === key && this.enter.from;
        if (en) Object.assign(n.style, { left: en.left - br.left + 'px', top: en.top - br.top + 'px', width: en.width + 'px', height: en.height + 'px' });
        else Object.assign(n.style, { left: b.x + 4 + 'px', top: b.y + 4 + 'px', width: b.w + 'px', height: b.h + 'px' });
        this.boardEl.append(n);
        if (en) void n.offsetWidth;
      }
      const sig = `${b.stands}${b.a}${b.b}`;
      if (n._sig !== sig) { n._sig = sig; n.innerHTML = tileSvg(face(b.a, b.b, { stands: b.stands }), b.stands); }
      Object.assign(n.style, { left: b.x + 4 + 'px', top: b.y + 4 + 'px', width: b.w + 'px', height: b.h + 'px' });
      const side = i === 0 ? 'L' : i === G.line.length - 1 ? 'R' : '';
      const lit = !!side && ((this.sel != null) || (this.hinted && this.hinted.side === side && G.line.length > 1));
      n.classList.toggle('end', !!side && this.sel != null);
      n.classList.toggle('lit', lit);
      n.dataset.side = side;
    });
    this.enter = null;
    for (const [key, n] of this.tiles) if (!want.has(key)) { n.remove(); this.tiles.delete(key); }
    this.boardEl.classList.toggle('empty', !G.line.length);
    this.u = u;

    // the pile, and whose turn
    const draws = G.variant !== 'block';
    const m0 = ms[0] ? ms[0].type : '';
    this.yardEl.hidden = !draws;
    this.yardEl.innerHTML = `<span class="dm-pile">${G.yard.length ? tileSvg(back(), false) : ''}</span><span>${G.yard.length ? `${G.yard.length} left to draw` : 'Nothing left to draw'}</span>`;
    this.yardEl.classList.toggle('go', m0 === 'draw');
    let turn = G.over ? '' : this.view == null ? '' : turnText(seats[G.turn]);
    if (my && m0 === 'draw') turn = 'Nothing fits. Draw.';
    else if (my && m0 === 'pass') turn = 'Nothing fits. Pass.';
    else if (my && this.sel) turn = 'Tap an end.';
    this.turnEl.textContent = turn;

    this.handEl.classList.toggle('wait', !my);

    this.shell.status(G.target
      ? [[seats[0].name + ' ', fmtNum(G.scores[0])], [seats[1].name + ' ', fmtNum(G.scores[1])], ['First to ', G.target]]
      : [[seats[0].name + ' ', G.hands[0].length + ' tiles'], [seats[1].name + ' ', G.hands[1].length + ' tiles']]);
    this.shell.tool('hint', { disabled: !my });
    this.shell.tool('draw', { label: m0 === 'pass' || !draws ? 'Pass' : 'Draw', disabled: !(my && (m0 === 'draw' || m0 === 'pass')) });
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      ...(this.setup && this.setup.mode ? [{ label: 'Playing', hint: setupLabel(this.setup), onTap: () => this.askNew() }] : []),
      { label: 'Statistics', onTap: () => showStats(this.shell, 'dominoes', { names: NAMES, ties: !+this.setup.length }) },
      { label: 'How to play', onTap: () => this.shell.howto('dominoes', 'Dominoes', this.rules, { variant: this.G ? this.G.variant : 'draw', target: this.G ? this.G.target : 50 }) },
      { label: 'Strategy', hint: guideHint('dominoes'), onTap: () => this.shell.guide('dominoes') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 'd' || k === 'p') this.drawOrPass();
  }
}
