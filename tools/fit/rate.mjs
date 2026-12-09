// Rates every game and Score pairing on the seven fit criteria (music-principles: envelope,
// pace, focus, material, arc, wear, overlap), each 1 to 3, and draws up a shortlist per
// game: its suggested Score, then the best fits, plus a calm Score under a frantic game
// when one stands out (a contrast that lowers the stress). Reads $OUT/scores.json from
// measure.mjs; writes $OUT/grid.json.   node tools/fit/rate.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { GAMES } from './games.mjs';
import { SUGGESTED } from '../../js/scores/suggested.js';

const OUT = process.env.OUT || '/tmp/fit';
const M = Object.fromEntries(JSON.parse(readFileSync(`${OUT}/scores.json`)).map(r => [r.id, r]));

// Each Score's world (what its instruments and name call up) and mood. Judgment.
export const WORLD = {
  parlour: ['wood', 'indoor', 'cards', 'paper', 'table'],
  stillwater: ['water', 'stone', 'eastasian', 'zen', 'metal'],
  workshop: ['wood', 'toy', 'craft'],
  snowfall: ['glass', 'snow', 'night', 'mountain'],
  gardenatdusk: ['water', 'garden', 'ivory', 'nature', 'brass'],
  pond: ['water', 'eastasian', 'nature', 'night', 'ink'],
  overture: ['grand', 'theatre', 'ancient'],
  nocturne: ['night', 'paper', 'indoor', 'cards'],
  pizzicato: ['chalk', 'playful', 'school', 'paper'],
  alpine: ['snow', 'mountain', 'outdoor', 'wood', 'pine'],
  pastorale: ['garden', 'nature', 'outdoor', 'wood'],
  ballroom: ['grand', 'glass', 'indoor', 'dance'],
  processional: ['grand', 'stone', 'ancient', 'sacred'],
  musicbox: ['toy', 'metal', 'clock', 'glass'],
  cathedral: ['stone', 'sacred', 'stained', 'glass', 'ancient'],
  invention: ['wood', 'intellect', 'ivory', 'table'],
  clockwork: ['clock', 'metal', 'brass', 'toy'],
  fizz: ['playful', 'glass', 'bubbles', 'bright', 'toy'],
  barndance: ['rural', 'fair', 'wood', 'dance', 'playful'],
  harbour: ['water', 'outdoor', 'rural', 'wood'],
  silentpicture: ['ink', 'paper', 'film', 'playful'],
  tavern: ['tavern', 'wood', 'dice', 'people', 'table'],
  frontporch: ['wood', 'porch', 'rural', 'table'],
  courtyard: ['stone', 'mediterranean', 'leather', 'sun', 'table'],
  mesa: ['stone', 'outdoor', 'ancient', 'sun', 'nature'],
  island: ['sun', 'water', 'table', 'playful'],
  sunday: ['indoor', 'night', 'table'],
  veranda: ['wood', 'garden', 'sun', 'outdoor'],
  noir: ['ink', 'night', 'mystery', 'paper'],
  rainyday: ['night', 'water', 'indoor', 'paper'],
  bluehour: ['night', 'metal', 'mystery'],
  cafe: ['paper', 'table', 'people', 'outdoor'],
  cabinet: ['digital', 'playful', 'toy'],
  neon: ['digital', 'night', 'glass', 'numbers'],
  countdown: ['digital', 'clock', 'tension', 'mystery'],
  starfield: ['digital', 'night', 'glass', 'zen'],
  stack: ['digital', 'toy', 'enamel', 'playful'],
  anthem: ['water', 'eastasian', 'nature', 'ink'],
};
// Scores whose harmony leans dark or unsettled (for games built on risk or a clock).
const TENSE = new Set(['noir', 'countdown', 'nocturne', 'rainyday', 'bluehour', 'starfield', 'stillwater', 'snowfall']);
// Recorded leads that are bowed, blown or held (whatever the attack measures).
const HELD = new Set(['organ', 'clarinet', 'flute', 'violas', 'violins', 'fiddle', 'horn', 'sax', 'naflute', 'accordion', 'synthLead', 'glass']);

