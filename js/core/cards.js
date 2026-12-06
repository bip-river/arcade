// Playing cards: the data model shared by every solitaire, and the table that
// draws piles, animates moves and turns pointer input into taps and drags.
//
// A card in a pile is one integer: (id << 1) | faceUp, where id = (rank - 1) * 4 + suit
// and suits run clubs, diamonds, hearts, spades. Piles are plain arrays of these
// integers, so a whole game state is JSON and an undo step is just a copy of it.

import { el, reducedMotion } from './util.js';
import { sound } from './sound.js';

export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'];

export const mk = (id, up = true) => id * 2 + (up ? 1 : 0);
export const idOf = v => v >> 1;
export const isUp = v => (v & 1) === 1;
export const rankOf = v => (v >> 3) + 1;
export const suitOf = v => (v >> 1) & 3;
export const isRed = v => { const s = (v >> 1) & 3; return s === 1 || s === 2; };
export const faceUp = v => v | 1;
export const faceDown = v => v & ~1;
export const freshDeck = () => Array.from({ length: 52 }, (_, i) => i);
export const cardName = v => RANKS[rankOf(v)] + '♣♦♥♠'[suitOf(v)];

// Suit shapes drawn for this app, on a 100 x 100 grid.
export const SUIT_PATHS = [
  // club
  'M31 27a19 19 0 1 0 38 0a19 19 0 1 0-38 0ZM8 58a19 19 0 1 0 38 0a19 19 0 1 0-38 0ZM54 58a19 19 0 1 0 38 0a19 19 0 1 0-38 0ZM38 50a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM47 56C47 76 42 89 33 96L67 96C58 89 53 76 53 56Z',
  // diamond
  'M50 4C59 22 72 38 88 50C72 62 59 78 50 96C41 78 28 62 12 50C28 38 41 22 50 4Z',
  // heart
  'M50 90C22 66 6 50 6 31C6 17 16 8 28 8C38 8 46 14 50 23C54 14 62 8 72 8C84 8 94 17 94 31C94 50 78 66 50 90Z',
  // spade
  'M50 5C42 24 8 40 8 62C8 74 17 82 28 82C36 82 43 78 47 70C46 82 42 90 33 96L67 96C58 90 54 82 53 70C57 78 64 82 72 82C83 82 92 74 92 62C92 40 58 24 50 5Z',
];

const pip = (suit, cls) =>
  `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT_PATHS[suit]}"/></svg>`;

function makeCardEl(id) {
  const rank = (id >> 2) + 1, suit = id & 3;
  const node = el('div', { class: 'card ' + (suit === 1 || suit === 2 ? 'red' : 'black') });
  node.dataset.id = id;
  const court = rank > 10;
  node.innerHTML =
    `<div class="card-in"><div class="face${court ? ' court' : ''}">` +
    `<span class="idx${rank === 10 ? ' ten' : ''}">${RANKS[rank]}</span>${pip(suit, 'pip-sm')}` +
    (court ? `<span class="court-l">${RANKS[rank]}</span>` : '') + pip(suit, 'pip-lg') +
    `</div><div class="back"></div></div>`;
  return node;
}

const tr = (x, y) => `translate3d(${x}px,${y}px,0)`;
const MOVE_MS = 220;

export class CardTable {
  constructor(stage, game) {
    this.stage = stage;
    this.game = game;
    this.board = el('div', { class: 'board' });
    stage.append(this.board);
    this.cards = new Map();   // id -> { el, x, y, up, pile, index, zt }
    this.slots = new Map();   // pile id -> element
    this.counts = new Map();  // pile id -> element
    this.L = null;
    this.W = 0; this.H = 0;
    this.busy = false;
    this.drag = null;
    this.gen = 0;

    this.onDown = this.onDown.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onUp = this.onUp.bind(this);
    this.board.addEventListener('pointerdown', this.onDown);
    this.board.addEventListener('pointermove', this.onMove);
    this.board.addEventListener('pointerup', this.onUp);
    this.board.addEventListener('pointercancel', this.onUp);
    this.board.addEventListener('contextmenu', e => e.preventDefault());
    // Keeps iOS from reading a drag that starts at the screen edge as "go back".
    this.board.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

    this.ro = new ResizeObserver(() => {
      if (stage.clientWidth !== this.W || stage.clientHeight !== this.H) this.relayout();
    });
    this.ro.observe(stage);
  }

  destroy() {
    this.ro.disconnect();
    for (const c of this.cards.values()) clearTimeout(c.zt);
    this.board.remove();
  }

