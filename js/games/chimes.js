// Chimes: a paddle game where every brick is a note. Keep the ball up with the paddle and
// break the wall of glass chime bars above. Each bar broken moves the music on, and the
// row it was in rings a chime above it: high rows high, low rows low. As the ball flies it
// draws its path in light, in the color of the last note, so a finished wall leaves a
// picture behind. Clear a wall for the next; three balls to a game.
//
// The rules come first, with nothing in them that touches the screen (so Node can test
// them). Lengths are in field units: the field is 16 wide and 26 tall, and a bar is 2 wide.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { realtime, tapToGo, STEP } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';

export const W = 16, H = 26, COLS = 8, ROWS = 7;
export const BW = 2, BH = 0.86, TOP = 3.2;           // bars: width, height, top of the first row
export const PY = 23.4, PH = 0.42;                    // the paddle's top edge, and its thickness
export const R = 0.3;                                 // the ball
export const PAD = 1.7;                               // half the paddle's width
const MAX_ANGLE = 1.05;                               // radians from straight up, off the paddle's tip
const MIN_UP = 0.3;                                   // the slowest the ball may climb or fall, as a share of its speed
const MAX_TRAIL = 2400;                               // points of light kept for the picture

// A row's height in the music: 0 for the bottom row, 6 for the top.
export const height = row => ROWS - 1 - row;
export const idx = (r, c) => r * COLS + c;
export const barX = c => c * BW;
export const barY = r => TOP + r * BH;

