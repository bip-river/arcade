// The real sky, worked out on the phone from the date alone: where the planets are, the
// moon's phase, the year's meteor showers, solstices and eclipses, and real constellations.
// Jack's picks, 2026-12-10 ("By learning, I mean about the real sky"): Orrery's own sky
// stays invented, and the real one comes in beside it, true, quiet and never needed to play.
//
// No screen and no network, so the rules and the tests can use it. No location either: a
// date is the same sky for everyone, near enough for planets, the moon and showers.
//
// Planets: JPL's approximate Keplerian elements (E. M. Standish, "Keplerian Elements for
// Approximate Positions of the Major Planets", valid 1800-2050), in the ecliptic plane only:
// within a degree or two, plenty for "Saturn is up after sunset".
// Constellation lines and star positions: d3-celestial by Olaf Frohn (BSD-3-Clause), the
// brightest stars of each kept, projected as seen from Earth (north up, east to the left).
// Its notice, as its license asks:
//   Copyright (c) 2015, Olaf Frohn. All rights reserved.
//   Redistribution and use in source and binary forms, with or without modification, are
//   permitted provided that the following conditions are met: 1. Redistributions of source
//   code must retain the above copyright notice, this list of conditions and the following
//   disclaimer. 2. Redistributions in binary form must reproduce the above copyright notice,
//   this list of conditions and the following disclaimer in the documentation and/or other
//   materials provided with the distribution. 3. Neither the name of the copyright holder
//   nor the names of its contributors may be used to endorse or promote products derived from
//   this software without specific prior written permission.
//   THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY
//   EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
//   MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL
//   THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
//   SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT
//   OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
//   HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR
//   TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
//   SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

const DAY = 864e5, rad = Math.PI / 180;

// ---------- the planets ----------
// a (AU), e, mean longitude L and its rate (deg, deg per century), longitude of perihelion and its rate
const EL = {
  Mercury: [0.38709927, 0.20563593, 252.25032350, 149472.67411175, 77.45779628, 0.16047689],
  Venus: [0.72333566, 0.00677672, 181.97909950, 58517.81538729, 131.60246718, 0.00268329],
  Earth: [1.00000261, 0.01671123, 100.46457166, 35999.37244981, 102.93768193, 0.32327364],
  Mars: [1.52371034, 0.09339410, -4.55343205, 19140.30268499, -23.94362959, 0.44441088],
  Jupiter: [5.20288700, 0.04838624, 34.39644051, 3034.74612775, 14.72847983, 0.21252668],
  Saturn: [9.53667594, 0.05386179, 49.95424423, 1222.49362201, 92.59887831, -0.41897216],
};
export const PLANETS = Object.keys(EL);
// Where a planet is round the sun on a date: x, y in AU (ecliptic), and its longitude.
export function planetPos(name, ms) {
  const T = (ms / DAY + 2440587.5 - 2451545) / 36525, [a, e, L0, Ld, w0, wd] = EL[name];
  const L = L0 + Ld * T, w = w0 + wd * T;
  const M = ((((L - w) % 360) + 540) % 360 - 180) * rad;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), r = Math.hypot(x, y), lon = Math.atan2(y, x) + w * rad;
  return { x: r * Math.cos(lon), y: r * Math.sin(lon), r, a, lon };
}
// How far a planet stands from the sun in our sky (degrees), and on which side:
// east of the sun is the evening sky, west the morning.
export function elongation(name, ms) {
  const E = planetPos('Earth', ms), P = planetPos(name, ms);
  let d = (Math.atan2(P.y - E.y, P.x - E.x) - Math.atan2(-E.y, -E.x)) / rad;
  d = ((d % 360) + 540) % 360 - 180;
  return d;
}
// When to look: 'evening', 'morning', 'night' (up all night) or 'hidden' (too near the sun).
export function whenToSee(name, ms) {
  const d = elongation(name, ms), a = Math.abs(d), near = name === 'Mercury' ? 18 : 15;
  return a < near ? 'hidden' : a > 150 ? 'night' : d > 0 ? 'evening' : 'morning';
}
export const SEE_TEXT = {
  evening: 'in the evening, after sunset',
  morning: 'in the morning, before sunrise',
  night: 'up all night, opposite the sun',
  hidden: 'too close to the sun to see',
};

