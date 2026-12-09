// Orrery's skies: the figures its constellations are drawn as, the kinds of chart, and
// each chart's painted sky. Jack's picks (2026-12-09, "charts feel too alike"): real
// figures, a different layout per chart (band, spiral, clusters, bright giants), a
// painted sky for each chart, and charts of varied size.
//
// A figure is stars in a box from -1 to 1 (y down) and the lines that join them. Every
// star is on at least one line, and the lines join them all. `move` is how it comes alive
// when it is drawn in: flies, hops, sways, spins or glows.

export const FIGURES = [
  { name: 'Heron', move: 'fly', p: [[-0.95, -0.8], [-0.5, -0.85], [-0.3, -0.3], [-0.1, 0.1], [0.6, -0.05], [0.95, 0.25], [0.3, 0.35], [0.2, 1]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3], [6, 7]] },
  { name: 'Lantern', move: 'glow', p: [[0, -1], [-0.45, -0.55], [0.45, -0.55], [-0.45, 0.6], [0.45, 0.6], [0, 1], [0, 0.05]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 5], [6, 1], [6, 2]] },
  { name: 'Kite', move: 'fly', p: [[0, -1], [-0.6, -0.25], [0.6, -0.25], [0, 0.45], [0.35, 0.75], [-0.05, 1]], l: [[0, 1], [1, 3], [3, 2], [2, 0], [1, 2], [3, 4], [4, 5]] },
  { name: 'Sailboat', move: 'sway', p: [[0, -1], [0, 0.45], [0.7, 0.35], [-0.5, 0.3], [-0.85, 0.6], [0.85, 0.6], [0, 0.95]], l: [[0, 1], [0, 2], [1, 2], [0, 3], [3, 1], [4, 1], [1, 5], [4, 6], [6, 5]] },
  { name: 'Key', move: 'glow', p: [[-0.95, 0], [-0.62, -0.38], [-0.28, 0], [-0.62, 0.38], [0.45, 0], [0.95, 0], [0.45, 0.4], [0.95, 0.4]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [4, 6], [5, 7]] },
  { name: 'Bell', move: 'sway', p: [[0, -1], [-0.38, -0.6], [0.38, -0.6], [-0.85, 0.6], [0.85, 0.6], [0, 0.6], [0, 1]], l: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [5, 4], [5, 6]] },
  { name: 'Swan', move: 'fly', p: [[-0.72, -0.92], [-1, -0.72], [-0.55, -0.35], [-0.4, 0.2], [0.3, 0.02], [0.95, -0.2], [0.45, 0.6], [-0.5, 0.55]], l: [[1, 0], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 3]] },
  { name: 'Hourglass', move: 'spin', p: [[-0.6, -1], [0.6, -1], [0, 0], [-0.6, 1], [0.6, 1]], l: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4]] },
  { name: 'Fox', move: 'hop', p: [[-0.65, -0.95], [0.65, -0.95], [-0.35, -0.35], [0.35, -0.35], [-0.8, 0.05], [0.8, 0.05], [0, 0.95]], l: [[0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [4, 6], [5, 6]] },
  { name: 'Teapot', move: 'sway', p: [[0, -1], [-0.4, -0.5], [0.4, -0.5], [-0.6, 0.65], [0.6, 0.65], [1, -0.35], [-1, -0.05]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [1, 6], [6, 3]] },
  { name: 'Anchor', move: 'sway', p: [[0, -1], [-0.55, -0.6], [0, -0.6], [0.55, -0.6], [0, 0.9], [-0.8, 0.35], [0.8, 0.35]], l: [[0, 2], [1, 2], [2, 3], [2, 4], [4, 5], [4, 6]] },
  { name: 'Windmill', move: 'spin', p: [[0, -0.2], [-0.8, -1], [0.8, -1], [-0.8, 0.6], [0.8, 0.6], [-0.35, 1], [0.35, 1]], l: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [5, 6]] },
  { name: 'Fish', move: 'sway', p: [[-1, 0], [-0.25, -0.5], [-0.25, 0.5], [0.45, 0], [1, -0.5], [1, 0.5]], l: [[0, 1], [1, 3], [0, 2], [2, 3], [3, 4], [4, 5], [5, 3]] },
  { name: 'Owl', move: 'fly', p: [[-0.5, -1], [0.5, -1], [-0.65, -0.45], [0.65, -0.45], [0, -0.15], [-0.6, 0.5], [0.6, 0.5], [0, 1]], l: [[0, 2], [1, 3], [2, 4], [3, 4], [2, 5], [3, 6], [5, 7], [6, 7]] },
  { name: 'Harp', move: 'glow', p: [[-0.7, -1], [0, -0.55], [0.75, -0.95], [0.2, 0.25], [-0.7, 1]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 4]] },
  { name: 'Acorn', move: 'sway', p: [[0, -1], [-0.7, -0.45], [0.7, -0.45], [-0.55, 0.15], [0.55, 0.15], [0, 1]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [4, 5]] },
  { name: 'Hare', move: 'hop', p: [[-0.3, -1], [0.15, -1], [0, -0.4], [-0.45, -0.25], [0.6, 0.05], [0.95, 0.3], [0.45, 0.95], [-0.35, 0.65]], l: [[0, 2], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [6, 7], [7, 3]] },
  { name: 'Crown', move: 'glow', p: [[-0.85, 0.6], [0.85, 0.6], [-0.85, -0.6], [0, -1], [0.85, -0.6], [-0.42, -0.05], [0.42, -0.05]], l: [[0, 1], [0, 2], [2, 5], [5, 3], [3, 6], [6, 4], [4, 1]] },
  { name: 'Moth', move: 'fly', p: [[0, -0.4], [0, 0.5], [-0.95, -0.9], [0.95, -0.9], [-0.7, 0.85], [0.7, 0.85]], l: [[0, 1], [0, 2], [2, 4], [4, 1], [0, 3], [3, 5], [5, 1]] },
  { name: 'Candle', move: 'glow', p: [[0, -1], [-0.35, -0.45], [0.35, -0.45], [-0.35, 0.75], [0.35, 0.75], [-0.85, 0.95], [0.85, 0.95]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6]] },
];