// A small seeded generator whose whole state is one number, so a saved game goes on the
// same way after it is reopened.
export function rand(S) {
  let t = (S.r = (S.r + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// The walls, top row first. '#' is a bar. After the last, walls are made from the seed:
// always mirrored left to right, like the ones drawn here.
export const WALLS = [
  ['........', '........', '########', '########', '########', '........', '........'],
  ['...##...', '..####..', '.######.', '########', '.######.', '..####..', '...##...'],
  ['########', '#......#', '#.####.#', '#.#..#.#', '#.####.#', '#......#', '########'],
  ['#.#..#.#', '.#.##.#.', '#.#..#.#', '.#.##.#.', '#.#..#.#', '.#.##.#.', '........'],
  ['##....##', '###..###', '########', '.######.', '..####..', '...##...', '........'],
  ['########', '########', '##....##', '##....##', '##....##', '########', '########'],
  ['#......#', '##....##', '###..###', '########', '###..###', '##....##', '#......#'],
  ['.######.', '########', '##.##.##', '########', '########', '#.#..#.#', '........'],
];

// How each wall starts: the ball a little faster each time, up to a limit. Within a ball's
// flight it speeds up as it breaks bars (Jack, 2026-12-11, "speeds up as you hit"): 1.5% a
// bar, up to 45% faster, back to the wall's speed when a ball is lost.
export const wallRules = n => ({ speed: Math.min(14.5, 11.5 + 0.3 * (n - 1)) });
export const RAMP = 0.015, RAMP_MAX = 0.45;

// The extras (Jack, 2026-12-11, "a few musical ones"). Now and then a broken bar lets one
// fall; catch it with the paddle.
//   sustain   a wider paddle for a while
//   harmony   a second ball; losing it costs nothing
//   rubato    the ball slows for a while
export const EXTRAS = {
  sustain: { name: 'Sustain', words: 'A wider paddle for a while.', secs: 15 },
  harmony: { name: 'Harmony', words: 'A second ball. Losing it costs nothing.' },
  rubato: { name: 'Rubato', words: 'The ball slows for a while.', secs: 10 },
};
export const WIDE = 2.6, SLOW = 0.7, DROP = 0.12, FALL = 4.5;

export const padOf = S => (S.t < (S.sustain || 0) ? WIDE : PAD);
export const speedOf = S => wallRules(S.wall).speed * (1 + Math.min(RAMP_MAX, RAMP * (S.run || 0))) * (S.t < (S.rubato || 0) ? SLOW : 1);

export function newGame(seed = 1) {
  const S = { r: seed | 0, wall: 0, score: 0, balls: 3, cleared: 0, hits: 0, played: [], over: false, hints: 0, t: 0 };
  newWall(S);
  return S;
}

export function newWall(S) {
  S.wall++;
  const pat = S.wall <= WALLS.length ? WALLS[S.wall - 1] : madeWall(S);
  S.bars = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) S.bars.push(pat[r][c] === '#' ? 1 : 0);
  S.ended = false;
  S.since = 0;        // paddle bounces since the last bar
  S.trail = [];
  S.hue = 3;          // the row whose color the light is drawn in (the middle, to start)
  S.wallRows = [];    // the rows broken on this wall, in order (played back when it is cleared)
  S.firstLeft = left(S);
  rest(S);
}

// A wall from the seed: each row a mirrored pattern, with at least 28 bars in all.
function madeWall(S) {
  for (;;) {
    const rows = [];
    for (let r = 0; r < ROWS; r++) {
      const fill = r === 0 || r === ROWS - 1 ? 0.45 : 0.7, half = [];
      for (let c = 0; c < COLS / 2; c++) half.push(rand(S) < fill ? '#' : '.');
      rows.push(half.join('') + half.slice().reverse().join(''));
    }
    if (rows.join('').split('#').length - 1 >= 28) return rows;
  }
}

// The ball back on the paddle, waiting to be served. Extras end with it.
export function rest(S) {
  S.served = false;
  S.px = clamp(S.px ?? W / 2, PAD, W - PAD);
  S.bx = S.px; S.by = PY - R; S.vx = 0; S.vy = 0;
  S.run = 0; S.twin = null; S.token = null; S.sustain = 0; S.rubato = 0;
  S.speed = speedOf(S);
}

export const left = S => S.bars.reduce((n, b) => n + (b ? 1 : 0), 0);
// How far into the wall, 0 to 1 (for the music's arc).
export const progress = S => clamp(1 - left(S) / (S.firstLeft || 1), 0, 1);

export function serve(S, aim = 0) {
  if (S.served || S.ended || S.over) return false;
  // Up, and a little to one side: toward where the paddle last moved, or chosen at random.
  const a = clamp(aim || (rand(S) < 0.5 ? -1 : 1) * (0.25 + rand(S) * 0.3), -0.6, 0.6);
  S.served = true;
  S.speed = speedOf(S);
  S.vx = Math.sin(a) * S.speed; S.vy = -Math.cos(a) * S.speed;
  return true;
}

// The paddle to x (its middle), kept inside the field. While the ball rests, it rides along.
export function movePaddle(S, x) {
  const p = padOf(S);
  S.px = clamp(x, p, W - p);
  if (!S.served) S.bx = S.px;
}

// Keeps a ball from flying too flat to make progress, at the speed it should have.
function steady(b, sp) {
  const now = Math.hypot(b.vx, b.vy) || sp;
  b.vx *= sp / now; b.vy *= sp / now;
  if (Math.abs(b.vy) / sp >= MIN_UP) return;
  b.vy = Math.sign(b.vy || 1) * MIN_UP * sp; b.vx = Math.sign(b.vx || 1) * Math.sqrt(sp * sp - b.vy * b.vy);
}

// One fixed step (STEP seconds). Returns what happened:
//   { bar: i, row, col }   a bar broken          { paddle: off }   off the paddle (-1 to 1)
//   { side: true }          off a side or the top  { lost: true }     the last ball in play fell
//   { gone: true }          one of two balls fell  { cleared: true }  the last bar broken
//   { drop: kind }          an extra falls         { extra: kind }    an extra caught
export function tick(S, dt = STEP) {
  const out = [];
  if (!S.served || S.ended || S.over) return out;
  S.t = (S.t || 0) + dt;
  S.speed = speedOf(S);
  const main = { x: S.bx, y: S.by, vx: S.vx, vy: S.vy };
  let fell = fly(S, main, dt, out, true);
  Object.assign(S, { bx: main.x, by: main.y, vx: main.vx, vy: main.vy });
  if (S.ended) return out;
  if (S.twin) {
    const twinFell = fly(S, S.twin, dt, out, false);
    if (S.ended) { S.twin = null; return out; }
    if (twinFell) { S.twin = null; out.push({ gone: true }); }
  }
  if (fell && S.twin) {
    // The second ball carries on as the only one.
    Object.assign(S, { bx: S.twin.x, by: S.twin.y, vx: S.twin.vx, vy: S.twin.vy });
    S.twin = null; fell = false;
    out.push({ gone: true });
    if (S.trail.length && S.trail[S.trail.length - 1]) S.trail.push(null);
  }
  if (fell) {
    S.balls--;
    out.push({ lost: true });
    if (S.trail.length && S.trail[S.trail.length - 1]) S.trail.push(null);
    if (S.balls <= 0) { S.over = true; S.served = false; S.twin = null; S.token = null; }
    else rest(S);
    return out;
  }
  // A falling extra: caught by the paddle, or gone past it.
  const k = S.token;
  if (k) {
    k.y += FALL * dt;
    if (k.y + 0.45 >= PY && k.y - 0.45 <= PY + PH && Math.abs(k.x - S.px) <= padOf(S) + 0.45) { S.token = null; take(S, k.kind); out.push({ extra: k.kind }); }
    else if (k.y > H + 1) S.token = null;
  }
  if (S.trail.length < MAX_TRAIL && (S.ticks = (S.ticks || 0) + 1) % 3 === 0) S.trail.push([+S.bx.toFixed(2), +S.by.toFixed(2), S.hue]);
  return out;
}

function take(S, kind) {
  if (kind === 'sustain') { S.sustain = S.t + EXTRAS.sustain.secs; movePaddle(S, S.px); }
  else if (kind === 'rubato') { S.rubato = S.t + EXTRAS.rubato.secs; S.speed = speedOf(S); }
  else if (kind === 'harmony' && !S.twin) {
    // The second ball leaves from where the first is, the other way across.
    const sp = speedOf(S);
    S.twin = { x: S.bx, y: S.by, vx: -S.vx || sp * 0.5, vy: -Math.abs(S.vy) };
    steady(S.twin, sp);
  }
}

// Moves one ball through one step, in two halves so it can't pass through a bar.
// Returns true if it fell past the paddle.
function fly(S, b, dt, out, isMain) {
  const sp = S.speed, pad = padOf(S);
  for (let k = 0; k < 2; k++) {
    const h = dt / 2, ox = b.x, oy = b.y;
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); out.push({ side: true }); }
    else if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); out.push({ side: true }); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); out.push({ side: true }); }
    // The paddle: the ball comes off at an angle set by where it lands on it.
    if (b.vy > 0 && oy + R <= PY + 1e-9 && b.y + R >= PY && Math.abs(b.x - S.px) <= pad + R) {
      const off = clamp((b.x - S.px) / (pad + R), -1, 1);
      let a = off * MAX_ANGLE;
      // After many bounces with no bar broken, a little nudge so the ball can't loop forever.
      if (++S.since > 6) a = clamp(a + (rand(S) - 0.5) * 0.3, -MAX_ANGLE, MAX_ANGLE);
      b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
      b.y = PY - R;
      out.push({ paddle: off });
    }
    // The bars: the nearest one touched breaks, and the ball turns off the face it struck.
    const hit = touching(S, b);
    if (hit >= 0) {
      const r = Math.floor(hit / COLS), c = hit % COLS, x0 = barX(c), y0 = barY(r);
      const fromSide = ox + R <= x0 + 1e-6 || ox - R >= x0 + BW - 1e-6;
      const fromEnd = oy + R <= y0 + 1e-6 || oy - R >= y0 + BH - 1e-6;
      if (fromSide && !fromEnd) b.vx = ox < x0 ? -Math.abs(b.vx) : Math.abs(b.vx);
      else b.vy = oy < y0 ? -Math.abs(b.vy) : Math.abs(b.vy);
      b.x = ox; b.y = oy;
      S.bars[hit] = 0;
      S.hits++; S.since = 0; S.hue = r; S.run = (S.run || 0) + 1;
      S.score += 10 * S.wall;
      S.played.push(height(r)); if (S.played.length > 64) S.played.shift();
      (S.wallRows = S.wallRows || []).push(height(r));
      out.push({ bar: hit, row: r, col: c });
      const n = left(S);
      if (!n) {
        S.ended = true; S.served = false; S.cleared++; S.token = null;
        S.score += 100 * S.wall;
        // Every third wall cleared earns a ball, up to five.
        if (S.cleared % 3 === 0 && S.balls < 5) S.balls++;
        out.push({ cleared: true });
        return false;
      }
      // Now and then an extra falls from the bar: one at a time, not near the end of a wall,
      // and not one already in play.
      if (!S.token && n > 3 && rand(S) < DROP) {
        const kinds = Object.keys(EXTRAS).filter(x => !(x === 'harmony' && S.twin) && !(x === 'sustain' && S.t < S.sustain) && !(x === 'rubato' && S.t < S.rubato));
        if (kinds.length) {
          const kind = kinds[Math.floor(rand(S) * kinds.length)];
          S.token = { x: x0 + BW / 2, y: y0 + BH / 2, kind };
          out.push({ drop: kind });
        }
      }
      S.speed = speedOf(S);
    }
    steady(b, S.speed);
    if (b.y - R > PY + 1.6) return true;
  }
  return false;
}

