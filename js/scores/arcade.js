// Arcade: Cabinet and Neon. Both are built in code, with no recordings.
import { roll, below, pad, still, THIRDS, at, fall, voices } from './shared.js';

// ============================== Cabinet ==============================
// The voices of a 1980s game machine, kept soft. No hiss: the beat is a falling tone.
// 1  a pulse-wave lead over a bouncing bass
// 2  to A minor: held chords come in underneath, a second voice shadows the tune, an echo follows it
// 3  up a step to D: quick arpeggios between the notes, the lead held longer
// Lost: the tune tumbles down an octave and a half, slowing, on to a low minor chord.
const CH = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const lead25 = { duty: 0.25, vib: 1 }, thin = { duty: 0.125 }, hollow = { duty: 0.5 };
export const Cabinet = {
  id: 'cabinet', bpm: 128, amb: { level: 1.2 }, name: 'Cabinet', collection: 'Arcade', players: 'game-chip voices', leadName: 'Pulse wave', leads: ['hollow'], leadIcon: 'pulse', loud: 0.0595, gain: 2.68, sectionAt: THIRDS, hall: { room: 0.75, damp: 0.6, wet: 0.16 },
  crown: { part: 'bells', vel: 0.2 },
  cast: { level: [1, 1.4], keys: [48, 48, 50], chord: [['pad']], bass: [['sub', -12], ['bass', 0]], sing: [['lead']], ring: [['bells']], hold: [['harm', 12, 0.8]] },
  parts: {
    lead: { voice: 'chip', opt: { ...lead25, tau: 0.8 }, vel: 1.3, len: 0.7 }, harm: { voice: 'chip', opt: hollow, vel: 0.5, len: 0.5, pan: -0.25 },
    echo: { voice: 'chip', opt: lead25, vel: 0.4, len: 0.3, pan: 0.4 }, arp: { voice: 'chip', opt: hollow, vel: 0.5, len: 0.11, pan: -0.35 },
    pad: { voice: 'chipPad', vel: 0.13, len: 3.2, most: 10 }, bass: { voice: 'chipBass', vel: 0.26, len: 0.45, pulse: true }, sub: { voice: 'chipBass', vel: 0.14, len: 0.45, pulse: true },
    thump: { voice: 'chipThump', vel: 0.4, len: 0.12 }, bells: { voice: 'chip', opt: thin, len: 0.2, pan: 0.2 }, orn: { voice: 'chip', opt: thin, vel: 0.7, len: 0.14, pan: -0.2 },
  },
  sections: [
    [CH(48, [60, 64, 67], [72, 76, 79], [72, 76, 79, 76], [79, 76, 72, 74]), CH(55, [59, 62, 67], [71, 74, 79], [71, 74, 79, 74], [79, 74, 71, 74]),
      CH(57, [60, 64, 69], [72, 76, 81], [72, 76, 81, 76], [81, 76, 72, 76]), CH(53, [60, 65, 69], [72, 77, 81], [72, 77, 81, 77], [81, 77, 72, 74])],
    [CH(57, [60, 64, 69], [72, 76, 81], [69, 72, 76, 72], [76, 72, 69, 71]), CH(53, [60, 65, 69], [72, 77, 81], [69, 72, 77, 72], [77, 72, 69, 72]),
      CH(50, [62, 65, 69], [74, 77, 81], [69, 74, 77, 74], [77, 74, 69, 72]), CH(52, [59, 64, 68], [71, 76, 80], [68, 71, 76, 71], [76, 71, 68, 71])],
    [CH(50, [62, 66, 69], [74, 78, 81], [74, 78, 81, 78], [81, 78, 74, 76]), CH(57, [61, 64, 69], [73, 76, 81], [73, 76, 81, 76], [81, 76, 73, 76]),
      CH(59, [62, 66, 71], [74, 78, 83], [74, 78, 83, 78], [83, 78, 74, 78]), CH(55, [62, 67, 71], [74, 79, 83], [74, 79, 83, 79], [83, 79, 74, 76])],
  ],
  state: () => ({ held: still() }),
  pads(x) { if (x.sec >= 1) pad(x, this.held, 'pad', x.C.arp, 0.3, 3.2); },
  intro(x) { roll(x, 'lead', x.t, [60, 64, 67, 72], 0.07, 0.3, 0.25); },
  lead(x, note) {
    x.add('lead', x.t, note, 0.42, x.sec === 2 ? 1.4 : undefined);
    if (x.sec >= 1) x.add('harm', x.t, below(note, x.C.arp), 0.26);
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('sub', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const C = x.C;
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('sub', x.t, C.root - 12, 0.3); }
    if (kind === 'place' && (x.sec >= 1 || x.stage >= 1)) at(x, 0.25, w => x.add('echo', w, note, x.sec ? 0.3 : 0.2));
    at(x, 0.5, w => {
      x.add('bass', w, C.root + 12, 0.22);
      if (x.moves >= 3) x.add('thump', w, 36, 0.3);
      if (x.sec === 2) roll(x, 'arp', w, C.arp, 0.045, 0.3);
    });
    at(x, 1, w => x.add('bass', w, C.root, 0.2)); at(x, 1.5, w => x.add('thump', w, 36, 0.2));
  },
  home(x, tone, rank) { const h = x.C.high, s = (rank - 1) % 3; roll(x, 'bells', x.t, [h[s] - 12, h[(s + 1) % 3] - 12, h[(s + 2) % 3] - 12, h[s]], 0.055, 0.3); },
  flip(x, tone) { x.add('orn', x.t, tone - 12, 0.26); x.add('orn', x.t + 0.06, tone, 0.26); },
  invalid(x) { x.add('sub', x.t, x.C.root - 12, 0.5, 0.08); x.add('sub', x.t + 0.11, x.C.root - 12, 0.44, 0.08); },
  win(x) {
    const t = x.t, home = t + 1.25;
    for (const b of this.held.notes) b.dur = Math.min(b.dur, t - b.t + 0.6);
    x.add('bass', t, 50, 0.34); roll(x, 'lead', t, [62, 66, 69, 74, 78, 81, 86], 0.07, 0.3, 0.2);
    x.add('bass', t + 0.6, 55, 0.3); roll(x, 'lead', t + 0.6, [67, 71, 74, 79], 0.06, 0.3, 0.2);
    x.add('bass', t + 0.9, 57, 0.3); roll(x, 'lead', t + 0.9, [69, 73, 76, 81], 0.06, 0.3, 0.2);
    x.add('bass', home, 50, 0.4, 2); x.add('sub', home, 38, 0.4, 2); x.add('thump', home, 36, 0.4);
    for (const m of [62, 66, 69]) x.add('pad', home, m, 0.34, 3.5);
    for (let j = 0; j < 28; j++) x.add('lead', home + j * 0.05, [74, 78, 81, 86][j % 4], 0.32 * Math.exp(-j / 14), 0.12);
  },
  over(x) {
    const up = x.sec === 2 ? 2 : 0;                              // sections 1 and 2 rest on A minor, section 3 on B minor
    const end = fall(x, 'lead', [76, 72, 69, 64, 60, 57].map(m => m + up), { from: 0.15, gap: 0.15, slow: 1.28, vel: 0.3, len: 0.5 });
    x.add('bass', x.t + 0.15, 57 + up, 0.26, 0.5);
    for (const m of [57, 60, 64]) x.add('pad', end, m + up, 0.3, 3.2);
    x.add('bass', end, 45 + up, 0.3, 1.6); x.add('sub', end, 33 + up, 0.26, 1.6);
    x.add('bells', end + 0.9, 76 + up, 0.16, 0.5);
  },
};

