// Cat & Mouse's strategy guide: principles only, for now. They are what the search behind
// Hint does most often when it finds a catch.

export const guide = {
  game: 'catmouse',
  title: 'Playing Cat & Mouse well',
  tips: [
    { head: 'The blocks are your shelter.', text: 'A cat can’t walk through blocks. While the mouse is inside the field with no open way in, the cats can only wait at its edge.' },
    { head: 'Make a pocket, then close it.', text: 'Cats walk the shortest way to the mouse. Open a narrow gap that leads toward you, and a cat will walk into it. Then push one block across the way out.' },
    { head: 'Three squares or fewer is a catch.', text: 'A cat doesn’t have to be boxed in tight. Shut it into a space of three squares or fewer and it curls up.' },
    { head: 'Walls do half the work.', text: 'The edge of the board and the dark walls never move. A cat beside one needs fewer blocks to shut it in.' },
    { head: 'Count before you leave cover.', text: 'With the cats moving with you, the mouse takes two steps for every one of theirs. A cat four squares away needs eight of your moves to reach you.' },
    { head: 'A caught cat is a wall too.', text: 'It never moves again, and it closes off the squares around it. Use it to catch the next cat.' },
    { head: 'Short rows push easily. Long rows lock up.', text: 'A row only moves if the square past its end is empty. Keep a few gaps in the field so you can still push where you need to.' },
  ],
  fine: 'Every board has a known way to catch every cat, found by a search when the board was made. Hint follows that search. With the beat on, the cats don’t wait for you, so Hint is a guide, not a sure thing.',
};
