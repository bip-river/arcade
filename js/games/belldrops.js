// Bell drops, the first music toy (the Music toys family; Jack's pick, 2026-12-11). Lay
// bell bars across the room; marbles fall from the spout on the beat and ring every bar
// they hit. A shorter bar rings higher, as a real one does. The player builds the machine,
// and the marbles play it: a little different each time round.
//
// Jack's picks for the family (2026-12-11): no win and no score, only gentle ideas to try
// ("make a lullaby"); a band that follows, with a switch, on at first (his conductor rule:
// the player leads, the band covers); every note fits the mood; the last machine is kept as
// it was left, and favorites are kept with Keep; the toy has its own instrument (a struck
// bell bar, made here); a few moods, switched at any time. His sketch settings: Wistful, 72
// beats a minute, hits landing on the beat.
//
// His picks for refining it (options page, 2026-12-11): bars colored by their note, marbles
// that paint as they fall, up to three spouts each on its own beat, springs and funnels to
// lay beside the bells, about fifteen ideas, a touch floatier fall (550). His worry about
// paint that stays: it could get busy. So the paint fades slowly instead (about half gone in
// half a minute), showing the last minute or so of the piece; Wipe the paint clears it.
//
// The rules (geometry, physics, notes, ideas) come first, with nothing that touches the
// screen, so Node can test them; the sound and the screen are at the end.

import { el, clamp } from '../core/util.js';
import { store } from '../core/store.js';
import { sound } from '../core/sound.js';
import { haptics } from '../core/haptics.js';
import { modes, knock, harp } from '../core/instruments.js';
import { guideHint } from '../guides/index.js';

// ---- the room: 400 wide, as tall as the screen allows; y counts down from the top ----
export const W = 400, TOP = 34, DEGREES = 10, BARS_MAX = 24, BALLS_MAX = 24;
// The room fits the screen: W across, and as tall as the screen allows under the piece row
// (Jack, 2026-12-11: no pan or zoom). ROOM.h is set each time the screen is measured.
export const ROOM = { w: W, h: 760 };
// The feel of the basics, in one place so they can be tuned (the options page sets them
// live). These are Jack's picks from the basics page (2026-12-11): bars snap level when
// close, move and retune by dragging, leave by being dragged out (a tap plays them), the
// same marble path every time, marbles meet a bar's surface, struck bars shiver.
//   g, bounce, r      fall speed, bounce off a bell, marble size
//   jitter            how far each marble's drop wanders: 0 the same path every time
//   every             the first spout drops every this many beats
//   lay               'end': a drag lays a bar from where it starts; 'middle': from its middle out
//   angle             'free', 'flat' (snaps level when near) or 'steps' (every 15 degrees)
//   edit              'none': touching a bar lays a new one; 'move': drag a bar to move it, an end to turn or retune it
//   remove            'tap': a tap takes a piece away; 'drag': drag it to the room's edge; 'trash': drop it on
//                     the trash can that shows while a piece is carried; 'select': a tap picks it and shows ✕
//   thick, contact    bar thickness; 'line' marbles touch the bar's middle line, 'surface' its edge
//   hit               'glow', 'wobble' (the bar shivers), 'ripple' (a ring spreads where it was struck)
//   ring, bright, room, band, dyn   bell ring length and brightness (x today), room echo, band level, soft-hit range
//   stop              'finish': marbles in the air finish when stopped; 'clear': they vanish
// Trials for a novice (options page, 2026-12-11; Jack: the novice is an adult who isn't a
// musician, and what's missing is something to do once it plays, and variety):
//   tapDrop           'off'; 'tap': a tap on the open room drops a marble from there; 'pour': and a
//                     finger held still pours one every half beat (follow it to pour along a line)
//   song              0 off; else the music moves through four chords, this many bars (of four beats) to each
//   tint              with song: the room's color follows the chord
//   build             the band builds: bass, then chords, then a soft beat, a short rest, and round again
//   path              new players start with Bell alone; steps unlock the other pieces
//   locked            with path: pieces not yet unlocked 'hide' from the row, or show 'dim' with a lock
//   puzzles           Machines and the menu offer the puzzles
//   pathStart         a new player starts in an 'empty' room or on the first 'machine'
export const TUNE = {
  g: 550, bounce: 0.55, r: 5.5, jitter: 0, every: 1, lay: 'end', angle: 'flat', edit: 'move', remove: 'trash',
  thick: 8, contact: 'surface', hit: 'wobble', instBy: 'bar', spread: true, ring: 1, bright: 1, room: 0.26, band: 1, dyn: 1, stop: 'finish',
  tapDrop: 'off', song: 0, tint: true, build: false, path: false, locked: 'hide', puzzles: false, pathStart: 'empty',
};
export const TODAY = { ...TUNE };
const contact = () => TUNE.r + (TUNE.contact === 'surface' ? TUNE.thick / 2 - 0.5 : 0);
// A bar's slant, snapped as TUNE.angle says.
export function snapAngle(a) {
  if (TUNE.angle === 'steps') return Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
  if (TUNE.angle === 'flat') { const f = Math.round(a / Math.PI) * Math.PI; if (Math.abs(a - f) < 0.07) return f; }
  return a;
}
export const MOODS = {
  bright: { name: 'Bright', scale: [0, 2, 4, 7, 9] },
  wistful: { name: 'Wistful', scale: [0, 3, 5, 7, 10] },
  celtic: { name: 'Celtic', scale: [0, 2, 5, 7, 9] },
};
export const MOOD_IDS = Object.keys(MOODS);
export const SPEEDS = { slow: { name: 'Slow', bpm: 56 }, walk: { name: 'Walk', bpm: 72 }, lively: { name: 'Lively', bpm: 96 } };
export const SPEED_IDS = Object.keys(SPEEDS);

// Step `i` of a mood's five-note scale, carrying on into the octaves, from D4.
export function pitchOf(i, mood, base = 62) {
  const s = MOODS[mood].scale, n = s.length, o = Math.floor(i / n);
  return base + 12 * o + s[((i % n) + n) % n];
}
// A song for each mood (TUNE.song): four chords, each a shift from D and the five-note scale
// on it, so every bell still fits and the band moves with it. Bright: I IV vi V; Wistful:
// i VI iv VII; Celtic: I VII IV V.
export const SONGS = {
  bright: [[0, 'bright'], [5, 'bright'], [-3, 'wistful'], [-5, 'bright']],
  wistful: [[0, 'wistful'], [-4, 'bright'], [5, 'wistful'], [-2, 'bright']],
  celtic: [[0, 'celtic'], [-2, 'celtic'], [5, 'celtic'], [-5, 'celtic']],
};
// Which of the four chords is sounding `beats` after Play, with `bars` bars to each.
export const chordAt = (beats, bars) => (bars > 0 ? ((Math.floor(beats / (4 * bars)) % 4) + 4) % 4 : 0);
// The band's shape over time (TUNE.build), by the beat since Play: bass alone, then chords,
// then a soft beat, then a short rest on chords alone, and round again.
export function buildAt(beat) {
  const p = ((beat % 72) + 72) % 72;
  return { bass: p < 64, pad: p >= 16, beat: p >= 32 && p < 64 };
}
// What can be laid: bell bars ring; a spring throws a marble back up without a note; a
// funnel (laid by a tap) gathers marbles and lets them out straight down, without a note.
export const KINDS = ['bell', 'spring', 'funnel', 'round', 'block', 'seesaw', 'cup'];
export const KIND_NAMES = { bell: 'Bell', spring: 'Spring', funnel: 'Funnel', round: 'Round bell', block: 'Wood block', seesaw: 'Seesaw', cup: 'Cup' };
// More pieces (Jack asked what else would be a quality, fun addition; his picks 2026-12-11:
// seesaw, cup and wood block; the round bell "maybe later", so it's built but not offered).
//   round   a round bell: rings, and throws the marble off; bigger is lower (laid by a drag out from its middle)
//   block   a wood block: a dry knock, no note, for rhythm
//   seesaw  each new marble tips it the other way, so marbles go left, then right, in turn
//   cup     holds marbles and lets them all go on the first beat of every four
export const EXTRA = new Set(['seesaw', 'cup', 'block']);
// Instruments (Jack, 2026-12-11: "new pieces that are different instruments ... even a novice
// should be able to make a beautiful sounding masterpiece"; his picks: marimba, harp and glass,
// each bar its own instrument, each in its own range). Each lives in its own
// range (reg, in semitones from the bells) when TUNE.spread is on, so any mix layers: low
// wood under the bells, glass above them. Every note still comes from the mood's scale.
export const INSTS = {
  bell: { name: 'Bell', reg: 0 },
  marimba: { name: 'Marimba', reg: -12 },
  harp: { name: 'Harp', reg: 0 },
  glass: { name: 'Glass', reg: 12 },
};
export const INST_IDS = Object.keys(INSTS);
export const EXTRA_INST = new Set(['marimba', 'harp', 'glass']);
export const regOf = inst => (TUNE.spread ? (INSTS[inst] || INSTS.bell).reg : 0);
export function instSound(inst, f, vel, dur, rate) {
  let out;
  if (inst === 'marimba') {
    const k = Math.pow(220 / f, 0.3);
    out = modes(f, vel, dur, rate, [[1, 1, 0.55 * k], [3.93, 0.22 * Math.min(1, 700 / f), 0.11 * k], [9.2, 0.04, 0.035]]);
    knock(out, vel * 0.06, 1400, 4, rate, Math.random);
  } else if (inst === 'harp') out = harp(f, vel, dur, rate);
  else if (inst === 'glass') out = modes(f, vel * 0.8, dur, rate, [[1, 1, 1.9, 0.1], [2.0, 0.07, 0.9], [3.0, 0.025, 0.4]], { beat: 0.6 });
  else return null;
  const fade = Math.min(out.length, Math.floor(0.12 * rate));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
export const BASE_KINDS = ['bell', 'spring', 'funnel'];
const TAP_KINDS = new Set(['funnel', 'seesaw', 'cup']);
const CENTERED = new Set(['funnel', 'round', 'seesaw', 'cup']);
export const roundR = d => 26 - 2 * d;                 // note 0 the biggest
export const roundAt = (x, y, d = 5) => ({ kind: 'round', x1: x, y1: y, x2: x + roundR(d), y2: y, d });
export const BLOCK_LEN = 40;
export function blockLaid(x1, y1, x2, y2) {
  const a = snapAngle(Math.atan2(y2 - y1, x2 - x1));
  return { kind: 'block', x1, y1, x2: x1 + Math.cos(a) * BLOCK_LEN, y2: y1 + Math.sin(a) * BLOCK_LEN, d: 0 };
}
export const seesawAt = (x, y) => ({ kind: 'seesaw', x1: x, y1: y, x2: x, y2: y, d: 0 });
export const cupAt = (x, y) => ({ kind: 'cup', x1: x, y1: y, x2: x, y2: y, d: 0 });
export const SEESAW_HALF = 36, SEESAW_TILT = 0.36, CUP_W = 32, CUP_H = 22;
export function seesawPlank(b) {
  const a = b.d ? SEESAW_TILT : -SEESAW_TILT, dx = Math.cos(a) * SEESAW_HALF, dy = Math.sin(a) * SEESAW_HALF;
  return { x1: b.x1 - dx, y1: b.y1 - dy, x2: b.x1 + dx, y2: b.y1 + dy };
}
export function cupWalls(b, open) {
  const x = b.x1, y = b.y1, h = CUP_W / 2;
  const w = [{ x1: x - h, y1: y - CUP_H, x2: x - h, y2: y }, { x1: x + h, y1: y - CUP_H, x2: x + h, y2: y }];
  if (!open) w.push({ x1: x - h, y1: y, x2: x + h, y2: y });
  return w;
}
const SPRING = 0.95, WALL = 0.2;
export const SPRING_MIN = 24, SPRING_MAX = 140;
// The funnel's two walls, around its spout at (x, y): 16 apart at the foot, a marble is 11.
export const funnelWalls = (x, y) => [{ x1: x - 34, y1: y - 26, x2: x - 8, y2: y }, { x1: x + 34, y1: y - 26, x2: x + 8, y2: y }];
const segsOf = (bar, open) => (bar.kind === 'funnel' ? funnelWalls(bar.x1, bar.y1) : bar.kind === 'seesaw' ? [seesawPlank(bar)] : bar.kind === 'cup' ? cupWalls(bar, open) : bar.kind === 'round' ? [] : [bar]);
// A spring laid by a drag: any length from SPRING_MIN to SPRING_MAX.
export function sprung(x1, y1, x2, y2) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = clamp(Math.hypot(x2 - x1, y2 - y1), SPRING_MIN, SPRING_MAX);
  return { kind: 'spring', x1, y1, x2: x1 + Math.cos(a) * L, y2: y1 + Math.sin(a) * L, d: 0 };
}
export const funnelAt = (x, y) => ({ kind: 'funnel', x1: x, y1: y, x2: x, y2: y, d: 0 });
// Up to three spouts, each on its own beat: every beat; every second beat, on the offbeat;
// every third beat, a sixteenth late. The first is on at first; the others wait, dimmed,
// until a tap turns them on.
export const SPOUTS = [{ every: 1, off: 0 }, { every: 2, off: 0.5 }, { every: 3, off: 0.25 }];
export const spoutsFor = x => [[x, true], [x > 160 ? 100 : 290, false], [x < 240 ? 330 : 140, false]];
// A bar's length by its note: 0 the lowest and longest, 9 the highest and shortest.
export const barLen = d => 170 - d * 13;
export const degreeFor = len => clamp(Math.round((170 - len) / 13), 0, DEGREES - 1);
// A bar from its middle, slant (radians) and note.
export function mkBar(cx, cy, ang, d) {
  const h = barLen(d) / 2, dx = Math.cos(ang) * h, dy = Math.sin(ang) * h;
  return { kind: 'bell', x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, d };
}
// A bar laid by a drag from (x1, y1) toward (x2, y2): its length snaps to the nearest note.
export function laid(x1, y1, x2, y2, middle = false) {
  const span = Math.hypot(x2 - x1, y2 - y1) * (middle ? 2 : 1), d = degreeFor(span), a = snapAngle(Math.atan2(y2 - y1, x2 - x1)), L = barLen(d);
  if (middle) { const hx = Math.cos(a) * L / 2, hy = Math.sin(a) * L / 2; return { kind: 'bell', x1: x1 - hx, y1: y1 - hy, x2: x1 + hx, y2: y1 + hy, d }; }
  return { kind: 'bell', x1, y1, x2: x1 + Math.cos(a) * L, y2: y1 + Math.sin(a) * L, d };
}
// The nearest point of a bar to (x, y), and how far it is.
export function near(b, x, y) {
  const vx = b.x2 - b.x1, vy = b.y2 - b.y1, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((x - b.x1) * vx + (y - b.y1) * vy) / l2, 0, 1), qx = b.x1 + t * vx, qy = b.y1 + t * vy;
  return { d: Math.hypot(x - qx, y - qy), qx, qy };
}

