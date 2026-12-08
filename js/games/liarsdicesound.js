// Liar's Dice: the rattle of dice in a cup, worked out in code like every other sound in
// the app (no audio file). It is the one sound that is not a note: Jack chose it on
// 2026-12-07 so that a roll says "dice" at once. Kept soft and short.
//
// Returns the samples (-1 to 1) of about half a second: a run of small wooden knocks,
// thick at first and thinning out, each a brief burst of noise rung through a resonance.
export function rattle(dice = 5, rate = 44100, rnd = Math.random) {
  const seconds = 0.5, n = Math.floor(seconds * rate), out = new Float32Array(n);
  const knocks = 7 + 2 * Math.max(1, Math.min(5, dice));
  for (let k = 0; k < knocks; k++) {
    const at = Math.pow(rnd(), 1.5) * 0.36;                 // more of them early
    const freq = 1500 + rnd() * 1900, amp = (0.35 + rnd() * 0.65) * (1 - at * 1.6);
    const w = 2 * Math.PI * freq / rate, r = 0.94, a1 = 2 * r * Math.cos(w), a2 = -r * r;
    let y1 = 0, y2 = 0;
    const start = Math.floor(at * rate), len = Math.floor(0.03 * rate);
    for (let i = 0; i < len && start + i < n; i++) {
      const x = (rnd() * 2 - 1) * Math.exp(-i / (0.0025 * rate));
      const y = x + a1 * y1 + a2 * y2;
      y2 = y1; y1 = y;
      out[start + i] += y * amp * 0.12;
    }
  }
  // take the edge off, and keep it inside -1..1
  let prev = 0, peak = 0;
  for (let i = 0; i < n; i++) { prev = out[i] = prev + 0.55 * (out[i] - prev); peak = Math.max(peak, Math.abs(out[i])); }
  if (peak > 0.9) for (let i = 0; i < n; i++) out[i] *= 0.9 / peak;
  return out;
}
