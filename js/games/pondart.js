// Drawings for the pond's visitors and scenes (js/games/pond.js): the turtle, the dragonfly,
// blossom petals, the lotus, paper lanterns, the moon's reflection and food pellets. Each is
// SVG markup, drawn at its own small scale around 0,0; the pond places and moves them.
// Colours that change between day and night are classes, set in css/pond.css.

const n = v => +v.toFixed(2);

// Shared gradients, added once to the pond's <defs>.
export const DEFS = `
<radialGradient id="pa-shell" cx=".42" cy=".38" r=".75"><stop offset="0" class="sh-a"/><stop offset=".65" class="sh-b"/><stop offset="1" class="sh-c"/></radialGradient>
<radialGradient id="pa-scute" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="pa-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="wg-a"/><stop offset=".55" class="wg-b"/><stop offset="1" class="wg-c"/></linearGradient>
<linearGradient id="pa-iris" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe0ff"/><stop offset=".3" stop-color="#b48cff"/><stop offset=".55" stop-color="#ffd27f"/><stop offset=".8" stop-color="#8fffc0"/><stop offset="1" stop-color="#7fe0ff"/></linearGradient>
<linearGradient id="pa-abdo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ab-a"/><stop offset="1" class="ab-b"/></linearGradient>
<radialGradient id="pa-eye" cx=".35" cy=".35" r=".7"><stop offset="0" class="ey-a"/><stop offset="1" class="ey-b"/></radialGradient>
<linearGradient id="pa-petal" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="pt-a"/><stop offset=".6" class="pt-b"/><stop offset="1" class="pt-c"/></linearGradient>
<linearGradient id="pa-lotus" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="lo-a"/><stop offset=".55" class="lo-b"/><stop offset="1" class="lo-c"/></linearGradient>
<radialGradient id="pa-pad" cx=".42" cy=".42" r=".7"><stop offset="0" class="pd-a"/><stop offset="1" class="pd-b"/></radialGradient>
<radialGradient id="pa-lamp" cx=".5" cy=".45" r=".6"><stop offset="0" class="lp-a"/><stop offset=".7" class="lp-b"/><stop offset="1" class="lp-c"/></radialGradient>
<radialGradient id="pa-glow" cx=".5" cy=".5" r=".5"><stop offset="0" class="gl-a"/><stop offset="1" class="gl-b"/></radialGradient>
<radialGradient id="pa-pellet" cx=".35" cy=".32" r=".7"><stop offset="0" class="pe-a"/><stop offset=".6" class="pe-b"/><stop offset="1" class="pe-c"/></radialGradient>
<radialGradient id="pa-shade" cx=".5" cy=".5" r=".5"><stop offset="0" class="ps-a"/><stop offset=".6" class="ps-b"/><stop offset="1" class="ps-c"/></radialGradient>
<linearGradient id="pa-lily" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="li-a"/><stop offset=".55" class="li-b"/><stop offset="1" class="li-b"/></linearGradient>
<filter id="pa-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
<radialGradient id="pa-foam" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".6" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;

// ---- the turtle: seen from above, head toward -y. The head is its own group (class
// "t-head") so it can look about.
function turtle() {
  // carapace: an oval with a slightly pinched front, five plates down the middle, four
  // each side, and a ring of small plates round the rim
  const rx = 17, ry = 21;
  let rim = '';
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    rim += `M${n(x * 0.82)} ${n(y * 0.82)}L${n(x)} ${n(y)}`;
  }
  const mid = [[-14, 6.5], [-7, 7.5], [0, 7.8], [7, 7.3], [13.5, 6]].map(([y, w], i) => {
    const h = i === 0 || i === 4 ? 3.2 : 3.6;
    return `M${n(-w / 2)} ${n(y - h)}L${n(w / 2)} ${n(y - h)}L${n(w / 2 + 1.2)} ${n(y)}L${n(w / 2)} ${n(y + h)}L${n(-w / 2)} ${n(y + h)}L${n(-w / 2 - 1.2)} ${n(y)}Z`;
  }).join('');
  const side = s => [[-10, 9.5], [-3.5, 11.5], [3.5, 11.5], [10, 9.5]].map(([y, x], i) => {
    const x0 = s * 4.6, x1 = s * (x + 3.2);
    return `M${n(x0)} ${n(y - 3.4)}L${n(x1)} ${n(y - 3.8 + i * 0.3)}L${n(x1 + s * 0.6)} ${n(y + 3.6)}L${n(x0)} ${n(y + 3.4)}`;
  }).join('');
  const flipper = (x, y, a, front) => `<g class="t-fl" data-x="${x}" data-y="${y}" data-a="${a}"${front ? ' data-front="1"' : ''} transform="translate(${x} ${y}) rotate(${a})"><path class="t-skin" d="${front ? 'M-3 0C-4.5 6-3 13 0 16 3 13 4.5 6 3 0Z' : 'M-3 0C-4 4-3 9 0 11 3 9 4 4 3 0Z'}"/><path class="t-line" d="M-1.6 ${front ? 9 : 6}h3.2M-1.8 ${front ? 5 : 3.5}h3.6"/><path class="t-claw" d="M-1.5 ${front ? 15.5 : 10.5}l-.6 1.6M0 ${front ? 16 : 11}v1.8M1.5 ${front ? 15.5 : 10.5}l.6 1.6"/></g>`;
  return `<path class="t-skin" d="M-1.6 19C-1.2 24 0 27 .6 28 1 25 1.6 22 1.6 19Z"/>
