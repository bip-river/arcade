// Dominoes' strategy guide: principles only. Half the tiles are hidden, so there is no
// position a lesson could settle for certain.

export const guide = {
  game: 'dominoes',
  title: 'Playing Dominoes well',
  tips: [
    { head: 'Count each number.', text: 'There are seven tiles with each number. If you can see six of the 4s between your hand and the line, only one is left, and you know who doesn’t have it.' },
    { head: 'Keep a choice at both ends.', text: 'Play the tile that leaves the rest of your hand fitting. A hand that holds only two numbers gets stuck.' },
    { head: 'Play doubles early.', text: 'A double fits only one number, so it’s the hardest tile to place later. Play it while its number is open.' },
    { head: 'Play heavy tiles first.', text: 'When a hand ends, the spots left in your hand count against you. All else equal, play the 6-5 before the 1-0.' },
    { head: 'Remember what stopped them.', text: 'When the other player draws or passes, they have neither end’s number. Keep those numbers on the ends when you can.' },
    { head: 'Lead with your long number.', text: 'If you hold four or five tiles with the same number, put that number on the ends. You can keep playing it. They often can’t.' },
    { head: 'Know when to close the line.', text: 'If both ends show a number nobody can play, the hand stops and the lighter hand scores. Close it only when your hand is the lighter one.' },
  ],
  fine: 'Hint sees only your tiles and the line. It tries each play against many guesses at the hidden tiles and picks the one that comes out best, so it’s good advice, not a sure thing.',
};
