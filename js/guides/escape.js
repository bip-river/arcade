// Escape's strategy guide: principles only. Every room is fixed and Hint knows the way
// out of each, so lessons would only repeat it.

export const guide = {
  game: 'escape',
  title: 'Playing Escape well',
  tips: [
    { head: 'Read the room before you walk.', text: 'The whole room shows dimly. Find the stairs, then trace back: which door or gate stands in the way, and what opens it?' },
    { head: 'Count doors against keys.', text: 'A key works once. When a color has more doors than keys, some of those doors are never meant to open. Work out which one leads on.' },
    { head: 'A switch does two things.', text: 'It opens the shut gates and shuts the open ones. Before you step on it, check what will close behind you.' },
    { head: 'Do what a gate is hiding first.', text: 'If a key sits behind an open gate, fetch it before you touch a switch. It may be harder to reach afterward.' },
    { head: 'Stepping on a switch twice puts the gates back.', text: 'Walk off and on again to undo a flip. If a switch sits in a corridor, every trip through it flips the gates.' },
    { head: 'Hold the phone level to stop.', text: 'The walker never slides on. Near a door you don’t want to open, level the phone and turn away. A door only opens if you lean into it for a moment.' },
    { head: 'Use Undo freely.', text: 'It takes back one key, door or switch at a time, as far back as the start of the room. A wrong door costs nothing but the walk.' },
  ],
  fine: 'Hint searches the whole room from where you stand. It shows the next key, door or switch on the way out that needs the fewest of them, and it says so when there’s no way out from here.',
};