${flipper(-13, -11, 130, true)}${flipper(13, -11, -130, true)}${flipper(-11, 13, 45, false)}${flipper(11, 13, -45, false)}
<g class="t-head"><path class="t-skin" d="M-4.2-18C-5-23-4-27.5 0-29.5 4-27.5 5-23 4.2-18Z"/><path class="t-stripe" d="M-2.4-19C-2.8-23-2-26.5-.6-28.4M2.4-19C2.8-23 2-26.5.6-28.4"/><circle class="t-eye" cx="-2.9" cy="-25.6" r="1"/><circle class="t-eye" cx="2.9" cy="-25.6" r="1"/><circle class="t-glint" cx="-2.6" cy="-26" r=".35"/><circle class="t-glint" cx="3.2" cy="-26" r=".35"/></g>
<ellipse class="t-shell" rx="${rx}" ry="${ry}" fill="url(#pa-shell)"/>
<path class="t-plates" d="${mid}${side(1)}${side(-1)}${rim}"/>
<ellipse rx="${rx}" ry="${ry}" fill="url(#pa-scute)"/>
<ellipse class="t-rim" rx="${rx}" ry="${ry}"/>
<ellipse class="t-wet" cx="-5" cy="-8" rx="4.5" ry="2" transform="rotate(-35 -5 -8)"/>`;
}
export const TURTLE = turtle();

// ---- the dragonfly: head toward -y, wings spread. 40 units long.
function dragonfly() {
  const wing = (s, front) => {
    const L = front ? 22 : 20, w = front ? 4.4 : 5.4, y0 = front ? -4 : 0.6, a = front ? -8 : 8;
    let veins = '';
    for (let i = 1; i < 7; i++) veins += `M${n(s * L * i / 7)} ${n(-w * 0.65)}L${n(s * L * (i + 0.4) / 7)} ${n(w * 0.55)}`;
    return `<g transform="translate(${s * 1.6} ${y0}) rotate(${s * a})"><path class="d-wing" d="M0-1C${s * 6}-${w} ${s * L * .6}-${w * 1.05} ${s * L}-${w * .5}C${s * (L + 1.5)} 0 ${s * L} ${w * .6} ${s * L * .7} ${w * .75}C${s * L * .4} ${w * .9} ${s * 4} ${w * .8} 0 1.4Z" fill="url(#pa-wing)"/><path class="d-iris" d="M0-1C${s * 6}-${w} ${s * L * .6}-${w * 1.05} ${s * L}-${w * .5}C${s * (L + 1.5)} 0 ${s * L} ${w * .6} ${s * L * .7} ${w * .75}C${s * L * .4} ${w * .9} ${s * 4} ${w * .8} 0 1.4Z" fill="url(#pa-iris)"/><path class="d-vein" d="M0 0L${s * L * .97} ${n(-w * .3)}${veins}"/><path class="d-stig" d="M${n(s * L * .8)} ${n(-w * .72)}l${s * 2.4} .3"/></g>`;
  };
  let segs = '';
  for (let i = 0; i < 8; i++) segs += `M-1.2 ${n(6 + i * 2.9)}h2.4`;
  return `<g class="d-wings">${wing(-1, true)}${wing(1, true)}${wing(-1, false)}${wing(1, false)}</g>
