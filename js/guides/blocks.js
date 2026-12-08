// Blocks' strategy guide: principles only. The shapes come at random and the game has no
// end to reach, so there is no position a lesson could settle for certain.

export const guide = {
  game: 'blocks',
  title: 'Playing Blocks well',
  tips: [
    { head: 'Keep the top flat.', text: 'A flat surface takes any shape. Every bump or pit is a place only some shapes fit, and the more of those you have, the more often a shape has nowhere good to go.' },
    { head: 'Don’t cover a gap.', text: 'An empty square with a block over it can’t be filled until everything above it clears. One covered gap can hold up three or four rows.' },
    { head: 'Look at the shapes to come.', text: 'Three are shown. Before you set this one down, check that the next one still has a flat place afterward.' },
    { head: 'Use the small shapes for repairs.', text: 'The two and the corner fill pits that nothing else fits. When one comes, look for the worst spot on the surface before you look for a row.' },
    { head: 'Keep the long bar.', text: 'Leave one column open at a side, build the rest up evenly, and hold the bar of four in Keep. Dropped into the open column it clears four rows at once, which scores seven times as much as one row.' },
    { head: 'Or keep the shape that doesn’t fit.', text: 'Keep is also a way out. When the falling shape would leave a gap wherever it goes, set it aside and take the next one.' },
    { head: 'Stay low when it gets fast.', text: 'Points rise with the level, but so does the speed. From about level 5, clear rows as they come and give up on big clears. Height is time to think.' },
    { head: 'Slide under an overhang.', text: 'A shape that has landed can still slide for a moment. Lower it beside an overhang, then slide it under to fill a gap a straight drop can’t reach.' },
  ],
  fine: 'Hint weighs each place a straight drop can reach by the stack it would leave: rows cleared, gaps covered, height and bumps. It also checks that the next shape would still have a good place. It doesn’t look at Keep, at slides under an overhang, or more than one shape ahead.',
};
