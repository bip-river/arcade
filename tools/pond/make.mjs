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

// The water: deep and still, light from the sky lying across it, a few old rings, and lily
// pads drawn as a painter would: notched, veined, their edges lifting, some in flower.
function water(night) {
  const c = night
    ? { a: '#0b1722', b: '#163447', deep: '#071019', rip: '#9fd0d8', ro: .1, padA: '#2f6a4e', padB: '#173a2c', vein: '#6fa58a', rim: '#4d8a6a', petal: '#e9d3dc', petalB: '#b98fa3', heart: '#d9b45a', sky: '#9fd0d8', skyO: .05, shade: '#02080c' }
    : { a: '#e0eee8', b: '#a6c9c4', deep: '#86b1ae', rip: '#2f6f77', ro: .14, padA: '#8fc38f', padB: '#4f8f62', vein: '#cde8c4', rim: '#b4dca6', petal: '#fff4f6', petalB: '#ef9fb2', heart: '#f0c540', sky: '#ffffff', skyO: .22, shade: '#2c5a5a' };
  let id = 0;
  const R = rnd(11);
  // one pad: a disc with its notch, a light middle, veins, a lifted rim; maybe a flower
  const pad = (x, y, r, rot, flower, bud) => {
    const g = 'pg' + (++id), sq = 0.62, notch = 0.2;
    const a0 = notch / 2, a1 = Math.PI * 2 - notch / 2;
    const P = a => [Math.cos(a) * r, Math.sin(a) * r];
    const [sx, sy] = P(a0), [ex, ey] = P(a1);
    const disc = `M0 0L${sx.toFixed(1)} ${sy.toFixed(1)}A${r} ${r} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)}Z`;
    let veins = '';
    for (let i = 0; i < 17; i++) {
      const a = a0 + 0.08 + (a1 - a0 - 0.16) * i / 16, bend = (R() - 0.5) * 0.12, [vx, vy] = P(a), [mx, my] = P(a + bend);
      veins += `M${(Math.cos(a) * r * .1).toFixed(1)} ${(Math.sin(a) * r * .1).toFixed(1)}Q${(mx * .55).toFixed(1)} ${(my * .55).toFixed(1)} ${(vx * .93).toFixed(1)} ${(vy * .93).toFixed(1)}`;
    }
    let out = `<g transform="translate(${x} ${y}) scale(1 ${sq}) rotate(${rot})">
<defs><radialGradient id="${g}" cx=".42" cy=".42" r=".7"><stop offset="0" stop-color="${c.padA}"/><stop offset=".75" stop-color="${c.padB}"/><stop offset="1" stop-color="${c.padB}"/></radialGradient></defs>
<path d="${disc}" fill="${c.shade}" opacity=".22" transform="translate(${r * .06} ${r * .1})" filter="url(#blur8)"/>
<path d="${disc}" fill="url(#${g})"/>
<path d="${veins}" fill="none" stroke="${c.vein}" stroke-width="${(r / 60).toFixed(2)}" stroke-opacity=".45" stroke-linecap="round"/>
<path d="${disc}" fill="none" stroke="${c.rim}" stroke-width="${(r / 22).toFixed(1)}" stroke-opacity=".55"/>
<path d="${disc}" fill="none" stroke="${c.padB}" stroke-width="${(r / 70).toFixed(2)}" stroke-opacity=".9"/>
<ellipse cx="${(-r * .3).toFixed(1)}" cy="${(-r * .35).toFixed(1)}" rx="${(r * .32).toFixed(1)}" ry="${(r * .14).toFixed(1)}" fill="#ffffff" opacity="${night ? .05 : .16}" transform="rotate(-30)"/>
<circle cx="${(r * .32).toFixed(1)}" cy="${(r * .2).toFixed(1)}" r="${(r * .035).toFixed(1)}" fill="#ffffff" opacity="${night ? .25 : .6}"/></g>`;
    if (flower) out += lily(x + r * .08, y - r * .05, r * .42);
    if (bud) out += `<g transform="translate(${x + r * .95} ${y + r * .35}) rotate(-20)"><ellipse rx="${r * .1}" ry="${r * .2}" fill="${c.petalB}"/><path d="M0 ${-r * .2}C${r * .07} ${-r * .05} ${r * .06} ${r * .12} 0 ${r * .18}" fill="none" stroke="${c.petal}" stroke-width="1.2" opacity=".8"/><ellipse rx="${r * .05}" ry="${r * .09}" cy="${r * .18}" fill="${c.padB}"/></g>`;
    return out;
  };
  // a water lily: two rings of pointed petals, white flushing to pink at the base, a gold heart
  const lily = (x, y, r) => {
    const g = 'lg' + (++id);
    const petal = (a, len, w) => `<path d="M0 0C${w} ${-len * .3} ${w * .7} ${-len * .8} 0 ${-len}C${-w * .7} ${-len * .8} ${-w} ${-len * .3} 0 0Z" transform="rotate(${a})" fill="url(#${g})" stroke="${c.petalB}" stroke-width=".8" stroke-opacity=".5"/>`;
    let p = '';
    for (let i = 0; i < 10; i++) p += petal(i * 36 + 8, r, r * .24);
    for (let i = 0; i < 8; i++) p += petal(i * 45 + 24, r * .72, r * .2);
    for (let i = 0; i < 6; i++) p += petal(i * 60 + 4, r * .45, r * .16);
    let st = '';
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; st += `<circle cx="${(Math.cos(a) * r * .13).toFixed(1)}" cy="${(Math.sin(a) * r * .13).toFixed(1)}" r="${(r * .03).toFixed(1)}" fill="${c.heart}"/>`; }
    return `<g transform="translate(${x} ${y}) scale(1 .7)"><defs><linearGradient id="${g}" x1="0" y1="1" x2="0" y2="0" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="${c.petalB}"/><stop offset=".55" stop-color="${c.petal}"/><stop offset="1" stop-color="${c.petal}"/></linearGradient></defs>
<ellipse rx="${r * 1.05}" ry="${r * .9}" cy="${r * .25}" fill="${c.shade}" opacity=".18" filter="url(#blur8)"/>${p}<circle r="${(r * .16).toFixed(1)}" fill="${c.heart}" opacity=".9"/>${st}</g>`;
  };
  // old rings: thin, a light crest and a dark trough together
  const rings = [[250, 1250, [70, 140, 230]], [600, 1560, [60, 120]], [330, 760, [50, 105]]]
    .map(([x, y, rs]) => rs.map((r, i) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r * .82}" fill="none" stroke="#ffffff" stroke-opacity="${(c.ro * (night ? .8 : 1.6) / (i + 1)).toFixed(3)}" stroke-width="1.6"/><ellipse cx="${x}" cy="${y + 2}" rx="${r * 1.5 - 2}" ry="${r * .82 - 1.5}" fill="none" stroke="${c.rip}" stroke-opacity="${(c.ro / (i + 1)).toFixed(3)}" stroke-width="1.4"/>`).join('')).join('');
  const pads = [[620, 1090, 72, 20, true, false], [130, 1180, 54, 200, false, true], [670, 1480, 62, 120, false, false], [330, 1630, 48, 290, true, false], [95, 880, 40, 60, false, false], [470, 1360, 30, 170, false, false]]
    .map(a => pad(...a)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="1700" viewBox="0 0 780 1700">${DEFS}
<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset=".55" stop-color="${c.b}"/><stop offset="1" stop-color="${c.deep}"/></linearGradient>
<filter id="caust" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="21"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${night ? 2.2 : 3.2} ${night ? -1.35 : -1.9}"/><feGaussianBlur stdDeviation="2"/></filter></defs>
<rect width="780" height="1700" fill="url(#w)"/>
<rect width="780" height="1700" filter="url(#caust)" opacity="${night ? .05 : .16}"/>
<g filter="url(#mist)" opacity="${c.skyO}"><ellipse cx="200" cy="520" rx="340" ry="46" fill="${c.sky}" transform="rotate(-6 200 520)"/><ellipse cx="620" cy="930" rx="300" ry="34" fill="${c.sky}" transform="rotate(-4 620 930)"/><ellipse cx="300" cy="1420" rx="380" ry="28" fill="${c.sky}" opacity=".7"/></g>
${rings}${pads}</svg>`;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pond-'));
const jobs = [];
for (const u of SUITS) { jobs.push([`face-${u}`, face(u, false), 150, 210, 2]); jobs.push([`court-${u}`, face(u, true), 150, 210, 2]); }
jobs.push(['back', back, 150, 210, 2], ['water-day', water(false), 780, 1700, 1.5], ['water-night', water(true), 780, 1700, 1.5]);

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
