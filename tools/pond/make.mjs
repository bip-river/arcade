// Draws the art for Klondike's Pond look: ink-wash card faces and back, and the water.
// Run from the repo root:  node tools/pond/make.mjs
// Needs playwright (global) and python3 with Pillow (to save WebP).
// Output: assets/img/pond/*.webp   (suit order follows SUIT_PATHS: clubs, diamonds, hearts, spades)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = 'assets/img/pond';
const src = fs.readFileSync('js/core/cards.js', 'utf8');
const block = src.slice(src.indexOf('export const SUIT_PATHS'));
const PATHS = [...block.matchAll(/'(M[^']+)'/g)].slice(0, 4).map(m => m[1]);
if (PATHS.length !== 4) throw new Error('could not read suit paths');

export const INDIGO = '#1f2d5a', VERMILION = '#cf3f2c';
const SUITS = ['c', 'd', 'h', 's'];
const COLOR = { c: INDIGO, s: INDIGO, d: VERMILION, h: VERMILION };

const DEFS = `<defs>
<filter id="ink" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d"/><feGaussianBlur in="d" stdDeviation=".35"/></filter>
<filter id="wash" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="14"/><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="bloom" x="-50%" y="-50%" width="200%" height="200%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="38" result="d"/><feGaussianBlur in="d" stdDeviation="7"/></filter>
<filter id="fib"><feTurbulence type="fractalNoise" baseFrequency=".7 .09" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .38  0 0 0 0 .28  0 0 0 .15 0"/></filter>
<filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="mist"><feGaussianBlur stdDeviation="22"/></filter>
</defs>`;

function rnd(seed) { let a = seed; return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296; }