// ============================== Neon ==============================
// Soft synthesizers in a wide space.
// 1  a bell-like lead with its own echo, over slow pads
// 2  a held voice joins the lead; plucked notes run between the moves, a low tone under them
// 3  the held voice takes the tune, the bells go up an octave, the plucked notes double
// Lost: the pads sink to a minor chord and the bells fall through it, far apart.
const KN = (bed, a, b) => ({ root: bed[0], bed, high: [bed[1] + 12, bed[2] + 12, bed[3] + 12], phrases: [a, b] });
export const Neon = {
  id: 'neon', bpm: 116, amb: { level: 1.4, arp: 'pluck' }, name: 'Neon', collection: 'Arcade', players: 'synthesizers', leadName: 'Electric piano', leads: ['glass', 'synth'], leadTrim: { synth: 0.46 }, leadIcon: 'epiano', loud: 0.2595, gain: 0.4, sectionAt: THIRDS, hall: { room: 0.93, damp: 0.4, wet: 0.42 }, most: 12,
  crown: { part: 'bells', vel: 0.16, top: 95 },
  cast: { level: [1, 1.24], keys: [55, 48, 55], chord: [['pad']], bass: [['deep', -12], ['bass', 0]], sing: [['lead']], ring: [['bells']], hold: [['voice', 16, 0.9], ['voice', 7, 0.7]] },
  parts: {
    lead: { voice: 'epiano', vel: 1.3, len: 3 }, voice: { voice: 'synthLead', pan: 0.1 }, echo: { voice: 'epiano', vel: 0.5, len: 2, pan: 0.45 },
    pad: { voice: 'synthPad', len: 7, most: 14 }, pluck: { voice: 'synthPluck', vel: 1, len: 0.6, pan: -0.3 },
    bass: { voice: 'synthSub', vel: 0.7, len: 1.6, solo: true, fade: 0.3, pulse: true }, deep: { voice: 'synthSub', vel: 0.35, len: 1.6, solo: true, fade: 0.3, pulse: true },
    bells: { voice: 'epiano', vel: 0.7, len: 3, pan: 0.3 }, orn: { voice: 'synthPluck', vel: 0.7, len: 0.5, pan: 0.3 },
  },
  sections: [
    [KN([52, 59, 62, 66], [67, 71, 74, 76], [76, 71, 67, 69]), KN([48, 55, 59, 64], [67, 72, 76, 74], [76, 72, 67, 71]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 69]), KN([50, 57, 62, 66], [66, 69, 74, 78], [78, 74, 69, 71])],
    [KN([57, 60, 64, 67], [69, 72, 76, 79], [79, 76, 72, 71]), KN([53, 57, 60, 64], [69, 72, 77, 76], [77, 72, 69, 67]), KN([48, 55, 60, 64], [67, 72, 76, 79], [79, 76, 72, 74]), KN([55, 59, 62, 67], [67, 71, 74, 79], [79, 74, 71, 72])],
    [KN([48, 55, 59, 64], [72, 76, 79, 83], [83, 79, 76, 74]), KN([50, 57, 62, 66], [74, 78, 81, 78], [81, 78, 74, 76]), KN([52, 59, 64, 67], [76, 79, 83, 79], [83, 79, 76, 74]), KN([55, 62, 67, 71], [74, 79, 83, 86], [86, 83, 79, 78])],
  ],
  state: () => ({ under: still() }),
  pads(x) { pad(x, this.under, 'pad', voices(x, x.C.bed), 0.3); },
  intro(x) { pad(x, this.under, 'pad', [52, 59], 0.3); roll(x, 'lead', x.t + 0.3, [64, 71, 74], 0.25, 0.26); },
  lead(x, note, held) {
    if (x.sec === 2) { x.add('voice', x.t, note, 0.42, held); x.add('lead', x.t, note + 12, 0.2); }
    else { x.add('lead', x.t, note, 0.42); if (x.sec === 1) x.add('voice', x.t, note, 0.28, held); }
  },
  change(x) { this.pads(x); },
  stock(x) { x.add('deep', x.t, x.C.root - 12, 0.36); },
  answer(x, kind, note) {
    this.pads(x);
    const G = x.G, C = x.C;
    if (x.sec === 0) { if (kind === 'place') { at(x, 0.5, w => x.add('echo', w, note, 0.3)); if (x.stage >= 1) at(x, 0.75, w => x.add('pluck', w, C.high[x.moves % 3], 0.16)); } return; }
    if (kind !== 'stock') { x.add('bass', x.t, C.root, 0.3); x.add('deep', x.t, C.root - 12, 0.3); }
    [0.25, 0.5, 0.75].forEach((f, j) => at(x, f, w => { x.add('pluck', w, C.high[j], 0.26); if (x.sec === 2) x.add('pluck', w + G / 8, C.high[(j + 1) % 3] + (j === 2 ? 12 : 0), 0.18); }));
    if (x.sec === 2) at(x, 0.5, w => x.add('bass', w, C.root, 0.2));
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.34); x.add('bells', x.t + 0.1, tone + 12 > 95 ? tone : tone + 12, 0.2); },
  flip(x) { x.add('orn', x.t, x.C.high[1] + 12, 0.24); x.add('orn', x.t + 0.07, x.C.high[2] + 12, 0.24); },
  invalid(x) { x.add('deep', x.t, x.C.root - 12, 0.4, 0.15); },
  win(x) {
    const t = x.t, home = t + 1.4;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, t - b.t + 1.0);
    for (const m of [48, 55, 60, 64]) x.add('pad', t, m, 0.3, 1.6); roll(x, 'pluck', t, [60, 64, 67, 72, 76, 79], 0.09, 0.26);
    for (const m of [50, 57, 62, 66]) x.add('pad', t + 0.7, m, 0.3, 1.6); roll(x, 'pluck', t + 0.7, [62, 66, 69, 74, 78, 81], 0.09, 0.26);
    for (const m of [43, 55, 59, 62, 67, 71]) x.add('pad', home, m, 0.32, 8);
    x.add('voice', home, 74, 0.36, 5); x.add('voice', home, 67, 0.26, 5); x.add('bass', home, 55, 0.4, 3); x.add('deep', home, 43, 0.4, 3);
    roll(x, 'bells', home + 0.2, [91, 86, 83, 79, 74, 71], 0.17, j => 0.3 - j * 0.02, 4);
  },
  over(x) {
    const up = x.sec === 1 ? 5 : 0;                              // E minor, or A minor in the middle section
    this.under = still();
    for (const m of [40, 52, 59, 64, 67]) x.add('pad', x.t + 0.1, m + up, 0.26, 6.5);
    x.add('deep', x.t + 0.1, 40 + up, 0.3, 3);
    fall(x, 'bells', [83, 79, 76, 71, 64].map(m => m + up), { from: 0.5, gap: 0.55, slow: 1.22, vel: 0.26, len: 4 });
  },
};

