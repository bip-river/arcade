// Blue Ribbon's strategy guide: principles only.

import { rawArt, cardName } from '../games/blueribbonart.js';
import { scene } from './sketch.js';

// How to play, in pictures. Cards by number: 0-5 who, 6-14 where, 15-20 carried in.
const card = (c, w = 16) => { const [art, side] = rawArt(c), h = w * 1.25; return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.800" fill="#fffaf0" stroke="#1c1917" stroke-width=".7"/><svg x="${-w * 0.4}" y="${-w * 0.4}" width="${w * 0.8}" height="${w * 0.8}" viewBox="0 0 ${side} ${side}">${art}</svg>`; };
const back = (label, w = 16) => { const h = w * 1.25; return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.800" fill="#22386b" stroke="#1c1917" stroke-width=".7"/><text y="3.300" text-anchor="middle" font-size="9" font-family="Georgia, serif" font-style="italic" fill="#f8f3e4">${label}</text>`; };
const word = (t, size = 4.2, fill = '#1c1917') => `<text y="1.500" text-anchor="middle" font-size="${size}" font-family="Georgia, serif" fill="${fill}">${t}</text>`;
const player = (name, me) => `<circle r="6" fill="${me ? '#a52a21' : '#efe6cb'}" stroke="#1c1917" stroke-width=".7"/>${word(name, 3.6, me ? '#fff' : '#1c1917')}`;
const bubble = t => `<rect x="-9" y="-4.500" width="18" height="9" rx="4.500" fill="#fffaf0" stroke="#1c1917" stroke-width=".6"/>${word(t, 3.8)}`;
const tick = `<circle r="5" fill="#2f7d4f"/><path d="M-2.400 0l1.800 2 3-4" fill="none" stroke="#fff" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/>`;
const cross = `<circle r="5" fill="#a52a21"/><path d="M-2 -2l4 4M2 -2l-4 4" stroke="#fff" stroke-width="1.300" stroke-linecap="round"/>`;
const fair = o => scene({ bg: '#f3ecd9', ...o });
export const howto = {
  title: 'Blue Ribbon',
  panels: [
    { head: 'The answer', fig: fair({
      h: 56, alt: 'Three cards lie face down: who took the pie, where from, and what they carried it in.',
      items: {
        a: { svg: back('?'), at: [26, 22], box: [18, 22] }, b: { svg: back('?'), at: [50, 22], box: [18, 22] }, c: { svg: back('?'), at: [74, 22], box: [18, 22] },
        la: { svg: word('Who'), at: [26, 40], r: 0, hide: true }, lb: { svg: word('Where'), at: [50, 40], r: 0, hide: true }, lc: { svg: word('Carried in'), at: [74, 40], r: 0, hide: true },
      },
      start: 'Someone took the prize pie!',
      steps: [
        { say: 'Three hidden cards are the answer.', ring: ['a', 'b', 'c'] },
        { say: 'Who, where, and carried in what.', set: { la: { hide: false }, lb: { hide: false }, lc: { hide: false } } },
        { say: 'Every other card is in someone’s hand.' },
      ] }) },
    { head: 'Ask', fig: fair({
      h: 70, alt: `You ask about ${cardName(2)}, the ${cardName(8)} and the ${cardName(17)}. The first player has none. The next shows you the ${cardName(17)}.`,
      items: {
        me: { svg: player('You', true), at: [50, 60], r: 8 }, p1: { svg: player('Ada'), at: [16, 34], r: 8 }, p2: { svg: player('Bram'), at: [50, 10], r: 8 }, p3: { svg: player('Cleo'), at: [84, 34], r: 8 },
        q1: { svg: card(2, 11), at: [38, 38], box: [13, 16], hide: true }, q2: { svg: card(8, 11), at: [50, 38], box: [13, 16], hide: true }, q3: { svg: card(17, 11), at: [62, 38], box: [13, 16], hide: true },
        no: { svg: bubble('None'), at: [16, 22], r: 0, hide: true },
      },
      start: 'On your turn, ask about three cards.',
      steps: [
        { say: 'A person, your place and a carrier.', set: { q1: { hide: false }, q2: { hide: false }, q3: { hide: false } } },
        { say: 'The next player has none of them.', set: { no: { hide: false } }, bad: ['p1'] },
        { say: 'The one after shows you a card.', ok: ['p2'], set: { q3: { at: [50, 24] } } },
        { say: 'Only you see which card it is.', ok: ['q3'] },
      ] }) },
    { head: 'Notepad', fig: fair({
      h: 50, alt: `The ${cardName(17)} gets a check: someone holds it, so it is not the answer. A card nobody holds gets crosses.`,
      items: {
        c1: { svg: card(17), at: [30, 20], box: [18, 22] }, c2: { svg: card(15), at: [70, 20], box: [18, 22] },
        m1: { svg: tick, at: [30, 40], r: 0, hide: true }, m2: { svg: cross, at: [58, 40], r: 0, hide: true }, m3: { svg: cross, at: [70, 40], r: 0, hide: true }, m4: { svg: cross, at: [82, 40], r: 0, hide: true },
      },
      start: 'Your notepad keeps track.',
      steps: [
        { say: 'A card you were shown is not the answer.', set: { m1: { hide: false } } },
        { say: 'A cross: that player doesn’t hold it.', set: { m2: { hide: false } } },
        { say: 'Crossed off for everyone? It’s the answer!', set: { m3: { hide: false }, m4: { hide: false } }, ok: ['c2'] },
      ] }) },
    { head: 'Solve', fig: fair({
      h: 48, alt: 'The three answer cards are named and turned face up.',
      items: { a: { svg: back('?'), at: [26, 22], box: [18, 22] }, b: { svg: back('?'), at: [50, 22], box: [18, 22] }, c: { svg: back('?'), at: [74, 22], box: [18, 22] } },
      start: 'Sure of all three?',
      steps: [
        { say: 'Name them to solve it.', set: { a: { svg: card(4) }, b: { svg: card(6) }, c: { svg: card(15) } } },
        { say: 'Right wins!', ok: ['a', 'b', 'c'] },
        { say: 'Wrong, and you’re out. So be sure.' },
      ] }) },
  ],
  fine: 'Each turn you can walk a few paths on the map, or stay. You can only ask about the place you’re standing in.\nEveryone sees who had none and who showed a card.\nThe notepad fills in what you see. Tap a square or a name to add marks of your own. Hint explains one thing you can work out, and marks it in your notepad.',
};

export const guide = {
  game: 'blueribbon',
  title: 'Playing Blue Ribbon well',
  tips: [
    { head: 'Crosses do the work.', text: 'A card is part of the answer when every player has a cross against it. You rarely see the answer directly. You find it by ruling everyone out.' },
    { head: '“Had none” is three crosses at once.', text: 'When a player has none of the three cards asked about, cross all three off for that player. That goes for other players’ questions too, and it costs you nothing.' },
    { head: 'Watch every turn, not only your own.', text: 'Two turns in three aren’t yours. A player who showed a card when asked about three holds one of them. When you can cross off two of the three for that player, the third is theirs.' },
    { head: 'Count the hands.', text: 'Everyone holds the same number of cards. Once you know all of a player’s cards, cross off everything else for them.' },
    { head: 'Ask about a card of your own.', text: 'Nobody can show you a card you hold. Name your own person with a carrier you’re unsure of, and any card you’re shown tells you about the carrier or the place.' },
    { head: 'Walk where you still have something to learn.', text: 'You can only ask about the place you stand in. A place you’ve crossed off is still useful when you hold its card: ask from there to test the other two.' },
    { head: 'Notice what the others keep asking.', text: 'A player who asks about the same person turn after turn hasn’t been shown that card. Either it’s in the answer or it’s in their own hand.' },
    { head: 'Solve as soon as you’re sure, and not before.', text: 'A wrong answer puts you out. The first right answer wins, so once all three are certain, don’t spend another turn asking.' },
  ],
  fine: 'Your notepad records only what you saw. Hint works out one more step from the same turns and tells you why. It never uses cards you haven’t seen. An Easy computer player misses much of what happens on other turns; Medium notes who had none; Hard also tracks “one of these three” and counts hands.',
};
