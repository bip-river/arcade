// Orrery's machines: each a table of its own, described here as data, so the rules, the
// drawing and the charts read whichever machine is in play (useMachine in pinballrules.js).
// Jack's picks (2026-12-10): a fixed list of 8 charts per machine; each machine teaches one
// new idea; extra flippers move with the flipper on their side; every machine passes the
// robot's checks and is played by Jack before it merges. The first is today's table; the
// other four are plain-ink sketches to judge by feel before any art goes in.
//
// The table is 1 wide and 2 tall, y down. Every machine shares the frame: the arch, the
// plunger lane on the right, the left orbit lane with its spinner, the outlanes and
// inlanes, the slingshots and the two flippers at the bottom. What sits above them is the
// machine's own.

export const LANE = 0.885;               // the plunger lane runs from here to the right wall
export const ORBIT_X = 0.115;            // the left orbit lane is between the wall and this guide
export const OUT_L = 0.09, OUT_R = 0.826;   // the posts between the outlanes and the inlanes
export const ARCH = { cx: 0.5, cy: 0.36, rx: 0.46, ry: 0.32 };
export const seg = (x1, y1, x2, y2, o = {}) => ({ x1, y1, x2, y2, ...o });

// The arch over the top, as short straight pieces.
export function arch(n = 32) {
  const out = [];
  let px, py;
  for (let i = 0; i <= n; i++) {
    const t = Math.PI + Math.PI * i / n, x = ARCH.cx + ARCH.rx * Math.cos(t), y = ARCH.cy + ARCH.ry * Math.sin(t);
    if (i) out.push(seg(px, py, x, y));
    px = x; py = y;
  }
  return out;
}
// A smooth curve through points (Catmull-Rom), for the ramps.
export function smooth(pts, per = 10) {
  const out = [];
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
// Inside a triangle, or within m of its edges.
export function inTri(x, y, t, m) {
  let inside = true;
  for (let i = 0; i < 3; i++) {
    const [x1, y1] = t[i], [x2, y2] = t[(i + 1) % 3], [x3, y3] = t[(i + 2) % 3];
    const side = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1), ref = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
    if (side * ref < 0) inside = false;
  }
  if (inside) return true;
  for (let i = 0; i < 3; i++) { const [x1, y1] = t[i], [x2, y2] = t[(i + 1) % 3], dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))); if (Math.hypot(x - x1 - u * dx, y - y1 - u * dy) < m) return true; }
  return false;
}
const segDist = (x, y, s) => { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, u = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - s.x1 - u * dx, y - s.y1 - u * dy); };