export function shape(m) {
  const v = m.lead.voice;
  if (HELD.has(v) || m.lead.attack >= 0.1) return 'held';
  return m.lead.hold >= 0.45 ? 'ringing' : 'plucked';
}
const busy = m => m.idle.perSec + 3 * m.idle.high;
const clamp3 = x => Math.max(1, Math.min(3, x));

export function rate(g, m) {
  const G = GAMES[g], sh = shape(m), slow = G.mpm <= 15, quick = G.mpm >= 50 || G.frantic;
  const c = {};
  // 1 envelope: plucked/struck for discrete moves, held for flowing; slow games can carry a held line
  c.envelope = G.motion === 'discrete' ? (sh === 'plucked' ? 3 : sh === 'ringing' ? (G.mpm <= 30 ? 3 : 2) : slow ? 2 : 1)
    : G.motion === 'flowing' ? (sh === 'held' ? 3 : 2)
    : (sh === 'held' ? 2 : 3);
  // 2 pace: the Score's tempo against the game's natural pace; a band busy through long thinks costs a point
  const [lo, hi] = slow ? [60, 96] : quick ? [100, 144] : [72, 116];
  c.pace = m.bpm >= lo && m.bpm <= hi ? 3 : (m.bpm >= lo - 16 && m.bpm <= hi + 16) ? 2 : 1;
  if (slow && m.idle.perSec > 2.6) c.pace = clamp3(c.pace - 1);
  // 3 focus: room left for thinking
  const b = busy(m);
  c.focus = G.focus === 3 ? (b <= 1.9 ? 3 : b <= 2.7 ? 2 : 1) : G.focus === 2 ? (b <= 2.7 ? 3 : b <= 3.6 ? 2 : 1) : 3;
  // 4 material: shared world
  const w = WORLD[m.id] || [], shared = G.world.filter(x => w.includes(x));
  c.material = shared.length >= 2 ? 3 : shared.length === 1 ? 2 : 1;
  // 5 arc
  c.arc = G.arc === 'build' ? (m.build >= 2.7 ? 3 : m.build >= 2.1 ? 2 : 1)
    : G.arc === 'tension' ? (TENSE.has(m.id) ? 3 : 2)
    : G.arc === 'bursts' ? (sh !== 'held' && m.bpm >= 100 ? 3 : 2)
    : G.arc === 'endless' ? (m.build >= 3 ? 3 : 2)
    : G.arc === 'duel' ? (m.build >= 1.8 && m.build <= 3.2 ? 3 : 2)
    : (m.build >= 2.2 ? 3 : 2);
  // 6 wear: long sittings want warm, unhurried, uncluttered
  const harsh = (m.bright > 0.03 ? 1 : 0) + (m.bpm >= 128 ? 1 : 0) + (m.steady > 6 ? 1 : 0) + (['chip'].includes(m.lead.voice) ? 1 : 0);
  c.wear = G.session >= 8 ? clamp3(3 - harsh) : G.session >= 4 ? clamp3(3 - Math.max(0, harsh - 1)) : 3;
  // 7 overlap: how cleanly it takes fast taps, weighted by how often this game taps fast
  const o = m.fast.rough <= 4 && m.fast.lift <= 3 ? 3 : m.fast.rough <= 12 ? 2 : 1;
  c.overlap = G.fast === 1 ? Math.max(2, o) : G.fast === 2 ? Math.max(o, m.fast.rough <= 15 ? 2 : 1) : o;
  const wt = { envelope: 1, pace: 1, focus: G.focus === 3 ? 1.5 : 1, material: 1.5, arc: 0.75, wear: G.session >= 8 ? 1.25 : 0.75, overlap: G.fast === 3 ? 1.25 : 0.75 };
  let sum = 0, tw = 0; for (const k in c) { sum += c[k] * wt[k]; tw += wt[k]; }
  const contrast = G.frantic && m.bpm <= 88 && m.idle.perSec <= 2 && c.overlap >= 2 && shape(m) !== 'plucked';
  return { c, total: +(sum / tw).toFixed(2), shared, contrast };
}

