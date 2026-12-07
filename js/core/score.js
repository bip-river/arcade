// A Score is several instruments sharing the music the player makes. This file is the
// part that listens to a game and decides which notes sound; it makes no sound itself
// (core/sound.js does, in the app; the tests give it a notebook instead).
//
// What a game reports, and what it becomes:
//   place    a card placed, a tile slid, a square dug: the next note of the tune (lead)
//   stock    the stock turned: the harmony moves to the next chord (bass)
//   home     a card sent home, a pair removed: bells
//   flip     a card turned over: an ornament
//   invalid  a refused move: a short muted low note; the tune stays where it was
//   undo     the tune steps back a note
//   deal     a new game: the opening, and everything starts again
//   win      the ending that resolves        over   a lost game: the tune comes down and rests
// After either, if play goes on (an undo out of a dead end), the music goes on with it.
//
// A Score is written as hooks (intro, lead, change, stock, answer, home, flip, invalid,
// win, over) that call x.add(part, when, pitch, strength, length). Three things are true of
// every Score:
//   - The tune is in phrases of a few notes over a chord. At the end of a phrase, or
//     when the stock turns, the harmony moves on by itself.
//   - Music is in sections; it moves to the next as the game gets further along.
//   - The band keeps time at the player's own pace (x.G, the usual gap between moves).
//     Anything it plays between moves is dropped if the player moves first, and a held
//     note is let go as the next note of the tune begins.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export const HELD = 3.4;                 // a held note lasts this long if the player does nothing more
const MOVES = new Set(['place', 'home', 'stock']);

// ---- helpers for writing Scores ----
export const roll = (x, part, t, list, step, vel, dur) => list.map((m, j) => x.add(part, t + j * step, m, typeof vel === 'function' ? vel(j) : vel, dur));
// The nearest note below `m` that belongs to a chord or scale (given as any of its notes).
export const below = (m, members) => { const pcs = new Set(members.map(v => ((v % 12) + 12) % 12)); let v = m - 1; while (!pcs.has(((v % 12) + 12) % 12)) v--; return v; };
export const still = () => ({ notes: [], chord: null, until: 0 });
// Long soft chords: started by a move when none is sounding or the chord has changed; the old chord lets go.
export function pad(x, state, part, list, vel, len = 7) {
  if (state.chord === x.C && x.t < state.until - 2.5) return;
  for (const b of state.notes) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
  state.notes = list.map(m => x.add(part, x.t, m, vel, len));
  state.chord = x.C; state.until = x.t + len;
}
export const THIRDS = (homes, p) => (p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0);

export class ScorePlayer {
  // out: { now() -> seconds, start(note), release(note, at), cancel(note) }
  constructor(S, out) { this.S = S; this.out = out; this.reset(); }

  reset() {
    Object.assign(this, { sec: 0, c: 0, k: 0, homes: 0, moves: 0, G: 0.9, last: null, p: null, ended: false, pending: [], held: [], ringing: [], visits: new Map(), sounding: new Map() });
    // What a Score remembers while it plays (its pads, where its bass has got to) is kept
    // here, one copy for each player, so two players of the same Score never share it.
    this.me = Object.create(this.S);
    if (this.S.state) Object.assign(this.me, this.S.state());
  }

  progress(p) { if (p >= 0 && p <= 1) this.p = p; }
  get chord() { return this.S.sections[this.sec][this.c]; }
  phrase() { const all = this.chord.phrases; return all[((this.visits.get(this.chord) || 0) + Math.floor(this.k / all[0].length)) % all.length]; }
  tune(j) { const ph = this.phrase(); return ph[((j % ph.length) + ph.length) % ph.length]; }
  turn() {
    const S = this.S, far = this.p == null ? this.homes / 52 : this.p;
    const want = Math.min(S.sections.length - 1, S.sectionAt ? S.sectionAt(this.homes, far) : 0);
    if (want > this.sec) { this.sec = want; this.c = 0; } else this.c = (this.c + 1) % S.sections[this.sec].length;
    this.visits.set(this.chord, (this.visits.get(this.chord) || 0) + 1); this.k = 0;
  }

  add(now, t, part, when, pitch, vel = 0.4, dur) {
    const S = this.S, P = S.parts[part], out = this.out;
    // A pitch is a note number, or { hz } for a pitch outside the scale, or { which } for
    // the n-th recording of a drum, which has no pitch to change.
    const drum = typeof pitch === 'object' && pitch.which != null;
    const note = { part, t: when, f: drum ? 0 : typeof pitch === 'object' ? pitch.hz : (S.hz || hz)(pitch), vel: vel * (P.vel ?? 1), pan: P.pan ?? 0, voice: P.voice, opt: P.opt,
      len: dur ?? P.len ?? 2, soft: this.answering && when > t + 0.05 };
    if (drum) note.which = pitch.which;
    // The band's own next beat, sounded where the player's next move is expected. If the
    // player then moves just after it, it is let go at once (see event()).
    note.beat = note.soft && when >= t + 0.9 * this.G;
    Object.defineProperty(note, 'dur', { get: () => note.len, set: v => { if (v < note.len) { note.len = v; out.release(note, note.t + v); } } });
    // A part can be one thing struck again and again (a gong, a deep bar): a new stroke
    // damps the last (solo). And no part may pile up more than a few notes at once.
    const alive = (this.sounding.get(part) || []).filter(n => !n.gone && n.t + n.len > when);
    if (P.solo) for (const n of alive.splice(0)) out.release(n, Math.max(when, n.t) + (P.fade ?? 0.3));
    while (alive.length >= (P.most ?? S.most ?? 6)) out.release(alive.shift(), when + 0.12);
    alive.push(note); this.sounding.set(part, alive);
    if (P.fade) note.fade = P.fade;
    out.start(note);
    if (when > now + 0.02) this.pending.push(note);
    if (this.leading && note.len >= HELD) this.held.push(note);
    this.ringing.push(note);
    return note;
  }

