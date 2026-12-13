// Powder: skiing and snowboarding, steered by tilting the phone. You look down the hill
// over the rider's shoulders; trees and rocks come up out of the distance. Two rides that
// handle differently, an endless mountain (three falls) and three set runs on a clock.
// The rules are in powderhill.js; this file is the screen.
//
// Shared pieces: the lean comes from js/core/motion.js (tilt, or a thumb or the keyboard
// when there is no tilt), the clock from js/core/realtime.js.

import { el, fmtNum, clamp, randomSeed, reducedMotion } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { steer, keepAwake } from '../core/motion.js';
import { realtime } from '../core/realtime.js';
import { HILLS, RIDES, HILL_IDS, RIDE_IDS, CHUNK, MARK, newRun, valid, step, chunk, lineAt, at, progress, flowOf, mph, fmtRun } from './powderhill.js';

const INK = '#1c1917', RED = '#a52a21', PINE = '#1e5a43', PINE2 = '#17493a', GOLD = '#c9a55b', NAVY = '#213a5c';
const BACK = 7;            // meters the eye sits behind the rider
const FAR = 150;           // meters of hill drawn
const LINE_SECONDS = 6;    // how long Line shows the clear line

export const statKey = (hill, ride) => `powder-${hill}-${ride}`;

export default class Powder {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.S = null;
    this.hill = store.get('opt:powder:hill', 'endless');
    this.ride = store.get('opt:powder:ride', 'skis');
    if (!HILLS[this.hill]) this.hill = 'endless';
    if (!RIDES[this.ride]) this.ride = 'skis';
    this.thumb = !!store.get('opt:powder:thumb', false);     // the player would rather not tilt
    this.chunks = new Map();
    this.trail = [];
    this.lineUntil = -1;
    this.told = false;
    this.frames = 0;

    this.wrap = el('div', { class: 'pw-wrap' });
    this.canvas = el('canvas', { class: 'pw-canvas' });
    this.card = el('div', { class: 'pw-card', hidden: true });
    this.banner = el('div', { class: 'pw-banner', hidden: true, role: 'button' });
    this.wrap.append(this.canvas, this.card, this.banner);
    this.stage.append(this.wrap);
    this.g = this.canvas.getContext('2d');

