// Backgammon, against the computer or a friend on the same phone. The rules are in
// backgammonrules.js, the drawing in backgammonart.js and the computer player in
// ../solve/backgammon.js; this file is the screen and the order of play.
//
// Seat 0 is the light side, at the bottom, and is the person when playing the computer.
// The board is drawn in seat 0's numbering, so seat 1's point p is drawn at 25 - p.

import { el, sleep, reducedMotion } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { loadSetup, askSetup, isNew, setupLabel, makeSeats, Turns, turnText, outcome, record, showStats } from '../core/opponents.js';
import * as R from './backgammonrules.js';
import { STYLES, geometry, boardSvg, checkerSvg, dieSvg } from './backgammonart.js';

const ID = 'backgammon';
const SIDES = ['Light', 'Dark'];
// The look and the way the board lies are waiting on Jack's choice (options sheet,
// 2026-12-07). Until then: felt, the usual way round.
const LOOK = () => { const v = store.get('opt:backgammon:look', 'felt'); return STYLES[v] ? v : 'felt'; };
const LAY = () => (store.get('opt:backgammon:lay', 'wide') === 'tall' ? 'tall' : 'wide');

// How far along the game is, for the music: the leader's share of the way home.
export const progress = S => Math.max(0, Math.min(1, 1 - Math.min(R.pips(S.c[0]), R.pips(S.c[1])) / 167));

// Where the checker on `from` can get to this turn, using one die or several, and the
// steps that take it there: Map(to -> [steps]). The shortest way is kept.
export function reach(S, from) {
  const out = new Map(), who = S.turn, c = R.copyBoard(S.c);
  const walk = (left, at, path) => {
    for (const s of R.legalSteps(c, who, left)) {
      if (s.from !== at) continue;
      const p = path.concat(s);
      if (!out.has(s.to) || p.length < out.get(s.to).length) out.set(s.to, p);
      if (s.to === R.OFF) continue;
      const k = left.indexOf(s.die), rest = left.slice(0, k).concat(left.slice(k + 1));
      R.apply(c, who, s);
      walk(rest, s.to, p);
      R.unapply(c, who, s);
    }
  };
  if (S.phase === 'move') walk(S.left, from, []);
  return out;
}

const say2 = (a, b) => `${a} and ${b}`;

export default class Backgammon {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.gen = 0;                 // goes up on every new game, so late timers know to stop
    this.busy = false;            // checkers are being moved for the player or the computer
    this.picked = -1;             // the point the player has tapped, in the mover's numbering
    this.dests = new Map();
    this.hintSteps = null;
    this.setup = loadSetup(ID);
    this.look = LOOK();
    this.lay = LAY();
    this.st = STYLES[this.look];
    this.ai = null;

    this.wrap = el('div', { class: 'bg-wrap bg-' + this.look });
    this.trays = [0, 1].map(i => el('button', { class: 'bg-tray', type: 'button' }));
    this.boardEl = el('div', { class: 'bg-board' });
    this.back = el('div', { class: 'bg-back' });
    this.zonesEl = el('div', { class: 'bg-zones' });
    this.menEl = el('div', { class: 'bg-men' });
    this.diceEl = el('button', { class: 'bg-dice', type: 'button', 'aria-label': 'Dice' });
    this.msg = el('p', { class: 'bg-msg', role: 'status' });
    this.boardEl.append(this.back, this.zonesEl, this.menEl, this.diceEl);
    this.wrap.append(this.trays[1], this.boardEl, this.trays[0], this.msg);
    this.stage.append(this.wrap);