  event(kind, o = {}) {
    const S = this.S, out = this.out, now = out.now(), t = now + (o.delay || 0);
    // An ending (won or lost) is not left playing over what comes next. A new deal, or play
    // going on after an undo, lets it go: what has not begun is dropped, the rest fades.
    if (kind === 'deal' || (this.ended && (MOVES.has(kind) || kind === 'undo'))) {
      for (const n of this.pending) if (!n.gone && n.t > now) { n.gone = true; out.cancel(n); }
      for (const n of this.ringing) if (!n.gone && n.t <= now) out.release(n, now + (this.ended ? 0.7 : 1.5));
      this.ended = false;
    }
    if (kind === 'deal') this.reset();
    this.ringing = this.ringing.filter(n => n.t + n.len > now);
    if (MOVES.has(kind)) {
      // Whatever the band was going to play between moves is dropped: the player has moved.
      // Only notes that have not begun are dropped. One that has just begun is left to ring:
      // cutting it dead would click.
      for (const n of this.pending) if (n.soft && n.t > now - 0.01 && !n.gone) { n.gone = true; out.cancel(n); }
      // The band's own beat, if it began only a moment ago, gives way to the player's: two
      // beats a tenth of a second apart would stumble.
      for (const n of this.ringing) if (n.beat && !n.gone && n.t <= now && now - n.t < 0.25) { n.gone = true; out.release(n, now + 0.1); }
      if (this.last != null && t - this.last > 0.3 && t - this.last < 1.7) this.G = 0.6 * this.G + 0.4 * clamp(t - this.last, 0.6, 1.1);
      this.last = t; this.moves++;
    }
    this.pending = this.pending.filter(n => n.t > now && !n.gone);
    if (kind === 'place' || kind === 'undo' || kind === 'win' || kind === 'over') {
      // (a part may ask to linger a little into the next note, as an organist's fingers do)
      for (const n of this.held) out.release(n, Math.max(t + 0.12 + (S.parts[n.part].linger || 0), n.t + 0.6));
      this.held = [];
    }
    const self = this, me = this.me;
    const x = { t, G: this.G, moves: this.moves, homes: this.homes, p: this.p == null ? this.homes / 52 : this.p, wrapped: false,
      add: (part, when, pitch, vel, dur) => self.add(now, t, part, when, pitch, vel, dur), room: () => true,
      get C() { return self.chord; }, get c() { return self.c; }, get sec() { return self.sec; } };
    const answer = (...a) => { if (S.answer) { this.answering = true; try { me.answer(x, ...a); } finally { this.answering = false; } } };
    if (kind === 'deal') me.intro(x);
    else if (kind === 'place') {
      if (this.k >= this.chord.phrases[0].length) { this.turn(); me.change?.(x, 'phrase'); }
      const note = this.tune(this.k++);
      this.leading = true;
      try { if (S.lead) me.lead(x, note, HELD); else x.add('lead', t, note, 0.42); } finally { this.leading = false; }
      answer('place', note);
    } else if (kind === 'stock') {
      this.turn(); x.wrapped = this.c === 0;
      me.change?.(x, 'stock');
      x.add('bass', t, x.C.root, 0.36);
      me.stock?.(x);
      answer('stock');
    } else if (kind === 'home') {
      this.homes++; x.homes = this.homes; if (this.p == null) x.p = this.homes / 52;
      const high = x.C.high, tone = high[(((o.rank || this.homes) - 1) % high.length + high.length) % high.length];
      me.home(x, tone, o.rank || this.homes);
      answer('home', tone);
    } else if (kind === 'flip') me.flip(x, x.C.high[0]);
    else if (kind === 'invalid') me.invalid(x);
    else if (kind === 'undo') { this.k = Math.max(0, this.k - 1); x.add('lead', t, this.tune(this.k + 1), 0.15, 0.5); x.add('lead', t + 0.09, this.tune(this.k), 0.24); }
    else if (kind === 'win') { me.win(x); this.ended = true; }        // if play goes on after this (an undo), so does the music
    else if (kind === 'over') {
      // A lost game. What is sounding dies away, and the Score plays its own quiet ending
      // over it: the tune comes down and rests, without the win's resolution.
      for (const n of this.ringing) if (!n.gone) out.release(n, Math.max(t + 1.2, n.t + 0.3));
      for (const n of this.pending) if (!n.gone && n.t > now) { n.gone = true; out.cancel(n); }
      if (S.over) me.over(x); else x.add('bass', t, x.C.root, 0.3);
      this.ended = true;
    }
  }
}