// ---------- the moon ----------
const SYN = 29.530588853, NEW_REF = Date.UTC(2000, 0, 6, 18, 14);
// The moon's age in days and its phase, 0 new, 0.5 full; lit is the share of its face in light.
export function moonOf(ms) {
  const age = ((((ms - NEW_REF) / DAY) % SYN) + SYN) % SYN, ph = age / SYN;
  const lit = (1 - Math.cos(2 * Math.PI * ph)) / 2;
  const name = ph < 0.03 || ph > 0.97 ? 'New moon' : ph < 0.22 ? 'Waxing crescent' : ph < 0.28 ? 'First quarter' : ph < 0.47 ? 'Waxing gibbous' : ph < 0.53 ? 'Full moon' : ph < 0.72 ? 'Waning gibbous' : ph < 0.78 ? 'Last quarter' : 'Waning crescent';
  return { age, ph, lit, name };
}
export const moonPhase = ms => moonOf(ms).ph;

// ---------- the year's sky ----------
// Showers by the night they peak (month from 0, day); each is good the night before too.
export const SHOWERS = [
  { name: 'Quadrantids', m: 0, d: 3, from: 'a small, dark asteroid, 2003 EH1' },
  { name: 'Lyrids', m: 3, d: 22, from: 'Comet Thatcher, which last came by in 1861' },
  { name: 'Eta Aquariids', m: 4, d: 6, from: 'Halley’s Comet' },
  { name: 'Perseids', m: 7, d: 12, from: 'Comet Swift–Tuttle' },
  { name: 'Orionids', m: 9, d: 21, from: 'Halley’s Comet, the same dust as the Eta Aquariids' },
  { name: 'Leonids', m: 10, d: 17, from: 'Comet Tempel–Tuttle' },
  { name: 'Geminids', m: 11, d: 14, from: 'a rocky asteroid, 3200 Phaethon, not a comet at all' },
];
// Total eclipses, 2026 to 2030 (NASA's eclipse pages).
export const ECLIPSES = [
  { y: 2026, m: 2, d: 3, kind: 'lunar', where: 'the Pacific, Asia, Australia and the Americas' },
  { y: 2026, m: 7, d: 12, kind: 'solar', where: 'Greenland, Iceland and Spain' },
  { y: 2027, m: 7, d: 2, kind: 'solar', where: 'Spain, North Africa and Arabia' },
  { y: 2028, m: 6, d: 22, kind: 'solar', where: 'Australia and New Zealand' },
  { y: 2028, m: 11, d: 31, kind: 'lunar', where: 'Europe, Africa, Asia and Australia' },
  { y: 2029, m: 5, d: 26, kind: 'lunar', where: 'the Americas, Europe and Africa' },
  { y: 2029, m: 11, d: 20, kind: 'lunar', where: 'the Americas, Europe, Africa and Asia' },
  { y: 2030, m: 10, d: 25, kind: 'solar', where: 'southern Africa and Australia' },
];
// The turning points of the year, near enough by the date alone (each moves a day either way).
const SEASONS = [
  { m: 2, d: 20, kind: 'equinox', text: 'The equinox: day and night about the same length everywhere' },
  { m: 5, d: 21, kind: 'shortest', text: 'The longest day in the north, the longest night in the south' },
  { m: 8, d: 22, kind: 'equinox', text: 'The equinox: day and night about the same length everywhere' },
  { m: 11, d: 21, kind: 'longest', text: 'The longest night of the year in the north' },
];
// A date as its calendar day (the phone's own), at noon.
const noon = (y, m, d) => Date.UTC(y, m, d, 12);
// What the sky holds on a calendar day: a list, the most wonderful first.
export function eventsOn(y, m, d) {
  const out = [], t = noon(y, m, d);
  for (const e of ECLIPSES) if (e.y === y && e.m === m && e.d === d) out.push({ kind: e.kind === 'solar' ? 'eclipse' : 'blood', text: e.kind === 'solar' ? `A total eclipse of the sun today, seen from ${e.where}` : `A total eclipse of the moon tonight, seen from ${e.where}`, short: e.kind === 'solar' ? `A total eclipse of the sun, seen from ${e.where}` : `A total eclipse of the moon, seen from ${e.where}`, where: e.where });
  for (const s of SHOWERS) if (s.m === m && (s.d === d || s.d - 1 === d)) out.push({ kind: 'shower', name: s.name, peak: s.d === d, text: `The ${s.name} peak ${s.d === d ? 'tonight' : 'tomorrow night'}`, short: `The ${s.name} meteor shower peaks, with meteors from ${s.from}`, from: s.from });
  for (const s of SEASONS) if (s.m === m && s.d === d) out.push({ kind: s.kind, text: s.text, short: s.text });
  const mo = moonOf(t), age0 = SYN / 2;
  if (Math.abs(mo.age - age0) <= 0.5) out.push({ kind: 'full', text: 'A full moon tonight', short: 'Full moon' });
  return out;
}
// The next few things to look for, from a date on (each a day, a line and a time in ms).
export function comingUp(ms, n = 4) {
  const d0 = new Date(ms), list = [];
  for (let i = 0; i < 400 && list.length < n; i++) {
    const dd = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
    for (const e of eventsOn(dd.getFullYear(), dd.getMonth(), dd.getDate())) {
      if (e.kind === 'shower' && !e.peak) continue;   // say it once, on its night
      list.push({ at: dd.getTime(), day: i, ...e });
    }
  }
  return list.slice(0, n);
}
// Tonight's sky is numbered by days from 2026-01-01 (see tonightN): its calendar day.
export const DAILY_BASE = 1000000;
export function dayOfDaily(n) {
  const t = new Date(Date.UTC(2026, 0, 1) + (n - DAILY_BASE) * DAY);
  return [t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()];
}
// What a daily chart makes of its night: the one event that changes the table, if any.
export function nightOf(n) {
  if (n < DAILY_BASE) return null;
  const [y, m, d] = dayOfDaily(n), ev = eventsOn(y, m, d);
  return ev.find(e => ['eclipse', 'blood', 'shower', 'longest', 'full'].includes(e.kind)) || null;
}

