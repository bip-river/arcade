// Everything the shortlist page needs to rate pairings itself, live, as Jack tunes it:
// each Score's measurements and world, each game's profile, the hand changes, the
// suggested Scores, the recordings, and the lists as first proposed (to diff against).
//   node tools/fit/page-data.mjs > data.json
import { readFileSync } from 'node:fs';
import { GAMES } from './games.mjs';
import { grid, WORLD, JUDGMENT, shape } from './rate.mjs';
import { SUGGESTED } from '../../js/scores/suggested.js';
const OUT = process.env.OUT || '/tmp/fit';
const M = JSON.parse(readFileSync(`${OUT}/scores.json`));
const CLIPS = JSON.parse(readFileSync(`${OUT}/clips.json`));
const G = grid();
const scores = Object.fromEntries(M.map(m => [m.id, { name: m.name, lead: m.leadName, players: m.players, own: m.game || '', bpm: m.bpm, shape: shape(m), idle: m.idle, build: m.build, steady: m.steady, fast: m.fast, bright: m.bright, chip: m.lead.voice === 'chip', world: WORLD[m.id] || [] }]));
console.log(JSON.stringify({
  scores, games: Object.fromEntries(Object.entries(GAMES).map(([g, p]) => [g, { ...p }])),
  order: Object.keys(GAMES), suggested: SUGGESTED, judgment: JUDGMENT,
  tense: ['noir', 'countdown', 'nocturne', 'rainyday', 'bluehour', 'starfield', 'stillwater', 'snowfall'],
  clips: Object.fromEntries(Object.entries(CLIPS).map(([g, c]) => [g, { file: `clips/${g}.mp3`, ids: c.ids }])),
  proposed: Object.fromEntries(Object.entries(G).map(([g, x]) => [g, x.keep])),
}));
