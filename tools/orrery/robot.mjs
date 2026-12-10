// The robot plays each machine and reports what a machine and its charts need to pass
// (Jack's checks, 2026-12-10): every star within reach, charts of the right length, fair
// drains, every shot used. It also measures where the ball spends its time, the density map
// the charts place their stars by.
//   node tools/orrery/robot.mjs [machine ...] [--games 40] [--density] [--charts]
import * as P from '../../js/games/pinballrules.js';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const ids = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--') && args[i - 1] !== '--density' && args[i - 1] !== '--charts'));
const GAMES = +(opt('games') || 40), DT = 1 / 60, MAX_T = 600;

// One robot game on chart n with lit carried in; returns what happened.
export function play(id, n, seed, lit = {}, whole = false) {
  P.useMachine(id);
  const S = P.newGame(seed, n); S.lit = { ...lit }; S.parts = null;
  const cells = new Float64Array(20 * 40), hits = {}, lives = []; let charted = null, launched = 0, last = 0;
  const C = P.chartOf(n);
  while (!S.over && S.t < MAX_T) {
    if (S.wait) { P.launch(S, 0.35 + P.rand(S) * 0.6); launched = S.t; }
    const ev = P.tick(S, DT, P.autoKeys(S));
    for (const e of ev) {
      hits[e.type] = (hits[e.type] || 0) + 1;
      if (e.type === 'chart' && charted == null) charted = S.t;
      if (e.type === 'drain' || e.type === 'saved') { lives.push(S.t - last); last = S.t; }
    }
    for (const b of S.balls) if (b.on === 'table' && b.x < P.LANE) { const cx = Math.floor(b.x * 20), cy = Math.floor(b.y * 20); if (cx >= 0 && cx < 20 && cy >= 0 && cy < 40) cells[cy * 20 + cx] += DT; }
    if (charted != null && !whole) break;
  }
  const g = P.goalOf(S, n);
  return { t: S.t, cells, hits, lives, charted, lit: S.lit, frac: g.lit / g.all, score: S.score };
}

// The density map: seconds a minute in each cell, as a digit on a doubling scale.
export function densityOf(id, games = GAMES, calib = 9.5) {
  const sum = new Float64Array(20 * 40); let T = 0;
  for (let i = 0; i < games; i++) { const r = play(id, 1 + (i % 8), 1000 + i * 7919); r.cells.forEach((v, j) => { sum[j] += v; }); T += r.t; }
  const rows = [];
  for (let y = 0; y < 33; y++) { let row = ''; for (let x = 0; x < 20; x++) { const s = sum[y * 20 + x] / T * 60; row += s <= 0 ? '0' : String(Math.max(1, Math.min(9, Math.floor(Math.log2(s) + calib)))); } rows.push(row); }
  return rows;
}

function report(id) {
  P.useMachine(id);
  const M = P.MACHINE, out = { id, games: 0, minutes: 0, drains: 0, lives: [], hits: {}, charts: [] };
  // Each chart from fresh, played game after game with its lit stars carried over, as a
  // player would; the robot's minutes to finish it, and stars never reached.
  for (let n = 1; n <= M.charts; n++) {
    let lit = {}, t = 0, games = 0, done = false;
    for (; games < 12 && !done; games++) {
      const r = play(id, n, 77 + n * 131 + games * 7, lit);
      t += r.charted ?? r.t; lit = r.lit; done = r.charted != null;
      out.games++; out.minutes += r.t / 60; out.drains += r.hits.drain || 0; out.lives.push(...r.lives);
      for (const [k, v] of Object.entries(r.hits)) out.hits[k] = (out.hits[k] || 0) + v;
    }
    const C = P.chartOf(n), dark = C.goalStars.filter(i => lit[i] == null);
    out.charts.push({ n, kind: C.kind, stars: C.goalStars.length, figs: C.sections.length, minutes: +(t / 60).toFixed(2), games, done, dark: dark.length });
  }
  out.lives.sort((a, b) => a - b);
  out.medianLife = +(out.lives[Math.floor(out.lives.length / 2)] || 0).toFixed(1);
  out.quickDrains = out.lives.filter(x => x < 8).length / Math.max(1, out.lives.length);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = ids.length ? ids : P.MACHINES ? Object.keys(P.MACHINES) : ['orrery'];
  for (const id of list) {
    if (opt('density')) { console.log(id, JSON.stringify(densityOf(id))); continue; }
    const r = report(id);
    console.log(`\n== ${id}: ${r.games} games, ${r.minutes.toFixed(1)} robot-min, median ball ${r.medianLife}s, drains under 8 s ${(r.quickDrains * 100).toFixed(0)}%`);
    const per = k => ((r.hits[k] || 0) / r.minutes).toFixed(1);
    console.log('  per minute: ' + ['bumper', 'sling', 'loop', 'spin', 'climb', 'dial', 'target', 'bank', 'sun', 'drum', 'note', 'tune', 'beam', 'kickback', 'star'].filter(k => r.hits[k]).map(k => `${k} ${per(k)}`).join(', '));
    for (const c of r.charts) console.log(`  chart ${c.n} ${c.kind.padEnd(8)} ${String(c.stars).padStart(2)} stars ${c.figs} figs: ${c.done ? c.minutes + ' min' : 'NOT DONE'} over ${c.games} games${c.dark ? `, ${c.dark} dark` : ''}`);
  }
}
