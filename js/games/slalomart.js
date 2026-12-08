// Slalom's drawing: the slope, seen from above, on a canvas. The skier stays a quarter of
// the way down the screen and the hill slides up past it. Nothing here knows the rules.

const INK = '#1c1917', RED = '#a52a21', NAVY = '#213a5c', BRASS = '#c9a55b', SHADE = 'rgba(126,150,172,.42)';
export const SKIER_AT = 0.25;      // how far down the screen the skier is drawn
// Things are drawn a little larger than the rules count them, so a near miss is a miss.

// A number from 0 to 1 that is always the same for the same n: for the marks in the snow.
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function tree(g, u) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(1.4 * u, 1.6 * u, 3.6 * u, 1.3 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#5c3d1c';
  g.fillRect(-0.5 * u, 0.2 * u, u, 1.5 * u);
  const tier = (top, half, base, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, top * u); g.lineTo(half * u, base * u); g.lineTo(-half * u, base * u); g.closePath(); g.fill(); };
  tier(-4.4, 3.4, 0.8, '#17493a');
  tier(-6.4, 2.7, -1.6, '#1e5a43');
  tier(-8.0, 1.9, -3.9, '#27705a');
  // snow on the boughs
  g.strokeStyle = '#fbfaf5'; g.lineWidth = 0.55 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-0.9 * u, -5.9 * u); g.lineTo(0, -7.7 * u); g.lineTo(0.5 * u, -6.7 * u); g.stroke();
  g.beginPath(); g.moveTo(-1.7 * u, -3.0 * u); g.lineTo(-0.7 * u, -4.9 * u); g.stroke();
}

function rock(g, u) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.9 * u, 0.9 * u, 3.0 * u, 1.5 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#6f6a62'; g.strokeStyle = INK; g.lineWidth = 0.3 * u; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-2.5 * u, 0.9 * u); g.lineTo(-1.9 * u, -1.3 * u); g.lineTo(-0.2 * u, -2.3 * u); g.lineTo(1.8 * u, -1.5 * u); g.lineTo(2.6 * u, 0.8 * u); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fbfaf5';
  g.beginPath(); g.moveTo(-1.8 * u, -1.2 * u); g.lineTo(-0.2 * u, -2.2 * u); g.lineTo(1.7 * u, -1.4 * u); g.lineTo(0.6 * u, -0.9 * u); g.lineTo(-0.5 * u, -1.4 * u); g.closePath(); g.fill();
}

// One flag of a gate: a pole standing up the screen from where it is planted.
function flag(g, u, color, dir, fade) {
  g.globalAlpha = fade;
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(0.9 * u, 0.4 * u, 1.5 * u, 0.5 * u, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 0.45 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -5.6 * u); g.stroke();
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, -5.6 * u); g.lineTo(dir * 3.3 * u, -4.5 * u); g.lineTo(0, -3.3 * u); g.closePath(); g.fill();
  g.globalAlpha = 1;
}

function skier(g, u, turn, down) {
  g.fillStyle = SHADE;
  g.beginPath(); g.ellipse(1.1 * u, 1.0 * u, 2.6 * u, 1.5 * u, 0, 0, 7); g.fill();
  g.save();
  g.lineCap = 'round';
  if (down) {
    // on the snow: skis crossed, poles flung
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    g.beginPath(); g.moveTo(-3.2 * u, -2.2 * u); g.lineTo(2.6 * u, 2.6 * u); g.moveTo(3.0 * u, -2.4 * u); g.lineTo(-1.6 * u, 3.0 * u); g.stroke();
    g.strokeStyle = '#675d4f'; g.lineWidth = 0.3 * u;
    g.beginPath(); g.moveTo(-4.2 * u, 1.2 * u); g.lineTo(-1.4 * u, 3.6 * u); g.moveTo(3.6 * u, 0.6 * u); g.lineTo(4.6 * u, 3.4 * u); g.stroke();
    g.rotate(1.1);
  } else {
    g.rotate(turn);
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    g.beginPath(); g.moveTo(-0.9 * u, -3.4 * u); g.lineTo(-0.9 * u, 4.0 * u); g.moveTo(0.9 * u, -3.4 * u); g.lineTo(0.9 * u, 4.0 * u); g.stroke();
    g.strokeStyle = '#675d4f'; g.lineWidth = 0.3 * u;
    g.beginPath(); g.moveTo(-2.3 * u, -0.4 * u); g.lineTo(-3.0 * u, -3.2 * u); g.moveTo(2.3 * u, -0.4 * u); g.lineTo(3.0 * u, -3.2 * u); g.stroke();
  }
  g.fillStyle = RED; g.strokeStyle = INK; g.lineWidth = 0.28 * u;
  g.beginPath(); g.ellipse(0, 0, 1.9 * u, 1.5 * u, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = BRASS;
  g.beginPath(); g.arc(0, 0.6 * u, 1.0 * u, 0, 7); g.fill(); g.stroke();
  g.restore();
}

// A smooth line through points given in screen pixels.
function curve(g, p) {
  g.moveTo(p[0].x, p[0].y);
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    g.bezierCurveTo(b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, c.x - (d.x - b.x) / 6, c.y - (d.y - b.y) / 6, c.x, c.y);
  }
}

