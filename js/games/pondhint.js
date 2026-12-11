// How Hint shows its move on Klondike's pond. Jack (2026-12-11): the old pulse was hard to
// see; by day it was teal on teal water, the raised card hardly moved, nothing joined the
// card to its place, and it faded after 2.8 s. The look is a set of dials so the options
// page can try them on the real table (setHintLook), and HINT_V1 keeps the old one.
//
//   look:     'ripple' (the old teal rings), 'ring' (a solid ring that breathes), 'lift'
//             (the cards to move rise with a deep shadow and a ring; the place is ringed),
//             'ink' (a brushed ink circle round the card and round the place)
//   color:    'vermilion' | 'indigo' | 'gold' | 'teal'
//   strength: 0..1, how bold the marks are
//   hold:     seconds the hint stays, or 0 to stay until the next move
//   arrow:    a brushed ink stroke from the card to where it goes
//   dim:      0..1, how far the other cards fade back while the hint shows
//   koi:      a koi swims under the card to move (Jack's "koi as hints")

export const HINT_V1 = { look: 'ripple', color: 'teal', strength: 0.35, hold: 2.8, arrow: false, dim: 0, koi: true };
export const HINT_LOOK = { look: 'lift', color: 'vermilion', strength: 0.7, hold: 0, arrow: true, dim: 0.25, koi: true };

// by day / by night
const COLORS = {
  vermilion: ['#cf3f2c', '#f08a6a'],
  indigo: ['#1f2d5a', '#e8f0f2'],
  gold: ['#b07a1c', '#e2b65a'],
  teal: ['#2f6f77', '#9fd0d8'],
};
const hex2 = a => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
const night = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export function setHintLook(o) { Object.assign(HINT_LOOK, o); }

const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

// A loose brushed loop round a box: a little wider than the card, open at one end, the
// stroke thick in the middle and thin where it starts and ends (two passes).
function ensoPath(x, y, w, h, pad, turn) {
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + pad, ry = h / 2 + pad;
  const pts = [];
  for (let i = 0; i <= 44; i++) {
    const t = turn + (i / 44) * Math.PI * 1.86;
    const wob = 1 + 0.025 * Math.sin(i * 1.7 + turn * 3);
    pts.push([cx + Math.cos(t) * rx * wob, cy + Math.sin(t) * ry * wob]);
  }
  return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
}

export class HintMark {
  constructor(game) {
    this.game = game;
    this.layer = null;
    this.dimmed = [];
    this.apply();
  }

  get board() { return this.game.table && this.game.table.board; }

  // The board carries the look and its colors; CSS in pond.css draws the card marks.
  apply() {
    const b = this.board;
    if (!b) return;
    const o = HINT_LOOK, k = Math.max(0, Math.min(1, o.strength));
    const c = (COLORS[o.color] || COLORS.vermilion)[night() ? 1 : 0];
    b.dataset.hint = o.look;
    b.style.setProperty('--h1', c + hex2(0.55 + 0.45 * k));
    b.style.setProperty('--h2', c + hex2(0.18 + 0.4 * k));
    b.style.setProperty('--h3', c + hex2(0.06 + 0.2 * k));
    b.style.setProperty('--hw', (1.5 + 3 * k).toFixed(1) + 'px');
    b.style.setProperty('--hl', (-6 - 6 * k).toFixed(1) + '%');
  }

  // How long the cards in cards.js keep their marks: 0 = until the next move.
  holdMs() { return HINT_LOOK.hold > 0 ? HINT_LOOK.hold * 1000 : 0; }

