// The games on the launcher. Emblems are drawn here as small inline SVGs.

import { store, stats } from '../core/store.js';
import { fmtNum, fmtTime } from '../core/util.js';
import { SUIT_PATHS } from '../core/cards.js';
import { winsVsComputer } from '../core/opponents.js';

const INK = '#1c1917', RED = '#a52a21', PAPER = '#f8f3e4';
const svg = body => `<svg viewBox="0 0 60 60" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
const suit = (i, x, y, size, color) =>
  `<path d="${SUIT_PATHS[i]}" transform="translate(${x} ${y}) scale(${size / 100})" fill="${color}" stroke="none"/>`;
const card = (x, y, w = 22, h = 30) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${PAPER}"/>`;

const wins = keys => keys.reduce((n, k) => n + stats.get(k).won, 0);
const won = n => (n ? `Won ${fmtNum(n)}` : null);
// For a game in the Opponents section: games won against the computer, at any level.
export const vsNote = id => won(winsVsComputer(id));

// The launcher's sections, in order. A game with no `section` is a solo game; a game
// played against the computer or a friend has `section: 'opponents'` (js/core/opponents.js
// says how such a game is put together).
export const SECTIONS = [
  { id: 'solo', name: 'Solo' },
  { id: 'opponents', name: 'Opponents', sub: 'Against the computer or a friend' },
];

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
    id: 'backgammon', name: 'Backgammon', blurb: 'Computer or a friend', section: 'opponents',
    load: () => import('./backgammon.js'),
    note: () => vsNote('backgammon'),
    emblem: svg(
      `<rect x="6" y="9" width="48" height="42" rx="4" fill="#1e5a43" stroke="#3b2416" stroke-width="3"/>` +
      `<g stroke="none"><path d="M10 12h8l-4 16z" fill="#cdb27a"/><path d="M20 12h8l-4 16z" fill="#2d1d14"/><path d="M32 12h8l-4 16z" fill="#cdb27a"/><path d="M42 12h8l-4 16z" fill="#2d1d14"/>` +
      `<path d="M10 48h8l-4-16z" fill="#2d1d14"/><path d="M20 48h8l-4-16z" fill="#cdb27a"/><path d="M32 48h8l-4-16z" fill="#2d1d14"/><path d="M42 48h8l-4-16z" fill="#cdb27a"/></g>` +
      `<circle cx="14" cy="43" r="4.2" fill="${PAPER}" stroke-width="1.2"/><circle cx="46" cy="17" r="4.2" fill="${RED}" stroke-width="1.2"/>`),
  },
];

// Every game still to come, named here so the launcher can say so. In the order planned;
// the names of the tilt games and the mystery game are not chosen yet.
export const COMING = [
  ['Solo', ['Blocks', 'Cat & Mouse', 'Walls', 'Sliding blocks', 'Slalom', 'Bubbles']],
  ['Against the computer or a friend', ['Tic-tac-toe', 'Checkers', 'Dominoes', 'Liar\'s Dice', 'Chess', 'a mystery game', 'Go']],
  ['Steered by tilting the phone', ['a marble labyrinth', 'a marble run', 'skiing and snowboarding', 'a maze escape']],
  ['Last, if they earn their place', ['Pinball', 'Marbles']],
];