function motif(u, col) {
  switch (u) {
    case 's': return `<path d="M-60 80 L-25 30 L-5 58 L28 0 L70 80Z" fill="${col}" opacity=".09"/><path d="M-60 80 L-25 30 L-5 58 L28 0" fill="none" stroke="${col}" stroke-width="2" opacity=".22"/>`;
    case 'c': return [[-44, 60], [-30, 70], [-18, 62]].map(([x, y], i) => `<path d="M${x} ${y} L${x} ${y - 120}" stroke="${col}" stroke-width="${6 - i}" opacity=".18"/>${[20, 50, 80].map(k => `<path d="M${x - 4} ${y - k} h8" stroke="#fbf6e8" stroke-width="1.5"/>`).join('')}`).join('') + `<path d="M-18 10 q22 -14 40 -4 q-20 14 -40 4z M-24 -20 q-22 -16 -40 -6 q20 16 40 6z" fill="${col}" opacity=".16"/>`;
    case 'h': return [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-16" rx="11" ry="17" fill="${col}" opacity=".14" transform="translate(-40 40) rotate(${a}) scale(1.2)"/>`).join('') + `<circle cx="-40" cy="40" r="4" fill="${col}" opacity=".32"/>` + [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="9" fill="${col}" opacity=".12" transform="translate(40 -50) rotate(${a})"/>`).join('');
    case 'd': return `<circle cx="38" cy="-48" r="22" fill="${col}" opacity=".14"/><g fill="none" stroke="${col}" stroke-width="1.6" opacity=".22"><path d="M-70 62 q20 -8 40 0 t40 0 t40 0"/><path d="M-60 74 q18 -7 36 0 t36 0 t36 0"/></g>`;
  }
}

// One card face, without its rank (the app prints the rank as live text).
function face(u, court) {
  const col = COLOR[u], i = SUITS.indexOf(u), R = rnd(u.charCodeAt(0) * 97 + (court ? 13 : 7));
  const spl = Array.from({ length: 9 }, () => {
    const px = 25 + R() * 100, py = 70 + R() * 120, pr = .8 + R() * 2.2;
    return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${pr.toFixed(1)}" fill="${col}" opacity="${(.25 + R() * .4).toFixed(2)}"/>`;
  }).join('');
  // Where the app puts its big suit mark: 58% wide on a pip card, 22% on a court card.
  const g = court ? 'translate(58.5 163) scale(.33)' : 'translate(31 104) scale(.87)';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="210" viewBox="0 0 150 210">${DEFS}
<rect width="150" height="210" fill="#fbf6e8"/><rect width="150" height="210" filter="url(#fib)"/>
<g transform="translate(80 120)" filter="url(#bloom)"><ellipse cx="0" cy="22" rx="52" ry="56" fill="${col}" opacity=".17"/><ellipse cx="-22" cy="40" rx="30" ry="26" fill="${col}" opacity=".12"/></g>
<g transform="translate(75 120)" filter="url(#wash)">${motif(u, col)}</g>
<g filter="url(#ink)" fill="${col}">${spl}<g transform="${g}"><path d="${PATHS[i]}"/></g></g>
<g filter="url(#ink)"><rect x="121" y="171" width="19" height="23" rx="2" fill="${col}" opacity=".85"/><g transform="translate(125 177) scale(.11)" fill="#fbf6e8"><path d="${PATHS[i]}"/></g></g>
<rect x="6" y="6" width="138" height="198" rx="8" fill="none" stroke="${col}" stroke-opacity=".55" stroke-width="1.2" filter="url(#ink)"/>
</svg>`;
}

const back = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="210" viewBox="0 0 150 210">${DEFS}
<rect width="150" height="210" fill="#1f2d4a"/><g filter="url(#bloom)"><ellipse cx="75" cy="105" rx="60" ry="80" fill="#4a6aa0" opacity=".45"/></g>
<g filter="url(#ink)"><circle cx="75" cy="105" r="38" fill="none" stroke="#f6efdc" stroke-width="9" stroke-dasharray="190 50" stroke-linecap="round" transform="rotate(-60 75 105)"/><circle cx="108" cy="72" r="5" fill="#d8a64a"/></g>
<rect x="6" y="6" width="138" height="198" rx="8" fill="none" stroke="#f6efdc" stroke-opacity=".5" stroke-width="1.2" filter="url(#ink)"/></svg>`;

// The water: still, with pads and old ripples. The koi and new ripples are live.
function water(night) {
  const c = night
    ? { a: '#0c1824', b: '#1c3a4e', rip: '#9fd0d8', ro: .16, pad: '#1f4a3f', lotus: '#f0d5d8', mist: '#9fd0d8' }
    : { a: '#dcebe4', b: '#a8cac6', rip: '#2f6f77', ro: .22, pad: '#5f9a78', lotus: '#f2b8c0', mist: '#ffffff' };
  const rings = [[250, 1250, 1.6, .5, [60, 120, 190, 270, 360]], [110, 1500, 1.5, .45, [50, 100, 160]], [330, 760, 1.3, .4, [40, 80]]]
    .map(([x, y, kx, ky, rs]) => rs.map(r => `<ellipse cx="${x}" cy="${y}" rx="${r * kx * 1.6}" ry="${r * ky * 1.6}" fill="none" stroke="${c.rip}" stroke-opacity="${c.ro}" stroke-width="2.4"/>`).join('')).join('');
  const pads = [[620, 1090, 70], [130, 1170, 52], [660, 1470, 62], [330, 1620, 48], [90, 880, 40]]
    .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .38}" fill="${c.pad}" opacity=".85"/><ellipse cx="${x + r * .2}" cy="${y - 3}" rx="${r * .25}" ry="${r * .1}" fill="${c.lotus}" opacity=".9"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="1700" viewBox="0 0 780 1700">${DEFS}
<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></linearGradient></defs>
<rect width="780" height="1700" fill="url(#w)"/><g filter="url(#mist)" opacity="${night ? .06 : .16}"><ellipse cx="200" cy="520" rx="320" ry="60" fill="${c.mist}"/><ellipse cx="620" cy="900" rx="300" ry="50" fill="${c.mist}"/></g>
${rings}<g filter="url(#ink)">${pads}</g></svg>`;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pond-'));
const jobs = [];
for (const u of SUITS) { jobs.push([`face-${u}`, face(u, false), 150, 210, 2]); jobs.push([`court-${u}`, face(u, true), 150, 210, 2]); }
jobs.push(['back', back, 150, 210, 2], ['water-day', water(false), 780, 1700, 1], ['water-night', water(true), 780, 1700, 1]);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, svg, w, h, k] of jobs) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<body style="margin:0;background:#fff">${svg}</body>`);
  await page.waitForTimeout(80);
  const png = path.join(tmp, name + '.png');
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: k });
  const pg = await ctx.newPage();
  await pg.setContent(`<body style="margin:0">${svg}</body>`);
  await pg.waitForTimeout(80);
  await pg.screenshot({ path: png, clip: { x: 0, y: 0, width: w, height: h } });
  await ctx.close();
}
await browser.close();

fs.mkdirSync(OUT, { recursive: true });
execFileSync('python3', ['-I', '-c', `
import sys, glob, os
from PIL import Image
for p in glob.glob(sys.argv[1] + '/*.png'):
    n = os.path.basename(p)[:-4]
    q = 78 if n.startswith('water') else 86
    Image.open(p).convert('RGB').save(os.path.join(sys.argv[2], n + '.webp'), 'WEBP', quality=q, method=6)
`, tmp, OUT]);
for (const f of fs.readdirSync(OUT)) console.log(f, fs.statSync(path.join(OUT, f)).size);
