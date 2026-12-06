// How much does the safety limiter raise a quiet signal, and where does it start to act?
import { launch, phone, BASE } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
const rows = await page.evaluate(async () => {
  const out = [];
  for (const amp of [0.02, 0.1, 0.3, 0.5, 0.6, 0.7, 0.8, 1.0, 1.5]) {
    const ac = new OfflineAudioContext(1, 44100 * 2, 44100);
    const o = ac.createOscillator(); o.frequency.value = 440;
    const g = ac.createGain(); g.gain.value = amp;
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -3; limit.knee.value = 3; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.25;
    o.connect(g); g.connect(limit); limit.connect(ac.destination); o.start();
    const d = (await ac.startRendering()).getChannelData(0);
    let peak = 0; for (let i = 44100; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    out.push([amp, peak, peak / amp]);
  }
  return out;
});
for (const [amp, peak, ratio] of rows) console.log('in', amp.toFixed(2), 'out', peak.toFixed(4), 'ratio', ratio.toFixed(4));
if (errors.length) console.log(errors.join('\n'));
await browser.close();