// Where the numbers miss something an ear or an eye would not: a Score added or taken off
// a shortlist by hand, with why. Kept short; each one is a judgment, shown as such.
export const JUDGMENT = {
  klondike: { drop: [['neon', 'synthesizers sit oddly on an ink-wash pond']], add: [['stillwater', 'handpan and bowls: still water, as on the pond']] },
  slalom: { drop: [['cafe', 'an accordion café has no snow in it']], add: [['pastorale', 'an open-air flute line for a run down the hill']] },
  powder: { drop: [['cafe', 'an accordion café has no snow in it'], ['mesa', 'desert stone, not snow']], add: [['starfield', 'a calm, floating synth under fast riding (a contrast)']] },
  escape: { drop: [['sunday', 'a lounge, not lantern-lit stone'], ['neon', 'city lights, not lantern-lit stone']], add: [['stillwater', 'sparse and echoing, like a stone room'], ['cathedral', 'stone and echo, and quiet between moves']] },
  liarsdice: { drop: [['invention', 'a study, not a table of bluffers'], ['pastorale', 'a meadow, not a tavern table']], add: [['cafe', 'people around a table, an accordion in the corner'], ['noir', 'a bluff wants a little mystery']] },
  go: { drop: [['processional', 'horn and kettledrums are too grand for stones on wood']], add: [['gardenatdusk', 'a slow harp in a garden: patient, like the game']] },
};

export function grid() {
  const out = {};
  for (const g of Object.keys(GAMES)) {
    const rows = Object.values(M).filter(m => !m.game || m.game === g).map(m => ({ id: m.id, name: m.name, ...rate(g, m) }));
    rows.sort((a, b) => b.total - a.total);
    const sug = SUGGESTED[g];
    const own = rows.filter(r => M[r.id].game === g).map(r => r.id);          // a game's own Scores always stay
    const keep = new Set([sug, ...own]);
    for (const r of rows) { if (keep.size >= 6) break; if (r.total >= 2.45 || keep.size < 4) keep.add(r.id); }
    const calm = rows.find(r => r.contrast && !keep.has(r.id));
    if (calm && calm.total >= 2.1) { keep.add(calm.id); calm.why = 'contrast'; }
    const J = JUDGMENT[g] || {}, byId = Object.fromEntries(rows.map(r => [r.id, r]));
    for (const [id, why] of J.drop || []) if (keep.delete(id)) byId[id].judged = 'out: ' + why;          // to More, not hidden
    for (const [id, why] of J.add || []) { keep.add(id); byId[id].judged = 'in: ' + why; }
    const list = [...keep], cut = rows.filter(r => !keep.has(r.id));
    // Jack's three tiers (2026-12-09): keepers (above), hidden (only what works against the
    // game: too busy for hard thinking, blurring under fast taps, tiring over long sittings,
    // weak on three counts, or rated below 1.9), and everything else under "More".
    const G = GAMES[g], hidden = rows.filter(r => !keep.has(r.id) && (r.total < 1.9 || r.c.focus === 1 || (r.c.overlap === 1 && G.fast >= 2) || (r.c.wear === 1 && G.session >= 8) || Object.values(r.c).filter(v => v === 1).length >= 3)).map(r => r.id);
    out[g] = { hidden, more: rows.map(r => r.id).filter(id => !keep.has(id) && !hidden.includes(id)), suggested: sug, keep: list, rows, edgeIn: rows.filter(r => keep.has(r.id) && r.id !== sug && !own.includes(r.id)).slice(-1)[0]?.id, edgeOut: cut[0]?.id, contrast: calm?.id, weak: rows.find(r => r.id === sug)?.total < 2.4 };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const G = grid();
  writeFileSync(`${OUT}/grid.json`, JSON.stringify(G, null, 1));
  for (const [g, x] of Object.entries(G)) {
    const r = Object.fromEntries(x.rows.map(r => [r.id, r]));
    console.log(GAMES[g].name.padEnd(14), x.keep.map(id => `${M[id].name}${id === x.suggested ? '*' : ''} ${r[id].total}${r[id].why ? ' (calm)' : ''}`).join(', '), '| next out:', x.edgeOut && `${M[x.edgeOut].name} ${r[x.edgeOut].total}`);
  }
}
