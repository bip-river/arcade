// Short screen recordings of two motion styles, on the local app only.
import { launch, BASE, devices, SHOTS } from './lib.mjs';
import { THEMES, dress } from './themes.mjs';
import { execSync } from 'node:child_process';
import { rmSync, readdirSync, mkdirSync } from 'node:fs';

const STYLES = {
  'Motion 1 Glide': {
    css: `.card { transition: transform .36s cubic-bezier(.2, .75, .2, 1); }
          .card-in { transition: transform .5s cubic-bezier(.3, .7, .2, 1), box-shadow .2s ease; }`,
    stagger: 30, tilt: false,
  },
  'Motion 2 Spring': {
    css: `.card { transition: transform .44s cubic-bezier(.3, 1.45, .45, 1); }
          .card-in { transition: transform .42s cubic-bezier(.3, 1.5, .5, 1), box-shadow .2s ease; }
          .card.fly:not(.down) .card-in { transform: rotate(3.5deg) scale(1.04); }`,
    stagger: 22, tilt: true,
  },
};

import { writeFileSync } from 'node:fs';
const browser = await launch();
for (const [name, M] of Object.entries(STYLES)) {
  const dir = SHOTS + '/video'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent });
  const page = await ctx.newPage();
  await page.goto(BASE); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:opt:klondike:draw', '1'); });
  await page.goto(BASE + '#/klondike');
  await page.waitForFunction(() => window.arcade && window.arcade.game && window.arcade.game.state);
  await dress(page, THEMES.A);
  await page.addStyleTag({ content: M.css });
  await page.evaluate(({ stagger, tilt }) => {
    const g = window.arcade.game, t = g.table, orig = t.render.bind(t);
    t.render = (o = {}) => {
      if (o.stagger) o.stagger = stagger;
      const before = new Map([...t.cards].map(([id, c]) => [id, c.x + ',' + c.y]));
      orig(o);
      if (!tilt || o.instant || o.stagger) return;
      for (const [id, c] of t.cards) if (before.get(id) !== c.x + ',' + c.y) { c.el.classList.add('fly'); setTimeout(() => c.el.classList.remove('fly'), 210); }
    };
  }, M);
  await page.waitForTimeout(700);
  // record frames at full phone resolution
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', f => { frames.push({ data: f.data, ts: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 780, maxHeight: 1328, everyNthFrame: 1 });
  await page.evaluate(async () => {
    const g = window.arcade.game, sleep = ms => new Promise(r => setTimeout(r, ms));
    await sleep(300);
    g.newGame({ seed: 2026 });
    await sleep(2300);
    const T = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
    let moves = 0;
    for (let step = 0; step < 14 && moves < 7; step++) {
      const P = g.state.piles; let done = false;
      for (const from of [...T, 'waste']) {
        for (let i = 0; i < P[from].length && !done; i++) {
          if (!g.grab(from, i)) continue;
          const to = g.bestTarget(from, i);
          if (to && !(to[0] === 't' && !P[to].length)) { g.tap(from, i); done = true; moves++; }
        }
        if (done) break;
      }
      if (!done) g.tap('stock', 0);
      await sleep(820);
    }
    await sleep(500);
  });
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  let list = 'ffconcat version 1.0\n';
  frames.forEach((f, i) => {
    writeFileSync(`${dir}/f${i}.jpg`, Buffer.from(f.data, 'base64'));
    const d = i + 1 < frames.length ? Math.max(0.001, frames[i + 1].ts - f.ts) : 0.4;
    list += `file 'f${i}.jpg'\nduration ${d.toFixed(4)}\n`;
  });
  list += `file 'f${frames.length - 1}.jpg'\n`;
  writeFileSync(`${dir}/list.txt`, list);
  execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i ${dir}/list.txt -vf "fps=30,scale=780:-2" -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart "${SHOTS}/${name}.mp4"`);
  console.log('made', name, frames.length, 'frames');
}
await browser.close();