<g class="d-tail"><path class="d-abdo" d="M-1.3 3C-1.5 12-1.1 22-.7 29.5-.4 31 .4 31 .7 29.5 1.1 22 1.5 12 1.3 3Z" fill="url(#pa-abdo)"/>
<path class="d-seg" d="${segs}"/></g>
<ellipse class="d-thorax" cy="-1" rx="2.6" ry="4.6"/>
<g class="d-head"><circle cy="-7" r="2.2" class="d-face"/><circle cx="-1.9" cy="-7.4" r="2.1" fill="url(#pa-eye)"/><circle cx="1.9" cy="-7.4" r="2.1" fill="url(#pa-eye)"/>
<circle class="d-glint" cx="-2.4" cy="-8.1" r=".55"/><circle class="d-glint" cx="1.4" cy="-8.1" r=".55"/></g>`;
}
export const DRAGONFLY = dragonfly();

// ---- a cherry petal: rounded, with the notch at its tip and a faint vein. About 12 long.
export const PETAL = `<path class="pt" d="M0 6C-3.2 5-5.4 1.4-5 -2 -4.7-4.6-2.6-6.2-1-6.3L0-5 1-6.3C2.6-6.2 4.7-4.6 5-2 5.4 1.4 3.2 5 0 6Z" fill="url(#pa-petal)"/><path class="pt-vein" d="M0 5.2C-.2 2-.1-1.5 0-4.6"/>`;

// ---- the lotus, on its own pad: petals in three rings (class "bloom" opens them).
function lotus() {
  const petal = (a, len, w, cls) => `<path class="${cls}" d="M0 0C${w} ${-len * .25} ${w * .8} ${-len * .75} 0 ${-len}C${-w * .8} ${-len * .75} ${-w} ${-len * .25} 0 0Z" transform="rotate(${a})" fill="url(#pa-lotus)"/><path class="lo-vein" d="M0 ${-len * .15}V${n(-len * .85)}" transform="rotate(${a})"/>`;
  let outer = '', mid = '', inner = '';
  for (let i = 0; i < 9; i++) outer += petal(i * 40 + 6, 19, 6.2, 'lo-p');
  for (let i = 0; i < 7; i++) mid += petal(i * 51 + 26, 14, 5, 'lo-p');
  for (let i = 0; i < 5; i++) inner += petal(i * 72 + 10, 9, 3.8, 'lo-p');
  let seeds = '';
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; seeds += `<circle class="lo-seed" cx="${n(Math.cos(a) * 1.8)}" cy="${n(Math.sin(a) * 1.8)}" r=".55"/>`; }
  let veins = '';
  for (let i = 0; i < 15; i++) { const a = 0.2 + i / 14 * (Math.PI * 2 - 0.4); veins += `M${n(Math.cos(a) * 3)} ${n(Math.sin(a) * 3)}L${n(Math.cos(a) * 23)} ${n(Math.sin(a) * 23)}`; }
  return `<g class="lo-padg"><path class="lo-shadow" d="M0 0 24.4 4A24.7 24.7 0 1 1 24.4-4Z" transform="translate(1.5 3)"/><path class="lo-pad" d="M0 0 24.4 4A24.7 24.7 0 1 1 24.4-4Z" fill="url(#pa-pad)"/><path class="lo-padvein" d="${veins}"/><path class="lo-padrim" d="M0 0 24.4 4A24.7 24.7 0 1 1 24.4-4Z"/></g>
