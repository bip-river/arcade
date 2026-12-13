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

// Table parts, one at a time (Jack's picks, 2026-12-10). The first leg starts with the
// flippers, planets, slingshots, the orbit, the ramp, stars and figures, missions, the ball
// save, the kickback, the skill shot and the Grand Alignment. Each chart after the first adds
// one part, shown once in a short demo when the player reaches it: the whole table by chart
// 15. A part comes with the voyage: once reached it stays, in every game after (chasing
// seals on an old chart and Tonight's sky included). Twists and special goals belong to the
// chart itself, so they follow the chart's number. `spot` and `path` (table units) are for
// the demo: where to look, and the shot a ghost ball rides.
export const PARTS = [
  { id: 'moons', at: 2, name: 'The moon targets', teach: 'Knock down all three moons to relight the kickback.', spot: [0.79, 1.07, 0.1], path: [[0.6, 1.62], [0.68, 1.4], [0.765, 1.08], [0.66, 1.2]] },
  { id: 'lanes', at: 3, name: 'The three windows', teach: 'Roll through a dark window to light it. Light all three for a bonus and a star. Flip to move the lit windows.', spot: [0.47, 0.18, 0.12], path: [[0.6, 1.62], [0.62, 0.9], [0.55, 0.4], [0.47, 0.08], [0.43, 0.18], [0.45, 0.32]] },
  { id: 'chimes', at: 4, name: 'The chime posts', teach: 'Hit a chime post to ring it and light the star nearest it. A rung post sinks out of the way. Ring all three to light the sun.', spot: [0.47, 1.0, 0.2], path: [[0.6, 1.62], [0.5, 1.3], [0.47, 0.96]] },
  { id: 'hole', at: 5, name: 'The black hole', teach: 'Roll near the black hole and it pulls the ball in, lights the stars round it, and flings it out. Hold a flipper while it waits to choose the way out.', spot: [0.63, 1.2, 0.1], path: [[0.32, 1.62], [0.5, 1.4], [0.63, 1.2]] },
  { id: 'moon', at: 6, name: 'The orbiting moon', teach: 'A little moon goes round a planet. Clip it for a moonshot: each one waxes it a phase, and a full moon brings moonlight, when every planet you strike pays double and lights a star.', spot: [0.6, 0.57, 0.11], path: [[0.32, 1.62], [0.5, 1.1], [0.6, 0.66]] },
  { id: 'spinner', at: 7, name: 'The spinner', teach: 'Shoot up the left lane to set it turning. Every half turn scores.', spot: [0.075, 0.5, 0.08], path: [[0.32, 1.62], [0.16, 1.2], [0.077, 0.85], [0.077, 0.4]] },
  { id: 'lock', at: 8, name: 'Ball lock and multiball', teach: 'Ride the ramp to hold a ball in the cradle. Hold two, ride it once more: three balls at once.', spot: [0.83, 1.46, 0.09], path: 'ramp' },
  { id: 'mult', at: 9, name: 'The multiplier', teach: 'Each loop of the orbit raises every score a step, up to ×5, for 30 seconds.', spot: [0.077, 0.62, 0.09], path: [[0.3, 1.62], [0.077, 0.9], [0.077, 0.4], [0.2, 0.13], [0.5, 0.06], [0.72, 0.13]] },
  { id: 'hurry', at: 10, name: 'Hurry-ups', teach: 'Every third figure you draw lights a shot worth more the sooner you make it.', spot: [0.215, 0.98, 0.08], path: 'ramp' },
  { id: 'jack', at: 11, name: 'Jackpots', teach: 'With two balls or more, ride the ramp for a jackpot. Two light a super jackpot on the orbit.', spot: [0.215, 0.98, 0.08], path: 'ramp' },
  { id: 'comet', at: 12, name: 'Comets', teach: 'Now and then a comet crosses the sky. Touch its head with the ball to catch it.', spot: null, path: 'comet' },
  { id: 'chain', at: 13, name: 'Star chains', teach: 'Light stars one right after another: every fifth in a row pays a chain bonus.', spot: null, path: [[0.12, 1.3], [0.3, 0.95], [0.5, 0.75], [0.7, 0.5], [0.55, 0.3]] },
  { id: 'shower', at: 14, name: 'Meteor showers', teach: 'Every fourth figure brings a shower: stars fall and light, and count double.', spot: null, path: 'shower' },
  { id: 'gold', at: 15, name: 'Special goals', teach: 'The third chart of a leg asks for named figures or gold stars instead of every star.', spot: null, path: null },
  { id: 'twists', at: 16, name: 'Chart twists', teach: 'From here each chart has a twist: one rule about its stars.', spot: null, path: null },
];
export const partAt = id => (PARTS.find(p => p.id === id) || { at: 1 }).at;
export const partsAt = n => PARTS.filter(p => p.at <= n).map(p => p.id);
export const partNew = n => PARTS.find(p => p.at === n) || null;