// One frame of the marbles, in steps of at most 1/480 s whatever the frame rate (so a marble
// takes the same path on every phone): they fall, bounce off the bars and leave the room. `hit(bar, ball,
// strength)` is told of each ring: strength 0 to 1, by how hard the marble struck. A marble
// sliding along a bar doesn't ring it again, nor one that struck it a moment ago.
// Springs and funnels are told of too (hit is called for every piece); only a bell's
// strike goes in the marble's tune (ball.seq). A marble that has rested on a flat bar for a
// minute is let go, so none sits there for ever.
export function step(world, dt, H, hit, clock = 0) {
  const n = Math.max(1, Math.ceil(Math.min(dt, 0.05) * 480 - 1e-6)), h = Math.min(dt, 0.05) / n, segs = world.bars.map(b => segsOf(b, world.cupOpen)), C0 = contact();
  for (let s = 0; s < n; s++) for (const b of world.balls) {
    b.vy += TUNE.g * h; b.x += b.vx * h; b.y += b.vy * h;
    world.bars.forEach((bar, i) => {
      // a funnel's throat squares the marble up: it leaves straight down, under the middle
      if (bar.kind === 'funnel' && Math.abs(b.x - bar.x1) < 12 && b.y > bar.y1 - 14 && b.y < bar.y1 + 6) {
        b.vx *= 0.7; b.x += (bar.x1 - b.x) * 0.25; b.funneled = true;
      }
      if (bar.kind === 'cup' && Math.abs(b.x - bar.x1) < CUP_W / 2 && b.y > bar.y1 - CUP_H && b.y < bar.y1 + 2) b.cupped = true;
      if (bar.kind === 'round') {             // a round bell: rings, and throws the marble off
        const rr = Math.hypot(bar.x2 - bar.x1, bar.y2 - bar.y1) + TUNE.r, dx = b.x - bar.x1, dy = b.y - bar.y1, d = Math.hypot(dx, dy);
        if (d < rr && d > 0) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + TUNE.bounce) * vn * nx; b.vy -= (1 + TUNE.bounce) * vn * ny;
            const out = b.vx * nx + b.vy * ny; if (out < 230) { b.vx += (230 - out) * nx; b.vy += (230 - out) * ny; }
            const last = b.hit[i] ?? -1;
            if (-vn > 30 && clock - last > 0.12) { b.hit[i] = clock; b.seq.push(i); hit(i, b, clamp(-vn / 420, 0.25, 1)); }
          }
          b.x = bar.x1 + nx * rr; b.y = bar.y1 + ny * rr;
        }
        return;
      }
      const C = bar.kind === 'funnel' || bar.kind === 'cup' ? TUNE.r + 1.5 : C0;     // thin walls: the funnel's foot stays wide enough
      for (const seg of segs[i]) {
        const { d, qx, qy } = near(seg, b.x, b.y);
        if (d >= C || d === 0) continue;
        const nx = (b.x - qx) / d, ny = (b.y - qy) / d, vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const kind = bar.kind || 'bell', e = kind === 'spring' ? SPRING : kind === 'funnel' || kind === 'cup' ? WALL : kind === 'seesaw' ? 0.25 : TUNE.bounce;
          b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
          const last = b.hit[i] ?? -1;
          if (kind === 'seesaw' && last < 0) { bar.d = bar.d ? 0 : 1; b.tipped = true; }   // each new marble tips it the other way: left, right, left
          if (-vn > 45 && clock - last > 0.12) {
            b.hit[i] = clock;
            if (kind === 'bell') b.seq.push(i);
            else if (kind === 'spring') b.sprung = true;
            else if (kind === 'funnel') b.funneled = true;

            hit(i, b, clamp(-vn / 420, 0.18, 1));
          }
        }
        b.x = qx + nx * C; b.y = qy + ny * C;
      }
    });
  }
  for (const b of world.balls) b.age = (b.age || 0) + dt;
  world.balls = world.balls.filter(b => b.y < H + 30 && b.x > -30 && b.x < ROOM.w + 30 && b.age < 60);
}
export const drop = (x, rnd = Math.random) => ({ x: x + (rnd() - 0.5) * 2 * TUNE.jitter, y: TOP - 8, vx: (rnd() - 0.5) * 8 * TUNE.jitter, vy: 0, hit: {}, seq: [] });

// The band (Jack's conductor rule): it follows the bells. On each beat, if bells rang in the
// last two beats, a soft bass on the lowest of them; every other beat a soft chord on it.
// Silence when nothing rings: there is nothing to follow.
// With a song (shift given), the band plays the chord's own root instead.
export function bandAt(recent, beat, mood, shift = null) {
  if (!recent.length) return [];
  const root = shift == null ? Math.min(...recent) % 5 : 0, sh = shift || 0;
  const out = [{ part: 'bass', midi: pitchOf(root, mood, 38 + sh), vel: beat % 2 ? 0.28 : 0.4 }];
  if (beat % 2 === 0) out.push({ part: 'pad', midi: pitchOf(root, mood, 50 + sh), vel: 0.2 }, { part: 'pad', midi: pitchOf(root + 2, mood, 50 + sh), vel: 0.15 });
  return out;
}

// Gentle ideas to try (Jack's "b": prompts, never a score). Each is checked as bells ring:
//   log   the rings of the last 10 seconds, [{ bar, d, t }]; ball, the marble that just rang
//   play  { mood, speed, moved: the spout has been moved, bars }
export const IDEAS = [
  { text: 'Lay a bar under the spout and let a marble ring it.', met: ({ log }) => log.length > 0 },
  { text: 'Make one marble ring three different bells.', met: ({ ball }) => !!ball && new Set(ball.seq).size >= 3 },
  { text: 'Ring a high bell and a low bell together.', met: ({ log, now }) => { const r = log.filter(e => now - e.t < 2); return r.some(e => e.d >= 7) && r.some(e => e.d <= 2); } },
  { text: 'Make a falling tune: three bells in a row, each lower than the last.', met: ({ ball, bars }) => !!ball && falling(ball.seq.map(i => bars[i] && bars[i].d)) },
  { text: 'Drag the spout along the top to start a new path.', met: ({ moved, log }) => moved && log.length > 0 },
  { text: 'Make a lullaby: Slow speed, Bright mood, four bells.', met: ({ log, now, speed, mood }) => speed === 'slow' && mood === 'bright' && new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 4 },
  { text: 'Fill the room: six bells ringing.', met: ({ log, now }) => new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 6 },
  { text: 'Turn on a second spout: tap one of the dim ones on the rail.', met: ({ spouts, log }) => spouts.filter(s => s[1]).length >= 2 && log.length > 0 },
  { text: 'Lay a spring, and bounce a marble up into a bell.', met: ({ ball }) => !!ball && !!ball.sprung },
  { text: 'Tap to set a funnel, and drop its marbles onto a bell.', met: ({ ball }) => !!ball && !!ball.funneled },
  { text: 'Make a rising tune: three bells in a row, each higher than the last.', met: ({ ball, bars }) => !!ball && falling(ball.seq.map(i => bars[i] && -bars[i].d)) },
  { text: 'Ring the same bell four times in a row.', met: ({ log }) => log.length >= 4 && log.slice(-4).every(e => e.bar === log[log.length - 1].bar) },
  { text: 'Lay the longest bar and the shortest, and ring them both.', met: ({ log }) => log.some(e => e.d === 0) && log.some(e => e.d === DEGREES - 1) },
  { text: 'Make a jig: Celtic mood, Lively speed, five bells.', met: ({ log, now, speed, mood }) => speed === 'lively' && mood === 'celtic' && new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 5 },
  { text: 'Three spouts, one tune: turn on all three and ring eight bells.', met: ({ spouts, log, now }) => spouts.every(s => s[1]) && new Set(log.filter(e => now - e.t < 8).map(e => e.bar)).size >= 8 },
];
export function falling(ds) {
  let run = 1;
  for (let i = 1; i < ds.length; i++) { if (ds[i] != null && ds[i - 1] != null && ds[i] < ds[i - 1]) { if (++run >= 3) return true; } else run = 1; }
  return false;
}

