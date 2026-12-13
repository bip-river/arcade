// Orrery's guide: principles only. The ball never stands still, so there is no position a
// lesson could settle for certain.

import { scene, arrow } from './sketch.js';
import { withPuzzles } from './puzzlerun.js';

// How to play, in pictures: the night sky, brass flippers, a steel ball and its stars.
const SKY = `<rect x="4" y="2" width="92" height="66" rx="3" fill="#0c1530" stroke="#c9a35a" stroke-width="1"/>`;
const ball = `<circle cx=".6" cy=".9" r="3" fill="#000" opacity=".35"/><circle r="3" fill="#d9dde3" stroke="#fff" stroke-width=".6"/><circle cx="-1" cy="-1" r=".9" fill="#fff"/>`;
const lit = (c = '#ffd27a') => `<circle r="5" fill="${c}" opacity=".25"/><path d="M0 -3.600Q0 0 3.600 0Q0 0 0 3.600Q0 0 -3.600 0Q0 0 0 -3.600Z" fill="#fffaf0"/><circle r="1.1" fill="${c}"/>`;
const dim = `<circle r="1" fill="#d6e0ff" opacity=".55"/>`;
const flipL = a => `<g transform="rotate(${a})"><path d="M0 -2.400L15 -1.300A1.300 1.300 0 0 1 15 1.300L0 2.400A2.400 2.400 0 0 1 0 -2.400Z" fill="#c9a35a" stroke="#5b4119" stroke-width=".5"/></g>`;
const flipR = a => `<g transform="rotate(${180 - a})"><path d="M0 -2.400L15 -1.300A1.300 1.300 0 0 1 15 1.300L0 2.400A2.400 2.400 0 0 1 0 -2.400Z" fill="#c9a35a" stroke="#5b4119" stroke-width=".5"/></g>`;
const planet = `<circle cx="1" cy="1.400" r="6" fill="#000" opacity=".35"/><circle r="6" fill="#e3b866"/><ellipse rx="10" ry="3" fill="none" stroke="#f3dc9a" stroke-width="1" transform="rotate(-18)"/>`;
const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#f3dc9a" stroke-width=".8" opacity=".8"/>`;
const sky = o => scene({ h: 70, ground: SKY, ...o });

export const howto = {
  title: 'Orrery',
  panels: [
    { head: 'Flippers', fig: sky({
      alt: 'A ball rolls down to the left flipper. A tap low on the left of the screen flips it back up the table.',
      items: { L: { svg: flipL(28), at: [34, 60], r: 0 }, R: { svg: flipR(28), at: [66, 60], r: 0 }, b: { svg: ball, at: [36, 30], r: 4 } },
      start: 'The ball rolls down toward the flippers.',
      steps: [
        { say: 'Tap low on the left for the left flipper…', tap: [24, 58], set: { b: { at: [42, 57] } } },
        { say: '…and it sends the ball back up.', set: { L: { svg: flipL(-26) }, b: { at: [56, 18] } } },
        { say: 'Hold it up and the ball settles there.', set: { L: { svg: flipL(28) }, b: { at: [62, 34] } } },
      ] }) },
    { head: 'Light the stars', fig: sky({
      alt: 'The ball rolls over stars and lights them; after striking a planet it glows and lights a wider path.',
      items: { p: { svg: planet, at: [40, 30], r: 0 }, b: { svg: ball, at: [30, 58], r: 4 }, s1: { svg: dim, at: [62, 20], r: 0 }, s2: { svg: dim, at: [78, 12], r: 0 }, g1: { svg: lit(), at: [62, 20], r: 0, hide: true }, g2: { svg: lit(), at: [78, 12], r: 0, hide: true } },
      start: 'Every star the ball rolls over lights.',
      steps: [
        { say: 'Strike a planet and the ball glows…', set: { b: { at: [36, 40] } } },
        { say: '…and lights stars a little farther away!', set: { b: { at: [64, 21] }, g1: { hide: false } } },
        { say: 'Lit stars stay lit.', set: { b: { at: [80, 14] }, g2: { hide: false } } },
      ] }) },
    { head: 'Goal', fig: sky({
      mode: 'still', alt: 'Five lit stars joined by fine lines, with the name The Kettle below them.',
      items: {
        ln: { svg: line(24, 20, 40, 14) + line(40, 14, 56, 22) + line(56, 22, 70, 16) + line(56, 22, 52, 38), at: [0, 0], r: 0 },
        a: { svg: lit(), at: [24, 20], r: 0 }, b2: { svg: lit('#9fd0ff'), at: [40, 14], r: 0 }, c: { svg: lit('#ff9fb2'), at: [56, 22], r: 0 }, d: { svg: lit(), at: [70, 16], r: 0 }, e: { svg: lit('#c7a6ff'), at: [52, 38], r: 0 },
        name: { svg: `<text x="0" y="0" font-size="5" font-style="italic" fill="#f3dc9a" text-anchor="middle" font-family="Georgia, serif">The Kettle</text>`, at: [48, 50], r: 0 },
      },
      steps: [{ say: 'Light all its stars to draw a constellation in.' }] }) },
  ],
  fine: 'Drag down low on the right to pull the plunger, then let go. Let go in the gold band for a skill shot.\nShoot the sun in the middle of the planets to start a mission.\nFlick a thumb up the screen to bump the table. Three bumps in five seconds tilt it.\nThree balls a game, and finishing a chart earns one more, up to two. Your lit stars carry over from game to game until the chart’s first seal. When a game ends, the ball’s path is drawn over the chart. Keep the ones you like.',
};

