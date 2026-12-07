// The strategy guides, one per game. A game without one yet is listed as coming.
// Each guide is a module exporting `guide` (see golf.js for its shape).

export const GUIDES = {
  golf: () => import('./golf.js'),
};

export const hasGuide = id => id in GUIDES;

export async function loadGuide(id) {
  const load = GUIDES[id];
  return load ? (await load()).guide : null;
}

// A card written as rank and suit, such as "Td" for the 10 of diamonds, as a card id.
const RANKS = 'A23456789TJQK', SUITS = 'cdhs';
export function cardId(code) {
  const r = RANKS.indexOf(code[0]), s = SUITS.indexOf(code[1]);
  if (code.length !== 2 || r < 0 || s < 0) throw new Error('Not a card: ' + code);
  return r * 4 + s;
}
export const cardIds = text => text.trim().split(/\s+/).map(cardId);

// And back: a card value (as js/core/cards.js stores it) written as rank and suit.
export const cardCode = v => RANKS[v >> 3] + SUITS[(v >> 1) & 3];