// The bar the ball touches (the one nearest its middle), or -1.
function touching(S, b) {
  const r0 = Math.max(0, Math.floor((b.y - R - TOP) / BH)), r1 = Math.min(ROWS - 1, Math.floor((b.y + R - TOP) / BH));
  const c0 = Math.max(0, Math.floor((b.x - R) / BW)), c1 = Math.min(COLS - 1, Math.floor((b.x + R) / BW));
  let best = -1, bd = R * R;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = idx(r, c);
    if (!S.bars[i]) continue;
    const nx = clamp(b.x, barX(c), barX(c) + BW), ny = clamp(b.y, barY(r), barY(r) + BH);
    const d = (b.x - nx) ** 2 + (b.y - ny) ** 2;
    if (d <= bd) { bd = d; best = i; }
  }
  return best;
}

// Where the ball will next reach the paddle's line, if no bar is in its way: follows it
// off the sides and the top. Null if it is resting, or will strike a bar first.
export function landing(S) {
  if (!S.served) return null;
  const T = clone(S);
  T.trail = []; T.played = []; T.wallRows = [];
  for (let n = 0; n < 60 * 8; n++) {
    const ev = tick(T);
    if (ev.some(e => e.bar != null)) return null;
    if (ev.some(e => e.lost)) return null;
    if (T.vy > 0 && T.by + R >= PY - 0.05) return T.bx;
  }
  return null;
}

