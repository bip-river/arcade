// The games on the launcher. Emblems are drawn here as small inline SVGs.

import { store, stats } from '../core/store.js';
import { fmtNum, fmtTime } from '../core/util.js';
import { SUIT_PATHS } from '../core/cards.js';
import { winsVsComputer } from '../core/opponents.js';
import { EMBLEM as DICE } from './liarsdiceart.js';
import { EMBLEM as RIBBON } from './blueribbonart.js';
import { EMBLEM as ORRERY } from './pinballart.js';
import { EMBLEM as REVERSI } from './reversiart.js';

const INK = '#1c1917', RED = '#a52a21', PAPER = '#f8f3e4';
const svg = body => `<svg viewBox="0 0 60 60" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
const suit = (i, x, y, size, color) =>
  `<path d="${SUIT_PATHS[i]}" transform="translate(${x} ${y}) scale(${size / 100})" fill="${color}" stroke="none"/>`;
const card = (x, y, w = 22, h = 30) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${PAPER}"/>`;

const wins = keys => keys.reduce((n, k) => n + stats.get(k).won, 0);
const won = n => (n ? `Won ${fmtNum(n)}` : null);
// For a game in the Board and table family: games won against the computer, at any level.
export const vsNote = id => won(winsVsComputer(id));

// The launcher's families, in order, each with its games in order. Every game in GAMES
// belongs to exactly one family (tests/registry.test.mjs checks). These are the same
// families planned for the App Store apps; each game keeps its own art and Scores.
// A family's `sub` is a short, plain line (2 to 4 words); a game's card line shouldn't
// repeat it.
export const SECTIONS = [
  { id: 'solitaire', name: 'Solitaire', sub: 'Clear the table', games: ['klondike', 'freecell', 'pyramid', 'golf', 'spider', 'mahjong'] },
  { id: 'board', name: 'Board and table', sub: 'Computer or a friend',
    games: ['tictactoe', 'checkers', 'reversi', 'dominoes', 'hearts', 'liarsdice', 'backgammon', 'chess', 'go', 'blueribbon'] },
  { id: 'puzzles', name: 'Puzzles', sub: 'Work it out', games: ['mines', '2048', 'sudoku', 'pipes', 'slide', 'catmouse', 'nonogram'] },
  { id: 'motion', name: 'Motion', sub: 'Tilt, steer and aim',
    games: ['blocks', 'bubbles', 'chimes', 'walls', 'slalom', 'labyrinth', 'marblerun', 'escape', 'powder'] },
  { id: 'pinball', name: 'Pinball', sub: 'Flip and light the stars', games: ['pinball'] },
  { id: 'toys', name: 'Music toys', sub: 'Make your own music', games: ['belldrops', 'marblewheel'] },
];

// The family a game belongs to.
export const familyOf = id => SECTIONS.find(s => s.games.includes(id)) || null;