// ============================== Countdown ==============================
// A clock is running. A plucked synthesizer has the tune, mostly on one repeated note; a
// low tone ticks, a deep bass pulses in octaves, and held chords swell in as time goes on.
// It never rushes: the tension is in the ticking, which fills in as the game nears its end.
// 1  E minor: the tune over the tick and the bass
// 2  to A minor: held chords under it, a hollow second voice a sixth below, the tick twice as often
// 3  back in E minor, higher: the tune in octaves, quick broken chords between the notes
// Lost: time runs out. The ticks come faster and stop dead; the tune drops two octaves on to a bare low E.
const E_MINOR = [64, 66, 67, 69, 71, 72, 74];
const CD = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const CN = {
  Em: (a, b) => CD(40, [52, 55, 59, 64], [71, 76, 79], a, b), C: (a, b) => CD(36, [52, 55, 60, 64], [72, 76, 79], a, b),
  D: (a, b) => CD(38, [54, 57, 62, 66], [74, 78, 81], a, b), Bm: (a, b) => CD(35, [54, 59, 62, 66], [71, 74, 78], a, b),
  Am: (a, b) => CD(33, [52, 57, 60, 64], [72, 76, 81], a, b), G: (a, b) => CD(31, [55, 59, 62, 67], [71, 74, 79], a, b),
};
export const Countdown = {
  id: 'countdown', bpm: 132, touch: { part: 'bells', vel: 0.12, len: 0.3 }, amb: { level: 0.45, hold: 'pad', notes: 'arp', arp: 'arp', arpNotes: 'arp', arpDown: 0, low: 'bass' }, name: 'Countdown', collection: 'Arcade', players: 'synthesizers, a ticking clock', leadName: 'Plucked synth', leads: ['synth', 'hollow'], leadTrim: { synth: 0.36 }, leadIcon: 'synth', loud: 0.1222, gain: 1.93, sectionAt: THIRDS, hall: { room: 0.8, damp: 0.5, wet: 0.22 }, most: 14,
  crown: { part: 'bells', vel: 0.14, top: 91 },
  cast: { level: [0.8, 0.7], keys: [52, 57, 52], chord: [['pad']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['second', 0, 0.8]], top: 91 },
  parts: {
    lead: { voice: 'synthPluck', len: 1.1, most: 16 }, second: { voice: 'chip', opt: hollow, vel: 1.3, len: 0.8, pan: 0.2 }, arp: { voice: 'chip', opt: hollow, vel: 1.2, len: 0.16, pan: -0.25, most: 16 },
    pad: { voice: 'synthPad', vel: 0.9, len: 5, most: 12 }, bass: { voice: 'synthSub', vel: 0.35, len: 0.5, pulse: true }, tick: { voice: 'chipThump', vel: 1.0, len: 0.12, pulse: true },
    bells: { voice: 'synthPluck', vel: 0.6, len: 0.8, pan: 0.25, most: 24 }, orn: { voice: 'chip', opt: hollow, vel: 0.6, len: 0.14, pan: 0.2 },
  },
  sections: [
    [CN.Em([76, 76, 79, 76], [78, 76, 74, 71]), CN.C([76, 76, 79, 76], [84, 83, 79, 76]), CN.D([78, 78, 81, 78], [81, 78, 74, 78]), CN.Em([79, 76, 71, 76], [74, 71, 67, 71])],
    [CN.Am([76, 81, 84, 81], [76, 72, 76, 81]), CN.G([74, 79, 83, 79], [74, 71, 74, 79]), CN.C([76, 79, 84, 79], [83, 79, 76, 72]), CN.Bm([78, 74, 71, 74], [78, 83, 81, 78])],
    [CN.Em([83, 79, 76, 79], [83, 88, 86, 83]), CN.C([84, 79, 76, 79], [84, 88, 86, 84]), CN.D([86, 81, 78, 81], [86, 90, 88, 86]), CN.Bm([83, 78, 74, 78], [83, 86, 83, 78])],
  ],
  state: () => ({ n: 0, held: [], padC: null, until: 0 }),
  swell(x) {
    if (x.sec === 0 && x.stage < 2) return;
    if (this.padC === x.C && x.t < this.until - 2) return;
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 1.2);
    this.held = x.C.arp.slice(0, 3).map(m => x.add('pad', x.t, m, 0.16));
    this.padC = x.C; this.until = x.t + 5;
  },
  intro(x) { for (let j = 0; j < 4; j++) x.add('tick', x.t + j * x.G, 36, 0.3 - (j % 2) * 0.1); x.add('bass', x.t + 2 * x.G, 40, 0.3); },
  lead(x, note, held) {
    if (x.sec === 0) x.add('lead', x.t, note, 0.42, held);
    else if (x.sec === 1) { x.add('lead', x.t, note, 0.4, held); x.add('second', x.t, below(note - 8, x.C.arp.concat(x.C.high)), 0.26, held); }
    else { x.add('lead', x.t, note, 0.38, held); x.add('lead', x.t, note - 12, 0.3, held); }
  },
  change(x) { this.swell(x); },
  stock(x) { x.add('bass', x.t, x.C.root, 0.3); x.add('tick', x.t, 36, 0.24); },
  answer(x, kind) {
    this.swell(x);
    if (kind === 'stock') return;
    const C = x.C, n = this.n++;
    x.add('tick', x.t, 36, 0.3); x.add('bass', x.t, C.root, 0.32);
    at(x, 1, w => { x.add('tick', w, 36, 0.2); x.add('bass', w, C.root + 12, 0.24); });
    if (x.sec >= 1 || x.stage >= 2) { at(x, 0.5, w => x.add('tick', w, 36, 0.14)); at(x, 1.5, w => x.add('tick', w, 36, 0.14)); }
    if (x.sec === 2) for (let j = 0; j < 4; j++) at(x, 0.5 + j * 0.5, w => x.add('arp', w, C.arp[(n + j) % 4] + 12, 0.16));
    if (x.stage >= 4) { at(x, 2, w => { x.add('tick', w, 36, 0.26); x.add('bass', w, C.root, 0.26); }); at(x, 2.5, w => x.add('tick', w, 36, 0.14)); }
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.3); x.add('bells', x.t + 0.11, tone + 12 > 91 ? tone : tone + 12, 0.18); },
  flip(x, tone) { x.add('orn', x.t, tone - 12, 0.2); x.add('orn', x.t + 0.07, tone - 5, 0.16); },
  invalid(x) { x.add('tick', x.t, 36, 0.34); x.add('bass', x.t, 39, 0.26, 0.2); },
  win(x) {
    const t = x.t, home = t + 1.0;
    for (let j = 0; j < 8; j++) x.add('tick', t + j * 0.125, 36, 0.2 + j * 0.015);
    roll(x, 'lead', t, [64, 68, 71, 76, 80, 83], 0.15, j => 0.3 + j * 0.01, 0.4);
    for (const b of this.held) b.dur = Math.min(b.dur, home - b.t + 0.6);
    for (const m of [52, 56, 59, 64]) x.add('pad', home, m, 0.2, 5.5);                                 // E major, and the ticking has stopped
    x.add('bass', home, 40, 0.4, 3); x.add('bass', home, 28, 0.3, 3);
    x.add('lead', home, 76, 0.4, 3); x.add('lead', home, 83, 0.34, 3); x.add('second', home, 68, 0.26, 3.5);
    [76, 80, 83, 88, 83, 80, 88].forEach((m, j) => x.add('bells', home + 0.5 + j * 0.22, m, 0.26 - j * 0.015));
  },
  over(x) {
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 1.2);
    this.held = []; this.until = 0; this.padC = null;
    let when = x.t + 0.1, g = 0.3;
    for (let j = 0; j < 9; j++) { x.add('tick', when, 36, 0.2 + j * 0.015); when += g; g *= 0.82; }       // faster, then nothing
    const end = when + 0.35;
    x.add('lead', end, 64, 0.3, 2); x.add('lead', end + 0.02, 52, 0.3, 2.5); x.add('bass', end, 28, 0.36, 3.5); x.add('bass', end, 40, 0.26, 3.5);
  },
};

