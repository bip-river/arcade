// Paints Orrery's parchment ahead of time: laid paper with fibers, mottling, chain lines and
// foxing, the parts of the page that never change from chart to chart. The chart's own washes,
// ink and gilt stay live in js/games/pinballart.js and are laid over this sheet.
// Run from the repo root:  node tools/orrery/paper.mjs
// Needs playwright (global) and python3 with Pillow (to save WebP).
// Output: assets/img/orrery/paper.webp  (1200 x 2520, the table's 1 : 2.1 sheet)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const W = 1200, H = 2520, OUT = 'assets/img/orrery/paper.webp';
function rnd(seed) { let a = seed; return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296; }
const R = rnd(11);

// laid lines (fine, close) and chain lines (wider, every ~126 px), a hair uneven as a mould is
let laid = '', chain = '', fox = '';
for (let y = 0; y < H; y += 5.4) laid += `M0 ${y.toFixed(1)} L${W} ${(y + (R() - 0.5) * 2).toFixed(1)} `;
for (let x = 84; x < W; x += 126) chain += `M${x} 0 L${(x + (R() - 0.5) * 4).toFixed(1)} ${H} `;
// foxing: rust freckles, a few with a darker heart, clustered as damp leaves them
for (let c = 0; c < 9; c++) {
  const cx = R() * W, cy = R() * H;
  for (let i = 0; i < 2 + R() * 6; i++) {
    const x = cx + (R() - 0.5) * 160, y = cy + (R() - 0.5) * 160, r = 3 + R() * 16;
    fox += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="url(#fox)" filter="url(#ragged)"/>`;
    if (R() < 0.4) fox += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r * 0.25).toFixed(1)}" fill="rgba(120,70,25,.25)"/>`;
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<radialGradient id="base" cx="${W / 2}" cy="${H * 0.45}" r="${H * 0.62}" gradientTransform="translate(${W / 2} ${H * 0.45}) scale(0.62 1) translate(${-W / 2} ${-H * 0.45})" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="#f4e9ce"/><stop offset="0.6" stop-color="#ead9b3"/><stop offset="1" stop-color="#d2b784"/></radialGradient>
<radialGradient id="fox"><stop offset="0" stop-color="rgba(150,95,38,.2)"/><stop offset=".6" stop-color="rgba(150,95,38,.07)"/><stop offset="1" stop-color="rgba(150,95,38,0)"/></radialGradient>
<filter id="mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .003" numOctaves="4" seed="3"/>
  <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .42  0 0 0 0 .24  0 0 0 -1.1 .62"/></filter>
<filter id="cloud" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".007" numOctaves="3" seed="6"/>
  <feColorMatrix values="0 0 0 0 .98  0 0 0 0 .95  0 0 0 0 .86  0 0 0 -0.9 .5"/></filter>
<filter id="fib" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".28 .07" numOctaves="2" seed="8"/>
  <feColorMatrix values="0 0 0 0 .42  0 0 0 0 .32  0 0 0 0 .2  0 0 0 -3.2 1.62"/></filter>
<filter id="fib2" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".05 .8" numOctaves="2" seed="12"/>
  <feColorMatrix values="0 0 0 0 .42  0 0 0 0 .32  0 0 0 0 .2  0 0 0 -2.4 1.05"/></filter>
<filter id="tooth" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="21"/>
  <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .17  0 0 0 -1.6 .78"/></filter>
<filter id="ragged" x="-50%" y="-50%" width="200%" height="200%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#base)"/>
<rect width="${W}" height="${H}" filter="url(#mottle)" opacity=".55"/>
<rect width="${W}" height="${H}" filter="url(#cloud)" opacity=".45"/>
<rect width="${W}" height="${H}" filter="url(#tooth)" opacity=".3"/>
<rect width="${W}" height="${H}" filter="url(#fib)" opacity=".22"/>
<path d="${laid}" stroke="rgba(120,90,50,.045)" stroke-width="1" fill="none"/>
<path d="${chain}" stroke="rgba(120,90,50,.07)" stroke-width="2.2" fill="none"/>
<path d="${chain}" stroke="rgba(255,248,228,.08)" stroke-width="7" fill="none"/>
${fox}
</svg>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orrpaper-'));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H } });
await p.setContent(`<html><body style="margin:0">${svg}</body></html>`);
await p.waitForTimeout(300);
const png = path.join(tmp, 'paper.png');
await p.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: H } });
await b.close();
fs.mkdirSync(path.dirname(OUT), { recursive: true });
execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').convert('RGB').save('${OUT}', 'WEBP', quality=82, method=6)`]);
console.log(OUT, fs.statSync(OUT).size, 'bytes');