    this.zones = {};
    for (let n = 1; n <= 24; n++) this.zones[n] = this.addZone(String(n));
    this.zones.bar = this.addZone('bar');
    this.zonesEl.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const z = e.target.closest ? e.target.closest('.bg-zone') : null;
      if (!z) return;
      e.preventDefault();
      this.tapZone(z.dataset.n === 'bar' ? 'bar' : +z.dataset.n);
    });
    this.trays.forEach((t, i) => t.addEventListener('click', () => this.tapTray(i)));
    this.diceEl.addEventListener('click', () => this.done());
    this.boardEl.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  addZone(n) {
    const z = el('div', { class: 'bg-zone' }, el('i', { class: 'bg-mark' }));
    z.dataset.n = n;
    this.zonesEl.append(z);
    return z;
  }

  get rules() {
    const path = this.lay === 'tall'
      ? 'Light moves up the right side, across the top and down the left side to its home at the bottom left. Dark goes the other way, to the bottom right.'
      : 'Light moves from the top right, around the board, to its home at the bottom right. Dark goes the other way, to the top right.';
    return 'Goal: Bring all 15 of your checkers home, then take them off the board. The first side to take all 15 off wins.\n' +
      `Moving: ${path} Each die moves one checker that many points. Doubles are played four times.\n` +
      'Blocking and hitting: You can’t land on a point that holds two or more of the other side’s checkers. Land on a single checker and it goes to the bar. It has to come back in at the far end before that side moves anything else.\n' +
      'Taking off: Once all your checkers are in your home (the last six points), each die takes one off.\n' +
      'Dice: You must use both dice if you can. They’re rolled fairly for both sides.\n\n' +
      'Tap a checker, then a marked point. Tap Done, or the dice, to end your turn. Undo takes back a move. Hint shows the play the computer thinks is best and says why.';
  }

  // ----- starting and stopping -----

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
      { id: 'done', label: 'Done', primary: true, onTap: () => this.done() },
    ]);
    this.ai = Promise.all([import('../solve/backgammon.js'), import('../solve/backgammonnet.js')])
      .then(([m, n]) => ({ ...m, net: m.unpackNet(n.NET) }));
    this.ai.catch(() => {});
    const saved = store.get('save:' + ID);
    if (saved && R.valid(saved.S) && saved.S.phase !== 'over' && saved.setup) {
      this.setup = { ...this.setup, ...saved.setup };
      this.S = saved.S;
      this.seat();
      // A turn caught halfway is started again from its roll.
      if (this.S.phase === 'move' && !this.turns.isHuman) while (R.takeBack(this.S)) { /* back to the roll */ }
      this.build();
      this.go();
    } else {
      this.S = R.newMatch();
      this.seat();
      this.build();
      if (isNew(ID)) this.askNew(); else this.begin();
    }
  }

  destroy() {
    this.dead = true;
    this.gen++;
    if (this.turns) this.turns.stop();
    clearTimeout(this.hintTimer);
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }

  pause() { this.save(); }

  save() {
    const S = this.S;
    if (!S) return;
    if (S.phase === 'over') store.del('save:' + ID);
    else if (S.phase !== 'open' || S.turns) store.set('save:' + ID, { S, setup: this.setup });
  }

  seat() {
    this.seats = makeSeats(this.setup, { names: SIDES, human: 0 });
    if (this.turns) this.turns.stop();
    this.turns = new Turns(this.seats, { first: Math.max(0, this.S.turn) });
  }

  askNew() {
    askSetup({ id: ID, setup: this.setup, onStart: s => this.newGame(s) });
  }

  newGame(setup = this.setup) {
    this.gen++;
    this.setup = setup;
    this.S = R.newMatch();
    this.seat();
    this.busy = false;
    sound.play('deal');
    this.build();
    this.begin();
  }

  // The checkers as things on the screen: stacks[side][point] lists them, bottom first.
  build() {
    this.clearPick();
    this.menEl.replaceChildren();
    this.stacks = [0, 1].map(side => Array.from({ length: 26 }, (_, p) =>
      Array.from({ length: this.S.c[side][p] }, () => {
        const node = el('div', { class: 'bg-man' });
        this.menEl.append(node);
        return { side, node, label: null };
      })));
    this.fit();
    this.refresh();
    sound.progress(progress(this.S));
  }

  // ----- drawing -----

  fit() {
    const sw = this.stage.clientWidth, sh = this.stage.clientHeight;
    if (!sw || !sh) return;
    const room = sh - 2 * 34 - 30 - 28;
    let W = Math.min(sw - 12, this.lay === 'tall' ? 430 : 480), H;
    if (this.lay === 'tall') H = Math.min(room, W * 1.5);
    else {
      const d = (W - 38) / 12 - 1;
      H = Math.min(room, Math.max(260, 2 * (5.5 * Math.min(d, 34) + 32)));
    }
    W = Math.floor(W); H = Math.floor(H);
    const g = this.g = geometry(this.lay, W, H);
    this.boardEl.style.width = W + 'px';
    this.boardEl.style.height = H + 'px';
    this.wrap.style.setProperty('--d', g.d + 'px');
    this.wrap.style.setProperty('--lit', this.st.lit);
    this.back.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${boardSvg(g, this.st)}</svg>`;
    const put = (node, r) => { const s = node.style; s.left = r.x + 'px'; s.top = r.y + 'px'; s.width = r.w + 'px'; s.height = r.h + 'px'; };
    for (let n = 1; n <= 24; n++) {
      const r = g.zone(n), m = g.mark(n), dot = this.zones[n].firstChild;
      put(this.zones[n], r);
      dot.style.left = m.x - r.x + 'px'; dot.style.top = m.y - r.y + 'px';
    }
    put(this.zones.bar, g.barZone());
    this.layout(false);
    this.paintDice();
  }

  // Puts every checker where the board says it is. Moves glide unless `glide` is false.
  layout(glide = true) {
    const g = this.g;
    if (!g || !this.stacks) return;
    this.menEl.classList.toggle('still', !glide || reducedMotion());
    for (let side = 0; side < 2; side++) {
      for (let p = 0; p <= 25; p++) {
        const stack = this.stacks[side][p], count = stack.length;
        for (let k = 0; k < count; k++) {
          const m = stack[k];
          let pos, gone = false;
          if (p === R.OFF) { pos = { x: g.W / 2, y: side === 0 ? g.H + 20 : -20 }; gone = true; }
          else if (p === R.BAR) pos = g.bar(side === 0, k);
          else pos = g.checker(side === 0 ? p : 25 - p, k, count);
          const label = !gone && p !== R.BAR && count > 5 && k === count - 1 ? String(count) : '';
          if (m.label !== label) {
            m.label = label;
            m.node.innerHTML = `<svg viewBox="0 0 ${g.d} ${g.d}" aria-hidden="true">${checkerSvg(g.d / 2, g.d / 2, g.d, side === 0, this.st, { label })}</svg>`;
          }
          const s = m.node.style;
          s.transform = `translate3d(${(pos.x - g.d / 2).toFixed(1)}px,${(pos.y - g.d / 2).toFixed(1)}px,0) scale(${gone ? 0.6 : 1})`;
          s.opacity = gone ? '0' : '1';
          s.zIndex = m.lift ? 80 : k + 1;
        }
      }
    }
    if (!glide) { void this.menEl.offsetWidth; this.menEl.classList.remove('still'); if (reducedMotion()) this.menEl.classList.add('still'); }
  }

  paintDice(tumble = false) {
    const S = this.S, g = this.g, box = this.diceEl;
    if (!g) return;
    if (!S.dice) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    const list = R.diceList(S.dice[0], S.dice[1]), size = g.d * 0.95;
    const spent = list.length - S.left.length;
    const used = i => (list.length === 4 ? i < spent : !S.left.includes(list[i]));
    const face = (v, i) => `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${dieSvg(size / 2, size / 2, size - 1, v, this.st, used(i))}</svg>`;
    const mine = S.turn !== 1;
    const nodes = list.map((v, i) => {
      const p = g.dice(mine, i, list.length);
      const n = el('span', { class: 'bg-die', html: face(v, i) });
      n.style.width = n.style.height = size + 'px';
      n.style.transform = `translate3d(${(p.x - size / 2).toFixed(1)}px,${(p.y - size / 2).toFixed(1)}px,0)`;
      return n;
    });
    box.replaceChildren(...nodes);
    box.setAttribute('aria-label', `Dice: ${list.join(', ')}`);
    if (tumble && !reducedMotion()) nodes.forEach(n => { n.classList.add('tumble'); });
  }

  trayText(i) {
    const off = this.S.c[i][R.OFF];
    return `${this.seats[i].name} · ${off} home`;
  }

  refresh() {
    const S = this.S, g = this.g;
    this.shell.status(this.seats.map((s, i) => [s.name, `${R.pips(S.c[i])} to go`]));
    this.trays.forEach((t, i) => {
      const html = `<svg viewBox="0 0 22 22" aria-hidden="true">${checkerSvg(11, 11, 20, i === 0, this.st)}</svg><span>${this.trayText(i)}</span>`;
      if (t._html !== html) { t._html = html; t.innerHTML = html; }
      t.classList.toggle('on', S.phase !== 'over' && S.turn === i);
      t.classList.toggle('lit', this.dests.has(R.OFF) && S.turn === i);
    });
    const mine = this.myMove();
    const canDone = mine && R.turnDone(S);
    this.shell.tool('undo', { disabled: !(mine && S.played.length) });
    this.shell.tool('hint', { disabled: !mine || canDone });
    this.shell.tool('done', { disabled: !canDone });
    this.diceEl.classList.toggle('ready', canDone);
    // Marks: where the picked checker can go, or what Hint suggests.
    const who = S.turn, art = p => (who === 0 ? p : 25 - p);
    const lit = new Set(), hintTo = new Set();
    for (const to of this.dests.keys()) if (to !== R.OFF) lit.add(art(to));
    for (const h of this.hintMarks || []) if (h.to !== R.OFF) hintTo.add(art(h.to));
    for (let n = 1; n <= 24; n++) {
      this.zones[n].classList.toggle('lit', lit.has(n));
      this.zones[n].classList.toggle('hint', hintTo.has(n));
    }
    if (this.hintMarks && this.hintMarks.some(h => h.to === R.OFF) && who >= 0) this.trays[who].classList.add('lit');
    if (!g || !this.stacks) return;
    for (const side of this.stacks) for (const stack of side) for (const m of stack) m.node.classList.remove('picked', 'ring');
    const top = p => { const st = who >= 0 ? this.stacks[who][p] : null; return st && st.length ? st[st.length - 1] : null; };
    if (this.picked >= 0 && top(this.picked)) top(this.picked).node.classList.add('picked');
    const seen = {};
    for (const h of this.hintMarks || []) {
      const st = this.stacks[who][h.from], k = (seen[h.from] = (seen[h.from] || 0) + 1);
      if (st[st.length - k]) st[st.length - k].node.classList.add('ring');
    }
  }

  say(text) { if (this.msg.textContent !== text) this.msg.textContent = text; }

  name(i) { return this.seats[i].name; }
  // "You" takes a different verb from a name: "You go first", "Dark goes first".
  verb(i, you, they) { return `${this.name(i)} ${this.name(i) === 'You' ? you : they}`; }

  // ----- the order of play -----

  myMove() { return !this.dead && !this.busy && this.S.phase === 'move' && this.turns.index === this.S.turn && this.turns.isHuman; }

  // Picks the game up from whatever phase it is in.
  go() {
    const S = this.S;
    if (S.phase === 'open') return this.begin();
    this.turns.set(S.turn);
    if (S.phase === 'roll') return this.rollNow();
    this.paintDice();
    this.say(`${turnText(this.turns.seat)}: ${say2(...S.dice)}.`);
    this.refresh();
    return this.afterRoll();
  }

  async begin() {
    const gen = this.gen, S = this.S;
    this.say('Each side rolls one die. The higher roll goes first.');
    this.paintDice();
    this.refresh();
    await sleep(700);
    if (gen !== this.gen) return;
    const [a, b] = R.openingRoll(S);
    this.turns.set(S.turn);
    sound.play('roll');
    this.paintDice(true);
    const first = this.verb(S.turn, 'go first', 'goes first');
    this.say(`${this.name(0)} rolled ${a}, ${this.name(1) === 'Computer' ? 'the computer' : this.name(1)} rolled ${b}. ${first}.`);
    this.refresh();
    await sleep(this.turns.isHuman ? 300 : 1100);
    if (gen !== this.gen) return;
    this.afterRoll();
  }

  async rollNow() {
    const gen = this.gen, S = this.S;
    this.paintDice();
    this.say(turnText(this.turns.seat));
    this.refresh();
    await sleep(this.turns.isHuman ? 380 : 650);
    if (gen !== this.gen) return;
    const [a, b] = R.roll(S);
    sound.play('roll');
    this.paintDice(true);
    this.say(`${this.verb(S.turn, 'rolled', 'rolled')} ${a === b ? `double ${a}s` : say2(a, b)}.`);
    this.refresh();
    this.save();
    this.afterRoll();
  }

  async afterRoll() {
    const gen = this.gen, S = this.S;
    if (!R.steps(S).length && !S.played.length) {
      this.busy = true;
      this.refresh();
      await sleep(900);
      if (gen !== this.gen) return;
      this.say(`${this.verb(S.turn, 'can’t', 'can’t')} move with ${say2(...S.dice)}.`);
      await sleep(1500);
      if (gen !== this.gen) return;
      this.busy = false;
      return this.endTurn();
    }
    if (this.turns.isHuman) { this.refresh(); return; }
    this.busy = true;
    this.refresh();
    const level = this.turns.seat.level;
    this.turns.think(
      async () => { const ai = await this.ai; await sleep(30); return ai.choose(ai.net, S.c, S.turn, S.left, level); },
      e => { if (gen === this.gen) this.playOut(e.steps, gen); },
      { pause: 800 });
  }

  // Plays a list of steps one after another, as the computer's move or a tapped move
  // that uses more than one die.
  async playOut(list, gen, gap = 520) {
    this.busy = true;
    for (let i = 0; i < list.length; i++) {
      if (gen !== this.gen) return;
      const s = R.play(this.S, list[i]);
      if (!s) break;
      this.show(s);
      if (i < list.length - 1 || !this.turns.isHuman) await sleep(reducedMotion() ? 200 : gap);
    }
    if (gen !== this.gen) return;
    this.busy = false;
    if (this.turns.isHuman) { this.refresh(); this.save(); return; }
    await sleep(250);
    if (gen !== this.gen) return;
    this.endTurn();
  }

  // Moves the checker on the screen for a step already made in the rules.
  show(s, back = false) {
    const who = this.S.turn, mine = this.stacks[who], theirs = this.stacks[1 - who];
    const lift = m => { m.lift = true; setTimeout(() => { m.lift = false; if (!this.dead) m.node.style.zIndex = ''; if (!this.dead) this.layout(); }, 420); };
    if (!back) {
      const m = mine[s.from].pop();
      if (s.hit) { const h = theirs[25 - s.to].pop(); theirs[R.BAR].push(h); lift(h); }
      mine[s.to].push(m); lift(m);
      if (s.to === R.OFF) sound.play('bear', { n: mine[R.OFF].length });
      else sound.play('move', { hit: s.hit });
    } else {
      const m = mine[s.to].pop();
      if (s.hit) { const h = theirs[R.BAR].pop(); theirs[25 - s.to].push(h); lift(h); }
      mine[s.from].push(m); lift(m);
      sound.play('undo');
    }
    this.layout();
    this.paintDice();
    this.refresh();
    sound.progress(progress(this.S));
  }

  endTurn() {
    const S = this.S, r = R.endTurn(S);
    if (!r) return;
    this.clearPick();
    if (r === 'over') return this.gameOver();
    this.turns.set(S.turn);
    this.save();
    this.rollNow();
  }

  done() {
    if (!this.myMove() || !R.turnDone(this.S)) return;
    sound.play('select');
    this.endTurn();
  }

  gameOver() {
    const S = this.S, gen = this.gen, loser = 1 - S.winner;
    this.paintDice();
    this.refresh();
    store.del('save:' + ID);
    const end = outcome(this.seats, S.winner);
    const rec = record(ID, this.setup, end.result);
    this.say(end.title);
    sound.play(end.result === 'lost' ? 'over' : 'win', { delay: 0.3 });
    const left = R.MEN - S.c[loser][R.OFF];
    const lost = this.name(loser) === 'You' ? 'You' : this.name(loser) === 'Computer' ? 'The computer' : this.name(loser);
    const low = lost === 'You' ? 'you' : lost === 'The computer' ? 'the computer' : lost;
    const text = S.value === 3 ? `A backgammon: ${low} took no checkers off and still had one far from home.`
      : S.value === 2 ? `A gammon: ${low} took no checkers off.`
        : `${lost} had ${left} ${left === 1 ? 'checker' : 'checkers'} left.`;
    const s = rec.stats;
    const rows = this.setup.mode === 'computer'
      ? [['Won', s.won], ['Lost', s.lost], ['Streak', s.streak]]
      : [[`${SIDES[0]} won`, s.won], [`${SIDES[1]} won`, s.lost]];
    setTimeout(() => {
      if (this.dead || gen !== this.gen) return;
      this.shell.dialog({
        title: end.title, text, center: true, rows,
        fine: this.setup.mode === 'computer' ? setupLabel(this.setup) : '',
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // ----- the player's taps -----

  clearPick() {
    this.picked = -1;
    this.dests = new Map();
    this.hintMarks = null;
    clearTimeout(this.hintTimer);
  }

  pick(p) {
    const d = reach(this.S, p);
    if (!d.size) return false;
    this.clearPick();
    this.picked = p;
    this.dests = d;
    sound.play('select');
    this.refresh();
    return true;
  }

  // A tap on a point (in the board's numbering) or the bar.
  tapZone(n) {
    if (this.S.phase === 'over' || this.dead) return;
    if (!this.myMove()) return;
    const S = this.S, who = S.turn;
    const p = n === 'bar' ? R.BAR : who === 0 ? n : 25 - n;
    if (this.picked >= 0 && this.dests.has(p) && p !== this.picked) return this.moveTo(p);
    if (this.picked === p) { this.clearPick(); this.refresh(); return; }
    // With a checker on the bar, a tap anywhere picks it up.
    const from = S.c[who][R.BAR] && !S.c[who][p] ? R.BAR : p;
    if (S.c[who][from] && this.pick(from)) return;
    if (this.picked >= 0) { this.clearPick(); this.refresh(); return; }
    if (S.c[who][from]) {
      sound.play('invalid');
      this.shell.toast(R.turnDone(S) ? 'No dice left. Tap Done.' : S.c[who][R.BAR] ? 'Bring your checker in from the bar first.' : 'That checker can’t move with these dice.');
    }
  }

  tapTray(i) {
    if (!this.myMove() || i !== this.S.turn) return;
    if (this.picked >= 0 && this.dests.has(R.OFF)) this.moveTo(R.OFF);
  }

  moveTo(p) {
    const path = this.dests.get(p);
    this.clearPick();
    this.playOut(path, this.gen, 300);
  }

  undo() {
    if (!this.myMove()) return;
    const s = R.takeBack(this.S);
    if (!s) return;
    this.clearPick();
    this.show(s, true);
    this.save();
  }

  // ----- hint -----

  async showHint() {
    if (!this.myMove()) return;
    const S = this.S, gen = this.gen;
    if (R.turnDone(S)) { this.shell.toast('No dice left. Tap Done.'); return; }
    const ai = await this.ai.catch(() => null);
    if (!ai || gen !== this.gen || !this.myMove()) return;
    const ranked = ai.rank(ai.net, S.c, S.turn, S.left, { deep: true }), best = ranked[0];
    this.clearPick();
    this.hintMarks = ai.joined(best.steps);
    sound.play('select');
    this.refresh();
    this.shell.toast(ai.hintWords(S.c, best, S.turn, ranked.length));
    this.hintTimer = setTimeout(() => { this.hintMarks = null; if (!this.dead) this.refresh(); }, 6000);
  }

  // ----- menu -----

  menu() {
    return [
      { label: 'New game', hint: setupLabel(this.setup), onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => showStats(this.shell, ID, { names: SIDES, ties: false }) },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Backgammon', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'u' || k === 'z') this.undo();
    else if (k === 'h') this.showHint();
    else if (k === 'enter' || k === ' ') { e.preventDefault(); this.done(); }
  }
}
