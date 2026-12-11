// Each game's profile, for matching Scores to games (tools/fit/rate.mjs), and how its
// sounds come in a typical stretch of play (for recordings of a Score under that game).
// Profiles are judgment, written from the rules and the look of each game; change them
// here and run rate.mjs again.
//   motion   discrete (taps, cards, stones), flowing (a marble or skier always moving), mixed
//   mpm      moves a minute in ordinary play (thinking included)
//   focus    1 light, 2 some planning, 3 hard thinking (a tune of its own gets in the way)
//   frantic  real-time pressure (a calm Score can lower the stress: the contrast pairing)
//   fast     how often moves come in quick bursts (1 rarely, 3 often)
//   arc      build (toward a win), bursts (short runs), duel (back and forth), tension
//            (risk or a clock), endless (rising speed, no end), ladder (short levels)
//   session  minutes a sitting usually lasts
//   world    what is on screen, as materials and places (matched to each Score's)
export const GAMES = {
  klondike:   { name: 'Klondike', motion: 'discrete', mpm: 40, focus: 2, frantic: 0, fast: 3, arc: 'build', session: 5, world: ['ink', 'paper', 'cards', 'water', 'night', 'eastasian', 'nature'] },
  freecell:   { name: 'FreeCell', motion: 'discrete', mpm: 25, focus: 3, frantic: 0, fast: 2, arc: 'build', session: 6, world: ['cards', 'paper', 'indoor'] },
  pyramid:    { name: 'Pyramid', motion: 'discrete', mpm: 40, focus: 2, frantic: 0, fast: 2, arc: 'build', session: 3, world: ['cards', 'paper', 'stone', 'ancient'] },
  golf:       { name: 'Golf', motion: 'discrete', mpm: 55, focus: 1, frantic: 0, fast: 3, arc: 'bursts', session: 2, world: ['cards', 'paper', 'outdoor', 'playful'] },
  mines:      { name: 'Mines', motion: 'discrete', mpm: 25, focus: 3, frantic: 0, fast: 1, arc: 'tension', session: 4, world: ['grid', 'ground', 'tension', 'ink'] },
  2048:       { name: '2048', motion: 'discrete', mpm: 70, focus: 2, frantic: 0, fast: 3, arc: 'endless', session: 10, world: ['numbers', 'tiles', 'digital', 'glass'] },
  mahjong:    { name: 'Mahjong', motion: 'discrete', mpm: 15, focus: 2, frantic: 0, fast: 1, arc: 'build', session: 7, world: ['ivory', 'ink', 'eastasian', 'tiles', 'brass'] },
  pipes:      { name: 'Pipes', motion: 'mixed', mpm: 45, focus: 3, frantic: 1, fast: 2, arc: 'tension', session: 4, world: ['brass', 'ivory', 'water', 'clock', 'metal', 'garden'] },
  blocks:     { name: 'Blocks', motion: 'mixed', mpm: 80, focus: 2, frantic: 1, fast: 3, arc: 'endless', session: 8, world: ['enamel', 'toy', 'digital', 'playful'] },
  labyrinth:  { name: 'Labyrinth', motion: 'flowing', mpm: 30, focus: 2, frantic: 0, fast: 1, arc: 'ladder', session: 4, world: ['wood', 'metal', 'toy', 'craft'] },
  tictactoe:  { name: 'Tic-tac-toe', motion: 'discrete', mpm: 15, focus: 1, frantic: 0, fast: 1, arc: 'duel', session: 2, world: ['chalk', 'slate', 'playful', 'school'] },
  catmouse:   { name: 'Cat & Mouse', motion: 'discrete', mpm: 70, focus: 2, frantic: 1, fast: 3, arc: 'ladder', session: 4, world: ['ink', 'paper', 'playful', 'film'] },
  slide:      { name: 'Sliding blocks', motion: 'discrete', mpm: 20, focus: 3, frantic: 0, fast: 1, arc: 'ladder', session: 4, world: ['wood', 'toy', 'craft'] },
  bubbles:    { name: 'Bubbles', motion: 'discrete', mpm: 25, focus: 1, frantic: 1, fast: 2, arc: 'endless', session: 6, world: ['glass', 'playful', 'bubbles', 'bright'] },
  slalom:     { name: 'Slalom', motion: 'flowing', mpm: 50, focus: 1, frantic: 1, fast: 2, arc: 'bursts', session: 3, world: ['snow', 'mountain', 'ink', 'outdoor'] },
  walls:      { name: 'Walls', motion: 'mixed', mpm: 15, focus: 2, frantic: 1, fast: 1, arc: 'ladder', session: 5, world: ['glass', 'stained', 'sacred', 'stone'] },
  powder:     { name: 'Powder', motion: 'flowing', mpm: 40, focus: 1, frantic: 1, fast: 2, arc: 'endless', session: 4, world: ['snow', 'mountain', 'pine', 'outdoor'] },
  marblerun:  { name: 'Marble run', motion: 'flowing', mpm: 90, focus: 2, frantic: 1, fast: 3, arc: 'bursts', session: 4, world: ['wood', 'metal', 'brass', 'toy', 'clock'] },
  escape:     { name: 'Escape', motion: 'mixed', mpm: 40, focus: 3, frantic: 0, fast: 2, arc: 'ladder', session: 5, world: ['stone', 'night', 'lantern', 'mystery'] },
  dominoes:   { name: 'Dominoes', motion: 'discrete', mpm: 12, focus: 2, frantic: 0, fast: 1, arc: 'duel', session: 8, world: ['ivory', 'ink', 'wood', 'table', 'sun'] },
  reversi:    { name: 'Reversi', motion: 'discrete', mpm: 8, focus: 3, frantic: 0, fast: 1, arc: 'duel', session: 8, world: ['night', 'brass', 'sky', 'table'] },
  checkers:   { name: 'Checkers', motion: 'discrete', mpm: 8, focus: 3, frantic: 0, fast: 1, arc: 'duel', session: 10, world: ['wood', 'porch', 'rural', 'table'] },
  hearts:     { name: 'Hearts', motion: 'discrete', mpm: 14, focus: 2, frantic: 0, fast: 1, arc: 'duel', session: 18, world: ['parlour', 'wood', 'cards', 'table', 'people'] },
  liarsdice:  { name: 'Liar’s Dice', motion: 'discrete', mpm: 12, focus: 2, frantic: 0, fast: 1, arc: 'duel', session: 8, world: ['tavern', 'wood', 'dice', 'table', 'people'] },
  chess:      { name: 'Chess', motion: 'discrete', mpm: 5, focus: 3, frantic: 0, fast: 1, arc: 'duel', session: 20, world: ['wood', 'intellect', 'ivory', 'table'] },
  go:         { name: 'Go', motion: 'discrete', mpm: 6, focus: 3, frantic: 0, fast: 1, arc: 'duel', session: 20, world: ['wood', 'stone', 'eastasian', 'zen'] },
  backgammon: { name: 'Backgammon', motion: 'discrete', mpm: 15, focus: 2, frantic: 0, fast: 2, arc: 'duel', session: 10, world: ['leather', 'felt', 'wood', 'mediterranean', 'dice', 'table'] },
  blueribbon: { name: 'Blue Ribbon', motion: 'discrete', mpm: 10, focus: 3, frantic: 0, fast: 1, arc: 'build', session: 15, world: ['ink', 'ivory', 'paper', 'fair', 'rural', 'mystery'] },
};