export function hintWords(S, x) {
  if (!S.served) return 'Tap to serve. Then drag anywhere to move the paddle.';
  if (x == null) return 'It strikes a bar first. Watch it turn.';
  return 'It comes down at the mark.';
}

export const valid = S => !!S && Array.isArray(S.bars) && S.bars.length === COLS * ROWS && Number.isFinite(S.bx) && Number.isFinite(S.px) && S.wall >= 1;
export const clone = S => JSON.parse(JSON.stringify(S));

// ---------- screen ----------

// Glass at night: a hue for each row, warm at the bottom, cool and bright at the top.
export const HUES = [278, 248, 212, 176, 136, 48, 22];
const glassOf = (row, l = 66) => `hsl(${HUES[row]} 88% ${l}%)`;

const statRows = () => {
  const s = stats.get('chimes');
  return [
    ['Games played', fmtNum(s.played)],
    ['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)],
    ['Most walls in a game', fmtNum(s.bestWall || 0)],
    ['Walls cleared', fmtNum(s.walls || 0)],
    ['Bars broken', fmtNum(s.bars || 0)],
  ];
};

export default class Chimes {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.S = null;
    this.dead = false;
    this.u = 20;
    this.ptr = null;
    this.flashes = [];
    this.mark = null;

    this.wrap = el('div', { class: 'ch-wrap' });
    this.canvas = el('canvas', { class: 'ch-field' });
    this.wrap.append(this.canvas);
    this.stage.append(this.wrap);
    this.light = document.createElement('canvas');      // the ball's path, kept
    this.glass = document.createElement('canvas');      // the night and the bars, redrawn when a bar breaks
    this.banner = tapToGo(this.wrap, () => this.tapGo());
    this.loop = realtime({
      tick: () => this.step(),
      draw: a => this.draw(a),
      onHold: why => this.onHold(why),
    });

    // Drag anywhere: the paddle moves as far as the finger does. A tap serves.
    const w = this.wrap;
    w.addEventListener('pointerdown', e => this.down(e));
    w.addEventListener('pointermove', e => this.move(e));
    w.addEventListener('pointerup', e => this.up(e));
    w.addEventListener('pointercancel', () => { this.ptr = null; });
    w.addEventListener('touchstart', e => { e.preventDefault(); haptics.hold(e); }, { passive: false });
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Break every glass bar in the wall. Each bar is a note.\n' +
      'Play: Tap to serve. Drag anywhere to move the paddle; it moves as far as your finger does, so your thumb never hides the ball. The ball comes off the paddle’s middle straight up, and off its ends at an angle.\n' +
      'Music: Every bar moves the music on, and its row rings a chime: high rows high, low rows low. Clear a wall and it plays your notes back. The ball draws its path in light, in the color of the last note.\n' +
      'Speed: The ball speeds up a little with every bar, and slows again when a ball is lost.\n' +
      'Extras: Now and then a bar lets one fall; catch it with the paddle. Sustain: a wider paddle for a while. Harmony: a second ball; losing it costs nothing. Rubato: the ball slows for a while.\n' +
      'Balls: Three to start. Every third wall cleared adds one, up to five. The game ends when the last ball falls.\n' +
      'Score: 10 a bar, times the wall’s number, and 100 times its number for clearing it.\n\n' +
      'Hint marks where the ball will come down.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'pause', label: 'Pause', onTap: () => this.pauseNow() },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ]);
    const saved = store.get('save:chimes');
    if (valid(saved) && !saved.over) { this.S = saved; this.build(); }
    else this.newGame();
  }

  destroy() {
    this.dead = true;
    this.loop.stop();
    this.ro.disconnect();
    this.save();
    this.wrap.remove();
  }

  save() { const S = this.S; if (S && !S.over) store.set('save:chimes', S); }
  pause() { this.loop.hold('away'); this.save(); }
  resume() { this.redraw(); }

  askNew() {
    const S = this.S;
    if (S && !S.over && (S.wall > 1 || S.hits > 8)) {
      this.loop.hold('menu');
      this.shell.dialog({
        title: 'Start a new game?',
        text: `You’ll lose this run and its score of ${fmtNum(S.score)}.`,
        center: true,
        actions: [{ label: 'Keep playing' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    } else this.newGame();
  }

  newGame() {
    const old = this.S;
    if (old && !old.over && old.hits) this.record(old);
    this.loop.hold('new');
    this.S = newGame((Math.random() * 2147483646) | 0);
    sound.play('deal');
    this.build();
    this.save();
  }

  nextWall() {
    const S = this.S;
    if (this.dead || !S || !S.ended || S.over) return;
    newWall(S);
    sound.play('deal');
    this.build();
    this.save();
  }

  build() {
    this.ptr = null; this.flashes = []; this.mark = null; this.said = null;
    this.fit();
    this.paintLight(true);
    this.refresh();
    this.showBanner();
    sound.progress(progress(this.S));
  }

  // The field as large as the stage allows, at the screen's own sharpness.
  fit() {
    const sw = this.stage.clientWidth, sh = this.stage.clientHeight;
    if (!sw || !sh) return;
    const u = clamp(Math.min((sw - 8) / W, (sh - 8) / H), 8, 48);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.u = u; this.k = u * dpr;
    const pw = Math.round(W * this.k), ph = Math.round(H * this.k);
    for (const cv of [this.canvas, this.glass, this.light]) { cv.width = pw; cv.height = ph; }
    this.canvas.style.width = W * u + 'px';
    this.canvas.style.height = H * u + 'px';
    this.lit = 0;
    this.paintGlass();
    this.paintLight(true);
    this.redraw();
  }

  // ----- drawing -----

  paintGlass() {
    const S = this.S, k = this.k, g = this.glass.getContext('2d');
    if (!S || !k) return;
    const w = W * k, h = H * k;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b0d26'); sky.addColorStop(0.6, '#15123a'); sky.addColorStop(1, '#1d1442');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // A few faint stars, the same every time.
    let s = 7;
    g.fillStyle = '#ffffff';
    for (let n = 0; n < 46; n++) {
      s = (s * 16807) % 2147483647; const x = (s % 1000) / 1000 * w;
      s = (s * 16807) % 2147483647; const y = (s % 1000) / 1000 * h * 0.9;
      g.globalAlpha = 0.12 + (n % 5) * 0.05; g.fillRect(x, y, k * 0.06, k * 0.06);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < S.bars.length; i++) if (S.bars[i]) this.bar(g, Math.floor(i / COLS), i % COLS, 1);
  }

  // One glass bar, glowing.
  bar(g, r, c, a) {
    const k = this.k, gap = 0.12 * k, x = barX(c) * k + gap / 2, y = barY(r) * k + gap / 2, w = BW * k - gap, h = BH * k - gap;
    g.save();
    g.globalAlpha = a;
    g.shadowColor = `hsl(${HUES[r]} 100% 62% / .75)`; g.shadowBlur = k * 0.7;
    const fill = g.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, glassOf(r, 80)); fill.addColorStop(1, glassOf(r, 46));
    g.fillStyle = fill;
    g.beginPath(); g.roundRect(x, y, w, h, h * 0.3); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.beginPath(); g.roundRect(x + w * 0.08, y + h * 0.14, w * 0.84, h * 0.16, h * 0.08); g.fill();
    g.restore();
  }

  // The ball's light, drawn on as it is made. All of it again after a resize.
  paintLight(all) {
    const S = this.S, k = this.k, g = this.light.getContext('2d');
    if (!S || !k) return;
    if (all) { g.clearRect(0, 0, this.light.width, this.light.height); this.lit = 0; }
    const T = S.trail;
    g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = k * 0.3;
    g.globalCompositeOperation = 'lighter';
    // Each run of one color is one line, so the light is even where its pieces meet.
    let hue = -1, open = false;
    const end = () => { if (open) g.stroke(); open = false; };
    for (let i = Math.max(1, this.lit); i < T.length; i++) {
      const p = T[i - 1], q = T[i];
      if (!p || !q) { end(); continue; }                      // the ball went back to the paddle
      if (!open || q[2] !== hue) {
        end();
        hue = q[2];
        g.strokeStyle = `hsl(${HUES[hue]} 95% 64% / .24)`;
        g.beginPath(); g.moveTo(p[0] * k, p[1] * k); open = true;
      }
      g.lineTo(q[0] * k, q[1] * k);
    }
    end();
    g.globalCompositeOperation = 'source-over';
    this.lit = T.length;
  }

  redraw() { if (!this.dead && this.S && this.k) this.draw(0); }

  draw(alpha) {
    const S = this.S, k = this.k, g = this.canvas.getContext('2d');
    if (!S || !k) return;
    this.paintLight(false);
    g.drawImage(this.glass, 0, 0);
    g.drawImage(this.light, 0, 0);
    const now = performance.now();
    // Bars just broken: a flash of their color, and the glass falling away in two halves.
    this.flashes = this.flashes.filter(f => now - f.t < 520);
    for (const f of this.flashes) {
      const p = (now - f.t) / 520, x = barX(f.c) * k, y = barY(f.r) * k, w = BW * k, h = BH * k;
      g.fillStyle = `hsl(${HUES[f.r]} 100% 85% / ${0.7 * (1 - p)})`;
      g.beginPath(); g.roundRect(x - p * k * 0.4, y - p * k * 0.2, w + p * k * 0.8, h + p * k * 0.4, h * 0.4); g.fill();
      g.fillStyle = `hsl(${HUES[f.r]} 90% 66% / ${1 - p})`;
      const drop = p * p * k * 2.4;
      g.fillRect(x + w * 0.05 - p * k * 0.5, y + drop, w * 0.42, h * 0.55);
      g.fillRect(x + w * 0.53 + p * k * 0.5, y + drop * 1.2, w * 0.42, h * 0.55);
    }
    // Hint: where the ball will come down.
    if (this.mark != null && S.served) {
      g.strokeStyle = 'rgba(255,240,190,.75)'; g.lineWidth = k * 0.12; g.setLineDash([k * 0.25, k * 0.2]);
      g.beginPath(); g.arc(this.mark * k, PY * k, k * 0.55, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
    // The paddle: a bar of pale light.
    const pad = padOf(S), px = (S.px - pad) * k;
    g.save();
    g.shadowColor = '#c9d1ff'; g.shadowBlur = k * 0.8;
    g.fillStyle = '#eef0ff';
    g.beginPath(); g.roundRect(px, PY * k, pad * 2 * k, PH * k, PH * k / 2); g.fill();
    g.restore();
    // An extra just caught, named above the paddle for a moment.
    const said = this.said;
    if (said && now - said.t < 2200) {
      const a = Math.min(1, 3 * (1 - (now - said.t) / 2200));
      g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#ffe9b0'; g.shadowColor = '#ffd77a'; g.shadowBlur = k * 0.5;
      g.font = `600 ${(k * 0.95).toFixed(1)}px "Libre Caslon Text", Georgia, serif`; g.fillText(said.text, W / 2 * k, (PY - 5) * k);
      g.shadowBlur = 0; g.fillStyle = '#e8e6ff'; g.font = `${(k * 0.62).toFixed(1)}px "Libre Caslon Text", Georgia, serif`; g.fillText(said.line, W / 2 * k, (PY - 3.9) * k);
      g.restore();
    }
    // A falling extra: a ring of gold light with its sign inside.
    if (S.token) this.token(g, S.token);
    if (S.twin && !S.over) this.pearl(g, S.twin.x + (S.served && !this.loop.held ? S.twin.vx * STEP * alpha : 0), S.twin.y + (S.served && !this.loop.held ? S.twin.vy * STEP * alpha : 0), S.hue);
    // The ball, a pearl of light, a little ahead by how far into the next step the screen is.
    if (!S.over) {
      const live = S.served && !this.loop.held;
      this.pearl(g, S.bx + (live ? S.vx * STEP * alpha : 0), S.by + (live ? S.vy * STEP * alpha : 0), S.hue);
    }
  }

  // A ball: a pearl of light in the color of its last note (cooler while Rubato slows it).
  pearl(g, x, y, hue) {
    const k = this.k, bx = x * k, by = y * k, slow = this.S.t < (this.S.rubato || 0);
    const halo = g.createRadialGradient(bx, by, 0, bx, by, R * k * 3.2);
    halo.addColorStop(0, slow ? 'hsl(205 100% 85% / .7)' : `hsl(${HUES[hue]} 100% 85% / .55)`); halo.addColorStop(1, `hsl(${HUES[hue]} 100% 70% / 0)`);
    g.fillStyle = halo; g.beginPath(); g.arc(bx, by, R * k * 3.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffbea'; g.beginPath(); g.arc(bx, by, R * k, 0, Math.PI * 2); g.fill();
  }

  // An extra falling: Sustain a long bar, Harmony two notes, Rubato a slow wave.
  token(g, t) {
    const k = this.k, x = t.x * k, y = t.y * k, s = 0.45 * k;
    g.save();
    g.shadowColor = '#ffd77a'; g.shadowBlur = k * 0.6;
    g.strokeStyle = '#ffe3a0'; g.lineWidth = k * 0.09;
    g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 0; g.fillStyle = '#fff3cf'; g.strokeStyle = '#fff3cf'; g.lineCap = 'round';
    if (t.kind === 'sustain') { g.lineWidth = k * 0.12; g.beginPath(); g.moveTo(x - s * 0.6, y); g.lineTo(x + s * 0.6, y); g.stroke(); }
    else if (t.kind === 'harmony') { for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * 0.32, y + d * s * 0.12, s * 0.2, 0, Math.PI * 2); g.fill(); } }
    else { g.lineWidth = k * 0.08; g.beginPath(); g.moveTo(x - s * 0.6, y); g.bezierCurveTo(x - s * 0.2, y - s * 0.6, x + s * 0.2, y + s * 0.6, x + s * 0.6, y); g.stroke(); }
    g.restore();
  }

  // ----- status -----

  status() {
    const S = this.S;
    return [['Wall', S.wall], ['Balls', S.balls], ['Score', fmtNum(S.score)]];
  }

  refresh() {
    const S = this.S;
    if (!S) return;
    this.shell.status(this.status());
    const off = !!(S.ended || S.over);
    this.shell.tool('hint', { disabled: off || !S.served });
    this.shell.tool('pause', { disabled: off || this.loop.held || !S.served });
  }

  // ----- holding and going -----

  showBanner() {
    const S = this.S;
    if (!S || S.over) { this.banner.hide(); return; }
    if (S.ended) this.banner.show(`Wall ${S.wall} cleared!`, `Score ${fmtNum(S.score)}. Wall ${S.wall + 1} is next.`);
    else if (!S.served) {
      const fresh = left(S) === S.firstLeft, balls = `${S.balls} ${S.balls === 1 ? 'ball' : 'balls'}`;
      if (fresh && S.wall === 1 && S.balls === 3) this.banner.show('Chimes', 'Drag anywhere to move the paddle.');
      else if (fresh) this.banner.show(`Wall ${S.wall}`, `${balls}.`);
      else this.banner.show('Ball lost', `${balls} left.`);
    }
    else this.banner.show('Paused', 'The ball is waiting.');
  }

  onHold(why) {
    if (this.dead || !this.S) return;
    this.ptr = null;
    if (why !== 'new') this.showBanner();
    this.refresh();
    this.save();
    this.redraw();
  }

  pauseNow() {
    if (this.S && this.S.served && !this.S.ended && !this.loop.held) { sound.play('tap'); this.loop.hold('asked'); }
  }

  // The banner, or a tap on the field: on to the next wall, a serve, or play again.
  tapGo() {
    const S = this.S;
    if (!S || S.over) return;
    if (S.ended) this.nextWall();
    else if (!S.served) this.serveNow();
    else this.go();
  }

  go() {
    const S = this.S;
    if (this.dead || !S || S.over) return;
    if (S.ended) { this.nextWall(); return; }
    this.banner.hide();
    this.loop.go();
    this.refresh();
  }

  serveNow() {
    const S = this.S;
    if (this.dead || !S || S.served || S.ended || S.over) return;
    if (serve(S, this.lean)) {
      this.mark = null;
      this.go();
      this.refresh();
    }
  }

  // One step of the shared loop.
  step() {
    const S = this.S;
    const events = tick(S);
    if (events.length) this.happened(events);
  }

  happened(events) {
    const S = this.S;
    for (const e of events) {
      if (e.bar != null) {
        this.flashes.push({ r: e.row, c: e.col, t: performance.now() });
        // In a Score: the tune moves on, and the bar's row rings a chime above it.
        sound.play('chime', { row: height(e.row), tapped: false });
        this.paintGlass();
        this.mark = null;
        this.refresh();
        sound.progress(progress(S));
      } else if (e.paddle != null) {
        sound.play('paddle', { tapped: false });
        this.mark = null;
      } else if (e.extra) {
        const x = EXTRAS[e.extra];
        sound.play('extra', { tapped: false });
        // Said on the field, above the paddle: a toast would cover the paddle while it is needed.
        this.said = { text: `${x.name}!`, line: x.words, t: performance.now() };
      } else if (e.gone) { sound.play('paddle', { tapped: false }); this.mark = null; }
      else if (e.cleared) this.cleared();
      else if (e.lost) this.lost();
    }
  }

  cleared() {
    const S = this.S;
    // The wall's own music, played back: the rows broken, in the order they broke.
    sound.play('encore', { rows: S.wallRows || [], tapped: false });
    this.loop.hold('done');
    this.save();
  }

  lost() {
    const S = this.S;
    this.mark = null;
    this.loop.hold('rest');
    this.refresh();
    if (!S.over) { sound.play('miss'); this.save(); this.redraw(); return; }
    store.del('save:chimes');
    const rec = this.record(S);
    sound.play(rec.best ? 'win' : 'over', { delay: 0.3 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : 'Game over',
        text: `The last ball fell on wall ${S.wall}. The light it drew stays until a new game.`,
        rows: [
          ['Score', fmtNum(S.score)],
          ['Walls cleared', fmtNum(S.cleared)],
          ['Best score', fmtNum(rec.stats.bestScore || 0)],
        ],
        actions: [{ label: 'Close' }, { label: 'New game', primary: true, onTap: () => this.newGame() }],
      });
    }, 900);
  }

  // Counts a finished or abandoned run, once.
  record(S) {
    if (S.recorded) return { best: false, stats: stats.get('chimes') };
    S.recorded = true;
    const s = stats.get('chimes');
    s.played++;
    s.walls = (s.walls || 0) + S.cleared;
    s.bars = (s.bars || 0) + S.hits;
    s.bestWall = Math.max(s.bestWall || 0, S.cleared);
    const better = S.score > 0 && stats.better(S.score, s.bestScore, false);
    if (better) s.bestScore = S.score;
    const best = better && S.cleared > 0;          // a best with no wall cleared is kept, but not cheered
    stats.put('chimes', s);
    return { best, stats: s };
  }

  // ----- touch -----

  down(e) {
    const S = this.S;
    if (this.dead || !S || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest && e.target.closest('.rt-banner')) return;
    e.preventDefault();
    try { this.wrap.setPointerCapture(e.pointerId); } catch { /* fine */ }
    this.ptr = { id: e.pointerId, x: e.clientX, px: S.px, moved: 0, at: e.clientX };
  }

  move(e) {
    const S = this.S, p = this.ptr;
    if (!p || p.id !== e.pointerId || !S || S.over) return;
    const dx = e.clientX - p.x;
    p.moved = Math.max(p.moved, Math.abs(dx));
    const was = S.px;
    movePaddle(S, p.px + dx / this.u);
    // Which way the paddle last moved, for the serve.
    if (S.px !== was) this.lean = clamp((S.px - was) * 2, -0.5, 0.5);
    if (!this.loop.held) return;
    this.redraw();
  }

  up(e) {
    const p = this.ptr;
    this.ptr = null;
    if (!p || p.id !== e.pointerId || this.dead || !this.S) return;
    if (p.moved > 8) { if (!this.S.served && this.loop.held && !this.S.ended) this.redraw(); return; }
    // A touch that didn't move: serves, or carries a held game on.
    if (!this.S.served) this.serveNow();
    else if (this.loop.held) this.go();
  }

  showHint() {
    const S = this.S;
    if (this.dead || !S || !S.served || S.ended) return;
    this.mark = landing(S);
    S.hints++;
    sound.play('select');
    this.said = { text: 'Hint', line: hintWords(S, this.mark), t: performance.now() };
    this.redraw();
  }

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'New game', onTap: () => this.askNew() },
      { label: 'Statistics', onTap: () => this.shell.dialog({ title: 'Statistics', rows: statRows(), actions: [{ label: 'Close', primary: true }] }) },
      { label: 'How to play', onTap: () => this.shell.howto('chimes', 'Chimes', this.rules) },
      { label: 'Strategy', hint: guideHint('chimes'), onTap: () => this.shell.guide('chimes') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase(), S = this.S;
    if (k === 'n') this.askNew();
    else if (k === 'h') this.showHint();
    else if (k === 'p') this.pauseNow();
    else if (k === 'arrowleft' || k === 'arrowright') {
      e.preventDefault();
      movePaddle(S, S.px + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 0.25 : 0.9));
      this.lean = k === 'arrowleft' ? -0.4 : 0.4;
      if (this.loop.held) this.redraw();
    } else if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (S.ended) this.nextWall();
      else if (!S.served) this.serveNow();
      else if (this.loop.held) this.go();
    }
  }
}