// ---------- real constellations ----------
// Each: the shape as it stands in the sky (p, l), its brightest stars' names, the months it
// is best in the evening sky (for the north, 0 = January), and what to know.
const SHAPES = {
  Ori: { p: [[-0.51, -0.74], [0.24, -0.63], [0.51, 0.85], [0.07, 0.04], [-0.01, -1.0], [-0.15, 0.21], [-0.33, 1.0], [-0.03, 0.13]], l: [[0, 1], [0, 4], [0, 5], [1, 3], [1, 4], [2, 3], [3, 7], [5, 6], [5, 7]], stars: ["Betelgeuse", "Bellatrix", "Rigel", "Mintaka", "Meissa", "Alnitak", "Saiph", "Alnilam"], mag: [0.5, 1.6, 0.2, 2.2, 3.4, 1.7, 2.1, 1.7] },
  Gem: { p: [[1.0, -0.02], [0.82, -0.01], [0.34, -0.25], [-0.74, -0.95], [-1.0, -0.58], [-0.47, 0.05], [0.5, 0.6], [0.33, 0.95]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]], stars: ["Propus", "Tejat", "Mebsuta", "Castor", "Pollux", "Wasat", "Alhena", "Alzirr"], mag: [3.3, 2.9, 3.1, 1.6, 1.2, 3.5, 1.9, 3.4] },
  Leo: { p: [[0.68, 0.48], [0.68, 0.16], [0.48, -0.05], [-0.37, -0.11], [-1.0, 0.25], [-0.4, 0.23], [0.52, -0.29], [0.88, -0.48], [1.0, -0.34]], l: [[0, 1], [0, 5], [1, 2], [2, 3], [2, 6], [3, 4], [4, 5], [6, 7], [7, 8]], stars: ["Regulus", "Al Jabhah", "Algieba", "Zosma", "Denebola", "Chertan", "Adhafera", "Rasalas", "Algenubi"], mag: [1.4, 3.5, 2.0, 2.6, 2.1, 3.3, 3.4, 3.9, 3.0] },
  UMa: { p: [[0.19, 0.02], [0.86, -0.46], [1.0, -0.05], [0.45, 0.27], [-0.24, 0.08], [-0.59, 0.1], [-1.0, 0.46]], l: [[0, 1], [0, 3], [0, 4], [1, 2], [2, 3], [4, 5], [5, 6]], stars: ["Megrez", "Dubhe", "Merak", "Phecda", "Alioth", "Mizar", "Alkaid"], mag: [3.3, 1.8, 2.3, 2.4, 1.8, 2.2, 1.9] },
  Sco: { p: [[0.95, -0.44], [0.96, -0.75], [0.88, -1.0], [0.37, -0.45], [0.24, -0.31], [-0.02, 0.2], [-0.05, 0.52], [-0.76, 1.0], [-0.96, 0.78], [-0.75, 0.48]], l: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]], stars: ["Fang", "Dschubba", "Acrab", "Antares", "Paikauhale", "Larawag", "Xamidimura", "Sargas", "Girtab", "Shaula"], mag: [2.9, 2.3, 2.6, 1.1, 2.8, 2.3, 3, 1.9, 3.0, 1.6] },
  Lyr: { p: [[0.21, -0.42], [0.22, -1.0], [0.65, -0.77], [-0.36, -0.22], [-0.65, 1.0], [-0.1, 0.81]], l: [[0, 1], [0, 2], [0, 3], [0, 5], [1, 2], [3, 4], [4, 5]], stars: ["Nasr Alwaki", "", "Vega", "", "Sulafat", "Sheliak"], mag: [4.3, 4.6, 0.0, 4.2, 3.2, 3.5] },
  Cyg: { p: [[-0.63, 0.51], [-0.22, 0.06], [0.31, -0.32], [0.6, -1.0], [-0.46, -0.35], [0.63, 1.0]], l: [[0, 1], [1, 2], [1, 4], [1, 5], [2, 3]], stars: ["Aljanah", "Sadr", "Fawaris", "", "Deneb", "Albireo"], mag: [2.5, 2.2, 2.9, 3.8, 1.2, 3.0] },
  Cas: { p: [[-1.0, -0.61], [-0.55, 0.01], [0.03, -0.04], [0.39, 0.61], [1.0, 0.11]], l: [[0, 1], [1, 2], [2, 3], [3, 4]], stars: ["Segin", "Ruchbah", "Navi", "Shedar", "Caph"], mag: [3.4, 2.7, 2.1, 2.2, 2.3] },
  Peg: { p: [[0.17, -0.64], [-0.08, -0.52], [-0.86, -0.64], [-1.0, 0.12], [-0.09, 0.16], [0.21, 0.4], [0.65, 0.64], [1.0, 0.42]], l: [[0, 1], [1, 2], [1, 4], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]], stars: ["Matar", "Scheat", "Alpheratz", "Algenib", "Markab", "Homam", "Biham", "Enif"], mag: [2.9, 2.4, 2.1, 2.8, 2.5, 3.4, 3.5, 2.4] },
  Cru: { p: [[-0.69, -0.12], [0.69, -0.44], [0.18, 1.0], [-0.0, -1.0]], l: [[0, 1], [2, 3]], stars: ["Mimosa", "Imai", "Acrux", "Gacrux"], mag: [1.2, 2.8, 0.8, 1.6] },
};
export const REAL = [
  { id: 'Ori', name: 'Orion', months: [11, 0, 1, 2], story: ['The hunter rises', [['fig', 'Light Orion'], ['orbit', 'Loop the orbit as he climbs'], ['ramp', 'Ride the ramp to his belt'], ['sun', 'Shoot the sun to light Betelgeuse']]],
    know: ['Orion’s three belt stars are easy to find on winter evenings. Follow the belt down and to the left to Sirius, the brightest star of the night; up and to the right, to orange Aldebaran.', 'Betelgeuse, his red shoulder, is a supergiant: put in place of the sun, it would reach past the orbit of Mars. Rigel, his blue-white foot, is far hotter.'] },
  { id: 'Gem', name: 'Gemini', months: [0, 1, 2, 3], story: ['The twins', [['fig', 'Light Gemini'], ['planet', 'Strike the planets for Castor'], ['sling', 'Strike the slingshots for Pollux'], ['ramp', 'Ride the ramp to bring them together']]],
    know: ['Castor and Pollux are the twins’ heads, two bright stars side by side. Pollux is the brighter and a little orange; Castor is really six stars, in three pairs, too close for any eye to split.', 'The Geminids, the richest meteor shower of the year, seem to fly out of Gemini every December.'] },
  { id: 'Leo', name: 'Leo', months: [2, 3, 4, 5], story: ['The lion', [['fig', 'Light Leo'], ['moons', 'Clear the moons to wake him'], ['orbit', 'Loop the orbit as he prowls'], ['ramp', 'Ride the ramp to his mane']]],
    know: ['Leo’s head is a backward question mark of stars called the Sickle, with Regulus at its foot. The sun passes in front of Leo every August, so the lion belongs to spring evenings.', 'Regulus spins so fast, once every 16 hours, that it bulges at its middle. The Leonid meteors come out of the Sickle each November.'] },
  { id: 'UMa', name: 'The Big Dipper', months: [2, 3, 4, 5, 6], story: ['The dipper', [['fig', 'Light the Big Dipper'], ['ramp', 'Ride the ramp to fill it'], ['spinner', 'Spin the spinner to stir it'], ['orbit', 'Loop the orbit to pour']]],
    know: ['The two stars at the end of the Dipper’s bowl, Dubhe and Merak, point to Polaris, the North Star, which barely moves all night because the Earth’s axis points almost straight at it.', 'Look closely at Mizar, the bend in the handle: a fainter star, Alcor, sits beside it. Seeing both was once called a test of good eyes.'] },
  { id: 'Sco', name: 'Scorpius', months: [5, 6, 7], story: ['The scorpion', [['fig', 'Light Scorpius'], ['sling', 'Strike the slingshots for its claws'], ['orbit', 'Loop the orbit down its tail'], ['planet', 'Strike the planets to sting']]],
    know: ['Antares, the scorpion’s red heart, gets its name from the Greek for “rival of Mars”, for its color. It is so big that it would swallow the orbit of Mars too.', 'Scorpius sits low in the south on northern summer nights, but stands high overhead from Australia, where its curling tail is one of the finest sights in the sky.'] },
  { id: 'Lyr', name: 'Lyra', months: [6, 7, 8, 9], story: ['The lyre', [['fig', 'Light Lyra'], ['planet', 'Strike the planets to pluck it'], ['spinner', 'Spin the spinner for a trill'], ['stars', 'Light stars for the song']]],
    know: ['Vega, in Lyra, is the fifth-brightest star of the night. The light you see from it left about 25 years ago.', 'Earth’s axis slowly wobbles, like a spinning top. In about 12,000 years Vega will be the North Star.'] },
  { id: 'Cyg', name: 'Cygnus', months: [6, 7, 8, 9], story: ['The swan’s flight', [['fig', 'Light Cygnus'], ['orbit', 'Loop the orbit down the Milky Way'], ['ramp', 'Ride the ramp to Deneb'], ['moons', 'Clear the moons for Albireo']]],
    know: ['Cygnus, the swan, flies down the Milky Way and is also called the Northern Cross. Deneb, its tail, is very far away, about 2,600 light years by most measures, yet one of the brightest stars we see: it gives off many thousands of times the sun’s light.', 'Albireo, the swan’s head, looks like one star. A small telescope shows two, one gold and one blue.'] },
  { id: 'Cas', name: 'Cassiopeia', months: [9, 10, 11, 0], story: ['The queen’s chair', [['fig', 'Light Cassiopeia'], ['spinner', 'Spin the spinner to turn her'], ['orbit', 'Loop the orbit round the pole'], ['ramp', 'Ride the ramp to her throne']]],
    know: ['Cassiopeia is a W of five stars on the far side of Polaris from the Big Dipper. Through the night it wheels round the pole and turns into an M.', 'From Canada, the northern United States and most of Europe, Cassiopeia never sets: it circles the pole all year.'] },
  { id: 'Peg', name: 'Pegasus', months: [8, 9, 10, 11], story: ['The winged horse', [['fig', 'Light Pegasus'], ['ramp', 'Ride the ramp to take off'], ['orbit', 'Loop the orbit to fly'], ['sling', 'Strike the slingshots for its hooves']]],
    know: ['The Great Square of Pegasus is four stars on autumn evenings, almost empty inside: count the faint stars you can see within it to judge how dark your sky is.', 'One corner of the Great Square, Alpheratz, officially belongs to Andromeda next door. Beside it, on a dark night, the Andromeda Galaxy shows as a faint smudge: 2.5 million light years away, the farthest thing most eyes can see.'] },
  { id: 'Cru', name: 'The Southern Cross', months: [2, 3, 4, 5], south: true, story: ['The cross', [['fig', 'Light the Southern Cross'], ['planet', 'Strike the planets to find south'], ['orbit', 'Loop the orbit round the pole'], ['stars', 'Light stars along the Milky Way']]],
    know: ['The Southern Cross is the smallest of the 88 constellations, and it can’t be seen from most of the United States or Europe. Sailors in the south followed its long bar toward the south pole of the sky.', 'It is on the flags of Australia, New Zealand, Brazil, Papua New Guinea and Samoa.'] },
].map(c => ({ ...c, ...SHAPES[c.id] }));
export const realOf = name => REAL.find(c => c.name === name) || null;
// The constellation a voyage chart holds: every other chart from the second, in turn.
export const realForChart = k => (k >= 2 && k % 2 === 0 ? REAL[(k / 2 - 1) % REAL.length] : null);
// Tonight's sky shows one that is up in the evening this month (the north's sky; the
// Southern Cross only when nothing else is).
export function realForNight(n) {
  const [, m, d] = dayOfDaily(n), up = REAL.filter(c => c.months.includes(m) && !c.south);
  const list = up.length ? up : REAL;
  return list[d % list.length];
}
export const realStories = Object.fromEntries(REAL.map(c => [c.name, c.story]));