  // Recompute geometry. With { deal: pileId } every card starts gathered on that
  // pile and is dealt out in turn.
  relayout(opts = {}) {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H || !this.game.state) return;
    this.W = W; this.H = H;
    const L = this.L = this.game.layout(W, H);
    const s = this.board.style;
    s.setProperty('--cw', L.cw + 'px');
    s.setProperty('--ch', L.ch + 'px');
    s.setProperty('--cr', Math.max(3, Math.round(L.cw * 0.085)) + 'px');
    this.syncSlots();
    if (opts.deal && !reducedMotion()) {
      const P = L.piles[opts.deal] || { x: Math.round(W / 2 - L.cw / 2), y: -L.ch };
      this.syncCards();
      for (const c of this.cards.values()) {
        clearTimeout(c.zt);
        c.el.classList.add('no-anim', 'down');
        c.up = false; c.x = P.x; c.y = P.y;
        c.el.style.transform = tr(P.x, P.y);
        c.el.style.transitionDelay = '';
      }
      void this.board.offsetWidth;
      for (const c of this.cards.values()) c.el.classList.remove('no-anim');
      this.render({ stagger: 14 });
    } else {
      this.render({ instant: true });
    }
  }

  syncSlots() {
    const L = this.L, want = new Set();
    for (const pid in L.piles) {
      const P = L.piles[pid];
      if (P.slot) {
        want.add(pid);
        let s = this.slots.get(pid);
        if (!s) {
          s = el('div', { class: 'slot' });
          s.dataset.pile = pid;
          this.board.append(s);
          this.slots.set(pid, s);
        }
        if (s._glyph !== P.slot) { s.innerHTML = P.slot === true ? '' : P.slot; s._glyph = P.slot; }
        s.style.transform = tr(P.x, P.y);
      }
      if (P.count) {
        let n = this.counts.get(pid);
        if (!n) { n = el('div', { class: 'pile-count' }); this.board.append(n); this.counts.set(pid, n); }
        n.style.transform = tr(P.x, P.y + L.ch + 4);
      }
    }
    for (const [pid, s] of this.slots) if (!want.has(pid)) { s.remove(); this.slots.delete(pid); }
    for (const [pid, n] of this.counts) if (!L.piles[pid] || !L.piles[pid].count) { n.remove(); this.counts.delete(pid); }
  }

  syncCards() {
    const piles = this.game.state.piles, seen = new Set();
    for (const pid in piles) for (const v of piles[pid]) {
      const id = v >> 1;
      seen.add(id);
      if (!this.cards.has(id)) this.addCard(id);
    }
    for (const [id, c] of this.cards) if (!seen.has(id)) { clearTimeout(c.zt); c.el.remove(); this.cards.delete(id); }
  }

  addCard(id) {
    const node = makeCardEl(id);
    node.classList.add('no-anim');
    this.board.append(node);
    const c = { id, el: node, x: NaN, y: NaN, up: undefined, pile: null, index: 0, zt: 0 };
    this.cards.set(id, c);
    return c;
  }

  positions(P, cards) {
    const n = cards.length, out = new Array(n), L = this.L;
    if (P.fan === 'down') {
      const offs = [];
      let total = 0;
      for (let i = 0; i < n - 1; i++) { const o = isUp(cards[i]) ? P.dyUp : P.dyDown; offs.push(o); total += o; }
      const room = (P.maxH || this.H - P.y) - L.ch;
      const k = total > room && total > 0 ? Math.max(room / total, 0.3) : 1;
      let y = P.y;
      for (let i = 0; i < n; i++) { out[i] = { x: P.x, y: Math.round(y) }; if (i < n - 1) y += offs[i] * k; }
    } else if (P.fan === 'right') {
      const first = Math.max(0, n - (P.show || n));
      for (let i = 0; i < n; i++) out[i] = { x: P.x + Math.max(0, i - first) * P.dx, y: P.y };
    } else {
      for (let i = 0; i < n; i++) out[i] = { x: P.x, y: P.y };
    }
    return out;
  }

  setFace(c, up, animate) {
    if (c.up === up) return;
    const first = c.up === undefined;
    c.up = up;
    if (!animate || first || reducedMotion()) { c.el.classList.toggle('down', !up); return; }
    c.el.classList.add('flipping');
    setTimeout(() => c.el.classList.toggle('down', !c.up), 100);
    setTimeout(() => c.el.classList.remove('flipping'), 210);
  }

  render({ instant = false, stagger = 0 } = {}) {
    const L = this.L;
    if (!L) return;
    const gen = ++this.gen;
    const piles = this.game.state.piles;
    this.syncCards();
    const jobs = [];
    let pi = 0;
    for (const pid in L.piles) {
      const P = L.piles[pid], cards = piles[pid] || [];
      const pos = this.positions(P, cards);
      for (let i = 0; i < cards.length; i++) {
        const c = this.cards.get(cards[i] >> 1);
        c.pile = pid; c.index = i;
        jobs.push({ c, x: pos[i].x, y: pos[i].y, z: (P.z || 0) + i + 1, up: isUp(cards[i]), key: i * 64 + pi });
      }
      const badge = this.counts.get(pid);
      if (badge) badge.textContent = cards.length ? cards.length : '';
      const slot = this.slots.get(pid);
      if (slot) slot.classList.toggle('filled', cards.length > 0);
      pi++;
    }
    if (stagger) jobs.sort((a, b) => a.key - b.key);
    let n = 0;
    for (const j of jobs) {
      const c = j.c, node = c.el;
      const moved = c.x !== j.x || c.y !== j.y;
      clearTimeout(c.zt);
      if (instant || node.classList.contains('no-anim') && Number.isNaN(c.x)) {
        node.classList.add('no-anim');
        this.setFace(c, j.up, false);
        c.x = j.x; c.y = j.y;
        node.style.transform = tr(j.x, j.y);
        node.style.zIndex = j.z;
        node.style.transitionDelay = '';
        continue;
      }
      const delay = stagger && moved ? n++ * stagger : 0;
      if (delay) {
        node.style.transitionDelay = delay + 'ms';
        setTimeout(() => { if (this.gen === gen) this.setFace(c, j.up, true); }, delay);
      } else {
        node.style.transitionDelay = '';
        this.setFace(c, j.up, true);
      }
      if (moved) {
        c.x = j.x; c.y = j.y;
        node.style.zIndex = 1000 + j.z;
        node.style.transform = tr(j.x, j.y);
        c.zt = setTimeout(() => { node.style.zIndex = j.z; node.style.transitionDelay = ''; }, delay + MOVE_MS + 30);
      } else {
        node.style.zIndex = j.z;
      }
    }
    void this.board.offsetWidth;
    for (const j of jobs) j.c.el.classList.remove('no-anim');
  }

  select(ids) {
    const want = new Set(ids || []);
    for (const [id, c] of this.cards) c.el.classList.toggle('sel', want.has(id));
  }

  shake(pile, index) {
    sound.play('invalid');
    const cards = this.game.state.piles[pile] || [];
    for (let i = Math.max(0, index); i < cards.length; i++) {
      const c = this.cards.get(cards[i] >> 1);
      if (!c) continue;
      c.el.classList.remove('shake');
      void c.el.offsetWidth;
      c.el.classList.add('shake');
      setTimeout(() => c.el.classList.remove('shake'), 320);
    }
  }

  // ---- pointer input -------------------------------------------------------

  onDown(e) {
    if (this.busy || this.drag || this.game.locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const cardEl = e.target.closest('.card');
    const slotEl = cardEl ? null : e.target.closest('.slot');
    let pile, index;
    if (cardEl) {
      const c = this.cards.get(+cardEl.dataset.id);
      if (!c) return;
      pile = c.pile; index = c.index;
    } else if (slotEl) {
      pile = slotEl.dataset.pile; index = -1;
    } else return;
    e.preventDefault();
    const n = index >= 0 ? this.game.grab(pile, index) : 0;
    this.drag = { id: e.pointerId, pile, index, n, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, active: false, cards: null };
    try { this.board.setPointerCapture(e.pointerId); } catch { /* older engines */ }
  }

  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.active) {
      if (!d.n || Math.hypot(dx, dy) < 7) return;
      d.active = true;
      d.cards = this.game.state.piles[d.pile].slice(d.index).map(v => this.cards.get(v >> 1));
      d.cards.forEach((c, i) => {
        clearTimeout(c.zt);
        c.el.classList.add('drag');
        c.el.style.zIndex = 5000 + i;
        c.el.style.transitionDelay = '';
      });
    }
    d.dx = dx; d.dy = dy;
    for (const c of d.cards) c.el.style.transform = tr(c.x + dx, c.y + dy);
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    try { this.board.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    if (!d.active) {
      if (e.type === 'pointerup' && !this.busy) this.game.tap(d.pile, d.index);
      return;
    }
    for (const c of d.cards) { c.el.classList.remove('drag'); c.x += d.dx; c.y += d.dy; }
    const live = e.type === 'pointerup' && !this.busy;
    const to = live ? this.findDrop(d) : null;
    if (to) { this.game.drop(d.pile, d.index, to); return; }
    this.render();
    // A tap that wobbled a few pixels is still a tap.
    if (live && Math.hypot(d.dx, d.dy) < Math.max(14, this.L.cw * 0.3)) this.game.tap(d.pile, d.index);
  }

  // The pile the dragged cards overlap most, among those that will take them.
  findDrop(d) {
    const L = this.L, lead = d.cards[0];
    const piles = this.game.state.piles;
    const ax = lead.x, ay = lead.y, aw = L.cw, ah = L.ch;
    const slack = Math.round(L.cw * 0.3);
    let best = null, bestArea = 0;
    for (const pid in L.piles) {
      if (pid === d.pile) continue;
      const P = L.piles[pid], cards = piles[pid] || [];
      let bx = P.x, by = P.y, bw = L.cw, bh = L.ch;
      if (cards.length) {
        const pos = this.positions(P, cards), last = pos[pos.length - 1];
        bw = last.x - P.x + L.cw; bh = last.y - P.y + L.ch;
      }
      bx -= slack; by -= slack; bw += slack * 2; bh += slack * 2;
      const ox = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
      const oy = Math.min(ay + ah, by + bh) - Math.max(ay, by);
      if (ox <= 0 || oy <= 0) continue;
      const area = ox * oy;
      if (area > bestArea && this.game.canDrop(d.pile, d.index, pid)) { best = pid; bestArea = area; }
    }
    return best;
  }
}
