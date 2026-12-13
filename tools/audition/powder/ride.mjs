// Made-up Powder runs for the auditions (round 1, 2026-12-13), ridden on the game's own rules
// (js/games/powderhill.js) by a bot that follows the clear line with a rhythm of turns of its
// own, and now and then looks away and meets a tree. Each run is a list of
// [seconds, name, options, progress] with the names the game reports to core/sound.js:
//   deal, carve { dir }, close { dir }, milepost { n }, invalid (a fall), win, over, select,
//   and flow { f } four times a second (how fast, 0 to 1: the game's new report).
//   node tools/audition/powder/ride.mjs meadow|endless|chute   prints a summary
import { newRun, step, lineAt, chunk, CHUNK, DOWN, SAFE, progress, HILLS } from '../../../js/games/powderhill.js';

export const flowOf = v => Math.max(0, Math.min(1, (v - 3) / 17));

// hill, ride, seed; `wobble`: how wide the bot's own turns are; `period`: seconds a turn takes;
// `slips`: run times (s) at which it stops watching and steers into the nearest tree.
export function ride({ hill = 'meadow', ride = 'skis', seed = 5, wobble = 0.9, period = 1.3, slips = [], cap = 140, line = [], drift = 3 } = {}) {
  const S = newRun(hill, ride, seed), out = [[0, 'deal', {}, 0]], dt = 1 / 60;
  let lastFlow = -1, slipUntil = -1, si = 0;
  while (!S.over && !S.done && S.t < cap) {
    // looking away: it rides into a tree (the rules' own fall, as step() makes it)
    if (si < slips.length && S.t >= slips[si] && S.down <= 0 && S.safe <= 0) {
      si++; S.falls++; S.v = 0; S.down = DOWN; S.safe = SAFE; S.side = 0;
      out.push([S.t, 'invalid', {}, progress(S)]);
      if (!HILLS[S.hill].length && S.falls >= HILLS[S.hill].falls) S.over = true;
      continue;
    }
    if (line.length && S.t >= line[0]) { out.push([S.t, 'select', {}, progress(S)]); line.shift(); }
    // the bot's own rhythm of turns around the line, a little uneven, like a person's
    const phase = Math.sin(2 * Math.PI * S.t / period + 0.6 * Math.sin(S.t * 0.37));
    // it rides near the line, drifting off it to skim past trees now and then
    const off = drift * Math.sin(S.t * 0.23 + seed) * Math.sin(S.t * 0.11);
    let aim = lineAt(S.hill, S.seed, S.z + 4 + S.v * 0.55) + off;
    if (S.t < slipUntil) {                   // looking away: straight at the next tree ahead
      const k = Math.floor(S.z / CHUNK), ahead = [k, k + 1, k + 2, k + 3].flatMap(j => chunk(S.hill, S.seed, j)).filter(o => !o.edge && o.z > S.z + 6);
      if (ahead.length) aim = ahead[0].x;
    }
    const steer = (aim - S.x) / 3 * 0.8 + (S.t < slipUntil ? 0 : wobble * phase);
    const ev = step(S, Math.max(-1, Math.min(1, steer)), dt);
    for (const e of ev) {
      const p = progress(S);
      if (e.carve) out.push([S.t, 'carve', { dir: e.carve }, p]);
      else if (e.close) out.push([S.t, 'close', { dir: e.close }, p]);
      else if (e.mark) out.push([S.t, 'milepost', { n: e.mark }, p]);
      else if (e.fall) { out.push([S.t, 'invalid', {}, p]); slipUntil = -1; }
    }
    if (S.t - lastFlow >= 0.25) { lastFlow = S.t; out.push([S.t, 'flow', { f: +flowOf(S.v).toFixed(3) }, progress(S)]); }
  }
  const end = S.done ? 'win' : 'over';
  out.push([S.t + 0.25, end, {}, progress(S)]);
  return { events: out, S };
}

export const SESSIONS = {
  // a green run on skis, start to finish, one fall
  meadow: () => ride({ hill: 'meadow', ride: 'skis', seed: 5, wobble: 0.85, period: 1.25, slips: [24], line: [6], drift: 5 }),
  // the endless mountain on a board, steeper and closer as it goes, until the third fall
  endless: () => ride({ hill: 'endless', ride: 'board', seed: 11, wobble: 0.7, period: 1.9, slips: [45, 95, 128], cap: 160 }),
  // the black run on skis: fast, tight, many close passes
  chute: () => ride({ hill: 'chute', ride: 'skis', seed: 3, wobble: 0.95, period: 0.95, slips: [] }),
};

if (process.argv[1] && process.argv[1].endsWith('ride.mjs')) {
  const { events, S } = SESSIONS[process.argv[2] || 'meadow']();
  const count = {};
  for (const e of events) count[e[1]] = (count[e[1]] || 0) + 1;
  console.log(S.hill, S.ride, S.t.toFixed(1) + ' s', Math.round(S.z) + ' m', 'top', (S.top * 2.237).toFixed(0) + ' mph', 'falls', S.falls, S.done ? 'done' : S.over ? 'over' : 'cap', JSON.stringify(count), HILLS[S.hill].length || '');
}