export const SLINGS = [[[0.155, 1.4], [0.155, 1.555], [0.255, 1.625]], [[0.76, 1.4], [0.76, 1.555], [0.66, 1.625]]];
const slingWalls = () => SLINGS.flatMap((t, i) => [seg(...t[0], ...t[2], { sling: i }), seg(...t[0], ...t[1]), seg(...t[1], ...t[2])]);
const BOTTOM = [
  { x: 0.29, y: 1.735, rest: 0.52, up: -0.5, side: 0, len: 0.14 },
  { x: 0.625, y: 1.735, rest: Math.PI - 0.52, up: Math.PI + 0.5, side: 1, len: 0.14 },
];
const BANK = [0, 1, 2].map(i => ({ x: 0.79, y1: 0.985 + i * 0.077, y2: 1.052 + i * 0.077 }));
const BANK_WALLS = () => [seg(0.79, 0.975, LANE, 0.9), seg(0.805, 1.22, LANE, 1.15), seg(0.805, 0.975, 0.805, 1.22)];
const SPINNER = { x: 0.075, y: 0.5, w: 0.07 };
const ORRERY_RAMP = [[0.22, 0.99], [0.215, 0.74], [0.215, 0.5], [0.29, 0.33], [0.44, 0.25], [0.6, 0.27], [0.73, 0.37], [0.81, 0.56], [0.835, 0.8], [0.84, 1.08], [0.835, 1.34], [0.82, 1.47]];
const LEFT_MOUTH = { x1: 0.175, x2: 0.265, y: 0.955 };
const MOUTH_WALLS = (m, y0 = 0.9, y1 = 1.0) => [seg(m.x1, y0, m.x1, y1), seg(m.x2, y0, m.x2, y1)];
// The frame every machine shares, in the order the walls are met.
const frame = () => [
  ...arch(),
  seg(0.04, 0.36, 0.04, 2.1), seg(0.96, 0.36, 0.96, 2.05), seg(LANE, 0.5, LANE, 2.0),
  // the posts between each outlane (which drains) and inlane (which feeds a flipper)
  seg(OUT_L, 1.4, OUT_L, 2.1), seg(OUT_L, 1.6, 0.27, 1.71),
  seg(OUT_R, 1.4, OUT_R, 2.1), seg(OUT_R, 1.6, 0.645, 1.71),
  seg(LANE, 1.3, 0.852, 1.355),           // a lip over the right outlane, so a ball dropping down the wall is not sure to drain
  seg(LANE, 1.965, 0.96, 1.965),
  // the one-way gate at the top of the lane: a ball coming down the arch goes onto the table
  seg(0.96, 0.4, LANE, 0.5, { oneway: [-0.8, -0.6] }),
  // the left orbit lane's guide
  seg(ORBIT_X, 0.56, ORBIT_X, 1.03),
  // under it, a slant that turns a ball coming down the lane back onto the table
  seg(0.04, 1.07, 0.112, 1.135, { oneway: [0.67, -0.74] }),
];
// The pointing hands at each shot (drawn by pinballfx.js), and the spots no star may sit
// under: the spinner, and each hand with the words written under it.
const ORBIT_SHOT = { id: 'orbit', x: 0.078, y: 0.925, a: -Math.PI / 2, tx: 0.078, ty: 0.995 };
const MOONS_SHOT = { id: 'moons', x: 0.705, y: 1.095, a: 0, tx: 0.62, ty: 1.095 };
const spotsOf = shots => [[SPINNER.x, SPINNER.y, 0.045], ...shots.flatMap(s => [[s.x, s.y, 0.04], [s.x, s.y + 0.06, 0.055]])];

// Where a star would sit under a part, or where no ball can pass: worked out from the
// machine's own parts (today's table keeps the rule its charts were made with).
function blockedBy(M) {
  const inner = M.walls.filter(s => !s.arch);
  return (x, y) => {
    if (Math.hypot(M.sun.x - x, M.sun.y - y) < (M.sunR || 0.075)) return true;
    if (x > LANE - 0.04) return true;
    if (SLINGS.some(t => inTri(x, y, t, 0.03))) return true;
    if (Math.abs(x - ORBIT_X) < 0.03 && y > 0.53 && y < 1.06) return true;
    if (M.targets.length && x > 0.77 && y > 0.86 && y < 1.34) return true;
    if (inner.some(s => segDist(x, y, s) < 0.03)) return true;
    if (M.planets.some(p => (!M.turn || p.fixed) && Math.hypot(p.x - x, p.y - y) < p.r + 0.025)) return true;
    if (M.ring && Math.abs(Math.hypot(x - M.ring.x, y - M.ring.y) - M.ring.r) < 0.035) return true;
    if (M.drum && segDist(x, y, { x1: M.drum.x1, y1: M.drum.y, x2: M.drum.x2, y2: M.drum.y }) < M.drum.r + 0.03) return true;
    if (M.flippers.some(F => F.y < 1.6 && segDist(x, y, { x1: F.x, y1: F.y, x2: F.x + Math.cos(F.rest) * F.len, y2: F.y + Math.sin(F.rest) * F.len }) < 0.04)) return true;
    return false;
  };
}
const ORRERY_BLOCKED = (x, y) => {
  const SUN = { x: 0.47, y: 0.66 };
  if (Math.hypot(SUN.x - x, SUN.y - y) < 0.075) return true;     // the sun (the planets turn over the stars)
  if (x > 0.77 && y > 0.86 && y < 1.34) return true;             // the drop-target block
  if (x > 0.15 && x < 0.29 && y > 0.86 && y < 1.03) return true;  // the ramp's mouth
  if (Math.abs(x - ORBIT_X) < 0.03 && y > 0.53 && y < 1.06) return true;
  if (x > LANE - 0.04) return true;
  if (SLINGS.some(t => inTri(x, y, t, 0.03))) return true;            // under a slingshot
  return false;
};

