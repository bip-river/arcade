// 2048's strategy guide: principles only. New tiles arrive by chance and there is no
// solver, so there is nothing a lesson could be checked against.

export const guide = {
  game: '2048',
  title: 'Playing 2048 well',
  tips: [
    { head: 'Choose a corner for your biggest tile, and keep it there.', text: 'A big tile in the middle blocks everything around it.' },
    { head: 'Use two directions, a third when you must, and avoid the fourth.', text: 'With the big tile in the bottom left, slide down and left. Sliding up is what pulls it out of its corner.' },
    { head: 'Keep the row beside the corner full.', text: 'A full row cannot shift sideways, so the corner tile stays put when you slide along it.' },
    { head: 'Line the tiles up in order.', text: 'Largest in the corner, the next beside it, and so on down the row. Then one join sets off the next.' },
    { head: 'Don’t take a join that breaks the order.', text: 'A small join far from the corner is rarely worth a move in the wrong direction.' },
    { head: 'If you are forced the wrong way, go straight back.', text: 'Undo takes back one move only, so repair the corner on the very next slide.' },
  ],
};
