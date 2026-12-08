// Cat & Mouse figures for How to play and the guide: a corner of the board, played by the
// game's own rules. The mouse's moves, the pushes, the cats' steps and the catches are all
// worked out by js/games/catmouse.js; a step that expects something else throws.
//
//   map     rows of text: '.' empty, '#' wall, 'o' block, 'M' the mouse, 'C' a cat
//   script  steps, each { say, ... } with at most one of:
//             move: 'up' | 'right' | 'down' | 'left'   the mouse moves (pushing blocks ahead of it)
//             cats: true                               every loose cat takes a step
//           what must follow from it: caught: n (cats newly shut in), life: true (a cat got the mouse)
//           and any of: ring, ok, bad: [names]  ('mouse', 'cat0', or a square 'x,y' holding a block or wall)

import { W, H, EMPTY, BLOCK, WALL, DIR_NAMES, at, xy, next, moveMouse, catsStep, settle, MOUSE_SVG, CAT_SVG } from '../games/catmouse.js';

const C = 20;
const inSquare = svg => svg.replace(/<svg viewBox="0 0 40 40"( class="\w+")?>/, `<svg x="${-C * 0.46}" y="${-C * 0.46}" width="${C * 0.92}" height="${C * 0.92}" viewBox="0 0 40 40">`);
const [AWAKE, ASLEEP] = CAT_SVG.split(/(?=<svg viewBox="0 0 40 40" class="asleep">)/).map(inSquare);
const MOUSE = inSquare(MOUSE_SVG);
const BLOCK_ART = `<rect x="${-C / 2 + 1}" y="${-C / 2 + 1}" width="${C - 2}" height="${C - 2}" rx="2.8" fill="var(--cm-block)" stroke="var(--cm-block-edge)" stroke-width="1"/><path d="M${-C / 2 + 1.5} -3.3h${C - 3}M${-C / 2 + 1.5} 3.3h${C - 3}" stroke="var(--cm-block-edge)" stroke-opacity=".4" stroke-width=".7"/>`;

export function cmFig({ map, script, mode = 'play', alt, start, still, stepMs, maxW }) {
  const rows = map.length, cols = map[0].length;
  // The picture's squares sit at the top left of a real board whose other squares are wall.
  const S = { cells: new Array(W * H).fill(WALL), mouse: -1, cats: [], moves: 0, lives: 3, hist: [], board: 1 };
  const pos = i => { const [x, y] = xy(i); return [(x + 0.5) * C, (y + 0.5) * C]; };
  const items = {}, blockAt = new Map(), walls = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    const i = at(x, y);
    S.cells[i] = ch === '#' ? WALL : ch === 'o' ? BLOCK : EMPTY;
    if (ch === '#') walls.push(i);
    if (ch === 'o') { const k = 'b' + blockAt.size; blockAt.set(i, k); items[k] = { svg: BLOCK_ART, at: pos(i), box: [C, C] }; }
    if (ch === 'M') S.mouse = i;
    if (ch === 'C') S.cats.push({ at: i, home: i, sleep: false });
  }));
  if (S.mouse < 0) throw new Error('The map has no mouse');
  S.cats.forEach((c, k) => { items['cat' + k] = { svg: AWAKE, at: pos(c.at), box: [C, C] }; });
  items.mouse = { svg: MOUSE, at: pos(S.mouse), box: [C, C] };
  const wallNames = new Map();
  const named = list => (list || []).map(n => {
    if (items[n]) return n;
    const [x, y] = n.split(',').map(Number), i = at(x, y);
    if (blockAt.has(i)) return blockAt.get(i);
    if (S.cells[i] === WALL) { if (!wallNames.has(i)) { const k = 'w' + i; wallNames.set(i, k); items[k] = { svg: '', at: pos(i), box: [C, C] }; } return wallNames.get(i); }
    throw new Error('Nothing to point at on ' + n);
  });
  const steps = [];
  for (const s of script) {
    const st = { say: s.say, set: {} };
    let slept = [], life = false;
    if (s.move) {
      const d = DIR_NAMES.indexOf(s.move), from = S.mouse;
      // the row of blocks ahead of the mouse, before it moves
      const row = [];
      for (let e = next(from, d); e >= 0 && S.cells[e] === BLOCK; e = next(e, d)) row.push(e);
      if (!moveMouse(S, d)) throw new Error('The mouse can’t move ' + s.move);
      for (const e of row.reverse()) { const k = blockAt.get(e), to = next(e, d); blockAt.delete(e); blockAt.set(to, k); st.set[k] = { at: pos(to) }; }
      st.set.mouse = { at: pos(S.mouse) };
      slept = S.cats.length ? settle(S) : [];      // a picture with no cats isn't a board won
    }
    if (s.cats) {
      const r = catsStep(S);
      slept = r.slept; life = !!r.caught;
    }
    S.cats.forEach((c, k) => { st.set['cat' + k] = { at: pos(c.at), svg: c.sleep ? ASLEEP : AWAKE, hide: xy(c.at)[0] >= cols || xy(c.at)[1] >= rows }; });
    if ((s.caught || 0) !== slept.length) throw new Error(`"${s.say}": ${slept.length} cats were caught, not ${s.caught || 0}`);
    if (!!s.life !== life) throw new Error(`"${s.say}": ${life ? 'a cat reached the mouse' : 'no cat reached the mouse'}`);
    st.ring = named(s.ring); st.ok = named(s.ok); st.bad = named(s.bad);
    steps.push(st);
  }
  // The paper, its faint grid, and the walls.
  let ground = `<rect width="${cols * C}" height="${rows * C}" rx="2.5" fill="var(--cm-ground)" stroke="#0003" stroke-width=".5"/>`;
  for (let x = 1; x < cols; x++) ground += `<path d="M${x * C} 0v${rows * C}" stroke="var(--cm-line)" stroke-width=".5"/>`;
  for (let y = 1; y < rows; y++) ground += `<path d="M0 ${y * C}h${cols * C}" stroke="var(--cm-line)" stroke-width=".5"/>`;
  for (const i of walls) { const [x, y] = pos(i); ground += `<rect x="${x - C / 2 + 0.4}" y="${y - C / 2 + 0.4}" width="${C - 0.8}" height="${C - 0.8}" rx="2" fill="var(--cm-wall)"/>`; }
  return { kind: 'scene', mode, alt, start, still, stepMs, cls: 'fig-cm', bg: '#efe7d2', view: [-4, -4, cols * C + 8, rows * C + 8], maxW: maxW || Math.min(300, cols * C * 2.2), ground, items, steps, end: { won: !!S.won, lives: S.lives, mouse: xy(S.mouse), cats: S.cats.map(c => ({ at: xy(c.at), sleep: c.sleep })) } };
}