// Missions (Jack's picks, 2026-12-10): each figure brings its own, told as a short story in
// steps, one clear shot at a time. Shoot the sun to start one; there's no clock, and finishing
// fast earns a speed bonus. The first round of a game tells three steps; later rounds add the
// fourth. A step's kind says what counts (STEPS); a part not yet on the table stands aside
// for one that is.
export const STEPS = {
  fig: { ev: 'star', n: 3 },             // stars of the story's own figure
  stars: { ev: 'star', n: 6, text: 'Light stars' },
  ramp: { ev: 'climb', n: 1, text: 'Ride the ramp' },
  orbit: { ev: 'loop', n: 1, text: 'Loop the orbit' },
  planet: { ev: 'bumper', n: 3, text: 'Strike the planets' },
  sling: { ev: 'sling', n: 4, text: 'Strike the slingshots' },
  sun: { ev: 'sun', n: 1, text: 'Shoot the sun' },
  moons: { ev: 'bank', n: 1, part: 'moons', or: 'sling', text: 'Clear the moon targets' },
  spinner: { ev: 'spin', n: 8, part: 'spinner', or: 'orbit', text: 'Spin the spinner' },
};
export const STORIES = {
  Heron: ['The Heron’s flight', [['fig', 'Light the Heron'], ['ramp', 'Ride the ramp to lift it'], ['orbit', 'Loop the orbit to land it'], ['planet', 'Strike the planets to stir the wind']]],
  Lantern: ['The lamplighter', [['fig', 'Light the Lantern'], ['sling', 'Strike the slingshots for a spark'], ['ramp', 'Ride the ramp to hang it high'], ['stars', 'Light stars by its glow']]],
  Kite: ['The kite', [['fig', 'Light the Kite'], ['orbit', 'Loop the orbit to catch the wind'], ['ramp', 'Ride the ramp to climb'], ['spinner', 'Spin the spinner to tug the string']]],
  Sailboat: ['The crossing', [['fig', 'Light the Sailboat'], ['moons', 'Clear the moons for a fair tide'], ['orbit', 'Loop the orbit round the cape'], ['ramp', 'Ride the ramp into harbor']]],
  Key: ['The locked door', [['fig', 'Light the Key'], ['planet', 'Strike the planets to find the lock'], ['ramp', 'Ride the ramp to turn it'], ['sun', 'Shoot the sun to open the door']]],
  Bell: ['The bell tower', [['fig', 'Light the Bell'], ['planet', 'Strike the planets to ring it'], ['sling', 'Strike the slingshots for the echo'], ['orbit', 'Loop the orbit as it fades']]],
  Swan: ['The swan’s lake', [['fig', 'Light the Swan'], ['sling', 'Strike the slingshots to ripple the water'], ['orbit', 'Loop the orbit to glide'], ['ramp', 'Ride the ramp to take wing']]],
  Hourglass: ['Turning the hourglass', [['fig', 'Light the Hourglass'], ['spinner', 'Spin the spinner to turn it'], ['stars', 'Light stars as the sand runs'], ['sun', 'Shoot the sun at the last grain']]],
  Fox: ['The fox’s chase', [['fig', 'Light the Fox'], ['orbit', 'Loop the orbit after it'], ['moons', 'Clear the moons where it hides'], ['ramp', 'Ride the ramp to its den']]],
  Teapot: ['Tea at midnight', [['fig', 'Light the Teapot'], ['planet', 'Strike the planets to warm it'], ['ramp', 'Ride the ramp to pour'], ['sling', 'Strike the slingshots to clink the cups']]],
  Anchor: ['Weighing anchor', [['fig', 'Light the Anchor'], ['ramp', 'Ride the ramp to haul it up'], ['moons', 'Clear the moons for the tide'], ['orbit', 'Loop the orbit to set sail']]],
  Windmill: ['The windmill', [['fig', 'Light the Windmill'], ['spinner', 'Spin the spinner to turn its sails'], ['orbit', 'Loop the orbit for the wind'], ['stars', 'Light stars to grind the grain']]],
  Fish: ['The catch', [['fig', 'Light the Fish'], ['sling', 'Strike the slingshots to cast'], ['ramp', 'Ride the ramp to reel it in'], ['planet', 'Strike the planets to land it']]],
  Owl: ['The owl’s watch', [['fig', 'Light the Owl'], ['stars', 'Light stars to open its eyes'], ['orbit', 'Loop the orbit as it hunts'], ['sun', 'Shoot the sun at dawn']]],
  Harp: ['The harp', [['fig', 'Light the Harp'], ['planet', 'Strike the planets to pluck its strings'], ['spinner', 'Spin the spinner for a trill'], ['ramp', 'Ride the ramp for the last chord']]],
  Acorn: ['The acorn', [['fig', 'Light the Acorn'], ['sling', 'Strike the slingshots to shake it loose'], ['stars', 'Light stars to grow the oak'], ['ramp', 'Ride the ramp up its trunk']]],
  Hare: ['The hare’s leap', [['fig', 'Light the Hare'], ['ramp', 'Ride the ramp to leap'], ['orbit', 'Loop the orbit to race'], ['moons', 'Clear the moons it jumps']]],
  Crown: ['The crowning', [['fig', 'Light the Crown'], ['moons', 'Clear the moons for its jewels'], ['ramp', 'Ride the ramp to raise it'], ['planet', 'Strike the planets to cheer']]],
  Moth: ['The moth and the flame', [['fig', 'Light the Moth'], ['orbit', 'Loop the orbit round the flame'], ['planet', 'Strike the planets to flutter'], ['stars', 'Light stars by its wings']]],
  Candle: ['The vigil', [['fig', 'Light the Candle'], ['sun', 'Shoot the sun to light the wick'], ['stars', 'Light stars by its flame'], ['orbit', 'Loop the orbit to keep it burning']]],
};
// a chart with no figures still has a story
export const STORY_NONE = ['A night’s work', [['stars', 'Light stars'], ['ramp', 'Ride the ramp'], ['orbit', 'Loop the orbit'], ['planet', 'Strike the planets']]];

