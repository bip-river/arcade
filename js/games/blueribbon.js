// Blue Ribbon: the screen. An original mystery of who, where and what at a county fair.
// The rules, the notebook's reasoning and the computer players are in js/solve/mystery.js,
// which knows nothing of the fair; the names and drawings are in blueribbonart.js.
//
// Jack's choices (2026-12-07): a map you walk, asking only about the place you stand in;
// the county fair, in ink on ivory with one blue; notes that record what you saw and leave
// the working out to you; computer turns played out one at a time (a tap skips ahead);
// every turn makes a sound, the other players' more softly.

import { guideHint } from '../guides/index.js';
import { el, fmtNum, randomSeed, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { loadSetup, askSetup, isNew, makeSeats, turnText, handOff, record, statsGroups, LEVEL_NAMES } from '../core/opponents.js';
import { deal, onMap, ask, solve, nextTurn, answerers, Sheet, chooseAsk, chooseShow, chooseWalk, placeCard, reach, DIST, MAP, MAP_SIZES, STEPS, WHERE, YES, NO, FACTS } from '../solve/mystery.js';
import { CARDS, KINDS, cardName, the, cardSvg, TOKENS } from './blueribbonart.js';

const ID = 'blueribbon';
const OWN = { players: '3', friends: '2' };
const OPTIONS = [
  { key: 'players', label: 'Players at the fair', when: s => s.mode === 'computer', choices: [['3', '3'], ['4', '4']] },
  { key: 'friends', label: 'Friends playing', when: s => s.mode === 'friend', choices: [['2', '2'], ['3', '3'], ['4', '4']] },
];
const LEVEL = { easy: 0, medium: 1, hard: 2 };
// How long each part of a computer player's turn stays on screen, in thousandths of a second.
const PACE = { walk: 800, ask: 1200, answer: 1300, fast: 130 };

const isYou = name => name === 'You';
export const list = cards => { const n = cards.map(the); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// Who plays: against the computer, you and two or three computer players. With friends,
// two to four people, and one computer player to make a third when there are only two.
export function seatsFor(setup) {
  if (setup.mode === 'computer') return makeSeats(setup, { count: setup.players === '4' ? 4 : 3, human: 0 });
  const n = Math.max(2, Math.min(4, Number(setup.friends) || 2));
  const seats = makeSeats(setup, { count: n });
  if (n < 3) seats.push({ index: n, kind: 'computer', name: 'Computer', level: 'medium' });
  return seats;
}

// A past turn in words, for the player `viewer` (-1: what everyone saw).
export function turnWords(ev, names, viewer = -1) {
  const who = i => names[i];
  if (ev.type === 'solve') return `${who(ev.player)} said it was ${list(ev.trio)}. ${ev.right ? 'Right!' : 'Wrong.'}`;
  let s = `${who(ev.asker)} asked about ${list(ev.trio)}.`;
  if (ev.passed.length) s += ` ${ev.passed.map(who).join(' and ')} had none.`;
  if (ev.shower < 0) s += ' Nobody showed a card.';
  else {
    const sees = viewer >= 0 && (viewer === ev.asker || viewer === ev.shower);
    const to = isYou(who(ev.asker)) ? 'you' : who(ev.asker);
    s += ` ${who(ev.shower)} showed ${to} ${sees ? the(ev.card) : 'a card'}.`;
  }
  return s;
}

// One step of reasoning the player has not written down yet, in words. `full` is a notebook
// that works everything out from the same turns; `has(card, owner, value)` says what is
// already in the player's notes.
export function nextStep(full, has, names) {
  const A = full.ANSWER;
  const who = o => (isYou(names[o]) ? 'you' : names[o]);
  for (const f of full.facts) {
    const r = f.why.rule;
    if (r === 'hand' || r === 'table' || r === 'shown' || r === 'passed' || r === 'owned' || f.owner === full.TABLE) continue;
    if (has(f.card, f.owner, f.v)) continue;
    const kind = KINDS[full.catOf[f.card]].toLowerCase(), c = the(f.card);
    let text;
    if (r === 'nowhere-else') text = f.owner === A ? `Every player is crossed off for ${c}. Nobody holds it, so it’s part of the answer.` : `${cap(c)} isn’t part of the answer and nobody else can hold it, so ${who(f.owner)} must.`;
    else if (r === 'full') text = f.owner === A ? `${cap(the(full.known(full.catOf[f.card])))} is the answer for “${kind},” so ${c} isn’t.` : `All ${full.size[f.owner]} of ${names[f.owner]}’s cards are known, and ${c} isn’t one of them.`;
    else if (r === 'last-left') text = f.owner === A ? `Every other “${kind}” card is crossed off, so ${c} is part of the answer.` : `${names[f.owner]} holds ${full.size[f.owner]} cards, and only just enough are left to fill the hand. ${cap(c)} is one of them.`;
    else if (r === 'one-of') {
      const rest = f.why.ev.trio.filter(x => x !== f.card);
      text = `${names[f.owner]} showed ${who(f.why.ev.asker)} a card when asked about ${list(f.why.ev.trio)}. ${names[f.owner]} doesn’t hold ${the(rest[0])} or ${the(rest[1])}, so it was ${c}.`;
    } else text = `A wrong answer named ${c} with two cards that are right, so ${c} is not part of the answer.`;
    return { card: f.card, owner: f.owner, v: f.v, text };
  }
  return null;
}

export default class BlueRibbon {
  constructor(ctx) {
    this.ctx = ctx; this.shell = ctx.shell; this.stage = ctx.stage;
    this.G = null; this.setup = null; this.seats = null;
    this.view = -1;                 // whose cards and notes are showing; -1 while the phone changes hands
    this.phase = 'wait';            // 'turn' your move, 'after' you have asked, 'busy' someone else's turn, 'over'
    this.gen = 0; this.timers = new Set(); this.dead = false; this.fast = false; this.skip = null;

    this.playersEl = el('div', { class: 'br-players' });
    this.mapEl = el('div', { class: 'br-map' });
    this.sayEl = el('p', { class: 'br-say', role: 'status', 'aria-live': 'polite' });
    this.skipEl = el('small', { class: 'br-skip', text: 'Tap to skip ahead', hidden: true });
    this.askEl = el('button', { class: 'br-act primary', type: 'button' });
    this.solveEl = el('button', { class: 'br-act', type: 'button', text: 'Solve' });
    this.endEl = el('button', { class: 'br-act primary', type: 'button', text: 'End turn', hidden: true });
    this.handEl = el('div', { class: 'br-hand' });
    this.overEl = el('div', { class: 'br-over', hidden: true });
    this.askEl.addEventListener('click', () => { if (this.phase === 'turn') this.pickCards('ask'); });
    this.solveEl.addEventListener('click', () => { if (this.phase === 'turn' || this.phase === 'after') this.pickCards('solve'); });
    this.endEl.addEventListener('click', () => { if (this.phase === 'after') this.endTurn(); });
    const talk = el('div', { class: 'br-talk' }, this.sayEl, this.skipEl);
    this.wrap = el('div', { class: 'br' }, this.playersEl, this.mapEl, talk,
      el('div', { class: 'br-acts' }, this.askEl, this.solveEl, this.endEl), this.handEl, this.overEl);
    this.wrap.addEventListener('click', e => { if (this.phase === 'busy' && !e.target.closest('.br-over')) { this.fast = true; if (this.skip) this.skip(); } });
    this.stage.append(this.wrap);
  }

  get rules() {
    return 'Goal: Work out who took the prize pie, where from, and what they carried it off in.\n' +
      'Cards: One “who,” one “where” and one “carried in” card are set aside as the answer. The rest are dealt out. A card in anyone’s hand can’t be the answer.\n' +
      `Your turn: Walk up to ${STEPS} paths on the map, or stay. Then ask about the place you’re standing in, with any person and any carrier.\n` +
      'The reply: Going around from you, the first player who holds one of your three cards shows you one. Everyone sees who had none and who showed a card. Only you see the card.\n' +
      'Notes: Your notes fill in what you see: a check for a card someone holds, a cross for one they don’t, a ? for “one of these.” Tap a square or a name to add marks of your own.\n' +
      'Solve: Name all three when you’re sure. Right wins. Wrong, and you’re out.\n\n' +
      'Hint explains one thing you can work out from what you’ve seen, and marks it in your notes.';
  }

  // ---------- starting and stopping ----------

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'notes', label: 'Notes', onTap: () => this.showNotes() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'past', label: 'Past turns', onTap: () => this.showPast() },
    ]);
    const saved = store.get('save:' + ID);
    if (saved && saved.G && Array.isArray(saved.G.hands) && saved.setup && !saved.G.done) {
      this.adopt(saved.G, saved.setup);
      if (this.G.asked && this.seats[this.G.turn].kind === 'computer') this.endTurn(); else this.begin();
    } else {
      const first = isNew(ID);
      this.newGame(loadSetup(ID, OWN));
      if (first) this.ask();
    }
  }

  destroy() {
    this.dead = true; this.gen++;
    for (const t of this.timers) clearTimeout(t);
    this.closeSheet();
    this.save();
    this.wrap.remove();
  }
  pause() { this.save(); }
  save() { if (this.G && !this.G.done) store.set('save:' + ID, { G: this.G, setup: this.setup }); }

  // A pause that a tap can cut short. Resolves false when the game has moved on meanwhile.
  wait(ms) {
    const gen = this.gen;
    return new Promise(res => {
      const done = () => { clearTimeout(t); this.timers.delete(t); this.skip = null; res(gen === this.gen && !this.dead); };
      const t = setTimeout(done, this.fast || reducedMotion() ? Math.min(ms, PACE.fast) : ms);
      this.timers.add(t); this.skip = done;
    });
  }
  stale(gen) { return gen !== this.gen || this.dead; }

  adopt(G, setup) {
    this.gen++;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear(); this.skip = null; this.fast = false;
    this.closeSheet();
    this.overEl.hidden = true;
    this.G = G; this.setup = setup;
    this.seats = seatsFor(setup);
    this.names = this.seats.map(s => s.name);
    this.humans = this.seats.filter(s => s.kind === 'human').map(s => s.index);
    this.passing = this.humans.length > 1;
    this.view = this.passing ? -1 : 0;
    G.marks = G.marks || {};
    // Every player's notebook, rebuilt from the turns so far.
    this.notes = []; this.full = []; this.minds = [];
    for (const s of this.seats) {
      if (s.kind === 'human') { this.notes[s.index] = new Sheet(G, s.index, FACTS); this.full[s.index] = new Sheet(G, s.index, 2); G.marks[s.index] = G.marks[s.index] || { cells: {}, rows: {} }; }
      else this.minds[s.index] = new Sheet(G, s.index, LEVEL[s.level]);
    }
    for (const ev of G.log) if (ev.type !== 'walk') this.tell(ev, false);
    this.buildMap();
  }

  // Everyone takes in a turn.
  tell(ev) {
    for (const group of [this.notes, this.full, this.minds]) for (const s of group) if (s) s.see(ev);
  }

  ask() { askSetup({ id: ID, setup: this.setup || loadSetup(ID, OWN), options: OPTIONS, onStart: s => this.newGame(s) }); }
  askNew() {
    const G = this.G;
    if (G && !G.done && G.log.length) {
      this.shell.dialog({ title: 'Start a new game?', text: 'You’ll lose this game.', center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.ask() }] });
    } else this.ask();
  }

  newGame(setup) {
    const seats = seatsFor(setup);
    const G = onMap(deal(randomSeed(), { players: seats.length, sizes: MAP_SIZES }));
    G.turn = Math.floor(Math.random() * seats.length);
    G.origin = G.at[G.turn]; G.asked = false; G.done = false;
    this.adopt(G, setup);
    store.del('save:' + ID);
    sound.play('deal');
    sound.progress(0);
    this.begin();
  }

  // ---------- turns ----------

  async begin() {
    const G = this.G, gen = this.gen, p = G.turn, seat = this.seats[p];
    this.save();
    if (seat.kind === 'computer') { this.phase = 'busy'; this.render(); this.computerTurn(p); return; }
    this.fast = false;
    if (this.passing && this.view !== p) {
      this.phase = 'wait'; this.view = -1;
      this.say(turnText(seat));
      this.render();
      await handOff({ to: seat.name, text: 'Your cards and notes show when you tap Ready. Keep them to yourself.' });
      if (this.stale(gen)) return;
      this.view = p;
    }
    this.phase = G.asked ? 'after' : 'turn';
    this.say(G.asked ? 'You’ve asked. Solve it or end your turn.' : `${turnText(seat)}. Walk up to ${STEPS} paths or stay, then ask.`);
    this.render();
  }

  endTurn() {
    const G = this.G;
    if (!G || G.done) return;
    G.asked = false;
    if (nextTurn(G) < 0) { this.finish(-1); return; }
    G.origin = G.at[G.turn];
    if (this.passing) this.view = -1;
    this.begin();
  }

  // A place on the map is tapped: walk there, if it is your turn and near enough.
  walkTo(place) {
    const G = this.G;
    if (this.phase !== 'turn' || DIST[G.origin][place] > STEPS) { if (this.phase === 'turn') sound.play('invalid'); return; }
    if (G.at[G.turn] === place) return;
    G.at[G.turn] = place;
    sound.play('select');
    this.say(place === G.origin ? `You’re back at ${the(placeCard(G, place))}.` : `You walked to ${the(placeCard(G, place))}. Ask, or walk somewhere else.`);
    this.render();
    this.save();
  }

  // Put the walk of this turn on the record, once the player commits by asking.
  commitWalk(p) {
    const G = this.G;
    if (G.at[p] !== G.origin) G.log.push({ type: 'walk', player: p, from: G.origin, to: G.at[p] });
    G.origin = G.at[p];
  }

  async computerTurn(p) {
    const G = this.G, gen = this.gen, mind = this.minds[p], name = this.names[p];
    if (mind.solved()) {
      this.say(`${name} is ready to solve it.`);
      if (!await this.wait(PACE.ask)) return;
      const ev = solve(G, p, mind.solution());
      this.tell(ev);
      this.finish(ev.right ? p : -1, ev);
      return;
    }
    const to = chooseWalk(mind, G);
    const moved = to !== G.at[p];
    G.at[p] = to; this.commitWalk(p);
    this.say(moved ? `${name} walked to ${the(placeCard(G, to))}.` : `${name} stayed at ${the(placeCard(G, to))}.`);
    if (moved) sound.play('flip');
    this.render();
    if (!await this.wait(PACE.walk)) return;
    const trio = chooseAsk(mind, Math.random, placeCard(G, to));
    this.say(`${name} asked about ${list(trio)}.`);
    if (!await this.wait(PACE.ask)) return;
    const ev = await this.resolve(p, trio);
    if (!ev || this.stale(gen)) return;
    sound.play('flip');
    this.say(turnWords(ev, this.names, this.passing ? -1 : 0).replace(/^.*? asked about .*?\. /, ''));
    this.render();
    if (!await this.wait(PACE.answer)) return;
    this.endTurn();
  }

  // Find who answers a question, let a person choose which card to show, and record it.
  async resolve(p, trio) {
    const G = this.G, gen = this.gen, a = answerers(G, p, trio);
    let card = null;
    if (a.shower >= 0) {
      const sh = this.seats[a.shower];
      if (sh.kind === 'computer') card = chooseShow(this.minds[a.shower], p, a.can);
      else if (a.can.length === 1) card = a.can[0];
      else {
        if (this.passing && this.view !== a.shower) {
          this.view = -1; this.render();
          await handOff({ to: sh.name, text: `${this.names[p]} asked about ${list(trio)}. You hold more than one of them. Choose which to show.` });
          if (this.stale(gen)) return null;
          this.view = a.shower; this.render();
        }
        card = await this.pickShow(p, trio, a.can);
        if (this.stale(gen)) return null;
        if (this.passing) { this.view = -1; this.render(); }
      }
    }
    const ev = ask(G, p, trio, card);
    G.asked = true;
    this.tell(ev);
    this.save();
    return ev;
  }

  // A person asks.
  async humanAsk(trio) {
    const G = this.G, gen = this.gen, p = G.turn;
    this.phase = 'wait';
    this.commitWalk(p);
    sound.play('card');
    this.say(`${this.names[p]} asked about ${list(trio)}.`);
    this.render();
    const ev = await this.resolve(p, trio);
    if (!ev || this.stale(gen)) return;
    if (this.passing && this.view !== p) {
      this.view = -1; this.render();
      await handOff({ to: this.names[p], text: ev.shower >= 0 ? `${this.names[ev.shower]} has a card to show you.` : 'Nobody had a card to show.' });
      if (this.stale(gen)) return;
      this.view = p;
    }
    this.phase = 'after';
    this.say(turnWords(ev, this.names, p));
    this.render();
    const seen = this.notes[p].facts.filter(f => f.why.rule === 'shown').length;
    if (ev.shower >= 0) sound.play('home', { rank: Math.min(13, seen) });
    sound.progress(1 - this.notes[p].blanks() / (G.count * G.players));
    const next = await this.showResult(ev);
    if (this.stale(gen)) return;
    if (next === 'solve') this.pickCards('solve'); else this.endTurn();
  }

  humanSolve(trio) {
    const G = this.G, p = G.turn;
    this.commitWalk(p);
    const ev = solve(G, p, trio);
    this.tell(ev);
    if (ev.right) { this.finish(p, ev); return; }
    // Wrong: out. Alone against the computer that ends the game; with friends it goes on.
    const left = this.humans.filter(h => !G.out[h]);
    if (!left.length || G.over) { this.finish(-1, ev); return; }
    sound.play('over');
    this.shell.dialog({ title: `${this.names[p]} is out`, text: `It wasn’t ${list(trio)}. ${this.names[p]} still shows cards when asked.`, center: true,
      actions: [{ label: 'Go on', primary: true, onTap: () => this.endTurn() }] });
  }

  // ---------- the overlay on the table: a card shown to you, or one for you to show ----------

  cardEl(c, cls = '') {
    return el('div', { class: 'br-card ' + cls + (cardName(c).length > 10 && !cardName(c).includes(' ') ? ' long' : '') }, el('small', { text: KINDS[this.G.catOf[c]] }), el('span', { html: cardSvg(c) }), el('b', { text: cardName(c) }));
  }

  showResult(ev) {
    return new Promise(res => {
      const done = how => { this.overEl.hidden = true; res(how); };
      const btn = (text, how, primary) => { const b = el('button', { class: 'br-act' + (primary ? ' primary' : ''), type: 'button', text }); b.addEventListener('click', () => done(how)); return b; };
      const parts = [];
      if (ev.shower >= 0) {
        parts.push(el('p', { class: 'br-lead', text: `${this.names[ev.shower]} showed you` }), this.cardEl(ev.card, 'big turn'),
          el('p', { text: `${cap(the(ev.card))} is not part of the answer. It’s in your notes.` }));
      } else parts.push(el('p', { class: 'br-lead', text: 'Nobody showed a card' }), el('p', { text: `No other player holds ${list(ev.trio).replace(/ and /, ' or ')}.` }));
      parts.push(el('div', { class: 'br-acts' }, btn('Solve now', 'solve'), btn('Done', 'done', true)));
      this.overEl.replaceChildren(...parts);
      this.overEl.hidden = false;
    });
  }

  pickShow(asker, trio, can) {
    return new Promise(res => {
      sound.play('draw');
      const cards = can.map(c => {
        const b = el('button', { class: 'br-pick', type: 'button', 'aria-label': `Show ${the(c)}` }, this.cardEl(c, 'big'));
        b.addEventListener('click', () => { this.overEl.hidden = true; sound.play('card'); res(c); });
        return b;
      });
      this.overEl.replaceChildren(
        el('p', { class: 'br-lead', text: `${this.names[asker]} asked about ${list(trio)}` }),
        el('p', { text: 'You hold more than one of them. Tap the card to show. Only the asker sees it.' }),
        el('div', { class: 'br-picks' }, cards));
      this.overEl.hidden = false;
    });
  }

  // ---------- the sheets: asking, solving, notes ----------

  closeSheet() { if (this.sheetEl) { this.sheetEl.remove(); this.sheetEl = null; } }
  openSheet(title, body, cls = '') {
    this.closeSheet();
    const scrim = el('div', { class: 'scrim' });
    const box = el('div', { class: 'sheet br-sheet ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('h2', { class: 'sheet-title', text: title }), body);
    scrim.addEventListener('click', e => { if (e.target === scrim) this.closeSheet(); });
    scrim.onKey = e => { if (e.key === 'Escape') this.closeSheet(); };
    scrim.append(box);
    this.sheetEl = scrim;
    document.getElementById('overlay').append(scrim);
    return box;
  }

  // What the notes of the player holding the phone say about a card and an owner:
  // the app's own entries first, then the player's marks.
  has(p, card, owner, v) {
    const n = this.notes[p], m = this.G.marks[p];
    if (n.get(card, owner) === v) return true;
    const rowYes = () => { for (let o = 0; o < n.owners; o++) if (o !== n.ANSWER && (n.get(card, o) === YES || m.cells[card + ':' + o] === YES)) return true; return false; };
    if (owner === n.ANSWER) return v === YES ? m.rows[card] === YES : m.rows[card] === NO || rowYes();
    if (m.cells[card + ':' + owner] === v) return true;
    return v === NO && (m.rows[card] === YES || [...Array(n.owners).keys()].some(o => o !== owner && o !== n.ANSWER && (n.get(card, o) === YES || m.cells[card + ':' + o] === YES)));
  }
  // Crossed off as a possible answer, or starred as the answer, in the notes showing.
  ruledOut(c) { return this.view >= 0 && this.has(this.view, c, this.notes[this.view].ANSWER, NO); }
  starred(c) { return this.view >= 0 && this.G.marks[this.view].rows[c] === YES; }

  pickCards(mode) {
    const G = this.G, p = G.turn, here = placeCard(G, G.at[p]);
    const chosen = [-1, mode === 'ask' ? here : -1, -1];
    const go = el('button', { class: 'btn primary br-go', type: 'button', text: mode === 'ask' ? 'Ask' : 'Solve it' });
    const groups = [];
    const draw = () => {
      for (const g of groups) for (const b of g.children) b.setAttribute('aria-pressed', String(chosen[+b.dataset.kind] === +b.dataset.card));
      go.disabled = chosen.includes(-1);
    };
    const body = el('div');
    for (let k = 0; k < 3; k++) {
      if (mode === 'ask' && k === WHERE) continue;
      const grid = el('div', { class: 'br-opts', role: 'group', 'aria-label': KINDS[k] });
      for (const c of G.cats[k]) {
        const b = el('button', { class: 'br-opt' + (cardName(c).length > 10 && !cardName(c).includes(' ') ? ' long' : '') + (this.ruledOut(c) ? ' no' : '') + (this.starred(c) ? ' star' : ''), type: 'button' }, el('span', { html: cardSvg(c, 30) }), cardName(c));
        b.dataset.card = c; b.dataset.kind = k;
        b.addEventListener('click', () => { chosen[k] = c; sound.play('select'); draw(); });
        grid.append(b);
      }
      groups.push(grid);
      body.append(el('p', { class: 'opp-label', text: KINDS[k] }), grid);
    }
    body.append(el('p', { class: 'br-fine', text: mode === 'ask' ? 'Names crossed out are ones your notes rule out. You can still ask about them.' : 'Wrong, and you’re out of the game.' }), go);
    go.addEventListener('click', () => {
      if (chosen.includes(-1)) return;
      this.closeSheet();
      if (mode === 'ask') this.humanAsk(chosen.slice()); else this.humanSolve(chosen.slice());
    });
    this.openSheet(mode === 'ask' ? `Ask about ${the(here)}` : 'Solve it: who, where and what?', body);
    draw();
  }

  showNotes() {
    const G = this.G, p = this.view;
    if (p < 0) return;
    const n = this.notes[p], m = G.marks[p];
    const cols = this.seats.map(s => s.index);
    const short = i => (i === p ? (this.passing ? 'Me' : 'You') : this.names[i].replace('Computer', 'C').replace('Player', 'P').replace(' ', ''));
    const table = el('div', { class: 'br-notes', style: `--cols:${cols.length}` });
    const fill = () => {
      table.replaceChildren(el('span'), ...cols.map(i => el('span', { class: 'br-col' }, el('i', { style: `background:${TOKENS[i]}` }), short(i))));
      for (let k = 0; k < 3; k++) {
        table.append(el('p', { class: 'br-kind', text: KINDS[k] }));
        for (const c of G.cats[k]) {
          const spare = n.get(c, n.TABLE) === YES;
          const row = m.rows[c] || 0;
          const out = this.has(p, c, n.ANSWER, NO);
          const name = el('button', { class: 'br-row' + (row === YES ? ' star' : out ? ' no' : ''), type: 'button', text: cardName(c) + (spare ? ' (face up)' : ''), 'aria-label': `${cardName(c)}: ${row === YES ? 'marked as the answer' : out ? 'crossed off' : 'open'}` });
          name.addEventListener('click', () => { const next = row === 0 ? NO : row === NO ? YES : 0; if (next) m.rows[c] = next; else delete m.rows[c]; sound.play('select'); this.save(); fill(); });
          table.append(name);
          for (const o of cols) {
            const fact = n.get(c, o), key = c + ':' + o, mine = m.cells[key] || 0;
            const v = fact || mine;
            const text = v === YES ? '✓' : v === NO ? '×' : n.maybe(c, o) ? '?' : '';
            const cell = el('button', { class: 'br-cell' + (fact ? ' fact' : mine ? ' mine' : '') + (v === YES ? ' yes' : ''), type: 'button', text, disabled: !!fact, 'aria-label': `${cardName(c)}, ${this.names[o]}: ${v === YES ? 'holds it' : v === NO ? 'does not hold it' : text ? 'maybe' : 'not known'}` });
            cell.addEventListener('click', () => { const next = mine === 0 ? NO : mine === NO ? YES : 0; if (next) m.cells[key] = next; else delete m.cells[key]; sound.play('select'); this.save(); fill(); });
            table.append(cell);
          }
        }
      }
    };
    fill();
    const close = el('button', { class: 'btn primary br-go', type: 'button', text: 'Close' });
    close.addEventListener('click', () => this.closeSheet());
    this.openSheet(this.passing ? `${this.names[p]}’s notes` : 'Your notes', el('div', {}, table,
      el('p', { class: 'br-fine', text: '✓ holds it. × doesn’t. ? showed one of these. Tap a square or a name to add your own marks in blue.' }), close), 'notes');
  }

  showPast() {
    const G = this.G, turns = G.log.filter(e => e.type !== 'walk');
    const viewer = this.view;
    const lines = turns.map((e, i) => `${i + 1}. ${turnWords(e, this.names, viewer)}`).reverse();
    const spare = G.spare.length ? `Face up for everyone: ${list(G.spare)}.\n\n` : '';
    this.shell.dialog({ title: 'Past turns', text: spare + (lines.length ? lines.slice(0, 40).join('\n') : 'No turns yet.') + (lines.length ? '\n ' : ''), actions: [{ label: 'Close', primary: true }] });
  }

  showHint() {
    const G = this.G, p = this.view;
    if (p < 0 || !(this.phase === 'turn' || this.phase === 'after')) return;
    const full = this.full[p], m = G.marks[p];
    const step = nextStep(full, (c, o, v) => this.has(p, c, o, v), this.names);
    sound.play('select');
    let text;
    if (step) {
      if (step.owner === full.ANSWER) m.rows[step.card] = step.v; else m.cells[step.card + ':' + step.owner] = step.v;
      this.save();
      text = step.text + '\n\nIt’s marked in your notes.';
    } else if (full.solved()) text = `Your notes hold the whole answer: ${list(full.solution())}. Tap Solve.`;
    else {
      const to = chooseWalk(full, { ...G, at: G.at.map((a, i) => (i === p ? G.origin : a)) });
      const trio = chooseAsk(full, Math.random, placeCard(G, to));
      text = `Nothing more follows from what you’ve seen. ${this.phase === 'turn' ? `Try ${the(placeCard(G, to))}, and ask about ${the(trio[0])} and ${the(trio[2])}.` : 'End your turn and watch what the others ask.'}`;
    }
    this.shell.dialog({ title: 'Hint', text, actions: [{ label: 'Notes', onTap: () => this.showNotes() }, { label: 'Close', primary: true }] });
  }

  // ---------- drawing ----------

  say(text) { this.sayEl.textContent = text; }

  buildMap() {
    const G = this.G;
    // Three columns; the middle one sits a little lower, so the paths read as paths.
    const X = [1, 34.5, 68], Y = [0, 34.5, 69], W = 31, H = 25;
    this.spot = Array.from({ length: MAP.places }, (_, i) => { const col = i % 3, row = Math.floor(i / 3); return { x: X[col], y: Y[row] + (col === 1 ? 6 : 0), w: W, h: H }; });
    const lines = MAP.links.map(([a, b]) => { const A = this.spot[a], B = this.spot[b]; return `M${A.x + W / 2} ${A.y + H / 2}L${B.x + W / 2} ${B.y + H / 2}`; }).join('');
    this.tiles = this.spot.map((s, i) => {
      const c = placeCard(G, i);
      const b = el('button', { class: 'br-place', type: 'button', style: `left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${s.h}%` }, el('span', { html: cardSvg(c, 30) }), el('b', { text: cardName(c) }));
      b.addEventListener('click', () => this.walkTo(i));
      return b;
    });
    this.tokens = this.seats.map(s => el('i', { class: 'br-token', style: `background:${TOKENS[s.index]}`, text: isYou(s.name) ? 'You' : s.name.replace(/[a-z ]/g, '') }));
    this.mapEl.replaceChildren(el('span', { html: `<svg class="br-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${lines}"/></svg>` }).firstChild, ...this.tiles, ...this.tokens);
  }

  render() {
    const G = this.G;
    if (!G) return;
    const turn = G.turn, mine = this.phase === 'turn', seat = this.seats[turn];
    const asks = G.log.filter(e => e.type === 'ask').length;
    this.shell.status([['Turn', fmtNum(asks + 1)], this.setup.mode === 'computer' ? ['Level', LEVEL_NAMES[this.setup.level]] : ['Players', String(G.players)]]);
    const seeing = this.view >= 0 && (this.phase === 'turn' || this.phase === 'after');
    this.shell.tool('hint', { disabled: !seeing });
    this.shell.tool('notes', { disabled: this.view < 0 });

    this.playersEl.classList.toggle('four', this.seats.length > 3);
    this.playersEl.replaceChildren(...this.seats.map(s => el('div', { class: 'br-player' + (s.index === turn && !G.done ? ' turn' : '') + (G.out[s.index] ? ' out' : '') },
      el('i', { style: `background:${TOKENS[s.index]}` }), el('b', { text: s.name }), el('small', { text: G.out[s.index] ? 'Out' : `${G.hands[s.index].length} cards` }))));

    // The map: where everyone stands, and where you can walk.
    const can = mine ? reach(G.origin) : [];
    this.tiles.forEach((b, i) => {
      b.classList.toggle('can', can.includes(i));
      b.classList.toggle('here', G.at[turn] === i && !G.done);
      b.classList.toggle('no', this.ruledOut(placeCard(G, i)));
      b.disabled = !mine;
    });
    const at = new Map();
    this.tokens.forEach((t, i) => {
      const pl = G.at[i], n = G.at.filter(a => a === pl).length, k = at.get(pl) || 0;
      at.set(pl, k + 1);
      const s = this.spot[pl];
      t.style.left = `${s.x + s.w / 2 + (k - (n - 1) / 2) * 7.4}%`;
      t.style.top = `${s.y + s.h - 4.6}%`;
      t.classList.toggle('turn', i === turn && !G.done);
      t.classList.toggle('out', !!G.out[i]);
    });

    this.skipEl.hidden = this.phase !== 'busy' || this.fast;
    const here = placeCard(G, G.at[turn]);
    this.askEl.textContent = `Ask about ${the(here)}`;
    this.askEl.hidden = this.phase === 'after';
    this.askEl.disabled = !mine;
    this.solveEl.disabled = !(mine || this.phase === 'after');
    this.endEl.hidden = this.phase !== 'after';

    const hand = this.view >= 0 ? G.hands[this.view] : null;
    const label = el('small', { text: !hand ? 'Cards are hidden' : this.passing ? `${this.names[this.view]}’s cards` : 'Your cards' });
    this.handEl.replaceChildren(label, el('div', { class: 'br-cards' }, hand ? hand.map(c => this.cardEl(c)) : G.hands[seat.kind === 'human' ? turn : this.humans[0]].map(() => el('div', { class: 'br-card back' }))));
  }

  // ---------- the end ----------

  finish(winner, ev) {
    const G = this.G;
    if (G.done) return;
    G.done = true; G.winner = winner;
    this.phase = 'over';
    store.del('save:' + ID);
    const answer = `${cap(the(G.answer[0]))} took the pie from ${the(G.answer[1])} in ${the(G.answer[2])}.`;
    let end;
    if (this.passing) {
      const st = store.get(ID + ':friends', { played: 0, wins: [0, 0, 0, 0], none: 0 });
      st.played++;
      if (winner >= 0 && this.seats[winner].kind === 'human') st.wins[winner]++; else st.none = (st.none || 0) + 1;
      store.set(ID + ':friends', st);
      end = { result: winner >= 0 && this.seats[winner].kind === 'human' ? 'won' : 'lost', title: winner >= 0 ? `${this.names[winner]} solved it${this.seats[winner].kind === 'human' ? '!' : ''}` : 'Nobody solved it' };
    } else {
      end = winner === 0 ? { result: 'won', title: 'You solved it!' } : winner > 0 ? { result: 'lost', title: `${this.names[winner]} solved it` } : { result: 'lost', title: 'Wrong answer' };
      end.record = record(ID, this.setup, end.result);
    }
    end.text = (ev && !ev.right ? `It wasn’t ${list(ev.trio)}. ` : '') + answer;
    this.end = end;
    this.view = this.passing ? -1 : 0;
    this.say(answer);
    this.render();
    if (end.result === 'won') sound.play('home', { rank: 6 });
    sound.play(end.result === 'won' ? 'win' : 'over', { delay: 0.3 });
    sound.progress(1);
    const gen = this.gen;
    const t = setTimeout(() => { this.timers.delete(t); if (!this.stale(gen)) this.endDialog(); }, 700);
    this.timers.add(t);
  }

  endDialog() {
    const G = this.G, e = this.end;
    if (!e) return;
    const rows = [['Turns', fmtNum(G.log.filter(x => x.type === 'ask').length)]];
    if (e.record) {
      const s = e.record.stats, lvl = LEVEL_NAMES[this.setup.level];
      rows.push([`Won on ${lvl}`, `${fmtNum(s.won)} of ${fmtNum(s.played)}`]);
      if (e.result === 'won') rows.push(['Wins in a row', fmtNum(s.streak)]);
    }
    this.shell.dialog({
      title: e.title, text: e.text + (e.record && e.record.newBestStreak ? '\nNew best streak!' : ''), center: true, rows,
      actions: [{ label: 'Change players', onTap: () => this.ask() }, { label: 'New game', primary: true, onTap: () => this.newGame(this.setup) }],
    });
  }

  // ---------- menu, keys ----------

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Blue Ribbon', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  showStats() {
    const groups = statsGroups(ID, { ties: false, modes: ['computer'] });
    const st = store.get(ID + ':friends', { played: 0, wins: [0, 0, 0, 0], none: 0 });
    groups.push({ name: 'With friends', rows: [['Games', fmtNum(st.played)], ...st.wins.map((n, i) => [`Player ${i + 1} solved it`, fmtNum(n)])] });
    this.shell.dialog({ title: 'Statistics', groups, actions: [{ label: 'Close', primary: true }] });
  }

  onKey(e) {
    if (e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 'o') this.showNotes();
    else if (k === 'a') this.askEl.click();
    else if (k === 's') this.solveEl.click();
    else if (e.key === 'Enter' && this.phase === 'after') { e.preventDefault(); this.endEl.click(); }
    else if (e.key === ' ' && this.phase === 'busy') { e.preventDefault(); this.fast = true; if (this.skip) this.skip(); }
  }
}
