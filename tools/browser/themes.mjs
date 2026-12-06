// Mock-ups only: loads the local app and restyles it in the browser. Nothing in the repo changes.
import { launch, phone, BASE, SHOTS } from './lib.mjs';
import { execSync } from 'node:child_process';

const mix = (a, b, t) => {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
// eleven tile colours running light -> accent -> deep
const ramp = (light, mid, deep) => Array.from({ length: 11 }, (_, i) => i <= 5 ? mix(light, mid, i / 5) : mix(mid, deep, (i - 5) / 5));

export const THEMES = {
  A: {
    name: 'Look A Light and airy', court: 'letter',
    v: {
      bg: '#f3f4f1', grad: 'linear-gradient(#f8f9f6, #eceee9)', chrome: '#f3f4f1', chromeInk: '#1c2321', line: '#1c23211f',
      text: '#1c2321', muted: '#6b7370', surface: '#ffffff', tileShadow: '0 0 0 .5px #1c23211a, 0 1px 2px #1c232114, 0 10px 22px -14px #1c232159',
      card: '#ffffff', cardShadow: '0 0 0 .5px #1c232138, 0 1px 1.5px #1c23211f, 0 7px 14px -9px #1c232147',
      ink: '#1c2321', red: '#c0342c', accent: '#1f4d3a', back: '#1f4d3a', backLine: '#ffffff8c',
      slot: '#1c232108', slotLine: '#1c232124', slotInk: '#1c232138', tray: '#d9ddd6', traySlot: '#cdd2ca',
      cell: '#ffffff', cellOpen: '#eceee9', cellLine: '#1c232114', title: '#1c2321',
    },
    tiles: ramp('#ffffff', '#8fb89b', '#173a2c'), tileInk: ['#1c2321', '#ffffff', 6],
    nums: ['#2456a6', '#1f7a43', '#c0342c', '#27306e', '#7d2222', '#157575', '#1c2321', '#6b7370'],
  },
  B: {
    name: 'Look B Dark and elegant', court: 'letter',
    v: {
      bg: '#10161e', grad: 'radial-gradient(120% 75% at 50% 0%, #212c3a 0%, #151c26 55%, #0d1219 100%)', chrome: '#10161e', chromeInk: '#e9e4d8', line: '#e9e4d824',
      text: '#e9e4d8', muted: '#8f98a4', surface: '#1b2531', tileShadow: '0 0 0 .5px #ffffff14, 0 14px 28px -16px #000',
      card: '#f6f3ec', cardShadow: '0 0 0 .5px #000000cc, 0 2px 5px #0000008c, 0 12px 22px -12px #000',
      ink: '#161a20', red: '#b5303a', accent: '#c8b27a', back: '#22304a', backLine: '#c8b27ab3',
      slot: '#ffffff08', slotLine: '#e9e4d826', slotInk: '#e9e4d833', tray: '#0b1016', traySlot: '#1a222d',
      cell: '#2b3644', cellOpen: '#161d27', cellLine: '#00000000', title: '#e9e4d8',
    },
    tiles: ramp('#f6f3ec', '#c8b27a', '#5a4a2a'), tileInk: ['#161a20', '#ffffff', 8],
    nums: ['#7fb0ff', '#7bd39a', '#ff8d85', '#b9a6ff', '#ffb37a', '#6fd6d6', '#e9e4d8', '#8f98a4'],
  },
  C: {
    name: 'Look C Cleaner classic table', court: 'line',
    v: {
      bg: '#0f3b2e', grad: 'radial-gradient(120% 75% at 50% 0%, #185240 0%, #0f3b2e 58%, #0a2c22 100%)', chrome: '#0c3227', chromeInk: '#f2f0e8', line: '#f2f0e826',
      text: '#f2f0e8', muted: '#a9c0b4', surface: '#17503e', tileShadow: '0 0 0 .5px #ffffff1a, 0 14px 26px -16px #000000b3',
      card: '#fcfbf7', cardShadow: '0 0 0 .5px #00000080, 0 2px 4px #00000059, 0 10px 18px -12px #000000a6',
      ink: '#171a18', red: '#b3262e', accent: '#f2f0e8', back: '#7a1f2b', backLine: '#fcfbf7a6',
      slot: '#0000001a', slotLine: '#f2f0e82b', slotInk: '#f2f0e838', tray: '#0a2a21', traySlot: '#134536',
      cell: '#f2f0e8', cellOpen: '#b9cdbf', cellLine: '#00000000', title: '#f2f0e8',
    },
    tiles: ramp('#fcfbf7', '#d9c58c', '#7a1f2b'), tileInk: ['#171a18', '#ffffff', 7],
    nums: ['#1f4fa3', '#14633a', '#b3262e', '#27306e', '#7d2222', '#0f5f5f', '#171a18', '#4d5a53'],
  },
  D: {
    name: 'Look D Warm paper and ink', court: 'line',
    v: {
      bg: '#f2ebd9', grad: 'url("assets/img/felt.png") 0 0 / 108px 108px, linear-gradient(#f6f0e1, #ede5d0)', chrome: '#f2ebd9', chromeInk: '#1f2f4a', line: '#1f2f4a38',
      text: '#1f2f4a', muted: '#6c7689', surface: '#fbf7ec', tileShadow: '0 0 0 1px #1f2f4a59, 0 3px 0 -1px #1f2f4a26',
      card: '#fdfaf1', cardShadow: '0 0 0 .8px #1f2f4ab3, 0 2px 0 -.5px #1f2f4a33',
      ink: '#1f2f4a', red: '#b5382a', accent: '#1f2f4a', back: '#1f2f4a', backLine: '#fdfaf199',
      slot: '#00000000', slotLine: '#1f2f4a47', slotInk: '#1f2f4a47', tray: '#e6dcc4', traySlot: '#dccfb1',
      cell: '#fdfaf1', cellOpen: '#e5dabf', cellLine: '#1f2f4a26', title: '#1f2f4a',
    },
    tiles: ramp('#fdfaf1', '#d9b56a', '#1f2f4a'), tileInk: ['#1f2f4a', '#fdfaf1', 7],
    nums: ['#1f4fa3', '#1c6b3a', '#b5382a', '#1f2f4a', '#7d2222', '#126868', '#1f2f4a', '#6c7689'],
  },
};

export function css(T) {
  const v = T.v;
  const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
  return `
  body { background: ${v.bg}; color: ${v.text}; }
  .rail { height: var(--sat); background: ${v.bg}; border: 0; }
  .standalone .rail, .standalone .bar { background: ${v.chrome}; }
  .home { background: ${v.bg}; }
  .home-scroll { background: ${v.grad}; padding-top: 44px; }
  .home-title { color: ${v.title}; }
  .home-title::after { background: ${v.accent}; opacity: .7; }
  .home-sub, .deck-text p, .home-foot, .home-foot.home-fine { color: ${v.muted}; }
  .deck { border-top-color: ${v.line}; }
  .deck-text h2 { color: ${v.text}; }
  .hand { gap: 14px 12px; }
  .hand .game-card, .hand.dealing .game-card { transform: none !important; animation: none !important; aspect-ratio: 1 / 1.16; background: ${v.surface}; color: ${v.text};
    border-radius: 16px; box-shadow: ${v.tileShadow}; padding: 15% 6% 11%; }
  .game-card::before { display: none; }
  .game-card svg { width: 50%; stroke: ${v.text}; stroke-width: 1.3; }
  .game-card svg rect[fill="#f8f3e4"], .game-card svg circle[fill="#f8f3e4"] { fill: ${v.surface}; }
  .game-card svg [fill="#1c1917"] { fill: ${v.text}; }
  .game-card svg [fill="#a52a21"] { fill: ${v.red}; } .game-card svg [stroke="#a52a21"] { stroke: ${v.red}; }
  .game-note { color: ${v.muted}; }
  .deck-stack i { border-color: ${v.card}; background: ${v.back}; }

  .play { background: ${v.bg}; }
  .bar { background: ${v.chrome}; border-bottom: 1px solid ${v.line}; }
  .bar-title, .bar-btn { color: ${v.chromeInk}; }
  .status { background: transparent; border-bottom: 1px solid ${v.line}; }
  .status span { color: ${v.muted}; } .status b { color: ${v.text}; }
  .tools { background: ${v.chrome}; border-top: 1px solid ${v.line}; }
  .tool { color: ${v.chromeInk}; border-color: ${v.line}; border-radius: 999px; }
  .tool.primary { background: ${v.accent}; border-color: ${v.accent}; color: ${v.bg}; }
  .seg { border-color: ${v.line}; border-radius: 999px; }
  .seg button { color: ${v.chromeInk}; }
  .seg button[aria-pressed="true"] { background: ${v.chromeInk}; color: ${v.chrome}; }

  .board, .mines-wrap, .g2048 { background: ${v.grad}; }
  .slot { border: 1.5px solid ${v.slotLine}; background: ${v.slot}; box-shadow: none; color: ${v.slotInk}; }
  .pile-count { color: ${v.muted}; }
  .card-in { box-shadow: ${v.cardShadow}; }
  .card-in > .face { background: ${v.card}; }
  .card.red { color: ${v.red}; } .card.black { color: ${v.ink}; }
  .card-in > .back { background: ${v.back}; box-shadow: inset 0 0 0 calc(var(--cw) * .07) ${v.card}, inset 0 0 0 calc(var(--cw) * .085) ${v.backLine}; }
  .card-in > .back::after { content: ""; position: absolute; left: 50%; top: 50%; width: 22%; aspect-ratio: 1; transform: translate(-50%, -50%) rotate(45deg) scaleY(1.25);
    border: 1px solid ${v.backLine}; }
  .card.sel:not(.down) .card-in { box-shadow: 0 0 0 2.5px ${v.accent}, ${v.cardShadow}; }
  /* court cards: a fine-line emblem ... */
  .court-art .gold { fill: none; stroke-width: 2.2; } .court-art .line { stroke-width: 2.2; } .court-art .dot { r: 3.2; }
  /* ... or one large letter */
  .court-letter { position: absolute; left: 0; right: 0; top: 31%; text-align: center; font-size: calc(var(--cw) * .7); line-height: 1; font-weight: 400; }
  .face.has-letter .court-art { display: none; }
  .face.has-letter .pip-lg { left: 41%; width: 18%; bottom: 6%; }

  #install-tip { display: none !important; }
  .mines-board { background: ${v.tray}; padding: 5px; border-radius: 12px; box-shadow: ${v.tileShadow}; }
  .cell { background: ${v.cell}; box-shadow: inset 0 0 0 1px ${v.tray}; border-radius: 4px; color: ${v.text}; }
  .cell.open { background: ${v.cellOpen}; box-shadow: inset 0 0 0 1px ${v.tray}; }
  ${T.nums.map((c, i) => `.cell.n${i + 1} { color: ${c}; }`).join(' ')}

  .g2048-board { background: ${v.tray}; box-shadow: ${v.tileShadow}; border-radius: 16px; }
  .g2048-slot { background: ${v.traySlot}; border-radius: 9px; }
  .tile-in { border-radius: 9px; box-shadow: none; }
  ${vals.map((n, i) => `.tile.v${n} .tile-in { background: ${T.tiles[i]}; color: ${i >= T.tileInk[2] ? T.tileInk[1] : T.tileInk[0]}; box-shadow: none; }`).join(' ')}
  `;
}

const ready = page => page.waitForFunction(() => window.arcade && window.arcade.game && (window.arcade.game.state || window.arcade.game.B || window.arcade.game.S));

export async function dress(page, T) {
  await page.addStyleTag({ content: css(T) });
  if (T.court === 'letter') {
    await page.evaluate(() => {
      const fix = () => document.querySelectorAll('.face.court:not(.has-letter)').forEach(f => {
        f.classList.add('has-letter');
        const s = document.createElement('span'); s.className = 'court-letter'; s.textContent = f.querySelector('.idx').textContent; f.append(s);
      });
      new MutationObserver(fix).observe(document.body, { childList: true, subtree: true }); fix();
    });
  }
}

export async function klondikeHand(page) {
  await page.evaluate(() => {
    const g = window.arcade.game, P = g.state.piles; const mk = (r, s, up = 1) => ((r - 1) * 4 + s) * 2 + up;
    const used = new Set(); const put = (pile, r, s, up = 1) => { P[pile].push(mk(r, s, up)); used.add((r - 1) * 4 + s); };
    for (const k in P) P[k] = [];
    put('t0', 13, 3); put('t1', 5, 0, 0); put('t1', 12, 2); put('t1', 11, 0);
    put('t2', 9, 1, 0); put('t2', 3, 3, 0); put('t2', 13, 1); put('t2', 12, 3); put('t2', 11, 2); put('t2', 10, 0);
    put('t3', 2, 2, 0); put('t3', 7, 0, 0); put('t3', 6, 1, 0); put('t3', 11, 3);
    put('t4', 4, 1, 0); put('t4', 8, 3, 0); put('t4', 12, 0); put('t5', 13, 2); put('t5', 12, 1);
    put('t6', 6, 0, 0); put('t6', 8, 1, 0); put('t6', 3, 0, 0); put('t6', 7, 2);
    put('f0', 1, 3); put('f0', 2, 3); put('f1', 1, 2);
    put('waste', 9, 0); put('waste', 4, 2); put('waste', 8, 2);
    for (let id = 0; id < 52; id++) if (!used.has(id)) P.stock.push(id * 2);
    g.state.draw = 3; g.state.score = 45; g.state.moves = 12; g.state.time = 83; g.table.relayout(); g.refresh();
  });
}

if (process.argv[1].endsWith('themes.mjs')) {
  const browser = await launch();
  for (const key of Object.keys(THEMES)) {
    const T = THEMES[key];
    const { ctx, page, errors } = await phone(browser);
    await page.goto(BASE); await page.evaluate(() => localStorage.clear());
    await page.goto(BASE); await page.waitForSelector('.game-card');
    await dress(page, T);
    await page.waitForTimeout(400);
    const shot = n => page.screenshot({ path: `${SHOTS}/th-${key}-${n}.png` });
    await shot(1);
    await page.evaluate(() => { location.hash = '#/klondike'; }); await ready(page); await page.waitForTimeout(1200);
    await klondikeHand(page); await page.waitForTimeout(500); await shot(2);
    await page.evaluate(() => { location.hash = '#/mines'; }); await page.waitForFunction(() => window.arcade.game && window.arcade.game.B); await page.waitForTimeout(400);
    await page.evaluate(() => {
      const g = window.arcade.game; let s = 99;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const B = g.B; const n = B.cols * B.rows; const keep = new Set([40, 31, 32, 39, 41, 48, 49, 50, 30]);
      const pool = []; for (let i = 0; i < n; i++) if (!keep.has(i)) pool.push(i);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      for (let k = 0; k < B.mines; k++) B.mine[pool[k]] = 1;
      const nb = i => { const x = i % B.cols, y = (i / B.cols) | 0, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < B.cols && ny >= 0 && ny < B.rows) o.push(ny * B.cols + nx); } return o; };
      for (let i = 0; i < n; i++) B.adj[i] = nb(i).reduce((a, j) => a + B.mine[j], 0);
      B.placed = true; g.doReveal(40);
      const m = B.mine.findIndex((v, i) => v && !B.open[i] && nb(i).some(j => B.open[j])); if (m >= 0) g.doFlag(m);
    });
    await page.waitForTimeout(300); await shot(3);
    await page.evaluate(() => { location.hash = '#/2048'; }); await page.waitForFunction(() => window.arcade.game && window.arcade.game.S); await page.waitForTimeout(300);
    await page.evaluate(() => {
      const g = window.arcade.game; const vals = [[2, 4, 8, 16], [0, 2, 32, 64], [0, 0, 128, 256], [0, 0, 2, 512]];
      g.S.tiles = []; let id = 900; vals.forEach((row, r) => row.forEach((v, c) => { if (v) g.S.tiles.push({ id: id++, v, r, c }); }));
      g.S.score = 3128; g.best = 5440;
      for (const n of g.els.values()) n.remove(); g.els.clear(); g.render([]); g.refresh();
    });
    await page.waitForTimeout(300); await shot(4);
    if (errors.length) console.log(key, errors.join(' | '));
    await ctx.close();
    execSync(`python3 - <<'PY'
from PIL import Image
ims=[Image.open('${SHOTS}/th-${key}-%d.png' % i).convert('RGB') for i in (1,2,3,4)]
w,h=ims[0].size; s=0.6; tw,th=int(w*s),int(h*s); gap=18
sh=Image.new('RGB',(tw*2+gap*3,th*2+gap*3),(128,128,128))
for i,im in enumerate(ims): sh.paste(im.resize((tw,th),Image.LANCZOS),(gap+(i%2)*(tw+gap),gap+(i//2)*(th+gap)))
sh.save('${SHOTS}/${T.name}.jpg', quality=90)
PY`);
    console.log('made', T.name);
  }
  await browser.close();
}
