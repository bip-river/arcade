// Is the app's instrument code the same sound as the prototypes that were auditioned?
import * as proto from './synth.mjs';
import * as app from '../../js/core/instruments.js';
let seed = 12345;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const diff = (a, b) => { let max = 0, e = 0, s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) { const d = a[i] - b[i]; max = Math.max(max, Math.abs(d)); e += d * d; s += a[i] * a[i]; } return { len: [a.length, b.length], max: max.toExponential(2), db: (10 * Math.log10(e / s)).toFixed(1) }; };
console.log('scale equal:', JSON.stringify(proto.SCALE) === JSON.stringify(app.SCALE));
for (const [f, vel, dur] of [[220, 0.42, 2.4], [587.33, 0.48, 2.8], [1174.66, 0.3, 4.2]]) {
  console.log('piano ', f, diff(proto.piano(f, vel, dur), app.piano(f, vel, dur, 44100, rnd, 0.05)));
}
for (const [f, vel, dur] of [[220, 0.9 * 0.42, 3.84], [659.25, 0.9 * 0.3, 9.6]]) {
  console.log('bowl  ', f, diff(proto.bowl(f, vel, dur), app.bowl(f, vel, dur, 44100, rnd)));
}
for (const [f, vel, dur] of [[220, 0.42, 2.4], [587.33, 0.24, 1.6], [1174.66, 0.48, 2.8]]) {
  console.log('epiano', f, diff(proto.epiano(f, vel, dur), app.epiano(f, vel, dur, 44100, rnd, 0.05)));
}
for (const [f, vel, dur] of [[220, 0.8 * 0.42, 0.82], [880, 0.8 * 0.3, 2.04]]) {
  console.log('flute ', f, diff(proto.flute(f, vel, dur), app.flute(f, vel, dur, 44100, rnd)));
}
// the nine instruments of the second audition (where a note has hiss or a wobble in it, the two differ by that alone)
const p2 = await import('./synth2.mjs');
for (const [name, was, f, vel, dur] of [['harp', p2.harp2, 330, 0.4, 3], ['guitar', p2.guitar, 147, 0.4, 3], ['koto', p2.koto, 440, 0.36, 2], ['dulcimer', p2.dulcimer, 294, 0.36, 2], ['kalimba', p2.kalimba, 440, 0.44, 1.4], ['handpan', p2.handpan2, 220, 0.42, 2], ['glass', p2.glass, 587, 0.3, 1], ['naflute', p2.naflute, 440, 0.3, 1], ['shakuhachi', p2.shakuhachi, 440, 0.3, 1]]) {
  console.log(name.padEnd(10), f, diff(was(f, vel, dur), app[name](f, vel, dur, 44100, rnd)), name === 'dulcimer' ? '(its drone strings now ring for the whole note)' : /flute|shaku/.test(name) ? '(meant to differ: far less breath)' : '');
}
// the hall: the prototype applied to a click, against the app's impulse response
const n = 44100 * 3, L = new Float32Array(n), R = new Float32Array(n);
L[0] = 1 / 0.03; R[0] = 1 / 0.03;      // (L+R) * 0.015 = 1
const verb = { room: 0.9, damp: 0.4, wet: 0.32 };
proto.hall(L, R, verb); L[0] -= 1 / 0.03; R[0] -= 1 / 0.03;
const [iL, iR] = app.hallImpulse(verb, 44100);
console.log('hall L', diff(L.subarray(0, iL.length), iL), 'R', diff(R.subarray(0, iR.length), iR), 'seconds kept', (iL.length / 44100).toFixed(2));
for (const v of [{ room: 0.84, damp: 0.5, wet: 0.26 }, { room: 0.88, damp: 0.4, wet: 0.34 }]) console.log('hall length', v.room, (app.hallImpulse(v, 48000)[0].length / 48000).toFixed(2), 's');
// speed
for (const [name, fn, args] of [['piano 220 4.4s', app.piano, [220, 0.4, 4.4, 48000]], ['epiano 220 4.4s', app.epiano, [220, 0.44, 4.4, 48000]], ['flute 2s', app.flute, [440, 1, 2.04, 48000]], ['hall', app.hallImpulse, [verb, 48000]]]) {
  fn(...args); const t = performance.now(); for (let i = 0; i < 5; i++) fn(...args); console.log(name.padEnd(16), ((performance.now() - t) / 5).toFixed(1), 'ms');
}