// Where the ball spends its time: seconds a minute in each 0.05 cell of the field, as a
// digit on a doubling scale (0 = never), measured with the robot player
// (tools/orrery/density.mjs). The charts place their stars by it.
const ORRERY_DENSITY = ["00000000000000000000","00000145555555100000","00015555555556651000","00365544555555566300","02555454545555555600","05555555445454555400","05554445454444555400","05555545555445555400","06555555555455555500","07555555555455556500","07555544554005566400","06465200554004666400","06465200544236666400","06465544555566566500","06465555444566666500","06565555103566666400","06566666103666666400","06566666645666667500","06545566666666776000","07546466666667760000","07667666666667760000","07877666666666760000","05777666666666660000","06677777666666660000","06667677667666666600","06677767677666677500","06677767777766677200","06667777777776776300","04557777777777663400","04607777777777465300","04705777777776075300","04851677777775485300","04587677887776861300"];

const FLAT = Array.from({ length: 33 }, () => '05555555555555555000');
const base = o => ({ density: FLAT, walls: [], slings: SLINGS, flippers: BOTTOM, planets: [], turn: false, targets: [], spinner: SPINNER, ramp: null, ring: null, drum: null, bells: false, beam: null, deck: null, need: 11, charts: 8, salt: 0, figures: 3, ...o });
const finish = M => {
  M.spec = { ...M, walls: M.walls };
  M.walls = [...frame(), ...M.walls, ...slingWalls()];
  M.walls.slice(0, 32).forEach(s => { s.arch = true; });
  M.spots = M.spots || spotsOf(M.shots);
  M.blocked = M.blocked || blockedBy(M);
  // hand-made charts: the machine as each one sets it
  if (M.plates) M.variants = M.plates.map((pl, i) => finish(base({ ...M.spec, ...(pl.set || {}), plates: null, plate: pl, v: 'p' + (i + 1) })));
  return M;
};