// ---------- facts ----------
// One at a time, at calm moments (between balls, on a finished chart) and kept in the atlas.
// Each checked; about: what it belongs to, for the atlas.
export const FACTS = [
  { id: 'venus-day', about: 'Venus', text: 'Venus turns once every 243 Earth days, backward, and goes round the sun in 225. Its day is longer than its year, and from its surface the sun rises in the west.' },
  { id: 'venus-hot', about: 'Venus', text: 'Venus is the hottest planet, about 465 °C at the ground, hotter than Mercury, which is closer to the sun. Its thick air of carbon dioxide holds the heat in.' },
  { id: 'mercury-temp', about: 'Mercury', text: 'Mercury has almost no air to keep it warm: about 430 °C in its day, about −180 °C in its night. Its year is only 88 Earth days long.' },
  { id: 'mars-red', about: 'Mars', text: 'Mars is red because its dust is full of iron oxide: rust. Olympus Mons there is a volcano about 22 km high, two and a half times the height of Everest.' },
  { id: 'mars-moons', about: 'Mars', text: 'Mars has two small, lumpy moons, Phobos and Deimos. Phobos circles so low that it goes round three times in one Martian day.' },
  { id: 'jupiter-spot', about: 'Jupiter', text: 'Jupiter’s Great Red Spot is a storm wider than the Earth, watched since at least the 1830s. Jupiter holds more than twice the mass of all the other planets together.' },
  { id: 'jupiter-moons', about: 'Jupiter', text: 'In January 1610 Galileo saw four moons going round Jupiter: Io, Europa, Ganymede and Callisto. Steady binoculars show them tonight as tiny stars in a line.' },
  { id: 'saturn-rings', about: 'Saturn', text: 'Saturn’s rings are mostly water ice, about 270,000 km across, yet in most places only about ten meters thick.' },
  { id: 'saturn-float', about: 'Saturn', text: 'Saturn is the only planet lighter than water for its size. One Saturn year lasts about 29 and a half Earth years.' },
  { id: 'uranus-tilt', about: 'Uranus', text: 'Uranus spins on its side, tipped over by about 98 degrees. William Herschel found it in 1781, the first planet discovered with a telescope.' },
  { id: 'neptune-math', about: 'Neptune', text: 'Neptune was found with mathematics before anyone saw it: Urbain Le Verrier worked out where it must be from its pull on Uranus, and Johann Galle found it there in 1846, within a degree.' },
  { id: 'pluto-heart', about: 'Pluto', text: 'Pluto has a pale, heart-shaped region, half of it a plain of nitrogen ice, first seen when the New Horizons spacecraft flew past in 2015. It has been called a dwarf planet since 2006.' },
  { id: 'vesta', about: 'Vesta', text: 'Vesta is the brightest asteroid, and on the best nights it can just be seen without a telescope. The Dawn spacecraft circled it in 2011 and 2012.' },
  { id: 'ceres', about: 'Ceres', text: 'Ceres, found in 1801, was the first object discovered in the asteroid belt and is the largest there: a dwarf planet. The bright spots in its crater Occator are salt.' },
  { id: 'io', about: 'Io', text: 'Io, a moon of Jupiter, is the most volcanic place in the solar system. Jupiter’s pull kneads it like dough and keeps it hot inside.' },
  { id: 'titan', about: 'Titan', text: 'Titan, Saturn’s largest moon, has thick air and lakes of liquid methane and ethane. The Huygens probe landed on it in 2005.' },
  { id: 'sun-light', about: 'The sun', text: 'Sunlight takes about 8 minutes and 20 seconds to reach us. If the sun went out, we wouldn’t know for eight minutes.' },
  { id: 'moon-face', about: 'The moon', text: 'The moon always shows us the same face, because it turns once for each trip round the Earth. It is drifting away from us by about 3.8 cm a year.' },
  { id: 'moon-full', about: 'The moon', text: 'A full moon rises around sunset and sets around sunrise, because it sits opposite the sun in the sky.' },
  { id: 'geminids', about: 'Meteor showers', text: 'Most meteor showers are dust from comets. The Geminids come from a rocky asteroid, 3200 Phaethon. A meteor is a grain of dust burning up about 100 km above the ground.' },
  { id: 'halley', about: 'Meteor showers', text: 'Halley’s Comet gives us two meteor showers a year, the Eta Aquariids in May and the Orionids in October, as Earth crosses the dust it left behind.' },
  { id: 'sirius', about: 'Stars', text: 'Sirius is the brightest star of the night sky, 8.6 light years away. It looks like it twinkles in colors when it is low, as our air bends its light.' },
  { id: 'polaris', about: 'Stars', text: 'Polaris isn’t the brightest star, but it barely moves all night: Earth’s axis points almost straight at it. Its height above your horizon is about your latitude.' },
  { id: 'milky-way', about: 'Stars', text: 'The Milky Way is our own galaxy seen from inside, a disk of a few hundred billion stars. On a dark night it shows as a pale band across the sky.' },
];
const FACT_ABOUT = { shower: ['geminids', 'halley'], full: ['moon-full', 'moon-face'], blood: ['moon-face'], eclipse: ['sun-light'] };
// The fact for a game: tonight's event's own if there is one not yet read, else the first
// not yet read, then round again.
export function factFor(seen = [], night = null) {
  const pref = night && FACT_ABOUT[night.kind] || [];
  const want = pref.map(id => FACTS.find(f => f.id === id)).find(f => f && !seen.includes(f.id));
  return want || FACTS.find(f => !seen.includes(f.id)) || FACTS[seen.length % FACTS.length];
}

// "Look up tonight": a few short lines a person can take outside.
export function lookUp(ms) {
  const lines = [];
  for (const n of ['Venus', 'Jupiter', 'Saturn', 'Mars', 'Mercury']) lines.push({ planet: n, when: whenToSee(n, ms), text: `${n}: ${SEE_TEXT[whenToSee(n, ms)]}` });
  const mo = moonOf(ms), d = new Date(ms), m = d.getMonth();
  const up = REAL.filter(c => c.months.includes(m) && !c.south).map(c => c.name);
  return { planets: lines, moon: mo, up, coming: comingUp(ms, 4) };
}
