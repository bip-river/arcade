// Liar's Dice: the dice, the leather cup and the players' faces, drawn as SVG in code.
// Lit from the top left and given a little depth, so they read as things on a table.
// The gradients and shadows live once in DEFS, which the game puts on its page.

const PIPS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

export const DEFS = `<svg class="ld-defs" width="0" height="0" aria-hidden="true"><defs>
<linearGradient id="ld-bone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".55" stop-color="#f1e8cf"/><stop offset="1" stop-color="#d6c8a2"/></linearGradient>
<radialGradient id="ld-pip" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4a3f38"/><stop offset=".6" stop-color="#1c1917"/><stop offset="1" stop-color="#000"/></radialGradient>
<radialGradient id="ld-pip1" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#d9584c"/><stop offset=".6" stop-color="#a52a21"/><stop offset="1" stop-color="#6d1610"/></radialGradient>
<linearGradient id="ld-leather" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b2114"/><stop offset=".28" stop-color="#9a6238"/><stop offset=".5" stop-color="#b57a48"/><stop offset=".8" stop-color="#6e4324"/><stop offset="1" stop-color="#2f1a0f"/></linearGradient>
<radialGradient id="ld-cuptop" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#b98050"/><stop offset="1" stop-color="#7a4c2a"/></radialGradient>
<radialGradient id="ld-inside" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#1a0e08"/><stop offset="1" stop-color="#4a2c18"/></radialGradient>
<filter id="ld-sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#000" flood-opacity=".5"/></filter>
<filter id="ld-sh2" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="7" stdDeviation="6" flood-color="#000" flood-opacity=".5"/></filter>
</defs></svg>`;

// A die showing v (1 to 6); 0 draws a blank die, for one not seen.
export function dieSvg(v) {
  const pips = (PIPS[v] || []).map(([x, y]) =>
    `<circle class="ld-pip" cx="${x}" cy="${y}" r="${v === 1 ? 12.5 : 9}" fill="url(#${v === 1 ? 'ld-pip1' : 'ld-pip'})" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>`).join('');
  return `<svg class="ld-die" viewBox="-10 -8 120 122" aria-hidden="true"><g filter="url(#ld-sh)"><rect x="2" y="2" width="96" height="96" rx="20" fill="url(#ld-bone)"/><rect x="8" y="8" width="84" height="84" rx="15" fill="#fbf6e6" opacity=".55"/></g>${pips}</svg>`;
}

// The cup: mouth down on the table, or tipped back toward its owner showing the inside.
export function cupSvg(tipped = false) {
  if (tipped) {
    return `<svg class="ld-cup tipped" viewBox="0 0 120 120" aria-hidden="true"><g filter="url(#ld-sh2)"><path d="M18 34 L96 14 L112 62 L40 96 Z" fill="url(#ld-leather)"/><ellipse cx="29" cy="65" rx="13" ry="32" transform="rotate(-17 29 65)" fill="url(#ld-inside)" stroke="#8a5630" stroke-width="4"/><ellipse cx="104" cy="38" rx="9" ry="25" transform="rotate(-17 104 38)" fill="url(#ld-cuptop)"/></g><path d="M34 31 L100 14" stroke="#e7cfa0" stroke-width="1.6" stroke-dasharray="4 4" opacity=".7"/></svg>`;
  }
  return `<svg class="ld-cup" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="100" rx="50" ry="13" fill="#000" opacity=".4"/><path class="ld-cup-body" d="M30 22 Q60 12 90 22 L106 96 Q60 112 14 96 Z" fill="url(#ld-leather)"/><ellipse cx="60" cy="22" rx="30" ry="8" fill="url(#ld-cuptop)"/><path d="M27 36 Q60 46 93 36" fill="none" stroke="#e7cfa0" stroke-width="1.6" stroke-dasharray="4 4" opacity=".7"/><path d="M16 88 Q60 104 104 88" fill="none" stroke="#2a160c" stroke-width="5" opacity=".6"/><path d="M38 26 Q34 60 30 92" stroke="#fff" stroke-width="5" opacity=".13" fill="none" stroke-linecap="round"/></svg>`;
}

// The three regulars. Their faces change only with what everyone at the table can see
// (whose turn it is, who just lost a die), never with what is under a cup.
export const PEOPLE = [
  { name: 'Ada', skin: '#e6b98f', hair: '#5a3a22', coat: '#3f5f7a', cut: 'M22 44 Q50 4 78 44 Q70 26 50 24 Q30 26 22 44Z' },
  { name: 'Finn', skin: '#c98f62', hair: '#1c1917', coat: '#6d2b2b', cut: 'M20 50 Q18 14 50 14 Q82 14 80 50 Q76 28 50 26 Q24 28 20 50Z' },
  { name: 'Mara', skin: '#f0cfae', hair: '#b5651d', coat: '#3d6b4f', cut: 'M18 70 Q10 14 50 12 Q90 14 82 70 Q80 34 50 28 Q20 34 18 70Z' },
];
export const MOODS = ['calm', 'thinking', 'pleased', 'sore'];
const BROW = { calm: 'M32 44 L44 44 M56 44 L68 44', thinking: 'M32 45 L44 43 M56 44 L68 44', pleased: 'M32 43 Q38 40 44 43 M56 43 Q62 40 68 43', sore: 'M32 46 L44 42 M56 42 L68 46' };
const MOUTH = { calm: 'M40 67 Q50 71 60 67', thinking: 'M43 68 L57 67', pleased: 'M38 65 Q50 77 62 65', sore: 'M40 71 Q50 64 60 71' };
export function faceSvg(i, mood = 'calm') {
  const P = PEOPLE[i % PEOPLE.length], m = MOODS.includes(mood) ? mood : 'calm';
  const eyeY = m === 'thinking' ? 54.5 : 52, eye = m === 'pleased'
    ? `<path d="M35 53 Q39 49 43 53 M57 53 Q61 49 65 53" stroke="#1c1917" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    : `<circle cx="39" cy="${eyeY}" r="3.2" fill="#1c1917"/><circle cx="61" cy="${eyeY}" r="3.2" fill="#1c1917"/>`;
  return `<svg class="ld-face-art" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#2a1c15" stroke="#c9a55b" stroke-width="3"/><clipPath id="ld-clip${i}"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#ld-clip${i})"><path d="M10 100 Q14 80 50 80 Q86 80 90 100Z" fill="${P.coat}"/><ellipse cx="50" cy="52" rx="24" ry="29" fill="${P.skin}"/><path d="${P.cut}" fill="${P.hair}"/>${eye}<path d="${BROW[m]}" stroke="${P.hair}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="${MOUTH[m]}" stroke="#7a2e22" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>`;
}
// A friend at the table has no drawn face: a brass disc with their number.
export const badgeSvg = n => `<svg class="ld-face-art" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#2a1c15" stroke="#c9a55b" stroke-width="3"/><text x="50" y="66" text-anchor="middle" font-size="46" fill="#f8f3e4" font-family="inherit">${n}</text></svg>`;

// For the launcher: two dice, one showing a red 1.
export const EMBLEM = (ink, red, paper) =>
  `<g transform="rotate(-10 22 26)"><rect x="6" y="10" width="30" height="30" rx="6" fill="${paper}"/>` +
  [[14, 18], [28, 18], [21, 25], [14, 32], [28, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${ink}" stroke="none"/>`).join('') + `</g>` +
  `<g transform="rotate(8 40 40)"><rect x="25" y="25" width="30" height="30" rx="6" fill="${paper}"/><circle cx="40" cy="40" r="4.6" fill="${red}" stroke="none"/></g>`;
