// Hearts: How to play and the strategy guide, taught mostly in pictures. Three hands are
// hidden, so no one card can be proven right; there are no puzzles.

import { withPuzzles } from './puzzlerun.js';

// Every picture has two places: the trick in the middle (pile 0) and your hand (pile 1).
const table = (trick, hand, extra = {}) => ({
  kind: 'cards', span: 5, maxCw: 50,
  piles: [{ cards: trick, x: 1.2, y: 0, fan: 'right' }, { cards: hand, x: 0, y: 1.25, fan: 'right' }],
  ...extra,
});

export const howto = (o = {}) => ({
  title: 'Hearts',
  panels: [
    { head: 'Follow suit', fig: table('', '4c 9c Kd 6s 2h', {
      mode: 'play', alt: 'Ada leads the 8 of clubs. You play a club, the 4. Finn plays the queen of clubs and takes the trick.',
      start: 'Ada leads a club.',
      steps: [
        { say: 'Ada leads a club.', add: [['8c', 0]] },
        { say: 'Play the same suit if you can.', tap: '4c', move: [['4c', 0]] },
        { say: 'The highest club takes the trick.', add: [['Qc', 0], ['5c', 0]], ok: ['Qc'] },
      ],
    }) },
    { head: 'Points', fig: table('', 'Qs 3h Jh Ah 7d', {
      mode: 'still', alt: 'Your hand, with the queen of spades and three hearts ringed.',
      steps: [{ say: 'Every heart is 1 point. The queen of spades is 13.', ring: ['Qs', '3h', 'Jh', 'Ah'] }],
    }) },
    { head: 'Can’t follow?', fig: table('', 'Qs 9s 3h Tc 5c', {
      mode: 'play', alt: 'Finn leads a diamond. You have none, so you drop the queen of spades on the trick.',
      start: 'Finn leads a diamond.',
      steps: [
        { say: 'Finn leads a diamond.', add: [['Kd', 0]] },
        { say: 'No diamonds? Play any card.', ring: ['Qs', '9s', '3h', 'Tc', '5c'] },
        { say: 'A good time to drop the queen!', tap: 'Qs', move: [['Qs', 0]], ok: ['Qs'] },
      ],
    }) },
    { head: 'Pass three', fig: table('', 'As Ks 2c 8d Ah Kh', {
      mode: 'play', alt: 'Before the hand starts you pick three cards, the ace and king of spades and the ace of hearts, and pass them.',
      start: 'Before each hand…',
      steps: [
        { say: 'Before each hand, pick three cards…', ring: ['As', 'Ks', 'Ah'] },
        { say: '…and pass them on.', drop: ['As', 'Ks', 'Ah'] },
      ],
    }) },
  ],
  fine: (o.target === 0 ? 'After one hand, the lowest score wins.\n' : `When someone reaches ${o.target || 100}, the lowest score wins.\n`) +
    'The 2 of clubs starts each hand. Passing goes left, right, across, then you keep your cards.\n' +
    'You can’t lead a heart until one has been played, and nobody may play points on the first trick.\n' +
    'Take every heart and the queen and you shoot the moon: take 26 off your score, or add 26 to everyone else’s.\n' +
    'Hint shows a good card and says why. It sees only what you can see.',
});

const levels = [
  { name: 'Beginner', puzzles: [], tips: [
    { head: 'Pass the danger.', text: 'Pass the ace and king of spades, and high hearts.', fig: table('', 'As Ks 4s Ah 9c 3d', {
      mode: 'still', alt: 'Your hand with the ace and king of spades and the ace of hearts ringed.',
      steps: [{ say: 'These can catch the queen or a pile of hearts.', ring: ['As', 'Ks', 'Ah'] }],
    }) },
    { head: 'Duck under.', text: 'Play the highest card that is still lower than the one winning.', fig: table('Jd', '9d Ad 4c', {
      mode: 'play', alt: 'The jack of diamonds is winning. You play the 9 of diamonds under it, not the ace.',
      start: 'The jack of diamonds is winning.',
      steps: [
        { say: 'The jack is winning.', ring: ['Jd'] },
        { say: 'Play the 9, just under it.', tap: '9d', move: [['9d', 0]], ok: ['9d'] },
      ],
    }) },
    { head: 'Out of a suit? Throw the trouble away.', text: 'The queen of spades first, then high hearts.', fig: table('8c Tc', 'Qs Kh 4d', {
      mode: 'play', alt: 'Clubs were led and you have none. You throw the queen of spades on the trick.',
      start: 'Clubs were led. You have none.',
      steps: [{ say: 'Throw the queen on someone else.', tap: 'Qs', move: [['Qs', 0]], ok: ['Qs'] }],
    }) },
    { head: 'Last to play, and no points? Take it high.', text: 'Winning a clean trick gets rid of a high card for free.', fig: table('5d 9d 2d', 'Kd 3d 7s', {
      mode: 'play', alt: 'Three diamonds with no points. You play last, so you take it with the king.',
      start: 'No points in this trick.',
      steps: [{ say: 'You play last. Use the king.', tap: 'Kd', move: [['Kd', 0]], ok: ['Kd'] }],
    }) },
  ] },
  { name: 'Intermediate', puzzles: [], tips: [
    { head: 'Empty a short suit.', text: 'With two clubs, pass them both, and you can throw cards away early.', fig: table('', 'Qc 7c Ah Kh 9s 4d', {
      mode: 'still', alt: 'Your two clubs ringed: passing them leaves you with none.',
      steps: [{ say: 'Pass both clubs: then you have none.', ring: ['Qc', '7c'] }],
    }) },
    { head: 'Lead low spades.', text: 'Without the queen, a low spade lead can force her out.', fig: table('', '3s 6s Td 8c', {
      mode: 'still', alt: 'Your low spades ringed.',
      steps: [{ say: 'Leading these makes someone play the queen.', ring: ['3s', '6s'] }],
    }) },
    { head: 'Keep your 2s and 3s.', text: 'A low card lets you escape the lead when you need to.' },
    { head: 'Watch who runs out.', text: 'A player who didn’t follow suit can throw points on that suit next time.' },
  ] },
  { name: 'Advanced', puzzles: [], tips: [
    { head: 'Count the spades.', text: 'Thirteen spades in all. Once the queen is out, high spades are safe to play.' },
    { head: 'Stop a moon shot.', text: 'If one player has every point so far, take one heart yourself. A few points now can save you 26.' },
    { head: 'Shoot the moon on the right hand.', text: 'Long hearts with the top ones, and high cards in every suit. Pass low cards, not high ones.' },
    { head: 'Lead a card that can’t win.', text: 'Once higher cards of a suit are the only ones still out, a low one in it is a safe lead.' },
  ] },
];

// Three levels; no puzzles, since hidden hands mean no one card can be proven right.
export const guide = { game: 'hearts', title: 'Playing Hearts well', ...withPuzzles(levels) };