// Three levels, as every guide has them (Jack, 2026-12-09). No puzzles: this game is about
// timing and touch. Brought up to date with seals, missions and the real sky (2026-12-10).
export const guide = {
  game: 'pinball',
  title: 'Playing Orrery well',
  ...withPuzzles([
    { name: 'Beginner', tips: [
    { head: 'Catch the ball first.', text: 'Hold a flipper up as the ball comes down and let it roll to a stop, so you can aim it.' },
    { head: 'Aim with where the ball sits.', text: 'Near the flipper’s tip the ball goes across the table; near the middle, it goes straight up.' },
    { head: 'A glowing ball lights a wider path.', text: 'Just after the ball strikes a planet, slingshot, target, the ramp or the orbit, it lights stars a little farther away.' },
    { head: 'Shoot the sun.', text: 'The gold sun among the planets starts a mission, and the pointing hand shows each step, with no clock.' },
    { head: 'Finish what’s close.', text: 'A figure is drawn in only when all its stars are lit, so work one figure at a time.' },
    { head: 'Nothing is lost when a game ends.', text: 'Lit stars stay lit from game to game until you earn the chart’s first seal.' },
    ] },
    { name: 'Intermediate', tips: [
    { head: 'Press higher for a soft shot.', text: 'A press down near the bottom edge flips at full power, and one higher up flips softer.' },
    { head: 'The ramp and the orbit reach the top.', text: 'Each lights a run of stars in one shot, and the ramp is the way to the stars under the arch.' },
    { head: 'The last stars reach for you.', text: 'As a chart fills, unlit stars light from farther away, and the last five are ringed more firmly.' },
    { head: 'Save your outlanes.', text: 'While the moon in the left outlane glows it throws a ball back up; clear the three moon targets to light it again.' },
    { head: 'Make the skill shot count.', text: 'Let go in the gold band for 20 seconds of starlight, when stars light from twice as far.' },
    { head: 'Earn seals 2 and 3 in one game.', text: 'A chart’s two feats count only when you light the whole chart within one game, so read them before the first ball.' },
    { head: 'Orbit first, then cash in.', text: 'Loop the orbit two or three times to raise the multiplier, then shoot the sun or the ramp while everything counts more.' },
    { head: 'Red capitals are a real constellation.', text: 'Its page in the star atlas says when to look for it outside.' },
    ] },
    { name: 'Advanced', tips: [
    { head: 'Finish missions within a minute.', text: 'There’s no fail clock, but a quick mission pays a speed bonus. Each mission done also adds one more to the bonus count when the ball drains.' },
    { head: 'Save multiball for the stars you’re missing.', text: 'Two trips up the ramp hold two balls; the third sets all three loose. Three lit balls at once finish a stubborn figure fastest.' },
    { head: 'Build the jackpot before you take it.', text: 'In multiball every planet struck adds 250 to the jackpot on the ramp. Two jackpots light a super jackpot on the orbit, worth three times the last.' },
    { head: 'Sweep the stars.', text: 'Stars lit one right after another make a chain, and every fifth pays more than the last. Roll along a line of dark stars rather than across it.' },
    { head: 'Chase the comet.', text: 'Send the ball through its bright head to light every star along its tail. Only one comet, shower, hurry-up or mission runs at a time; the next waits its turn.' },
    { head: 'Bump gently, and not too often.', text: 'A flick up the screen can save a ball heading for the gap. Three in five seconds tilt the table, and that ball loses its bonus.' },
    ] },
  ]),
  fine: 'Points: 5 a slingshot, 10 a planet, 25 a star (75 a giant star), 40 a half turn of the spinner, 100 a moon target and 750 for all three, 200 round the orbit, 250 into the sun, 300 up the ramp, 500 a constellation, 500 a held ball, 1,000 a skill shot, 2,500 a mission (more each round), 3,000 a comet, 10,000 the Grand Alignment (more each round), 5,000 times the chart’s number for a finished chart, a jackpot from 5,000 (2,500 more for each after), a hurry-up from 5,000 down to 1,000, and for chains 250, 1,000, 2,250 and so on at every fifth star. As a ball drains, its bonus counts 10 a star, 250 a figure and 1,000 a mission, times one more for each mission. The multiplier counts for all of it.',
};
