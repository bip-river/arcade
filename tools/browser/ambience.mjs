// Renders made-up stretches of play through the app's own Score engine, in the page,
// into WAV files: for hearing the ambience and the on-beat tune (0.15.0) beside the
// release before it. Run with the app served (npm run serve, port 8080); BASE picks
// another copy of the app (an older release served on another port) to hear it as it was.
//   node tools/browser/ambience.mjs OUT_DIR [before | menus [a,b] | scores a,b,c]
// Each take: a Score, the game it is heard in (or '' for the launcher), and what the player
// does: [seconds, what the game reports, its options]. Progress climbs from 0 to `to` over
// the take, as a whole game would, faster.
import { launch, phone, BASE } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = process.argv[2] || '/tmp/ambience', BEFORE = process.argv[3] === 'before';
mkdirSync(OUT, { recursive: true });

const steps = list => { const out = []; let t = 0.6; for (const [gap, name, o] of list) { t += gap; out.push([+t.toFixed(3), name, o || {}]); } return out; };
// Klondike, an ordinary pace, with a long think in the middle (the ambience fades and returns).
const KLONDIKE = steps([
  [0, 'deal'], [2.2, 'card'], [0.9, 'card'], [0.15, 'flip'], [1.0, 'draw'], [0.7, 'draw'], [0.9, 'card'], [0.9, 'home', { rank: 1 }], [1.0, 'card'], [0.15, 'flip'],
  [1.0, 'draw'], [0.8, 'card'], [0.8, 'home', { rank: 2 }], [1.0, 'card'], [1.1, 'invalid'], [1.2, 'card'], [1.0, 'undo'], [1.0, 'card'], [0.15, 'flip'],
  [18, 'card'], [0.9, 'home', { rank: 1 }], [0.9, 'draw'], [0.6, 'draw'], [0.6, 'draw'], [0.9, 'card'], [0.8, 'home', { rank: 2 }], [0.7, 'home', { rank: 3 }], [1.0, 'card'], [0.15, 'flip'],
  [0.9, 'card'], [0.8, 'card'], [1.0, 'draw'], [0.8, 'card'], [0.8, 'home', { rank: 3 }], [0.9, 'card'], [0.8, 'home', { rank: 4 }],
  [0.9, 'home', { rank: 5 }], [0.4, 'home', { rank: 6 }], [0.4, 'home', { rank: 7 }], [0.4, 'home', { rank: 8 }], [0.4, 'home', { rank: 9 }], [1.0, 'win'],
]);
// 2048, fast: swipes a third to half a second apart, bursts faster than the beat.
const TWENTY = (() => {
  const list = [[0, 'deal']]; let best = 4, seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 64; i++) {
    const gap = i % 16 < 6 ? 0.18 + rnd() * 0.12 : 0.35 + rnd() * 0.3;
    if (rnd() < 0.7) { const v = [4, 8, 8, 16, 32, 64][Math.floor(rnd() * 6)] * (i > 40 ? 4 : 1); const top = v > best; if (top) best = v; list.push([gap, 'merge', { values: [v], best: top && v >= 16 }]); }
    else list.push([gap, 'slide']);
  }
  list.push([1.2, 'over']);
  return steps(list);
})();
// Pyramid: a pair every second or so, a row cleared now and then.
const PYRAMID = steps([[0, 'deal'], ...Array.from({ length: 30 }, (_, i) => [0.8 + (i % 3) * 0.25, i % 7 === 6 ? 'pair' : i % 5 === 4 ? 'draw' : 'pair', i % 7 === 6 ? { row: 1 + Math.floor(i / 7) } : {}]), [1, 'win']]);

// Klondike played fast: cards placed three to five a second, flips under them, the stock
// turned quickly, cards sent home in a row and flying home at the end (FAST=1 with `scores`).
const FASTK = steps([
  [0, 'deal'], [1.5, 'card'], [0.25, 'card'], [0.1, 'flip'], [0.2, 'card'], [0.3, 'card'], [0.22, 'home', { rank: 1 }], [0.3, 'card'], [0.1, 'flip'],
  [0.25, 'draw'], [0.2, 'draw'], [0.2, 'draw'], [0.25, 'card'], [0.3, 'home', { rank: 2 }], [0.35, 'home', { rank: 3 }], [0.3, 'card'], [0.2, 'card'], [0.1, 'flip'],
  [0.6, 'home', { rank: 2 }], [0.7, 'home', { rank: 3 }], [0.6, 'home', { rank: 4 }], [0.25, 'card'], [0.25, 'card'], [0.25, 'card'], [0.25, 'card'], [0.1, 'flip'],
  [1.2, 'card'], [0.9, 'card'], [0.4, 'invalid'], [0.3, 'card'], [0.2, 'undo'], [0.3, 'card'], [0.25, 'card'],
  [0.5, 'home', { rank: 5 }], [0.2, 'home', { rank: 6 }], [0.2, 'home', { rank: 7 }], [0.2, 'home', { rank: 8 }], [0.2, 'home', { rank: 9 }], [0.2, 'home', { rank: 10 }], [1.0, 'win'],
]);
const TAKES = [
  { file: '1 Menu - Parlour', score: 'parlour', game: '', play: [], seconds: 26 },
  { file: '1 Menu - Neon', score: 'neon', game: '', play: [], seconds: 22 },
  { file: '1 Menu - Barn Dance', score: 'barndance', game: '', play: [], seconds: 22 },
  { file: '2 Klondike - Parlour', score: 'parlour', game: 'klondike', play: KLONDIKE, to: 1 },
  { file: '3 2048 - Neon', score: 'neon', game: '2048', play: TWENTY, to: 0.9 },
  { file: '4 Pyramid - Cathedral', score: 'cathedral', game: 'pyramid', play: PYRAMID, to: 1 },
];

