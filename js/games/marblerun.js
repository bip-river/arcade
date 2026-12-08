// Marble run: roll a marble down a raised track to the cup at the bottom, against the
// clock. The track has open edges: roll off, or into a hole, and the marble comes back
// to the last ring it reached while the clock keeps running.
//
// Two ways to play the eight courses:
//   race    all of them in a row on a countdown. Each course adds its allowance, and
//           the time left at the cup carries to the next. Out of time, the race is over.
//   course  one course, clock counting up: a best time to beat and a brass time to get under.
//
// Steering is the phone's lean (js/core/motion.js), or a drag or the arrow keys where
// there is no tilt. The rules and the courses are in marblecourses.js, the picture in
// marbleart.js, the clock in js/core/realtime.js.
//
// The name, the look (maple track, steel marble) and the sounds are first choices, not
// yet picked by Jack: see the pull request.

import { el, fmtNum, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { steer, keepAwake } from '../core/motion.js';
import { realtime, tapToGo } from '../core/realtime.js';
import { guideHint } from '../guides/index.js';
import { COURSES, course, newRun, stepRun, saved, studCount, VIEW, rise, heightAt } from './marblecourses.js';
import { draw } from './marbleart.js';

export const ID = 'marblerun';
const SENSE = { less: 14, normal: 20, more: 27 };      // degrees of lean for full pull
// 0:14.2
export const fmtClock = t => { const n = Math.floor(Math.max(0, t) * 10 + 1e-6); return `${Math.floor(n / 600)}:${String(Math.floor(n / 10) % 60).padStart(2, '0')}.${n % 10}`; };
const keyOf = id => `${ID}-${id}`;
const RACE = `${ID}-race`;
export const reached = () => clamp(store.get(`opt:${ID}:reached`, 1) | 0, 1, COURSES.length);
export const tally = () => {
  let done = 0, brass = 0;
  for (const c of COURSES) { const s = stats.get(keyOf(c.id)); if (s.won) done++; if (s.brass) brass++; }
  return { done, brass };
};

export default class MarbleRun {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.dead = false;
    this.S = null;
    this.c = null;
    this.cam = 0;
    this.asked = false;
    this.busy = false;
    this.looking = 0;
    this.lastKnock = 0;
    this.shown = '';
    this.mode = store.get(`opt:${ID}:mode`, 'race') === 'course' ? 'course' : 'race';
    this.race = null;          // in a race: { bank, falls, used }, bank being the seconds this course started with
    this.beeped = 0;
    this.want = store.get(`opt:${ID}:steer`, 'tilt') === 'touch' ? 'touch' : 'tilt';
    this.sense = SENSE[store.get(`opt:${ID}:sense`)] ? store.get(`opt:${ID}:sense`) : 'normal';

    this.wrap = el('div', { class: 'mr-wrap' });
    this.canvas = el('canvas', { class: 'mr-canvas', 'aria-label': 'The course' });
    this.wrap.append(this.canvas);
    this.stage.append(this.wrap);
    this.g = this.canvas.getContext('2d');
    this.view = { top: 0, scale: 1, ox: 0, W: 0, H: 0, dpr: 1, lead: 0 };

    this.input = steer({ target: this.wrap, fullAt: SENSE[this.sense] });
    this.loop = realtime({
      tick: dt => this.tick(dt),
      draw: alpha => this.paint(alpha),
      onHold: why => this.held(why),
    });
    // The banner starts play from a click, not a press: an iPhone only lets a page ask
    // for motion from a finished tap.
    this.banner = tapToGo(this.wrap, () => {});
    this.banner.node.addEventListener('click', () => this.go());
    this.ro = new ResizeObserver(() => { this.fit(); this.paint(0); });
    this.ro.observe(this.stage);
  }

  get rules() {
    return 'Goal: Roll the marble down the track and into the cup at the bottom, as fast as you can.\n' +
      'Race: All eight courses in a row, on a countdown. Each course adds time, and the time you have left at the cup carries over. When the time runs out, the race is over.\n' +
      'One course: Pick any course you’ve reached. The clock counts up. Beat your best time, and beat the brass time to earn the course’s brass mark.\n' +
      'Steer: Tilt the phone and the marble rolls that way. However you hold the phone when you tap to go is level. Without tilt, drag anywhere, or use the arrow keys.\n' +
      'Falls: The track has no sides except where there’s a brass rail. Roll off the edge or into a hole and the marble comes back to the last ring you reached. The clock keeps running.\n' +
      'Slopes: Arrows on the track show a slope. It pulls the marble the way they point.\n' +
      'Studs: Roll over the brass studs to collect them. They don’t change your time.\n' +
      'Arms: A turning brass arm pushes the marble. Wait for it to pass.\n\n' +
      'Look ahead shows the rest of the course. The clock waits while it does.';
  }

  start() {
    const s = store.get(`save:${ID}`);
    const ok = s && course(s.c) && s.c <= reached() && Array.isArray(s.studs) && s.t >= 0;
    if (ok && s.race && s.race.bank > s.t) { this.mode = 'race'; this.race = { bank: +s.race.bank, falls: s.race.falls | 0, used: +s.race.used || 0 }; this.open(s.c, s); }
    else if (ok && !s.race) { this.mode = 'course'; this.open(s.c, s); }
    else if (this.mode === 'race') this.newRace();
    else this.open(clamp(store.get(`opt:${ID}:course`, reached()) | 0, 1, reached()));
  }

  setTools() {
    this.shell.tools([
      { id: 'new', label: this.mode === 'race' ? 'New race' : 'Restart', onTap: () => this.askRestart() },
      { id: 'courses', label: 'Courses', onTap: () => this.pickCourse() },
      { id: 'hint', label: 'Look ahead', onTap: () => this.lookAhead() },
    ]);
  }

  // A race starts at course 1 with that course's allowance.
  newRace() {
    this.mode = 'race';
    store.set(`opt:${ID}:mode`, 'race');
    this.race = { bank: course(1).allow, falls: 0, used: 0 };
    this.raceCounted = false;
    this.open(1);
  }
  practice(id) {
    this.mode = 'course';
    store.set(`opt:${ID}:mode`, 'course');
    this.race = null;
    this.open(id);
  }
  get left() { return this.race ? Math.max(0, this.race.bank - this.S.t) : 0; }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.looking);
    this.save();
    this.loop.stop();
    this.input.stop();
    this.sleep();
    this.ro.disconnect();
    this.wrap.remove();
  }

  pause() { this.loop.hold('away'); this.save(); }
  resume() { this.showBanner(); }

  save() {
    const S = this.S;
    if (!S) return;
    const fresh = !S.t && !S.falls && !(this.race && S.c > 1);
    if (S.state === 'done' || this.over || fresh) store.del(`save:${ID}`);
    else store.set(`save:${ID}`, { ...saved(S), race: this.race });
  }

  // Puts a course on the screen, fresh or carried on from a save, waiting for a tap.
  open(id, from = null) {
    cancelAnimationFrame(this.looking);
    this.looking = 0;
    this.loop.hold('asked');
    this.c = course(id);
    this.S = newRun(this.c, from);
    this.counted = !!from;
    this.over = false;
    this.beeped = 0;
    if (from) this.raceCounted = true;
    if (this.mode === 'course') store.set(`opt:${ID}:course`, id);
    if (id > reached()) store.set(`opt:${ID}:reached`, id);
    this.setTools();
    if (!from) { store.del(`save:${ID}`); sound.play('deal'); }
    this.input.rest();
    this.fit();
    this.cam = this.camFor();
    this.refresh(true);
    this.showBanner();
    this.paint(0);
    sound.progress(this.S.far);
  }

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), v = this.view;
    v.W = W; v.H = H; v.dpr = dpr;
    v.scale = Math.min(W / VIEW, Math.max(0.6, H / 520));
    v.ox = (W - VIEW * v.scale) / 2;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    }
  }

  // Where the screen's top should be for the marble: a third of the way down, looking
  // further ahead the faster it rolls.
  camFor() {
    const v = this.view, b = this.S.ball, h = v.H / v.scale;
    const want = b.y - rise(heightAt(this.c, b.x, b.y)) - h * 0.36 + clamp(b.vy * 0.22, -40, 90);
    return clamp(want, this.c.top, Math.max(this.c.top, this.c.bottom - h));
  }

  paint(alpha) {
    if (this.dead || !this.S || !this.view.W) return;
    this.view.top = this.cam;
    this.view.lead = this.loop.held ? 0 : alpha / 60;
    draw(this.g, this.c, this.S, this.view);
  }

  status() {
    const S = this.S;
    if (this.race) return [['Course', `${S.c} of ${COURSES.length}`], ['Left', fmtClock(this.left)], ['Falls', this.race.falls + S.falls]];
    return [['Course', `${S.c} of ${COURSES.length}`], ['Time', fmtClock(S.t)], ['Falls', S.falls]];
  }

  refresh(force = false) {
    const text = fmtClock(this.S.t) + '|' + this.S.falls;
    if (!force && text === this.shown) return;
    this.shown = text;
    this.shell.status(this.status());
  }

  // ----- starting and stopping -----

  showBanner() {
    const S = this.S, c = this.c;
    if (!S || S.state === 'done' || this.over || !this.loop.held || this.looking) { this.banner.hide(); return; }
    const how = this.asked && this.input.mode === 'touch' ? 'Drag to roll the marble to the cup.' : 'Tilt to roll the marble to the cup.';
    if (!S.t && !S.falls && this.race) {
      this.banner.show(`${c.id}. ${c.name}`, (c.id === 1 ? how + ' ' : '') + `You have ${fmtClock(this.race.bank)}.`);
    } else if (!S.t && !S.falls) {
      const best = stats.get(keyOf(c.id)).bestTime;
      this.banner.show(`${c.id}. ${c.name}`, how + ` Brass time ${fmtClock(c.brass)}.` + (best == null ? '' : ` Your best ${fmtClock(best)}.`));
    } else this.banner.show('Paused', 'The marble is waiting.');
  }

  // Start or carry on. Called from a tap, so the phone can be asked for motion.
  async go() {
    const S = this.S;
    if (this.dead || this.busy || !S || S.state === 'done' || this.over || !this.loop.held || this.looking) return;
    if (!this.asked) {
      this.busy = true;
      this.input.use(this.want);
      const mode = await this.input.ask(this.want === 'touch' ? 0 : 700);
      this.busy = false;
      this.asked = true;
      if (this.dead) return;
      if (mode === 'touch' && this.want === 'tilt') this.shell.toast('No tilt here. Drag anywhere to steer, or use the arrow keys.');
    }
    // After a pause the marble starts from rest where it stopped: nobody is ready for a
    // marble already moving.
    S.ball.vx = 0; S.ball.vy = 0;
    this.cam = this.camFor();
    this.input.setLevel();
    this.input.rest();
    this.banner.hide();
    if (!this.counted) { this.counted = true; stats.played(keyOf(S.c)); }
    if (this.race && !this.raceCounted) { this.raceCounted = true; stats.played(RACE); }
    this.wake();
    this.loop.go();
  }

  held(why) {
    this.input.rest();
    this.sleep();
    if (this.dead) return;
    this.save();
    this.showBanner();
    this.paint(0);
  }

  async wake() {
    if (this.lock) return;
    const k = await keepAwake();
    if (k.ok) { if (this.loop.held || this.dead) k.release(); else this.lock = k; }
  }
  sleep() { if (this.lock) { this.lock.release(); this.lock = null; } }

  // ----- play -----

  tick(dt) {
    const S = this.S, c = this.c;
    const lean = this.input.read(dt);
    for (const e of stepRun(S, c, lean.x, lean.y, dt)) {
      if (e.type === 'stud') sound.play('stud', { n: e.n });
      else if (e.type === 'ring') { sound.play('ring', { i: e.i, last: e.i === c.rings.length - 1 }); this.save(); }
      else if (e.type === 'hit') {
        if (e.speed > 70 && S.t - this.lastKnock > 0.14) { this.lastKnock = S.t; sound.play('bump', { hard: e.speed > 220 }); }
      } else if (e.type === 'fall') { sound.play('invalid'); this.input.rest(); }
      else if (e.type === 'done') { this.finish(); return; }
    }
    if (this.race) {
      const left = this.race.bank - S.t;
      if (left <= 0) { this.timeUp(); return; }
      // The last five seconds are counted out, a note each.
      if (left <= 5 && Math.ceil(left) !== this.beeped) { this.beeped = Math.ceil(left); sound.play('select'); }
    }
    const k = 1 - Math.exp(-dt * (S.state === 'roll' ? 7 : 4));
    this.cam += (this.camFor() - this.cam) * k;
    this.refresh();
    sound.progress(S.far);
  }

  finish() {
    const S = this.S, c = this.c;
    this.paint(0);
    this.loop.hold('done');
    store.del(`save:${ID}`);
    const key = keyOf(c.id), before = stats.get(key);
    const time = Math.floor(S.t * 10) / 10, got = studCount(S);
    const out = stats.won(key, { time });
    const s = out.stats;
    const brass = time <= c.brass, firstBrass = brass && !s.brass;
    if (brass) s.brass = true;
    s.falls = (s.falls || 0) + S.falls;
    s.studs = Math.max(s.studs || 0, got);
    if (!S.falls) s.clean = true;
    stats.put(key, s);
    if (c.id === reached() && c.id < COURSES.length) store.set(`opt:${ID}:reached`, c.id + 1);
    const last = c.id === COURSES.length;
    if (this.race) { this.raceOn(time, last); return; }
    const best = out.newBestTime && before.won > 0;
    sound.play('win', { delay: 0.25 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: best ? 'New best!' : 'Course cleared!',
        text: firstBrass ? 'You beat the brass time!' : last && before.won === 0 ? 'That’s every course!' : '',
        center: true,
        rows: [
          ['Time', fmtClock(time)],
          ['Best time', fmtClock(s.bestTime)],
          ['Brass time', fmtClock(c.brass) + (s.brass ? ' · beaten' : '')],
          ['Falls', fmtNum(S.falls)],
          ['Studs', `${got} of ${c.studs.length}`],
        ],
        actions: last
          ? [{ label: 'Courses', onTap: () => { setTimeout(() => this.pickCourse(), 0); } }, { label: 'Again', primary: true, onTap: () => this.open(c.id) }]
          : [{ label: 'Again', onTap: () => this.open(c.id) }, { label: 'Next course', primary: true, onTap: () => this.practice(c.id + 1) }],
      });
    }, 700);
  }

  // In a race, the cup: carry the time left to the next course, or finish the race.
  raceOn(time, last) {
    const S = this.S, R = this.race, left = Math.max(0, Math.round((R.bank - time) * 10) / 10);
    R.falls += S.falls; R.used += time;
    if (!last) {
      sound.play('clear', { n: S.c * 4 });
      const next = course(S.c + 1);
      R.bank = left + next.allow;
      setTimeout(() => { if (!this.dead && this.S === S) { this.open(next.id); this.save(); } }, 900);
      return;
    }
    this.over = true;
    const s = stats.get(RACE), best = s.bestScore == null || left > s.bestScore;
    s.won++; s.cleared = COURSES.length;
    if (best) s.bestScore = left;
    stats.put(RACE, s);
    sound.play('win', { delay: 0.25 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: best && s.won > 1 ? 'New best!' : 'You finished the race!',
        center: true,
        rows: [['Time left', fmtClock(left)], ['Most time left', fmtClock(s.bestScore)], ['Race time', fmtClock(R.used)], ['Falls', fmtNum(R.falls)]],
        actions: [{ label: 'Courses', onTap: () => { setTimeout(() => this.pickCourse(), 0); } }, { label: 'New race', primary: true, onTap: () => this.newRace() }],
      });
    }, 700);
  }

  // In a race, the clock ran out.
  timeUp() {
    const S = this.S, R = this.race, cleared = S.c - 1;
    this.over = true;
    this.loop.hold('done');
    this.banner.hide();
    store.del(`save:${ID}`);
    const s = stats.get(RACE), best = cleared > (s.cleared || 0) && s.played > 1;
    const further = cleared > (s.cleared || 0);
    if (further) s.cleared = cleared;
    stats.put(RACE, s);
    sound.play(best ? 'win' : 'over', { delay: 0.2 });
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: best ? 'New best!' : 'Out of time',
        text: `The clock ran out on course ${S.c}.`,
        center: true,
        rows: [['Courses cleared', `${cleared} of ${COURSES.length}`], ['Most cleared', `${s.cleared || 0} of ${COURSES.length}`], ['Falls', fmtNum(R.falls + S.falls)]],
        actions: [{ label: `Practice course ${S.c}`, onTap: () => this.practice(S.c) }, { label: 'New race', primary: true, onTap: () => this.newRace() }],
      });
    }, 600);
  }

  askRestart() {
    const S = this.S;
    if (this.race) {
      if (!this.over && (S.c > 1 || S.t > 8)) {
        this.loop.hold('asked');
        this.shell.dialog({
          title: 'Start a new race?',
          text: `You’ll lose this race. You’re on course ${S.c} with ${fmtClock(this.left)} left.`,
          center: true,
          actions: [{ label: 'Keep going' }, { label: 'New race', primary: true, onTap: () => this.newRace() }],
        });
      } else this.newRace();
      return;
    }
    if (S.state !== 'done' && S.t > 8) {
      this.loop.hold('asked');
      this.shell.dialog({
        title: 'Restart this course?',
        text: 'The marble goes back to the top and the clock to zero.',
        center: true,
        actions: [{ label: 'Keep going' }, { label: 'Restart', primary: true, onTap: () => this.open(S.c) }],
      });
    } else this.open(S.c);
  }

  pickCourse() {
    this.loop.hold('asked');
    const open = reached();
    const rs = stats.get(RACE);
    this.shell.sheet({
      title: 'Courses',
      items: [{
        label: 'Race: all eight in a row', checked: this.mode === 'race',
        hint: rs.bestScore != null ? `Best ${fmtClock(rs.bestScore)} left` : rs.cleared ? `Best ${rs.cleared} cleared` : 'On a countdown',
        onTap: () => { if (this.mode !== 'race' || this.over) this.newRace(); },
      }, ...COURSES.map(c => {
        const s = stats.get(keyOf(c.id));
        const hint = c.id > open ? 'Locked' : s.bestTime == null ? `Brass time ${fmtClock(c.brass)}` : `Best ${fmtClock(s.bestTime)}${s.brass ? ' · brass' : ''}`;
        return {
          label: `${c.id}. ${c.name}`, hint, checked: this.mode === 'course' && c.id === this.S.c,
          onTap: () => {
            if (c.id > open) { this.shell.toast(`Reach course ${c.id} in a race to open it.`); return; }
            if (this.mode !== 'course' || c.id !== this.S.c || this.S.state === 'done') this.practice(c.id);
          },
        };
      })],
    });
  }

  // The hint for a game of skill: a look at what's coming. The screen travels down to
  // the cup and back while the clock waits.
  lookAhead() {
    const S = this.S;
    if (this.dead || this.looking || S.state === 'done' || this.over) return;
    this.looking = -1;
    this.loop.hold('look');
    this.banner.hide();
    const v = this.view, from = this.cam, to = Math.max(this.c.top, this.c.bottom - v.H / v.scale);
    const span = Math.abs(to - from), time = clamp(span / 520, 0.8, 4.5) * 2 + 0.6;
    if (span < 40) { this.looking = 0; this.shell.toast('The cup is just ahead.'); this.showBanner(); return; }
    let t0 = 0;
    const ease = p => p * p * (3 - 2 * p);
    const frame = t => {
      if (this.dead) return;
      if (!t0) t0 = t;
      const p = Math.min(1, (t - t0) / 1000 / time);
      const there = clamp(p / 0.46, 0, 1), back = clamp((p - 0.54) / 0.46, 0, 1);
      this.cam = from + (to - from) * (ease(there) - ease(back));
      this.paint(0);
      if (p < 1 && !document.querySelector('.scrim')) this.looking = requestAnimationFrame(frame);
      else { this.looking = 0; this.cam = from; this.paint(0); this.showBanner(); }
    };
    this.looking = requestAnimationFrame(frame);
  }

  // ----- menu -----

  setSteer(which) {
    this.want = which;
    store.set(`opt:${ID}:steer`, which);
    if (this.asked) {
      const mode = this.input.use(which);
      if (which === 'tilt' && mode !== 'tilt') this.asked = false;      // ask the phone again at the next tap
    }
  }
  setSense(id) { this.sense = id; store.set(`opt:${ID}:sense`, id); this.input.fullAt = SENSE[id]; }

  menu() {
    this.loop.hold('asked');
    return [
      { label: 'Steer', seg: [
        { label: 'Tilt', checked: () => this.want === 'tilt', onTap: () => this.setSteer('tilt') },
        { label: 'Drag', checked: () => this.want === 'touch', onTap: () => this.setSteer('touch') },
      ] },
      { label: 'How far to tilt', seg: [
        { label: 'A little', checked: () => this.sense === 'less', onTap: () => this.setSense('less') },
        { label: 'Some', checked: () => this.sense === 'normal', onTap: () => this.setSense('normal') },
        { label: 'A lot', checked: () => this.sense === 'more', onTap: () => this.setSense('more') },
      ] },
      { label: this.mode === 'race' ? 'New race' : 'Restart course', onTap: () => this.askRestart() },
      { label: 'Courses', hint: `${tally().done} of ${COURSES.length} finished`, onTap: () => this.pickCourse() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.dialog({ title: 'Marble run', text: this.rules, actions: [{ label: 'Close', primary: true }] }) },
      { label: 'Strategy', hint: guideHint(ID), onTap: () => this.shell.guide(ID) },
    ];
  }

  showStats() {
    const t = tally();
    let falls = 0, tries = 0;
    const rows = COURSES.map(c => {
      const s = stats.get(keyOf(c.id));
      falls += s.falls || 0; tries += s.played;
      return [`${c.id}. ${c.name}`, s.bestTime == null ? '–' : fmtClock(s.bestTime) + (s.brass ? ' · brass' : '')];
    });
    this.shell.dialog({
      title: 'Statistics',
      groups: [
        { name: 'Race', rows: [['Races', fmtNum(stats.get(RACE).played)], ['Finished', fmtNum(stats.get(RACE).won)], ['Most courses cleared', `${stats.get(RACE).cleared || 0} of ${COURSES.length}`],
          ['Most time left', stats.get(RACE).bestScore == null ? '–' : fmtClock(stats.get(RACE).bestScore)]] },
        { name: 'Courses', rows: [['Finished', `${t.done} of ${COURSES.length}`], ['Brass times beaten', `${t.brass} of ${COURSES.length}`], ['Tries', fmtNum(tries)]] },
        { name: 'Best times', rows },
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'n' || k === 'r') this.askRestart();
    else if (k === 'h') this.lookAhead();
    else if ((k === ' ' || k === 'enter') && this.loop.held) { e.preventDefault(); this.go(); }
  }
}
