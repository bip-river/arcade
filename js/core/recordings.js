// Recordings of real instruments, for the Scores that use them: an orchestra, a pipe
// organ, a folk harp and so on (audio/README.md says where they come from). Each
// instrument is a "bank" of single recorded notes; any pitch is played from the nearest
// recorded note, sped up or slowed down a little.
//
// The files live in audio/ beside the app, about 45 KB a note. They are fetched the
// first time a Score needs them (the service worker then keeps them for offline use),
// and all of them in the background once the app has been used with Scores on.
// Nothing here runs at import time.

// A few parts are played by a family of instruments, chosen by how high the note is.
const FAMILY = {
  strings: f => (f < 150 ? 'cellos' : f < 300 ? 'violas' : 'violins'),
  'low strings': f => (f < 150 ? 'cellos' : 'violas'),
};
const MEMBERS = { strings: ['cellos', 'violas', 'violins'], 'low strings': ['cellos', 'violas'] };
export const bankAt = (name, f) => (FAMILY[name] ? FAMILY[name](f) : name);
export const RECORDED = new Set(['rec', 'hit']);        // the two voices that play recordings

// The banks a Score needs before it can play.
export function banksOf(S) {
  const names = new Set();
  for (const P of Object.values(S.parts)) if (RECORDED.has(P.voice)) for (const b of MEMBERS[P.opt.bank] || [P.opt.bank]) names.add(b);
  return [...names];
}

const where = file => new URL('../../audio/' + file, import.meta.url).href;
const banks = new Map();        // name -> its notes, ready to play: { hz, gain, buf, start }
const asked = new Map();        // name -> the promise of them
let list = null, listing = null;

// The list of every recording: { pack, banks: { name: [{ file, hz, gain, seconds }] } }
export function index() {
  if (list) return Promise.resolve(list);
  if (!listing) {
    listing = fetch(where('manifest.json'))
      .then(r => { if (!r.ok) throw new Error('recordings list: ' + r.status); return r.json(); })
      .then(m => (list = m), e => { listing = null; throw e; });
  }
  return listing;
}

// Safari's older form of decodeAudioData takes callbacks; the newer returns a promise.
const decode = (ac, data) => new Promise((yes, no) => { try { const p = ac.decodeAudioData(data, yes, no); if (p && p.then) p.then(yes, no); } catch (e) { no(e); } });

// Where the sound begins in a decoded note. The files are cut to start with the note, but
// a decoder may leave a few hundredths of a second of silence in front.
function begins(buf) {
  const x = buf.getChannelData(0), n = Math.min(x.length, buf.sampleRate * 2);
  let peak = 0;
  for (let i = 0; i < n; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > peak) peak = a; }
  let first = 0;
  while (first < n && Math.abs(x[first]) < peak * 0.02) first++;
  return Math.max(0, first - 64) / buf.sampleRate;
}

async function fetchBank(name, ac, tick) {
  const notes = (await index()).banks[name];
  if (!notes) throw new Error(`no recordings called "${name}"`);
  const out = await Promise.all(notes.map(async n => {
    const res = await fetch(where(n.file));
    if (!res.ok) throw new Error(`${n.file}: ${res.status}`);
    const buf = await decode(ac, await res.arrayBuffer());
    tick();
    return { hz: n.hz, gain: n.gain, buf, start: begins(buf) };
  }));
  banks.set(name, out);
}

export const ready = names => names.every(n => banks.has(n));

// Fetches and decodes the named banks. `ac` is any audio context (one that makes no sound
// will do). progress(done, total) counts notes. Resolves when all are ready to play.
export async function load(names, ac, progress = () => {}) {
  const m = await index();
  const todo = names.filter(n => !banks.has(n)), total = todo.reduce((a, n) => a + (m.banks[n] ? m.banks[n].length : 0), 0);
  let done = 0;
  const tick = () => progress(++done, total);
  await Promise.all(todo.map(n => {
    if (!asked.has(n)) asked.set(n, fetchBank(n, ac, tick).finally(() => asked.delete(n)));
    return asked.get(n);
  }));
}

// Lets go of every decoded bank not named, to give the memory back. (The files stay stored.)
export function keep(names) { for (const k of [...banks.keys()]) if (!names.includes(k)) banks.delete(k); }

// The recorded note to play for a pitch, or for a drum the n-th recording. Null if the
// bank is not here yet.
export function nearest(bank, f) {
  const notes = banks.get(bankAt(bank, f));
  if (!notes || !notes.length) return null;
  let best = notes[0], d = Infinity;
  for (const n of notes) { const e = Math.abs(Math.log(n.hz / f)); if (e < d) { d = e; best = n; } }
  return best;
}
export function numbered(bank, which) { const notes = banks.get(bank); return notes && notes.length ? notes[Math.round(which) % notes.length] : null; }

// Fetches every recording without decoding any, so the service worker stores them all
// and every Score works offline afterwards. One at a time, so it never competes with play.
export async function stockUp(progress = () => {}) {
  const m = await index(), files = Object.values(m.banks).flat().map(n => n.file);
  let done = 0;
  for (const f of files) { const r = await fetch(where(f)); if (!r.ok) throw new Error(f + ': ' + r.status); await r.arrayBuffer(); progress(++done, files.length); }
  return m.pack;
}

// For the tools: how much memory the decoded banks hold, in seconds of sound.
export const held = () => [...banks.values()].flat().reduce((a, n) => a + n.buf.duration, 0);