// A stretch of play, as [seconds, game sound, options, progress]: about 20 seconds,
// progress rising from 0.35 to 0.75 so a Score's build is heard.
let s = 9;
const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const between = (a, b) => a + r() * (b - a);
export function stretch(game, seconds = 20) {
  s = 9;
  const ev = [[0.2, 'deal', {}, 0.35]];
  let t = 1.4, i = 0;
  const p = () => 0.35 + 0.4 * Math.min(1, t / seconds);
  const go = (gap, name, o = {}) => { t += gap; if (t < seconds) ev.push([t, name, o, p()]); i++; };
  while (t < seconds) {
    switch (game) {
      case 'klondike': go(between(0.7, 1.6), r() < 0.3 ? 'draw' : 'card'); if (r() < 0.2) go(0.15, 'flip'); if (r() < 0.2) go(0.8, 'home'); break;
      case 'freecell': go(between(1.5, 4.5), r() < 0.2 ? 'home' : 'card', { cell: r() < 0.2 }); if (r() < 0.15) { for (let k = 0; k < 4; k++) go(0.25, 'home'); } break;
      case 'pyramid': go(between(1, 2.4), r() < 0.25 ? 'draw' : 'pair', { row: r() < 0.12 ? 3 : 0 }); break;
      case 'golf': { const n = 2 + Math.floor(r() * 5); for (let k = 0; k < n; k++) go(between(0.45, 0.8), 'chain', { n: k + 1 }); go(1.6, 'draw'); break; }
      case 'mines': go(between(2, 6), 'dig'); if (r() < 0.25) go(0.05, 'clear', { n: 8 + Math.floor(r() * 25) }); if (r() < 0.2) go(1.2, 'flag'); break;
      case '2048': go(between(0.45, 0.9), r() < 0.7 ? 'merge' : 'slide', { values: [Math.pow(2, 2 + Math.floor(r() * 5))], best: r() < 0.05 }); break;
      case 'mahjong': go(between(3, 6.5), 'match', { bell: r() < 0.1 }); break;
      case 'pipes': go(between(0.9, 1.6), 'lay'); go(0.4, 'flow', { tapped: false }); break;
      case 'blocks': go(0.35, 'turn'); go(0.3, 'turn'); go(between(0.8, 1.3), 'land'); if (r() < 0.2) go(0.05, 'rows', { n: 1 + Math.floor(r() * 2) }); break;
      case 'labyrinth': go(between(0.5, 0.9), 'roll'); if (r() < 0.2) go(0.3, 'knock'); break;
      case 'tictactoe': go(between(2.5, 4.5), 'card'); go(between(1, 1.6), 'draw'); break;
      case 'catmouse': go(between(0.28, 0.5), 'scurry'); if (r() < 0.25) go(0.3, 'push', { n: 1 + Math.floor(r() * 4) }); if (r() < 0.08) go(0.3, 'pen', { n: 1 }); break;
      case 'slide': go(between(1.8, 4), 'shift', { red: r() < 0.25 }); break;
      case 'bubbles': go(between(1.8, 3), 'shoot'); if (r() < 0.6) go(0.5, 'pop', { n: 3 + Math.floor(r() * 4) }); break;
      case 'slalom': go(between(0.9, 1.3), 'gate', { streak: i }); break;
      case 'walls': go(between(3, 5), 'lay'); if (r() < 0.5) go(1.2, 'clear', { n: 10 + Math.floor(r() * 20) }); break;
      case 'powder': go(between(1, 1.8), 'carve'); if (r() < 0.25) go(0.4, 'close'); break;
      case 'marblerun': for (let k = 0; k < 6; k++) go(between(0.22, 0.4), 'stud'); if (r() < 0.4) go(0.3, 'bump'); go(0.5, 'ring', { i: 1 + (i % 4) }); break;
      case 'escape': for (let k = 0; k < 4; k++) go(0.45, 'step'); go(between(2, 4), r() < 0.3 ? 'flip' : 'step'); break;
      case 'dominoes': go(between(3, 5), 'domino', { double: r() < 0.15 }); break;
      case 'hearts': go(between(2, 6), 'trick', {}); break;
      case 'checkers': go(between(3.5, 6), r() < 0.2 ? 'jump' : 'step', { n: 1 }); break;
      case 'liarsdice': go(between(2.5, 4.5), r() < 0.3 ? 'draw' : 'card'); break;
      case 'chess': go(between(4, 8), 'chess', { taken: r() < 0.2 ? 3 : 0 }); break;
      case 'reversi': go(between(3.5, 6), 'reversi', { n: 1 + Math.floor(r() * 6), corner: r() < 0.06 }); break;
      case 'go': go(between(3.5, 6), 'stone', { captured: r() < 0.1 ? 2 : 0 }); break;
      case 'backgammon': go(between(2, 3.5), 'dice'); go(0.9, 'move'); go(0.6, 'move', { hit: r() < 0.15 }); break;
      case 'blueribbon': go(between(3, 5), r() < 0.3 ? 'flip' : 'card'); break;
      default: go(1, 'card');
    }
  }
  return ev;
}