// ---------- the Astrolabe's eight plates (hand-made charts, Jack 2026-12-10) ----------
// Each plate keeps the table and changes the moving parts, as an astrolabe takes a new plate
// for each latitude, and asks one thing of its own, a little harder each time.
const A_RING = { x: 0.465, y: 0.62, r: 0.215, w: 0.01, gaps: 2, gap: 0.6, period: 14 };
const A_POINTERS = [{ x: 0.465, y: 0.495, r: 0.028 }, { x: 0.573, y: 0.6825, r: 0.028 }, { x: 0.357, y: 0.6825, r: 0.028 }];
const A_THRONE = { x: 0.465, y: 0.245, r: 0.045, fixed: true };
// Stars round a circle, as one figure whose lines join them in turn.
function circleFig(kit, cx, cy, r, n, name, o = {}) {
  const { stars, sections, put, blocked, inField } = kit, sec = sections.length, idx = [];
  for (let i = 0; i < n; i++) {
    const a = (o.a0 || -Math.PI / 2) + i * (o.span ? o.span / (n - 1) : 2 * Math.PI / n), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (!inField(x, y) || blocked(x, y) || y > 1.58 || stars.some(q => Math.hypot(q.x - x, q.y - y) < 0.045)) continue;
    idx.push(stars.length); put(x, y, { sec, fig: sec, big: false, mag: 0.8 });
  }
  const lines = idx.map((a, j) => [a, idx[(j + 1) % idx.length]]).slice(0, o.open ? idx.length - 1 : idx.length);
  sections.push({ name, figure: name.replace(/^The /, ''), move: 'glow', rot: 0, mir: 1, panes: idx, lines, col: sec % 6 });
  if (o.order) { sections[sec].seq = idx.slice(); idx.forEach((i, j) => { stars[i].ord = j; }); }
  return idx;
}
const ASTROLABE_PLATES = [
  { title: 'First Light', figures: 2, rule: 'A slow ring with wide gates. Light the figure inside it.', size: 26, kind: 'scatter',
    set: { ring: { ...A_RING, gap: 0.95, period: 20 }, turnSecs: 20 } },
  { title: 'The Rete', figures: 2, rule: 'Some stars ride the ring and turn with it. Catch them as they come round.', size: 30, kind: 'clusters', moving: true,
    set: { inner: null },
    make: kit => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2, r = i % 2 ? 0.255 : 0.17; kit.put(0.465 + Math.cos(a) * r, 0.62 + Math.sin(a) * r, { rete: { r, a }, mag: 0.9 }); } } },
  { title: 'Almucantars', figures: 0, rule: 'Stars lie on three circles round the hub. Light a whole circle to draw it.', size: 34, kind: 'scatter',
    set: { inner: null },
    make: kit => { circleFig(kit, 0.465, 0.62, 0.115, 6, 'The Inner Circle'); circleFig(kit, 0.465, 0.62, 0.29, 12, 'The Middle Circle', { a0: -1.3 }); circleFig(kit, 0.465, 0.62, 0.37, 14, 'The Outer Circle', { a0: -1.4 }); } },
  { title: 'Pointers', figures: 2, rule: 'Each pointer carries a star. Strike the pointers as they turn to light them.', size: 30, kind: 'band', moving: true,
    set: { planets: [A_THRONE, { x: 0.465, y: 0.495, r: 0.028 }, { x: 0.59, y: 0.62, r: 0.028 }, { x: 0.465, y: 0.745, r: 0.028 }, { x: 0.34, y: 0.62, r: 0.028 }] },
    make: kit => { [1, 2, 3, 4].forEach(i => { const p = kit.BUMPERS[i], a = Math.atan2(p.y - 0.62, p.x - 0.465); kit.put(p.x + Math.cos(a) * 0.073, p.y + Math.sin(a) * 0.073, { ptr: i, mag: 1 }); }); } },
  { title: 'One Gate Open', figures: 3, rule: 'Only the lit gate lets you in, and it moves to the other side each time you pass.', size: 34, kind: 'spiral',
    set: { ring: { ...A_RING, gap: 0.75, period: 12, shut: true }, turnSecs: 12 } },
  { title: 'The Ecliptic', figures: 2, rule: 'Light the stars along the sun\'s path in order, from the bright one.', size: 32, kind: 'scatter',
    set: { inner: null },
    make: kit => { const idx = circleFig(kit, 0.465, 0.62, 0.34, 9, 'The Ecliptic', { a0: 2.85, span: -2.55, open: true, order: true }); if (idx.length) Object.assign(kit.stars[idx[0]], { mag: 1, big: true }); } },
  { title: 'Hidden Plate', figures: 3, rule: 'Some stars stay hidden until you shoot through a gate into the ring.', size: 40, kind: 'clusters',
    after: ({ stars, rnd }) => { stars.forEach(q => { if (q.sec < 0 && !q.aim && rnd() < 0.45) q.hide = true; }); } },
  { title: 'Night Sky', figures: 5, rule: 'The whole sky, and the ring turns faster.', size: 54, kind: 'spiral',
    set: { ring: { ...A_RING, gap: 0.55, period: 10 }, turnSecs: 10 } },
];


