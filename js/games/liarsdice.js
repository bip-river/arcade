// Liar's Dice: the screen. The rules and the computer players are in liarsdicerules.js.
//
// Against the computer you sit at a table of two to four and always see your own dice.
// With friends on one phone, each player's dice show only on their own turn, after a
// cover that says whose turn it is ("Pass the phone to Player 2").

import { guideHint } from '../guides/index.js';
import { el, fmtNum, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { setupLabel, loadSetup, askSetup, isNew, makeSeats, Turns, turnText, handOff, outcome, record, statsGroups, LEVEL_NAMES } from '../core/opponents.js';
import { newGame, bid, call, nextRound, legalBid, lowestBid, canCall, canSpot, countIn, counts, totalDice, choose, hint, bidWords, numWord } from './liarsdicerules.js';
import { DEFS, dieSvg, cupSvg, faceSvg, badgeSvg, PEOPLE } from './liarsdiceart.js';
import { rattle } from './liarsdicesound.js';

const ID = 'liarsdice';

// Jack's choices (2026-12-07). Rules: 1s always wild, "Spot on" with every other player
// losing a die, a table of 2 to 4. Look, after he found the first screen "boring and
// abstract": a table seen from your seat, with people at it. Cups sit where the players
// sit, bids are said from the seats, the dice have some weight, and when a bid is
// challenged the cups come off one seat at a time while the count climbs (a tap lifts the
// rest at once). A round's roll shakes itself unless you take hold of your cup. With
// friends your dice stay under your cup: press and hold it to look.
export const OFFERED = { spot: 'others', wild: true, rattle: true };
const OWN = { players: '4' };
const OPTIONS = [
  { key: 'players', label: 'Players at the table', choices: [['2', '2'], ['3', '3'], ['4', '4']] },
];
const shake = n => { if (OFFERED.rattle) sound.noise(rate => rattle(n, rate), 0.5); };

// Where the other players sit, by how many there are; and where a hand of dice lies.
const SLOTS = { 1: ['s-c'], 2: ['s-l', 's-r'], 3: ['s-l', 's-c', 's-r'] };
const LIE = [[0, 5, -7], [34, 0, 9], [68, 6, -12], [16, 47, 13], [52, 49, -5]];       // percent of the patch, and a turn
const PILE = [[0, 0, -8], [32, 7, 12], [64, -3, -5], [14, 36, 20], [48, 40, -14]];

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isYou = name => name === 'You';
const loses = name => (isYou(name) ? 'You lose a die' : `${name} loses a die`);
const lay = (dice, where) => dice.map((v, k) => `<span class="ld-lie" style="left:${where[k][0]}%;top:${where[k][1]}%;transform:rotate(${where[k][2]}deg)" data-v="${v}">${dieSvg(v)}</span>`).join('');

export default class LiarsDice {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.G = null; this.setup = null; this.seats = null; this.turns = null;
    this.view = -1;                 // whose dice the bottom of the screen holds; -1 while the phone changes hands
    this.covered = false;           // the cup is down over those dice
    this.rolling = false;           // the round's roll is still in the cup
    this.peek = false;
    this.revealing = false;
    this.mood = {};                 // seat -> a face, set only by what the whole table can see
    this.shout = null;              // { by, text }: "Liar!" or "Spot on!", said from a seat
    this.pick = { q: 1, f: 2 };
    this.gen = 0;                   // goes up with every new game, so late timers know to stop
    this.timers = new Set();
    this.dead = false;

    this.seatsEl = el('div', { class: 'ld-seats' });
    this.midEl = el('div', { class: 'ld-mid', 'aria-live': 'polite' });
    this.meEl = el('div', { class: 'ld-me' });
    this.roomEl = el('div', { class: 'ld-room' }, el('div', { class: 'ld-top' }), this.seatsEl, this.midEl, this.meEl);
    this.pickEl = el('div', { class: 'ld-pick' });
    this.nextEl = el('button', { class: 'ld-next', type: 'button', hidden: true });
    this.verdictEl = el('p', { class: 'ld-verdict', 'aria-live': 'polite' });
    this.afterEl = el('div', { class: 'ld-after', hidden: true }, this.verdictEl, this.nextEl);
    // The hint is written over the cups at the top, clear of the buttons it is about.
    this.hintEl = el('p', { class: 'ld-hint', role: 'status', hidden: true });
    this.hintEl.addEventListener('click', () => { this.hintEl.hidden = true; });
    this.wrap = el('div', { class: 'ld' }, el('span', { html: DEFS }), this.roomEl, el('div', { class: 'ld-foot' }, this.pickEl, this.afterEl), this.hintEl);
    this.stage.append(this.wrap);
    this.buildPicker();
    this.buildMe();
    this.roomEl.addEventListener('click', () => { if (this.revealing && this.skip) this.skip(); });
    this.nextEl.addEventListener('click', () => this.onNext());
  }

  get rules() {
    const G = this.G, wild = !G || G.wild;
    return 'Goal: Be the last player with dice.\n' +
      'Round: Everyone rolls in secret. You see only your own dice.\n' +
      `Bid: Say how many dice of one number are on the whole table, such as “four 5s.”${wild ? ' A 1 is wild: it counts as any number.' : ''}\n` +
      'Your turn: Raise the bid (more dice, or the same number of dice with a higher number on them), or call “Liar!”\n' +
      'Liar!: All dice are shown. If the bid was too high, the bidder loses a die. If it wasn’t, the caller does. The player who lost a die starts the next round.' +
      (OFFERED.spot === 'none' ? '' : `\nSpot on: Call it when you think the bid is exactly right. Right, and ${OFFERED.spot === 'others' ? 'every other player loses a die' : 'you win a die back'}. Wrong, and you lose one.`) +
      '\n\nHint suggests a move and gives the odds behind it. It knows only what you know.';
  }

  // ---------- starting and stopping ----------

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const saved = store.get('save:' + ID);
    if (saved && saved.G && Array.isArray(saved.G.players) && saved.setup && !saved.G.done) {
      this.adopt(saved.G, saved.setup);
      if (this.G.reveal) this.showReveal(this.G.reveal, false); else this.begin();
    } else {
      const first = isNew(ID);
      this.newGame(loadSetup(ID, OWN));
      if (first) this.ask();
    }
  }

  destroy() {
    this.dead = true;
    this.gen++;
    if (this.turns) this.turns.stop();
    for (const t of this.timers) clearTimeout(t);
    this.save();
    this.wrap.remove();
  }

  pause() { this.save(); }
  save() { if (this.G && !this.G.done) store.set('save:' + ID, { G: this.G, setup: this.setup }); }

  later(ms, fn) {
    const gen = this.gen;
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead && gen === this.gen) fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  adopt(G, setup) {
    this.gen++;
    if (this.turns) this.turns.stop();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.G = G; this.setup = setup;
    this.hintEl.hidden = true;
    this.seats = makeSeats(setup, { count: G.players.length, human: 0 });
    this.seats.forEach((s, i) => { s.name = G.players[i].name; });
    this.turns = new Turns(this.seats, { first: G.turn });
    this.friends = setup.mode === 'friend';
    this.view = this.friends ? -1 : 0;
    this.covered = this.friends; this.rolling = false; this.peek = false;
    this.revealing = false; this.skip = null; this.mood = {}; this.shout = null;
    this.nextEl.hidden = true; this.afterEl.hidden = true; this.pickEl.classList.remove('gone');
  }

  ask() {
    askSetup({ id: ID, setup: this.setup || loadSetup(ID, OWN), options: OPTIONS, onStart: s => this.newGame(s) });
  }

  askNew() {
    const G = this.G;
    if (G && !G.done && (G.round > 1 || G.bid)) {
      this.shell.dialog({
        title: 'Start a new game?',
        text: 'You’ll lose this game.',
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.ask() }],
      });
    } else this.ask();
  }

  newGame(setup) {
    const count = Math.max(2, Math.min(4, Number(setup.players) || 4));
    const seats = makeSeats(setup, { count, human: 0 });
    // Against the computer, the others at the table are the three regulars.
    let k = 0;
    for (const s of seats) if (s.kind === 'computer') s.name = PEOPLE[k++ % PEOPLE.length].name;
    const G = newGame(seats.map(s => ({ name: s.name, kind: s.kind, level: s.level })), { wild: OFFERED.wild, spot: OFFERED.spot });
    this.adopt(G, setup);
    store.del('save:' + ID);
    sound.progress(0);
    this.roll();
  }

  // ---------- the roll ----------

  // Every cup shakes and comes down. Against the computer your own cup waits a moment for
  // you: take hold of it and it is yours to shake, and it comes down when you let go.
  roll() {
    const G = this.G;
    this.mood = {}; this.shout = null;
    shake(Math.max(...G.players.map(p => p.n)));
    if (this.friends || reducedMotion()) { sound.play('deal'); this.begin(); return; }
    this.rolling = true; this.covered = true; this.held = null;
    this.turns.stop();
    this.render();
    this.rollTimer = this.later(1150, () => { if (!this.held) this.endRoll(); });
  }

  endRoll() {
    if (!this.rolling) return;
    this.rolling = false; this.covered = false; this.held = null;
    this.cupEl.style.transform = '';
    sound.play('deal');
    this.begin(true);
  }

  // Your cup: shaken during the roll, and with friends lifted to look for as long as it is held.
  buildMe() {
    this.cupEl = el('span', { class: 'ld-mycup' });
    this.diceEl = el('div', { class: 'ld-mydice' });
    this.labelEl = el('small', { class: 'ld-mylabel' });
    this.mySaidEl = el('div', { class: 'ld-said mine', hidden: true });
    this.meEl.append(this.mySaidEl, this.cupEl, this.diceEl, this.labelEl);
    const cup = this.cupEl;
    cup.addEventListener('pointerdown', e => {
      if (this.rolling) {
        this.held = { x: e.clientX, y: e.clientY, far: 0, lx: e.clientX, ly: e.clientY };
        try { cup.setPointerCapture(e.pointerId); } catch { /* not every browser */ }
        this.meEl.classList.add('held');
        e.preventDefault();
      } else if (this.canPeek) {
        this.peek = true;
        try { cup.setPointerCapture(e.pointerId); } catch { /* not every browser */ }
        this.drawMe();
        e.preventDefault();
      }
    });
    cup.addEventListener('pointermove', e => {
      const h = this.held;
      if (!h || !this.rolling) return;
      const dx = Math.max(-70, Math.min(70, e.clientX - h.x)), dy = Math.max(-50, Math.min(30, e.clientY - h.y));
      cup.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 6}deg)`;
      h.far += Math.hypot(e.clientX - h.lx, e.clientY - h.ly);
      h.lx = e.clientX; h.ly = e.clientY;
      if (h.far > 90) { h.far = 0; shake(this.G.players[0].n); }
    });
    const up = () => {
      this.meEl.classList.remove('held');
      if (this.held && this.rolling) this.endRoll();
      else if (this.peek) { this.peek = false; this.drawMe(); }
    };
    cup.addEventListener('pointerup', up);
    cup.addEventListener('pointercancel', up);
    cup.addEventListener('contextmenu', e => e.preventDefault());
  }

  // With friends the dice stay under the cup, and the player whose turn it is may look.
  get canPeek() { return this.friends && this.view >= 0 && !this.revealing && !this.G.done; }

  // ---------- a turn ----------

  // The start of whoever's turn it is.
  async begin(rolled) {
    const G = this.G, gen = this.gen;
    this.turns.set(G.turn);
    const seat = this.turns.seat;
    this.resetPick();
    this.save();
    if (seat.kind === 'computer') {
      this.render(rolled);
      const pause = 1000 + Math.random() * 800;
      this.turns.think(() => choose(G, G.turn, seat.level), c => { if (gen === this.gen && !this.dead) this.act(c); }, { pause });
      return;
    }
    if (this.friends) {
      this.view = -1; this.covered = true; this.peek = false;
      this.render();
      await handOff({ to: seat.name, text: 'Your dice are under your cup. Press and hold the cup to look.' });
      if (gen !== this.gen || this.dead) return;
      this.view = G.turn;
    }
    this.render(rolled);
  }

  // A bid, "Liar!" or "Spot on", by whoever's turn it is.
  act(c) {
    const G = this.G;
    if (!G || G.done || G.reveal || this.rolling) return;
    this.hintEl.hidden = true;
    const who = this.seats[G.turn];
    if (c.kind === 'bid') {
      if (!bid(G, c.q, c.f)) { sound.play('invalid'); return; }
      sound.play(who.kind === 'computer' ? 'flip' : 'card');
      this.fresh = true;
      this.begin();
      return;
    }
    const by = G.turn;
    const R = call(G, c.kind);
    if (!R) { sound.play('invalid'); return; }
    this.shout = { by, text: c.kind === 'liar' ? 'Liar!' : 'Spot on!' };
    sound.play('draw');
    this.save();
    this.showReveal(R, true);
  }

  resetPick() {
    const G = this.G, b = G.bid;
    if (!b) { this.pick = { q: 1, f: 2 }; return; }
    // the smallest raise: the same number of the next face up, or one more of the same face
    if (b.f < 6) this.pick = { q: b.q, f: b.f + 1 };
    else this.pick = { q: Math.min(b.q + 1, totalDice(G)), f: b.f };
  }

  get myTurn() {
    const G = this.G;
    return !!G && !G.done && !G.reveal && !this.rolling && this.turns.isHuman && this.view === G.turn;
  }

  // Whose dice lie at the bottom of the screen.
  get me() {
    const G = this.G;
    return !this.friends ? 0 : this.view >= 0 ? this.view : G.turn;
  }

  // ---------- drawing ----------

  buildPicker() {
    const step = (text, label, by) => {
      const b = el('button', { class: 'ld-step', type: 'button', text, 'aria-label': label });
      b.addEventListener('click', () => { this.pick.q += by; sound.play('select'); this.drawPicker(); });
      return b;
    };
    this.lessEl = step('−', 'Fewer', -1);
    this.moreEl = step('+', 'More', 1);
    this.qtyEl = el('b', { 'aria-live': 'polite' });
    this.faceEls = [1, 2, 3, 4, 5, 6].map(f => {
      const b = el('button', { class: 'ld-face', type: 'button', 'aria-label': `${f}s`, html: dieSvg(f) });
      b.addEventListener('click', () => {
        const low = lowestBid(this.G, f);
        if (low == null) return;
        this.pick.f = f;
        if (this.pick.q < low) this.pick.q = low;
        sound.play('select');
        this.drawPicker();
      });
      return b;
    });
    this.wildEl = el('small', { text: 'wild' });
    this.faceEls[0].append(this.wildEl);
    this.liarEl = el('button', { class: 'ld-act', type: 'button', text: 'Liar!' });
    this.liarEl.addEventListener('click', () => { if (this.myTurn && canCall(this.G)) this.act({ kind: 'liar' }); });
    this.spotEl = el('button', { class: 'ld-act', type: 'button', text: 'Spot on' });
    this.spotEl.addEventListener('click', () => { if (this.myTurn && canSpot(this.G)) this.act({ kind: 'spot' }); });
    this.goEl = el('button', { class: 'ld-act primary', type: 'button' });
    this.goEl.addEventListener('click', () => { if (this.myTurn) this.act({ kind: 'bid', q: this.pick.q, f: this.pick.f }); });
    this.pickEl.append(
      el('div', { class: 'ld-qty' }, this.lessEl, this.qtyEl, this.moreEl),
      el('div', { class: 'ld-faces', role: 'group', 'aria-label': 'Number on the dice' }, this.faceEls),
      el('div', { class: 'ld-acts' }, this.liarEl, this.spotEl, this.goEl));
  }

  drawPicker() {
    const G = this.G, p = this.pick, on = this.myTurn;
    this.pickEl.classList.toggle('off', !on);
    const top = totalDice(G), low = lowestBid(G, p.f);
    if (low != null) p.q = Math.max(low, Math.min(top, p.q));
    this.qtyEl.textContent = String(p.q);
    this.lessEl.disabled = !on || low == null || p.q <= low;
    this.moreEl.disabled = !on || p.q >= top;
    this.faceEls.forEach((b, i) => {
      b.disabled = !on || lowestBid(G, i + 1) == null;
      b.setAttribute('aria-pressed', String(p.f === i + 1));
    });
    this.wildEl.hidden = !G.wild;
    const ok = on && legalBid(G, p.q, p.f);
    this.goEl.textContent = `Bid ${bidWords(p.q, p.f)}`;
    this.goEl.disabled = !ok;
    this.liarEl.disabled = !on || !canCall(G);
    this.spotEl.hidden = G.spot === 'none';
    this.spotEl.disabled = !on || !canSpot(G);
  }

  // What a seat is saying: its bid, if it made the one on the table, or its call.
  saying(i) {
    const G = this.G, b = G.bid;
    if (this.shout && this.shout.by === i) return el('b', { text: this.shout.text });
    if (!b || b.by !== i) return null;
    return [el('b', { text: cap(numWord(b.q)) }), el('span', { class: 'ld-said-die', html: dieSvg(b.f) }), b.q === 1 ? null : el('i', { text: 's' })];
  }

  faceOf(i) {
    const G = this.G;
    if (this.seats[i].kind !== 'computer') return badgeSvg(i + 1);
    const mood = this.mood[i] || (i === G.turn && !G.reveal && !G.done && !this.rolling ? 'thinking' : 'calm');
    return faceSvg(i - 1, mood);
  }

  render(rolled) {
    const G = this.G;
    if (!G) return;
    const seat = this.turns.seat, total = totalDice(G), me = this.me;
    this.shell.status([['Round', fmtNum(G.round)], ['Dice on the table', fmtNum(total)],
      this.friends ? ['Players', String(G.players.length)] : ['Level', LEVEL_NAMES[this.setup.level]]]);
    this.shell.tool('hint', { disabled: !this.myTurn });
    this.wrap.classList.toggle('rolling', this.rolling);

    // The other players, each at a seat: a face, a cup, a name, and what they last said.
    const others = [];
    for (let k = 1; k < G.players.length; k++) others.push((me + k) % G.players.length);
    const slots = SLOTS[others.length];
    this.seatEls = new Map();
    this.seatsEl.replaceChildren(...others.map((i, k) => {
      const p = G.players[i], said = this.saying(i);
      const cls = `ld-seat ${slots[k]}${p.n ? '' : ' out'}${i === G.turn && !G.done && !G.reveal && !this.rolling ? ' turn' : ''}`;
      const who = el('span', { class: 'ld-who', html: this.faceOf(i) });
      const pile = el('div', { class: 'ld-pile' });
      const count = el('small', { text: p.n ? `${p.n} ${p.n === 1 ? 'die' : 'dice'}` : 'Out' });
      const node = el('div', { class: cls, 'aria-label': `${p.name}, ${count.textContent}` }, who,
        el('div', { class: 'ld-spot' }, p.n || p.dice.length ? el('span', { class: 'ld-cupwrap', html: cupSvg() }) : null, pile),
        el('div', { class: 'ld-plate' }, p.name, count),
        said ? el('div', { class: 'ld-said' + (this.fresh || this.shout ? ' new' : '') }, said) : null);
      this.seatEls.set(i, { node, who, pile, count });
      return node;
    }));

    // The middle of the table: what the bid means, and whose turn it is.
    const b = G.bid;
    if (!G.reveal) {
      const whose = this.rolling ? '' : seat.kind === 'computer' ? `${seat.name} is thinking…` : this.view < 0 ? turnText(seat) : turnText(seat) + (b ? '' : ': make the first bid');
      this.midEl.replaceChildren(
        el('p', { class: 'ld-means', text: this.rolling ? 'Shake your cup, or let it roll' : b ? `${cap(bidWords(b.q, b.f))} or more among all ${total} dice${G.wild && b.f !== 1 ? ', counting 1s' : ''}` : 'No bid yet' }),
        el('p', { class: 'ld-whose', text: whose }));
    }
    this.fresh = false;
    this.drawMe(rolled);
    this.drawPicker();
  }

  // The bottom of the table: your cup and your dice.
  drawMe(rolled) {
    const G = this.G, me = this.me, mine = G.players[me];
    const shown = !!G.reveal || (this.view >= 0 && (!this.covered || this.peek));
    const down = !G.reveal && (this.covered || this.view < 0);   // the cup is mouth down (lifted a little while you look)
    this.meEl.className = `ld-me${down ? ' covered' : ''}${this.rolling ? ' rolling' : ''}${this.peek ? ' peek' : ''}${mine.n || mine.dice.length ? '' : ' out'}`;
    if (this.cupEl.dataset.down !== String(down)) { this.cupEl.dataset.down = String(down); this.cupEl.innerHTML = cupSvg(!down); }
    this.diceEl.innerHTML = shown ? lay(mine.dice, LIE) : '';
    this.diceEl.setAttribute('aria-label', shown ? mine.dice.join(', ') : 'Hidden');
    const name = this.friends ? `${mine.name}’s dice` : 'Your dice';
    this.labelEl.textContent = G.reveal ? '' : this.rolling ? '' : !mine.dice.length ? 'Out of dice' : this.view < 0 ? '' : this.canPeek ? (this.peek ? name : 'Press and hold the cup to look') : name;
    const said = this.view >= 0 || G.reveal ? this.saying(me) : null;
    this.mySaidEl.hidden = !said;
    this.mySaidEl.replaceChildren(...(said ? [].concat(said).filter(Boolean) : []));
    if (rolled && shown && !reducedMotion()) { this.meEl.classList.remove('landed'); void this.meEl.offsetWidth; this.meEl.classList.add('landed'); }
  }

  // ---------- the cups lift ----------

  // One seat at a time from the bidder round the table: the cup comes off, the dice that
  // count light up, and the total in the middle climbs. A tap lifts the rest at once.
  showReveal(R, animate) {
    const G = this.G, gen = this.gen;
    this.revealing = true;
    this.view = this.friends ? R.caller : 0;
    this.covered = false; this.peek = false;
    this.pickEl.classList.add('gone');
    this.nextEl.hidden = true;
    this.render();
    this.shell.tool('hint', { disabled: true });
    const total = el('b', { class: 'ld-count', text: '0' });
    const verdict = this.verdictEl;
    verdict.textContent = '';
    this.afterEl.hidden = false;
    this.midEl.replaceChildren(el('p', { class: 'ld-tally' }, total, el('span', { class: 'ld-said-die', html: dieSvg(R.f) })));
    const order = [];
    for (let k = 0; k < G.players.length; k++) { const i = (R.bidder + k) % G.players.length; if (G.players[i].dice.length) order.push(i); }
    let sum = 0;
    const opened = new Set();
    const open = (i, loud) => {
      if (opened.has(i)) return;
      opened.add(i);
      const p = G.players[i], n = countIn(G, p.dice, R.f);
      sum += n;
      let box;
      if (i === this.me) box = this.diceEl;
      else {
        const s = this.seatEls.get(i);
        if (!s) return;
        s.pile.innerHTML = lay(p.dice, PILE);
        s.node.classList.add('open');
        s.count.textContent = `${n} count${n === 1 ? 's' : ''}`;
        box = s.pile;
      }
      for (const d of box.children) d.classList.add(counts(G, Number(d.dataset.v), R.f) ? 'hit' : 'miss');
      if (i === this.me) this.labelEl.textContent = `${n} count${n === 1 ? 's' : ''}`;
      total.textContent = String(sum);
      if (loud) sound.play('home', { rank: Math.max(1, Math.min(13, sum)) });
    };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.skip = null;
      for (const i of order) open(i, false);
      verdict.replaceChildren(...this.verdict(R));
      // Faces: whoever lost a die is sore, and whoever was proved right is pleased.
      for (const i of R.lost) this.mood[i] = 'sore';
      const right = R.kind === 'liar' ? (R.right ? R.caller : R.bidder) : R.right ? R.caller : -1;
      if (right >= 0 && !R.lost.includes(right)) this.mood[right] = 'pleased';
      for (const [i, s] of this.seatEls) s.who.innerHTML = this.faceOf(i);
      const ended = G.over || (!this.friends && !G.players[0].n);
      this.nextEl.textContent = ended ? 'See the result' : 'Next round';
      this.nextEl.hidden = false;
      sound.progress(1 - totalDice(G) / (G.start * G.players.length));
      if (ended) this.finish(R); else this.save();
    };
    this.skip = finish;
    if (!animate || reducedMotion()) { finish(); return; }
    let t = 650;
    for (const i of order) { this.later(t, () => { if (!finished) open(i, true); }); t += 720; }
    this.later(t, () => { if (gen === this.gen) finish(); });
  }

  onNext() {
    const G = this.G;
    if (!G || !G.reveal) return;
    if (G.done) { this.endDialog(); return; }
    nextRound(G);
    this.revealing = false; this.skip = null;
    this.nextEl.hidden = true; this.afterEl.hidden = true; this.pickEl.classList.remove('gone');
    this.view = this.friends ? -1 : 0;
    this.covered = this.friends;
    this.roll();
  }

  // What the count means, as the parts of a sentence.
  verdict(R) {
    const G = this.G, name = i => G.players[i].name;
    const out = R.out.map(i => (isYou(name(i)) ? 'You’re out.' : `${name(i)} is out.`)).join(' ');
    let text;
    if (R.kind === 'liar') text = R.right ? `The bid was too high. ${loses(name(R.bidder))}.` : `The bid was good. ${loses(name(R.caller))}.`;
    else if (!R.right) text = `Not exactly ${bidWords(R.q, R.f)}. ${loses(name(R.caller))}.`;
    else if (G.spot === 'others') text = 'Spot on! Every other player loses a die.';
    else text = R.gained.length ? `Spot on! ${isYou(name(R.caller)) ? 'You win' : name(R.caller) + ' wins'} a die back.` : 'Spot on!';
    return [text + (out ? ' ' + out : '')];
  }

  // ---------- the end ----------

  finish() {
    const G = this.G;
    if (G.done) return;
    G.done = true;
    store.del('save:' + ID);
    if (this.friends) {
      const st = store.get(ID + ':friends', { played: 0, wins: [0, 0, 0, 0] });
      st.played++; st.wins[G.winner]++;
      store.set(ID + ':friends', st);
      this.end = { result: 'won', title: `${G.players[G.winner].name} won!` };
    } else {
      // Out of dice is the end for you, even if the computers have dice left.
      this.end = G.over ? outcome(this.seats, G.winner) : { result: 'lost', title: 'You’re out of dice' };
      this.end.record = record(ID, this.setup, this.end.result);
    }
    const won = this.end.result === 'won';
    sound.play(won ? 'win' : 'over', { delay: 0.3 });
    this.later(900, () => this.endDialog());
  }

  endDialog() {
    const G = this.G, e = this.end;
    if (!e) return;
    const rows = [['Rounds', fmtNum(G.round)]];
    if (e.record) {
      const s = e.record.stats, lvl = LEVEL_NAMES[this.setup.level];
      rows.push([`Won on ${lvl}`, `${fmtNum(s.won)} of ${fmtNum(s.played)}`]);
      if (e.result === 'won') rows.push(['Wins in a row', fmtNum(s.streak)]);
    } else if (G.winner >= 0) rows.push(['Dice left', fmtNum(G.players[G.winner].n)]);
    this.shell.dialog({
      title: e.title,
      text: e.record && e.record.newBestStreak ? 'New best streak!' : '',
      center: true,
      rows,
      actions: [{ label: 'Change players', onTap: () => this.ask() }, { label: 'New game', primary: true, onTap: () => this.newGame(this.setup) }],
    });
  }

  // ---------- hint, menu, keys ----------

  showHint() {
    if (!this.myTurn) return;
    const h = hint(this.G, this.G.turn);
    if (!h) return;
    sound.play('select');
    if (h.kind === 'bid') { this.pick = { q: h.q, f: h.f }; this.drawPicker(); }
    this.hintEl.textContent = h.text;
    this.hintEl.hidden = false;
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      ...(this.setup && this.setup.mode ? [{ label: 'Playing', hint: setupLabel(this.setup), onTap: () => this.askNew() }] : []),
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('liarsdice', 'Liar’s Dice', this.rules, { wild: !this.G || this.G.wild, spot: OFFERED.spot }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  showStats() {
    const groups = statsGroups(ID, { ties: false, modes: ['computer'] });
    const st = store.get(ID + ':friends', { played: 0, wins: [0, 0, 0, 0] });
    groups.push({ name: 'With friends', rows: [['Games', fmtNum(st.played)], ...st.wins.map((n, i) => [`Player ${i + 1} won`, fmtNum(n)])] });
    this.shell.dialog({ title: 'Statistics', groups, actions: [{ label: 'Close', primary: true }] });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) return;
    if (k === 'n') { this.askNew(); return; }
    if (this.revealing) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (this.nextEl.hidden) { if (this.skip) this.skip(); } else this.nextEl.click(); } return; }
    if (this.rolling) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.endRoll(); } return; }
    if (this.canPeek && k === 'p') { this.peek = !this.peek; this.drawMe(); return; }
    if (!this.myTurn) return;
    if (k === 'h') this.showHint();
    else if (k === 'l') this.liarEl.click();
    else if (k === 's' && !this.spotEl.hidden) this.spotEl.click();
    else if (e.key === 'Enter') { e.preventDefault(); this.goEl.click(); }
    else if (e.key === 'ArrowUp' || e.key === '+') { e.preventDefault(); if (!this.moreEl.disabled) this.moreEl.click(); }
    else if (e.key === 'ArrowDown' || e.key === '-') { e.preventDefault(); if (!this.lessEl.disabled) this.lessEl.click(); }
    else if (/^[1-6]$/.test(e.key)) this.faceEls[+e.key - 1].click();
  }
}