// `scores a,b,c`: those Scores, each through the Klondike game above (the deal to a win, with the long think in the middle).
// LONG=1: a steadier game of about two and a half minutes (a card or so a second, no long think).
const LONGK = (() => { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [[0, 'deal']]; let home = 0;
  for (let i = 0, N = process.env.LONG === '2' ? 230 : 150; i < N; i++) { const r = rnd(); if (r < 0.5) { list.push([0.7 + rnd() * 0.6, 'card']); if (rnd() < 0.25) list.push([0.15, 'flip']); } else if (r < 0.72) list.push([0.8 + rnd() * 0.4, 'home', { rank: 1 + (home++ % 13) }]); else if (r < 0.93) list.push([0.6 + rnd() * 0.4, 'draw']); else list.push([1.5 + rnd() * 2, 'card']); }
  for (let k = 0; k < 8; k++) list.push([0.25, 'home', { rank: 6 + k }]); list.push([1, 'win']); return steps(list); })();
// THINK=1: the same game with a long think (75 s) late in it, in the last third.
const THINKK = (() => { const out = LONGK.map(e => [e[0], e[1], e[2]]), i = Math.floor(out.length * 0.82), add = 75; for (let j = i; j < out.length; j++) out[j][0] = +(out[j][0] + add).toFixed(3); return out; })();
if (process.argv[3] === 'scores') { const { SCORES } = await import('../../js/scores/index.js'); TAKES.splice(0, TAKES.length, ...process.argv[4].split(',').map(id => ({ file: SCORES[id].name, score: id, game: 'klondike', play: process.env.THINK ? THINKK : process.env.LONG ? LONGK : process.env.FAST ? FASTK : KLONDIKE, to: 1 }))); }
// `menus`: every Score on the launcher, for setting the ambience's loudness.
if (process.argv[3] === 'menus') { const { SCORES } = await import('../../js/scores/index.js'); TAKES.splice(0, TAKES.length, ...Object.keys(SCORES).filter(id => !process.argv[4] || process.argv[4].split(',').includes(id)).map(id => ({ file: 'menu-' + id, score: id, game: '', play: [], seconds: 20 }))); }
const browser = await launch();
const { page, errors } = await phone(browser, process.env.SCHEME ? { colorScheme: process.env.SCHEME } : {});      // SCHEME=dark: the phone in dark mode (the Pond Score darkens by night)
await page.goto(BASE);
for (const take of TAKES) {
  if (BEFORE && !take.play.length) continue;                  // there was no ambience to hear before
  const seconds = take.seconds || take.play[take.play.length - 1][0] + 9;
  const pcm = await page.evaluate(async ({ take, seconds }) => {
    const { scoreRig } = await import('/js/core/scoresound.js'), { SCORES } = await import('/js/scores/index.js'), rec = await import('/js/core/recordings.js'), { way } = await import('/js/core/sound.js');
    const S = SCORES[take.score], rate = 44100;
    await rec.load(rec.banksOf(S), new OfflineAudioContext(1, 1, 44100));
    const off = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate), r = scoreRig(off, S, 1);
    const last = take.play.length ? take.play[take.play.length - 1][0] : 1, q = 128 / rate, at = t => Math.ceil(t / q - 1e-6) * q;
    // the app's own rules (core/sound.js): ambience a little ahead, every quarter second;
    // in a game it rests after 12 s untouched
    const IDLE = S.rest ?? 12;
    let touched = 0, i = 0;
    const frames = new Set();                                   // (one suspension to a render quantum: a second one there is refused)
    for (let t = 0.25; t < seconds - 0.1; t += 0.25) frames.add(Math.round(at(t) / q));
    for (const [t] of take.play) frames.add(Math.round(at(t) / q));
    const errs = [];
    for (const t of [...frames].sort((a, b) => a - b).map(f => f * q)) off.suspend(t).then(() => { try {
      while (i < take.play.length && at(take.play[i][0]) <= t + 1e-6) {
        const [when, name, o] = take.play[i++];
        touched = when;
        if (take.to) r.player.progress(Math.min(1, take.to * when / last));
        r.player.event(...way(name, o));
      }
      if (r.player.ambient) r.player.ambient(off.currentTime + 0.9, { rest: take.game ? off.currentTime - touched > IDLE : false });
    } catch (e) { errs.push(String(e)); } finally { off.resume(); } }, e => errs.push('suspend ' + t + ': ' + e));
    const buf = await off.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
    let peak = 0;
    for (let k = 0; k < L.length; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); out[2 * k] = Math.max(-1, Math.min(1, L[k])) * 32767; out[2 * k + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    const bytes = new Uint8Array(out.buffer); let bin = ''; for (let k = 0; k < bytes.length; k += 0x1000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x1000));
    if (errs.length) console.error(errs.slice(0, 3).join(' | '));
    return { b64: btoa(bin), peak };
  }, { take, seconds }).catch(e => { throw new Error(take.file + ': ' + e.message); });
  const data = Buffer.from(pcm.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const name = `${OUT}/${take.file}${BEFORE ? ' (before)' : ''}.wav`;
  writeFileSync(name, Buffer.concat([head, data]));
  console.log(`  ok  ${name}  ${seconds.toFixed(1)} s, peak ${pcm.peak.toFixed(2)}`);
}
if (errors.length) console.log(errors.join('\n'));
await browser.close();
