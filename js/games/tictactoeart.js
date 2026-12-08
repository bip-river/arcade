// Tic-tac-toe: the chalk drawing, shared by the game and its guide pictures.

export const center = i => [(i % 3) * 100 + 50, Math.floor(i / 3) * 100 + 50];

// Each stroke of a mark, as a path. Drawn by hand, so none is quite straight or round.
export function strokes(mark, i) {
  const [x, y] = center(i);
  return mark === 'X'
    ? [`M${x - 27} ${y - 28}q28 26 55 56`, `M${x + 28} ${y - 27}q-30 27-56 55`]
    : [`M${x + 4} ${y - 30}c-38-6-44 54-6 60 40 4 44-56 2-61`];
}

// The chalk's rough edge, and the grid, in a drawing 300 across.
export const CHALK = '<defs><filter id="ttt-chalk" filterUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="340"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter></defs>';
export const GRID = '<g class="ttt-grid" filter="url(#ttt-chalk)"><path d="M100 8q3 140-1 284M200 10q-4 150 2 282M8 100q150-4 284 1M9 200q140 4 283-2"/></g>';
