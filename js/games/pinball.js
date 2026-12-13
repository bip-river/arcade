// Orrery: pinball on a brass model of the night sky. The ball lights every star it passes
// (wider just after striking something); light all of a figure's stars and it is drawn in
// and named; light every star and the chart is finished, and the next sky opens.
// The chart carries on from game to game. A game ends as a picture: the chart as it
// stands, with the ball's whole path traced over it, which can be kept.
//
// Rules and physics: pinballrules.js (no screen, tested in Node). Drawing: pinballart.js.
// Points that pop, sparks, flashes, shot arrows and the live score: pinballfx.js.
// Clock: core/realtime.js. The tilt of the phone, when allowed, only moves the light and
// the shadows (core/motion.js); it never steers the ball.

import { el, fmtNum, clamp, reducedMotion } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { steer, keepAwake } from '../core/motion.js';
import { realtime } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import * as P from './pinballrules.js';
import { drawTable, drawChart, drawParts, drawPath, drawPicture, drawHud, drawTwists, drawFinish, drawVoyage, drawAlive, drawDust, drawOpening, drawComet, drawMeteor, drawLanding, drawShowerSky, drawEclipse, drawDemo, DEMO_SECS, drawTally, TALLY_MS, tablePath, skyNow, whenPaper, INKS, VERM, font, drawAtlasShape, drawPlanetIcon, drawTonightPlate, drawMoon, drawFireball, FIREBALL_SECS, drawRestingSun, drawMonster, MONSTER_SECS, drawWonderPage } from './pinballart.js';
import { TWIST_TEXT, GOAL_TEXT, LEG, LEGS, PARTS, FIGURES, STORIES, isDaily, tonightN, chartName, WONDERS, HIDDEN } from './pinballsky.js';
import { REAL, FACTS, factFor, lookUp, PLANETS as SKY_PLANETS, whenToSee, SEE_TEXT, eventsOn } from './pinballreal.js';
import { Juice, PUNCH } from './pinballfx.js';
import * as G from './pinballprogress.js';

// What a chart asks, in a sentence.
const upper1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const lower1 = t => t[0].toLowerCase() + t.slice(1);
const goalLine = C => !C.goal || C.goal.type === 'all' ? GOAL_TEXT.all : C.goal.type === 'figures' ? GOAL_TEXT.figures(C.goal.names) : GOAL_TEXT.gold(C.goal.n);
// The real sky's part in a chart: a night's event (Tonight's sky) and a real constellation.
const NIGHT_PLAY = {
  shower: 'Meteor showers come from the first figure you draw, then every other.',
  full: 'The moon targets glow, and clearing them pays double.',
  longest: 'A long chart for the longest night.',
  eclipse: 'The sun on the table is dark.',
  blood: 'The moon targets turn copper.',
};
const nightLine = C => C.night ? ` ${C.night.text}. ${NIGHT_PLAY[C.night.kind] || ''}` : '';
const realLine = C => !C.real ? '' : C.leg.daily ? ` Up in the evening this month: ${C.real.replace(/^The /, 'the ')}, a real constellation.` : ` A real constellation is on this chart: ${C.real.replace(/^The /, 'the ')}.`;
const placeLine = C => `${C.leg.name}, chart ${C.n - C.leg.first + 1} of ${LEG}.${C.twist ? ' ' + TWIST_TEXT[C.twist] : ''}${realLine(C)}`;
const chartLine = C => `${C.leg.daily ? `Tonight’s sky, ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}` : `${C.leg.name}, chart ${C.n - C.leg.first + 1} of ${LEG}`}.${nightLine(C)} ${goalLine(C)}${C.twist ? ' ' + TWIST_TEXT[C.twist] : ''}${realLine(C)}`;

export const NAME = 'Orrery';
const KEY = 'pinball';
const PULL_FULL = 900;            // ms of holding space or enter for a full pull
// The plunger is pulled by dragging down: the drag sets the strength, sliding back to where
// the touch began puts it back without a launch.
// The harder the pull, the more the hand shakes: a strong skill shot needs a steady thumb.
const PULL = { drag: 0.2, least: 0.08, cancel: 0.04, clicks: 12, shake: [0.006, 0.03] };
// the tremble: two wobbles out of step, so it never settles into a rhythm to wait out
const shaken = (q, now) => {
  if (q <= 0) return 0;
  const s = now / 1000, a = PULL.shake[0] + PULL.shake[1] * q;
  return Math.max(0, Math.min(1, q + a * (0.65 * Math.sin(s * 37) + 0.35 * Math.sin(s * 23.3 + 1.7))));
};
const FLIP_ZONE = 2 / 3;          // the flippers answer touches below this share of the screen
const FLIP_FULL = 0.55;           // presses in the lower 45% of that zone flip at full power; higher, softer
const SPEED = P.FEEL.speed;       // the game runs at this share of real time
const ALIVE_MS = 1700;           // a constellation comes alive for this long when drawn in
const OPEN_MS = 2200;            // the first game of a visit opens from the sun
const DEPTH = 0.008;             // how far the stars slide against the brass with a full tilt
let opened = false;
const FINISH_MS = 2600;          // a chart’s own finish plays before its banner

// ---------- the sky that carries on between games, and the kept pictures ----------

// Charts were remade on 2026-12-09 (figures, kinds, painted skies): a sky saved before
// then keeps its chart number but starts that chart fresh.
const skyStore = () => { const s = store.get('pinball:sky'); return s && s.n ? (s.v === 2 ? s : { n: s.n, lit: {}, done: [] }) : { n: 1, lit: {}, done: [] }; };
const saveSky = S => { if (!isDaily(S.win) && S.win >= skyStore().n) store.set('pinball:sky', { v: 2, n: S.win, lit: S.lit, done: S.done }); };   // a chart chased again isn't the voyage's own
// Tonight's sky: today's chart, the day's best, and how many days in a row it has been played.
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const tonightStore = () => { const t = store.get('pinball:tonight') || {}; return t.day === dayKey() ? t : { day: dayKey(), best: 0, stars: 0, done: false, streak: t.streak || 0, last: t.last || null }; };
// Seals, ranks, firsts and bests (pinballprogress.js). A player from before seals came
// keeps every chart they had finished, with its first seal.
const progStore = () => {
  const r = store.get('pinball:progress');
  if (r && r.v === 1) return r;
  const rec = G.emptyRecord(), n = skyStore().n;
  for (let c = 1; c < n; c++) rec.seals[G.chartId(c)] = [true, false, false];
  return rec;
};
const saveProg = rec => store.set('pinball:progress', rec);
// The star atlas: a page for each figure, real constellation and planet you've met, and the
// facts you've read ('real:Ori', 'fig:Heron', 'planet:Saturn' -> the day it was added).
const atlasStore = () => { const a = store.get('pinball:atlas'); return a && a.v === 1 ? a : { v: 1, pages: {}, facts: [] }; };
function atlasAdd(key) {
  const a = atlasStore();
  if (a.pages[key]) return false;
  a.pages[key] = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  store.set('pinball:atlas', a);
  return true;
}
// what each kind of feat asks, in a few words, for the seals still to earn
const ATLAS_PLANETS = [...new Map(LEGS.flatMap(L => L.planets).map(m => [m.name, m])).values()];
const ATLAS_PAGES = REAL.length + ATLAS_PLANETS.length + FIGURES.length + WONDERS.length;
const FEAT_HOW = { first: 'before any other figure', balls: 'from the first star', missions: 'shoot the sun to start one', chain: 'stars lit one after another, close together', quick: 'from the first star to the last' };
// the wax seals of a chart, each with what it asks; `fresh` lists the ones just earned
function sealsEl(n, fresh = [], note = '') {
  const C = P.chartOf(n), have = G.sealsOf(progStore(), n), feats = G.featsOf(C);
  const words = [goalLine(C).replace(/\.$/, ''), ...feats.map(G.featText)];
  const box = el('span', { class: 'pb-seals' });
  words.forEach((w, i) => box.append(el('span', { class: `pb-seal${have[i] ? ' on' : ''}${fresh.includes(i) ? ' new' : ''}`, 'aria-label': `Seal ${i + 1}${have[i] ? ', earned' : ''}: ${w}` }, el('em', { 'aria-hidden': 'true', text: have[i] ? '✓' : String(i + 1) }), el('span', { 'aria-hidden': 'true', text: w }))));
  if (note) box.append(el('small', { text: note }));
  return box;
}
// The quiet help reads the last few games (see helpFor).
const RECENT = 6;
const rgbOf = c => { const n = parseInt((INKS[c] || INKS[3]).slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };

// A path packed small for keeping: points at least `gap` apart, 2 base-36 digits for x
// (thousandths) and for y (six-hundredths), a digit for the light ('x' for none), '|'
// between runs.
export function packPath(path, gap = 0.02) {
  let out = '', last = null;
  for (const p of path) {
    if (!p) { if (!out.endsWith('|')) out += '|'; last = null; continue; }
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < gap) continue;
    const x = clamp(Math.round(p[0] * 1000), 0, 1295), y = clamp(Math.round(p[1] * 600), 0, 1295);
    out += x.toString(36).padStart(2, '0') + y.toString(36).padStart(2, '0') + (p[2] >= 0 ? p[2] : 'x');
    last = p;
  }
  return out;
}
export function unpackPath(s) {
  const out = [];
  for (const run of s.split('|')) {
    for (let i = 0; i + 5 <= run.length; i += 5) {
      const c = run[i + 4];
      out.push([parseInt(run.slice(i, i + 2), 36) / 1000, parseInt(run.slice(i + 2, i + 4), 36) / 600, c === 'x' ? -1 : +c]);
    }
    out.push(null);
  }
  return out;
}
const kept = () => store.get('pinball:kept', []) || [];
const KEEP_MAX = 40;

// ---------- screen ----------

