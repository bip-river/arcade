// Orrery's guide: principles only. The ball never stands still, so there is no position a
// lesson could settle for certain.

import { scene, arrow } from './sketch.js';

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
      alt: 'A ball rolls down to the left flipper. A tap on the left half of the screen flips it back up the table.',
      items: { L: { svg: flipL(28), at: [34, 60], r: 0 }, R: { svg: flipR(28), at: [66, 60], r: 0 }, b: { svg: ball, at: [36, 30], r: 4 } },
      start: 'The ball rolls down toward the flippers.',
      steps: [
        { say: 'Tap the left half for the left flipper…', tap: [24, 50], set: { b: { at: [42, 57] } } },
        { say: '…and it sends the ball back up.', set: { L: { svg: flipL(-26) }, b: { at: [56, 18] } } },
        { say: 'Hold to keep a flipper up.', set: { L: { svg: flipL(28) }, b: { at: [62, 34] } } },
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
  fine: 'Hold the lane at the bottom right and let go to launch. Let go in the gold band for a skill shot.\nFlick a thumb up the screen to bump the table. Three bumps in five seconds tilt it.\nThree balls a game. The chart carries on from game to game, and your play paints it: each thing the ball strikes gives it a color to paint with. Keep the plates you like.',
};

export const guide = {
  game: 'pinball',
  title: 'Playing Orrery well',
  tips: [
    { head: 'Catch the ball first.', text: 'Hold a flipper up as the ball comes down and let it roll to a stop. A still ball can be aimed; a moving one only flies off.' },
    { head: 'Aim with where the ball sits.', text: 'Near the tip of a flipper, the ball goes across the table. Near the middle, it goes straight up. Let it roll a little before you flip to send it farther over.' },
    { head: 'A glowing ball lights a wider path.', text: 'Any star the ball rolls over lights. Just after it strikes a planet, slingshot, target, the ramp or the orbit, it glows for about a second and lights stars a little farther away too.' },
    { head: 'The ramp and the orbit reach the top.', text: 'Every chart puts a run of stars along the ramp and up the left orbit lane. One good shot lights them all. The ramp is the way to the stars under the arch.' },
    { head: 'The last stars reach for you.', text: 'As a chart fills, the rings round the unlit stars grow, and a ball lights them from farther away. The last five glow gold so you can find them.' },
    { head: 'Save your outlanes.', text: 'A ball down an outlane, either side of the slingshots, drains. The moon at the foot of the left one is a kickback: while it glows it throws the ball back up. Clear the three moon targets to light it again.' },
    { head: 'Finish what’s close.', text: 'A constellation is drawn in only when every one of its stars is lit. Its faint lines show where they are. Work one figure at a time rather than lighting a star here and there.' },
    { head: 'Save multiball for the stars you’re missing.', text: 'Two trips up the ramp hold two balls in the cradle; the third sets all three loose. Three lit balls at once is the fastest way to finish a stubborn constellation.' },
    { head: 'String shots together.', text: 'The ramp, the orbit, all three moons and a hard spin each start or extend a combo if they come within five seconds of the last. A ball off the ramp is often set up for the orbit.' },
    { head: 'Orbit first, then cash in.', text: 'Each orbit raises the multiplier a step, up to ×5, for 30 seconds. Loop the orbit two or three times, then go for the ramp, a jackpot or a hurry-up while everything counts more.' },
    { head: 'Build the jackpot before you take it.', text: 'In multiball the ramp is lit for a jackpot, and every planet struck adds 250 to it. A few planet hits first make it worth more. Two jackpots light a super jackpot on the orbit, worth three times the last one.' },
    { head: 'Sweep the stars.', text: 'Stars the ball lights one right after another make a chain, and every fifth one pays more than the last. A ball that rolls along a line of dark stars, rather than across it, chains the most.' },
    { head: 'Chase the comet.', text: 'A comet crosses high on the table now and then. Send the ball up through its bright head to light every star along its tail. Then draw in figures: every fourth one in a game brings a meteor shower, when stars count double.' },
    { head: 'Bump gently, and not too often.', text: 'A flick up the screen can save a ball heading for the gap, but three in five seconds tilts the table and the flippers stop.' },
    { head: 'Nothing is lost when a game ends.', text: 'Stars stay lit from game to game until the chart is finished, so every game adds to the same picture.' },
  ],
  fine: 'Points: 10 a planet, 25 a star, 100 a moon target and 750 for all three, 200 round the orbit, 300 up the ramp, 500 a constellation, 75 a giant star, 40 a half turn of the spinner, 500 a held ball, 750 more for each step of a combo, 1,000 a skill shot, 3,000 a comet, 5,000 times the chart’s number for a finished chart, a jackpot from 5,000 (2,500 more for each after), a hurry-up from 5,000 down to 1,000, and for chains 250, 1,000, 2,250 and so on at every fifth star. The multiplier counts for all of it.',
};
