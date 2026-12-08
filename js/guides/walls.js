// Walls' strategy guide: principles only. The balls never stand still, so there is no
// position a lesson could settle for certain.

import { scene } from './sketch.js';

// How to play, in pictures: the dark window, its glowing balls, and walls of brass.
const PANE = `<rect x="10" y="4" width="80" height="60" rx="1.5" fill="#141c33" stroke="#c9a55b" stroke-width="1"/>`;
const ball = `<circle r="4.5" fill="#f6d77a" opacity=".25"/><circle r="2.4" fill="#fbe9a6"/>`;
const wallV = (up, down) => `<path d="M0 ${-up}V${down}" stroke="#c9a55b" stroke-width="2" stroke-linecap="round"/>`;
const glass = (w, h, color = '#3f7d68') => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${color}" opacity=".8"/><path d="M${-w / 2} ${-h / 2}l${w} ${h}M${w / 2} ${-h / 2}l${-w} ${h}" stroke="#fff" stroke-opacity=".12" stroke-width=".5"/>`;
const wallsScene = o => scene({ h: 68, ground: PANE, ...o });
export const howto = {
  title: 'Walls',
  panels: [
    { head: 'Build a wall', fig: wallsScene({
      alt: 'A swipe starts a wall that grows both ways until it reaches the sides. The part with no ball in it turns to colored glass.',
      items: { g: { svg: glass(29, 59), at: [75, 34], r: 0, hide: true }, w: { svg: wallV(8, 8), at: [60, 36], r: 0, hide: true }, b: { svg: ball, at: [28, 20], r: 5 } },
      start: 'A ball bounces around the window.',
      steps: [
        { say: 'Swipe up or across to start a wall.', tap: [60, 36], set: { w: { hide: false }, b: { at: [22, 34] } } },
        { say: 'It grows both ways…', set: { w: { svg: wallV(22, 18) }, b: { at: [36, 50] } } },
        { say: '…and sets when it reaches the sides.', set: { w: { svg: wallV(31.5, 27.5) }, b: { at: [48, 38] } } },
        { say: 'The side with no ball is fenced off!', set: { g: { hide: false }, b: { at: [34, 22] } } },
      ] }) },
    { head: 'Lives', fig: wallsScene({
      alt: 'A ball hits a wall that is still growing. The wall breaks.',
      items: { w: { svg: wallV(10, 10), at: [58, 40], r: 12, hide: true }, b: { svg: ball, at: [30, 12], r: 5 } },
      start: 'A growing wall is easy to break.',
      steps: [
        { say: 'Watch the ball…', tap: [58, 40], set: { w: { hide: false }, b: { at: [44, 20] } } },
        { say: 'It hit the wall before it set!', set: { w: { svg: wallV(18, 14) }, b: { at: [57, 27] } }, bad: ['w'] },
        { say: 'The wall breaks. That costs a life.', set: { w: { hide: true }, b: { at: [70, 36] } } },
      ] }) },
    { head: 'Goal', fig: wallsScene({
      mode: 'still', alt: 'Most of the window is colored glass. Two balls are left in a small clear part.',
      items: { g1: { svg: glass(34, 59), at: [72.5, 34], r: 0 }, g2: { svg: glass(44, 40, '#7a5a8f'), at: [32.5, 43.5], r: 0 }, w1: { svg: wallV(30, 29), at: [55, 34.5], r: 0 }, w2: { svg: `<path d="M-22.500 0H22" stroke="#c9a55b" stroke-width="2" stroke-linecap="round"/>`, at: [33, 23], r: 0 }, b1: { svg: ball, at: [22, 11], r: 5 }, b2: { svg: ball, at: [42, 16], r: 5 } },
      steps: [{ say: 'Fence off 75% to clear the board.' }] }) },
  ],
  fine: 'Each board has one more ball than the last, and starts with one more life than it has balls.\nOne point for each square fenced. Clearing a board adds extra for squares past 75%, lives left and a quick finish.\nHint stops the balls and shows a wall that is safe to build right now. A game that uses Hint doesn’t count for best score.',
};

export const guide = {
  game: 'walls',
  title: 'Playing Walls well',
  tips: [
    { head: 'Start a wall behind the balls.', text: 'Swipe just after a ball has passed and is heading away. It has to cross the window and come back before it can reach your wall.' },
    { head: 'Short walls are safe walls.', text: 'A wall grows at a steady pace, so a short one sets quickly. Work in from the sides, where both ends have little way to go.' },
    { head: 'Start near the side a ball is closer to.', text: 'The ends grow at the same speed. Start close to the threatened side and that end sets first. The far end has longer to go, but the ball is busy elsewhere.' },
    { head: 'Half a wall is still worth having.', text: 'When a ball breaks one end, the other end still sets. It costs a life, but the stub shortens every wall you build to it afterward.' },
    { head: 'Split the balls up.', text: 'A wall with balls on both sides fences nothing off, but each ball now has its own room. After that, one wall in a room fences off everything the ball isn’t in.' },
    { head: 'Squeeze each ball into a small room.', text: 'A ball in a narrow room bounces back fast, so build the squeezing wall away from it, then leave that room alone.' },
    { head: 'Don’t stop at 75% by accident.', text: 'Squares past 75% count five times. When you’re close, look for one large last wall instead of a small one that only just gets there.' },
    { head: 'Lives are worth points.', text: 'Each life left when a board clears adds 20, and a quick board adds more. On early boards, careful beats fast.' },
  ],
  fine: 'Hint stops the balls and tries walls out from every other square. It shows the one that fences off the most with neither end broken. It’s right for that instant only, so swipe along it without waiting. A game that uses Hint doesn’t count for best score.',
};