// The path for a new player (TUNE.path): each step, once met, unlocks pieces. Bell is
// there from the start. Unlock keys: piece kinds, 'inst' (Marimba, Harp, Glass), 'spout2', 'spout3'.
const insts2 = ({ ball, bars }) => !!ball && new Set(ball.seq.map(i => bars[i] && (bars[i].inst || 'bell'))).size >= 2;
export const PATH = [
  { id: 'lay', text: 'Drag under the spout to lay a bell. Then tap Play.', met: ({ log }) => log.length > 0, unlock: [], say: '' },
  { id: 'three', text: 'Make one marble ring three different bells.', met: ({ ball }) => !!ball && new Set(ball.seq).size >= 3, unlock: ['inst'], say: 'New: Marimba, Harp and Glass. Pick one before you lay a bar.' },
  { id: 'mix', text: 'Make one marble ring two different instruments.', met: insts2, unlock: ['spring'], say: 'New piece: Spring. It throws marbles back up.' },
  { id: 'spring', text: 'Lay a spring, and bounce a marble up into a bell.', met: ({ ball }) => !!ball && !!ball.sprung, unlock: ['spout2'], say: 'New: a second spout. It’s the dim one on the rail.' },
  { id: 'spout2', text: 'Tap the dim spout on the rail to turn it on.', met: ({ spouts, log }) => spouts.filter(s => s[1]).length >= 2 && log.length > 0, unlock: ['funnel'], say: 'New piece: Funnel. It gathers marbles and drops them straight.' },
  { id: 'funnel', text: 'Tap to set a funnel, and drop its marbles onto a bell.', met: ({ ball }) => !!ball && !!ball.funneled && ball.seq.length > 0, unlock: ['seesaw'], say: 'New piece: Seesaw. It sends marbles left, then right.' },
  { id: 'seesaw', text: 'Set a seesaw under a spout, with a bell on each side.', met: ({ ball }) => !!ball && !!ball.tipped && ball.seq.length > 0, unlock: ['cup'], say: 'New piece: Cup. It holds marbles and lets them go together.' },
  { id: 'cup', text: 'Set a cup under a spout, and let it pour onto a bell.', met: ({ ball }) => !!ball && !!ball.cupped && ball.seq.length > 0, unlock: ['block', 'spout3'], say: 'New: Wood block and a third spout. Every piece is yours now.' },
];
export const unlockedBy = n => new Set(PATH.slice(0, n).flatMap(p => p.unlock));

// Puzzles (TUNE.puzzles): a room of pieces that stay put, a piece or two to lay, and a goal.
// Gold bells are the goal's. Each was checked in Node: unsolved as set, solved by the
// piece given (tests/belldrops.test.mjs). Goals: 'ring' a gold bell; 'both' gold bells by one
// marble, in order; 'cup' a marble into the cup; 'fall' one marble rings four bells, each lower.
export const PUZZLES = [
  { id: 'reach', name: 'Reach the gold bell', text: 'Lay one bell so the marbles reach the gold bell.', spout: 110, give: { bell: 1 }, goal: 'ring',
    bars: [[300, 320, -0.2, 4]], gold: [0], solution: [[140, 160, 0.3, 3]] },
  { id: 'both', name: 'Both gold bells', text: 'Lay one bell so one marble rings both gold bells.', spout: 170, give: { bell: 1 }, goal: 'both',
    bars: [[170, 110, 0.3, 6], [85, 340, 0.2, 2]], gold: [0, 1], solution: [[260, 220, -0.3, 5]] },
  { id: 'cup', name: 'Into the cup', text: 'Lay bells to land a marble in the cup.', spout: 120, give: { bell: 2 }, goal: 'cup',
    bars: [{ kind: 'cup', x: 300, y: 390 }], gold: [], solution: [[120, 140, 0.3, 3]] },
  { id: 'fall', name: 'A falling tune', text: 'Lay one bell so one marble rings four bells, each lower than the last.', spout: 150, give: { bell: 1 }, goal: 'fall',
    bars: [[150, 90, 0.3, 8], [100, 290, 0.25, 3], [200, 390, 0.2, 0]], gold: [], solution: [[180, 140, -0.3, 7]] },
  { id: 'bounce', name: 'Bounce up', text: 'Lay a spring so the marbles bounce up to the gold bell.', spout: 300, give: { spring: 1 }, goal: 'ring',
    bars: [[90, 120, 0.15, 6]], gold: [0], solution: [{ kind: 'spring', x1: 250, y1: 155, x2: 310, y2: 125 }] },
];
// A puzzle's pieces, as bars (its own, then any extra given, such as a solution).
export const puzzleBars = (P, extra = []) => [...P.bars, ...extra].map(a => (Array.isArray(a) ? mkBar(...a)
  : a.kind === 'cup' ? cupAt(a.x, a.y) : a.kind === 'spring' ? sprung(a.x1, a.y1, a.x2, a.y2) : a));
// Is the puzzle's goal met? `ball` just rang bar `i` (or, for 'cup', just landed in the cup).
export function puzzleMet(P, bars, ball) {
  if (!ball) return false;
  if (P.goal === 'ring') return P.gold.some(g => ball.seq.includes(g));
  if (P.goal === 'both') { const a = ball.seq.indexOf(P.gold[0]); return a >= 0 && ball.seq.indexOf(P.gold[1], a + 1) > a; }
  if (P.goal === 'cup') return !!ball.cupped;
  if (P.goal === 'fall') {
    const ds = ball.seq.map(i => bars[i] && bars[i].d).filter((d, k, a) => d != null && (k === 0 || d !== a[k - 1]));
    let run = 1;
    for (let k = 1; k < ds.length; k++) { if (ds[k] < ds[k - 1]) { if (++run >= 4) return true; } else run = 1; }
    return false;
  }
  return false;
}

// Machines to start from.
export const MACHINES = [
  { name: 'First cascade', mood: 'wistful', speed: 'walk', spout: 200,
    bars: [[205, 82, 0.3, 7], [265, 142, -0.35, 5], [190, 197, 0.3, 3], [270, 247, -0.3, 1], [110, 152, -0.2, 8]] },
  { name: 'Zigzag', mood: 'celtic', speed: 'walk', spout: 200,
    bars: [[228, 110, 0.35, 9], [170, 190, -0.35, 7], [230, 270, 0.35, 5], [168, 350, -0.35, 3], [232, 430, 0.35, 1]] },
  { name: 'Wide steps', mood: 'bright', speed: 'slow', spout: 200,
    bars: [[200, 110, 0.1, 9], [125, 200, -0.3, 6], [280, 200, 0.3, 6], [90, 300, -0.2, 3], [312, 300, 0.2, 3], [200, 395, 0, 0]] },
];
export const machineBars = m => m.bars.map(a => mkBar(...a));


// A machine as saved (the one on screen, and each kept one). Version 2 adds each piece's kind
// (0 bell, 1 spring, 2 funnel) and the three spouts, [x, on]; version 1 saves still open.
// `spouts` may be a number: the one spout of a version 1 machine.
export function machine(bars, spouts, mood, speed, name = '') {
  const sp = typeof spouts === 'number' ? spoutsFor(spouts) : spouts;
  return {
    v: 2,
    bars: bars.map(b => [b.x1, b.y1, b.x2, b.y2, b.d].map(n => Math.round(n * 10) / 10).concat(Math.max(0, KINDS.indexOf(b.kind || 'bell')), Math.max(0, INST_IDS.indexOf(b.inst || 'bell')))),
    spouts: sp.map(([x, on]) => [Math.round(x), !!on]), mood, speed, name,
  };
}
const goodBar = b => Array.isArray(b) && b.length >= 5 && b.length <= 7 && b.every(Number.isFinite);
export const validMachine = m => !!m && (m.v === 1 || m.v === 2) && Array.isArray(m.bars) && m.bars.every(goodBar) && !!MOODS[m.mood] && !!SPEEDS[m.speed]
  && (m.v === 1 ? Number.isFinite(m.spout) : Array.isArray(m.spouts) && m.spouts.length === 3 && m.spouts.every(s => Array.isArray(s) && Number.isFinite(s[0])));
export const barsOf = m => m.bars.map(([x1, y1, x2, y2, d, k = 0, n = 0]) => ({ kind: KINDS[clamp(Math.round(k), 0, KINDS.length - 1)], inst: INST_IDS[clamp(Math.round(n), 0, INST_IDS.length - 1)], x1, y1, x2, y2, d: clamp(Math.round(d), 0, DEGREES - 1) }));
export const spoutsOf = m => (m.v === 1 ? spoutsFor(m.spout) : m.spouts.map(([x, on]) => [clamp(x, 14, ROOM.w - 14), !!on]));
const same = (a, b) => JSON.stringify(a.bars) === JSON.stringify(b.bars) && a.mood === b.mood;

// ---- the sound: the toy's own instrument ------------------------------------------
// A bell bar struck by a marble: a round main tone that shimmers a little, a high partial
// that fades fast, and the marble's small tick. Worked out once per note. The band is a
// soft pad and a round bass made here. All of it goes through one gain and a small room,
// into the app's mixer (sound.toyOut()).
export function bellBar(f, vel, dur, rate, ring = 1, bright = 1) {
  const k = Math.pow(440 / f, 0.35) * ring;
  const out = modes(f, vel, dur, rate, [[1, 1, 2.4 * k, 0.15], [2.76, 0.22 * bright * Math.min(1, 900 / f), 0.5 * k], [5.4, 0.06 * bright, 0.18 * ring]], { beat: 0.35 });
  knock(out, vel * 0.05, 2600, 3, rate, Math.random);
  const fade = Math.min(out.length, Math.floor(0.12 * rate));          // the last of the ring eases out: no click
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
class Voices {
  constructor(ac, out) {
    this.ac = ac;
    this.bus = ac.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    const n = Math.floor(ac.sampleRate * 2.8), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 11 + c; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.pow(1 - i / n, 2.6); } }
    this.room = ac.createConvolver(); this.room.buffer = ir;
    this.wet = ac.createGain(); this.wet.gain.value = 0.26;
    this.wet.connect(this.room); this.room.connect(this.bus);
    this.notes = new Map();
  }
  buffer(midi, inst = 'bell') {
    const key = `${inst}:${midi}:${TUNE.ring}:${TUNE.bright}`;
    let b = this.notes.get(key);
    if (!b) {
      if (this.notes.size > 90) this.notes.clear();
      const rate = this.ac.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
      const data = instSound(inst, f, 0.7, 3.4 * Math.max(1, TUNE.ring), rate) || bellBar(f, 0.7, 3.4 * Math.max(1, TUNE.ring), rate, TUNE.ring, TUNE.bright);
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data);
      this.notes.set(key, b);
    }
    return b;
  }
  out(pan, send) {
    let head = this.ac.createGain();
    const first = head;
    if (this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = pan; head.connect(p); head = p; }
    head.connect(this.bus);
    const s = this.ac.createGain(); s.gain.value = send; head.connect(s); s.connect(this.wet);
    return first;
  }
  ring(midi, t, vel, pan = 0, inst = 'bell') {
    this.wet.gain.value = TUNE.room;
    vel = Math.pow(vel, TUNE.dyn);
    const src = this.ac.createBufferSource(); src.buffer = this.buffer(midi, inst);
    const g = this.out(pan, inst === 'marimba' ? 0.45 : 0.75); g.gain.value = vel * 1.5 * (INST_GAIN[inst] || 1);
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  // A wood block: a short, dry knock with no clear note (two sizes: pitch 1 and lower).
  knock(t, vel, pan = 0, pitch = 1) {
    const key = 'knock' + pitch;
    let b = this.notes.get(key);
    if (!b) {
      const rate = this.ac.sampleRate, data = modes(1050 * pitch, 0.8, 0.3, rate, [[1, 1, 0.045], [2.62, 0.45, 0.022], [4.4, 0.2, 0.012]]);
      knock(data, 0.12, 3200, 2, rate, Math.random);
      const fade = Math.floor(0.03 * rate); for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
      b = this.ac.createBuffer(1, data.length, rate); b.getChannelData(0).set(data); this.notes.set(key, b);
    }
    const src = this.ac.createBufferSource(); src.buffer = b;
    const g = this.out(pan, 0.35); g.gain.value = Math.pow(vel, TUNE.dyn) * 1.2;
    src.connect(g); src.start(Math.max(t, this.ac.currentTime));
  }
  tone(part, midi, t, vel, hold) {
    const ac = this.ac, f = 440 * Math.pow(2, (midi - 69) / 12), pad = part === 'pad';
    t = Math.max(t, ac.currentTime);
    const a = pad ? 0.5 : 0.02, rel = pad ? 1.4 : 0.6, end = t + a + hold + rel * 4;
    const g = this.out(0, pad ? 1 : 0.3), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(8000, f * (pad ? 3 : 4)); lp.Q.value = 0.3; lp.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.3 * TUNE.band, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel);
    for (const [r, amp, type] of pad ? [[1, 0.55, 'triangle'], [1.004, 0.45, 'triangle'], [2, 0.1, 'sine']] : [[1, 1, 'sine'], [2, 0.22, 'sine']]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = f * r; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(end);
    }
  }
}