// The kinds of chart, in the order a voyage first meets them; after that they mix.
// size: the stars a chart of this kind has, before the leg's grand chart makes it bigger.
export const KINDS = {
  scatter: { title: 'The Open Sky', figures: 6, size: 50 },
  band: { title: 'The River of Stars', figures: 5, size: 58 },
  spiral: { title: 'The Whirlpool', figures: 5, size: 50 },
  clusters: { title: 'The Sisters', figures: 4, size: 40 },
  giants: { title: 'The Bright Giants', figures: 4, size: 32 },
};
export const KIND_ORDER = ['scatter', 'band', 'spiral', 'clusters', 'giants'];
export const SIZE_MIN = 32, SIZE_MAX = 72, LEG = 4;

// Painted skies: three colors top to bottom, the glow of the backdrop, and the light of
// unlit stars a chart gives its loose stars when they are lit.
export const PALETTES = [
  { name: 'Midnight', sky: ['#060a17', '#0c1530', '#141f44'], glow: '#9fb8ff', col: 3 },
  { name: 'Violet', sky: ['#0d0820', '#22163f', '#3a2350'], glow: '#c7a6ff', col: 5 },
  { name: 'Teal', sky: ['#03121a', '#0a2a36', '#13404a'], glow: '#8fe3d6', col: 1 },
  { name: 'Rose', sky: ['#140812', '#2c1226', '#4a2236'], glow: '#ffb0c0', col: 2 },
  { name: 'Amber', sky: ['#0c0912', '#24181f', '#45291f'], glow: '#ffd08a', col: 4 },
  { name: 'Deep blue', sky: ['#020818', '#0a1d42', '#0f2b5c'], glow: '#ffe2a0', col: 0 },
];
// The backdrop each kind paints, dim enough that the ball always reads over it.
export const BACKDROP = { scatter: 'aurora', band: 'band', spiral: 'spiral', clusters: 'nebula', giants: 'moon' };