// view: { w, h, dpr, unit }. S: the run. o: { x, y } where to draw the skier (between two
// steps of the rules), trail: where it has been, line: the hint line or null.
export function drawScene(g, view, S, o) {
  const { w, h, dpr, unit: u } = view;
  const top = o.y - (h * SKIER_AT) / u;             // the distance down the hill at the top of the screen
  const sy = y => (y - top) * u, sx = x => x * u;
  const bottom = top + h / u;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const snow = g.createLinearGradient(0, 0, w, h);
  snow.addColorStop(0, '#fbfaf5'); snow.addColorStop(1, '#e6ecf1');
  g.fillStyle = snow;
  g.fillRect(0, 0, w, h);

  // marks in the snow, so the hill can be seen to move even with nothing else in view
  g.strokeStyle = 'rgba(169,188,205,.38)'; g.lineWidth = 0.5 * u; g.lineCap = 'round';
  for (let k = Math.floor(top / 14) - 1; k <= Math.floor(bottom / 14) + 1; k++) {
    const x = hash(k) * 100, len = 4 + hash(k + 0.5) * 9, y = k * 14 + hash(k + 0.25) * 10;
    g.beginPath(); g.moveTo(sx(x), sy(y)); g.quadraticCurveTo(sx(x + len / 2), sy(y - 1.1), sx(x + len), sy(y)); g.stroke();
  }

  // the tracks of the skis
  if (o.trail && o.trail.length) {
    g.strokeStyle = 'rgba(150,172,193,.8)'; g.lineWidth = 0.42 * u; g.lineJoin = 'round';
    for (const off of [-1.25, 1.25]) {
      g.beginPath();
      let pen = false;
      for (const p of o.trail) {
        if (p.gap) { pen = false; continue; }
        if (pen) g.lineTo(sx(p.x + off), sy(p.y)); else g.moveTo(sx(p.x + off), sy(p.y));
        pen = true;
      }
      if (pen && !S.down) g.lineTo(sx(o.x + off), sy(o.y));
      g.stroke();
    }
  }

  // the hint line
  if (o.line && o.line.length > 1) {
    g.save();
    g.strokeStyle = BRASS; g.lineWidth = 0.9 * u; g.setLineDash([1.6 * u, 2.2 * u]); g.lineCap = 'round';
    g.beginPath(); curve(g, o.line.map(p => ({ x: sx(p.x), y: sy(p.y) }))); g.stroke();
    g.restore();
  }

  // the finish
  if (S.finish != null && S.finish < bottom + 10) {
    const y = sy(S.finish);
    g.fillStyle = SHADE; g.fillRect(sx(8), y + 0.3 * u, sx(84), 1.1 * u);
    g.fillStyle = RED; g.fillRect(sx(8), y - 5.2 * u, sx(84), 3.6 * u);
    g.fillStyle = '#f8f3e4'; g.font = `700 ${2.6 * u}px "Libre Caslon Text", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('FINISH', sx(50), y - 3.3 * u);
    g.strokeStyle = INK; g.lineWidth = 0.6 * u;
    for (const x of [8, 92]) { g.beginPath(); g.moveTo(sx(x), y); g.lineTo(sx(x), y - 5.6 * u); g.stroke(); }
  }

  // everything standing on the snow, far to near
  const things = [];
  for (const t of S.obs) if (t.y > top - 6 && t.y < bottom + 12) things.push({ y: t.y, t });
  for (const gate of S.gates) if (gate.y > top - 4 && gate.y < bottom + 8) things.push({ y: gate.y, gate });
  things.push({ y: o.y, me: true });
  things.sort((a, b) => a.y - b.y);
  const nextGate = S.gates[S.next];
  for (const it of things) {
    g.save();
    if (it.t) {
      g.translate(sx(it.t.x), sy(it.t.y));
      if (it.t.kind === 'rock') rock(g, u * 1.25); else tree(g, u * 1.3);
    } else if (it.gate) {
      const q = it.gate, y = sy(q.y), color = q.n % 2 ? RED : NAVY, fade = q.state === 1 ? 0.45 : 1;
      if (q === nextGate) {
        g.strokeStyle = 'rgba(28,25,23,.28)'; g.lineWidth = 0.3 * u; g.setLineDash([0.9 * u, 1.3 * u]);
        g.beginPath(); g.moveTo(sx(q.x - q.w / 2), y); g.lineTo(sx(q.x + q.w / 2), y); g.stroke();
        g.setLineDash([]);
      }
      for (const side of [-1, 1]) {
        g.save(); g.translate(sx(q.x + side * q.w / 2), y); flag(g, u * 1.35, color, -side, fade); g.restore();
      }
      if (q.state === 2) {
        g.strokeStyle = RED; g.lineWidth = 0.6 * u; g.lineCap = 'round';
        const c = sx(q.x), r = 1.5 * u;
        g.beginPath(); g.moveTo(c - r, y - r); g.lineTo(c + r, y + r); g.moveTo(c + r, y - r); g.lineTo(c - r, y + r); g.stroke();
      }
    } else {
      g.translate(sx(o.x), sy(o.y));
      skier(g, u * 1.4, -Math.atan2(S.vx, Math.max(20, S.speed)) * 0.9, S.down > 0);
    }
    g.restore();
  }
}