<g class="bloom"><g class="lo-o">${outer}</g><g class="lo-m">${mid}</g><g class="lo-i">${inner}</g><circle class="lo-heart" r="3"/>${seeds}</g>`;
}
export const LOTUS = lotus();

// ---- a paper lantern floating on the water: its glow on the water, the lamp with its
// ribs and black caps, a flame showing through.
function lantern() {
  let ribs = '';
  for (let i = 1; i < 6; i++) { const y = -9 + i * 3, w = 7.6 * Math.sqrt(1 - ((y + 0.5) / 10.5) ** 2); ribs += `M${n(-w)} ${n(y)}Q0 ${n(y + 0.9)} ${n(w)} ${n(y)}`; }
  return `<ellipse class="la-glow" rx="30" ry="18" cy="6" fill="url(#pa-glow)"/>
<ellipse class="la-shadow" rx="8" ry="3" cy="10.5"/>
<path class="la-body" d="M-5-9.5C-8.5-8-8.6 7.5-5 9.5H5C8.6 7.5 8.5-8 5-9.5Z" fill="url(#pa-lamp)"/>
<path class="la-rib" d="${ribs}"/>
<path class="la-edge" d="M-5-9.5C-8.5-8-8.6 7.5-5 9.5H5C8.6 7.5 8.5-8 5-9.5Z"/>
<rect class="la-cap" x="-4.6" y="-11.6" width="9.2" height="2.4" rx=".8"/><rect class="la-cap" x="-4.6" y="9.2" width="9.2" height="2.4" rx=".8"/>
<path class="la-ring" d="M-2-11.6C-2-14.5 2-14.5 2-11.6"/>`;
}
export const LANTERN = lantern();

// ---- the moon's reflection: a pale disc broken by the water into slivers, in a soft halo.
// Each sliver (class "mo-s") shimmers on its own (css/pond.css).
function moon() {
  // rows of light, each a tapered sliver, broken and shifted as the water moves; softened
  let s = '';
  const rows = 13, R = [0.9, 0.7, 1, 0.8, 0.95, 0.75, 1, 0.85, 0.7, 0.95, 0.8, 0.9, 0.75];
  for (let i = 0; i < rows; i++) {
    const y = -16 + i * 2.7, half = 15 * Math.sqrt(Math.max(0, 1 - (y / 17) ** 2)), off = Math.sin(i * 2.3) * 2.2, w = half * R[i];
    const edge = 1 - Math.abs(y) / 17;
    s += `<ellipse class="mo-s" style="animation-delay:${-(i * 0.41).toFixed(2)}s;opacity:${n(0.45 + 0.5 * edge)}" cx="${n(off)}" cy="${n(y)}" rx="${n(w)}" ry="${n(0.7 + 0.35 * edge)}"/>`;
    if (i % 2) s += `<ellipse class="mo-s thin" style="animation-delay:${-(i * 0.57).toFixed(2)}s" cx="${n(off + (i % 4 === 1 ? 1 : -1) * (w + 4 + i % 3 * 2))}" cy="${n(y + 0.4)}" rx="${n(2 + i % 3)}" ry=".45"/>`;
  }
  return `<svg viewBox="-40 -26 80 52" aria-hidden="true"><defs><radialGradient id="mo-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6dc" stop-opacity=".28"/><stop offset=".45" stop-color="#fff3cc" stop-opacity=".1"/><stop offset="1" stop-color="#fff3cc" stop-opacity="0"/></radialGradient><filter id="mo-soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation=".45"/></filter></defs><ellipse rx="40" ry="26" fill="url(#mo-glow)"/><g filter="url(#mo-soft)">${s}</g></svg>`;
}
export const MOON = moon();