// ============================== Starfield ==============================
// Drifting, with the engines off. A soft synthesizer voice sings the tune, slowly, in a
// scale with a raised fourth (A with a D sharp), which is why it floats and never quite
// lands. Held chords turn under it, a deep tone sounds now and then, and single high
// notes come and go like stars.
// 1  the voice over held chords, a star or two
// 2  to C sharp minor: an echo of each note follows it, a fifth higher and further off
// 3  back to A, higher: the voice in octaves, stars on every move
// Lost: the chords sink to F sharp minor, the voice falls after them, one last star.
const SR = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const ST = {
  A: (a, b) => SR(33, [57, 61, 64, 68], [73, 76, 80], a, b), B: (a, b) => SR(35, [54, 59, 63, 66], [71, 75, 78], a, b),
  Fm: (a, b) => SR(30, [54, 57, 61, 66], [73, 78, 81], a, b), E: (a, b) => SR(28, [52, 56, 59, 64], [71, 76, 80], a, b),
  Cm: (a, b) => SR(37, [56, 61, 64, 68], [73, 76, 80], a, b),
};
export const Starfield = {
  id: 'starfield', bpm: 92, touch: { part: 'bells', vel: 0.1, len: 0.5 }, amb: { level: 0.69, hold: 'pad', notes: 'arp', arp: 'bells', arpNotes: 'high', arpDown: 0, low: 'bass' }, name: 'Starfield', collection: 'Arcade', players: 'synthesizers', leadName: 'Soft synth', leads: ['glass', 'epiano'], leadTrim: { glass: 1.37, epiano: 2.23 }, leadIcon: 'synth', loud: 0.1526, gain: 0.42, sectionAt: THIRDS, hall: { room: 0.94, damp: 0.4, wet: 0.4 }, most: 12,
  crown: { part: 'bells', vel: 0.12, top: 92 },
  cast: { level: [1.03, 1.3], keys: [57, 49, 57], chord: [['pad']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['echo', 7, 0.7]], top: 92 },
  parts: {
    lead: { voice: 'synthLead', pan: -0.05 }, echo: { voice: 'synthLead', vel: 0.9, pan: 0.4 },
    pad: { voice: 'synthPad', vel: 1.6, len: 7, most: 14 }, bass: { voice: 'synthSub', vel: 0.6, len: 2.4, solo: true, fade: 0.3 },
    bells: { voice: 'synthPluck', vel: 1.8, len: 1.2, pan: 0.3, most: 24 }, orn: { voice: 'synthPluck', vel: 1.2, len: 0.6, pan: -0.3 },
  },
  sections: [
    [ST.A([76, 80, 81, 80], [76, 75, 73, 76]), ST.B([75, 78, 83, 78], [75, 71, 75, 78]), ST.Fm([73, 78, 81, 78], [76, 73, 69, 73]), ST.E([71, 76, 80, 76], [75, 76, 80, 83])],
    [ST.Cm([73, 76, 80, 85], [83, 80, 76, 73]), ST.A([73, 76, 81, 85], [80, 76, 73, 76]), ST.B([75, 78, 83, 87], [83, 78, 75, 78]), ST.E([76, 80, 83, 88], [83, 80, 76, 71])],
    [ST.A([81, 85, 88, 85], [87, 85, 80, 81]), ST.Fm([78, 81, 85, 81], [85, 81, 78, 73]), ST.B([78, 83, 87, 83], [87, 83, 78, 75]), ST.E([80, 83, 88, 83], [80, 76, 75, 76])],
  ],
  state: () => ({ n: 0, held: [], padC: null, until: 0 }),
  turn(x) {
    if (this.padC === x.C && x.t < this.until - 2.5) return;
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 2.2);
    this.held = voices(x, x.C.arp).map(m => x.add('pad', x.t, m, 0.2));
    this.padC = x.C; this.until = x.t + 7;
  },
  star(x, w, k, vel = 0.2) { const h = x.C.high; x.add('bells', w, h[k % 3] + (k % 2 ? 12 : 0), vel); },
  intro(x) { this.turn(x); x.add('bass', x.t, 33, 0.3); this.star(x, x.t + 1.2, 0, 0.18); this.star(x, x.t + 2.1, 5, 0.14); },
  lead(x, note, held) {
    const long = Math.max(held || 0, 1.2);
    if (x.sec === 0) x.add('lead', x.t, note, 0.4, long);
    else if (x.sec === 1) { x.add('lead', x.t, note, 0.4, long); at(x, 1, w => x.add('echo', w, note + 7, 0.2, 1.4)); }
    else { x.add('lead', x.t, note, 0.38, long); x.add('lead', x.t, note - 12, 0.28, long); }
  },
  change(x) { this.turn(x); },
  stock(x) { x.add('bass', x.t, x.C.root, 0.28); },
  answer(x, kind) {
    this.turn(x);
    if (kind === 'stock') return;
    const n = this.n++;
    if (n % 2 === 0 || x.stage >= 3) x.add('bass', x.t, x.C.root, 0.3);
    if (x.sec === 2 || n % 2 === 0) at(x, 1.5, w => this.star(x, w, n, 0.2));
    if (x.stage >= 2) at(x, 2.5, w => this.star(x, w, n + 4, 0.16));
    if (x.stage >= 4) at(x, 0.5, w => this.star(x, w, n + 2, 0.14));
  },
  home(x, tone) { x.add('bells', x.t, tone, 0.28); x.add('bells', x.t + 0.16, tone + 7 > 92 ? tone - 5 : tone + 7, 0.16); },
  flip(x, tone) { x.add('orn', x.t, tone, 0.22); },
  invalid(x) { x.add('bass', x.t, x.C.root + 1, 0.3, 0.4); },
  win(x) {
    const t = x.t, home = t + 1.2;
    [69, 76, 80, 83].forEach((m, j) => x.add('bells', t + j * 0.26, m, 0.24 + j * 0.01));
    for (const b of this.held) b.dur = Math.min(b.dur, home - b.t + 1.2);
    for (const m of [57, 64, 68, 71]) x.add('pad', home, m, 0.24, 6.5);                             // A with its seventh and ninth
    x.add('bass', home, 33, 0.4, 4); x.add('lead', home, 73, 0.36, 4.8); x.add('lead', home, 85, 0.28, 4.8); x.add('echo', home + 0.5, 80, 0.2, 4);
    [85, 88, 92, 88, 85, 80, 83, 88].forEach((m, j) => x.add('bells', home + 0.4 + j * 0.3, m, 0.24 - j * 0.015));
  },
  over(x) {
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 1.5);
    this.held = []; this.until = 0; this.padC = null;
    for (const m of [54, 57, 61]) x.add('pad', x.t + 0.2, m, 0.22, 6.5);
    const end = fall(x, 'lead', [80, 76, 73, 69], { vel: 0.28, len: 1.6, gap: 0.6 });
    x.add('lead', end + 0.02, 66, 0.22, 4); x.add('bass', end, 30, 0.3, 4); x.add('bells', end + 1.4, 85, 0.14);
  },
};

