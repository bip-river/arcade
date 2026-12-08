// Liar's Dice figures for How to play and the guide: your dice along the bottom, another
// player's along the top (blank until they are shown), and the bid between them. Counts
// come from the game's own rule for what a die counts as, so a picture can't miscount.
//
//   mine, theirs  the dice, such as [5, 5, 2, 1, 3]
//   wild          whether a 1 counts as any number (as the game is set)
//   script        steps, each { say, ... } with any of:
//                   bid: [4, 5]     the bid shown becomes "four 5s"
//                   reveal: true    their dice are turned up
//                   count: 5        every die showing that counts as a 5 is circled (and the bid is judged)
//                   lose: 'them' | 'you'   that side's last die is taken away
//                   ring: [0, 1]    circle some of your dice;  dim: true  hide the bid

import { dieSvg } from '../games/liarsdiceart.js';
import { counts } from '../games/liarsdicerules.js';

const W = 120, Y = { theirs: 13, bid: 39, mine: 66 };
const die = (v, size = 16) => dieSvg(v).replace('<svg class="ld-die"', `<svg x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}"`);
const xs = n => Array.from({ length: n }, (_, i) => W / 2 + (i - (n - 1) / 2) * 19);

export function ldFig({ mine = [], theirs = [], wild = true, script, mode = 'play', alt, start, still, stepMs }) {
  const items = {}, steps = [];
  mine.forEach((v, i) => { items['m' + i] = { svg: die(v), at: [xs(mine.length)[i], Y.mine], box: [18, 18] }; });
  theirs.forEach((v, i) => { items['t' + i] = { svg: die(0), at: [xs(theirs.length)[i], Y.theirs], box: [18, 18] }; });
  let bid = null, shown = false, nm = mine.length, nt = theirs.length, total = null;
  const G = { wild };
  for (const s of script) {
    const st = { say: s.say, set: {}, ring: (s.ring || []).map(i => 'm' + i), ok: [], bad: [] };
    if (s.bid) bid = s.bid;
    if (s.dim) bid = null;
    if (s.reveal) { shown = true; theirs.forEach((v, i) => { st.set['t' + i] = { svg: die(v) }; }); }
    if (s.count) {
      const hit = [...mine.slice(0, nm).map((v, i) => [v, 'm' + i]), ...(shown ? theirs.slice(0, nt).map((v, i) => [v, 't' + i]) : [])].filter(([v]) => counts(G, v, s.count));
      st.ok = hit.map(h => h[1]);
      total = hit.length;
    }
    if (s.lose === 'them') st.set['t' + --nt] = { hide: true };
    if (s.lose === 'you') st.set['m' + --nm] = { hide: true };
    let marks = '';
    if (bid) {
      marks += `<rect x="${W / 2 - 27}" y="${Y.bid - 11}" width="54" height="22" rx="5" fill="#0000004d"/>` +
        `<text x="${W / 2 - 6}" y="${Y.bid + 5.5}" text-anchor="end" font-size="16" font-weight="700" fill="#f8f3e4">${bid[0]} ×</text>` +
        `<g transform="translate(${W / 2 + 8} ${Y.bid})">${die(bid[1], 15)}</g>`;
    }
    st.marks = marks;
    steps.push(st);
  }
  return { kind: 'scene', mode, alt, start, still, stepMs, view: [0, theirs.length ? 0 : 26, W, theirs.length ? 79 : 53], ground: '', items, steps, maxW: 320, tapR: 6, cls: 'fig-ld', end: { bid, total, mine: nm, theirs: nt } };
}
