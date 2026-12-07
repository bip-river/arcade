// 2048's strategy guide: principles only. New tiles arrive by chance and there is no
// solver, so there is nothing a lesson could be checked against.

export const guide = {
  game: '2048',
  title: 'Playing 2048 well',
  tips: [
    { head: 'Choose a corner for your biggest tile, and keep it there.', text: 'A big tile in the middle blocks everything around it.' },
    { head: 'Use two directions, a third when you must, and avoid the fourth.', text: 'With the big tile in the bottom left, slide down and left. Sliding up is what pulls it out of its corner.' },
    { head: 'Keep the row beside the corner full.', text: 'A full row can’t shift sideways, so the corner tile stays put when you slide along it.' },
    { head: 'Line the tiles up in order.', text: 'Largest in the corner, the next beside it, and so on down the row. Then one join sets off the next.' , fig: {
      kind: 'tiles', mode: 'still', alt: 'Tiles from 512 in the bottom corner, in a snake of falling size',
      board: [0, 0, 0, 2, 2, 0, 0, 0, 4, 8, 16, 32, 512, 256, 128, 64],
      steps: [
        { say: 'Biggest in the corner, then each next one beside it, turning at the end of the row. A join at the tail sets off the next one up the chain.',
          ring: [12], num: { 12: 1, 13: 2, 14: 3, 15: 4, 11: 5, 10: 6, 9: 7, 8: 8, 4: 9 } },
      ],
    } },
    { head: 'Don’t take a join that breaks the order.', text: 'A small join far from the corner is rarely worth a move in the wrong direction.' },
    { head: 'If you’re forced the wrong way, fix it right away.', text: 'Undo takes back only one move, so repair the corner on your very next slide.' },
  ],
  fine: 'Hint uses the same rule of thumb as this guide: keep the board open and the biggest tile in a corner. It doesn’t look ahead.',
};