  // Called by the table each time a hint is shown or cleared (h null).
  drawn(h) {
    this.clear();
    if (!h || (!(h.lift && h.lift.length) && !(h.aim && h.aim.length))) return;
    this.apply();
    const T = this.game.table, L = T.L, b = this.board, o = HINT_LOOK;
    if (!L || !b) return;
    const piles = this.game.state.piles;
    const boxOfCard = v => { const c = T.cards.get(v >> 1); return c ? { x: c.x, y: c.y, w: L.cw, h: L.ch, el: c.el } : null; };
    const boxOfPile = p => {
      const cards = piles[p] || [];
      if (cards.length) return boxOfCard(cards[cards.length - 1]);
      const s = L.piles[p];
      return s ? { x: s.x, y: s.y, w: L.cw, h: L.ch, el: T.slots.get(p) } : null;
    };
    let from = null;
    if (h.lift && h.lift.length) {
      const [p, i] = h.lift[0], cards = piles[p] || [];
      from = cards[Math.max(0, i)] != null ? boxOfCard(cards[Math.max(0, i)]) : null;
      if (from) { const last = boxOfCard(cards[cards.length - 1]); if (last) from.h = last.y + last.h - from.y; }
    }
    const to = h.aim && h.aim.length ? boxOfPile(h.aim[0]) : null;

    // the other cards fade back a little
    if (o.dim > 0) {
      const keep = new Set();
      if (from && h.lift) { const [p, i] = h.lift[0]; for (const v of (piles[p] || []).slice(Math.max(0, i))) keep.add(v >> 1); }
      if (to && to.el) keep.add(to.el);
      b.style.setProperty('--hdim', String(1 - 0.6 * o.dim));
      b.classList.add('hint-dim');
      for (const [id, c] of T.cards) if (!keep.has(id) && c.el !== (to && to.el)) { c.el.classList.add('hint-back'); this.dimmed.push(c.el); }
    }

    if (o.look !== 'ink' && !o.arrow) return;
    const k = Math.max(0, Math.min(1, o.strength));
    const svg = svgEl('svg', { class: 'hint-layer', width: T.W || b.clientWidth, height: T.H || b.clientHeight });
    const stroke = 'var(--h1)';
    if (o.look === 'ink') {
      const pad = Math.max(4, L.cw * 0.09);
      for (const [box, turn] of [[from, -2.1], [to, 0.9]]) {
        if (!box) continue;
        for (const [w, a] of [[2.2 + 4 * k, 0.9], [1 + 1.5 * k, 1]]) {
          const p = svgEl('path', { d: ensoPath(box.x, box.y, box.w, box.h, pad, turn), fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: a, class: 'hint-brush', pathLength: 100 });
          svg.append(p);
        }
      }
    }
    if (o.arrow && from && to && (Math.abs(from.x - to.x) > 2 || Math.abs(from.y - to.y) > 2)) {
      // from the middle of the card's top strip to just above the place it goes
      const sx = from.x + from.w / 2, sy = from.y + Math.min(from.h, L.ch) * 0.28;
      const tx = to.x + to.w / 2, ty = to.y + to.h * 0.28;
      const dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1;
      const bend = Math.min(80, len * 0.28) * (dx >= 0 ? -1 : 1);
      const mx = (sx + tx) / 2 - (dy / len) * bend, my = (sy + ty) / 2 + (dx / len) * bend - len * 0.08;
      // stop short of the target, so the head sits on its edge
      const ex = tx - (tx - mx) * 0.12, ey = ty - (ty - my) * 0.12;
      const d = `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      const w = 2.5 + 3.5 * k;
      svg.append(svgEl('path', { d, fill: 'none', stroke: '#0a1a2a33', 'stroke-width': w + 3, 'stroke-linecap': 'round', class: 'hint-stroke shade', pathLength: 100 }));
      svg.append(svgEl('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', class: 'hint-stroke', pathLength: 100 }));
      const ang = Math.atan2(ey - my, ex - mx), hl = 9 + 8 * k;
      const hx = ex + Math.cos(ang) * hl * 0.35, hy = ey + Math.sin(ang) * hl * 0.35;
      const p1 = [hx - Math.cos(ang - 0.5) * hl, hy - Math.sin(ang - 0.5) * hl], p2 = [hx - Math.cos(ang + 0.5) * hl, hy - Math.sin(ang + 0.5) * hl];
      svg.append(svgEl('path', { d: `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${hx.toFixed(1)} ${hy.toFixed(1)} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'hint-head' }));
    }
    if (svg.childNodes.length) { b.append(svg); this.layer = svg; }
  }

  clear() {
    if (this.layer) { this.layer.remove(); this.layer = null; }
    for (const e of this.dimmed) e.classList.remove('hint-back');
    this.dimmed = [];
    if (this.board) this.board.classList.remove('hint-dim');
  }

  destroy() { this.clear(); }
}