// ---- a lily pad, floating (js/games/pond.js rocks and carries it): a disc with its notch,
// a light middle, veins, a lifted rim, a highlight and a bead of water; in flower, a water
// lily on it (two rings of pointed petals, white flushing pink, a gold heart); or a bud
// beside it. Drawn round, at radius r; the pond flattens it onto the water. Returns the pad,
// and the flower or bud, which ride on it but stand up off it.
function rnd(seed) { let a = seed; return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296; }
export function PAD(r, seed, flower, bud) {
  const R = rnd(seed), notch = 0.2, a0 = notch / 2, a1 = Math.PI * 2 - notch / 2;
  const P = a => [Math.cos(a) * r, Math.sin(a) * r];
  const [sx, sy] = P(a0), [ex, ey] = P(a1);
  const disc = `M0 0L${n(sx)} ${n(sy)}A${r} ${r} 0 1 1 ${n(ex)} ${n(ey)}Z`;
  let veins = '';
  for (let i = 0; i < 17; i++) {
    const a = a0 + 0.08 + (a1 - a0 - 0.16) * i / 16, bend = (R() - 0.5) * 0.12, [vx, vy] = P(a), [mx, my] = P(a + bend);
    veins += `M${n(Math.cos(a) * r * .1)} ${n(Math.sin(a) * r * .1)}Q${n(mx * .55)} ${n(my * .55)} ${n(vx * .93)} ${n(vy * .93)}`;
  }
  const pad = `<path class="lo-pad" d="${disc}" fill="url(#pa-pad)"/>
<path class="pd-vein" d="${veins}" stroke-width="${n(r / 60)}"/>
<path class="pd-rim" d="${disc}" stroke-width="${n(r / 22)}"/>
<path class="pd-edge" d="${disc}" stroke-width="${n(r / 70)}"/>
<ellipse class="pd-hi" cx="${n(-r * .3)}" cy="${n(-r * .35)}" rx="${n(r * .32)}" ry="${n(r * .14)}" transform="rotate(-30)"/>
<circle class="pd-dew" cx="${n(r * .32)}" cy="${n(r * .2)}" r="${n(r * .035)}"/>`;
  let top = '';
  if (flower) {
    const q = r * .42, petal = (a, len, w) => `<path class="li-p" d="M0 0C${n(w)} ${n(-len * .3)} ${n(w * .7)} ${n(-len * .8)} 0 ${n(-len)}C${n(-w * .7)} ${n(-len * .8)} ${n(-w)} ${n(-len * .3)} 0 0Z" transform="rotate(${a})" fill="url(#pa-lily)"/>`;
    let p = '';
    for (let i = 0; i < 10; i++) p += petal(i * 36 + 8, q, q * .24);
    for (let i = 0; i < 8; i++) p += petal(i * 45 + 24, q * .72, q * .2);
    for (let i = 0; i < 6; i++) p += petal(i * 60 + 4, q * .45, q * .16);
    let st = '';
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; st += `<circle class="li-st" cx="${n(Math.cos(a) * q * .13)}" cy="${n(Math.sin(a) * q * .13)}" r="${n(q * .03)}"/>`; }
    top = `<g class="li" transform="translate(${n(r * .08)} ${n(-r * .03)})"><ellipse class="li-shadow" rx="${n(q * 1.15)}" ry="${n(q * .75)}" cy="${n(q * .2)}" fill="url(#pa-shade)"/><g class="li-bloom" transform="scale(1 .7)">${p}<circle class="li-heart" r="${n(q * .16)}"/>${st}</g></g>`;
  } else if (bud) {
    top = `<g class="li" transform="translate(${n(r * .95)} ${n(r * .2)}) rotate(-20)"><ellipse class="li-budb" rx="${n(r * .1)}" ry="${n(r * .2)}"/><path class="li-budl" d="M0 ${n(-r * .2)}C${n(r * .07)} ${n(-r * .05)} ${n(r * .06)} ${n(r * .12)} 0 ${n(r * .18)}"/><ellipse class="li-stem" rx="${n(r * .05)}" ry="${n(r * .09)}" cy="${n(r * .18)}"/></g>`;
  }
  return { pad, top };
}