// Twists: one rule change a chart, each taught by itself before the next arrives. They begin
// when the voyage reaches the twists part: that chart and the four after it bring one new
// twist each; after that charts mix them. Tonight's sky always has one.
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
    { name: 'Vesta', look: 'vesta', task: 'Draw in a figure', kind: 'figure', need: 1 },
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

// ---------- moments of wonder (round 3, Jack's picks 2026-12-10) ----------
// Easter eggs that give nothing but the moment and a page in the star atlas: no points, no
// seals. Two figures hide in a chart now and then, in no list, with no dotted lines.
export const HIDDEN = [
  { name: 'Whale', move: 'sway', p: [[-0.7, 0.035], [-0.455, -0.245], [0, -0.294], [0.42, -0.07], [0.7, -0.315], [0.7, 0.175], [0.07, 0.245], [-0.49, 0.21], [-0.385, -0.595]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 3], [3, 6], [6, 7], [7, 0], [1, 8]] },
  { name: 'Lighthouse', move: 'glow', p: [[0, -0.75], [-0.25, -0.45], [0.25, -0.45], [-0.45, 0.95], [0.45, 0.95], [-0.95, -1], [0.95, -1]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [0, 5], [0, 6]] },
];
// Each moment: its atlas page's title, what happened (once seen), and a riddle on its blank
// page for some of them (Jack: about 3 of 8 hinted, the rest pure surprise).
export const WONDERS = [
  { id: 'fireball', name: 'A fireball', told: 'On a meteor shower’s peak night, a fireball crossed the whole sky.', riddle: null },
  { id: 'restsun', name: 'The sun at rest', told: 'On a solstice, the sun rested on the apron before the first ball, as the real sun seems to stand still in the sky those days.', riddle: null },
  { id: 'whale', name: 'The Whale', told: 'A figure in no list: a whale, hidden among a chart’s loose stars.', riddle: null },
  { id: 'lighthouse', name: 'The Lighthouse', told: 'A figure in no list: a lighthouse, hidden among a chart’s loose stars.', riddle: null },
  { id: 'plunger', name: 'Straight to the sun', told: 'A ball sent straight from the lane into the sun, touching nothing on the way. The sun flared.', riddle: 'From the lane to the heart of the sky, touching nothing, and the sun will answer.' },
  { id: 'orbits', name: 'A comet answers', told: 'Three orbits in ten seconds, and a comet came to see.', riddle: null },
  { id: 'monster', name: 'The beast of the margin', told: 'Three strikes on the left slingshot, one after another, woke the sea monster in the margin.', riddle: 'Where the charted sea runs out, a beast keeps the margin. Strike its shore three times, and nothing else.' },
  { id: 'idle', name: 'The idle orrery', told: 'Left alone with a ball in the lane, the orrery turned by itself and played.', riddle: 'The clockwork waits for idle hands. Hold still a while, and it will play for you.' },
];
