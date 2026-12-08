// Liar's Dice: the dice and the cup, drawn as SVG. Colors come from css/liarsdice.css, so one
// drawing serves every look.

const PIPS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

// A die showing v (1 to 6); 0 draws a blank die, for one not seen.
export function dieSvg(v) {
  const pips = (PIPS[v] || []).map(([x, y]) => `<circle class="ld-pip${v === 1 ? ' one' : ''}" cx="${x - 2}" cy="${y - 2}" r="${v === 1 ? 12 : 9}"/>`).join('');
  return `<svg class="ld-die" viewBox="0 0 100 100" aria-hidden="true"><rect class="ld-die-edge" x="8" y="9" width="88" height="88" rx="16"/><rect class="ld-die-face" x="4" y="4" width="88" height="88" rx="16"/>${pips}</svg>`;
}

export function cupSvg() {
  return `<svg class="ld-cup" viewBox="0 0 100 100" aria-hidden="true"><path class="ld-cup-body" d="M24 14h52l10 72H14z"/><path class="ld-cup-band" d="M16.500 76h67"/></svg>`;
}

// For the launcher: two dice, one showing a red 1.
export const EMBLEM = (ink, red, paper) =>
  `<g transform="rotate(-10 22 26)"><rect x="6" y="10" width="30" height="30" rx="6" fill="${paper}"/>` +
  [[14, 18], [28, 18], [21, 25], [14, 32], [28, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${ink}" stroke="none"/>`).join('') + `</g>` +
  `<g transform="rotate(8 40 40)"><rect x="25" y="25" width="30" height="30" rx="6" fill="${paper}"/><circle cx="40" cy="40" r="4.6" fill="${red}" stroke="none"/></g>`;