export const GAMES = [
  {
    id: 'klondike', name: 'Klondike', blurb: 'Draw 1 or 3',
    load: () => import('./klondike.js'),
    note: () => won(wins(['klondike-1', 'klondike-3'])),
    emblem: svg(card(8, 7) + card(19, 15) + card(30, 23) + suit(3, 35, 32, 12, INK)),
  },
  {
    id: 'freecell', name: 'FreeCell', blurb: 'Numbered deals',
    load: () => import('./freecell.js'),
    note: () => won(wins(['freecell'])),
    emblem: svg(
      [5, 18, 31, 44].map(x => `<rect x="${x}" y="6" width="11" height="15" rx="2" stroke-dasharray="2.2 2.2"/>`).join('') +
      card(19, 26) + suit(2, 24, 35, 12, RED)),
  },
  {
    id: 'pyramid', name: 'Pyramid', blurb: 'Pairs make 13',
    load: () => import('./pyramid.js'),
    note: () => won(wins(['pyramid'])),
    emblem: svg(
      card(23, 5, 14, 19) +
      card(15, 18, 14, 19) + card(31, 18, 14, 19) +
      card(7, 31, 14, 19) + card(23, 31, 14, 19) + card(39, 31, 14, 19) +
      suit(1, 27, 37, 6, RED)),
  },
  {
    id: 'golf', name: 'Golf', blurb: 'One up or down',
    load: () => import('./golf.js'),
    note: () => won(wins(['golf', 'golf-wrap'])),
    emblem: svg(
      `<path d="M8 50Q30 38 52 50"/><path d="M28 44V9"/>` +
      `<path d="M28 9 46 15.5 28 22Z" fill="${RED}" stroke="${RED}"/>` +
      `<circle cx="39" cy="45" r="2.6" fill="${PAPER}"/>`),
  },
  {
    id: 'spider', name: 'Spider', blurb: '1, 2 or 4 suits',
    load: () => import('./spider.js'),
    note: () => won(wins(['spider-1', 'spider-2', 'spider-4'])),
    emblem: svg(
      card(9, 22) + card(20, 26) + card(31, 30) + suit(3, 36, 39, 12, INK) +
      `<path d="M47 4V15"/><circle cx="47" cy="18" r="3" fill="${INK}"/>` +
      `<path d="M44 16 39 13M44 18H38M44 20 39 23M50 16 55 13M50 18H56M50 20 55 23"/>`),
  },
  {
    id: 'mines', name: 'Mines', blurb: 'Three sizes',
    load: () => import('./mines.js'),
    note: () => {
      const lvl = store.get('opt:mines:level', 'beginner');
      const t = stats.get('mines-' + lvl).bestTime;
      return t == null ? null : `Best ${fmtTime(t)}`;
    },
    emblem: svg(
      `<g stroke-width="2.4"><path d="M30 12v40M10 32h40M16 18l28 28M44 18 16 46"/></g>` +
      `<circle cx="30" cy="32" r="12.5" fill="${INK}"/><circle cx="25.5" cy="27.5" r="3" fill="${PAPER}" stroke="none"/>`),
  },
  {
    id: '2048', name: '2048', blurb: 'Slide and double',
    load: () => import('./g2048.js'),
    note: () => {
      const b = store.get('2048:best', 0);
      return b ? `Best ${fmtNum(b)}` : null;
    },
    emblem: svg(
      `<rect x="8" y="8" width="20" height="20" rx="3.5" fill="#efe6cb"/>` +
      `<rect x="32" y="8" width="20" height="20" rx="3.5" fill="#dcbb6c"/>` +
      `<rect x="8" y="32" width="20" height="20" rx="3.5" fill="#c67a36"/>` +
      `<rect x="32" y="32" width="20" height="20" rx="3.5" fill="${RED}"/>`),
  },
  {
    id: 'mahjong', name: 'Mahjong', blurb: 'Tiles in pairs',
    load: () => import('./mahjong.js'),
    note: () => won(wins(['mahjong-tower', 'mahjong-steps', 'mahjong-gate', 'mahjong-castle'])),
    emblem: svg(
      `<g transform="translate(-7.500 -7.500) scale(1.25)"><rect x="25" y="20" width="24" height="32" rx="3.5" fill="#b8944d"/><rect x="22" y="17" width="24" height="32" rx="3.5" fill="${PAPER}"/>` +
      `<rect x="13" y="10" width="24" height="32" rx="3.5" fill="#b8944d"/><rect x="10" y="7" width="24" height="32" rx="3.5" fill="${PAPER}"/>` +
      `<circle cx="22" cy="23" r="6.2" stroke="#213a5c" stroke-width="3"/><circle cx="22" cy="23" r="1.9" fill="#213a5c" stroke="none"/>` +
      `<g stroke="#1e6b4a" stroke-width="2.6"><path d="M39 43.500v-5M43 43.500v-5"/></g></g>`),
  },
  {
    id: 'sudoku', name: 'Sudoku', blurb: 'One to nine, once each',
    load: () => import('./sudoku.js'),
    note: () => { const d = store.get('sudoku:solved', {}); const n = Object.values(d).reduce((a, m) => a + Object.keys(m).length, 0); return n ? `Solved ${fmtNum(n)}` : null; },
    emblem: svg(
      `<rect x="7" y="7" width="46" height="46" rx="5" fill="#fdfdf9" stroke="#1d3c87" stroke-width="2.2"/>` +
      `<path d="M22.300 8V52M37.700 8V52M8 22.300H52M8 37.700H52" stroke="#1d3c87" stroke-width="1.4"/>` +
      `<g fill="#1d3c87" stroke="none" font-family="Libre Caslon Text, Georgia, serif" font-weight="700" font-size="12" text-anchor="middle">` +
      `<text x="15" y="19.500">5</text><text x="45" y="34.800">3</text><text x="30" y="50">9</text></g>` +
      `<text x="30" y="34.800" fill="#3f6fc0" stroke="none" font-family="Libre Caslon Text, Georgia, serif" font-size="12" text-anchor="middle">7</text>`),
  },
  {
    id: 'pipes', name: 'Pipes', blurb: 'Race the water',
    load: () => import('./pipes.js'),
    note: () => {
      const s = stats.get('pipes-clock');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(
      `<path d="M8 20H30A12 12 0 0 1 42 32V52" stroke="#5c3d1c" stroke-width="13"/>` +
      `<path d="M8 20H30A12 12 0 0 1 42 32V52" stroke="#c9a55b" stroke-width="10"/>` +
      `<path d="M8 20H30A12 12 0 0 1 38.5 23.5" stroke="#2f6fae" stroke-width="5"/>` +
      `<circle cx="11" cy="20" r="7" fill="#c9a55b" stroke="#5c3d1c" stroke-width="2"/><circle cx="11" cy="20" r="4.2" fill="#2f6fae" stroke="none"/>`),
  },
  {
    id: 'blocks', name: 'Blocks', blurb: 'Fill the rows',
    load: () => import('./blocks.js'),
    note: () => {
      const s = stats.get('blocks');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(
      [[19, 8, '#6b3f73'], [19, 19, '#6b3f73'], [30, 19, '#6b3f73'],
        [8, 41, '#2f5f96'], [19, 41, '#2f5f96'], [30, 41, '#a52a21'], [41, 41, '#a52a21'], [41, 30, '#a52a21']]
        .map(([x, y, c]) => `<rect x="${x}" y="${y}" width="11" height="11" rx="2.2" fill="${c}"/>`).join('') +
      `<path d="M8 52.500H52" stroke-width="2.2"/>`),
  },
  {
    id: 'labyrinth', name: 'Labyrinth', blurb: 'Tilt to roll',
    load: () => import('./labyrinth.js'),
    note: () => {
      const far = store.get('labyrinth:far', 1);
      return far > 1 ? `Board ${fmtNum(far)}` : null;
    },
    emblem: svg(
      `<rect x="7" y="7" width="46" height="46" rx="5" fill="#e3c590"/>` +
      `<g stroke="#5a3a22" stroke-width="3.4"><path d="M7 22H32M44 22H53M20 37H42V28M20 37V46"/></g>` +
      `<circle cx="44" cy="45" r="4.6" fill="${INK}" stroke="none"/>` +
      `<circle cx="15" cy="14" r="4.6" fill="#c9ced3" stroke="#6d747b" stroke-width="1.2"/><circle cx="13.600" cy="12.600" r="1.4" fill="#fff" stroke="none"/>`),
  },
  {
    id: 'pinball', name: 'Orrery', blurb: 'A table under the stars',
    load: () => import('./pinball.js'),
    note: () => {
      const s = stats.get('pinball');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(ORRERY(INK)),
  },
  {
    id: 'tictactoe', name: 'Tic-tac-toe', blurb: 'Three in a row',
    load: () => import('./tictactoe.js'),
    note: () => vsNote('tictactoe'),
    emblem: svg(
      `<rect x="7" y="7" width="46" height="46" rx="4" fill="#353e45" stroke="#6b4a2b" stroke-width="3"/>` +
      `<g stroke="#ecebe4" stroke-width="1.5"><path d="M23 12v36M37 12v36M12 23h36M12 37h36"/></g>` +
      `<g stroke="#f3f2ec" stroke-width="2.2"><path d="M13.500 13.500l6 6M19.500 13.500l-6 6M27 27l6 6M33 27l-6 6"/></g>` +
      `<g stroke="#f0d67a" stroke-width="2.2"><circle cx="44" cy="16.500" r="3.400"/><circle cx="16.500" cy="44" r="3.400"/></g>`),
  },
  {
    id: 'catmouse', name: 'Cat & Mouse', blurb: 'Box in the cats',
    load: () => import('./catmouse.js'),
    note: () => { const n = store.get('catmouse:top', 0); return n ? `Cleared ${fmtNum(n)}` : null; },
    emblem: svg(
      `<rect x="6" y="34" width="14" height="14" rx="2.5" fill="#d9bf86"/><rect x="20" y="34" width="14" height="14" rx="2.5" fill="#d9bf86"/><rect x="34" y="34" width="14" height="14" rx="2.5" fill="#d9bf86"/>` +
      `<path d="M20 22 19 8l9 6zM44 22l1-14-9 6z" fill="${RED}"/><ellipse cx="32" cy="22" rx="12" ry="10.5" fill="${RED}"/>` +
      `<g fill="${INK}" stroke="none"><ellipse cx="27" cy="21" rx="1.8" ry="2.5"/><ellipse cx="37" cy="21" rx="1.8" ry="2.5"/></g>`),
  },
  {
    id: 'slide', name: 'Sliding blocks', blurb: 'Free the red block',
    load: () => import('./slide.js'),
    note: () => { const n = Object.keys(store.get('slide:best', {})).length; return n ? `Solved ${fmtNum(n)}` : null; },
    emblem: svg(
      `<rect x="5" y="5" width="50" height="50" rx="5" fill="#33241a" stroke="none"/><rect x="52" y="24" width="6" height="12" fill="#33241a" stroke="none"/>` +
      `<g stroke="none"><rect x="9" y="9" width="12" height="26" rx="2.5" fill="#c79a63"/><rect x="24" y="9" width="27" height="12" rx="2.5" fill="#c79a63"/>` +
      `<rect x="9" y="38" width="27" height="12" rx="2.5" fill="#c79a63"/><rect x="39" y="24" width="12" height="26" rx="2.5" fill="#c79a63"/>` +
      `<rect x="24" y="24" width="12" height="11" rx="2.5" fill="${RED}"/></g>`),
  },
  {
    id: 'nonogram', name: 'Nonograms', blurb: 'Numbers make a picture',
    load: () => import('./nonogram.js'),
    note: () => { const n = Object.keys(store.get('nonogram:done', {})).length; return n ? `Stitched ${fmtNum(n)}` : null; },
    emblem: svg(
      `<rect x="5" y="5" width="50" height="50" rx="4" fill="#efe5cf" stroke="#c6b48f"/>` +
      `<path d="M18.5 10.5l6 6m0 -6l-6 6M36.5 10.5l6 6m0 -6l-6 6M9.5 19.5l6 6m0 -6l-6 6M18.5 19.5l6 6m0 -6l-6 6M27.5 19.5l6 6m0 -6l-6 6M36.5 19.5l6 6m0 -6l-6 6M45.5 19.5l6 6m0 -6l-6 6M9.5 28.5l6 6m0 -6l-6 6M18.5 28.5l6 6m0 -6l-6 6M27.5 28.5l6 6m0 -6l-6 6M36.5 28.5l6 6m0 -6l-6 6M45.5 28.5l6 6m0 -6l-6 6M18.5 37.5l6 6m0 -6l-6 6M27.5 37.5l6 6m0 -6l-6 6M36.5 37.5l6 6m0 -6l-6 6M27.5 46.5l6 6m0 -6l-6 6" stroke="${RED}" stroke-width="2.2"/>`),
  },
  {
    id: 'bubbles', name: 'Bubbles', blurb: 'Aim, bounce, pop',
    load: () => import('./bubbles.js'),
    note: () => {
      const s = stats.get('bubbles');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(
      `<circle cx="18" cy="15" r="10" fill="#b5372c"/><circle cx="40" cy="15" r="10" fill="#2f6fae"/>` +
      `<circle cx="29" cy="34" r="10" fill="#2f6fae"/>` +
      `<path d="M30 55 36 46" stroke-dasharray="1 4.500" stroke-width="2.200"/><circle cx="22" cy="52" r="5.500" fill="#dcb04c"/>`),
  },
  {
    id: 'chimes', name: 'Chimes', blurb: 'Every brick a note',
    load: () => import('./chimes.js'),
    note: () => {
      const s = stats.get('chimes');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(
      `<rect x="6" y="6" width="48" height="48" rx="5" fill="#13123a" stroke="none"/>` +
      [[9, 11, '#b07cf0'], [22, 11, '#7d86f4'], [35, 11, '#5fb2f2'], [9, 18, '#55d6c6'], [35, 18, '#7fdc7a'], [22, 25, '#f0c35a']]
        .map(([x, y, c]) => `<rect x="${x}" y="${y}" width="11" height="5" rx="1.6" fill="${c}" stroke="none"/>`).join('') +
      `<path d="M30 49 42 33 47 40" stroke="#f0c35a" stroke-opacity=".7" stroke-width="1.4" fill="none"/>` +
      `<circle cx="42" cy="33" r="2.4" fill="#fffbea" stroke="none"/><rect x="20" y="48" width="20" height="3" rx="1.5" fill="#eef0ff" stroke="none"/>`),
  },
  {
    id: 'slalom', name: 'Slalom', blurb: 'Through the gates',
    load: () => import('./slalom.js'),
    note: () => {
      const n = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(c => stats.get('slalom-c' + c).bestTime != null).length;
      const open = stats.get('slalom-open').bestScore;
      return n ? `${n} of 12 courses` : open ? `Best ${fmtNum(open)} gates` : null;
    },
    emblem: svg(
      `<path d="M22 4C22 18 44 20 40 32S18 42 24 56" stroke="#a9bccd" stroke-width="3.4"/>` +
      `<path d="M11 24V11" stroke-width="2"/><path d="M11 11l9 3.200-9 3.600Z" fill="${RED}" stroke="${RED}"/>` +
      `<path d="M33 24V11" stroke-width="2"/><path d="M33 11l-9 3.200 9 3.600Z" fill="${RED}" stroke="${RED}"/>` +
      `<path d="M28 50V37" stroke-width="2"/><path d="M28 37l9 3.200-9 3.600Z" fill="#213a5c" stroke="#213a5c"/>` +
      `<path d="M50 50V37" stroke-width="2"/><path d="M50 37l-9 3.200 9 3.600Z" fill="#213a5c" stroke="#213a5c"/>`),
  },
  {
    id: 'walls', name: 'Walls', blurb: 'Fence the balls in',
    load: () => import('./walls.js'),
    note: () => {
      const s = stats.get('walls');
      return s.bestScore == null ? null : `Best ${fmtNum(s.bestScore)}`;
    },
    emblem: svg(
      `<rect x="8" y="6" width="44" height="48" fill="#141a26" stroke="#15120f" stroke-width="2.4"/>` +
      `<g stroke="#15120f" stroke-width="1.4"><rect x="9.500" y="7.500" width="14" height="13" fill="#1f4f9c"/><rect x="9.500" y="20.500" width="14" height="18" fill="#a3262a"/><rect x="9.500" y="38.500" width="14" height="14" fill="#d9a02b"/>` +
      `<rect x="26.500" y="38.500" width="12" height="14" fill="#2b7d55"/><rect x="38.500" y="38.500" width="12" height="14" fill="#6b3a8c"/></g>` +
      `<path d="M25 8V52M26 37H51" stroke="#3d3c3f" stroke-width="3"/>` +
      `<circle cx="39" cy="22" r="6.500" fill="#f3c552" stroke="none" opacity=".45"/><circle cx="39" cy="22" r="3.200" fill="#fffbe0" stroke="none"/>`),
  },
  {
    id: 'powder', name: 'Powder', blurb: 'Tilt to ski or board',
    load: () => import('./powder.js'),
    note: () => {
      const b = Math.max(stats.get('powder-endless-skis').bestScore || 0, stats.get('powder-endless-board').bestScore || 0);
      return b ? `Best ${fmtNum(b)} m` : null;
    },
    emblem: svg(
      `<path d="M4 50 24 16 34 30 41 21 56 50Z" fill="#b9c8d6"/><path d="M24 16 18.500 25.500 23 23.500 26 27 29.500 23.500Z" fill="${PAPER}" stroke-width="1.2"/>` +
      `<path d="M4 50H56" /><g stroke="#a9bccd" stroke-width="1.4"><path d="M27 32Q20 38 29 42T26 50"/><path d="M30 32Q23 38 32 42T29 50"/></g>` +
      `<path d="M46 50V39M46 34 50.500 44H41.500Z" stroke="#17493a" fill="#1e5a43" stroke-width="1.2"/>`),
  },
  {
    id: 'marblerun', name: 'Marble run', blurb: 'Tilt, roll, don’t fall',
    load: () => import('./marblerun.js'),
    note: () => {
      const s = stats.get('marblerun-race');
      return s.bestScore != null ? 'Race finished' : s.cleared ? `Best ${s.cleared} of 8 courses` : null;
    },
    emblem: svg(
      `<path d="M14 6C14 22 44 16 44 30S18 36 18 50" stroke="#8a6a3c" stroke-width="15" stroke-linecap="round"/>` +
      `<path d="M14 6C14 22 44 16 44 30S18 36 18 50" stroke="#e0c48f" stroke-width="11" stroke-linecap="round"/>` +
      `<circle cx="40" cy="27" r="6.5" fill="#b9c0c6" stroke="#1c1917" stroke-width="1.6"/><circle cx="38" cy="25" r="2" fill="#ffffff" stroke="none"/>`),
  },
  {
    id: 'escape', name: 'Escape', blurb: 'Tilt to walk',
    load: () => import('./escape.js'),
    note: () => {
      const top = store.get('escape:rooms', {}).top || 0;
      return top ? (top >= 30 ? 'All 30 cleared' : `Room ${top + 1}`) : null;
    },
    emblem: svg(
      `<path d="M8 8H52V52H8ZM8 24H26M38 24H52M26 24V38M26 38H38" stroke="#675d4f" stroke-width="4" stroke-linecap="square"/>` +
      `<path d="M26 24H38" stroke="#c9a55b" stroke-width="5" stroke-linecap="butt"/>` +
      `<circle cx="18" cy="42" r="5.5" fill="#f3d48a"/>` +
      `<g stroke="#a52a21" stroke-width="2.4"><circle cx="38" cy="15.500" r="3"/><path d="M41 15.500h7M46 15.500v3"/></g>`),
  },
  {
    id: 'dominoes', name: 'Dominoes', blurb: 'Match the ends',
    load: () => import('./dominoes.js'),
    note: () => vsNote('dominoes'),
    emblem: svg(
      `<g transform="rotate(-14 30 30)"><rect x="9" y="19" width="42" height="22" rx="4" fill="#b8944d" stroke="none"/><rect x="9" y="17" width="42" height="22" rx="4" fill="${PAPER}"/>` +
      `<path d="M30 21v14" stroke-width="1"/>` +
      [[15, 23], [25, 33], [20, 28], [35, 23], [45, 23], [35, 33], [45, 33], [40, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${INK}" stroke="none"/>`).join('') + `</g>`),
  },
  {
    id: 'hearts', name: 'Hearts', blurb: 'Dodge the queen',
    load: () => import('./hearts.js'),
    note: () => vsNote('hearts'),
    emblem: svg(
      `<g transform="rotate(-12 24 32)">${card(9, 14, 24, 33)}${suit(2, 14, 21, 14, RED)}</g>` +
      `<g transform="rotate(10 36 32)">${card(27, 12, 24, 33)}<text x="31" y="24" font-size="10" font-family="Georgia,serif" fill="${INK}" stroke="none">Q</text>${suit(3, 32, 27, 14, INK)}</g>`),
  },
  {
    id: 'checkers', name: 'Checkers', blurb: 'Jump to capture',
    load: () => import('./checkers.js'),
    note: () => vsNote('checkers'),
    emblem: svg(
      `<rect x="8" y="8" width="44" height="44" rx="3" fill="#dcbf8a"/>` +
      `<path d="M30 8h22v22H30zM8 30h22v22H8z" fill="#5a3a1e" stroke="none"/><rect x="8" y="8" width="44" height="44" rx="3"/>` +
      `<circle cx="41" cy="20.500" r="7.500" fill="${PAPER}"/><circle cx="41" cy="19" r="7.500" fill="${PAPER}"/><circle cx="41" cy="19" r="4.200" stroke-width="1"/>` +
      `<circle cx="19" cy="42.500" r="7.500" fill="${RED}"/><circle cx="19" cy="41" r="7.500" fill="${RED}"/><circle cx="19" cy="41" r="4.200" stroke-width="1"/>`),
  },
  {
    id: 'reversi', name: 'Reversi', blurb: 'Trap and turn',
    load: () => import('./reversi.js'),
    note: () => vsNote('reversi'),
    emblem: REVERSI,
  },
  {
    id: 'liarsdice', name: 'Liar’s Dice', blurb: 'Bid, bluff, call',
    load: () => import('./liarsdice.js'),
    note: () => vsNote('liarsdice'),
    emblem: svg(DICE(INK, RED, PAPER)),
  },
  {
    id: 'chess', name: 'Chess', blurb: 'Checkmate the king',
    load: () => import('./chess.js'),
    note: () => vsNote('chess'),
    emblem: svg(
      `<path d="M12 50H48L44 44H16Z" fill="${PAPER}"/>` +
      `<path d="M17 44C16 35 21 30 29 24C25 25 22 27 18 26C15 26 12 24 12 20C12 17 15 14 19 9C22 5 25 2 28 1L29 -5L35 0C46 4 51 20 47 44Z" transform="translate(0 6) scale(.98)" fill="${PAPER}"/>` +
      `<circle cx="24.500" cy="15" r="1.300" fill="${INK}" stroke="none"/>`),
  },
  {
    id: 'go', name: 'Go', blurb: 'Surround the most',
    load: () => import('./go.js'),
    note: () => vsNote('go'),
    emblem: svg(
      `<rect x="6" y="6" width="48" height="48" rx="5" fill="#d9ae62" stroke="#7a5524"/>` +
      `<path d="M18 6V54M30 6V54M42 6V54M6 18H54M6 30H54M6 42H54" stroke="#3d2a12" stroke-width="1"/>` +
      `<circle cx="18" cy="30" r="5.4" fill="${INK}" stroke="none"/><circle cx="30" cy="18" r="5.4" fill="${INK}" stroke="none"/>` +
      `<circle cx="30" cy="30" r="5.4" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><circle cx="42" cy="30" r="5.4" fill="${INK}" stroke="none"/>` +
      `<circle cx="42" cy="42" r="5.4" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`),
  },
  {
    id: 'backgammon', name: 'Backgammon', blurb: 'Race them home',
    load: () => import('./backgammon.js'),
    note: () => vsNote('backgammon'),
    emblem: svg(
      `<rect x="6" y="9" width="48" height="42" rx="4" fill="#1e5a43" stroke="#3b2416" stroke-width="3"/>` +
      `<g stroke="none"><path d="M10 12h8l-4 16z" fill="#cdb27a"/><path d="M20 12h8l-4 16z" fill="#2d1d14"/><path d="M32 12h8l-4 16z" fill="#cdb27a"/><path d="M42 12h8l-4 16z" fill="#2d1d14"/>` +
      `<path d="M10 48h8l-4-16z" fill="#2d1d14"/><path d="M20 48h8l-4-16z" fill="#cdb27a"/><path d="M32 48h8l-4-16z" fill="#2d1d14"/><path d="M42 48h8l-4-16z" fill="#cdb27a"/></g>` +
      `<circle cx="14" cy="43" r="4.2" fill="${PAPER}" stroke-width="1.2"/><circle cx="46" cy="17" r="4.2" fill="${RED}" stroke-width="1.2"/>`),
  },
  {
    id: 'blueribbon', name: 'Blue Ribbon', blurb: 'A county fair mystery',
    load: () => import('./blueribbon.js'),
    note: () => vsNote('blueribbon'),
    emblem: svg(RIBBON),
  },
  {
    // A music toy (toy: true): no Score plays under it, and its menu has no Music.
    id: 'belldrops', name: 'Bell drops', blurb: 'Marbles ring the bells', toy: true,
    load: () => import('./belldrops.js'),
    note: () => {
      const k = store.get('belldrops:kept', []);
      return Array.isArray(k) && k.length ? `${fmtNum(k.length)} kept` : null;
    },
    emblem: svg(
      `<rect x="7" y="7" width="46" height="46" rx="5" fill="#0f2a33" stroke="none"/>` +
      `<path d="M24 11h12l-3.500 5h-5z" fill="#c9a55b" stroke="none"/>` +
      `<g stroke-width="3.6" stroke-linecap="round"><path d="M22 24L38 28.500" stroke="#e0b867"/><path d="M44 35L24 40" stroke="#c99a4c"/><path d="M14 46L32 49.500" stroke="#b9873e"/></g>` +
      `<circle cx="30" cy="20" r="2.600" fill="#eef4f5" stroke="none"/><circle cx="41" cy="31" r="2.600" fill="#eef4f5" stroke="none"/>` +
      `<path d="M39.500 24.500q2 -1.500 3 -4" stroke="#f3d68d" stroke-width="1.2" fill="none"/>`),
  },
  {
    // A music toy: a wheel of marbles plays a tune on the bells below (Jack's pick, 2026-12-12).
    id: 'marblewheel', name: 'Marble wheel', blurb: 'Marbles play the tune', toy: true,
    load: () => import('./marblewheel/index.js'),
    note: () => {
      const k = store.get('marblewheel:kept', []);
      return Array.isArray(k) && k.length ? `${fmtNum(k.length)} kept` : null;
    },
    emblem: svg(
      `<rect x="7" y="7" width="46" height="46" rx="5" fill="#0f1f27" stroke="none"/>` +
      `<rect x="14" y="11" width="32" height="22" rx="2" fill="#d9b36a" stroke="none"/>` +
      `<g stroke="none" fill="#1b1208"><circle cx="20" cy="17" r="2"/><circle cx="30" cy="17" r="2"/><circle cx="40" cy="17" r="2"/><circle cx="20" cy="26" r="2"/><circle cx="30" cy="26" r="2"/><circle cx="40" cy="26" r="2"/></g>` +
      `<circle cx="30" cy="17" r="2.300" fill="#d6744a" stroke="none"/><circle cx="40" cy="26" r="2.300" fill="#5aa3c9" stroke="none"/><circle cx="20" cy="39" r="2.300" fill="#c9b04a" stroke="none"/>` +
      `<g stroke="none" fill="#b58a3c"><path d="M18.500 44q-.5 3-2.500 5h8q-2-2-2.500-5z"/><path d="M28.500 44q-.5 3-2.500 5h8q-2-2-2.500-5z"/><path d="M38.500 44q-.5 3-2.500 5h8q-2-2-2.500-5z"/></g>`),
  },

];

// Every game still to come, named here so the launcher can say so. In the order planned;
export const COMING = [
  ['Last, if they earn their place', ['Marbles']],
];
