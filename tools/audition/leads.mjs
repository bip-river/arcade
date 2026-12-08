// Each Score with each lead it offers, for Jack's ear: one recording for each Score, the
// opening of the approval session played once on its own lead and once on each of the
// others ("Leads Overture.m4a": clarinet, then flute, then violins). Also prints how
// bright each lead is by itself (the share of its sound above 2 kHz), the check that
// catches an instrument that would be harsh on a phone's speaker.
//   SAMPLES=/tmp/arcade-samples OUT=/tmp/leads node tools/audition/leads.mjs [score]
import { SR } from './synth.mjs';
import { perform, mix, save, session } from './scores.mjs';
import { SCORES, LEADS, dress } from '../../js/core/sound.js';

const SECONDS = 15, GAP = 1.2;
const fit = process.argv[2] === 'fit', only = fit ? '' : process.argv[2];
const take = (base, v, trim) => { const S = dress(trim == null ? base : Object.assign(Object.create(base), { leadTrim: { [v]: trim } }), v); return mix(S, perform(S, session().filter(e => e[0] < SECONDS - 2.5)), SECONDS, { stems: !fit }); };
// fit: for each lead that leaves its Score more than 1.5 dB louder or quieter than the Score's own, the `leadTrim` that evens it
if (fit) for (const base of Object.values(SCORES)) {
  const own = take(base, '').rms, out = {};
  for (const v of base.leads) {
    if (Math.abs(20 * Math.log10(take(base, v, 1).rms / own)) <= 1.5) continue;
    let lo = 0.1, hi = 3;
    for (let k = 0; k < 12; k++) { const mid = Math.sqrt(lo * hi); if (take(base, v, mid).rms > own) hi = mid; else lo = mid; }
    out[v] = +Math.sqrt(lo * hi).toFixed(2);
  }
  if (Object.keys(out).length) console.log(`${base.id}: leadTrim: ${JSON.stringify(out)}`);
}
if (!fit) for (const base of Object.values(SCORES)) {
  if (only && base.id !== only) continue;
  const takes = ['', ...base.leads].map(v => {
    const m = take(base, v), lead = m.bright.find(b => b.part === 'lead');
    return { name: v ? LEADS[v].name : base.leadName, m, lead };
  });
  const n = Math.floor((SECONDS + GAP) * SR), L = new Float32Array(n * takes.length), R = new Float32Array(n * takes.length);
  takes.forEach((t, j) => { L.set(t.m.out.L.subarray(0, Math.floor(SECONDS * SR)), j * n); R.set(t.m.out.R.subarray(0, Math.floor(SECONDS * SR)), j * n); });
  save({ L, R }, base.gain, `Leads ${base.name}`);
  console.log(`${base.name}: ` + takes.map(t => `${t.name} (${(100 * t.lead.hi / t.lead.all).toFixed(1)}% above 2 kHz, mix ${(20 * Math.log10(t.m.rms)).toFixed(1)} dB)`).join('; '));
}
