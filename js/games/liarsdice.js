// Liar's Dice: the screen. The rules and the computer players are in liarsdicerules.js.
//
// Against the computer you sit at a table of two to four and always see your own dice.
// With friends on one phone, each player's dice show only on their own turn, after a
// cover that says whose turn it is ("Pass the phone to Player 2").

import { guideHint } from '../guides/index.js';
import { el, fmtNum, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { loadSetup, askSetup, isNew, makeSeats, Turns, turnText, handOff, outcome, record, statsGroups, LEVEL_NAMES } from '../core/opponents.js';
import { newGame, bid, call, nextRound, legalBid, lowestBid, canCall, canSpot, countIn, counts, totalDice, choose, hint, bidWords, numWord } from './liarsdicerules.js';
import { dieSvg, cupSvg } from './liarsdiceart.js';
import { rattle } from './liarsdicesound.js';

const ID = 'liarsdice';

// Jack's choices from the options sheet (2026-12-07): ivory dice on the felt, 1s always wild,
// "Spot on" with every other player losing a die, a table of 2 to 4, the cups lifting all
// at once with the total, and a soft rattle at each roll. The other ways stay in the code:
//   look    'felt' | 'wood' | 'bold'
//   spot    'none' | 'others' | 'back'
//   reveal  'once' | 'counted' (dice counted out one by one; a tap skips to the total)
//   wild    true | false
export const OFFERED = { look: 'felt', spot: 'others', reveal: 'once', wild: true, rattle: true };
const OWN = { players: '4' };
const OPTIONS = [
  { key: 'players', label: 'Players at the table', choices: [['2', '2'], ['3', '3'], ['4', '4']] },
];
const roll = n => { sound.play('deal'); if (OFFERED.rattle) sound.noise(rate => rattle(n, rate), 0.5); };

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isYou = name => name === 'You';
const loses = name => (isYou(name) ? 'You lose a die' : `${name} loses a die`);

export default class LiarsDice {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.G = null; this.setup = null; this.seats = null; this.turns = null;
    this.view = -1;                 // whose dice are showing; -1 while the phone changes hands
    this.pick = { q: 1, f: 2 };
    this.gen = 0;                   // goes up with every new game, so late timers know to stop
    this.timers = new Set();
    this.dead = false;

    this.oppsEl = el('div', { class: 'ld-opps' });
    this.bidEl = el('div', { class: 'ld-bid', 'aria-live': 'polite' });
    this.mineEl = el('div', { class: 'ld-mine' });
    this.pickEl = el('div', { class: 'ld-pick' });
    // The hint is written over the cups at the top, clear of the buttons it is about.
    this.hintEl = el('p', { class: 'ld-hint', role: 'status', hidden: true });
    this.hintEl.addEventListener('click', () => { this.hintEl.hidden = true; });
    this.wrap = el('div', { class: 'ld ' + OFFERED.look }, this.oppsEl, this.bidEl, this.mineEl, this.pickEl, this.hintEl);
    this.stage.append(this.wrap);
    this.buildPicker();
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
      if (this.G.reveal) this.showReveal(this.G.reveal, false); else this.begin(false);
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
  }

  adopt(G, setup) {
    this.gen++;
    if (this.turns) this.turns.stop();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.G = G; this.setup = setup;
    this.hintEl.hidden = true;
    this.seats = makeSeats(setup, { count: G.players.length, human: 0 });
    this.turns = new Turns(this.seats, { first: G.turn });
    this.friends = setup.mode === 'friend';
    this.view = this.friends ? -1 : 0;
    if (this.revealEl) { this.revealEl.remove(); this.revealEl = null; }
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
    const G = newGame(seats.map(s => ({ name: s.name, kind: s.kind, level: s.level })), { wild: OFFERED.wild, spot: OFFERED.spot });
    this.adopt(G, setup);
    store.del('save:' + ID);
    roll(5);
    sound.progress(0);
    this.begin(true);
  }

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
      const pause = 900 + Math.random() * 700;
      this.turns.think(() => choose(G, G.turn, seat.level), c => { if (gen === this.gen && !this.dead) this.act(c); }, { pause });
      return;
    }
    if (this.friends) {
      this.view = -1;
      this.render(false);
      await handOff({ to: seat.name, text: 'Your dice show when you tap Ready. Keep them to yourself.' });
      if (gen !== this.gen || this.dead) return;
      this.view = G.turn;
      rolled = !G.bid;
    }
    this.render(rolled);
  }

  // A bid, "Liar!" or "Spot on", by whoever's turn it is.
  act(c) {
    const G = this.G;
    if (!G || G.done || G.reveal) return;
    this.hintEl.hidden = true;
    const who = this.seats[G.turn];
    if (c.kind === 'bid') {
      if (!bid(G, c.q, c.f)) { sound.play('invalid'); return; }
      sound.play(who.kind === 'computer' ? 'flip' : 'card');
      this.fresh = true;
      this.begin(false);
      return;
    }
    const R = call(G, c.kind);
    if (!R) { sound.play('invalid'); return; }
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
    return !!G && !G.done && !G.reveal && this.turns.isHuman && this.view === G.turn;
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
    this.pickEl.classList.toggle('p' + Math.max(0, this.view), true);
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

  render(rolled) {
    const G = this.G;
    if (!G) return;
    const seat = this.turns.seat, total = totalDice(G);
    this.shell.status([['Round', fmtNum(G.round)], ['Dice on the table', fmtNum(total)],
      this.friends ? ['Players', String(G.players.length)] : ['Level', LEVEL_NAMES[this.setup.level]]]);
    this.shell.tool('hint', { disabled: !this.myTurn });

    // The other players: a cup each, and how many dice are under it.
    const me = this.view >= 0 ? this.view : this.friends ? G.turn : 0;
    const others = [];
    for (let k = 1; k < G.players.length; k++) others.push((me + k) % G.players.length);
    this.oppsEl.replaceChildren(...others.map(i => {
      const p = G.players[i];
      const cls = `ld-opp p${i}${p.n ? '' : ' out'}${G.bid && G.bid.by === i ? ' said' : ''}${i === G.turn && !G.done ? ' turn' : ''}`;
      return el('div', { class: cls }, el('span', { html: cupSvg() }), p.name, el('small', { text: p.n ? `${p.n} ${p.n === 1 ? 'die' : 'dice'}` : 'Out' }));
    }));

    // The bid on the table.
    const b = G.bid;
    this.bidEl.className = `ld-bid${b ? ' p' + b.by : ''}${this.fresh ? ' new' : ''}`;
    this.fresh = false;
    const whose = seat.kind === 'computer' ? `${seat.name} is thinking…` : this.view < 0 ? turnText(seat) : turnText(seat) + (b ? '' : ': make the first bid');
    if (b) {
      const by = G.players[b.by].name;
      this.bidEl.replaceChildren(
        el('small', { text: isYou(by) ? 'You bid' : `${by} bids` }),
        el('div', { class: 'ld-bid-row', 'aria-label': bidWords(b.q, b.f) }, el('span', { text: String(b.q) }), el('i', { text: '×' }), el('span', { html: dieSvg(b.f) })),
        el('small', { text: `At least ${bidWords(b.q, b.f)} among all ${total} dice${G.wild && b.f !== 1 ? ', counting 1s' : ''}` }),
        el('small', { text: whose }));
    } else {
      this.bidEl.replaceChildren(el('div', { class: 'ld-bid-row none', text: 'No bid yet' }), el('small', { text: whose }));
    }

    // The dice of whoever holds the phone.
    const mine = this.view >= 0 ? G.players[this.view] : null;
    this.mineEl.className = `ld-mine p${me}`;
    const label = !mine ? 'Dice are hidden' : !mine.n ? 'You’re out of dice' : this.friends ? `${mine.name}’s dice` : 'Your dice';
    const dice = mine ? mine.dice : G.players[me].dice.map(() => 0);
    this.mineEl.replaceChildren(label, el('div', { class: 'ld-dice', 'aria-label': mine ? mine.dice.join(', ') : null, html: dice.map(dieSvg).join('') }));
    if (rolled && mine && !reducedMotion()) { void this.mineEl.offsetWidth; this.mineEl.classList.add('rolled'); }
    this.drawPicker();
  }

  // ---------- the cups lift ----------

  showReveal(R, animate) {
    const G = this.G, gen = this.gen;
    this.view = -2;                                   // everyone's dice are public now
    this.shell.tool('hint', { disabled: true });
    this.pickEl.classList.add('off');
    if (this.revealEl) this.revealEl.remove();
    const caller = G.players[R.caller].name, said = R.kind === 'liar' ? '“Liar!”' : '“Spot on”';
    const order = [];
    for (let k = 0; k < G.players.length; k++) { const i = (R.bidder + k) % G.players.length; if (G.players[i].dice.length) order.push(i); }
    const rows = order.map(i => {
      const p = G.players[i];
      const dice = p.dice.map(v => { const d = el('span', { html: dieSvg(v) }).firstChild; d.dataset.hit = counts(G, v, R.f) ? '1' : ''; return d; });
      const n = el('b', { text: '' });
      const row = el('div', { class: `ld-row p${i} wait` }, el('span', { text: p.name }), el('div', { class: 'ld-dice' }, dice), n);
      return { row, dice, n, count: countIn(G, p.dice, R.f) };
    });
    const total = el('p', { class: 'ld-total', 'aria-live': 'polite' });
    const next = el('button', { class: 'ld-next', type: 'button', hidden: true });
    const box = el('div', { class: 'ld-reveal ' }, el('h2', { text: `${caller} called ${said} on ${bidWords(R.q, R.f)}` }), rows.map(r => r.row), total, next,
      OFFERED.reveal === 'counted' ? el('span', { class: 'ld-skip', text: 'Tap to skip the count' }) : null);
    this.revealEl = box;
    this.wrap.append(box);

    let finished = false, rung = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      for (const r of rows) { r.row.classList.remove('wait'); for (const d of r.dice) d.classList.toggle('hit', !!d.dataset.hit); r.n.textContent = String(r.count); }
      total.replaceChildren(...this.verdict(R));
      const ended = G.over || (!this.friends && !G.players[0].n);
      next.textContent = ended ? 'See the result' : 'Next round';
      next.hidden = false;
      sound.progress(1 - totalDice(G) / (G.start * G.players.length));
      if (ended) this.finish(R); else this.save();
    };
    next.addEventListener('click', e => {
      e.stopPropagation();
      if (G.done) { this.endDialog(); return; }
      nextRound(G);
      box.remove(); this.revealEl = null;
      this.view = this.friends ? -1 : 0;
      roll(Math.max(...G.players.map(p => p.n)));
      this.begin(true);
    });
    box.addEventListener('click', () => finish());
    if (animate && OFFERED.reveal === 'once') { this.later(350, () => { sound.play('home', { rank: Math.max(1, Math.min(13, R.actual)) }); finish(); }); return; }
    if (!animate || reducedMotion()) { finish(); return; }
    // Counted out: one cup at a time, each die that counts lit with a bell a step higher.
    let t = 350;
    for (const r of rows) {
      this.later(t, () => { if (!finished) r.row.classList.remove('wait'); });
      t += 260;
      let seen = 0;
      for (const d of r.dice) {
        if (!d.dataset.hit) continue;
        this.later(t, () => { if (finished) return; d.classList.add('hit'); r.n.textContent = String(++seen); sound.play('home', { rank: Math.min(13, ++rung) }); });
        t += 230;
      }
      this.later(t, () => { if (!finished) r.n.textContent = String(r.count); });
      t += 200;
    }
    this.later(t + 150, () => { if (gen === this.gen) finish(); });
  }

  // What the count means, as the parts of a sentence.
  verdict(R) {
    const G = this.G, name = i => G.players[i].name;
    const found = R.actual ? cap(bidWords(R.actual, R.f)) : `No ${R.f}s`;
    const out = R.out.map(i => (isYou(name(i)) ? 'You’re out.' : `${name(i)} is out.`)).join(' ');
    let text;
    if (R.kind === 'liar') text = R.right ? `The bid was too high. ${loses(name(R.bidder))}.` : `The bid was good. ${loses(name(R.caller))}.`;
    else if (!R.right) text = `Not exactly ${bidWords(R.q, R.f)}. ${loses(name(R.caller))}.`;
    else if (G.spot === 'others') text = 'Spot on! Every other player loses a die.';
    else text = R.gained.length ? `Spot on! ${isYou(name(R.caller)) ? 'You win' : name(R.caller) + ' wins'} a die back.` : 'Spot on!';
    return [el('b', { text: found + '.' }), ' ' + text + (out ? ' ' + out : '')];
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
    if (this.revealEl) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = this.revealEl.querySelector('.ld-next'); if (b.hidden) this.revealEl.click(); else b.click(); } return; }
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