    this.input = steer({ target: this.wrap, fullAt: 20, reach: 64 });
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: () => this.draw(),
      onHold: () => this.held(),
    });
    // A click, not a pointerdown: an iPhone only answers the motion question from a click.
    this.banner.addEventListener('click', () => this.go());
    this.banner.addEventListener('pointerdown', e => e.stopPropagation());
    // While tilting, a tap on the hill is the way to pause: nothing else touches the screen.
    this.wrap.addEventListener('pointerdown', e => {
      if (e.target !== this.canvas || this.loop.held || this.input.mode !== 'tilt') return;
      this.loop.hold('asked');
    });
    this.wrap.addEventListener('touchstart', e => { if (e.target === this.canvas) e.preventDefault(); }, { passive: false });
    this.ro = new ResizeObserver(() => { this.fit(); this.draw(); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Ride down the hill without hitting a tree or a rock.\n' +
      'Steer: Tilt the phone left or right, like a steering wheel or lying flat. Hold it level to go straight. If tilt is off, slide your thumb left or right, or use the arrow keys.\n' +
      'Speed: Going straight builds speed. Turning slows you down.\n' +
      'Rides: Skis turn quickly and brake as they turn. A board turns slowly and keeps its speed.\n' +
      'Endless mountain: The hill gets steeper and the trees closer. Three falls end the run. Your distance is your score.\n' +
      'Meadow, Glades, Chute: Set runs on a clock. A fall costs time. Your best time is kept for each ride.\n\n' +
      'Hint shows a clear way through for a few seconds. Set flat takes the way you’re holding the phone as flat. While you tilt, tap the hill to pause.';
  }

  start() {
    this.shell.tools([
      { id: 'new', label: 'New', onTap: () => this.askNew() },
      { id: 'line', label: 'Hint', onTap: () => this.showLine() },
      { id: 'level', label: 'Set flat', onTap: () => this.setLevel() },
    ]);
    this.fit();
    const saved = store.get('save:powder');
    if (valid(saved) && !saved.over && !saved.done && saved.z > 0) {
      this.S = saved;
      this.hill = saved.hill; this.ride = saved.ride;
      this.chunks.clear();
      this.trail = [];
      this.showBanner();
    } else this.choose();
    this.refresh();
    this.draw();
    sound.progress(progress(this.S));
  }

  destroy() {
    this.dead = true;
    this.save();
    this.loop.stop();
    this.input.stop();
    this.sleep();
    this.ro.disconnect();
    this.wrap.remove();
  }

  pause() { this.loop.hold('away'); this.save(); }
  resume() { if (this.S && this.running()) this.showBanner(); }

  running() { const S = this.S; return !!S && !S.over && !S.done && S.z > 0; }
  save() {
    if (this.running()) store.set('save:powder', this.S);
    else store.del('save:powder');
  }

  // ----- before a run: pick a ride and a hill -----

  choose() {
    this.loop.hold();
    const old = this.S;
    if (old && this.running()) this.record(old);
    this.S = newRun(this.hill, this.ride, randomSeed());
    this.chunks.clear();
    this.trail = [];
    this.lineUntil = -1;
    store.del('save:powder');
    this.banner.hidden = true;
    this.paintCard();
    this.card.hidden = false;
    this.refresh();
    this.draw();
    sound.progress(0);
  }

  paintCard() {
    const chip = (on, label, sub, tap) => {
      const b = el('button', { class: 'pw-chip' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false' },
        el('b', { text: label }), sub ? el('span', { text: sub }) : null);
      b.addEventListener('click', tap);
      return b;
    };
    const best = id => {
      const s = stats.get(statKey(id, this.ride));
      if (HILLS[id].length) return s.bestTime == null ? HILLS[id].grade : `${HILLS[id].grade} · ${fmtRun(s.bestTime)}`;
      return s.bestScore == null ? 'Three falls' : `Best ${fmtNum(s.bestScore)} m`;
    };
    const go = el('button', { class: 'pw-go', type: 'button', text: 'Start' });
    go.addEventListener('click', () => this.go());
    this.card.replaceChildren(
      el('div', { class: 'pw-row' }, RIDE_IDS.map(id => chip(id === this.ride, RIDES[id].name, id === 'skis' ? 'Quick turns' : 'Keeps speed', () => this.pick('ride', id)))),
      el('div', { class: 'pw-row two' }, HILL_IDS.map(id => chip(id === this.hill, HILLS[id].name, best(id), () => this.pick('hill', id)))),
      el('p', { class: 'pw-how', text: this.thumb ? 'Slide your thumb left or right to steer.' : 'Hold the phone how you like. Tilt it left or right to steer.' }),
      go);
  }

  pick(what, id) {
    this[what] = id;
    store.set('opt:powder:' + what, id);
    sound.play('tap');
    this.S = newRun(this.hill, this.ride, this.S.seed);
    this.chunks.clear();
    this.paintCard();
    this.refresh();
    this.draw();
  }

  // ----- starting, pausing -----

  // Called from a tap, so the phone can be asked for motion. That must come first.
  async go() {
    if (this.dead || this.going) return;
    this.going = true;
    try {
      let how = 'touch';
      if (this.thumb) this.input.use('touch');
      else { this.input.use('tilt'); how = await this.input.ask(); }
      if (this.dead) return;
      if (how === 'tilt') this.input.setLevel();
      else if (!this.thumb && !this.told) {
        this.told = true;
        this.shell.toast('Tilt isn’t available here. Slide your thumb left or right, or use the arrow keys.');
      }
      this.input.rest();
      const S = this.S;
      if (!S || S.over || S.done) return;
      if (!this.card.hidden) { this.card.hidden = true; sound.play('deal'); }
      this.banner.hidden = true;
      this.loop.go();
      this.wake();
      this.refresh();
    } finally { this.going = false; }
  }

  held() {
    this.sleep();
    this.input.rest();
    if (this.dead) return;
    this.save();
    if (this.running()) this.showBanner();
    else if (this.S && !this.S.over && !this.S.done) { this.paintCard(); this.card.hidden = false; }   // held before it began
    this.draw();
  }

  showBanner() {
    this.card.hidden = true;
    this.banner.replaceChildren(el('b', { text: 'Paused' }), el('span', { text: 'Hold the phone level.' }), el('i', { text: 'Tap to go' }));
    this.banner.hidden = false;
  }

  async wake() {
    if (this.awake) return;
    this.awake = true;
    const lock = await keepAwake();
    if (!this.awake || this.loop.held) { if (lock.ok) lock.release(); this.awake = false; return; }
    this.lock = lock.ok ? lock : null;
  }
  sleep() {
    this.awake = false;
    if (this.lock) this.lock.release();
    this.lock = null;
  }

  askNew() {
    const S = this.S;
    if (this.running() && S.z > 150) {
      this.loop.hold();
      this.shell.dialog({
        title: 'Start a new run?',
        text: HILLS[S.hill].length ? 'You’ll lose this run.' : `You’ll lose this run of ${fmtNum(Math.floor(S.z))} m.`,
        center: true,
        actions: [{ label: 'Keep riding' }, { label: 'New run', primary: true, onTap: () => this.choose() }],
      });
    } else this.choose();
  }

  setLevel() {
    if (this.input.mode !== 'tilt') { this.shell.toast('Set flat is for steering by tilt. Start a run first.'); return; }
    this.input.setLevel();
    this.input.rest();
    this.shell.toast('Flat is now how you’re holding the phone.');
  }

  showLine() {
    const S = this.S;
    if (!S || S.over || S.done) return;
    this.lineUntil = S.t + LINE_SECONDS;
    sound.play('select');
    if (this.loop.held) { this.draw(); this.shell.toast('The dots mark a clear way through.'); }
  }

  // ----- a step of the run -----

  near(k) {
    let c = this.chunks.get(k);
    if (!c) {
      c = chunk(this.S.hill, this.S.seed, k);
      this.chunks.set(k, c);
      if (this.chunks.size > 80) for (const key of this.chunks.keys()) { if (key < k - 30 || key > k + 40) this.chunks.delete(key); }
    }
    return c;
  }

  tick(dt) {
    const S = this.S;
    if (!S || S.over || S.done) return;
    const lean = this.input.read(dt);
    const events = step(S, lean.x, dt, k => this.near(k));
    const last = this.trail[this.trail.length - 1];
    if (!last || S.z - last[1] > 0.6) {
      this.trail.push([S.x, S.z, S.down > 0]);
      if (this.trail.length > 40) this.trail.shift();
    }
    // How fast, four times a second: the music follows the speed (and a run counts as playing).
    if (!(S.t - this.flowAt < 0.25 && S.t >= this.flowAt)) { this.flowAt = S.t; sound.flow(flowOf(S.v)); }
    for (const e of events) {
      // In a Score: each new turn is an ornament on its side; a close pass rings a bell; every
      // 250 meters is a landmark. A fall is the wrong-move sound.
      if (e.carve) sound.play('carve', { dir: e.carve });
      else if (e.close) sound.play('close', { dir: e.close });
      else if (e.mark) { sound.play('milepost', { n: e.mark }); sound.progress(progress(S)); }
      else if (e.fall) { sound.play('invalid'); this.trail.push([S.x, S.z, true]); }
      if (e.finish || e.over) { this.end(); return; }
    }
    if (++this.frames % 6 === 0) this.refresh();
  }

  end() {
    const S = this.S;
    this.loop.hold('over');
    store.del('save:powder');
    this.banner.hidden = true;
    const rec = this.record(S);
    sound.progress(progress(S));
    sound.play(S.done || rec.best ? 'win' : 'over', { delay: 0.25 });
    this.refresh();
    this.draw();
    const H = HILLS[S.hill], ride = RIDES[S.ride].name;
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: rec.best ? 'New best!' : S.done ? `${H.name} done!` : 'Run over',
        ...(S.done ? {} : { text: 'Three falls end a run on the endless mountain.' }),
        rows: S.done
          ? [['Time', fmtRun(S.t)], ['Falls', fmtNum(S.falls)], ['Top speed', `${mph(S.top)} mph`], [`Best time on ${ride.toLowerCase()}`, fmtRun(rec.stats.bestTime)]]
          : [['Distance', `${fmtNum(Math.floor(S.z))} m`], ['Top speed', `${mph(S.top)} mph`], ['Close passes', fmtNum(S.close)], [`Best on ${ride.toLowerCase()}`, `${fmtNum(rec.stats.bestScore)} m`]],
        actions: [{ label: 'Close', onTap: () => this.choose() }, { label: 'Again', primary: true, onTap: () => { this.choose(); this.go(); } }],
      });
    }, 700);
  }

  // Counts a finished or abandoned run, once.
  record(S) {
    const key = statKey(S.hill, S.ride), s = stats.get(key);
    if (S.recorded || S.z < 50) return { best: false, stats: s };
    S.recorded = true;
    s.played++;
    let best = false;
    if (HILLS[S.hill].length) {
      if (S.done) {
        s.won++;
        const t = Math.floor(S.t * 10) / 10;
        if (s.bestTime == null || t < s.bestTime) { s.bestTime = t; best = true; }
      }
    } else {
      const d = Math.floor(S.z);
      if (stats.better(d, s.bestScore, false)) { s.bestScore = d; best = d >= 300; }   // a short first run is kept, not cheered
    }
    s.falls = (s.falls || 0) + S.falls;
    s.top = Math.max(s.top || 0, mph(S.top));
    stats.put(key, s);
    return { best, stats: s };
  }

  status() {
    const S = this.S, H = HILLS[S.hill];
    if (H.length) return [['To go', `${fmtNum(Math.max(0, Math.ceil(H.length - S.z)))} m`], ['Time', fmtRun(S.t)], ['Falls', S.falls]];
    return [['Run', `${fmtNum(Math.floor(S.z))} m`], ['Speed', `${mph(S.v)} mph`], ['Falls', `${S.falls} of ${H.falls}`]];
  }

  refresh() {
    const S = this.S;
    if (!S) return;
    this.shell.status(this.status());
    this.shell.tool('line', { disabled: S.over || S.done });
  }

  // ----- drawing -----

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.W = W; this.H = H;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    this.dpr = dpr;
  }

  draw() {
    const S = this.S, g = this.g, W = this.W, H = this.H;
    if (!S || !W || !H || this.dead) return;
    const f = Math.min(W, H * 0.7) * 0.92;                 // pixels a meter spans, one meter away
    const hz = H * 0.29;                                   // the horizon
    const eye = (H * 0.8 - hz) * BACK / f;                 // how high the eye is, so the rider stands low on the screen
    const camX = S.x - S.lean * 0.5, camZ = S.z - BACK;
    const px = (x, dz) => W / 2 + (x - camX) * f / dz, py = dz => hz + eye * f / dz;
    const roll = reducedMotion() ? 0 : -S.lean * 0.085;

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.globalAlpha = 1;
    g.save();
    g.translate(W / 2, H * 0.6); g.rotate(roll); g.translate(-W / 2, -H * 0.6);
    const M = 90;                                          // drawn past every edge, so the lean shows no corners

    // sky, far peaks, snow
    let grad = g.createLinearGradient(0, -M, 0, hz);
    grad.addColorStop(0, '#c3d8e8'); grad.addColorStop(1, '#f3ead6');
    g.fillStyle = grad; g.fillRect(-M, -M, W + 2 * M, hz + M);
    const shift = -camX * 1.4 - (S.z * 0.02) % 1;
    g.fillStyle = '#b9c8d6';
    g.beginPath(); g.moveTo(-M, hz);
    const peaks = [[-0.2, 0.2], [0.02, 0.62], [0.16, 0.34], [0.34, 0.9], [0.52, 0.42], [0.64, 0.7], [0.82, 0.3], [0.95, 0.56], [1.2, 0.2]];
    for (const [u, h] of peaks) g.lineTo(u * W + shift, hz - h * hz * 0.72);
    g.lineTo(W + M, hz); g.closePath(); g.fill();
    g.fillStyle = '#fbfaf5';
    for (const [u, h] of peaks) {
      if (h < 0.5) continue;
      const x = u * W + shift, y = hz - h * hz * 0.72, k = hz * 0.09;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - k * 0.9, y + k); g.lineTo(x - k * 0.2, y + k * 0.7); g.lineTo(x + k * 0.3, y + k * 1.1); g.lineTo(x + k, y + k * 0.9); g.closePath(); g.fill();
    }
    grad = g.createLinearGradient(0, hz, 0, H);
    grad.addColorStop(0, '#d5e0ea'); grad.addColorStop(0.35, '#e9eff3'); grad.addColorStop(1, '#fbfaf5');
    g.fillStyle = grad; g.fillRect(-M, hz, W + 2 * M, H - hz + M);

    // Soft bands across the snow every 12 meters: they are what shows the speed.
    g.strokeStyle = '#c9d6e2';
    for (let z = Math.ceil((camZ + 2.5) / 12) * 12; z < camZ + FAR; z += 12) {
      const dz = z - camZ, y = py(dz), bow = Math.sin(z * 0.37) * 6 * f / dz / 40;
      g.globalAlpha = 0.5 * clamp((FAR - dz) / 60, 0, 1) * clamp(dz / 8, 0.3, 1);
      g.lineWidth = Math.max(1, 0.5 * f / dz);
      g.beginPath(); g.moveTo(-M, y + bow); g.quadraticCurveTo(W / 2, y - bow, W + M, y + bow * 0.6); g.stroke();
    }
    g.globalAlpha = 1;

    // The clear line, while Line is on.
    if (S.t < this.lineUntil) {
      g.fillStyle = GOLD;
      for (let z = Math.ceil((S.z + 3) / 4) * 4; z < S.z + 110; z += 4) {
        const dz = z - camZ, r = Math.max(1.2, 0.2 * f / dz);
        g.globalAlpha = 0.85 * clamp((this.lineUntil - S.t) / 1.2, 0, 1) * clamp((120 - (z - S.z)) / 40, 0, 1);
        g.beginPath(); g.ellipse(px(lineAt(S.hill, S.seed, z), dz), py(dz), r * 1.5, r * 0.6, 0, 0, 6.3); g.fill();
      }
      g.globalAlpha = 1;
    }

    // The finish of a set run.
    const len = HILLS[S.hill].length;
    if (len && len - camZ < FAR && len - camZ > 1.5) this.drawFinish(g, px, py, f, len - camZ, lineAt(S.hill, S.seed, len));

    // Trees and rocks, far to near; the rider goes in at their own distance.
    const k0 = Math.max(0, Math.floor((camZ + 1.5) / CHUNK)), k1 = Math.floor((camZ + FAR) / CHUNK);
    let riderDrawn = false;
    for (let k = k1; k >= k0; k--) {
      const list = this.near(k);
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i], dz = o.z - camZ;
        if (dz < 1.5 || dz > FAR) continue;
        if (!riderDrawn && dz < BACK) { this.drawTrail(g, px, py, f, camZ); this.drawRider(g, px(S.x, BACK), py(BACK), f / BACK); riderDrawn = true; }
        const s = f / dz, x = px(o.x, dz);
        if (x < -M - 6 * s || x > W + M + 6 * s) continue;
        g.globalAlpha = clamp((FAR - dz) / 45, 0, 1);
        if (o.kind === 'rock') this.drawRock(g, x, py(dz), s * o.s);
        else this.drawTree(g, x, py(dz), s * o.s);
      }
    }
    g.globalAlpha = 1;
    if (!riderDrawn) { this.drawTrail(g, px, py, f, camZ); this.drawRider(g, px(S.x, BACK), py(BACK), f / BACK); }
    g.restore();
  }

  // s: pixels a meter at this distance
  drawTree(g, x, y, s) {
    g.fillStyle = '#9fb4c6';
    const a = g.globalAlpha;
    g.globalAlpha = a * 0.45;
    g.beginPath(); g.ellipse(x + 0.5 * s, y, 1.7 * s, 0.42 * s, 0, 0, 6.3); g.fill();
    g.globalAlpha = a;
    g.fillStyle = '#4a3524'; g.fillRect(x - 0.16 * s, y - 0.9 * s, 0.32 * s, 0.9 * s);
    g.fillStyle = PINE2;
    g.beginPath(); g.moveTo(x, y - 3.9 * s); g.lineTo(x + 1.75 * s, y - 0.55 * s); g.lineTo(x - 1.75 * s, y - 0.55 * s); g.closePath(); g.fill();
    g.fillStyle = PINE;
    g.beginPath(); g.moveTo(x, y - 5.4 * s); g.lineTo(x + 1.3 * s, y - 2.5 * s); g.lineTo(x - 1.3 * s, y - 2.5 * s); g.closePath(); g.fill();
    if (s > 9) {                                            // snow on the boughs, once it is close enough to see
      g.fillStyle = '#fbfaf5';
      g.beginPath(); g.moveTo(x, y - 5.4 * s); g.lineTo(x + 0.5 * s, y - 4.3 * s); g.lineTo(x, y - 4.55 * s); g.lineTo(x - 0.5 * s, y - 4.3 * s); g.closePath(); g.fill();
    }
  }
  drawRock(g, x, y, s) {
    const a = g.globalAlpha;
    g.fillStyle = '#9fb4c6'; g.globalAlpha = a * 0.5;
    g.beginPath(); g.ellipse(x + 0.3 * s, y, 1.25 * s, 0.32 * s, 0, 0, 6.3); g.fill();
    g.globalAlpha = a;
    g.fillStyle = '#6f6a62'; g.strokeStyle = INK; g.lineWidth = Math.max(1, 0.07 * s);
    g.beginPath(); g.moveTo(x - 1.0 * s, y); g.quadraticCurveTo(x - 0.9 * s, y - 1.0 * s, x - 0.1 * s, y - 1.05 * s);
    g.quadraticCurveTo(x + 0.95 * s, y - 0.95 * s, x + 1.0 * s, y); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fbfaf5';
    g.beginPath(); g.moveTo(x - 0.72 * s, y - 0.7 * s); g.quadraticCurveTo(x - 0.1 * s, y - 1.25 * s, x + 0.66 * s, y - 0.74 * s);
    g.quadraticCurveTo(x, y - 0.86 * s, x - 0.72 * s, y - 0.7 * s); g.fill();
  }
  drawFinish(g, px, py, f, dz, mid) {
    const s = f / dz, y = py(dz), l = px(mid - 6, dz), r = px(mid + 6, dz), top = y - 4.2 * s;
    g.strokeStyle = INK; g.lineWidth = Math.max(1.2, 0.14 * s);
    g.beginPath(); g.moveTo(l, y); g.lineTo(l, top); g.moveTo(r, y); g.lineTo(r, top); g.stroke();
    g.fillStyle = RED; g.fillRect(l, top, r - l, 0.9 * s);
    if (s > 5) {
      g.fillStyle = '#f8f3e4'; g.font = `700 ${0.62 * s}px "Libre Caslon Text", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FINISH', (l + r) / 2, top + 0.47 * s);
    }
  }
  // The lines left in the snow, from the rider back toward the eye.
  drawTrail(g, px, py, f, camZ) {
    const S = this.S, T = this.trail, board = S.ride === 'board';
    if (T.length < 2) return;
    g.strokeStyle = '#a9bccd'; g.lineCap = 'round';
    const offs = board ? [0] : [-0.2, 0.2];
    for (const off of offs) {
      for (let i = 1; i < T.length; i++) {
        const a = T[i - 1], b = T[i], da = a[1] - camZ, db = b[1] - camZ;
        if (da < 1.6 || a[2] || b[2]) continue;
        g.lineWidth = Math.max(1, (board ? 0.3 : 0.09) * f / ((da + db) / 2));
        g.beginPath(); g.moveTo(px(a[0] + off, da), py(da)); g.lineTo(px(b[0] + off, db), py(db)); g.stroke();
      }
      const b = T[T.length - 1], db = b[1] - camZ;
      if (db >= 1.6 && !b[2] && S.down <= 0) {
        g.lineWidth = Math.max(1, (board ? 0.3 : 0.09) * f / BACK);
        g.beginPath(); g.moveTo(px(b[0] + off, db), py(db)); g.lineTo(px(S.x + off, BACK), py(BACK)); g.stroke();
      }
    }
  }
  // The rider from behind, feet at (x, y); s is pixels a meter.
  drawRider(g, x, y, s) {
    const S = this.S, board = S.ride === 'board', lean = S.lean, down = S.down > 0;
    g.save();
    g.translate(x, y);
    g.fillStyle = '#9fb4c6'; g.globalAlpha = 0.5;
    g.beginPath(); g.ellipse(0.25 * s, 0.05 * s, 0.85 * s, 0.2 * s, 0, 0, 6.3); g.fill();
    g.globalAlpha = S.safe > 0 && !down && Math.floor(S.t * 10) % 2 ? 0.45 : 1;       // blinks while nothing can be hit
    // spray off the edge in a hard turn
    if (!down && Math.abs(lean) > 0.55 && S.v > 6) {
      g.fillStyle = '#fbfaf5';
      const dir = lean > 0 ? -1 : 1, n = 5;
      for (let i = 0; i < n; i++) {
        const p = (S.t * 3 + i / n) % 1;
        g.globalAlpha = (1 - p) * 0.9;
        g.beginPath(); g.arc(dir * (0.3 + p * 0.9 + (i % 2) * 0.15) * s, (-0.1 - p * 0.55 * (1 + (i % 3) * 0.3)) * s, (0.1 + p * 0.1) * s, 0, 6.3); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (down) { g.translate(0, -0.25 * s); g.rotate(1.35); g.translate(0, 0.5 * s); }
    else g.rotate(lean * 0.42);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = INK;
    if (board) {
      // a board across the hill, the rider side-on to it
      g.fillStyle = NAVY; g.lineWidth = 0.035 * s;
      g.beginPath();
      if (g.roundRect) g.roundRect(-0.62 * s, -0.11 * s, 1.24 * s, 0.15 * s, 0.07 * s); else g.rect(-0.62 * s, -0.11 * s, 1.24 * s, 0.15 * s);
      g.fill(); g.stroke();
      g.lineWidth = 0.17 * s;
      g.beginPath(); g.moveTo(-0.3 * s, -0.12 * s); g.lineTo(-0.16 * s, -0.75 * s); g.moveTo(0.3 * s, -0.12 * s); g.lineTo(0.16 * s, -0.75 * s); g.stroke();
    } else {
      // skis pointing down the hill, drawn short, as they look from behind
      g.lineWidth = 0.1 * s;
      g.beginPath(); g.moveTo(-0.2 * s, 0.22 * s); g.lineTo(-0.17 * s, -0.5 * s); g.moveTo(0.2 * s, 0.22 * s); g.lineTo(0.17 * s, -0.5 * s); g.stroke();
      g.lineWidth = 0.17 * s;
      g.beginPath(); g.moveTo(-0.2 * s, -0.05 * s); g.lineTo(-0.15 * s, -0.75 * s); g.moveTo(0.2 * s, -0.05 * s); g.lineTo(0.15 * s, -0.75 * s); g.stroke();
      g.strokeStyle = '#675d4f'; g.lineWidth = 0.035 * s;
      g.beginPath(); g.moveTo(-0.42 * s, -1.15 * s); g.lineTo(-0.62 * s, -0.1 * s); g.moveTo(0.42 * s, -1.15 * s); g.lineTo(0.62 * s, -0.1 * s); g.stroke();
      g.strokeStyle = INK;
    }
    g.fillStyle = RED; g.lineWidth = 0.035 * s;
    g.beginPath(); g.moveTo(-0.3 * s, -1.42 * s); g.quadraticCurveTo(0, -1.56 * s, 0.3 * s, -1.42 * s);
    g.lineTo(0.25 * s, -0.68 * s); g.lineTo(-0.25 * s, -0.68 * s); g.closePath(); g.fill(); g.stroke();
    // arms: out wide on a board, down to the poles on skis
    g.strokeStyle = RED; g.lineWidth = 0.13 * s;
    g.beginPath();
    if (board) { g.moveTo(-0.28 * s, -1.34 * s); g.lineTo(-0.66 * s, -1.02 * s); g.moveTo(0.28 * s, -1.34 * s); g.lineTo(0.66 * s, -1.02 * s); }
    else { g.moveTo(-0.28 * s, -1.34 * s); g.lineTo(-0.43 * s, -1.08 * s); g.moveTo(0.28 * s, -1.34 * s); g.lineTo(0.43 * s, -1.08 * s); }
    g.stroke();
    g.strokeStyle = INK; g.lineWidth = 0.035 * s;
    g.fillStyle = GOLD;
    g.beginPath(); g.arc(0, -1.72 * s, 0.2 * s, 0, 6.3); g.fill(); g.stroke();
    g.lineWidth = 0.075 * s;
    g.beginPath(); g.moveTo(-0.19 * s, -1.74 * s); g.lineTo(0.19 * s, -1.74 * s); g.stroke();
    g.restore();
  }

  // ----- menu -----

  menu() {
    this.loop.hold('menu');
    return [
      { label: 'New run', onTap: () => this.askNew() },
      { label: 'Steer', seg: [
        { label: 'Tilt', checked: () => !this.thumb, onTap: () => this.setThumb(false) },
        { label: 'Touch', checked: () => this.thumb, onTap: () => this.setThumb(true) },
      ], note: () => (this.thumb ? 'Steer with your thumb. No tilting.' : '') },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('powder', 'Powder', this.rules) },
      { label: 'Strategy', hint: guideHint('powder'), onTap: () => this.shell.guide('powder') },
    ];
  }

  setThumb(on) {
    this.thumb = on;
    store.set('opt:powder:thumb', on);
    this.input.use(on ? 'touch' : 'tilt');
    if (!this.card.hidden) this.paintCard();
  }

  showStats() {
    const row = (hill, ride) => {
      const s = stats.get(statKey(hill, ride));
      if (HILLS[hill].length) return [RIDES[ride].name, s.bestTime == null ? '–' : `${fmtRun(s.bestTime)} · ${fmtNum(s.won)} finished`];
      return [RIDES[ride].name, s.bestScore == null ? '–' : `${fmtNum(s.bestScore)} m · ${fmtNum(s.played)} runs`];
    };
    this.shell.dialog({
      title: 'Statistics',
      groups: HILL_IDS.map(hill => ({ name: HILLS[hill].length ? `${HILLS[hill].name}: best time` : `${HILLS[hill].name}: best distance`, rows: RIDE_IDS.map(ride => row(hill, ride)) })),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n') this.askNew();
    else if (k === 'h' || k === 'l') this.showLine();
    else if (k === ' ' || k === 'enter') {
      if (this.shell && document.querySelector('.scrim')) return;
      e.preventDefault();
      if (this.loop.held) { if (this.S && !this.S.over && !this.S.done) this.go(); }
      else this.loop.hold('asked');
    }
  }
}
