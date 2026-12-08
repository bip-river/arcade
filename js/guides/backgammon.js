// Backgammon's strategy guide: principles only. The dice decide too much for a position
// to have one certain answer a lesson could mark right or wrong.

export const guide = {
  game: 'backgammon',
  title: 'Playing Backgammon well',
  tips: [
    { head: 'Make points, in pairs.', text: 'Two checkers on a point are safe, and the other side can’t land there. One alone can be hit and sent to the bar.' },
    { head: 'The best points are in and next to your home.', text: 'Your 5 point, 4 point and the point just outside your home block the other side’s two back checkers and give them fewer ways in from the bar.' },
    { head: 'Build a wall.', text: 'Points next to each other are worth more than points apart. Six in a row can’t be passed at all.' },
    { head: 'Hit when it costs little.', text: 'A hit takes away the pips that checker has traveled and costs the other side half a roll to come back in. Early in the game, a hit is usually right.' },
    { head: 'Count the rolls that hit you.', text: 'A checker six or fewer points in front of an enemy checker is hit by about a third to a half of all rolls. Seven or more away, far fewer. If one must stand alone, put it far away or where being hit costs little.' },
    { head: 'A checker hit early loses little.', text: 'One hit near where it started has given up only a few pips. One hit in your home has lost most of a trip around the board. Take your risks early.' },
    { head: 'Move your back checkers before they’re shut in.', text: 'The two that start farthest from home are the hardest to bring around. Moving them up together to make a point on the other side’s side keeps them safe and gives you somewhere to land.' },
    { head: 'Ahead in the count? Race.', text: 'The numbers under the board’s name say how far each side has to go. If yours is lower, get past the other side and avoid being hit. If it’s higher, stay back, hold your points and wait for a shot.' },
    { head: 'Don’t stack.', text: 'Six checkers on one point do no more than two. Spread spares where they can make new points next turn.' },
    { head: 'Taking off: fill the gaps first.', text: 'Bring every checker home before stacking the low points, and take one off with each die when you can. If the other side still has a checker waiting to hit, keep yours in pairs.' },
  ],
  fine: 'Hint shows the play the Hard computer would make. It learned by playing against itself, so it judges by what tends to win, and the dice can still prove it wrong.',
};
