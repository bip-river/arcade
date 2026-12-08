// Slalom's strategy guide: principles only. A run lasts half a minute and is decided by
// the line through the gates, so the advice is about that line. Hint draws it. The tips
// on the new things follow the order the courses bring them in (7 to 11).

import { scene, skier, tree, rock, flag, SNOW } from './sketch.js';

// How to play, in pictures: the hill from above, the skier heading down the page.
const gate = (w, color) => `<path d="M${-w / 2} 3H${w / 2}" stroke="#3a332e" stroke-opacity=".35" stroke-width=".5" stroke-dasharray="1.5 1.5"/><g transform="translate(${-w / 2} 0)">${flag(color)}</g><g transform="translate(${w / 2} 0)">${flag(color, -1)}</g>`;
const track = pts => `<path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="#9fb3c4" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 2.4"/>`;
const snowScene = o => scene({ h: 72, bg: SNOW, cls: 'fig-light', ...o });
export const howto = (o = {}) => ({
  title: 'Slalom',
  panels: [
    { head: 'Steer', fig: snowScene({
      alt: 'A thumb slides left and right on the snow, and the skier follows it down the hill.',
      items: { s: { svg: skier(), at: [50, 8], r: 6 } },
      start: 'The skier heads downhill.',
      steps: [
        { say: 'Slide your thumb left…', set: { s: { at: [30, 24], svg: skier(28) } }, tap: [30, 62], marks: track([[50, 8], [30, 24]]) },
        { say: '…or right. The skier follows.', set: { s: { at: [66, 42], svg: skier(-32) } }, tap: [66, 62], marks: track([[50, 8], [30, 24], [66, 42]]) },
        { say: 'Turning hard costs a little speed.', set: { s: { at: [50, 56], svg: skier(26) } }, tap: [50, 62], marks: track([[50, 8], [30, 24], [66, 42], [50, 56]]) },
      ] }) },
    { head: 'Gates', fig: snowScene({
      alt: 'The skier passes between the two flags of one gate, then goes wide of the next.',
      items: { g1: { svg: gate(22, '#a52a21'), at: [38, 24], box: [30, 13] }, g2: { svg: gate(22, '#22386b'), at: [66, 50], box: [30, 13] }, s: { svg: skier(), at: [50, 6], r: 6 } },
      start: 'A gate is two flags.',
      steps: [
        { say: 'Ski between them.', set: { s: { at: [38, 24], svg: skier(20) } }, ok: ['g1'] },
        { say: 'Go around a gate…', set: { s: { at: [40, 50], svg: skier(0) } }, bad: ['g2'] },
        { say: '…and seconds are added to your time.', set: { s: { at: [42, 64] } }, bad: ['g2'] },
      ] }) },
    { head: 'Trees and rocks', fig: snowScene({
      alt: 'The skier steers around a tree and a rock.',
      items: { t1: { svg: tree, at: [46, 26], r: 8 }, t2: { svg: tree, at: [18, 40], r: 8 }, r1: { svg: rock, at: [62, 48], r: 7 }, s: { svg: skier(), at: [48, 6], r: 6 } },
      start: 'Trees and rocks stand on the hill.',
      steps: [
        { say: 'Steer around them.', set: { s: { at: [62, 26], svg: skier(-25) } }, marks: track([[48, 6], [62, 26]]) },
        { say: 'Steer around them.', set: { s: { at: [44, 50], svg: skier(28) } }, marks: track([[48, 6], [62, 26], [44, 50]]) },
        { say: 'Hit one and you fall. That costs time.', set: { s: { at: [46, 64], svg: skier(0) } }, bad: ['t1', 'r1'], marks: track([[48, 6], [62, 26], [44, 50], [46, 64]]) },
      ] }) },
  ],
  fine: `Twelve set courses, and one more that is new every day. Each missed gate adds ${o.penalty || 3} seconds. A fast time earns a bronze, silver or gold medal.\nFrom course 7 on: pass a single flag on the side its pennant points to. Deep snow slows you. Ice is fast, but you can hardly turn on it. A ramp carries you over a log.\nOpen hill never ends and keeps getting faster. You get ${o.chances || 3} chances: a missed gate or a fall uses one.\nHint draws a good line through the next gates. Your best run skis beside you as a ghost; you can turn it off in the menu.`,
});

export const guide = {
  game: 'slalom',
  title: 'Skiing Slalom well',
  tips: [
    { head: 'Look two gates ahead.', text: 'The gate you’re about to pass is already decided. Where the one after it stands tells you which side of this one to take.' },
    { head: 'Pass near the inside flag.', text: 'If the next gate is to the left, go through this one by its left flag. The turn that follows is shorter and starts sooner.' },
    { head: 'Turn before the gate, not at it.', text: 'The skier takes a moment to come around. Start across the slope early, so you’re already heading for the next gate as you pass this one.' },
    { head: 'Slide your thumb gently.', text: 'A hard turn costs speed, and a smooth one hardly any. Small early moves beat a late swerve.' },
    { head: 'When two gates line up, go straight.', text: 'Straight down is the fastest the skier goes. Use those stretches to make up time.' },
    { head: 'Take the miss, skip the tree.', text: 'On a course, a missed gate adds three seconds. A fall costs about as much and leaves you starting from a stop, often off your line for the next gate too.' },
    { head: 'Trees stand beside the line, never on it.', text: 'The straight path from one gate to the next is always clear. Trouble comes from swinging wide of it.' },
    { head: 'A single flag has a wrong side.', text: 'Its pennant points to the side you pass on, and the marks in the snow show it too. Go close around it. Wide still counts, but costs time.' },
    { head: 'Go around deep snow, unless the way around is long.', text: 'It takes nearly half your speed while you’re in it. A small swerve early is cheaper than plowing through the middle.' },
    { head: 'Be on your line before the ice.', text: 'Ice is the fastest snow there is, and you can hardly turn on it. Point the skier where you want to come out, then cross.' },
    { head: 'Treat a tight pair as one gate.', text: 'Pick the line that goes through both, and be on it before the first.' },
    { head: 'Line up with the ramp early.', text: 'It lifts you over the log, and in the air you keep going the way you were heading. Miss the ramp and the log is right there.' },
    { head: 'Race your ghost.', text: 'Your best run on a course skis beside you. Where it pulls ahead is where your time is.' },
    { head: 'On the open hill, settle for the middle.', text: 'There’s no clock, only three chances. Go through the middle of each gate and leave the inside flags for the courses.' },
  ],
  fine: 'The twelve courses are the same every time, so a best time is a fair measure. Medal times are set from a clean run along the line Hint draws: gold is within a second of it. Today’s course changes at midnight. Hint draws a good line through the next four gates. It doesn’t steer, and a run with it counts the same as one without.',
};