export default class Pinball {
  static P = P;   // the rules and the seals, for the browser checks and previews
  static G = G;
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.keys = [false, false];
    this.held = { l: false, r: false };
    this.ptrs = new Map();
    this.pull = null;     // the plunger being drawn back: { p, step, inb, … }
    this.spring = null;   // the rod springing back after a launch
    this.fx = { flash: [0, 0, 0] };
    this.lean = { x: 0, y: 0 };
    this.oneThumb = store.get('opt:pinball:thumb', false);
    this.gentle = store.get('opt:pinball:gentle', false);
    this.full = store.get('opt:pinball:full', true);
    this.facts = store.get('opt:pinball:facts', true);
    this.juice = new Juice();
    // The atlas's type is drawn on the canvas, which doesn't wait for a web font: load it,
    // then write the chart's names again.
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load(`16px 'IM Fell English'`), document.fonts.load(`italic 16px 'IM Fell English'`)])
        .then(() => { if (!this.dead) { this.paintChart(); this.draw(); } }).catch(() => {});
    }
    whenPaper(() => { if (!this.dead) { this.paintChart(); this.draw(); } });
    this.slowAt = 0;
    this.flipWas = [false, false];
    this.sky = skyNow();
    this.lastNote = {};          // when each kind of note last played (see ready)
    this.asked = false;

    this.wrap = el('div', { class: 'pb-wrap' });
    this.board = el('div', { class: 'pb-board' });
    this.canvas = el('canvas', { class: 'pb-field' });
    this.board.append(this.canvas);
    this.banner = el('button', { class: 'rt-banner pb-banner', type: 'button', hidden: true });
    // In full screen, the bars above and below slide away while a ball is in play; this
    // pause button in the binding's corner stays, and brings them back (with Back and the menu).
    this.peek = el('button', { class: 'pb-peek', type: 'button', 'aria-label': 'Pause', title: 'Pause' });
    this.peek.addEventListener('click', e => { e.stopPropagation(); this.pauseNow(); });
    this.peek.addEventListener('pointerdown', e => e.stopPropagation());
    this.peek.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    this.board.append(this.peek);
    this.wrap.append(this.board, this.banner);
    this.playEl = document.getElementById('play');
    this.stage.append(this.wrap);
    this.base = document.createElement('canvas');
    this.chart = document.createElement('canvas');

    this.banner.addEventListener('click', () => this.go());
    const cv = this.canvas;
    cv.addEventListener('pointerdown', e => this.down(e));
    cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e));
    cv.addEventListener('pointercancel', e => this.up(e, true));
    // A stopped touch makes no click, and the one tick an iPhone allows needs the click
    // (haptics.js), so only edge touches are stopped while ticks are on.
    this.wrap.addEventListener('touchstart', e => haptics.hold(e), { passive: false });
    this.wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

    // The phone's tilt moves the light and shadows only; a finger never feeds it.
    this.input = steer({ target: el('div'), fullAt: 25 });
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: () => this.draw(),
      onHold: why => this.onHold(why),
    });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    // Keys held for the flippers need their release too (the app passes on only presses).
    this.keyUp = e => { if (!this.dead) this.onKey(e); };
    window.addEventListener('keyup', this.keyUp);
  }

  get rules() {
    return 'Goal: Light the stars. Every star the ball rolls over lights and stays lit. A ball that has just struck a planet, a slingshot, a target, the ramp or the orbit glows for a moment and lights stars a little farther away. Each constellation is a figure, faintly drawn from the start. Light all its stars and it’s drawn in. Light every star to finish the chart. Each chart is a different sky. Its biggest stars are worth three times as much. Finishing a chart earns a ball, up to two a game. The chart carries on from game to game.\n' +
      'Missions: Shoot the sun at the middle of the planets to start one. Each figure on the chart has its own story, told in steps: light the figure, then ride the ramp, loop the orbit and so on, one shot at a time. The pointing hand and the bottom of the table show the next step. There’s no clock, and a mission waits for you across balls and charts, but finishing within a minute earns a speed bonus. Finishing one relights the ball save for 15 seconds (the sun’s grace) and the sun goes dark until you light 12 more stars. Three missions light the sun for the Grand Alignment. After it, each story is a step longer.\n' +
      'Kickback: The moon at the foot of the left outlane throws a ball back onto the table once. It starts each game lit; clear the moon targets to light it again (before you reach them, draw a figure). It waits while the ball save is on.\n' +
      'Bonuses: A skill shot brings starlight: for 20 seconds every star lights from twice as far. When a ball drains, its stars, figures and missions are counted as a bonus, times one more for each mission. A tilted ball loses its bonus.\n' +
      'Sky events: Now and then a comet crosses the sky. Catch its head with the ball to light the stars along its tail. Every fourth constellation you draw in a game brings a meteor shower: falling stars light the chart, and stars count double while it lasts. In the Grand Alignment the moon covers the sun.\n' +
      'Voyage: Charts come in legs of four, each with its own three planets. Later in the voyage, the third chart of each leg asks for something else, such as three named figures or the gold stars, and each chart has a twist. Open Voyage in the menu to see the map.\n' +
      'New parts: The first leg starts with the planets, the slingshots, the ramp, the orbit, the kickback and missions. Each chart after the first brings one more part, such as the moon targets, the spinner or multiball, with a short show-me the first time. A part you have reached stays in every game after.\n' +
      'Flippers: Tap the bottom third of the screen, on the left for the left flipper and on the right for the right. Hold to keep a flipper up, and a ball that lands on it settles there so you can aim.\n' +
      'Launch: Put your right thumb low on the screen and drag down to pull the plunger. The farther you pull, the harder it shoots, and every launch reaches the table. Slide back up to put the plunger back without launching.\n' +
      'Skill shots: The gold band drifts up and down the scale; let go as it passes your pull. A lit landing glows near the top: a soft pull drops the ball on the right, a harder one farther left. Bring the ball down through it for 2,500 and the stars around it. The harder you pull, the more the plunger shakes.\n' +
      'Nudge: Flick a thumb up the screen to bump the table. Three bumps in five seconds tilt it, and the flippers stop until that ball drains.\n' +
      'Balls: Three a game. A ball lost in its first 10 seconds comes back. The glowing moon in the left outlane throws a ball back up once; clear the three moon targets to light it again. Each of your first two trips up the ramp holds the ball in a cradle at its foot, and a new ball comes to the lane. The third trip lets both go: multiball, once a game.\n' +
      'Spinner: A ball up the left lane turns the spinner, and every half turn scores.\n' +
      'Multiplier: Each orbit raises everything you score by one step, up to ×5. It shows under the balls left, and drops back to ×1 after 30 seconds without an orbit or when the ball drains.\n' +
      'Jackpots: While two or more balls are in play, the ramp is lit for a jackpot. Every planet you strike meanwhile adds to it. Two jackpots light a super jackpot on the orbit for 20 seconds.\n' +
      'Hurry-ups: Every third figure you draw lights the orbit or the ramp with a value that counts down. Make the shot before it runs out. On a busy table it waits its turn.\n' +
      'Star chains: Stars the ball lights one right after another make a chain. Every fifth star in a chain pays a bonus, and it grows the longer the chain runs.\n' +
      'Shots: The pointing hands show what each shot is worth right now. The lit ones, up to three, are the best shots to make.\n' +
      'Full screen: While a ball is in play, the buttons slide away. Tap the bar at the top to pause and bring them back. You can turn this off in the menu.\n' +
      'Tonight’s sky: In the menu, a new chart each day, the same for everyone. Each game on it starts fresh; your best score tonight and the nights you’ve played are kept.\n' +
      'Seals: Every chart has three. The first is for its goal, and your lit stars carry over from game to game until you get it. The other two are feats, such as drawing a figure first or finishing on one ball. They count when you light the whole chart within one game. Each leg of the voyage opens once the one before holds enough seals; until then you play on with that leg’s charts. In Voyage, tap Chase seals to play a finished chart again. Seals add up to your rank, and you never lose one.\n' +
      'Help: Until a chart’s first seal, if balls drain quickly, the ball save quietly lasts a little longer, and if the chart stalls for a few games, the ball lights stars from a little farther away.\n' +
      'Gentle table: In the menu, for a slower ball and a longer ball save.\n' +
      'The real sky: Orrery’s figures are invented, but every other chart of the voyage also holds a real constellation, drawn where its stars truly stand and lettered in red capitals. The compass rose shows tonight’s orrery: the planets round the sun as they really are today. The moon targets show last night’s, tonight’s and tomorrow’s moon. Tonight’s sky follows the real calendar: on a meteor shower’s peak night, showers come sooner; on a full moon, the moon targets pay double; the longest night brings a long chart; an eclipse darkens the sun.\n' +
      'Star atlas: In the menu. A page for each real constellation you draw in, each planet you strike and each figure, with what to look for outside. Look up tonight, also in the menu, says which planets you can see tonight and what’s coming up. With Sky facts on, one fact about the real sky comes between balls each game. Some pages are left blank for moments you have yet to find.\n\n' +
      'When a game ends, the ball’s whole path is drawn over the chart. Keep the ones you like.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'pause', label: 'Pause', onTap: () => this.pauseNow() },
      { id: 'kept', label: 'Kept', onTap: () => this.gallery() },
    ]);
    this.setFull(this.full);
    this.newGame(true);
  }

  destroy() {
    this.dead = true;
    window.removeEventListener('keyup', this.keyUp);
    this.loop.stop();
    this.input.stop();
    this.sleep();
    this.ro.disconnect();
    this.wrap.remove();
    if (this.playEl) this.playEl.classList.remove('pb-full', 'pb-bars');
    this.canvas.style.transform = '';
    if (this.S && !this.S.over && this.S.t > 2) this.record(this.S);
  }

  pause() { this.loop.hold('away'); }
  resume() { this.sky = skyNow(); this.paintBase(); this.draw(); }

  askNew() {
    const S = this.S;
    if (S && !S.over && S.t > 10) {
      this.loop.hold('menu');
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You’ll lose this game and its score of ${fmtNum(S.score)}. The stars you’ve lit stay lit.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame(first) {
    const old = this.S;
    if (old && !old.over && old.t > 2) this.record(old);
    this.loop.hold('new');
    const sky = skyStore(), rec = progStore();
    // Where this game plays: the voyage's chart, a chart chosen again from the voyage map to
    // chase its seals, or, when the voyage has come to a leg that isn't open yet, the chart
    // before it with the most seals still to earn.
    let n = sky.n, lit = { ...sky.lit }, done = [...sky.done], why = '';
    if (this.mode === 'chase' && this.chaseN && this.chaseN < sky.n) { n = this.chaseN; lit = {}; done = []; }
    else if (this.mode !== 'tonight' && !G.isOpen(rec, G.machineOf(n))) {
      const m = G.machineOf(n);
      n = G.nextChart(rec, n - 1, n).n; lit = {}; done = [];
      why = `${G.machineName(m)} opens at ${G.needToOpen(m - 1)} seals from ${G.machineName(m - 1)}. You have ${G.machineSeals(rec, m - 1)}.`;
    }
    if (this.mode === 'chase' && !(this.chaseN && this.chaseN < sky.n)) this.mode = 'voyage';
    this.S = P.newGame((Math.random() * 2147483646) | 0, n);
    // the real date's sky, for the moments of wonder (a fireball on a shower's peak night,
    // the sun at rest on a solstice)
    { const d = new Date(), ev = eventsOn(d.getFullYear(), d.getMonth(), d.getDate()); this.S.sky = { shower: ev.some(e => e.kind === 'shower' && e.peak), solstice: ev.some(e => e.kind === 'longest' || e.kind === 'shortest') }; }
    this.S.lit = lit;
    this.S.gentle = this.gentle;
    this.S.done = done;
    this.reveal = 0;
    this.picture = null;
    this.finishing = null; this.nova = null; this.gotBall = false; this.tally = null; this.alive = []; this.dust = []; this.lands = []; this.factShown = false;
    this.juice.reset(0);
    // Tonight's sky starts fresh each game; the voyage carries on from game to game.
    if (this.mode === 'tonight') { this.S.win = tonightN(); this.S.lit = {}; this.S.done = []; }
    this.S.parts = G.partsFor(this.reached(), this.S.win);
    this.S.help = this.helpHere(this.S.win);
    this.litAtStart = Object.keys(this.S.lit).length;
    this.run = G.newRun(this.S, this.litAtStart === 0);
    // the first game of a visit opens with the sky spreading out from the sun
    this.opening = !opened && !reducedMotion() ? { t0: performance.now() } : null;
    opened = true;
    if (!first) sound.play('deal');
    sound.progress(P.progress(this.S));
    this.fit();
    const C = P.chartOf(this.S.win);
    if (isDaily(C.n)) this.say(C.title, `${chartLine(C)} Drag down low on the right to pull the plunger, then let go.`, 'Tap to start');
    else this.say(C.title, `${placeLine(C)} Drag down low on the right to pull the plunger, then let go.`, 'Tap to start', sealsEl(C.n, [], [why, this.run.fresh ? '' : 'Seals 2 and 3 count when you light the whole chart in one game.'].filter(Boolean).join(' ')));
    const part = this.partHere();
    if (part) this.showDemo(part, 'Tap to start');
    this.refresh();
    if (this.opening) {
      const S = this.S;
      this.banner.hidden = true; this.draw();
      setTimeout(() => { if (!this.dead && this.S === S && this.loop.held && !S.over) this.banner.hidden = false; }, OPEN_MS);
    }
  }

  litCount() { return Object.keys(this.S.lit).length; }

  // The quiet help, only until a chart's first seal: chasing seals 2 and 3 is all your own.
  helpHere(n) {
    if (!isDaily(n) && G.sealsOf(progStore(), n)[0]) return { save: 0, reach: 1 };
    return P.helpFor(store.get('pinball:recent', []) || []);
  }

  // The voyage's chart as far as it is open: the parts it has brought are on the table.
  reached() {
    const sky = skyStore();
    return G.isOpen(progStore(), G.machineOf(sky.n)) ? sky.n : Math.max(1, sky.n - 1);
  }
  // A part this chart brings, not yet shown: on the voyage's own chart, the first time.
  partHere() {
    const S = this.S, part = G.partOf(S.win);
    return part && S.win === this.reached() && !progStore().firsts.includes('part:' + part.id) ? part : null;
  }
  // Its show-me: the table dimmed but for the part, a ghost ball riding its shot, and its
  // words on a card away from it (low on the page, or high for a part low on the table).
  // Told once ever.
  showDemo(part, tap) {
    const rec = progStore();
    if (G.first(rec, 'part:' + part.id)) saveProg(rec);
    this.say(`New: ${part.name}`, part.teach, tap);
    this.banner.classList.add(part.spot && part.spot[1] > 0.9 ? 'pb-high' : 'pb-low');
    this.demo = { part, t0: performance.now() };
    this.draw();
  }

  // One fact about the real sky a game, when Sky facts is on: between balls, or on the
  // finished chart's card if that comes first. Read once, kept in the atlas.
  nextFact() {
    if (!this.facts || this.factShown) return null;
    const a = atlasStore(), f = factFor(a.facts, P.chartOf(this.S.win).night);
    this.factShown = true;
    if (!a.facts.includes(f.id)) { a.facts.push(f.id); store.set('pinball:atlas', a); }
    return f;
  }
  factBetween() {
    const f = this.nextFact();
    if (!f) return;
    this.loop.hold('fact');
    this.say(`From the star atlas: ${f.about}`, f.text, 'Tap to play on');
  }
  setFacts(on) { this.facts = on; store.set('opt:pinball:facts', on); }

  // A moment of wonder: nothing to win, only the moment and its page in the star atlas.
  wonder(id) {
    const W = WONDERS.find(w => w.id === id);
    if (!W) return;
    const fresh = atlasAdd('wonder:' + id);
    this.note(W.name, fresh ? 'A moment of wonder, and a new page in your star atlas' : 'A moment of wonder', 3200);
    if (id === 'idle') {
      // the clockwork plays a little tune as it turns
      const S = this.S, tune = [0, 2, 4, 1, 3, 5, 4, 2, 0];
      tune.forEach((c, i) => setTimeout(() => { if (!this.dead && this.S === S) sound.play('twinkle', { c }); }, 300 + i * 340));
    } else if (id === 'fireball' || id === 'monster' || id === 'restsun') sound.play('constellation', { n: 4 });
  }

  // A first, told once ever (a multiball, a comet, the Grand Alignment).
  firstTime(key, line) {
    const rec = progStore();
    if (!G.first(rec, key)) return;
    saveProg(rec);
    this.note(line + '!', 'A first', 2600);
  }

  // After a finished chart: on to the next, back to the voyage after a chase, or, when the
  // next leg isn't open yet, a chart of this one with seals still to earn.
  advance() {
    const S = this.S, rec = progStore(), sky = skyStore(), n = S.win;
    let to;
    if (isDaily(n)) return;
    if (n >= sky.n) {
      store.set('pinball:sky', { v: 2, n: n + 1, lit: {}, done: [] });
      to = G.isOpen(rec, G.machineOf(n + 1)) ? n + 1 : G.nextChart(rec, n, n + 1).n;
    } else {
      to = G.isOpen(rec, G.machineOf(sky.n)) ? sky.n : G.nextChart(rec, sky.n - 1, sky.n).n;
      this.mode = 'voyage';
    }
    S.win = to - 1;
    P.nextWindow(S);
    const k = skyStore();
    if (to === k.n) { S.lit = { ...k.lit }; S.done = [...k.done]; }
    S.parts = G.partsFor(this.reached(), to);
    S.help = this.helpHere(to);
    this.run = G.newRun(S, Object.keys(S.lit).length === 0);
  }

  say(title, line, tap, extra) {
    // with a choice beside it (extra), the way on is a clear main button and the choice a quiet one below
    const kids = [el('b', { text: title }), el('span', { text: line }), extra ? el('span', { class: 'pb-go', text: tap }) : el('i', { text: tap })];
    if (extra) kids.push(...[].concat(extra).filter(Boolean));
    this.banner.replaceChildren(...kids);
    this.banner.classList.remove('pb-low', 'pb-high');
    this.banner.hidden = false;
  }

  // A tap on the banner: asks for motion the first time (for the light only), then plays.
  async go() {
    if (this.dead || this.going) return;
    const S = this.S;
    if (S.over) { this.newGame(); return; }
    if (this.finished && isDaily(S.win)) this.finished = false;
    if (this.demo) { this.demo = null; if (this.demoNote) { this.note(...this.demoNote); this.demoNote = null; } }
    else if (this.finished) {
      this.finished = false; this.advance(); this.paintBase(); this.paintChart(); this.refresh();
      const C = P.chartOf(S.win), say = C.n === C.leg.first ? [`${C.leg.name}: new planets`, P.missionsOf(S).map(m => m.name).join(', '), 3200] : [C.title, `${goalLine(C)}${C.twist ? ' ' + TWIST_TEXT[C.twist] : ''}`, 3200];
      // a part this chart brings is shown first; the chart's own notice follows
      const part = this.partHere();
      if (part) { this.demoNote = say; this.showDemo(part, 'Tap to play'); return; }
      this.note(...say);
    }
    this.going = true;
    try {
      if (!this.asked) {
        // Asked first thing in the tap (an iPhone allows it only then), but not waited
        // for: the tilt only moves the light, so play starts at once.
        this.asked = true;
        try { this.input.ask().then(() => { if (this.input.mode === 'tilt') this.input.setLevel(); }, () => {}); } catch { /* the light just stays still */ }
      }
      if (this.dead) return;
      this.banner.hidden = true;
      this.wake();
      this.loop.go();
      this.refresh();
    } finally { this.going = false; }
  }

  onHold(why) {
    if (why !== 'new') { this.demo = null; if (this.demoNote) { this.note(...this.demoNote); this.demoNote = null; } }
    this.ptrs.clear();
    this.keys = [false, false];
    this.pull = null;   // a pause lets go of the plunger without a launch
    this.sleep();
    if (this.dead || !this.S) return;
    if (why !== 'new' && why !== 'done' && why !== 'fact' && !this.S.over && !this.finished) this.say('Paused', 'The ball is waiting.', 'Tap to go on');
    this.refresh();
    this.draw();
  }

  pauseNow() { if (this.S && !this.S.over && !this.loop.held) { sound.play('tap'); this.loop.hold('asked'); } }
  wake() { if (!this.awake) this.awake = keepAwake(); }
  sleep() { const a = this.awake; this.awake = null; if (a) a.then(r => r && r.release && r.release()); }

  // ----- size and layers -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const cs = getComputedStyle(this.wrap), pad = side => parseFloat(cs['padding' + side]) || 0;
    const k = Math.floor(Math.min(W - pad('Left') - pad('Right'), (H - pad('Top') - pad('Bottom')) / 2));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.k = k; this.u = k * dpr; this.dpr = dpr;
    // the pause button shrinks a little on a small table, and the star count starts past it
    const pk = Math.max(32, Math.min(40, Math.round(k * 0.105)));
    this.peek.style.setProperty('--pk', pk + 'px'); this.peekEnd = 0.012 * k + pk + 12;
    for (const cv of [this.canvas, this.base, this.chart]) { cv.width = Math.round(this.u); cv.height = Math.round(2 * this.u); }
    this.canvas.style.width = k + 'px';
    this.canvas.style.height = 2 * k + 'px';
    this.paintBase();
    this.paintChart();
    this.draw();
  }
  paintBase() { if (this.u && this.S) drawTable(this.base.getContext('2d'), this.u, this.sky, this.lean, P.chartOf(this.S.win), false); this.baseLean = { ...this.lean }; }
  paintChart() {
    if (!this.u || !this.S) return;
    const g = this.chart.getContext('2d');
    g.clearRect(0, 0, this.chart.width, this.chart.height);
    drawChart(g, this.u, this.S.win, this.S.lit, this.S.done, { half: this.S.half });
  }

  draw() {
    const S = this.S, u = this.u;
    if (!S || !u || this.dead) return;
    const g = this.canvas.getContext('2d');
    // the table's shadows follow the tilt, redrawn only when it has moved enough to see
    if (this.input.mode === 'tilt' && Math.hypot(this.lean.x - this.baseLean.x, this.lean.y - this.baseLean.y) > 0.12) this.paintBase();
    g.drawImage(this.base, 0, 0);
    // The chart, turned round the sun on a turning sky, and what moves on it.
    const C = P.chartOf(S.win), ang = P.chartAngle(C, S.t), still = reducedMotion();
    g.save();
    // depth: the stars lie a little deeper than the brass, so they slide against it as the phone tilts
    const dx = -this.lean.x * DEPTH * u, dy = -this.lean.y * DEPTH * u;
    tablePath(g, u); g.clip();
    if (dx || dy) g.translate(dx, dy);
    if (ang) { g.translate(P.SUN.x * u, P.SUN.y * u); g.rotate(ang); g.translate(-P.SUN.x * u, -P.SUN.y * u); }
    g.drawImage(this.chart, 0, 0);
    drawTwists(g, u, S, S.t, still);
    const attract = S.wait && !this.loop.held && !S.over;
    if (!still) this.juice.twinkle(g, u, C, S.lit, S.t, attract);
    if (this.nova) {
      const e = (performance.now() - this.nova.t0) / 1100;
      if (e >= 1) this.nova = null;
      else { const q = C.panes[this.nova.i]; g.strokeStyle = `rgba(156,47,28,${0.8 * (1 - e)})`; g.lineWidth = Math.max(2, u / 120 * (1 - e)); g.beginPath(); g.arc(q.x * u, q.y * u, P.NOVA_R * u * (0.3 + e), 0, 7); g.stroke(); }
    }
    const tnow = performance.now();
    this.alive = this.alive.filter(a => tnow - a.t0 < ALIVE_MS);
    for (const a of this.alive) drawAlive(g, u, C, a.sec, (tnow - a.t0) / ALIVE_MS);
    // the meteor shower: a star falling onto the chart, and rings where they landed
    const aim = S.shower && S.shower.aim;
    if (aim && !still && C.panes[aim.i]) drawMeteor(g, u, C.panes[aim.i], Math.min(1, (S.t - aim.t0) / (aim.at - aim.t0)));
    this.lands = this.lands.filter(l => tnow - l.t0 < 900);
    for (const l of this.lands) if (C.panes[l.i]) drawLanding(g, u, C.panes[l.i], (tnow - l.t0) / 900);
    g.restore();
    if (S.shower && !still) drawShowerSky(g, u, S.t, Math.min(1, (S.shower.until - S.t) / 1.5, 1));
    if (S.align === 'on') drawEclipse(g, u, S.t, Math.min(1, (S.t - S.alignUntil + P.ALIGN_SECS) / 1.5, (S.alignUntil - S.t) / 1.5), still);
    drawDust(g, u, this.dust);
    drawComet(g, u, S, still);
    // moments of wonder drawn on the table (see wonders() in the rules)
    if (S.fireball != null && !still && S.t - S.fireball < FIREBALL_SECS) drawFireball(g, u, (S.t - S.fireball) / FIREBALL_SECS);
    if (S.monster != null && S.t - S.monster < MONSTER_SECS) drawMonster(g, u, (S.t - S.monster) / MONSTER_SECS);
    if (S.restUntil && S.t < S.restUntil) drawRestingSun(g, u, Math.max(0, Math.min(1, (S.restUntil - S.t) / 1.2, (S.t - S.restUntil + 5) / 0.8)), S.t);
    const fin = this.finishing ? (performance.now() - this.finishing.t0) / FINISH_MS : 1;
    if (fin < 1) drawFinish(g, u, C, fin);
    if (this.reveal > 0) drawPath(g, u, S.path, Math.min(1, this.reveal));
    else {
      // a short trail of ink dots behind the ball while playing, as a comet's track on an old chart
      const P0 = S.path, n = P0.length;
      g.save(); g.fillStyle = '#2b1d10';
      for (let i = Math.max(1, n - 12); i < n; i++) {
        const b = P0[i];
        if (!b) continue;
        const f = (i - n + 12) / 12;
        g.globalAlpha = 0.15 + 0.5 * f; g.beginPath(); g.arc(b[0] * u, b[1] * u, Math.max(0.8, u * 0.0028 * f), 0, 7); g.fill();
      }
      g.restore();
    }
    const now = performance.now();
    const pull = this.pullNow(now);
    // while a ball waits in the lane, the planets glint one after another
    if (attract && !still) for (let i = 0; i < 3; i++) this.juice.planet[i] = Math.max(this.juice.planet[i], 0.35 * Math.max(0, Math.sin(S.t * 2 - i * 2.1)) ** 4);
    this.juice.drawRubber(g, u, still);
    if (this.reveal <= 0) this.juice.drawTable(g, u, S, S.t, still, attract);
    drawParts(g, u, S, this.fx, { lean: this.lean, t: S.t, pull, still: reducedMotion(), kicked: this.kickedAt ? (now - this.kickedAt) / 1000 : 9 });
    if (this.reveal <= 0) this.juice.drawOver(g, u, S, S.t, still);
    const gl = P.goalOf(S);
    drawHud(g, u, S, gl.lit, gl.all, S.t, reducedMotion(), this.noteNow(), this.full ? this.peekEnd * this.dpr : 0);
    this.juice.drawScore(g, u, S);
    // a light shake on big moments (moves the whole table in its frame)
    const [sx, sy] = this.juice.shakeOffset(), tf = sx || sy ? `translate(${(sx * this.k).toFixed(1)}px,${(sy * this.k).toFixed(1)}px)` : '';
    if (this.canvas.style.transform !== tf) this.canvas.style.transform = tf;
    const op = this.opening ? (now - this.opening.t0) / OPEN_MS : 1;
    if (op < 1) drawOpening(g, u, op); else this.opening = null;
    if (this.tally) { const ms = now - this.tally.t0; if (ms > TALLY_MS || S.over) this.tally = null; else drawTally(g, u, this.tally.e, ms, reducedMotion()); }
    const demo = this.demo ? (now - this.demo.t0) / 1000 : 0;
    if (this.demo) drawDemo(g, u, this.demo.part, demo, reducedMotion());
    if (S.tilt) {
      g.font = font('', u * 0.08); g.textAlign = 'center'; g.fillStyle = VERM;
      g.fillText('Tilt', 0.46 * u, 1.2 * u);
    }
    if (this.loop.held && (this.reveal > 0 && this.reveal < 1 || this.pull || this.spring || fin < 1 || op < 1 || (this.demo && demo < DEMO_SECS + 0.1))) {
      if (!this.still) this.still = requestAnimationFrame(() => { this.still = 0; this.redrawHeld(); });
    }
  }
  // Notices: written one at a time in the cartouche on the apron, below the flippers, never
  // over the planets; a few wait their turn, and the mission shows again when they're done.
  note(line, sub = '', ms = 2200) {
    const q = this.notes || (this.notes = []);
    if (q.some(n => n.line === line && n.sub === sub)) return;
    q.push({ line, sub, ms, t0: 0 });
    if (q.length > 3) q.splice(1, q.length - 3);     // keep the one showing and the newest two
  }
  noteNow() {
    const q = this.notes || [], now = performance.now();
    while (q.length) {
      const n = q[0];
      if (!n.t0) n.t0 = now;
      const ms = q.length > 1 ? Math.min(n.ms, 1600) : n.ms;
      if (now - n.t0 < ms) return { ...n, f: (now - n.t0) / ms };
      q.shift();
    }
    return null;
  }
  redrawHeld() { if (this.reveal > 0 && this.reveal < 1) this.reveal = Math.min(1, this.reveal + 1 / 150); this.draw(); }

  // ----- play -----

  tick(dt) {
    const S = this.S;
    if (S.over) return;
    if (this.input.mode === 'tilt') { const l = this.input.read(dt); this.lean = { x: l.x, y: l.y }; }
    this.keys = this.oneThumb ? [this.anyHeld(), this.anyHeld()] : [this.sideHeld(0), this.sideHeld(1)];
    // A press let go since the last step counts for the share of the step it was held, so a
    // quick tap is a soft flick and even one shorter than a frame is never lost.
    const now = performance.now(), prev = this.tickAt || now - 16.7;
    for (let i = 0; i < 2; i++) { const u = (this.lastUp || [])[i]; if (!this.keys[i] && u && u.t > prev) this.keys[i] = Math.max(0.125, Math.min(1, (u.t - Math.max(u.t0, prev)) / Math.max(1, now - prev))); }
    this.tickAt = now;
    // the flippers clack as they go up
    for (let i = 0; i < 2; i++) { if (this.keys[i] && !this.flipWas[i] && !S.tilt) { this.punch('flipper', 0.16); this.punch('click', 0.1); } this.flipWas[i] = this.keys[i]; }
    // a ball riding the ramp (or its wire return) rolls audibly, higher pitched the higher it is
    const rider = S.balls.find(q => q.on === 'ramp' || q.on === 'back');
    if (rider && this.ready('roll', 0.065)) {
      const band = Math.max(0, Math.min(4, Math.round((1 - rider.y) / 0.75 * 4)));
      sound.noise(PUNCH['roll' + band], Math.min(0.12, 0.03 + 0.03 * Math.abs(rider.v || 0)));
    }
    // a moment of slow motion as multiball or the Grand Alignment begins
    const slow = this.slowAt ? Math.min(1, (performance.now() - this.slowAt) / 900) : 1;
    if (slow >= 1) this.slowAt = 0;
    S.pulling = !!this.pull;   // pulling the plunger is not sitting idle
    const events = P.tick(S, dt * SPEED * (S.gentle ? P.GENTLE.speed : 1) * (0.35 + 0.65 * slow * slow), this.keys);
    for (let i = 0; i < 3; i++) this.fx.flash[i] = Math.max(0, this.fx.flash[i] - dt * 4);
    if (events.length) this.happened(events);
    this.juice.step(dt, S);
    // the spinner's points, shown once as a total when it slows
    if (this.spinTally && (!S.spin || S.spin.w < 1.2 || performance.now() - this.spinLast > 600)) { this.juice.pop(P.SPINNER.x + 0.075, P.SPINNER.y, this.spinTally); this.spinTally = 0; }
    this.stardust(dt);
    if (S.t - (this.shownAt || 0) > 0.5) { this.shownAt = S.t; this.refresh(); }
  }

  // Motes of stardust fall behind a glowing ball and fade (none under reduced motion).
  stardust(dt) {
    const D = this.dust;
    for (const d of D) { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt / 0.6; }
    while (D.length && D[0].life <= 0) D.shift();
    if (reducedMotion()) return;
    for (const b of this.S.balls) {
      if (b.charge < 0.3 || D.length > 140) continue;
      const v = Math.hypot(b.vx, b.vy), n = v > 0.4 ? 2 : 1;
      for (let i = 0; i < n; i++) D.push({ x: b.x + (Math.random() - 0.5) * P.R, y: b.y + (Math.random() - 0.5) * P.R, vx: -b.vx * 0.08 + (Math.random() - 0.5) * 0.06, vy: -b.vy * 0.08 + (Math.random() - 0.5) * 0.06, life: 0.6 + Math.random() * 0.4 * b.charge, col: b.col });
    }
  }

  sideHeld(i) { if (i ? this.held.r : this.held.l) return true; for (const p of this.ptrs.values()) if (p.side === i) return true; return false; }
  anyHeld() { if (this.held.l || this.held.r) return true; for (const p of this.ptrs.values()) if (p.side === 0 || p.side === 1) return true; return false; }

  // A note, but not two of the same kind closer than `gap` seconds: fast bumper rattles
  // stay music, not a buzz.
  ready(name, gap = 0.09) {
    const t = this.S.t;
    if (t - (this.lastNote[name] || -9) < gap) return false;
    this.lastNote[name] = t;
    return true;
  }

  // A short thump, snap or whoosh beside the music (pinballfx.js PUNCH), not twice too close.
  punch(name, gain, gap = 0.05) { if (this.ready('p-' + name, gap)) sound.noise(PUNCH[name], gain); }
  // Where the first ball is now, and where a star of the chart is now (the chart may turn).
  ballXY() { const b = this.S.balls[0]; return b ? [b.x, b.y] : [0.47, 1.3]; }
  starXY(i) {
    const C = P.chartOf(this.S.win), q = C.panes[i];
    if (!q) return this.ballXY();
    const a = P.chartAngle(C, this.S.t), dx = q.x - P.SUN.x, dy = q.y - P.SUN.y;
    return [P.SUN.x + dx * Math.cos(a) - dy * Math.sin(a), P.SUN.y + dx * Math.sin(a) + dy * Math.cos(a)];
  }
  sectionXY(sec) {
    const C = P.chartOf(this.S.win), ps = (C.sections[sec] || {}).panes || [];
    if (!ps.length) return this.ballXY();
    const xy = ps.map(i => this.starXY(i));
    return [xy.reduce((a, p) => a + p[0], 0) / xy.length, xy.reduce((a, p) => a + p[1], 0) / xy.length];
  }

  // What the player sees and feels for each thing that happens: points popping where they
  // were won, sparks, flashes and a light shake (pinballfx.js), beside the notes.
  show(e) {
    const S = this.S, J = this.juice, still = reducedMotion(), PT = P.POINTS;
    // flecks of gold leaf, ultramarine and ink (the atlas's own colors)
    const GOLD = '176,126,36', BLUE = '63,111,168', WHITE = '43,29,16';
    switch (e.type) {
      case 'bumper': { const p = P.planetAt(S, e.i), [bx, by] = this.ballXY(); J.planet[e.i] = 1; J.pop(p.x, p.y - p.r, e.pts || PT.bumper); J.burst((bx + p.x) / 2, (by + p.y) / 2, GOLD, 7, 0.7, 0, still); J.shake(0.12, still); this.punch('bumper', 0.34); break; }
      case 'sling': { const [a, , c] = P.SLINGS[e.i], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2; J.sling[e.i] = 1; J.slingHit(e.i, e.at); J.pop(mx, my, e.pts || PT.sling); J.burst(mx, my, WHITE, 6, 0.6, 0, still); J.shake(0.1, still); this.punch('sling', 0.3); this.punch('snap', 0.14); break; }
      case 'target': { const T = P.TARGETS[e.i], y = (T.y1 + T.y2) / 2; J.pop(T.x - 0.04, y, e.pts || PT.target); J.burst(T.x - 0.01, y, BLUE, 8, 0.6, 0, still); this.punch('target', 0.26); break; }
      case 'bank': J.pop(0.7, 1.05, e.pts || PT.bank, 'Three moons', true); J.burst(0.77, 1.095, BLUE, 26, 0.8, 0.16, still); J.shake(0.5, still); break;
      case 'climb': { const [x, y] = this.ballXY(); J.pop(x, y, e.pts || PT.climb); J.burst(x, y, GOLD, 14, 0.7, 0.08, still); J.shake(0.35, still); this.punch('ramp', 0.3, 0.2); this.punch('clatter', 0.22, 0.2); break; }
      case 'ramptop': this.punch('click', 0.14, 0.2); break;
      case 'lane': if (e.lit) { const x = P.LANES.x0 + (e.i + 0.5) * P.LANES.w; J.pop(x, P.LANES.y1 - 0.03, e.pts || PT.lane); J.burst(x, P.LANES.mid, GOLD, 8, 0.6, 0, still); this.punch('click', 0.12, 0.08); } break;
      case 'chime': J.pop(e.x, e.y - 0.04, e.pts || PT.chime); J.burst(e.x, e.y, GOLD, e.lit ? 8 : 4, 0.5, 0, still); this.punch('click', 0.14, 0.06); break;
      case 'hole': J.pop(P.HOLE.x, P.HOLE.y - 0.07, e.pts || PT.hole); J.shake(0.25, still); this.punch('thunk', 0.35); this.punch('boom', 0.2, 0.3); if (!still) this.slowAt = performance.now(); break;
      case 'holeway': this.punch('click', 0.12, 0.06); break;
      case 'holeout': if (e.way === 'soft') { J.shake(0.05, still); this.punch('kicker', 0.15); break; }
        J.burst(P.HOLE.x, P.HOLE.y, GOLD, 28, 1.1, 0.2, still); J.shake(0.7, still); this.punch('kicker', 0.45); this.punch('boom', 0.35, 0.4); break;
      case 'chimes': J.pop(0.47, 0.9, e.pts || PT.chimes, 'Chord', true); for (const Q of P.CHIME_POSTS) J.burst(Q.x, Q.y, GOLD, 12, 0.8, 0.1, still); J.shake(0.25, still); break;
      case 'lanes': J.pop(0.47, P.LANES.y1 - 0.05, e.pts || PT.lanes, `Bonus ×${e.x}`, true); J.burst(0.47, P.LANES.mid, GOLD, 26, 0.9, 0.14, still); J.shake(0.3, still); break;
      case 'lanechange': this.punch('tick', 0.06, 0.03); break;
      case 'cradleout': this.punch('clatter', 0.2, 0.2); break;
      case 'reset': if (P.TARGET_LOOK.down === 'slot') this.punch('click', 0.12, 0.2); break;   // the moons stand up again
      case 'loop': { const [x, y] = this.ballXY(); J.pop(x, y, e.pts || PT.loop); J.burst(x, y, '122,88,173', 10, 0.6, 0, still); this.punch('ramp', 0.22, 0.2); break; }
      case 'aimshot': J.pop(e.x, e.y - 0.05, e.pts || 0, 'Landing!', true); J.burst(e.x, e.y, GOLD, 30, 1, 0.15, still); J.shake(0.4, still); break;
      case 'skill': { const [x, y] = this.ballXY(); J.pop(Math.max(0.3, x - 0.2), y, e.pts || PT.skill, 'Skill shot', true); J.burst(x, y, GOLD, 24, 0.9, 0.12, still); J.shake(0.4, still); break; }
      case 'spin': if (P.ORBIT_LOOK.tally) { this.spinTally = (this.spinTally || 0) + (e.pts || PT.spin); this.spinLast = performance.now(); } else J.pop(P.SPINNER.x, P.SPINNER.y, e.pts || PT.spin); break;
      case 'star': { const [x, y] = this.starXY(e.i); J.pop(x, y, e.pts || PT.pane); J.burst(x, y, e.col != null ? rgbOf(e.col) : WHITE, 5, 0.35, 0, still); break; }
      case 'meteor': case 'nova': { const [x, y] = this.starXY(e.i); J.burst(x, y, WHITE, 14, 0.6, 0.1, still); break; }
      case 'constellation': { const [x, y] = e.sec != null ? this.sectionXY(e.sec) : this.ballXY(); J.pop(x, y, e.pts || PT.figure, e.name, true); J.burst(x, y, GOLD, 40, 0.9, 0.16, still); J.shake(0.4, still); break; }
      case 'chart': J.pop(0.47, 0.5, e.pts || 0, 'Chart finished', true); J.burst(P.SUN.x, P.SUN.y, GOLD, 90, 1.3, 0.5, still); J.shake(1, still); this.punch('boom', 0.45, 0.5); break;
      case 'lock': { const c = e.at || { x: 0.22, y: 0.95 }; J.pop(c.x, c.y + 0.1, PT.lock, 'Ball held', true); J.burst(c.x, c.y, GOLD, 18, 0.7, 0.1, still); } J.shake(0.4, still); this.punch('boom', 0.3, 0.5); break;
      case 'multi': { const c = P.RAMP_LOOK.release === 'cradle' ? P.CRADLE[0] : { x: 0.22, y: 0.95 }; J.pop(0.47, 0.9, 0, 'Multiball!', true); J.burst(c.x, c.y, GOLD, 50, 1.1, 0.3, still); } J.shake(1, still); this.punch('boom', 0.45, 0.5); if (!still) this.slowAt = performance.now(); break;
      case 'comet': J.pop(e.x, e.y, e.pts || 0, 'Comet', true); J.burst(e.x, e.y, WHITE, 50, 1.0, 0.25, still); J.shake(0.8, still); this.punch('boom', 0.4, 0.5); break;
      case 'mdone': J.pop(P.SUN.x, P.SUN.y - 0.08, (e.pts || 0) + (e.speed || 0), e.speed ? 'Mission · speed bonus' : 'Mission', true); J.burst(P.SUN.x, P.SUN.y, GOLD, 40, 1.0, 0.2, still); J.shake(0.5, still); this.punch('boom', 0.35, 0.5); break;
      case 'sun': J.burst(P.SUN.x, P.SUN.y, GOLD, 22, 0.8, 0.12, still); J.shake(0.3, still); this.punch('ramp', 0.3, 0.2); break;
      case 'bonus': this.tally = { e, t0: performance.now() }; break;
      case 'align': J.pop(0.47, 0.5, e.pts || 0, 'Grand Alignment', true); J.burst(P.SUN.x, P.SUN.y, GOLD, 80, 1.2, 0.45, still); J.shake(1, still); this.punch('boom', 0.45, 0.5); if (!still) this.slowAt = performance.now(); break;
      case 'mult': { const [x, y] = this.ballXY(); J.pop(Math.max(0.3, x - 0.12), y + 0.08, 0, `×${e.x}`, true); J.burst(x, y, '122,88,173', 18 + 6 * e.x, 0.8, 0.1, still); J.shake(0.2 + 0.08 * e.x, still); break; }
      case 'jackpot': { const [x, y] = this.ballXY(); J.pop(x, y - 0.05, e.pts, e.n > 1 ? `Jackpot ${e.n}` : 'Jackpot', true); J.burst(x, y, GOLD, 70, 1.2, 0.35, still); J.shake(0.9, still); this.punch('boom', 0.45, 0.5); break; }
      case 'superjack': J.pop(0.47, 0.4, e.pts, 'Super jackpot', true); J.burst(P.SUN.x, P.SUN.y, GOLD, 110, 1.4, 0.6, still); J.shake(1, still); this.punch('boom', 0.5, 0.5); if (!still) this.slowAt = performance.now(); break;
      case 'hurrygot': { const [x, y] = this.ballXY(); J.pop(Math.max(0.3, x - 0.1), y, e.pts, 'Hurry-up', true); J.burst(x, y, GOLD, 50, 1.0, 0.25, still); J.shake(0.7, still); this.punch('boom', 0.4, 0.5); break; }
      case 'chain': { const [x, y] = this.ballXY(); J.pop(Math.max(0.3, Math.min(0.7, x)), y - 0.07, e.pts, `Chain of ${e.n}`, true); J.burst(x, y, BLUE, 12 + e.n, 0.7, 0.1, still); J.shake(0.15 + 0.04 * Math.min(8, e.n / 5), still); break; }
      case 'saved': { const [x, y] = this.ballXY(); J.burst(x, y, BLUE, 16, 0.7, 0.08, still); break; }
      case 'kickback': { this.kickedAt = performance.now(); J.burst((0.04 + P.OUT_L) / 2, 1.76, GOLD, 18, 0.8, 0.1, still); J.shake(0.3, still); this.punch('kicker', 0.4, 0.2); this.punch('snap', 0.12); break; }
      case 'drain': this.punch('drain', 0.2, 0.5); break;
      case 'tilt': J.shake(1, still); break;
      case 'wonder': if (e.id === 'plunger') { J.pop(P.SUN.x, P.SUN.y - 0.1, 0, 'Straight to the sun', true); J.burst(P.SUN.x, P.SUN.y, GOLD, 120, 1.5, 0.7, still); J.shake(0.6, still); this.punch('boom', 0.4, 0.5); if (!still) this.slowAt = performance.now(); } break;
      default: break;
    }
  }

  happened(events) {
    const S = this.S;
    let chart = false;
    G.track(this.run, events, S);
    for (const e of events) {
      try { this.show(e); } catch (err) { console.error(err); }
      switch (e.type) {
        case 'bumper': { this.fx.flash[e.i] = 1; if (this.ready('bumper')) sound.play('bumper', { i: e.i }); const m = P.missionsOf(S)[e.i]; if (m) atlasAdd('planet:' + m.name); break; }
        case 'sling': if (this.ready('sling', 0.15)) sound.play('sling'); break;
        case 'target': if (this.ready('target')) sound.play('target', { i: e.i }); break;
        case 'bank': sound.play('bank'); break;
        case 'lane': if (e.lit) sound.play('lane', { i: e.i, n: e.n }); break;
        case 'chime': sound.play('chime', { i: e.i, n: e.n }); break;
        case 'hole': sound.play('hole', { n: e.n }); this.note('The black hole', P.HOLE.ways === 'flip' ? 'Hold right for the windows, or let it hurl the ball round the orbit' : `${e.n} stars lit`, 1600); this.firstTime('hole', 'Your first swallow'); break;
        case 'holeout': if (e.way !== 'soft') sound.play('holeout', { way: e.way }); break;
        case 'chimes': sound.play('chimes'); if (e.got !== 'sun' && e.got !== 'kick') this.note('Chord', e.got === 'save' ? `Ball save for ${P.CHIMES.save} seconds` : 'All three chime posts rang'); this.firstTime('chimes', 'Your first chord'); break;
        case 'lanes': sound.play('lanes'); this.note('Three windows', `Bonus ×${e.x} this ball, and a star`); this.firstTime('lanes', 'Your first three windows'); break;
        case 'climb': sound.play('climb', { n: e.n }); break;
        case 'lit': this.note('Two balls held', 'Take the ramp again for multiball'); break;
        case 'multi': sound.play('climb', { n: 6 }); this.firstTime('multi', 'Your first multiball'); break;
        case 'loop': sound.play('loop'); break;
        case 'skill': sound.play('loop'); break;
        case 'aimshot': sound.play('constellation'); break;
        case 'star': { chart = true; const n = S.chain ? S.chain.n : this.juice.chainStep(S.t); if (this.ready('twinkle', 0.06)) { if (n >= 3) sound.play('chain', { n: Math.min(8, n - 1) }); else sound.play('twinkle', { c: e.col }); } break; }
        case 'constellation': {
          chart = true; if (!reducedMotion() && e.sec != null) this.alive.push({ sec: e.sec, t0: performance.now() }); sound.play('constellation', { n: e.n }); saveSky(S); sound.progress(P.progress(S));
          const F = e.sec != null && P.chartOf(S.win).sections[e.sec];
          if (F && F.real) { const fresh = atlasAdd('real:' + F.id); this.note(`${F.name}: a real constellation`, fresh ? 'A new page in your star atlas' : 'Look for it outside', 2600); }
          else if (F && !F.hidden) atlasAdd('fig:' + F.figure);
          break;
        }
        case 'chart': chart = true; this.chartDone(e.n); break;
        case 'spin': if (P.ORBIT_LOOK.tally) this.punch('tick', Math.min(0.16, 0.05 + 0.008 * (S.spin ? S.spin.w : 0)), 0.02); else if (this.ready('spin', 0.07)) sound.play('target', { i: 1 }); break;
        case 'lock': sound.play('bank'); if (e.n < 2) this.note('Ball held', 'Hold one more for multiball'); break;
        case 'cometin': sound.play('loop'); this.note('A comet!', 'Catch its head with the ball'); break;
        case 'comet': chart = true; sound.play('constellation', { n: 5 }); this.firstTime('comet', 'Your first comet caught'); break;
        case 'shower': sound.play('bank'); this.note('Meteor shower', 'Stars count double'); break;
        case 'meteor': chart = true; this.lands.push({ i: e.i, t0: performance.now() }); break;
        case 'half': chart = true; if (this.ready('twinkle', 0.06)) sound.play('twinkle', { c: e.col || 3 }); break;
        case 'nova': chart = true; this.nova = { i: e.i, t0: performance.now() }; sound.play('constellation', { n: 4 }); break;
        case 'extra': this.gotBall = true; break;   // told on the chart's banner
        case 'saved': sound.play('saved'); this.note('Ball saved'); break;
        case 'kickback': this.note('Kickback!', P.partOn(S, 'moons') ? 'Clear the moons to light it again' : 'Draw a figure to light it again'); break;
        case 'kicklit': this.note(e.by === 'chimes' ? 'Chord: kickback lit' : 'Kickback lit', 'The moon in the left outlane'); break;
        case 'tilt': sound.play('tilt'); break;
        case 'nudge': if (e.warn) this.note('Careful', 'One more bump tilts it'); break;
        case 'drain': sound.play('drain'); if (!S.over) { this.note(`Ball ${S.ball} of ${P.ballsOf(S)}`, `Score ${fmtNum(S.score)}`); this.factBetween(); } break;
        case 'mstart': sound.play('loop'); this.note(e.title, `${e.steps} steps. First: ${lower1(e.text)}`, 2600); this.firstTime('mission', 'Your first mission'); break;
        case 'mstep': if (this.ready('twinkle', 0.06)) sound.play('twinkle', { c: 0 }); break;
        case 'mnext': sound.play('target', { i: 2 }); break;   // the apron shows the next step
        case 'mdone': sound.play('constellation', { n: 3 }); this.note(`${e.title}: done!`, e.speed ? `Speed bonus ${fmtNum(e.speed)}` : '', 2200); break;
        case 'grace': this.note('The sun’s grace', `Ball save for ${e.secs} seconds`, 2000); break;
        case 'sunlit': if (e.by !== 'chimes') sound.play('bank'); this.note(e.by === 'chimes' ? 'Chord: the sun is lit' : 'The sun is lit', 'Shoot it for a mission', 2200); break;
        case 'starlight': this.note('Starlight!', `Stars light from twice as far for ${P.STARLIGHT.secs} seconds`, 2400); break;
        case 'sun': sound.play('loop'); break;
        case 'alignlit': sound.play('bank'); this.note('Three missions done', 'Shoot the sun for the Grand Alignment'); break;
        case 'align': sound.play('chart'); this.firstTime('align', 'Your first Grand Alignment'); break;
        case 'alignend': sound.play('constellation', { n: 5 }); this.note('The planets part', 'Light stars to light the sun again. Each story is a step longer now.'); break;
        case 'mult': sound.play('loop'); break;
        case 'jacklit': this.note('Jackpot lit', 'Shoot the ramp'); break;
        case 'jackpot': sound.play('chart'); break;   // shown as points that pop
        case 'superlit': sound.play('bank'); this.note('Super jackpot lit', `Shoot the orbit within ${P.JACKPOT.superSecs} seconds`); break;
        case 'superjack': sound.play('chart'); break;
        case 'hurry': sound.play('bank'); this.note('Hurry-up!', `Shoot the ${e.at} before it runs down`); break;
        case 'hurrygot': sound.play('constellation', { n: 6 }); break;
        case 'chain': sound.play('constellation', { n: Math.min(6, 2 + e.n / 5) }); break;
        case 'wonder': this.wonder(e.id); break;
        case 'over': this.over(); break;
        default: break;
      }
    }
    if (chart) { this.paintChart(); saveSky(S); }
  }

  chartDone(n) {
    const S = this.S;
    this.finished = true;
    sound.play('chart');
    sound.progress(1);
    const daily = isDaily(n);
    if (daily) { const t = tonightStore(); t.done = true; store.set('pinball:tonight', t); }
    else { const s = stats.get(KEY); s.charts = Math.max(s.charts || 0, n); stats.put(KEY, s); }
    this.loop.hold('done');
    const keep = el('button', { class: 'pb-keep', type: 'button', text: 'Keep this chart' });
    keep.addEventListener('click', e => { e.stopPropagation(); this.keep(); keep.disabled = true; keep.textContent = 'Kept'; });
    const fct = this.nextFact(), fact = fct ? el('small', { class: 'pb-fact', text: `${fct.about}: ${fct.text}` }) : null;
    const got = this.gotBall; this.gotBall = false;
    // the seals this chart has earned, and where the voyage goes next
    let seals = null, next = 'The next chart is waiting.';
    if (!daily) {
      const rec = progStore(), C = P.chartOf(n), was = G.rankOf(rec), res = G.earn(rec, G.chartResult(S, C, this.run), C);
      const now = G.rankOf(rec), cheers = [];
      if (now.index > was.index) cheers.push(`New rank: ${now.name}!`);
      if (res.three && G.first(rec, 'three')) cheers.push('Your first chart with all three seals!');
      else if (res.best) cheers.push('A new best on this chart!');
      saveProg(rec);
      if (res.seals.length) sound.play('constellation', { n: 3 + res.seals.length });
      const sky = skyStore(), m = G.machineOf(n + 1);
      if (n >= sky.n && G.machineOf(n) !== m && !G.isOpen(rec, m)) next = `${G.machineName(m)} opens at ${G.needToOpen(m - 1)} seals; you have ${G.machineSeals(rec, m - 1)}. Next, a chart here with seals to earn.`;
      else if (n < sky.n) next = G.isOpen(rec, G.machineOf(sky.n)) ? 'Next, back to your voyage.' : 'Next, another chart with seals to earn.';
      seals = sealsEl(n, res.seals, cheers.join(' '));
    }
    const show = () => { if (this.dead || this.S !== S) return; this.say(`${chartName(n)} finished!`, `${P.chartOf(n).goal && P.chartOf(n).goal.type !== 'all' ? 'Goal met!' : 'Every star is lit.'}${got ? ' You’ve earned a ball.' : ''} ${daily ? 'Play on for points. A new sky comes tomorrow.' : next}`, 'Tap to go on', [seals, fact, keep]); };
    if (reducedMotion()) show();
    else { this.finishing = { t0: performance.now() }; this.draw(); setTimeout(show, FINISH_MS); }
  }

  over() {
    const S = this.S;
    this.loop.hold('done');
    this.banner.hidden = true;
    saveSky(S);
    const rec = this.record(S);
    const night = isDaily(S.win) ? this.tonightRecord(S) : null;
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    // The path is traced over the chart, then the score.
    this.reveal = reducedMotion() ? 1 : 0.001;
    this.draw();
    const lit = this.litCount(), all = P.chartOf(S.win).panes.length;
    const prog = progStore(), rank = G.rankOf(prog), g = P.goalOf(S);
    const near = night ? '' : G.nearMiss(prog, P.chartOf(S.win), g.lit, g.all);
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: `${near ? near + ' ' : ''}The ball’s path, traced over your chart.`,
        rows: [
          ['Score', fmtNum(S.score)],
          ['Stars lit', `${lit} of ${all}`],
          ['Constellations', (secs => `${S.done.filter(i => secs[i] && !secs[i].hidden).length} of ${secs.filter(x => !x.hidden).length}`)(P.chartOf(S.win).sections)],
          ...(night ? [['Tonight’s best', fmtNum(night.best)], ['Nights played', fmtNum(night.nights)]] : [['Best score', fmtNum(rec.stats.bestScore || 0)], ['Rank', `${rank.name} · ${rank.seals} seal${rank.seals === 1 ? '' : 's'}`]]),
        ],
        actions: [{ label: 'Keep this picture', onTap: () => this.keep() }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, reducedMotion() ? 300 : 2800);
  }

  // Tonight's best and the run of nights it has been played.
  tonightRecord(S) {
    const t = tonightStore(), lit = Object.keys(S.lit).length;
    // Nights played, never nights in a row: missing a night takes nothing away.
    const nn = store.get('pinball:nights') || { count: t.streak || 0, last: t.last || null };
    if (nn.last !== t.day) { nn.count++; nn.last = t.day; store.set('pinball:nights', nn); }
    t.nights = nn.count;
    if (t.last !== t.day) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      t.streak = t.last === dayKey(y) ? (t.streak || 0) + 1 : 1;
      t.last = t.day;
    }
    t.best = Math.max(t.best || 0, S.score); t.stars = Math.max(t.stars || 0, lit);
    store.set('pinball:tonight', t);
    return t;
  }

  record(S) {
    if (S.recorded) return { best: false, stats: stats.get(KEY) };
    S.recorded = true;
    const s = stats.get(KEY);
    s.played++;
    const recent = store.get('pinball:recent', []) || [];
    recent.push({ lives: S.lives || [], gained: Object.keys(S.lit).length - (this.litAtStart || 0), daily: isDaily(S.win) });
    store.set('pinball:recent', recent.slice(-RECENT));
    s.stars = (s.stars || 0);
    const better = S.score > 0 && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    stats.put(KEY, s);
    return { best: better && s.played > 1, stats: s };
  }

  keep() {
    const S = this.S, list = kept();
    list.unshift({ v: 2, n: S.win, lit: { ...S.lit }, done: [...S.done], path: packPath(S.path), score: S.score, at: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) });
    store.set('pinball:kept', list.slice(0, KEEP_MAX));
    this.shell.toast(list.length > KEEP_MAX ? `Kept. Only the latest ${KEEP_MAX} are kept.` : 'Kept. Find it under Kept.');
  }

  // ----- touch -----

  where(e) {
    const box = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) / this.k, y: (e.clientY - box.top) / this.k, half: e.clientX < box.left + box.width / 2 ? 0 : 1 };
  }

  down(e) {
    const S = this.S;
    if (this.dead || !S || S.over || (e.pointerType === 'mouse' && e.button !== 0)) return;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
    if (this.loop.held) return;
    if (this.tally && performance.now() - this.tally.t0 > 300) this.tally = null;   // a tap skips the bonus count
    const w = this.where(e);
    // The flippers answer only in the bottom third, where thumbs rest; a touch higher up can still
    // flick a nudge but never flips by mistake.
    const box = this.canvas.getBoundingClientRect(), low = e.clientY >= box.top + box.height * FLIP_ZONE;
    // While a ball waits, the right thumb's place (or the lane itself) is the plunger's handle.
    if (S.wait && !this.pull && (low && (w.half === 1 || this.oneThumb) || w.x > P.LANE - 0.08 && w.y > 1.2)) {
      // a full pull is a fifth of the screen, or whatever room is left below the thumb
      const room = box.bottom - e.clientY - 6;
      const dist = Math.max(box.height * PULL.least, Math.min(box.height * PULL.drag, room));
      this.ptrs.set(e.pointerId, { side: 'p', y0: e.clientY, t0: performance.now() });
      this.pull = { id: e.pointerId, y0: e.clientY, dist, p: 0, step: 0, inb: false };
      this.spring = null;
      return;
    }
    this.ptrs.set(e.pointerId, { side: !low ? 'n' : this.oneThumb ? 0 : w.half, y0: e.clientY, t0: performance.now() });
    // where in the flipper zone the press lands sets the flip's power: the lower part is full,
    // higher up softer, down to the softest at the zone's top edge
    if (low) {
      const top = box.top + box.height * FLIP_ZONE, f = (e.clientY - top) / Math.max(1, box.bottom - top);
      const pow = Math.max(0, Math.min(1, f / FLIP_FULL)), fp = S.flipPow || (S.flipPow = [1, 1]);
      for (const i of this.oneThumb ? [0, 1] : [w.half]) fp[i] = pow;
    }
  }

  // A quick flick up the screen nudges the table, once per touch.
  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (p && p.side === 'p' && this.pull && this.pull.id === e.pointerId) {
      this.feelPull(Math.max(0, Math.min(1, (e.clientY - this.pull.y0) / this.pull.dist)));
      return;
    }
    if (!p || p.side === 'p' || p.flicked || this.loop.held) return;
    if (p.y0 - e.clientY > Math.max(36, this.k * 0.12) && performance.now() - p.t0 < 220) {
      p.flicked = true;
      this.happened(P.nudge(this.S));
    }
  }

  up(e, cancel) {
    const p = this.ptrs.get(e.pointerId);
    this.ptrs.delete(e.pointerId);
    if (!p || this.dead) return;
    if (p.side === 0 || p.side === 1) { const t = performance.now(), u = this.lastUp || (this.lastUp = [null, null]); for (const i of this.oneThumb ? [0, 1] : [p.side]) u[i] = { t, t0: p.t0 }; }
    if (p.side === 'p' && this.pull && this.pull.id === e.pointerId) {
      const power = this.pull.p;
      this.pull = null;
      if (cancel || this.loop.held || power < PULL.cancel) return;   // slid back up: no launch
      this.letGo(shaken(power, performance.now()));
    }
  }

  // How far the plunger is drawn back now (0 to 1); after a launch, the rod's spring back,
  // which overshoots a little past rest (below 0).
  pullNow(now) {
    if (this.pull) {
      if (this.pull.key) this.feelPull(Math.min(1, (now - this.pull.t0) / PULL_FULL));
      return shaken(this.pull.p, now);
    }
    if (this.spring) {
      const t = (now - this.spring.t0) / 1000;
      if (t > 0.4 || reducedMotion()) { this.spring = null; return 0; }
      return this.spring.p * Math.exp(-t * 11) * Math.cos(t * 42);
    }
    return 0;
  }

  // The plunger answers as it moves: a ratchet click for each notch drawn back.
  feelPull(p) {
    const q = this.pull;
    q.p = p;
    const step = Math.floor(p * PULL.clicks + 1e-6);
    if (step > q.step) this.punch('ratchet', 0.07, 0.02);
    q.step = step;
  }

  letGo(power) {
    const ev = P.launch(this.S, power);
    // 'plunge' is the one sound felt on an iPhone: the launch is a finger lifting.
    sound.play('plunge', { p: power });
    this.punch('thunk', 0.22 + 0.16 * power, 0.1);
    this.spring = { p: power, t0: performance.now() };
    this.happened(ev.filter(x => x.type !== 'plunge'));
  }

  onKey(e) {
    const k = e.key.toLowerCase(), down = e.type !== 'keyup';
    if (k === 'z' || k === 'arrowleft') { this.held.l = down; e.preventDefault(); }
    else if (k === '/' || k === 'arrowright') { this.held.r = down; e.preventDefault(); }
    else if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (this.loop.held) { if (down) this.go(); return; }
      if (down && this.S.wait && !this.pull) { this.pull = { key: true, t0: performance.now(), p: 0, step: 0, inb: false }; this.spring = null; }
      if (!down && this.pull && this.pull.key) { const power = Math.max(0, this.pullNow(performance.now())); this.pull = null; this.letGo(power); }
    } else if (k === 'x' && down) this.happened(P.nudge(this.S));
  }

  // ----- status, menu, kept pictures -----

  refresh() {
    const S = this.S;
    if (!S) return;
    const gl = P.goalOf(S), all = gl.all;
    // The stars, balls and mission are engraved on the table itself (drawHud); the line
    // above stays empty, and the canvas says the same for a screen reader.
    this.shell.status([]);
    const label = `${chartName(S.win)}: ${gl.lit} of ${all} stars lit. Ball ${Math.min(S.ball, P.ballsOf(S))} of ${P.ballsOf(S)}. Score ${fmtNum(S.score)}.`;
    if (this.canvas.getAttribute('aria-label') !== label) this.canvas.setAttribute('aria-label', label);
    this.shell.tool('pause', { disabled: S.over || this.loop.held });
    this.bars();
  }

  // Full screen while playing: the bars slide away while a ball is in play and come back
  // whenever the game stops (paused, a banner, the menu, the game over).
  setFull(on) {
    this.full = on; store.set('opt:pinball:full', on);
    if (this.playEl) this.playEl.classList.toggle('pb-full', on);
    this.peek.hidden = !on;
    this.bars();
  }
  bars() {
    if (!this.playEl || !this.S) return;
    const show = !this.full || this.loop.held || this.S.over;
    this.playEl.classList.toggle('pb-bars', show);
  }

  playMode(m) { this.mode = m; this.newGame(); }
  setGentle(on) { this.gentle = on; store.set('opt:pinball:gentle', on); if (this.S) this.S.gentle = on; }
  setThumb(on) { this.oneThumb = on; store.set('opt:pinball:thumb', on); }

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'Both flippers with any tap', hint: 'One-thumb play', checked: this.oneThumb, onTap: () => this.setThumb(!this.oneThumb) },
      { label: 'Gentle table', hint: 'A slower ball and a longer ball save', checked: this.gentle, onTap: () => this.setGentle(!this.gentle) },
      { label: 'Full screen while playing', hint: 'Tap the top edge to pause', checked: this.full, onTap: () => this.setFull(!this.full) },
      this.mode === 'tonight'
        ? { label: 'Back to the voyage', hint: P.chartOf(skyStore().n).leg.name, onTap: () => this.playMode('voyage') }
        : { label: 'Tonight’s sky', hint: tonightStore().best ? `Best tonight ${fmtNum(tonightStore().best)}` : 'A new chart each day', onTap: () => this.playMode('tonight') },
      { label: 'Voyage', hint: (r => `${r.name} · ${r.seals} seal${r.seals === 1 ? '' : 's'}`)(G.rankOf(progStore())), onTap: () => this.voyage() },
      { label: 'Star atlas', hint: `${Object.keys(atlasStore().pages).length} of ${ATLAS_PAGES} pages`, onTap: () => this.atlas() },
      { label: 'Look up tonight', hint: lookUp(Date.now()).moon.name, onTap: () => this.lookUpSheet() },
      { label: 'Sky facts between balls', hint: 'One a game, kept in the atlas', checked: this.facts, onTap: () => this.setFacts(!this.facts) },
      { label: 'Kept pictures', hint: kept().length ? `${kept().length} kept` : 'None yet', onTap: () => this.gallery() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('pinball', NAME, this.rules) },
      { label: 'Strategy', hint: guideHint('pinball'), onTap: () => this.shell.guide('pinball') },
    ];
  }

  showStats() {
    const s = stats.get(KEY), sky = skyStore();
    this.shell.dialog({
      title: 'Statistics',
      rows: [
        ['Games played', fmtNum(s.played)],
        ['Best score', fmtNum(s.bestScore || 0)],
        ['Charts finished', fmtNum(Math.max(0, sky.n - 1))],
        ['Seals', fmtNum(G.sealCount(progStore()))],
        ['Rank', G.rankOf(progStore()).name],
        ['Stars lit on this chart', `${Object.keys(sky.lit).length} of ${P.chartOf(sky.n).panes.length}`],
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  // The kept pictures: small ones in a grid; tap one to see it large.
  // The voyage map: each leg an island on a dotted route, its charts as stars.
  voyage() {
    this.loop.hold('menu');
    const scrim = el('div', { class: 'scrim pb-gallery' }), sheet = el('div', { class: 'pb-sheet' });
    const close = () => { scrim.remove(); this.draw(); };
    sheet.append(el('div', { class: 'pb-head' }, el('b', { text: 'Voyage' }), el('button', { type: 'button', class: 'pb-close', text: 'Close', onclick: close })));
    const vn = isDaily(this.S.win) ? skyStore().n : this.S.win;   // the voyage's own chart, even while playing tonight's
    const C = P.chartOf(vn), dpr = Math.min(2, window.devicePixelRatio || 1), w = 320, h = 330;
    const cv = el('canvas', { class: 'pb-voyage', 'aria-label': `Voyage map. You are on ${C.leg.name}, chart ${C.n - C.leg.first + 1} of ${LEG}: ${C.title}.` });
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = '100%'; cv.style.maxWidth = w + 'px'; cv.style.display = 'block'; cv.style.margin = '0 auto';
    drawVoyage(cv.getContext('2d'), w * dpr, h * dpr, Math.max(vn, skyStore().n), vn);   // finished charts up to the voyage's own; the ring where you play
    sheet.append(cv, el('p', { class: 'pb-empty', text: `${C.leg.name}: ${C.title}. ${goalLine(C)} Planets: ${P.missionsOf({ win: vn }).map(m => m.name).join(', ')}.` }));
    // your rank, and each leg's charts with their seals; a finished chart can be played
    // again to chase the seals it still holds
    const rec = progStore(), rank = G.rankOf(rec), front = skyStore().n;
    const parts = G.partsFor(this.reached(), this.reached()).length, nextPart = PARTS.find(p => p.at > this.reached());
    const partsLine = el('p', { class: 'pb-empty', text: `On the table: ${parts} of ${PARTS.length} new parts.${nextPart ? ` Next: ${nextPart.name.replace(/^The /, 'the ')}, with chart ${nextPart.at}.` : ' The whole table is yours.'}` });
    sheet.append(el('p', { class: 'pb-rank' }, el('b', { text: rank.name }), el('span', { text: ` · ${rank.seals} seal${rank.seals === 1 ? '' : 's'}${rank.next ? `. ${rank.next.need} more for ${rank.next.name}.` : '.'}` })), partsLine);
    for (let m = G.machineOf(front); m >= 0; m--) {
      const has = G.machineSeals(rec, m), need = G.needToOpen(m), here = G.isOpen(rec, m);
      const line = !here ? `Opens when ${G.machineName(m - 1)} holds ${G.needToOpen(m - 1)} seals` : `${has} of ${G.chartsOf(m).length * 3} seals${G.isOpen(rec, m + 1) ? '' : ` · the next leg opens at ${need}`}`;
      const box = el('div', { class: 'pb-leg' }, el('b', { text: G.machineName(m) }), el('span', { class: 'pb-legline', text: line }));
      if (!here) { sheet.append(box); continue; }
      for (const c of G.chartsOf(m)) {
        if (c > front) continue;
        const have = G.sealsOf(rec, c), Cc = P.chartOf(c), row = el('div', { class: 'pb-chartrow' });
        row.append(el('span', { class: 'pb-pips', 'aria-label': `${have.filter(Boolean).length} of 3 seals` }, ...have.map(h => el('i', { class: h ? 'on' : '' }))), el('span', { class: 'pb-cname', text: `${c - G.chartsOf(m)[0] + 1}. ${Cc.title}` }));
        if (c === this.S.win && !isDaily(this.S.win)) row.append(el('span', { class: 'pb-here', text: 'Playing now' }));
        else if (have[0] && !have.every(Boolean)) {
          const b = el('button', { type: 'button', class: 'pb-close', text: 'Chase seals' });
          b.addEventListener('click', () => { scrim.remove(); this.mode = 'chase'; this.chaseN = c; this.newGame(); });
          row.append(b);
        } else if (c === front) row.append(el('span', { class: 'pb-here', text: 'Next on the voyage' }));
        box.append(row);
        // the seals still to earn, and how
        const feats = G.featsOf(Cc), todo = feats.filter((f, i) => !have[i + 1]);
        if (have[0] && todo.length) box.append(el('p', { class: 'pb-hint', text: `Still to earn: ${todo.map(f => `${G.featText(f)} (${FEAT_HOW[f.kind]})`).join('; ')}. In one game, lighting the whole chart.` }));
      }
      sheet.append(box);
    }
    scrim.append(sheet);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
    document.body.append(scrim);
  }

  // A sheet over the game, closed by its button or a tap outside.
  sheetOf(title) {
    this.loop.hold('menu');
    const scrim = el('div', { class: 'scrim pb-gallery' }), sheet = el('div', { class: 'pb-sheet' });
    const close = () => { scrim.remove(); this.draw(); };
    sheet.append(el('div', { class: 'pb-head' }, el('b', { text: title }), el('button', { type: 'button', class: 'pb-close', text: 'Close', onclick: close })));
    scrim.append(sheet);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
    document.body.append(scrim);
    return sheet;
  }
  pageCanvas(w, h, draw, label) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), cv = el('canvas', { class: 'pb-atlascv', role: 'img', 'aria-label': label });
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    try { draw(cv.getContext('2d'), w * dpr, h * dpr); } catch { /* a page that can't draw stays blank */ }
    return cv;
  }

  // The star atlas: tonight's plate first, then a page for every real constellation, planet
  // and figure you've met. A page not yet met waits blank, saying where it will come from.
  atlas() {
    const sheet = this.sheetOf('Star atlas'), a = atlasStore(), has = k => a.pages[k];
    const count = Object.keys(a.pages).length;
    sheet.append(el('p', { class: 'pb-empty', text: `${count} of ${ATLAS_PAGES} pages. Each real constellation you draw in, each planet you strike, each of Orrery’s figures and each moment of wonder adds its page.` }));
    const now = Date.now();
    sheet.append(el('div', { class: 'pb-page pb-wide' }, this.pageCanvas(150, 150, (g, w, h) => drawTonightPlate(g, w, h, now), 'The planets round the sun tonight'),
      el('div', {}, el('b', { text: 'The sky tonight' }), el('p', { text: 'The planets round the sun where they really are today, seen from above: Mercury nearest, then Venus, Earth in blue, Mars, Jupiter and Saturn. The same orrery turns in the compass rose on the table.' }),
        el('button', { type: 'button', class: 'pb-close', text: 'Look up tonight', onclick: () => this.lookUpSheet() }))));
    const section = (title, line) => { sheet.append(el('h3', { class: 'pb-ah', text: title }), el('p', { class: 'pb-empty', text: line })); const grid = el('div', { class: 'pb-pages' }); sheet.append(grid); return grid; };
    const months = ms => { const N = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; return `${N[ms[0]]} to ${N[ms[ms.length - 1]]}`; };
    let grid = section('The real sky', 'Real constellations, drawn where their stars truly stand. One waits on every other chart of the voyage, and Tonight’s sky shows one that’s up this month.');
    for (const c of REAL) {
      const seen = has('real:' + c.id), named = c.stars.filter(Boolean).slice(0, 4);
      const card = el('div', { class: 'pb-page' + (seen ? '' : ' pb-locked') }, this.pageCanvas(96, 96, (g, w, h) => drawAtlasShape(g, w, h, c, { seen, real: true }), seen ? c.name : 'A page not yet filled'));
      card.append(seen
        ? el('div', {}, el('b', { text: c.name }), el('span', { class: 'pb-when', text: c.south ? `Southern sky, evenings ${months(c.months)}` : `Evening sky, ${months(c.months)}` }), el('p', { text: c.know[0] }), el('p', { text: c.know[1] }), el('p', { class: 'pb-stars', text: `Stars: ${named.join(', ')}` }), el('span', { class: 'pb-when', text: `Added ${seen}` }))
        : el('div', {}, el('b', { text: 'A real constellation' }), el('p', { text: 'Not yet drawn in.' })));
      grid.append(card);
    }
    grid = section('The planets', 'Each leg of the voyage brings three. Strike one to add its page.');
    const LOOK_REAL = { Mercury: 1, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 1 };
    for (const m of ATLAS_PLANETS) {
      const seen = has('planet:' + m.name), facts = FACTS.filter(f => f.about === m.name);
      const card = el('div', { class: 'pb-page' + (seen ? '' : ' pb-locked') }, this.pageCanvas(96, 96, (g, w, h) => { g.fillStyle = '#efe2c2'; g.fillRect(0, 0, w, h); if (seen) drawPlanetIcon(g, m.look, w / 2, h / 2, w * 0.3); else { g.fillStyle = '#2b1d1033'; g.font = `italic ${h * 0.42}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2); } }, seen ? m.name : 'A page not yet filled'));
      const tonight = LOOK_REAL[m.name] ? `Tonight: ${SEE_TEXT[whenToSee(m.name, now)]}.` : '';
      card.append(seen ? el('div', {}, el('b', { text: m.name }), tonight ? el('span', { class: 'pb-when', text: tonight }) : null, ...facts.map(f => el('p', { text: f.text }))) : el('div', {}, el('b', { text: 'A planet' }), el('p', { text: 'Not yet struck.' })));
      grid.append(card);
    }
    grid = section('Orrery’s figures', 'The invented figures of Orrery’s own sky, each with its story.');
    for (const F of FIGURES) {
      const seen = has('fig:' + F.name), story = STORIES[F.name];
      const card = el('div', { class: 'pb-page' + (seen ? '' : ' pb-locked') }, this.pageCanvas(96, 96, (g, w, h) => drawAtlasShape(g, w, h, F, { seen }), seen ? 'The ' + F.name : 'A page not yet filled'));
      card.append(el('div', {}, el('b', { text: seen ? 'The ' + F.name : 'A figure' }), el('p', { text: seen ? (story ? story[0] : '') : 'Not yet drawn in.' })));
      grid.append(card);
    }
    grid = section('Moments of wonder', 'Things that happen now and then, for no points at all. Some pages carry a riddle; the rest are a surprise.');
    for (const W of WONDERS) {
      const seen = has('wonder:' + W.id), H = HIDDEN.find(f => f.name.toLowerCase() === W.id);
      const card = el('div', { class: 'pb-page' + (seen ? '' : ' pb-locked') }, this.pageCanvas(96, 96, (g, w, h) => drawWonderPage(g, w, h, W, !!seen, H), seen ? W.name : 'A page left blank'));
      card.append(seen
        ? el('div', {}, el('b', { text: W.name }), el('p', { text: W.told }), el('span', { class: 'pb-when', text: `Seen ${seen}` }))
        : W.riddle ? el('div', {}, el('b', { text: 'A riddle' }), el('p', { class: 'pb-riddle', text: W.riddle })) : el('div', {}, el('b', { text: 'A page left blank' }), el('p', { text: 'Something waits for this page.' })));
      grid.append(card);
    }
    if (a.facts.length) {
      sheet.append(el('h3', { class: 'pb-ah', text: 'Facts you’ve read' }));
      for (const id of a.facts) { const f = FACTS.find(x => x.id === id); if (f) sheet.append(el('p', { class: 'pb-factline', text: `${f.about}: ${f.text}` })); }
    }
  }

  // Look up tonight: what to look for outside, from the date alone.
  lookUpSheet() {
    const sheet = this.sheetOf('Look up tonight'), L = lookUp(Date.now());
    const moon = this.pageCanvas(80, 80, (g, w, h) => drawMoon(g, w / 2, h / 2, w * 0.42, L.moon.ph), L.moon.name);
    sheet.append(el('div', { class: 'pb-page pb-wide' }, moon, el('div', {}, el('b', { text: L.moon.name }), el('p', { text: `${Math.round(L.moon.lit * 100)}% of the moon’s face is lit tonight.${L.moon.ph < 0.5 ? ' Each night more of it, until full.' : ' Each night less of it, until new.'}` }))));
    sheet.append(el('h3', { class: 'pb-ah', text: 'The planets' }));
    for (const p of L.planets) sheet.append(el('p', { class: 'pb-factline', text: p.text + '.' }));
    sheet.append(el('p', { class: 'pb-empty', text: 'Planets don’t twinkle the way stars do. Venus and Jupiter outshine every star.' }));
    if (L.up.length) { sheet.append(el('h3', { class: 'pb-ah', text: 'Up in the evening this month' })); sheet.append(el('p', { class: 'pb-factline', text: L.up.join(', ') + '.' })); }
    if (L.coming.length) {
      sheet.append(el('h3', { class: 'pb-ah', text: 'Coming up' }));
      for (const e of L.coming) sheet.append(el('p', { class: 'pb-factline', text: `${e.day === 0 ? 'Tonight' : e.day === 1 ? 'Tomorrow' : new Date(e.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${e.short}.` }));
    }
    sheet.append(el('p', { class: 'pb-empty', text: 'Worked out on your phone from today’s date. It doesn’t use your location, so it is right for most of the world, and which way to face may differ where you are.' }));
  }

  gallery() {
    this.loop.hold('menu');
    const list = kept();
    const scrim = el('div', { class: 'scrim pb-gallery' });
    const sheet = el('div', { class: 'pb-sheet' });
    const close = () => { scrim.remove(); this.draw(); };
    const head = el('div', { class: 'pb-head' }, el('b', { text: 'Kept pictures' }), el('button', { type: 'button', class: 'pb-close', text: 'Close', onclick: close }));
    sheet.append(head);
    if (!list.length) sheet.append(el('p', { class: 'pb-empty', text: 'When a game ends, tap “Keep this picture” to keep its chart and the path your ball drew.' }));
    const grid = el('div', { class: 'pb-grid' });
    list.forEach((pic, i) => {
      const cv = el('canvas', { class: 'pb-thumb' }), dpr = Math.min(2, window.devicePixelRatio || 1), k = 96 * dpr;
      cv.width = k; cv.height = 2 * k;
      try { drawPicture(cv.getContext('2d'), k, { ...pic, path: unpackPath(pic.path || '') }); } catch { /* an old or damaged picture draws blank */ }
      const b = el('button', { type: 'button', class: 'pb-pic' }, cv, el('span', { text: `${chartName(pic.n)} · ${pic.at || ''}` }));
      b.addEventListener('click', () => this.viewPicture(pic, i, scrim));
      grid.append(b);
    });
    sheet.append(grid);
    scrim.append(sheet);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
    document.body.append(scrim);
  }

  viewPicture(pic, i, scrim) {
    const big = el('div', { class: 'pb-big' });
    const cv = el('canvas', { class: 'pb-bigpic' }), dpr = Math.min(3, window.devicePixelRatio || 1);
    const k = Math.floor(Math.min(window.innerWidth - 32, (window.innerHeight - 150) / 2));
    cv.width = k * dpr; cv.height = 2 * k * dpr; cv.style.width = k + 'px'; cv.style.height = 2 * k + 'px';
    drawPicture(cv.getContext('2d'), k * dpr, { ...pic, path: unpackPath(pic.path || '') });
    const del = el('button', { type: 'button', class: 'pb-close', text: 'Remove' });
    del.addEventListener('click', () => { const list = kept(); list.splice(i, 1); store.set('pinball:kept', list); scrim.remove(); this.gallery(); });
    const back = el('button', { type: 'button', class: 'pb-close', text: 'Back' });
    back.addEventListener('click', () => big.remove());
    big.append(cv, el('span', { class: 'pb-bigline', text: `${chartName(pic.n)} · ${fmtNum(pic.score)} points · ${pic.at || ''}` }), el('div', { class: 'pb-bigbar' }, del, back));
    scrim.append(big);
  }
}