// Level against the bells: matched by loudness over the first 0.6 s of each note (glass
// measured about a third quieter; it sits an octave up, so it's raised a little less).
const INST_GAIN = { glass: 1.2 };
// Marble colors when each spout plays its own instrument.
const MARBLE = { bell: '#9fbcc4', marimba: '#c98a4a', harp: '#d9b45a', glass: '#7fd6e8' };

// ---- the screen ---------------------------------------------------------------------
const clock = () => performance.now() / 1000;
const SLOT_MAX = 4;          // at most this many bells to a sixteenth note; past that a ring is let go
const PAINT_K = 2, PAINT_H = 1100;   // the paint: two pixels to a room unit, this tall (rooms are rarely taller)
const FADE_EVERY = 4, FADE = 0.1;   // paint loses a tenth every 4 seconds: about half gone in 26 s
// A bell's color by its note: low notes warm, high notes cool, round the color wheel.
const hueOf = d => 20 + d * 30;

export default class BellDrops {
  constructor({ stage, shell }) {
    this.stage = stage; this.shell = shell; this.dead = false;
    this.wrap = el('div', { class: 'bd' });
    this.cv = el('canvas', { class: 'bd-cv', 'aria-label': 'The bell room. Drag to lay a bell bar; marbles fall from the spout and ring the bars they hit.' });
    this.idea = el('button', { class: 'bd-idea', type: 'button', hidden: true });
    this.idea.addEventListener('click', () => { if (!this.puz && !this.onPath() && !this.met) this.nextIdea(true); });
    // what a drag lays: a bell, a spring, or (by a tap) a funnel
    this.layKind = 'bell'; this.layInst = 'bell';
    this.spoutInst = ['bell', 'marimba', 'glass'];     // TUNE.instBy 'spout': each spout's instrument
    this.lay = el('div', { class: 'bd-lay', role: 'group', 'aria-label': 'What to lay' });
    this.makeLay();
    // a soft fade at the row's right edge says there are more pieces; it goes at the end
    const more = () => this.lay.classList.toggle('more', this.lay.scrollLeft + this.lay.clientWidth < this.lay.scrollWidth - 4);
    this.lay.addEventListener('scroll', more, { passive: true }); requestAnimationFrame(more);
    this.wrap.append(this.cv, this.lay, this.idea);
    // the paint the marbles leave, in room units, twice over for sharpness; it fades slowly
    this.paint = document.createElement('canvas'); this.paint.width = W * PAINT_K; this.paint.height = PAINT_H * PAINT_K;
    this.pc = this.paint.getContext('2d'); this.pc.scale(PAINT_K, PAINT_K); this.pc.lineCap = 'butt'; this.fadeAt = 0;
    stage.append(this.wrap);
    this.balls = []; this.hist = []; this.log = []; this.glow = new Map(); this.slots = new Map(); this.ripples = [];
    this.playing = false; this.moved = false;
    this.cv.addEventListener('pointerdown', e => this.down(e));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerup', e => this.up(e));
    this.cv.addEventListener('pointercancel', e => { this.fingers.delete(e.pointerId); this.cancelDrag(); this.draw(); });
    this.fingers = new Map();
    // the room keeps its touches; the piece row above it scrolls sideways, so it is left alone
    this.wrap.addEventListener('touchstart', e => { if (!e.target.closest('.bd-lay')) haptics.hold(e); }, { passive: false });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.stage);
    this.onHide = () => { if (document.hidden) this.stop(); };
    document.addEventListener('visibilitychange', this.onHide);
  }

  get rules() {
    return 'Bells: Drag anywhere to lay a bell bar. A shorter bar rings higher; you hear its note as you drag. Drag a bar to move it, or drag an end to turn it or change its note. Tap a bar to hear it. To take a piece away, drag it onto the trash can that shows at the foot of the room while you carry it.\nInstruments: Pick Marimba, Harp or Glass above the room before you lay a bar. Marimba sits low, glass high, so any mix sounds good together.\nMarbles: Tap Play and marbles fall from the spout on the beat. Each bar they strike rings, on the beat, and they paint as they fall.\nSpouts: Drag a spout along the top. Tap a dim spout to turn it on: the second drops every other beat, the third every third beat.\nMore pieces: Pick one above the room. Drag to lay a spring (throws marbles back up) or a wood block (a dry knock, no note). Tap to set a funnel (gathers marbles and drops them straight), a seesaw (sends marbles left, then right) or a cup (holds marbles and lets them go on the first beat of every four).\nBand: A quiet band follows the bells you ring. Turn it off in the menu.'
      + (TUNE.tapDrop === 'off' ? '' : `\nPlay along: While it plays, tap the open room to drop a marble right there${TUNE.tapDrop === 'pour' ? '. Hold a finger still to pour them, and move it to pour along a line' : ''}.`)
      + (TUNE.song > 0 ? '\nSong: The music moves through four chords as it plays, and every bell moves with it.' : '')
      + (TUNE.path ? '\nNew pieces: Bell comes first. Follow the card at the foot of the room, and each step brings a new piece.' : '')
      + (TUNE.puzzles ? '\nPuzzles: Machines and the menu have puzzles: lay a piece or two to reach a goal. The puzzle’s own pieces stay put.' : '')
      + '\n\nThere is nothing to win. Ideas at the foot of the room suggest things to try; tap one to see another. Keep saves a machine you like under a name you give it, and Machines opens it again, or one to start from.';
  }

  start() {
    this.shell.tools([
      { id: 'play', label: 'Play', primary: true, onTap: () => this.toggle() },
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'keep', label: 'Keep', onTap: () => this.keep() },
      { id: 'machines', label: 'Machines', onTap: () => this.machines() },
    ]);
    this.band = store.get('belldrops:band', true) !== false;
    this.ideasOn = store.get('belldrops:ideas', true) !== false;
    this.ideaAt = clamp(store.get('belldrops:idea', 0) | 0, 0, IDEAS.length);
    this.pathAt = clamp(store.get('belldrops:path', 0) | 0, 0, PATH.length);
    const saved = store.get('save:belldrops');
    this.open(validMachine(saved) ? saved : TUNE.path && TUNE.pathStart === 'empty' ? machine([], 200, 'wistful', 'walk') : this.starter(MACHINES[0]));
    this.showIdea();
    this.loop();
  }

  destroy() {
    this.dead = true;
    this.stop();
    this.save();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onHide);
    clearTimeout(this.ideaTimer);
    this.wrap.remove();
  }

  starter(m) { return machine(machineBars(m), m.spout, m.mood, m.speed, m.name); }
  open(m, puz = null) {
    this.sel = null; this.puz = puz;
    clearTimeout(this.ideaTimer); this.met = false; this.newKeys = null;
    this.bars = barsOf(m); this.spouts = spoutsOf(m); this.mood = m.mood; this.speed = m.speed; this.name = m.name || '';
    this.fit();
    this.balls = []; this.hist = []; this.glow.clear(); this.wipe();
    this.makeLay(); this.showIdea();
    this.refresh(); this.draw(); this.save();
  }
  // A new player (the options page's "Start as a new player"): the path from its first step.
  newPlayer() {
    this.pathAt = 0; store.set('belldrops:path', 0);
    this.ideaAt = 0; store.set('belldrops:idea', 0);
    this.stop();
    this.open(TUNE.path && TUNE.pathStart === 'empty' ? machine([], 200, 'wistful', 'walk') : this.starter(MACHINES[0]));
  }

  // ---- puzzles ----
  solved() { const s = store.get('belldrops:solved', []); return new Set(Array.isArray(s) ? s : []); }
  openPuzzle(i) {
    const P = PUZZLES[i];
    if (!P) return;
    if (!this.puz) this.save();                        // the player's own machine waits in its save
    this.stop();
    const bars = puzzleBars(P);
    this.open(machine(bars, P.spout, 'bright', 'walk', P.name), { i, locked: bars.length, done: false });
    this.layKind = Object.keys(P.give)[0]; this.layInst = 'bell'; this.makeLay();
    this.play();
  }
  // How many of each piece the player still has to lay in the puzzle.
  puzLeft() {
    const P = PUZZLES[this.puz.i], left = { ...P.give };
    for (const b of this.bars.slice(this.puz.locked)) if (left[b.kind] != null) left[b.kind]--;
    return left;
  }
  puzzleCheck(ball) {
    const p = this.puz;
    if (!p || p.done || !puzzleMet(PUZZLES[p.i], this.bars, ball)) return;
    p.done = true;
    const s = this.solved(); s.add(PUZZLES[p.i].id); store.set('belldrops:solved', [...s]);
    this.idea.hidden = false; this.idea.textContent = 'Solved!'; this.idea.classList.add('met');
    haptics.tick();
    this.ideaTimer = setTimeout(() => {
      if (this.dead || this.puz !== p) return;
      const next = p.i + 1 < PUZZLES.length ? p.i + 1 : -1;
      this.shell.dialog({
        title: 'Solved!', text: next >= 0 ? `Next: ${PUZZLES[next].name}.` : 'That’s every puzzle.',
        actions: [{ label: 'My machine', onTap: () => this.leavePuzzle() }, ...(next >= 0 ? [{ label: 'Next puzzle', primary: true, onTap: () => this.openPuzzle(next) }] : [{ label: 'Stay here', primary: true }])],
      });
    }, 1800);
  }
  leavePuzzle() {
    if (!this.puz) return;
    this.stop();                                       // while still in the puzzle, so its pieces aren't saved as the player's
    this.puz = null;
    const saved = store.get('save:belldrops');
    this.open(validMachine(saved) ? saved : this.starter(MACHINES[0]));
  }
  puzzles() {
    const done = this.solved();
    let close = null;
    close = this.shell.dialog({
      title: 'Puzzles', text: 'Lay a piece or two to reach the goal. The other pieces stay put.', center: true,
      buttons: [
        ...PUZZLES.map((P, i) => ({ label: `${done.has(P.id) ? '✓ ' : ''}${i + 1}. ${P.name}`, onTap: () => { close(); this.openPuzzle(i); } })),
        ...(this.puz ? [{ label: 'Back to my machine', onTap: () => { close(); this.leavePuzzle(); } }] : []),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }
  // A machine laid out in a bigger room (0.50.0 had pan and zoom) or on a taller screen is
  // brought into the room: first slid up as a whole (its shape, and so its sound, unchanged),
  // then, if still too tall or wide, drawn in toward the top left; each piece keeps its size.
  fit() {
    this.geo();
    const mid = b => [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    const low = Math.max(0, ...this.bars.map(b => Math.max(b.y1, b.y2))), high = Math.min(1e9, ...this.bars.map(b => Math.min(b.y1, b.y2)));
    const up = Math.min(low - (ROOM.h - 12), high - (TOP + 24));
    if (up > 0) for (const b of this.bars) { b.y1 -= up; b.y2 -= up; }
    let mx = 0, my = 0;
    for (const b of this.bars) { const [x, y] = mid(b); mx = Math.max(mx, x); my = Math.max(my, y); }
    const sx = mx > W - 20 ? (W - 20) / mx : 1, sy = my > ROOM.h - 20 ? (ROOM.h - 20 - TOP) / (my - TOP) : 1;
    if (sx < 1 || sy < 1) for (const b of this.bars) {
      const [x, y] = mid(b), dx = x * sx - x, dy = (y - TOP) * sy + TOP - y;
      b.x1 += dx; b.x2 += dx; b.y1 += dy; b.y2 += dy;
    }
    this.spouts = this.spouts.map(([x, on]) => [clamp(x, 14, W - 14), on]);
  }
  current() { return machine(this.bars, this.spouts, this.mood, this.speed, this.name); }
  showLay() { for (const b of this.lay.children) b.setAttribute('aria-pressed', String(b.dataset.k === this.layKind && (!b.dataset.i || b.dataset.i === this.layInst))); }
  // Pieces the player has: every one, or (TUNE.path) those the path has unlocked so far.
  has(key) { return !TUNE.path || key === 'bell' || unlockedBy(this.pathAt || 0).has(key); }
  spoutShown(i) { return i === 0 || (!this.puz && this.has('spout' + (i + 1))); }
  makeLay() {
    if (!this.lay) return;
    this.lay.textContent = '';
    const P = this.puz && PUZZLES[this.puz.i], left = P ? this.puzLeft() : null;
    let kinds = KINDS.filter(k => BASE_KINDS.includes(k) || EXTRA.has(k));
    let insts = TUNE.instBy === 'bar' ? INST_IDS.filter(i => i === 'bell' || EXTRA_INST.has(i)) : ['bell'];
    if (P) { kinds = kinds.filter(k => P.give[k] != null); insts = ['bell']; }
    const lockedK = new Set(P ? [] : kinds.filter(k => !this.has(k))), lockedI = !P && !this.has('inst');
    if (TUNE.locked === 'hide') { kinds = kinds.filter(k => !lockedK.has(k)); if (lockedI) insts = ['bell']; }
    if (!kinds.includes(this.layKind) || lockedK.has(this.layKind)) this.layKind = kinds[0] || 'bell';
    if (!insts.includes(this.layInst) || (lockedI && this.layInst !== 'bell')) this.layInst = 'bell';
    for (const k of kinds) {
      for (const inst of k === 'bell' ? insts : [null]) {
        const shut = inst ? inst !== 'bell' && lockedI : lockedK.has(k);
        let label = inst ? (insts.length > 1 ? INSTS[inst].name : 'Bell') : KIND_NAMES[k];
        if (left) label += ` ×${Math.max(0, left[k])}`;
        const b = el('button', { type: 'button', 'data-k': k, 'data-i': inst || '', class: shut ? 'shut' : this.newKeys && this.newKeys.includes(inst ? 'inst' : k) ? 'new' : null }, shut ? `🔒 ${label}` : label);
        b.addEventListener('click', () => {
          if (shut) { this.shell.toast('Unlocks as you go: follow the card at the foot of the room.'); return; }
          this.layKind = k; if (inst) { this.layInst = inst; this.ring(5, clock(), 0.5, W / 2, inst); }
          this.showLay(); if (TAP_KINDS.has(k)) this.shell.toast(`Tap where the ${KIND_NAMES[k].toLowerCase()} goes.`);
        });
        this.lay.append(b);
      }
    }
    this.showLay();
    const nb = this.lay.querySelector('.new');
    if (nb) nb.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  wipe() { this.pc.clearRect(0, 0, W, PAINT_H); }
  save() { if (!this.puz) store.set('save:belldrops', this.current()); }
  pause() { this.save(); }

  refresh() {
    if (this.puz) this.shell.status([['Puzzle', `${this.puz.i + 1} of ${PUZZLES.length}`], ['Speed', SPEEDS[this.speed].name], ['Bells', String(this.bars.filter(b => b.kind === 'bell').length)]]);
    else this.shell.status([['Mood', MOODS[this.mood].name], ['Speed', SPEEDS[this.speed].name], ['Bells', String(this.bars.filter(b => b.kind === 'bell').length)]]);
    this.shell.tool('play', { label: this.playing ? 'Stop' : 'Play' });
    this.shell.tool('undo', { disabled: !this.hist.length });
    const k = !this.puz && this.keptIndex() >= 0;
    this.shell.tool('keep', { label: k ? 'Unkeep' : 'Keep', disabled: !!this.puz || (!this.bars.length && !k) });
  }

  // ---- sound and time ----
  out() {
    const o = sound.toyOut();
    if (!o) return null;
    if (!this.v || this.v.ac !== o.ac) this.v = new Voices(o.ac, o.out);
    return o;
  }
  beat() { return 60 / SPEEDS[this.speed].bpm; }
  // Plays bell `d` at clock time `t` (this page's clock), turned into the audio's time.
  ring(d, t, vel, x, inst = 'bell') {
    const o = this.out();
    if (!o) return;
    this.v.ring(this.pitchAt(d, t) + regOf(inst), o.ac.currentTime + Math.max(0, t - clock()) + 0.005, vel, (x / W - 0.5) * 0.8, inst);
  }
  // The song's chord at clock time t (TUNE.song): 0, the mood's own, when off or stopped.
  chordNow(t) { return this.playing && TUNE.song > 0 && !this.puz ? chordAt((t - this.t0) / this.beat(), TUNE.song) : 0; }
  pitchAt(d, t) { const [sh, m] = SONGS[this.mood][this.chordNow(t)]; return pitchOf(d, m, 62 + sh); }
  // The instrument a strike plays: the bar's own, or (TUNE.instBy 'spout') the marble's spout's.
  instFor(bar, ball) { return TUNE.instBy === 'spout' ? (ball && ball.inst) || 'bell' : bar.kind === 'round' ? 'bell' : bar.inst || 'bell'; }
  knockAt(t, vel, x, pitch = 1) {
    const o = this.out();
    if (!o) return;
    this.v.knock(o.ac.currentTime + Math.max(0, t - clock()) + 0.005, vel, (x / W - 0.5) * 0.8, pitch);
  }
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    sound.unlock();
    if (!this.out() && !sound.volume) this.shell.toast('The volume is off. Turn it up in the menu.');
    this.playing = true; this.t0 = clock() + 0.1; this.nextBeat = this.t0; this.beatN = 0; this.timeDrops();
    this.slots.clear();     // the sixteenths count from the new start
    if (this.v) for (const [sh, m] of TUNE.song ? SONGS[this.mood] : [[0, this.mood]]) for (let d = 0; d < DEGREES; d++) this.v.buffer(pitchOf(d, m, 62 + sh));
    this.refresh();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (TUNE.stop === 'clear') this.balls = [];
    if (!this.dead) { this.refresh(); this.save(); }
  }
  // Each spout's next drop, from t0: its own beat, its own offset.
  timeDrops() { this.drops = SPOUTS.map(s => this.t0 + s.off * this.beat()); }
  // When a ring sounds: on the next sixteenth note (Jack's "hits on the beat"), at most
  // SLOT_MAX to a sixteenth. Null when that one is full.
  slot(now) {
    const s16 = this.beat() / 4, k = Math.ceil((now - this.t0) / s16 - 0.02), n = this.slots.get(k) || 0;
    if (n >= SLOT_MAX) return null;
    this.slots.set(k, n + 1);
    if (this.slots.size > 64) this.slots.delete(this.slots.keys().next().value);
    return this.t0 + k * s16;
  }

  loop() {
    if (this.dead) return;
    const now = clock(), dt = Math.min(0.05, now - (this.last || now));
    this.last = now;
    if (this.playing) {
      SPOUTS.forEach((sp, i) => {
        if (now < this.drops[i]) return;
        const [x, on] = this.spouts[i];
        if (on && this.balls.length < BALLS_MAX) { const b = drop(x); b.inst = this.spoutInst[i]; this.balls.push(b); }
        const every = (i === 0 ? TUNE.every : sp.every) * this.beat();
        this.drops[i] += every; if (this.drops[i] < now) this.drops[i] = now + every;
      });
      // the band, a little ahead of each beat
      if (now >= this.nextBeat - 0.1) {
        const t = this.nextBeat, recent = this.log.filter(e => t - e.t < this.beat() * 2).map(e => e.d), o = this.band ? this.out() : null;
        const ci = this.chordNow(t + 0.01), [sh, cm] = SONGS[this.mood][ci], song = TUNE.song > 0 && !this.puz;
        const shape = TUNE.build ? buildAt(this.beatN) : { bass: true, pad: true, beat: false };
        if (o) for (const b of bandAt(recent, this.beatN, song ? cm : this.mood, song ? sh : null)) {
          if (!shape[b.part]) continue;
          this.v.tone(b.part, b.midi, o.ac.currentTime + Math.max(0, t - now), b.vel, b.part === 'pad' ? this.beat() * 1.6 : 0.1);
        }
        // the soft beat (TUNE.build): a light tick on every beat, firmer on the second and fourth
        if (o && shape.beat && recent.length) this.knockAt(t, this.beatN % 2 ? 0.2 : 0.11, W / 2, 1.7);
        this.beatN++; this.nextBeat += this.beat(); if (this.nextBeat < now) this.nextBeat = now + this.beat();
      }
      if (this.balls.length) sound.toyOut();         // keeps the audio awake while marbles fall
    }
    // a finger held still pours marbles (TUNE.tapDrop 'pour'), one every half beat
    const D = this.drag;
    if (D && D.pour && !D.bar && now >= D.pour) { D.pouring = true; this.dropAt(D.x, D.y); D.pour = now + this.beat() / 2; }
    this.cupOpen = this.playing && ((now - this.t0) / this.beat() % 4 + 4) % 4 < 0.35;
    if (this.puz && PUZZLES[this.puz.i].goal === 'cup') for (const b of this.balls) if (b.cupped) this.puzzleCheck(b);
    // the room's color eases toward the chord's (TUNE.tint)
    const ci = TUNE.song && TUNE.tint ? this.chordNow(now) : 0;
    this.tints = (this.tints || [1, 0, 0, 0]).map((a, j) => clamp(a + (j === ci ? 1 : -1) * dt * 1.2, 0, 1));
    if (this.balls.length) { step(this, dt, ROOM.h, (i, ball, v) => this.struck(i, ball, v, now), now); this.daub(); }
    if (now - this.fadeAt > FADE_EVERY) { this.fadeAt = now; this.fadePaint(); }
    for (const [i, g] of this.glow) { const left = g - dt * 2.2; if (left <= 0) this.glow.delete(i); else this.glow.set(i, left); }
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
  struck(i, ball, vel, now) {
    const bar = this.bars[i];
    if (!bar) return;
    if (bar.kind === 'spring') { this.glow.set(i, 1); return; }
    if (bar.kind === 'funnel' || bar.kind === 'cup') return;
    if (bar.kind === 'block' || bar.kind === 'seesaw') {      // a dry knock on the beat, no note
      const t = this.playing ? this.slot(now) : now;
      if (t == null) return;
      this.knockAt(t, bar.kind === 'seesaw' ? vel * 0.35 : vel, bar.x1, bar.kind === 'seesaw' ? 0.55 : 1);
      setTimeout(() => { if (!this.dead) this.glow.set(i, 1); }, Math.max(0, (t - now) * 1000));
      return;
    }
    ball.hue = hueOf(bar.d);
    const t = this.playing ? this.slot(now) : now;
    if (t == null) return;
    this.ring(bar.d, t, vel, bar.kind === 'round' ? bar.x1 : (bar.x1 + bar.x2) / 2, this.instFor(bar, ball));
    const hx = ball.x, hy = ball.y, hue = hueOf(bar.d);
    setTimeout(() => { if (this.dead) return; this.glow.set(i, 1); if (TUNE.hit === 'ripple') { this.ripples.push({ x: hx, y: hy, hue, t: clock() }); if (this.ripples.length > 30) this.ripples.shift(); } }, Math.max(0, (t - now) * 1000));
    this.log.push({ bar: i, d: bar.d, t });
    this.log = this.log.filter(e => now - e.t < 10);
    if (this.puz) this.puzzleCheck(ball); else this.checkIdea(ball, now);
  }

  // ---- paint: each marble leaves a soft line, the color of the last bell it rang ----
  daub() {
    const c = this.pc;
    c.lineWidth = 3;
    for (const b of this.balls) {
      if (b.px != null) {
        c.strokeStyle = b.hue == null ? 'rgba(230,240,240,.07)' : `hsla(${b.hue},75%,66%,.13)`;
        c.beginPath(); c.moveTo(b.px, b.py); c.lineTo(b.x, b.y); c.stroke();
      }
      b.px = b.x; b.py = b.y;
    }
  }
  // Fading by redrawing at 90%: the faintest paint (under 2%) is left; it doesn't show on the room.
  fadePaint() {
    const c = this.pc;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${FADE})`;
    c.fillRect(0, 0, this.paint.width, this.paint.height); c.restore();
  }

  // ---- ideas ----
  // The card at the foot of the room: a puzzle's goal, the path's next step (TUNE.path), or an idea.
  onPath() { return TUNE.path && !this.puz && (this.pathAt || 0) < PATH.length; }
  showIdea() {
    if (!this.idea || this.met) return;
    this.idea.classList.remove('met');
    if (this.puz) { const P = PUZZLES[this.puz.i]; this.idea.hidden = false; this.idea.textContent = P.text; this.idea.setAttribute('aria-label', `Puzzle: ${P.text}`); return; }
    if (this.onPath()) { const S = PATH[this.pathAt]; this.idea.hidden = false; this.idea.textContent = S.text; this.idea.setAttribute('aria-label', `Step ${this.pathAt + 1} of ${PATH.length}: ${S.text}`); return; }
    const on = this.ideasOn && this.ideaAt < IDEAS.length;
    this.idea.hidden = !on;
    if (on) { this.idea.textContent = IDEAS[this.ideaAt].text; this.idea.setAttribute('aria-label', `Idea: ${IDEAS[this.ideaAt].text} Tap for another.`); }
  }
  checkIdea(ball, now) {
    if (this.met) return;
    const ctx = { log: this.log, now, ball, bars: this.bars, moved: this.moved, mood: this.mood, speed: this.speed, spouts: this.spouts };
    if (this.onPath()) {
      const S = PATH[this.pathAt];
      if (!S.met(ctx)) return;
      this.met = true;
      this.pathAt++; store.set('belldrops:path', this.pathAt);
      this.newKeys = S.unlock; this.makeLay();
      this.idea.textContent = S.say ? `Lovely! ${S.say}` : 'Lovely!';
      this.idea.classList.add('met'); haptics.tick();
      this.ideaTimer = setTimeout(() => { this.met = false; this.newKeys = null; this.makeLay(); this.showIdea(); }, S.say ? 4200 : 2600);
      return;
    }
    if (!this.ideasOn || this.ideaAt >= IDEAS.length) return;
    const I = IDEAS[this.ideaAt];
    if (!I.met(ctx)) return;
    this.met = true;
    this.idea.textContent = 'Lovely!';
    this.idea.classList.add('met');
    this.ideaTimer = setTimeout(() => { this.met = false; this.nextIdea(); }, 2600);
  }
  nextIdea(skip = false) {
    clearTimeout(this.ideaTimer); this.met = false;
    this.ideaAt++;
    if (skip && this.ideaAt >= IDEAS.length) this.ideaAt = 0;     // skipping goes round
    store.set('belldrops:idea', this.ideaAt);
    this.showIdea();
  }
  setIdeas(on) {
    this.ideasOn = on; store.set('belldrops:ideas', on);
    if (on && this.ideaAt >= IDEAS.length) { this.ideaAt = 0; store.set('belldrops:idea', 0); }
    this.showIdea();
  }

  // ---- laying bars ----
  // The view: z screen pixels to a room unit, and the room point at the screen's top left.
  // W fills the screen across; the room's top sits just under the piece row, and the room
  // runs to the foot of the screen.
  geo() {
    const Wp = this.stage.clientWidth, Hp = this.stage.clientHeight, base = Wp / W;
    if (!this.view || this.view.Wp !== Wp || this.view.Hp !== Hp) {
      this.view = { Wp, Hp, base, z: base, ox: 0, oy: -46 / base };
      if (Hp > 0) ROOM.h = Math.min(PAINT_H, Math.max(300, (Hp - 46) / base));
    }
    this.H = ROOM.h;
    if (this.lay.style.top !== '6px') this.lay.style.top = '6px';
    return { Wp, Hp, k: this.view.z, H: ROOM.h };
  }
  at(e) { const b = this.cv.getBoundingClientRect(), v = this.view || { z: b.width / W, ox: 0, oy: 0 }; return { x: (e.clientX - b.left) / v.z + v.ox, y: (e.clientY - b.top) / v.z + v.oy }; }
  // A second finger undoes whatever the first finger began (two fingers do nothing else).
  cancelDrag() {
    const D = this.drag;
    this.drag = null;
    if (D && D.grab != null && D.moved && this.bars[D.grab]) { this.bars[D.grab] = D.orig; this.hist.pop(); this.refresh(); }
  }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sound.unlock();
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    const r = this.cv.getBoundingClientRect();
    this.fingers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (this.fingers.size >= 2) { this.cancelDrag(); this.pinchAt = true; return; }
    const p = this.at(e);
    if (p.y < TOP) {
      // the nearest spout: a tap on it turns it on or off, a drag moves it
      let i = 0;
      this.spouts.forEach((s, j) => { if (this.spoutShown(j) && Math.abs(s[0] - p.x) < Math.abs(this.spouts[i][0] - p.x)) i = j; });
      const far = Math.abs(this.spouts[i][0] - p.x) > 22;
      this.drag = { spout: i, x0: p.x, moved: far };
      if (far) this.moveSpout(i, p.x);
      return;
    }
    // a picked piece's ✕ takes it away (TUNE.remove 'select')
    if (this.sel != null) {
      const xb = this.xButton(this.sel);
      if (xb && Math.hypot(p.x - xb[0], p.y - xb[1]) < 16) { this.remember(); this.bars.splice(this.sel, 1); this.forget(this.sel); this.sel = null; haptics.tick(); this.changed(); return; }
    }
    // a piece under the finger can be picked up (TUNE.edit 'move', or carried away when TUNE.remove isn't 'tap')
    if (TUNE.edit === 'move' || TUNE.remove !== 'tap') {
      const i = this.pieceAt(p);
      if (i >= 0) {
        const b = this.bars[i], ends = !(b.kind === 'bell' || b.kind === 'spring') || TUNE.edit !== 'move' ? [] : [[b.x1, b.y1, b.x2, b.y2], [b.x2, b.y2, b.x1, b.y1]];
        const end = ends.find(([ex, ey]) => Math.hypot(p.x - ex, p.y - ey) < 16);
        this.drag = { grab: i, x: p.x, y: p.y, orig: { ...b }, end: end ? [end[2], end[3]] : null, moved: false, d: b.d, locked: !!this.puz && i < this.puz.locked };
        return;
      }
    }
    // open room: a drag lays a piece; with TUNE.tapDrop 'pour', a finger held still pours marbles
    const pours = TUNE.tapDrop === 'pour' && this.dropsHere();
    this.drag = { x: p.x, y: p.y, bar: null, d: -1, pour: pours ? clock() + 0.3 : null };
  }
  pieceAt(p) {
    return this.bars.findIndex(b => b.kind === 'funnel' || b.kind === 'cup' ? Math.hypot(p.x - b.x1, p.y - b.y1 + 12) < 24
      : b.kind === 'round' ? Math.hypot(p.x - b.x1, p.y - b.y1) < Math.hypot(b.x2 - b.x1, b.y2 - b.y1) + 8
      : b.kind === 'seesaw' ? Math.hypot(p.x - b.x1, p.y - b.y1) < SEESAW_HALF + 4
      : near(b, p.x, p.y).d < 14);
  }
  outside(b) { const cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2; return cx < 0 || cx > ROOM.w || cy < TOP || cy > ROOM.h; }
  // The trash can (TUNE.remove 'trash'): a round can at the foot of the screen, shown while a
  // piece is carried. It's drawn on the screen, over the room.
  bin() { const r = this.cv.getBoundingClientRect(); return [r.width / 2, r.height - 48, 26]; }
  overBin(D) {
    if (D.cx == null) return false;
    const r = this.cv.getBoundingClientRect(), [bx, by, br] = this.bin();
    return Math.hypot(D.cx - r.left - bx, D.cy - r.top - by) < br + 14;
  }
  // Whether letting go of a carried piece now takes it away.
  binned(D) {
    if (!D || D.grab == null || !D.moved || D.px == null) return false;
    if (TUNE.remove === 'trash') return this.overBin(D);
    if (TUNE.remove === 'drag') return D.px < 18 || D.px > ROOM.w - 18 || D.py > ROOM.h - 18 || this.outside(this.bars[D.grab]);
    return false;
  }
  // Where a picked piece's ✕ sits: above its higher end, or above and right of a round piece.
  xButton(i) {
    const b = this.bars[i];
    if (!b) return null;
    const [x, y] = CENTERED.has(b.kind) ? [b.x1 + 24, b.y1 - 30] : b.y1 < b.y2 ? [b.x1, b.y1 - 20] : [b.x2, b.y2 - 20];
    return [clamp(x, 16, ROOM.w - 16), clamp(y, TOP + 14, ROOM.h - 16)];
  }
  move(e) {
    if (this.fingers.has(e.pointerId)) { const r = this.cv.getBoundingClientRect(); this.fingers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); }
    if (this.pinchAt) return;
    const D = this.drag;
    if (!D) return;
    D.cx = e.clientX; D.cy = e.clientY;
    const p = this.at(e);
    if (D.spout != null) { if (D.moved || Math.abs(p.x - D.x0) > 6) { D.moved = true; this.moveSpout(D.spout, p.x); } return; }
    if (D.grab != null) {
      if (!D.moved && Math.hypot(p.x - D.x, p.y - D.y) < 8) return;
      if (D.locked) { if (!D.told) { D.told = true; this.shell.toast('The puzzle’s own pieces stay put.'); } return; }
      if (!D.moved) { D.moved = true; this.remember(); }
      D.px = p.x; D.py = p.y;
      const o = D.orig, i = D.grab;
      if (D.end) {                            // turn or retune: the other end stays put
        const nb = o.kind === 'spring' ? sprung(D.end[0], D.end[1], p.x, p.y) : laid(D.end[0], D.end[1], p.x, p.y);
        this.bars[i] = nb;
        nb.inst = o.inst;
        if (nb.kind === 'bell' && nb.d !== D.d) { D.d = nb.d; this.ring(nb.d, clock(), 0.35, p.x, this.instFor(nb)); }
      } else {
        const dx = p.x - D.x, dy = p.y - D.y;
        this.bars[i] = { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
      }
      for (const b of this.balls) delete b.hit[i];
      return;
    }
    if (D.pouring) { D.x = p.x; D.y = Math.max(TOP, p.y); return; }        // pouring: the stream follows the finger
    if (TAP_KINDS.has(this.layKind)) return;
    if (!D.bar && Math.hypot(p.x - D.x, p.y - D.y) < 10) return;
    D.pour = null;
    if (this.layKind === 'spring') { D.bar = sprung(D.x, D.y, p.x, p.y); return; }
    if (this.layKind === 'block') { D.bar = blockLaid(D.x, D.y, p.x, p.y); return; }
    if (this.layKind === 'round') {
      const d = clamp(Math.round((26 - Math.hypot(p.x - D.x, p.y - D.y)) / 2), 0, DEGREES - 1);
      D.bar = roundAt(D.x, D.y, d);
      if (d !== D.d) { D.d = d; this.ring(d, clock(), 0.35, D.x); }
      return;
    }
    D.bar = laid(D.x, D.y, p.x, p.y, TUNE.lay === 'middle');
    D.bar.inst = TUNE.instBy === 'bar' ? this.layInst || 'bell' : 'bell';
    if (D.bar.d !== D.d) {                   // hear the bar's note as it grows or shrinks
      D.d = D.bar.d;
      this.ring(D.d, clock(), 0.35, D.x, TUNE.instBy === 'bar' ? D.bar.inst : this.spoutInst[0]);
    }
  }
  up(e) {
    this.fingers.delete(e.pointerId);
    if (this.pinchAt) { if (!this.fingers.size) this.pinchAt = null; this.drag = null; return; }
    const D = this.drag;
    this.drag = null;
    if (!D) return;
    if (D.spout != null) {
      if (!D.moved) { const s = this.spouts[D.spout]; s[1] = !s[1]; haptics.tick(); }
      this.changed(); return;
    }
    const p = this.at(e);
    if (D.pouring) return;
    if (D.grab != null) {
      const i = D.grab, b = this.bars[i];
      if (D.moved && D.locked) return;
      if (D.moved) {
        if (this.binned(D)) { this.bars.splice(i, 1); this.forget(i); this.sel = null; haptics.tick(); }
        else { haptics.tick(); this.glow.set(i, 1); }
        this.changed(); return;
      }
      // a tap on a piece: take it away, or hear it (and, with TUNE.remove 'select', pick it)
      if (TUNE.remove === 'tap' && !D.locked) { this.remember(); this.bars.splice(i, 1); this.forget(i); this.changed(); return; }
      if (TUNE.remove === 'select') this.sel = this.sel === i ? null : i;
      else if (b.kind === 'bell' || b.kind === 'round') { this.ring(b.d, clock(), 0.6, (b.x1 + b.x2) / 2, this.instFor(b, { inst: this.spoutInst[0] })); this.glow.set(i, 1); }
      else if (b.kind === 'block') { this.knockAt(clock(), 0.6, b.x1); this.glow.set(i, 1); }
      return;
    }
    if (!D.bar && this.sel != null) { this.sel = null; return; }    // a tap away from a picked piece lets it go
    if (!D.bar) {                            // a tap: take away the piece under it, or set a funnel
      const i = this.pieceAt(p);
      if (i >= 0 && TUNE.remove === 'tap' && !(this.puz && i < this.puz.locked)) { this.remember(); this.bars.splice(i, 1); this.forget(i); this.changed(); return; }
      // a tap drops a marble right there (TUNE.tapDrop), when what's picked is laid by a drag
      if (TUNE.tapDrop !== 'off' && this.dropsHere()) { this.dropAt(p.x, p.y); return; }
      const y = clamp(p.y, TOP + 30, ROOM.h - 10), k = this.layKind;
      if (k === 'funnel') D.bar = funnelAt(p.x, y);
      else if (k === 'seesaw') D.bar = seesawAt(p.x, y);
      else if (k === 'cup') D.bar = cupAt(p.x, y);
      else if (k === 'round') D.bar = roundAt(p.x, y);
      else if (k === 'block') D.bar = blockLaid(p.x - BLOCK_LEN / 2, y, p.x + BLOCK_LEN / 2, y);
      else return;
    }
    if (this.bars.length >= BARS_MAX) { this.shell.toast(`That’s ${BARS_MAX} pieces, the most the room holds.`); return; }
    if (this.puz) {
      const left = this.puzLeft()[D.bar.kind];
      if (!(left > 0)) { this.shell.toast(left == null ? 'This puzzle doesn’t use that piece.' : 'That’s every piece this puzzle gives. Move one, or take one away.'); return; }
    }
    this.remember();
    this.bars.push(D.bar);
    haptics.tick();
    if (D.bar.kind === 'bell' || D.bar.kind === 'round') this.ring(D.bar.d, clock(), 0.6, D.x, this.instFor(D.bar, { inst: this.spoutInst[0] }));
    else if (D.bar.kind === 'block') this.knockAt(clock(), 0.6, D.x);
    this.glow.set(this.bars.length - 1, 1);
    this.changed();
  }
  // Does a tap on the open room drop a marble (rather than set the picked piece)?
  dropsHere() { return TUNE.tapDrop !== 'off' && (this.layKind === 'bell' || this.layKind === 'spring'); }
  dropAt(x, y) {
    if (this.balls.length >= BALLS_MAX) return;
    const b = drop(clamp(x, 6, ROOM.w - 6));
    b.y = clamp(y, TOP - 8, ROOM.h - 20); b.inst = this.spoutInst[0]; b.tapped = true;
    this.balls.push(b);
    this.ripples.push({ x: b.x, y: b.y, hue: 45, t: clock() }); if (this.ripples.length > 30) this.ripples.shift();
    sound.unlock(); haptics.tick();
  }
  moveSpout(i, x) {
    const s = this.spouts[i], nx = clamp(x, 14, ROOM.w - 14);
    if (Math.abs(nx - s[0]) > 4) this.moved = true;
    s[0] = nx;
  }
  forget(i) {                                  // bar i is gone: the marbles' memory of bars shifts down
    for (const b of this.balls) { const h = {}; for (const [k, v] of Object.entries(b.hit)) { const n = +k; if (n !== i) h[n > i ? n - 1 : n] = v; } b.hit = h; b.seq = b.seq.filter(n => n !== i).map(n => (n > i ? n - 1 : n)); }
    this.glow.clear(); this.sel = null;
  }
  remember() { this.hist.push(JSON.stringify(this.current().bars)); if (this.hist.length > 100) this.hist.shift(); }
  changed() { this.name = this.puz ? this.name : this.keptIndex() >= 0 ? this.name : ''; if (this.puz) this.makeLay(); this.refresh(); this.save(); }
  undo() {
    this.sel = null;
    const last = this.hist.pop();
    if (last == null) return;
    this.bars = barsOf({ bars: JSON.parse(last) });
    this.balls.forEach(b => { b.hit = {}; b.seq = []; });
    this.glow.clear();
    if (this.puz) this.makeLay();
    this.refresh(); this.save();
  }
  fresh() {
    this.sel = null;
    if (this.bars.length) this.remember();
    this.bars = []; this.balls = []; this.name = ''; this.glow.clear(); this.wipe();
    this.refresh(); this.save();
  }
  setMood(m) { this.mood = m; this.refresh(); this.save(); }
  setSpeed(s) { this.speed = s; if (this.playing) { this.t0 = clock() + 0.05; this.nextBeat = this.t0; this.slots.clear(); this.timeDrops(); } this.refresh(); this.save(); }
  setBand(on) { this.band = on; store.set('belldrops:band', on); }

  // ---- keeping ----
  kept() { const k = store.get('belldrops:kept', []); return Array.isArray(k) ? k.filter(validMachine) : []; }
  keptIndex() { const c = this.current(); return this.kept().findIndex(m => same(m, c)); }
  keep() {
    const list = this.kept(), i = this.keptIndex();
    if (i >= 0) {
      const gone = list.splice(i, 1)[0];
      store.set('belldrops:kept', list);
      this.shell.toast(`${gone.name} is no longer kept.`);
      this.refresh(); this.save();
    } else {
      if (!this.bars.length) return;
      // The player names each machine they keep.
      const used = new Set(list.map(m => m.name.toLowerCase()));
      this.shell.dialog({
        title: 'Name this machine',
        input: { placeholder: 'A name', max: 30, label: 'Machine name',
          check: w => (used.has(w.toLowerCase()) ? 'A kept machine already has that name.' : '') },
        actions: [{ label: 'Cancel' }, { label: 'Keep', primary: true, onTap: w => this.keepAs(w) }],
      });
    }
  }
  keepAs(name) {
    name = String(name || '').trim().slice(0, 30);
    if (!name || !this.bars.length) return;
    const list = this.kept();
    this.name = name;
    list.push(this.current());
    while (list.length > 30) list.shift();
    store.set('belldrops:kept', list);
    this.shell.toast(`Kept as ${this.name}.`);
    this.refresh(); this.save();
  }
  machines() {
    const list = this.kept();
    let close = null;
    const go = m => { close(); this.open(m); };
    close = this.shell.dialog({
      title: 'Machines',
      text: list.length ? 'Open a machine you kept, or start from one of these.' : 'Machines you keep show here. Start from one of these:',
      center: true,
      buttons: [
        ...list.slice().reverse().map(m => ({ label: `${m.name} · ${MOODS[m.mood].name}`, onTap: () => go(m) })),
        ...MACHINES.map(m => ({ label: `Start from: ${m.name}`, onTap: () => go(this.starter(m)) })),
        ...(TUNE.puzzles ? [{ label: 'Puzzles', onTap: () => { close(); this.puzzles(); } }] : []),
      ],
      actions: [{ label: 'Close', primary: true }],
    });
  }

  menu() {
    if (this.puz) return [
      { label: 'Start the puzzle over', onTap: () => this.openPuzzle(this.puz.i) },
      { label: 'Puzzles', onTap: () => this.puzzles() },
      { label: 'Back to my machine', onTap: () => this.leavePuzzle() },
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'How to play', onTap: () => this.shell.howto('belldrops', 'Bell drops', this.rules) },
    ];
    return [
      { label: 'New machine', onTap: () => this.fresh() },
      { label: 'Wipe the paint', onTap: () => this.wipe() },
      ...(TUNE.puzzles ? [{ label: 'Puzzles', onTap: () => this.puzzles() }] : []),
      { label: 'Mood', seg: MOOD_IDS.map(m => ({ label: MOODS[m].name, checked: () => this.mood === m, onTap: () => this.setMood(m) })) },
      { label: 'Speed', seg: SPEED_IDS.map(s => ({ label: SPEEDS[s].name, checked: () => this.speed === s, onTap: () => this.setSpeed(s) })) },
      // two switches (an On/Off hint keeps the menu from reading them as one choice)
      { label: 'Band follows', checked: () => this.band, hint: 'On', stay: true, onTap: () => this.setBand(!this.band) },
      { label: 'Ideas to try', checked: () => this.ideasOn, hint: 'On', stay: true, onTap: () => this.setIdeas(!this.ideasOn) },
      { label: 'How to play', onTap: () => this.shell.howto('belldrops', 'Bell drops', this.rules) },
      { label: 'Strategy', hint: guideHint('belldrops'), onTap: () => this.shell.guide('belldrops') },
    ];
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.toggle(); }
    else if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
  }

  // ---- drawing ----
  draw() {
    if (this.dead || !this.bars) return;
    const { Wp, Hp, k, H } = this.geo(), dpr = Math.min(3, window.devicePixelRatio || 1), cv = this.cv;
    if (Wp <= 0 || Hp <= 0) return;
    const w = Math.round(Wp * dpr), h = Math.round(Hp * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv.style.width = Wp + 'px'; cv.style.height = Hp + 'px'; }
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = x.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, '#0f2a33'); bg.addColorStop(1, '#183f3c');
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    // the song's chord tints the room (TUNE.tint): plum, sky, amber over the night's own teal
    if (this.tints) ['', '285,45%,42%', '205,60%,48%', '32,75%,48%'].forEach((c, j) => { if (j && this.tints[j] > 0.01) { x.fillStyle = `hsla(${c},${0.2 * this.tints[j]})`; x.fillRect(0, 0, Wp, Hp); } });
    const v = this.view;
    x.save(); x.scale(k, k); x.translate(-v.ox, -v.oy);
    // beyond the room's walls, a little darker
    x.fillStyle = 'rgba(0,0,0,.28)';
    x.fillRect(v.ox - 50, v.oy - 50, -v.ox + 50, Hp / k + 100); x.fillRect(ROOM.w, v.oy - 50, Wp / k + 100, Hp / k + 100);
    x.fillRect(0, ROOM.h, ROOM.w, Hp / k + 100); x.fillRect(0, v.oy - 50, ROOM.w, -v.oy + 50);
    // the paint the marbles have left
    x.drawImage(this.paint, 0, 0, W, PAINT_H);
    // the rail along the top, and the spouts on it: the dim ones are off, numbered by their beat
    x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, ROOM.w, TOP - 6);
    x.strokeStyle = 'rgba(201,165,91,.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(8, TOP - 6); x.lineTo(ROOM.w - 8, TOP - 6); x.stroke();
    this.spouts.forEach(([s, on], i) => {
      if (!this.spoutShown(i)) return;
      x.globalAlpha = on ? 1 : 0.32;
      x.fillStyle = '#c9a55b'; x.beginPath(); x.moveTo(s - 14, 6); x.lineTo(s + 14, 6); x.lineTo(s + 5, TOP - 10); x.lineTo(s - 5, TOP - 10); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(s - 12, 7, 24, 2.5);
      if (TUNE.instBy === 'spout') { x.fillStyle = MARBLE[this.spoutInst[i]] || '#9fbcc4'; x.beginPath(); x.arc(s, TOP - 4, 3.5, 0, 7); x.fill(); }
      x.fillStyle = '#1c1917'; x.font = 'bold 9px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(String(i + 1), s, 18);
      x.globalAlpha = 1;
    });
    // the pieces
    const all = this.drag && this.drag.bar ? [...this.bars, this.drag.bar] : this.bars;
    all.forEach((b, i) => {
      const g = this.glow.get(i) || 0, ghost = this.drag && b === this.drag.bar;
      if (this.puz && PUZZLES[this.puz.i].gold.includes(i)) {      // a puzzle's gold bell: a slow golden halo
        const a = 0.35 + 0.2 * Math.sin(clock() * 3);
        x.lineCap = 'round'; x.strokeStyle = `rgba(240,200,90,${a})`; x.lineWidth = TUNE.thick + 12;
        x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke();
      }
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.globalAlpha = (this.drag && this.drag.grab === i && this.binned(this.drag)) ? 0.35 : ghost ? 0.6 : 1;
      if (b.kind === 'funnel') {
        x.strokeStyle = 'rgba(200,214,214,.75)'; x.lineWidth = 4;
        for (const w of funnelWalls(b.x1, b.y1)) { x.beginPath(); x.moveTo(w.x1, w.y1); x.lineTo(w.x2, w.y2); x.stroke(); }
      } else if (b.kind === 'round') {
        // a round bell, colored by its note, with a shine; it swells a little when struck
        const rr = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) * (1 + g * 0.08), hue = hueOf(b.d);
        if (g > 0) { x.fillStyle = `hsla(${hue},90%,72%,${g * 0.35})`; x.beginPath(); x.arc(b.x1, b.y1, rr + 7, 0, 7); x.fill(); }
        const gr = x.createRadialGradient(b.x1 - rr / 3, b.y1 - rr / 3, rr * 0.1, b.x1, b.y1, rr);
        gr.addColorStop(0, `hsl(${hue},70%,${80 + g * 10}%)`); gr.addColorStop(1, `hsl(${hue},58%,${46 + g * 14}%)`);
        x.fillStyle = gr; x.beginPath(); x.arc(b.x1, b.y1, rr, 0, 7); x.fill();
        x.fillStyle = 'rgba(20,30,30,.6)'; x.beginPath(); x.arc(b.x1, b.y1, 1.8, 0, 7); x.fill();
      } else if (b.kind === 'block') {
        // a wood block: short, thick, warm, with a slot cut along it
        if (g > 0) { x.strokeStyle = `rgba(255,214,150,${g * 0.45})`; x.lineWidth = 20; x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke(); }
        x.lineCap = 'butt'; x.strokeStyle = `hsl(28,${48 + g * 20}%,${38 + g * 14}%)`; x.lineWidth = 11; x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke();
        x.strokeStyle = 'rgba(30,16,8,.55)'; x.lineWidth = 1.5; x.beginPath();
        x.moveTo(b.x1 + (b.x2 - b.x1) * 0.15, b.y1 + (b.y2 - b.y1) * 0.15); x.lineTo(b.x1 + (b.x2 - b.x1) * 0.85, b.y1 + (b.y2 - b.y1) * 0.85); x.stroke();
      } else if (b.kind === 'seesaw') {
        // a plank on a pivot, tipped toward the side the last marble landed on
        const pl = seesawPlank(b);
        x.fillStyle = 'rgba(201,165,91,.8)'; x.beginPath(); x.moveTo(b.x1, b.y1 + 2); x.lineTo(b.x1 - 7, b.y1 + 14); x.lineTo(b.x1 + 7, b.y1 + 14); x.closePath(); x.fill();
        x.strokeStyle = `rgba(232,220,196,${0.85 + g * 0.15})`; x.lineWidth = 6; x.beginPath(); x.moveTo(pl.x1, pl.y1); x.lineTo(pl.x2, pl.y2); x.stroke();
        x.fillStyle = '#c9a55b'; x.beginPath(); x.arc(b.x1, b.y1, 2.6, 0, 7); x.fill();
      } else if (b.kind === 'cup') {
        // a cup that opens its floor on the first beat of every four
        const open = !!this.cupOpen, ws = cupWalls(b, false);
        x.strokeStyle = 'rgba(200,214,214,.8)'; x.lineWidth = 3.5;
        x.beginPath(); x.moveTo(ws[0].x1, ws[0].y1); x.lineTo(ws[0].x2, ws[0].y2); x.stroke();
        x.beginPath(); x.moveTo(ws[1].x1, ws[1].y1); x.lineTo(ws[1].x2, ws[1].y2); x.stroke();
        x.strokeStyle = open ? 'rgba(201,165,91,.9)' : 'rgba(200,214,214,.8)';
        x.beginPath(); x.moveTo(ws[2].x1, ws[2].y1); x.lineTo(open ? ws[2].x1 + 4 : ws[2].x2, open ? ws[2].y1 + 10 : ws[2].y2); x.stroke();
        if (open) { x.beginPath(); x.moveTo(ws[2].x2, ws[2].y2); x.lineTo(ws[2].x2 - 4, ws[2].y2 + 10); x.stroke(); }
      } else if (b.kind === 'spring') {
        // a coil: a zigzag that jumps when struck
        const L = Math.hypot(b.x2 - b.x1, b.y2 - b.y1), n = Math.max(6, Math.round(L / 6)), sx = -(b.y2 - b.y1) / L, sy = (b.x2 - b.x1) / L;
        x.strokeStyle = `rgba(214,226,220,${0.75 + g * 0.25})`; x.lineWidth = 2.2; x.beginPath();
        for (let j = 0; j <= n; j++) {
          const f = j / n, o = j === 0 || j === n ? 0 : (j % 2 ? 4 : -4) * (1 + g * 0.8);
          x.lineTo(b.x1 + (b.x2 - b.x1) * f + sx * o, b.y1 + (b.y2 - b.y1) * f + sy * o);
        }
        x.stroke();
        x.fillStyle = 'rgba(214,226,220,.9)';
        for (const [px, py] of [[b.x1, b.y1], [b.x2, b.y2]]) { x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill(); }
      } else {
        // a bell bar, colored by its note (Jack's pick): the tune reads at a glance
        const hue = hueOf(b.d), T = TUNE.thick;
        // a struck bar shivers (TUNE.hit 'wobble'): its middle bows to and fro as the glow fades
        const L = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1, bow = TUNE.hit === 'wobble' && g > 0 ? Math.sin(clock() * 60) * g * 3.2 : 0;
        const mx = (b.x1 + b.x2) / 2 - (b.y2 - b.y1) / L * bow, my = (b.y1 + b.y2) / 2 + (b.x2 - b.x1) / L * bow;
        const path = (oy = 0) => { x.beginPath(); x.moveTo(b.x1, b.y1 + oy); x.quadraticCurveTo(2 * mx - (b.x1 + b.x2) / 2, 2 * my - (b.y1 + b.y2) / 2 + oy, b.x2, b.y2 + oy); };
        if (g > 0) { x.strokeStyle = `hsla(${hue},90%,72%,${g * 0.5})`; x.lineWidth = T + 10; path(); x.stroke(); }
        const inst = TUNE.instBy === 'bar' ? b.inst || 'bell' : 'bell', note = `hsl(${hue},${62 + g * 30}%,${60 + g * 14}%)`;
        if (inst === 'marimba') {            // a wooden bar with its note's color down the middle
          x.strokeStyle = `hsl(26,${42 + g * 15}%,${34 + g * 14}%)`; x.lineWidth = T + 3; path(); x.stroke();
          x.strokeStyle = note; x.lineWidth = 2.4; path(); x.stroke();
        } else if (inst === 'harp') {        // a string between two pegs
          x.strokeStyle = note; x.lineWidth = 2.2; path(); x.stroke();
          x.fillStyle = '#c9a55b'; for (const [px, py] of [[b.x1, b.y1], [b.x2, b.y2]]) { x.beginPath(); x.arc(px, py, 3.4, 0, 7); x.fill(); }
        } else if (inst === 'glass') {       // a clear rod, edged in its note's color
          x.strokeStyle = `hsla(${hue},70%,75%,${0.7 + g * 0.3})`; x.lineWidth = T; path(); x.stroke();
          x.strokeStyle = `rgba(235,248,255,${0.55 + g * 0.3})`; x.lineWidth = T - 3; path(); x.stroke();
        } else {
          x.strokeStyle = note.replace(`${60 + g * 14}%)`, `${56 + g * 16}%)`).replace(`${62 + g * 30}%`, `${58 + g * 30}%`); x.lineWidth = T;
          path(); x.stroke();
          x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = Math.max(1, T / 5); path(-T / 4); x.stroke();
        }
        // the two pins a bell bar hangs on, a fifth of the way in from each end
        x.fillStyle = 'rgba(20,30,30,.7)';
        if (inst === 'bell' || inst === 'marimba') for (const f of [0.22, 0.78]) { x.beginPath(); x.arc(b.x1 + (b.x2 - b.x1) * f, b.y1 + (b.y2 - b.y1) * f, 1.6, 0, 7); x.fill(); }
      }
      x.globalAlpha = 1;
    });
    // the trash can while a piece is carried, and a picked piece's ✕
    if (this.sel != null && this.bars[this.sel]) {
      const [sx, sy] = this.xButton(this.sel);
      x.fillStyle = 'rgba(200,70,55,.92)'; x.beginPath(); x.arc(sx, sy, 11, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(sx - 4.5, sy - 4.5); x.lineTo(sx + 4.5, sy + 4.5); x.moveTo(sx + 4.5, sy - 4.5); x.lineTo(sx - 4.5, sy + 4.5); x.stroke();
    }
    // where bells were struck (TUNE.hit 'ripple'): a ring spreads and fades
    const tn = clock();
    this.ripples = this.ripples.filter(r => tn - r.t < 0.8);
    for (const r of this.ripples) {
      const a = (tn - r.t) / 0.8;
      x.strokeStyle = `hsla(${r.hue},90%,75%,${(1 - a) * 0.6})`; x.lineWidth = 2 * (1 - a) + 0.5;
      x.beginPath(); x.arc(r.x, r.y, 6 + a * 34, 0, 7); x.stroke();
    }
    // the marbles
    for (const b of this.balls) {
      const gr = x.createRadialGradient(b.x - TUNE.r / 3, b.y - TUNE.r / 3, 0.6, b.x, b.y, TUNE.r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, TUNE.instBy === 'spout' ? MARBLE[b.inst] || '#9fbcc4' : '#9fbcc4');
      x.fillStyle = gr; x.beginPath(); x.arc(b.x, b.y, TUNE.r, 0, 7); x.fill();
    }
    if (!this.bars.length && !(this.drag && this.drag.bar)) {
      x.fillStyle = 'rgba(240,232,214,.55)'; x.font = '15px "Libre Caslon Text", Georgia, serif'; x.textAlign = 'center';
      x.fillText('Drag anywhere to lay a bell bar', v.ox + Wp / k / 2, v.oy + Hp / k * 0.45);
    }
    x.restore();
    // the trash can, in screen space, while a piece is carried
    const carrying = TUNE.remove === 'trash' && !!this.drag && this.drag.grab != null && !!this.drag.moved;
    if (this.wrap.classList.contains('carry') !== carrying) this.wrap.classList.toggle('carry', carrying);   // the idea steps aside for the can
    if (carrying) {
      const [bx, by, br] = this.bin(), over = this.overBin(this.drag), R2 = br * (over ? 1.15 : 1);
      x.fillStyle = over ? 'rgba(200,70,55,.92)' : 'rgba(8,24,28,.78)'; x.strokeStyle = 'rgba(239,232,218,.75)'; x.lineWidth = 1.5;
      x.beginPath(); x.arc(bx, by, R2, 0, 7); x.fill(); x.stroke();
      x.strokeStyle = '#efe8da'; x.lineWidth = 2; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx - 8, by - 6); x.lineTo(bx - 6, by + 10); x.lineTo(bx + 6, by + 10); x.lineTo(bx + 8, by - 6); x.stroke();
      x.beginPath(); x.moveTo(bx - 11, by - 9); x.lineTo(bx + 11, by - 9); x.moveTo(bx - 3, by - 12); x.lineTo(bx + 3, by - 12); x.stroke();
    }
  }
}