// Twists: one rule change a chart, each taught by itself before the next arrives. Chart 1
// has none; charts 2 to 6 bring one new twist each; after that charts mix them.
export const TWISTS = ['variable', 'double', 'order', 'nova', 'turn'];
export const TWIST_TEXT = {
  variable: 'Pulsing stars light only while they’re bright.',
  double: 'Double stars need two passes.',
  order: 'Join the dots: one figure lights only in order.',
  nova: 'Light the nova and it bursts, lighting the stars around it.',
  turn: 'The sky turns slowly, bringing its stars to you.',
};

// The voyage: charts come in legs of LEG, each with its own name and its own three
// planets, each bringing a mission. After the last leg the voyage goes round again,
// asking a quarter more each time.
export const LEGS = [
  { name: 'The Harbor', planets: [
    { name: 'Saturn', look: 'saturn', task: 'Strike Saturn', kind: 'bumper', need: 6 },
    { name: 'Neptune', look: 'neptune', task: 'Loop the orbit', kind: 'loop', need: 1 },
    { name: 'Mars', look: 'mars', task: 'Ride the ramp', kind: 'climb', need: 2 }] },
  { name: 'Open Sea', planets: [
    { name: 'Jupiter', look: 'jupiter', task: 'Strike Jupiter', kind: 'bumper', need: 6 },
    { name: 'Venus', look: 'venus', task: 'Clear the moon targets', kind: 'bank', need: 1 },
    { name: 'Mercury', look: 'mercury', task: 'Light stars', kind: 'star', need: 8 }] },
  { name: 'The Far North', planets: [
    { name: 'Uranus', look: 'uranus', task: 'Ride the ramp', kind: 'climb', need: 2 },
    { name: 'Earth', look: 'earth', task: 'Draw in a figure', kind: 'figure', need: 1 },
    { name: 'Pluto', look: 'pluto', task: 'Strike Pluto', kind: 'bumper', need: 5 }] },
  { name: 'The Coral Reach', planets: [
    { name: 'Ceres', look: 'ceres', task: 'Hit the slingshots', kind: 'sling', need: 8 },
    { name: 'Io', look: 'io', task: 'Loop the orbit', kind: 'loop', need: 2 },
    { name: 'Titan', look: 'titan', task: 'Strike Titan', kind: 'bumper', need: 6 }] },
];
export const legOf = n => Math.floor((Math.max(1, n | 0) - 1) / LEG);
// Tonight's sky: one chart a day, the same for everyone on that date, numbered from DAILY up.
// It stands outside the voyage: its planets come from the legs in turn, at their first lap.
export const DAILY = 1000000;
export const isDaily = n => n >= DAILY;
export const tonightN = (d = new Date()) => DAILY + Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
export const chartName = n => isDaily(n) ? 'Tonight’s sky' : 'Chart ' + n;
export const legInfo = n => { if (isDaily(n)) { const i = (n - DAILY) % LEGS.length; return { index: i, lap: 0, ...LEGS[i], name: 'Tonight’s sky', first: n, last: n, daily: true }; }
  return legInfoV(n); };
const legInfoV = n => { const L = legOf(n), lap = Math.floor(L / LEGS.length); return { index: L, lap, ...LEGS[L % LEGS.length], name: LEGS[L % LEGS.length].name + (lap ? ' ' + 'I'.repeat(lap + 1).replace('IIII', 'IV') : ''), first: L * LEG + 1, last: L * LEG + LEG }; };

// Goals: most charts ask for every star. The third chart of each leg asks something else.
export const GOAL_TEXT = {
  all: 'Light every star.',
  figures: names => `Draw in ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`,
  gold: n => `Light the ${n} gold stars.`,
};
