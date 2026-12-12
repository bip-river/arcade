// Hearts: the screen. The rules and the computer players are in heartsrules.js.
//
// You sit at a table with three people: Ada on your left, Finn across, Mara on your right
// (the Liar's Dice regulars). Their faces change only with what everyone can see: whose
// turn it is, who just took the queen of spades or a pile of hearts. Your cards fan out at
// the bottom. Tap a card to lift it and tap it again, or drag it up, to play it.
//
// First version (2026-12-11), built on the options page's recommendations while Jack
// answers it: table with people, standard passing, the shooter of the moon chooses, game
// to 100 / 50 / one hand, three computer players only. OFFERED holds the house rules.

import { guideHint } from '../guides/index.js';
import { el, fmtNum, clamp, randomSeed, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { makeCardEl } from '../core/cards.js';
import { setupLabel, loadSetup, askSetup, isNew, makeSeats, Turns, record, statsGroups } from '../core/opponents.js';
import {
  newMatch, deal, legal, play, choosePass, pickPass, chooseCard, applyMoon, bestMoon, moonAdds, hint, progress, valid,
  passWay, passTo, handPoints, nameOf, suitOf, isPoint, QUEEN, HEARTS, LEVELS,
} from './heartsrules.js';
import { faceSvg, PEOPLE } from './liarsdiceart.js';

const ID = 'hearts';
export const OFFERED = { moon: 'choose', pass: 'rotate', jd: false, first: true, lead: true };
export const PACE = { think: 700, keep: 900 };   // ms: a computer's pause; a finished trick stays
const OWN = { length: 100 };
const OPTIONS = [{ key: 'length', label: 'Play', choices: [[100, 'To 100'], [50, 'To 50'], [0, 'One hand']] }];
const SIDE = ['me', 'l', 'c', 'r'];
const WAY_WORDS = { left: 'left', right: 'right', across: 'across' };

export default class Hearts {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.G = null;
    this.dead = false;
    this.lift = null;          // the card lifted, ready to play
    this.chosen = [];          // cards picked to pass
    this.shown = [];           // the trick on the table: [{ p, c, node }]
    this.busy = false;         // a trick is being gathered
    this.mood = [null, 'calm', 'calm', 'calm'];
    this.timers = new Set();
    this.pace = { ...PACE };   // a browser check may speed it up

    this.root = el('div', { class: 'ht' });
    this.room = el('div', { class: 'ht-room' }, el('div', { class: 'ht-top' }));
    this.seatEls = [null, 1, 2, 3].map(i => {
      if (i == null) return null;
      const s = el('div', { class: 'ht-seat s-' + SIDE[i] });
      s.append(el('div', { class: 'ht-who' }), el('div', { class: 'ht-plate' }));
      this.room.append(s);
      return s;
    });
    this.msgEl = el('p', { class: 'ht-msg', 'aria-live': 'polite' });
    this.room.append(this.msgEl);
    this.hintEl = el('p', { class: 'ht-hint', hidden: true });
    this.hintEl.addEventListener('click', () => { this.hintEl.hidden = true; });
    this.room.append(this.hintEl);
    this.mePlate = el('div', { class: 'ht-plate me' });
    this.actEl = el('button', { class: 'ht-act', type: 'button', hidden: true });
    this.actEl.addEventListener('click', () => this.act());
    this.handEl = el('div', { class: 'ht-hand' });
    this.layer = el('div', { class: 'ht-layer' });
    this.root.append(this.room, el('div', { class: 'ht-foot' }, this.mePlate, this.actEl), this.handEl, this.layer);
    this.stage.append(this.root);

    this.handEl.addEventListener('pointerdown', e => this.down(e));
    this.handEl.addEventListener('pointerup', e => this.up(e));
    this.handEl.addEventListener('pointercancel', () => { this.drag = null; });
    this.handEl.addEventListener('click', e => {
      // keyboard and screen readers: a click with no pointer before it
      const b = e.target.closest ? e.target.closest('.ht-c') : null;
      if (b && !this.pointered) this.tapCard(+b.dataset.c);
      this.pointered = false;
    });
    this.ro = new ResizeObserver(() => { if (this.G) { this.size(); this.render(); this.placeShown(false); } });
    this.ro.observe(this.stage);
  }

  get rules() {
    const t = this.G ? this.G.opts.target : 100;
    return 'Goal: Take as few points as you can. ' + (t ? `When someone reaches ${t}, the lowest score wins.` : 'After one hand, the lowest score wins.') +
      '\nPoints: Every heart is 1 point. The queen of spades is 13.' +
      '\nPass: Before each hand, pass three cards: left, then right, then across, then keep your cards. Then round again.' +
      '\nPlay: The 2 of clubs starts. Follow the suit that was led if you can. If you can’t, play anything. The highest card of the suit led takes the trick and leads next.' +
      '\nHearts: You can’t lead a heart until one has been played. No points on the first trick.' +
      '\nShoot the moon: Take every heart and the queen and you choose: take 26 off your score, or add 26 to everyone else’s.' +
      '\nCards: Tap a card to lift it. Tap it again, or drag it up, to play it.' +
      '\n\nHint shows a good card and says why. It sees only what you can see.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const first = isNew(ID);
    this.setup = this.tidy(loadSetup(ID, OWN));
    const saved = store.get('save:' + ID);
    if (saved && valid(saved.G) && saved.G.won == null && saved.setup) {
      this.setup = this.tidy(saved.setup);
      this.adopt(saved.G);
      this.advance(true);
    } else {
      this.newGame(this.setup, true);
      if (first) this.askNew(true);
    }
  }
  tidy(s) { if (![100, 50, 0].includes(+s.length)) s.length = 100; s.length = +s.length; s.mode = 'computer'; return s; }

  destroy() {
    this.dead = true;
    if (this.turns) this.turns.stop();
    for (const t of this.timers) clearTimeout(t);
    this.ro.disconnect();
    this.save();
    this.root.remove();
  }
  pause() { this.save(); }
  save() {
    const G = this.G;
    if (!G) return;
    if (G.won != null) store.del('save:' + ID);
    else store.set('save:' + ID, { G, setup: this.setup });
  }
  later(ms, f) { const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) f(); }, ms); this.timers.add(t); return t; }

  askNew(firstTime = false) {
    const G = this.G;
    const open = () => askSetup({ id: ID, setup: this.setup, modes: ['computer'], options: OPTIONS, onStart: s => this.newGame(s) });
    if (!firstTime && G && G.won == null && (G.hand > 1 || G.tricks > 0)) {
      this.shell.dialog({
        title: 'Start a new game?', text: 'You’ll lose the game you’re playing.', center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: open }],
      });
    } else open();
  }

  newGame(setup, quiet = false) {
    this.setup = this.tidy({ ...setup });
    this.adopt(newMatch({ seed: randomSeed(), target: this.setup.length, ...OFFERED }));
    store.del('save:' + ID);
    if (!quiet) sound.play('deal');
    this.advance();
  }

  adopt(G) {
    if (this.turns) this.turns.stop();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.G = G;
    this.seats = makeSeats(this.setup, { count: 4, human: 0 });
    this.seats.forEach((s, i) => { if (i) s.name = PEOPLE[i - 1].name; });
    this.turns = new Turns(this.seats, { first: 0 });
    this.lift = null; this.chosen = []; this.busy = false;
    this.mood = [null, 'calm', 'calm', 'calm'];
    this.clearShown();
    this.hintEl.hidden = true;
    // a trick in progress is put back on the table as it was
    for (const t of G.trick) this.shown.push({ p: t.p, c: t.c, node: this.cardNode(t.c) });
    this.size();
    this.placeShown(false);
    sound.progress(progress(G));
  }

  // ---------- whose move ----------

  advance(restored = false) {
    const G = this.G;
    if (this.dead || !G) return;
    this.save();
    this.render();
    if (G.over) { this.endHand(restored); return; }
    if (G.passing) return;      // the computers choose their three when you pass yours
    if (this.busy) return;
    this.turns.set(G.turn);
    this.render();
    if (G.turn !== 0) {
      const p = G.turn;
      this.mood[p] = 'thinking';
      this.paintSeat(p);
      this.turns.think(seat => chooseCard(G, seat.level).c, c => this.playCard(c), { pause: this.pace.think });
    }
  }

  myTurn() { const G = this.G; return !!G && !G.over && !G.passing && G.turn === 0 && !this.busy && !this.turns.thinking; }

  // ---------- your hand ----------

  down(e) {
    const b = e.target.closest ? e.target.closest('.ht-c') : null;
    if (!b) return;
    this.pointered = true;
    this.drag = { y: e.clientY, x: e.clientX, c: +b.dataset.c };
  }
  up(e) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.y - e.clientY > 28 && Math.abs(d.x - e.clientX) < 80 && this.myTurn()) { this.tryPlay(d.c); return; }
    if (Math.abs(d.y - e.clientY) < 14) this.tapCard(d.c);
  }

  tapCard(c) {
    const G = this.G;
    if (!G || G.over) return;
    if (G.passing && !G.passing[0]) {
      const i = this.chosen.indexOf(c);
      if (i >= 0) this.chosen.splice(i, 1);
      else if (this.chosen.length < 3) this.chosen.push(c);
      else { sound.play('invalid'); this.shell.toast('Three cards are picked. Tap one to put it back.'); return; }
      sound.play('select');
      this.render();
      return;
    }
    if (!this.myTurn()) return;
    if (this.lift === c) { this.tryPlay(c); return; }
    this.lift = c;
    sound.play('select');
    this.render();
  }

  tryPlay(c) {
    const G = this.G;
    if (!this.myTurn()) return;
    if (!legal(G).includes(c)) {
      sound.play('invalid');
      this.shake(c);
      this.shell.toast(this.whyNot(c));
      this.lift = null;
      this.render();
      return;
    }
    this.lift = null;
    this.playCard(c);
  }

  whyNot(c) {
    const G = this.G, ls = legal(G);
    if (!G.trick.length && G.tricks === 0) return 'The 2 of clubs starts the hand.';
    if (!G.trick.length && suitOf(c) === HEARTS) return 'You can’t lead a heart until one has been played.';
    if (G.trick.length && suitOf(ls[0]) === suitOf(G.trick[0].c)) return `Follow suit: play a ${['club', 'diamond', 'heart', 'spade'][suitOf(G.trick[0].c)]}.`;
    if (G.tricks === 0 && isPoint(c)) return 'No points on the first trick.';
    return 'That card can’t be played now.';
  }

  shake(c) {
    const n = this.handEl.querySelector(`.ht-c[data-c="${c}"] .card`);
    if (!n) return;
    n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake');
  }

  act() {
    const G = this.G;
    if (G && G.passing && !G.passing[0]) {
      if (this.chosen.length !== 3) return;
      const mine = this.chosen.slice();
      for (let p = 1; p < 4; p++) choosePass(G, p, pickPass(G, p, this.seats[p].level));
      choosePass(G, 0, mine);
      this.chosen = [];
      this.fresh = new Set(G.received[0]);
      sound.play('gather');
      const from = this.seats[[1, 2, 3].find(q => passTo(G, q) === 0)];
      this.flash(`${from.name} passed you three cards.`);
      this.later(1800, () => { this.fresh = null; this.render(); });
      this.advance();
    }
  }

  flash(text) { this.msgOverride = text; this.render(); this.later(1800, () => { this.msgOverride = null; this.render(); }); }

  // ---------- a card onto the table ----------

  playCard(c) {
    const G = this.G;
    if (this.dead || !G || G.over) return;
    const p = G.turn;
    const from = p === 0 ? this.handEl.querySelector(`.ht-c[data-c="${c}"]`) : this.seatEls[p].querySelector('.ht-who');
    const fr = from ? from.getBoundingClientRect() : null;
    const wasBroken = G.broken;
    const ev = play(G, c);
    this.lift = null;
    this.hintEl.hidden = true;
    if (p) this.mood[p] = 'calm';
    const node = this.cardNode(c);
    const item = { p, c, node };
    this.shown.push(item);
    this.place(item, fr);
    sound.play('trick', { heart: suitOf(c) === HEARTS && !wasBroken, queen: c === QUEEN });
    this.render();
    if (ev.done) {
      this.busy = true;
      this.save();
      this.later(this.pace.keep, () => this.gather(ev));
    } else this.advance();
  }

  gather(ev) {
    const G = this.G, w = ev.done.winner;
    const to = w === 0 ? this.mePlate : this.seatEls[w].querySelector('.ht-who');
    const r = to.getBoundingClientRect(), base = this.root.getBoundingClientRect();
    for (const it of this.shown) {
      it.node.style.transform = `translate3d(${r.left - base.left + r.width / 2 - this.cw / 2}px,${r.top - base.top + r.height / 2 - this.ch / 2}px,0) scale(.45)`;
      it.node.style.opacity = '0';
    }
    sound.play('take', { queen: ev.done.queen, points: ev.done.points });
    // faces: the one who took the queen or a pile of hearts looks sore; the others pleased
    if (ev.done.queen || ev.done.points >= 3) for (let q = 1; q < 4; q++) this.mood[q] = q === w ? 'sore' : 'pleased';
    else for (let q = 1; q < 4; q++) this.mood[q] = 'calm';
    sound.progress(progress(G));
    this.later(reducedMotion() ? 0 : 380, () => {
      this.clearShown();
      this.busy = false;
      this.advance();
    });
  }

  clearShown() { for (const it of this.shown) it.node.remove(); this.shown = []; }

  cardNode(c) {
    const n = makeCardEl(c);
    n.classList.add('ht-t', 'no-anim');
    this.layer.append(n);
    return n;
  }

  // Where a trick card lies: a little toward the player who played it.
  spot(p) {
    const R = this.room.getBoundingClientRect(), base = this.root.getBoundingClientRect();
    const cx = R.left - base.left + R.width / 2, cy = R.top - base.top + R.height * 0.54;
    const dx = [0, -0.62, 0, 0.62][p] * this.cw, dy = [0.36, 0, -0.36, 0][p] * this.ch;
    const rot = [-3, 6, 2, -6][p] + (this.G.seed % 5) - 2;
    return { x: cx + dx - this.cw / 2, y: cy + dy - this.ch / 2, rot };
  }
  place(it, fromRect) {
    const s = this.spot(it.p), n = it.node, base = this.root.getBoundingClientRect();
    if (fromRect && !reducedMotion()) {
      n.classList.add('no-anim');
      n.style.transform = `translate3d(${fromRect.left - base.left + fromRect.width / 2 - this.cw / 2}px,${fromRect.top - base.top + fromRect.height / 2 - this.ch / 2}px,0) scale(${it.p ? 0.5 : 1})`;
      void n.offsetWidth;
    }
    n.classList.remove('no-anim');
    n.style.transform = `translate3d(${s.x}px,${s.y}px,0) rotate(${s.rot}deg)`;
  }
  placeShown(anim) { for (const it of this.shown) { if (!anim) it.node.classList.add('no-anim'); const s = this.spot(it.p); it.node.style.transform = `translate3d(${s.x}px,${s.y}px,0) rotate(${s.rot}deg)`; } }

  // ---------- the end of a hand, and of the game ----------

  endHand(restored = false) {
    const G = this.G, o = G.over;
    if (o.shooter != null && !o.way) {
      if (o.shooter !== 0) { applyMoon(G, bestMoon(G)); this.save(); }
      else { this.askMoon(); return; }
    }
    if (G.won != null) { this.endGame(restored); return; }
    const names = this.seats.map(s => s.name);
    const title = o.shooter != null ? `${o.shooter === 0 ? 'You' : names[o.shooter]} shot the moon!` : `Hand ${G.hand}`;
    const text = o.shooter != null
      ? (o.way === 'self' ? `${o.shooter === 0 ? 'You' : names[o.shooter]} took 26 off.` : 'Everyone else gets 26.')
      : o.raw[0] === 0 ? 'You took no points!' : `You took ${o.raw[0]} ${o.raw[0] === 1 ? 'point' : 'points'}.`;
    if (!restored) sound.play(o.shooter === 0 || o.raw[0] === 0 ? 'win' : 'gather', { delay: 0.3 });
    const next = `The game ends when someone reaches ${G.opts.target}. Next hand: ${passWayNext(G)}.`;
    this.later(restored ? 0 : 500, () => {
      if (this.G !== G) return;
      this.shell.dialog({
        title, text, rows: this.scoreRows(o.add), dismissable: false, fine: next,
        actions: [{ label: 'Next hand', primary: true, onTap: () => { deal(G); this.fresh = null; sound.play('deal'); this.adopt(G); this.advance(); } }],
      });
    });
  }

  scoreRows(add) {
    return this.seats.map((s, p) => [s.name, `${fmtNum(this.G.scores[p])}` + (add ? `  (${add[p] >= 0 ? '+' : ''}${add[p]})` : '')]);
  }

  askMoon() {
    const G = this.G;
    const after = way => moonAdds(G, way).map((a, p) => G.scores[p] + a);
    const say = way => this.seats.map((s, p) => `${s.name} ${after(way)[p]}`).join(', ');
    sound.play('win', { delay: 0.2 });
    this.shell.dialog({
      title: 'You shot the moon!', text: 'You took every heart and the queen of spades. Choose one:', dismissable: false,
      rows: [['Take 26 off yours', say('self')], ['Add 26 to theirs', say('others')]],
      actions: [
        { label: 'Take 26 off', onTap: () => { applyMoon(G, 'self'); this.save(); this.endHand(); } },
        { label: 'Add 26 to theirs', primary: bestMoon(G) === 'others', onTap: () => { applyMoon(G, 'others'); this.save(); this.endHand(); } },
      ],
    });
  }

  endGame(restored) {
    const G = this.G, best = G.winners || [G.won];
    let result, title;
    if (best.includes(0)) { result = best.length > 1 ? 'tied' : 'won'; title = best.length > 1 ? 'Tie game' : 'You won!'; }
    else { result = 'lost'; title = `${this.seats[best[0]].name} won`; }
    let rec = null;
    if (!G.recorded) { G.recorded = true; rec = record(ID, this.setup, result); }
    store.del('save:' + ID);
    if (!restored) sound.play(result === 'won' ? 'win' : 'over', { delay: 0.3 });
    const rows = this.scoreRows(G.history.length ? G.history[G.history.length - 1] : null);
    if (rec && rec.newBestStreak) rows.push(['Wins in a row', `${fmtNum(rec.stats.streak)}. New best!`]);
    const o = G.over;
    const text = o && o.shooter != null ? `${o.shooter === 0 ? 'You' : this.seats[o.shooter].name} shot the moon. Lowest score wins.` : 'Lowest score wins.';
    this.later(restored ? 0 : 600, () => {
      if (this.G !== G) return;
      this.shell.dialog({ title, text, rows, actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame(this.setup) }] });
    });
  }

  // ---------- hint ----------

  showHint() {
    const G = this.G;
    if (!G || G.over) return;
    if (G.passing && !G.passing[0]) {
      const h = hint(G);
      this.chosen = h.pass.slice();
      sound.play('select');
      this.say(h.why);
      this.render();
      return;
    }
    if (!this.myTurn()) return;
    const h = hint(G);
    this.lift = h.c;
    sound.play('select');
    this.say(h.why);
    this.render();
  }
  say(text) { this.hintEl.textContent = text; this.hintEl.hidden = false; }

  // ---------- drawing ----------

  size() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W) return;
    // thirteen cards fanned across the screen, each showing a bit more than half its width
    this.cw = Math.round(clamp(Math.min((W - 24) / (13 * 0.56 + 0.44), H * 0.11), 36, 76));
    this.ch = Math.round(this.cw * 1.4);
    this.root.style.setProperty('--cw', this.cw + 'px');
    this.root.style.setProperty('--ch', this.ch + 'px');
    this.root.style.setProperty('--cr', Math.round(this.cw * 0.09) + 'px');
  }

  paintSeat(p) {
    const G = this.G, s = this.seatEls[p], taken = handPoints(G)[p];
    s.querySelector('.ht-who').innerHTML = faceSvg(p - 1, this.mood[p]);
    s.classList.toggle('turn', !G.over && !G.passing && G.turn === p);
    s.querySelector('.ht-plate').innerHTML = `<b>${this.seats[p].name}</b> <span>${fmtNum(G.scores[p])}</span>` +
      `<small>${G.taken[p].length ? `${taken} this hand` : ' '}</small>`;
    s.setAttribute('aria-label', `${this.seats[p].name}: ${G.scores[p]} points, ${taken} this hand, ${G.hands[p].length} cards`);
  }

  render() {
    const G = this.G;
    if (!G || this.dead || !this.cw) return;
    for (let p = 1; p < 4; p++) this.paintSeat(p);
    const taken = handPoints(G)[0];
    this.mePlate.innerHTML = `<b>You</b> <span>${fmtNum(G.scores[0])}</span><small>${G.taken[0].length ? `${taken} this hand` : ' '}</small>`;
    this.mePlate.classList.toggle('turn', this.myTurn());

    // the hand: a fan across the bottom
    const passing = G.passing && !G.passing[0];
    const my = this.myTurn(), ok = my ? new Set(legal(G)) : null;
    const hand = G.hands[0], n = hand.length, W = this.stage.clientWidth;
    const stepX = n > 1 ? Math.min(this.cw * 0.9, (W - 40 - this.cw) / (n - 1)) : 0;
    const x0 = (W - (stepX * (n - 1) + this.cw)) / 2;
    const keep = new Map([...this.handEl.children].map(b => [+b.dataset.c, b]));
    hand.forEach((c, i) => {
      let b = keep.get(c);
      if (!b) {
        b = el('button', { class: 'ht-c', type: 'button' });
        b.dataset.c = c;
        b.append(makeCardEl(c));
        this.handEl.append(b);
      }
      keep.delete(c);
      const mid = i - (n - 1) / 2, up = this.lift === c || this.chosen.includes(c);
      b.style.left = Math.round(x0 + i * stepX) + 'px';
      b.style.zIndex = i + 1;
      b.style.transform = `translateY(${(mid * mid * 0.3 + (up ? -this.ch * 0.22 : 0)).toFixed(1)}px) rotate(${(mid * 1.6).toFixed(1)}deg)`;
      b.classList.toggle('up', up);
      b.classList.toggle('dim', !!ok && !ok.has(c));
      b.classList.toggle('new', !!this.fresh && this.fresh.has(c));
      b.setAttribute('aria-label', nameOf(c) + (up ? (passing ? ', picked to pass' : ', lifted') : '') + (ok && !ok.has(c) ? ', can’t be played now' : ''));
    });
    for (const b of keep.values()) b.remove();

    // the message in the middle, and the button under it
    let msg = '';
    if (G.over) msg = '';
    else if (passing) {
      const to = this.seats[passTo(G, 0)].name;
      msg = this.chosen.length < 3 ? `Pick three cards to pass ${WAY_WORDS[passWay(G)]} to ${to}.` : `Pass these to ${to}?`;
    } else if (!G.trick.length && G.tricks === 0 && my) msg = 'Play the 2 of clubs to start.';
    else if (my) msg = this.lift != null ? 'Tap it again to play it.' : 'Your turn';
    else if (!this.busy && G.turn != null) msg = `${this.seats[G.turn].name}’s turn`;
    this.msgEl.textContent = this.msgOverride || msg;
    this.actEl.hidden = !passing;
    if (passing) {
      this.actEl.textContent = `Pass ${this.chosen.length < 3 ? `${3 - this.chosen.length} more` : 'cards'}`;
      this.actEl.disabled = this.chosen.length !== 3;
    }
    this.room.classList.toggle('broken', G.broken);

    this.shell.status([
      ['Hand ', fmtNum(G.hand)],
      ...(G.opts.target ? [['To ', G.opts.target]] : [['One hand', '']]),
      [setupLabel(this.setup).replace('Computer, ', ''), ''],
    ]);
    this.shell.tool('hint', { disabled: !(my || passing) });
  }

  menu() {
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Playing', hint: `${setupLabel(this.setup)}, ${this.setup.length ? 'to ' + this.setup.length : 'one hand'}`, onTap: () => this.askNew() },
      { label: 'Scores this game', onTap: () => this.showScores() },
      { label: 'Statistics', onTap: () => this.shell.dialog({ title: 'Statistics', groups: statsGroups(ID, { modes: ['computer'] }), actions: [{ label: 'Close', primary: true }] }) },
      { label: 'How to play', onTap: () => this.shell.howto(ID, 'Hearts', this.rules, { target: this.G ? this.G.opts.target : 100 }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  showScores() {
    const G = this.G;
    if (!G) return;
    const rows = G.history.map((h, i) => [`Hand ${i + 1}`, h.map(v => (v > 0 ? '+' : '') + v).join('  ')]);
    rows.push(['Total', G.scores.join('  ')]);
    this.shell.dialog({ title: 'Scores this game', text: this.seats.map(s => s.name).join(', '), rows, actions: [{ label: 'Close', primary: true }] });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
  }
}

// The way the next hand passes, in words.
function passWayNext(G) {
  const w = passWay({ ...G, hand: G.hand + 1 });
  return w === 'keep' ? 'keep your cards' : `pass ${w}`;
}

export { LEVELS };