export const MACHINES = {
  // Today's table: planets turning on brass arms round the sun, a ramp up and over the top,
  // the orbit lane with its spinner, and the moons (drop targets) on the right.
  orrery: finish(base({
    id: 'orrery', lesson: 'Shoot the sun to start a mission.', name: 'Orrery', order: 1, teaches: 'the basics',
    parts: ['moons', 'spinner', 'lock', 'mult', 'hurry', 'jack', 'comet'],
    walls: [...MOUTH_WALLS(LEFT_MOUTH), ...BANK_WALLS()],
    planets: [{ x: 0.33, y: 0.6, r: 0.056 }, { x: 0.6, y: 0.57, r: 0.056 }, { x: 0.47, y: 0.8, r: 0.056 }], turn: true,
    sun: { x: 0.47, y: 0.66 }, targets: BANK,
    ramp: { pts: ORRERY_RAMP, mouth: LEFT_MOUTH },
    shots: [ORBIT_SHOT, { id: 'ramp', x: 0.22, y: 1.03, a: -Math.PI / 2, tx: 0.22, ty: 1.1 }, { id: 'planets', x: 0.47, y: 0.965, a: -Math.PI / 2, tx: 0.47, ty: 1.035 }, MOONS_SHOT],
    blocked: ORRERY_BLOCKED, density: ORRERY_DENSITY, sketch: false, figures: 0,
  })),

  // A brass ring turns slowly round a dial in the middle, open at three gaps. Through a gap,
  // the dial: its stars, its two small bumpers and the heart that starts missions.
  // The Astrolabe (redesigned 2026-12-10, after Jack played the sketch): the table is the
  // instrument's face. The rete, an openwork ring, turns round the hub with two gates in it;
  // three star pointers ride inside it, turning with it, and guard the hub, where missions
  // start. One figure of every chart lies inside the ring, so each chart needs the gates.
  // Above, the throne; no moon bank, so the ring is the one thing to aim for.
  astrolabe: finish(base({
    id: 'astrolabe', lesson: 'Shoot through a gate in the turning ring. Inside are the hub, where missions start, and one figure of every chart.', name: 'Astrolabe', order: 2, teaches: 'timing a moving gate', salt: 100003, sketch: true,
    parts: ['ring', 'spinner', 'mult', 'hurry', 'jack', 'chain', 'comet'],
    turn: true, turnSecs: 14, look: 'brass', sunCatch: 0.055, plates: ASTROLABE_PLATES,
    words: [['Ride the ramp', 'Shoot through a gate'], ['on the ramp', 'in the ring'], ['the ramp', 'the ring'], ['Shoot the sun', 'Shoot the hub'], ['the sun', 'the hub'], ['Strike the planets', 'Strike the pointers'], ['the planets', 'the pointers']],
    planets: [{ x: 0.465, y: 0.245, r: 0.045, fixed: true }, { x: 0.465, y: 0.495, r: 0.028 }, { x: 0.573, y: 0.6825, r: 0.028 }, { x: 0.357, y: 0.6825, r: 0.028 }],
    sun: { x: 0.465, y: 0.62 },
    ring: { x: 0.465, y: 0.62, r: 0.215, w: 0.01, gaps: 2, gap: 0.6, period: 14 },
    inner: { x: 0.465, y: 0.62, x0: 0.465, y0: 0.62, r: 0.185, d0: 1, scale: 0.6 }, sunR: 0.045,
    shots: [ORBIT_SHOT, { id: 'planets', x: 0.465, y: 0.93, a: -Math.PI / 2, tx: 0.465, ty: 1.0 }],
    density: ["00000000000000000000","00000155555655200000","00015555555556651000","00355555555555566300","01554555103555556600","05544543103555554400","05544444345555555400","06544444445655555400","06555553333466555500","07555534333426666500","07666242323455666300","07466432323353766400","06465433333143666400","06565443344353677500","06566354454454667500","06566546656536667500","06566543673356667500","07566656655556667500","07466656555566667500","07466666555556677500","07566666555556677500","07776666555666777500","05677666556666777600","05676776566666677500","06666666666666777600","05666666666667777500","05566666666777667300","05666666666777776200","03557666667777664300","03506777667777464300","03605677777676064300","03741667777674474300","03476667787775861200"],
  })),
  // A third flipper on the right wall aims up a winding stair to the lamp. A climb lights
  // the lamp, and its beam sweeps the sky, lighting the stars it crosses.
  lighthouse: finish(base({
    id: 'lighthouse', lesson: 'The flipper on the right wall moves with the right flipper. Aim it up the stair to light the lamp.', name: 'Lighthouse', order: 3, teaches: 'an upper flipper', salt: 200003, sketch: true,
    parts: ['flipper3', 'beam', 'lock', 'spinner', 'mult', 'hurry', 'shower'],
    flippers: [...BOTTOM, { x: 0.862, y: 1.1, rest: Math.PI - 0.45, up: Math.PI + 0.45, side: 1, len: 0.11 }],
    walls: [...MOUTH_WALLS({ x1: 0.5, x2: 0.59 }, 0.46, 0.56)],
    planets: [{ x: 0.22, y: 0.6, r: 0.05 }, { x: 0.36, y: 0.44, r: 0.05 }, { x: 0.3, y: 0.78, r: 0.05 }],
    sun: { x: 0.56, y: 0.8 },
    ramp: { pts: [[0.545, 0.53], [0.545, 0.42], [0.59, 0.32], [0.68, 0.25], [0.76, 0.27], [0.81, 0.36], [0.83, 0.56], [0.84, 0.8], [0.84, 1.08], [0.835, 1.34], [0.82, 1.47]], mouth: { x1: 0.5, x2: 0.59, y: 0.51 } },
    beam: { x: 0.74, y: 0.22, from: 1.85, to: 3.05, sweep: 4, secs: 8, every: 0.12, width: 0.035, most: 4 },
    shots: [ORBIT_SHOT, { id: 'ramp', x: 0.545, y: 0.62, a: -Math.PI / 2, tx: 0.545, ty: 0.69 }, { id: 'planets', x: 0.56, y: 0.9, a: -Math.PI / 2, tx: 0.56, ty: 0.97 }],
    density: ["00000000000000000000","00000145555555100000","00025656544546652000","00255555555445666300","02644454554455555600","04554454544355445400","05445455476445553200","05435643576544753200","05445500577555553400","07456630556556555400","06553565656456455200","06320455665556554300","06310446656666555200","06255566656665654200","07355235666775555200","07355003656665455300","07355225666765555200","07254456666775656400","07353457665666657400","07354566665656666500","08355566566656676500","07875556566656665200","05787656666656521300","05677666556665657600","05666667665655677500","06666666666666677500","06666766666667777100","06556666666767676100","06446667666677553100","05506677666777452100","05705667777775054100","05851677777774461100","05587677777774630100"],
  })),
  // Five bells across the top, each a note. Ring them in the chart's tune for a bonus. A
  // pinned drum in the middle throws the ball one way, then the other.
  carillon: finish(base({
    id: 'carillon', lesson: 'Ring the bells in the tune shown by the red ring. The drum throws the ball one way, then the other.', name: 'Carillon', order: 4, teaches: 'shots in order', salt: 300003, sketch: true, bells: true,
    parts: ['bells', 'drum', 'moons', 'lock', 'mult', 'hurry', 'gold'],
    walls: [...MOUTH_WALLS(LEFT_MOUTH), ...BANK_WALLS()], targets: BANK,
    planets: [0.2, 0.335, 0.47, 0.605, 0.74].map((x, i) => ({ x, y: [0.44, 0.38, 0.36, 0.38, 0.44][i], r: 0.038 })),
    sun: { x: 0.47, y: 0.68 },
    drum: { x1: 0.34, x2: 0.6, y: 1.0, r: 0.028, period: 6 },
    ramp: { pts: ORRERY_RAMP, mouth: LEFT_MOUTH },
    shots: [ORBIT_SHOT, { id: 'ramp', x: 0.22, y: 1.03, a: -Math.PI / 2, tx: 0.22, ty: 1.1 }, { id: 'planets', x: 0.47, y: 0.79, a: -Math.PI / 2, tx: 0.47, ty: 0.86 }, MOONS_SHOT],
    density: ["00000000000000000000","00000156666665200000","00025655555556652000","00465444555555566300","02654445444555556600","05544444445555555400","05444433314445555400","05444401103104445400","06411312324223015500","07421323344443136500","07443333434443455300","07354333334444555300","06344443333455555300","06355555454565556400","07565565565665556400","06565555665555566400","06566656666666666500","06566666666666666500","07546476666666676000","07546443222257760000","07667530000047760000","07877666666667750000","05777666666666750000","05677776666666660100","06667667666666667600","05666667667766777600","06667766667777677300","06667776677776777300","05557767667777663400","04607777777777464300","04705677777766065300","04851677777774485300","04576677777775761300"],
  })),
  // A ramp carries the ball up to a deck with its own pair of flippers and the rings of an
  // armillary sphere. A ball lost up there drops back to the main table, not the drain.
  armillary: finish(base({
    id: 'armillary', lesson: 'The ramp takes the ball to the upper deck, with its own flippers. Each side\'s flippers move together.', name: 'Armillary', order: 5, teaches: 'two levels', salt: 400003, sketch: true,
    parts: ['deck', 'moons', 'lock', 'spinner', 'mult', 'jack', 'twists'],
    flippers: [...BOTTOM, { x: 0.275, y: 0.655, rest: 0.45, up: -0.45, side: 0, len: 0.1 }, { x: 0.665, y: 0.655, rest: Math.PI - 0.45, up: Math.PI + 0.45, side: 1, len: 0.1 }],
    walls: [...MOUTH_WALLS(LEFT_MOUTH), ...BANK_WALLS(),
      seg(0.17, 0.58, 0.17, 0.3), seg(0.17, 0.3, 0.27, 0.2), seg(0.27, 0.2, 0.67, 0.2), seg(0.67, 0.2, 0.77, 0.3), seg(0.77, 0.3, 0.77, 0.58),
      seg(0.17, 0.58, 0.262, 0.646), seg(0.77, 0.58, 0.678, 0.646)],
    targets: BANK,
    planets: [{ x: 0.36, y: 0.37, r: 0.04 }, { x: 0.58, y: 0.37, r: 0.04 }, { x: 0.3, y: 1.0, r: 0.05 }, { x: 0.64, y: 1.0, r: 0.05 }],
    sun: { x: 0.47, y: 0.9 },
    ramp: { pts: [[0.22, 0.99], [0.215, 0.78], [0.205, 0.55], [0.205, 0.33], [0.24, 0.24], [0.31, 0.26]], mouth: LEFT_MOUTH },
    decor: [{ x: 0.47, y: 0.4, rx: 0.15, ry: 0.15 }, { x: 0.47, y: 0.4, rx: 0.15, ry: 0.05, rot: -0.35 }, { x: 0.47, y: 0.4, rx: 0.05, ry: 0.15 }],
    shots: [ORBIT_SHOT, { id: 'ramp', x: 0.22, y: 1.03, a: -Math.PI / 2, tx: 0.22, ty: 1.1 }, { id: 'planets', x: 0.47, y: 1.0, a: -Math.PI / 2, tx: 0.47, ty: 1.07 }, MOONS_SHOT],
    density: ["00000000000000000000","00000144445444100000","00014433333344540000","00355555655545555200","01542455555553555600","05435556666556554300","05436544566355616400","05346510665025626600","05346544666455636600","06346556666656637600","06246666666666757300","06337776666677757300","05334765556578667500","05343102555334777500","05344544666677777500","06455555666666777500","06554566566566777600","06665556655556677600","06655455666546787000","06555005656502860000","06665005656401650000","06766656656656650000","04677665566656650000","05666666566666650100","06666666656666666600","06666666666666677600","05666666666666677300","05656667666766776200","03546666766666664300","03606666766666464300","03605677776665075300","03751777767664484300","03476677777665751300"],
  })),
};
export const MACHINE_ORDER = Object.values(MACHINES).sort((a, b) => a.order - b.order).map(M => M.id);
// A machine made again with some of its parts changed (for trying layouts side by side).
export function remake(id, patch) {
  const spec = { ...MACHINES[id].spec, ...patch, v: (MACHINES[id].v || 0) + 1 };
  delete spec.spots; delete spec.blocked;
  return (MACHINES[id] = finish(base(spec)));
}
export { BANK, BANK_WALLS };