// ============================== Stack ==============================
// One block on another. A square wave has the tune, in short even notes, and the tune
// itself is stacked as the game goes: one voice, then a second a third under it, then a
// third under that, until it moves in whole chords. A bouncing bass and a soft beat under.
// 1  C: the square wave alone over bass and beat
// 2  to A minor: a second voice joins a third below, block chords after the beat
// 3  back in C, higher: three voices, the block chords on every eighth note
// Lost: the stack comes down, top voice first, each landing lower, on to A minor.
const SK = (root, arp, high, a, b) => ({ root, arp, high, phrases: [a, b] });
const SC = {
  C: (a, b) => SK(36, [60, 64, 67, 72], [72, 76, 79], a, b), F: (a, b) => SK(41, [60, 65, 69, 72], [72, 77, 81], a, b),
  G: (a, b) => SK(43, [59, 62, 67, 71], [74, 79, 83], a, b), Am: (a, b) => SK(45, [60, 64, 69, 72], [72, 76, 81], a, b),
  Dm: (a, b) => SK(38, [62, 65, 69, 74], [74, 77, 81], a, b), Em: (a, b) => SK(40, [59, 64, 67, 71], [71, 76, 79], a, b),
};
const square = { duty: 0.5, tau: 0.6 };
export const Stack = {
  id: 'stack', bpm: 120, touch: { part: 'bells', vel: 0.12, len: 0.2 }, amb: { level: 1, hold: 'pad', notes: 'arp', arp: 'block', arpNotes: 'arp', arpDown: 0, low: 'bass' }, name: 'Stack', collection: 'Arcade', players: 'square waves', leadName: 'Square wave', leads: ['synth', 'kalimba'], leadTrim: { synth: 0.44 }, leadIcon: 'hollow', loud: 0.0635, gain: 3.24, sectionAt: THIRDS, hall: { room: 0.7, damp: 0.55, wet: 0.14 }, most: 14,
  crown: { part: 'bells', vel: 0.14, top: 91 },
  cast: { level: [1.22, 1.44], keys: [48, 57, 48], chord: [['pad']], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['under', 0, 0.8]], top: 91 },
  parts: {
    lead: { voice: 'chip', opt: square, vel: 1.2, len: 0.45, most: 16 }, under: { voice: 'chip', opt: square, vel: 1.4, len: 0.45, pan: 0.2 }, third: { voice: 'chip', opt: square, vel: 1.6, len: 0.45, pan: -0.2 },
    block: { voice: 'chip', opt: thin, vel: 1.4, len: 0.14, pan: -0.25, most: 18 }, pad: { voice: 'chipPad', vel: 0.13, len: 3.2, most: 10 },
    bass: { voice: 'chipBass', vel: 0.2, len: 0.4, pulse: true }, thump: { voice: 'chipThump', vel: 0.6, len: 0.12, pulse: true },
    bells: { voice: 'chip', opt: hollow, vel: 0.8, len: 0.2, pan: 0.2, most: 24 }, orn: { voice: 'chip', opt: hollow, vel: 0.6, len: 0.12, pan: -0.2 },
  },
  sections: [
    [SC.C([72, 72, 76, 76], [79, 79, 76, 72]), SC.F([72, 72, 77, 77], [81, 81, 77, 72]), SC.G([74, 74, 79, 79], [83, 79, 74, 79]), SC.C([76, 72, 76, 79], [76, 72, 67, 72])],
    [SC.Am([76, 76, 81, 81], [76, 72, 69, 72]), SC.Dm([74, 74, 77, 77], [81, 77, 74, 77]), SC.G([74, 79, 79, 83], [79, 74, 71, 74]), SC.Em([76, 76, 79, 79], [83, 79, 76, 71])],
    [SC.C([79, 79, 84, 84], [88, 84, 79, 84]), SC.Am([76, 81, 81, 84], [88, 84, 81, 76]), SC.F([77, 81, 84, 84], [84, 84, 81, 77]), SC.G([79, 83, 86, 86], [86, 86, 83, 79])],
  ],
  state: () => ({ n: 0, held: [], padC: null, until: 0 }),
  lay(x) {
    if (x.sec === 0 && x.stage < 2) return;
    if (this.padC === x.C && x.t < this.until - 1.5) return;
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 0.8);
    this.held = x.C.arp.slice(0, 3).map(m => x.add('pad', x.t, m - 12, 0.14));
    this.padC = x.C; this.until = x.t + 3.2;
  },
  intro(x) { [48, 52, 55, 60].forEach((m, j) => { x.add('block', x.t + j * x.G / 2, m + 12, 0.2); x.add('bass', x.t + j * x.G / 2, m - 12, 0.2); }); },
  lead(x, note, held) {
    const pool = x.C.arp.concat(x.C.high);
    x.add('lead', x.t, note, 0.4, held);
    if (x.sec >= 1) { const a = below(note - 1, pool); x.add('under', x.t, a, 0.3, held); if (x.sec === 2) x.add('third', x.t, below(a - 1, pool), 0.26, held); }
  },
  change(x) { this.lay(x); },
  stock(x) { x.add('bass', x.t, x.C.root, 0.3); x.add('thump', x.t, 36, 0.24); },
  answer(x, kind) {
    this.lay(x);
    if (kind === 'stock') return;
    const C = x.C, n = this.n++, hit = w => C.arp.slice(0, 3).forEach(m => x.add('block', w, m, 0.16));
    x.add('thump', x.t, 36, 0.3); x.add('bass', x.t, C.root, 0.3);
    at(x, 1, w => { x.add('thump', w, 36, 0.2); x.add('bass', w, C.root + 12, 0.24); });
    if (x.sec >= 1 || x.stage >= 1) at(x, 0.5, hit);
    if (x.sec === 2 || x.stage >= 3) at(x, 1.5, hit);
    if (x.stage >= 4) at(x, 2, w => { x.add('bass', w, C.root + 7, 0.24); x.add('thump', w, 36, 0.22); });
    if (x.sec === 2 && n % 2) at(x, 2.5, hit);
  },
  home(x, tone) { x.add('bells', x.t, tone - 12, 0.22); x.add('bells', x.t + 0.07, tone - (x.C.high.includes(tone - 5) ? 5 : 3) , 0.24); x.add('bells', x.t + 0.14, tone, 0.3); },    // three blocks, set down one on another
  flip(x, tone) { x.add('orn', x.t, tone, 0.24); },
  invalid(x) { x.add('thump', x.t, 30, 0.34); x.add('bass', x.t, 37, 0.26, 0.2); },
  win(x) {
    const t = x.t, home = t + 1.0;
    [[60], [60, 64], [60, 64, 67], [60, 64, 67, 72]].forEach((ch, j) => ch.forEach(m => x.add('lead', t + j * 0.25, m + 12, 0.26 + j * 0.02, 0.2)));      // the stack goes up a block at a time
    for (let j = 0; j < 4; j++) x.add('thump', t + j * 0.25, 36, 0.24);
    for (const b of this.held) b.dur = Math.min(b.dur, home - b.t + 0.5);
    for (const m of [48, 52, 55, 60]) x.add('pad', home, m, 0.16, 5);
    x.add('bass', home, 36, 0.4, 2.5); x.add('thump', home, 36, 0.4);
    for (const m of [72, 76, 79, 84]) x.add('lead', home, m, 0.3, 2.6);
    [84, 79, 84, 88, 84, 88, 91].forEach((m, j) => x.add('bells', home + 0.5 + j * 0.2, m, 0.26 - j * 0.015));
    x.add('bass', home + 2, 36, 0.34, 2.5); x.add('thump', home + 2, 36, 0.3); for (const m of [72, 76, 79, 84]) x.add('under', home + 2, m, 0.24, 2);
  },
  over(x) {
    for (const b of this.held) b.dur = Math.min(b.dur, x.t - b.t + 0.8);
    this.held = []; this.until = 0; this.padC = null;
    let when = x.t + 0.25, g = 0.32;
    [79, 76, 72, 69, 64, 60, 57].forEach((m, j) => { x.add(j % 3 === 0 ? 'lead' : j % 3 === 1 ? 'under' : 'third', when, m, 0.3 - j * 0.02, 0.5); when += g; g *= 1.18; });
    x.add('bass', when, 33, 0.3, 3); for (const m of [45, 52, 57]) x.add('pad', when, m, 0.16, 4); x.add('thump', when, 30, 0.26);
  },
};
