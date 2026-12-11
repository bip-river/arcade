// Nonograms figures for How to play and the guide: a small piece of linen with its clue
// numbers, and squares stitched, crossed off or blooming into colour by the game's rules.
//
//   rows    the picture, as in js/games/nonopics.js ('.' empty, a letter a thread colour);
//           the clues come from it
//   board   optional, what's marked at the start: rows of '#' (filled), 'x' (crossed), '.'
//   script  steps, each { say, ... } with any of:
//             fill: [[r, c], ...]   squares stitched (a finger taps the first)
//             cross: [[r, c], ...]  squares crossed off
//             row: r | col: c       the line worked out from the picture: filled where it is,
//                                   crossed elsewhere
//             band: ['row' | 'col', i]   the line ringed, clue and all
//             run: [r, c, length]   an outline where a run could sit (in a row)
//             bloom: true           the whole picture in its colours
// A step that fills a square the picture leaves empty throws as the figure is built.

import { cluesOf } from '../solve/nonogram.js';
import { THREADS } from '../games/nonopics.js';

const C = 16, THREAD = '#2d3a5a';
const stitch = ink => `<path d="M${-C / 2 + 3} ${-C / 2 + 3}L${C / 2 - 3} ${C / 2 - 3}M${C / 2 - 3} ${-C / 2 + 3}L${-C / 2 + 3} ${C / 2 - 3}" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
const DOT = '<rect x="-1.3" y="-1.3" width="2.6" height="2.6" fill="#9c8c6c"/>';
const NONE = '<rect x="-1" y="-1" width="2" height="2" fill="none"/>';

export function ngFig({ rows, board, script, mode = 'play', alt, start, still, stepMs }) {
  const H = rows.length, W = rows[0].length;
  const pic = rows.map(r => [...r].map(ch => (ch === '.' ? 0 : 1)));
  const clues = cluesOf(pic);
  const maxR = Math.max(1, ...clues.rows.map(c => c.length)), maxC = Math.max(1, ...clues.cols.map(c => c.length));
  const left = maxR * 9 + 8, top = maxC * 11 + 6;
  const at = (r, c) => [left + c * C + C / 2, top + r * C + C / 2];
  const state = Array.from({ length: H }, (_, r) => Array.from({ length: W }, (_, c) => (board ? board[r][c] : '.')));
  const look = (r, c, bloom) => (state[r][c] === '#' ? stitch(bloom ? THREADS[rows[r][c]] : THREAD) : state[r][c] === 'x' ? DOT : NONE);

  let ground = `<rect x="0" y="0" width="${left + W * C + 4}" height="${top + H * C + 4}" rx="4" fill="#e3d6b9"/>`
    + `<rect x="${left}" y="${top}" width="${W * C}" height="${H * C}" fill="#efe5cf"/>`;
  for (let i = 0; i <= W; i++) ground += `<path d="M${left + i * C} ${top}v${H * C}" stroke="${i % 5 ? '#0000001a' : '#c6b48f'}" stroke-width="${i % 5 ? 0.6 : 1}"/>`;
  for (let i = 0; i <= H; i++) ground += `<path d="M${left} ${top + i * C}h${W * C}" stroke="${i % 5 ? '#0000001a' : '#c6b48f'}" stroke-width="${i % 5 ? 0.6 : 1}"/>`;
  const num = (x, y, v) => `<text x="${x}" y="${y}" font-size="10" text-anchor="middle" dominant-baseline="central" fill="#3b2f22" font-family="Georgia, serif">${v}</text>`;
  clues.rows.forEach((cl, r) => { const l = cl.length ? cl : [0]; l.forEach((v, j) => { ground += num(left - 6 - (l.length - 1 - j) * 9, top + r * C + C / 2 + 0.5, v); }); });
  clues.cols.forEach((cl, c) => { const l = cl.length ? cl : [0]; l.forEach((v, j) => { ground += num(left + c * C + C / 2, top - 6 - (l.length - 1 - j) * 11, v); }); });

  const items = {};
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) items[`s${r}_${c}`] = { svg: look(r, c), at: at(r, c), box: [C, C] };
  const steps = [];
  for (const s of script) {
    const st = { say: s.say, set: {} };
    const put = (r, c, v) => {
      if (v === '#' && !pic[r][c]) throw new Error(`Square ${r},${c} is empty in the picture`);
      state[r][c] = v;
      st.set[`s${r}_${c}`] = { svg: look(r, c) };
    };
    for (const [r, c] of s.fill || []) put(r, c, '#');
    for (const [r, c] of s.cross || []) put(r, c, 'x');
    if (s.row != null) for (let c = 0; c < W; c++) put(s.row, c, pic[s.row][c] ? '#' : 'x');
    if (s.col != null) for (let r = 0; r < H; r++) put(r, s.col, pic[r][s.col] ? '#' : 'x');
    const first = (s.fill || [])[0] || (s.row != null ? [s.row, pic[s.row].indexOf(1)] : s.col != null ? [pic.findIndex(r => r[s.col]), s.col] : null);
    if (first && first[1] >= 0 && first[0] >= 0) { st.tap = at(first[0], first[1]); st.tapQuiet = true; }
    if (s.bloom) for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (state[r][c] === 'x') state[r][c] = '.';
      st.set[`s${r}_${c}`] = { svg: state[r][c] === '#' ? stitch(THREADS[rows[r][c]]) : NONE };
    }
    let marks = '';
    if (s.band) {
      const [k, i] = s.band;
      marks += k === 'row' ? `<rect x="1" y="${top + i * C}" width="${left + W * C - 1}" height="${C}" fill="#b2452c" fill-opacity=".18"/>`
        : `<rect x="${left + i * C}" y="1" width="${C}" height="${top + H * C - 1}" fill="#b2452c" fill-opacity=".18"/>`;
    }
    if (s.run) { const [r, c, n] = s.run; marks += `<rect x="${left + c * C + 1.5}" y="${top + r * C + 1.5}" width="${n * C - 3}" height="${C - 3}" rx="3" fill="none" stroke="#b2452c" stroke-width="1.6" stroke-dasharray="3 2"/>`; }
    if (marks) st.marks = marks;
    steps.push(st);
  }
  const w = left + W * C + 4, h = top + H * C + 4;
  return { kind: 'scene', mode, alt, start, still, stepMs, view: [-2, -2, w + 4, h + 4], maxW: Math.min(260, w * 1.6), tapR: 6, ground, items, steps, end: { board: state.map(r => r.join('')) } };
}
