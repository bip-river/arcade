// Liar's Dice's strategy guide: principles only. 1s are wild (Jack's choice).

export const guide = {
  game: 'liarsdice',
  title: 'Playing Liar’s Dice well',
  tips: [
    { head: 'Count a third of the dice you can’t see.', text: 'With 1s wild, about one unseen die in three counts toward any number. With 15 dice hidden from you, expect about five 4s among them.' },
    { head: 'Add your own dice to that.', text: 'A bid is about even when it asks for your own count plus that third. Ask for one more and it’s true about a third of the time. Ask for one fewer and it’s true about two times in three.' },
    { head: 'Bid what you hold.', text: 'Your own dice are the only ones you know. Three 5s in your hand make “five 5s” a fair bid at a full table, and nobody else can tell.' },
    { head: 'Listen to the bids.', text: 'A player who keeps raising on 6s probably holds some. Count a little more than a third for their dice, and a little less for numbers they pass over.' },
    { head: 'Raise when the raise is safe. Call when it isn’t.', text: 'You don’t have to think a bid is false to call it. Call when every raise open to you is less likely than the bid in front of you.' },
    { head: 'A safe raise passes the problem on.', text: 'With three or four at the table, a small raise you believe in makes the next player choose. The die is lost by whoever is finally wrong, and it needn’t be you.' },
    { head: 'Fewer dice, lower bids.', text: 'Every die lost shrinks the table. A bid of four that was easy with 20 dice is a stretch with 9. Count the dice on the table before each bid.' },
    { head: 'Bluff sometimes, not always.', text: 'A bid on a number you don’t hold can pull others onto it, and then you call. Do it every round and they stop believing you.' },
    { head: 'Bid 1s with care.', text: 'A bid on 1s counts only the 1s themselves, about one die in six. It takes half as many to be a strong bid.' },
    { head: 'Save “Spot on” for small tables.', text: 'Any one exact count is a long shot with many dice hidden. With five or six dice left on the table and a bid that matches what you expect, it’s right often enough to try, and it costs every other player a die.' },
  ],
  fine: 'Hint weighs each choice by its odds from your own dice and the bids so far, the same way the Hard computer player does. It never sees dice you can’t. The Easy player goes by its own dice and trusts bids too long; Medium knows the odds; Hard also reads the bids and remembers who has bluffed.',
};