// ---- visitors for the pond's easter eggs (js/games/pondplay.js) ----

// A frog seen from above, head toward -y, legs folded, about 20 units long.
export const FROG = `<g class="fr">
<g class="fr-hind"><path class="fr-leg" d="M-5 4C-11 2-13 8-10 11-8 13-5 11-6 9M5 4C11 2 13 8 10 11 8 13 5 11 6 9"/>
<path class="fr-foot" d="M-10 11l-3 1.6M-10 11l-1.6 2.8M10 11l3 1.6M10 11l1.6 2.8"/></g>
<path class="fr-leg" d="M-4-3C-8-4-9-1-8 1M4-3C8-4 9-1 8 1"/>
<path class="fr-foot" d="M-8 1l-2.2 .8M8 1l2.2 .8"/>
<path class="fr-tongue" d="M0-10V-17" style="opacity:0"/>
<g class="fr-torso"><path class="fr-body" d="M0-10C4.5-10 6.5-6 6.5-1 6.5 5 4 9 0 9-4 9-6.5 5-6.5-1-6.5-6-4.5-10 0-10Z"/>
<path class="fr-back" d="M-2.6-3C-1.6-1-1.8 3-2.4 6M2.6-3C1.6-1 1.8 3 2.4 6"/></g>
<circle class="fr-eye" cx="-3.4" cy="-7.4" r="1.8"/><circle class="fr-eye" cx="3.4" cy="-7.4" r="1.8"/>
<circle class="fr-pupil" cx="-3.6" cy="-7.8" r=".8"/><circle class="fr-pupil" cx="3.2" cy="-7.8" r=".8"/>
<circle class="fr-lid" cx="-3.4" cy="-7.4" r="1.9" style="opacity:0"/><circle class="fr-lid" cx="3.4" cy="-7.4" r="1.9" style="opacity:0"/>
</g>`;

// A kingfisher diving, seen from above: wings half folded, beak toward -y, about 40 units.
export const KINGFISHER = `<g class="kf">
<path class="kf-wing" d="M-3-2C-12-4-19 2-20 7-14 6-8 6-3 6ZM3-2C12-4 19 2 20 7 14 6 8 6 3 6Z"/>
<path class="kf-back" d="M0-12C4-12 5-6 5 0 5 8 3 14 0 18-3 14-5 8-5 0-5-6-4-12 0-12Z"/>
<path class="kf-stripe" d="M0-9V14"/>
<path class="kf-beak" d="M-1.4-12L0-22 1.4-12Z"/>
<path class="kf-cheek" d="M-4.6-8C-3.8-6-3.8-4-4.6-2M4.6-8C3.8-6 3.8-4 4.6-2"/>
<path class="kf-tail" d="M-2 16L0 23 2 16Z"/>
</g>`;

// A maple leaf, floating, about 14 units across.
export const MAPLE = `<path class="mp" d="M0 7L.6 3.6 4.2 5.2 3.4 2.6 7 1.2 5 0 6.2-3.2 3.2-2.6 2.6-5 1-2.8 0-7-1-2.8-2.6-5-3.2-2.6-6.2-3.2-5 0-7 1.2-3.4 2.6-4.2 5.2-.6 3.6Z"/><path class="mp-vein" d="M0 6V-5M0 1L4.6-1.6M0 1L-4.6-1.6M0 3L3 4M0 3L-3 4"/>`;
