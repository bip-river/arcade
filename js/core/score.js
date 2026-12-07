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
//
// Fast play (0.10.0). Jack: "I don't like it when the sounds get cut off when user clicks
// or taps in quick succession... I want the music to flow." So when moves come faster than
// RUSH apart (a run), nothing is started that cannot finish:
//   - the player's own note still sounds on every move, and overlaps the last
//   - the band holds its between-move figures back until the run ends, then answers once;
//     a figure already under way is finished, never cut
//   - parts that mark the beat (a part with `pulse`) keep the band's own pace: they sit
//     out a move that comes too soon after their last note
//   - the stock turned fast is a quick soft bass figure on one chord; the harmony keeps
//     its own step
//   - cards flying home ring one bell each, climbing
//
// Building (0.10.0). Jack: "I also want the scores to build more as the game progresses."
//   - how far along a game is (x.p) is what the game reports, or failing that how much has
//     been played: a game with nothing yet home still moves through the music
//   - x.stage runs 0 to 5 (two steps to each section); the last stretch is x.crest
//   - the band swells as the game goes on, an instrument's first entries are eased in,
//     each new section is announced with a short lift, and near the end a Score's `crown`
//     doubles the tune
//
// Endings: a Score writes one ending for a won game (win) and one for a lost game (over);
// four more of each come from scores/endings.js, played by the Score's own instruments
// (its `cast`). They are taken in turn, never the same twice running.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export const HELD = 3.4;                 // a held note lasts this long if the player does nothing more
const MOVES = new Set(['place', 'home', 'stock']);
const RUSH = 0.42;                       // moves closer together than this are a run
const HOLD = 0.4;                        // in a run, how long the band waits before answering
const SPAN = 150;                        // moves by which a game counts as four fifths played, whatever is home
const ENDINGS = 5;

// Which ending comes next for a Score: all five in a shuffled order, then again, never
// the same twice running.
const turns = new Map();
function nextEnding(key, rnd) {
  let q = turns.get(key);
  if (!q || !q.list.length) {
    const list = [0, 1, 2, 3, 4];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if (q && list[list.length - 1] === q.last) list.unshift(list.pop());
    q = { list, last: q ? q.last : -1 };
    turns.set(key, q);
  }
  return (q.last = q.list.pop());
}


// ---- helpers for writing Scores ----
export const roll = (x, part, t, list, step, vel, dur) => list.map((m, j) => x.add(part, t + j * step, m, typeof vel === 'function' ? vel(j) : vel, dur));
// The nearest note below `m` that belongs to a chord or scale (given as any of its notes).
export const below = (m, members) => { const pcs = new Set(members.map(v => ((v % 12) + 12) % 12)); let v = m - 1; while (!pcs.has(((v % 12) + 12) % 12)) v--; return v; };
export const still = () => ({ notes: [], chord: null, until: 0, at: -9 });
// Long soft chords: started by a move when none is sounding or the chord has changed; the old chord lets go.
export function pad(x, state, part, list, vel, len = 7) {
  if (state.chord === x.C && x.t < state.until - 2.5) return;
  if (state.notes.length && x.t - state.at < 1.3) return;          // chords changing fast: the last one is held over, not restarted
  for (const b of state.notes) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
  state.notes = list.map(m => x.add(part, x.t, m, vel, len));
  state.chord = x.C; state.until = x.t + len; state.at = x.t;
}
export const THIRDS = (homes, p) => (p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0);

export class ScorePlayer {
  // out: { now() -> seconds, start(note), release(note, at, fade), cancel(note) }
  // endings: the shared endings (scores/endings.js), if the Score has a cast for them
  constructor(S, out, { endings = null, rnd = Math.random } = {}) { this.S = S; this.out = out; this.endings = endings; this.rnd = rnd; this.reset(); }

  reset() {
    Object.assign(this, { sec: 0, c: 0, k: 0, homes: 0, moves: 0, G: 0.9, last: null, p: null, ended: false, closing: false, rush: false, run: 0, trem: 0, ev: 0,
      lastPulse: -9, lastTurn: -9, pulseEv: -1, skipEv: -1, said: [], pending: [], held: [], ringing: [], visits: new Map(), sounding: new Map(), seen: new Map() });
    // What a Score remembers while it plays (its pads, where its bass has got to) is kept
    // here, one copy for each player, so two players of the same Score never share it.
    this.me = Object.create(this.S);
    if (this.S.state) Object.assign(this.me, this.S.state());
  }

  progress(p) { if (p >= 0 && p <= 1) this.p = p; }
  // When the bells last began a note, at or before t (a time long ago if they have not).
  lastBell(t) { let at = -99; for (const n of this.sounding.get('bells') || []) if (!n.gone && n.t <= t + 0.01 && n.t > at) at = n.t; return at; }
  // How far along the game is, 0 to 1: what the game reports, or how much has been played.
  get far() { return Math.max(this.p == null ? this.homes / 52 : this.p, Math.min(0.8, this.moves / SPAN)); }
  get stage() { return Math.min(5, Math.floor(this.far * 6)); }
  get chord() { return this.S.sections[this.sec][this.c]; }
  phrase() { const all = this.chord.phrases; return all[((this.visits.get(this.chord) || 0) + Math.floor(this.k / all[0].length)) % all.length]; }
  tune(j) { const ph = this.phrase(); return ph[((j % ph.length) + ph.length) % ph.length]; }
  // On to the next chord, or the next section. Returns true if a new section has begun.
  turn() {
    const S = this.S, want = Math.min(S.sections.length - 1, S.sectionAt ? S.sectionAt(this.homes, this.far) : 0), moved = want > this.sec;
    if (moved) { this.sec = want; this.c = 0; } else this.c = (this.c + 1) % S.sections[this.sec].length;
    this.visits.set(this.chord, (this.visits.get(this.chord) || 0) + 1); this.k = 0;
    return moved;
  }

  // How strongly a part plays just now: the band swells as the game goes on, and an
  // instrument's first three entries in a game are eased in.
  swell(part, P, when) {
    if (this.closing || this.kind === 'deal') { if (!this.seen.has(part)) this.seen.set(part, { n: 3, at: when }); return 1; }
    const lead = part === 'lead', far = this.far;
    let s = this.seen.get(part);
    if (!s) this.seen.set(part, s = { n: 0, at: when }); else if (when - s.at > 0.3) { s.n++; s.at = when; }
    return (lead ? 0.9 + 0.15 * far : 0.7 + 0.42 * far) * (lead ? 1 : [0.62, 0.8, 0.93][s.n] ?? 1);
  }

  add(now, t, part, when, pitch, vel = 0.4, dur) {
    const S = this.S, P = S.parts[part], out = this.out, soft = this.answering && when > t + 0.05;
    // A part that marks the beat sits out a move that comes too soon after its last note.
    if (P.pulse && this.answering && !soft) {
      if (this.pulseEv !== this.ev) { this.pulseEv = this.ev; if (t - this.lastPulse < 0.62 * this.G) this.skipEv = this.ev; else this.lastPulse = t; }
      if (this.skipEv === this.ev) return { part, t: when, len: 0, vel: 0, dur: 0, gone: true, silent: true };
    }
    const beat = soft && !!P.pulse && when >= t + 0.9 * this.G;      // the band's own next beat, where the player's next move is expected
    if (soft && this.rush) when += HOLD;                 // in a run the band waits: its figure is played whole, later, or not at all
    // A pitch is a note number, or { hz } for a pitch outside the scale, or { which } for
    // the n-th recording of a drum, which has no pitch to change.
    const drum = typeof pitch === 'object' && pitch.which != null;
    const note = { part, t: when, f: drum ? 0 : typeof pitch === 'object' ? pitch.hz : (S.hz || hz)(pitch), vel: vel * (P.vel ?? 1) * this.swell(part, P, when), pan: P.pan ?? 0, voice: P.voice, opt: P.opt,
      len: dur ?? P.len ?? 2, soft, ev: this.ev, pulse: !!P.pulse, beat };
    if (P.hall != null) note.hall = P.hall;
    if (drum) note.which = pitch.which;
    Object.defineProperty(note, 'dur', { get: () => note.len, set: v => { if (v < note.len) { note.len = v; out.release(note, note.t + v); } } });
    // A part can be one thing struck again and again (a gong, a deep bar): a new stroke
    // damps the last (solo). And no part may pile up more than a few notes at once.
    const alive = (this.sounding.get(part) || []).filter(n => !n.gone && n.t + n.len > when);
    if (P.solo) for (const n of alive.splice(0)) out.release(n, Math.max(when, n.t) + (P.fade ?? 0.3));
    while (alive.length >= (P.most ?? S.most ?? 6)) out.release(alive.shift(), when + 0.35, 0.3);
    alive.push(note); this.sounding.set(part, alive);
    if (P.fade) note.fade = P.fade;
    out.start(note);
    if (when > now + 0.02) this.pending.push(note);
    if (this.leading && note.len >= HELD) this.held.push(note);
    this.ringing.push(note);
    return note;
  }

  event(kind, o = {}) {
    const S = this.S, out = this.out, now = out.now(), move = MOVES.has(kind);
    let t = now + (o.delay || 0);
    // An ending (won or lost) is not left playing over what comes next, and is not cut
    // either: what is about to sound still sounds, the rest fades over a second or two,
    // and a new game waits a breath before it begins.
    if (kind === 'deal' || (this.ended && (move || kind === 'undo'))) {
      const ended = this.ended;
      for (const n of this.pending) if (!n.gone && n.t > t + (ended ? 0.5 : 0)) { n.gone = true; out.cancel(n); }
      for (const n of this.ringing) if (!n.gone) out.release(n, Math.max(n.t + 0.4, t + (ended ? 1.9 : 1.5)), 1.1);
      this.ended = false;
      if (ended && kind === 'deal') t += 0.6;
    }
    if (kind === 'deal') this.reset();
    this.ringing = this.ringing.filter(n => n.t + n.len > t);
    this.kind = kind; this.ev++;
    if (move) {
      const gap = this.last == null ? 9 : t - this.last;
      this.rush = gap < RUSH;
      if (!this.rush) this.run = 0;
      // What the band was going to play between moves is dropped: the player has moved.
      // Only what has not begun is dropped, and not the rest of a figure already under way
      // (a roll, a strum): cutting either would be heard.
      for (const n of this.pending) if (n.soft && !n.gone && n.t > t - 0.01) {
        const under = n.t - t < 0.2 && this.ringing.some(m => m !== n && m.ev === n.ev && m.part === n.part && m.soft && !m.gone && m.t <= t && t - m.t < 0.2);
        if (!under) { n.gone = true; out.cancel(n); }
      }
      // A beat the band has played by itself counts as the beat: the player's move just
      // after it does not strike it again.
      for (const n of this.ringing) if (n.beat && !n.gone && n.t <= t - 0.01 && n.t > this.lastPulse) this.lastPulse = n.t;
      if (gap > 0.3 && gap < 1.7) this.G = 0.6 * this.G + 0.4 * clamp(gap, 0.6, 1.1);
      this.last = t; this.moves++;
    }
    this.pending = this.pending.filter(n => n.t > t && !n.gone);
    if (kind === 'place' || kind === 'undo' || kind === 'win' || kind === 'over') {
      // (a part may ask to linger a little into the next note, as an organist's fingers do)
      for (const n of this.held) out.release(n, Math.max(t + 0.15 + (S.parts[n.part].linger || 0), n.t + 0.6), 0.3);
      this.held = [];
    }
    const self = this, me = this.me;
    const x = { t, G: this.G, moves: this.moves, homes: this.homes, p: this.far, stage: this.stage, crest: this.far >= 0.85, rush: this.rush, wrapped: false,
      add: (part, when, pitch, vel, dur) => self.add(now, t, part, when, pitch, vel, dur), room: () => true,
      get C() { return self.chord; }, get c() { return self.c; }, get sec() { return self.sec; } };
    const answer = (...a) => { if (S.answer) { this.answering = true; try { me.answer(x, ...a); } finally { this.answering = false; } } };
    // A new section is announced: a short lift on the bells, up the new chord.
    const arrive = moved => { if (!moved) return; if (S.arrive) me.arrive(x); else if (S.parts.bells && x.C.high) { const h = x.C.high; [h[0] - 12, h[1] - 12, h[2] - 12, h[0]].forEach((m, j) => x.add('bells', t + 0.05 + j * 0.08, m, 0.2 + j * 0.02)); } };
    if (kind === 'deal') { this.kind = 'deal'; me.intro(x); }
    else if (kind === 'place') {
      if (this.k >= this.chord.phrases[0].length) { const moved = this.turn(); this.lastTurn = t; me.change?.(x, 'phrase'); arrive(moved); }
      const note = this.tune(this.k++);
      this.said.push(note); if (this.said.length > 4) this.said.shift();
      this.leading = true;
      try { if (S.lead) me.lead(x, note, HELD); else x.add('lead', t, note, 0.42); } finally { this.leading = false; }
      // Near the end the tune is crowned: doubled an octave up, softly, on the Score's choice of instrument.
      if (x.crest && S.crown) { const c = S.crown, m = note + 12 > (c.top ?? 96) ? note : note + 12; x.add(c.part, t + 0.03, m, c.vel ?? 0.16, c.len); }
      // A game may ask for one bell over the tune (o.ring, a step: the higher the step, the
      // higher and a little stronger the bell): a run in Golf climbing, a larger tile in 2048.
      // Bells that ring long (a part with `rest`, in seconds: Cathedral's tubular bells) are
      // given room: no such bell within that long of the part's last note.
      if (o.ring != null && S.parts.bells && t - this.lastBell(t) >= (S.parts.bells.rest || 0)) {
        const h = x.C.high, i = Math.max(0, Math.round(o.ring));
        let m = h[i % h.length] - 12 + 12 * Math.floor(i / h.length);
        while (m > 96) m -= 12;
        x.add('bells', t + 0.05, m, Math.min(0.32, 0.16 + 0.02 * i));
      }
      answer('place', note);
    } else if (kind === 'stock') {
      if (t - this.lastTurn < 0.62 * this.G) {
        // The stock turned fast: a quick soft figure on the bass, on the chord as it stands.
        x.add('bass', t, x.C.root + [7, 12, 7, 0][this.trem++ % 4], 0.2, Math.min(S.parts.bass.len ?? 2, 0.9));
      } else {
        this.trem = 0;
        const moved = this.turn(); this.lastTurn = t; x.wrapped = this.c === 0;
        me.change?.(x, 'stock'); arrive(moved);
        x.add('bass', t, x.C.root, 0.36);
        me.stock?.(x);
        answer('stock');
      }
    } else if (kind === 'home') {
      this.homes++; x.homes = this.homes;
      const high = x.C.high, rank = o.rank || this.homes;
      if (o.peal > 1 && S.parts.bells) {
        // Many things at once (a wide area opening in Mines): that many bells, climbing.
        // (long-ringing bells, a part with `rest`: half as many, twice as far apart)
        const slow = !!S.parts.bells.rest;
        for (let i = 0, n = Math.min(8, Math.round(o.peal)), k = slow ? Math.max(2, Math.ceil(n / 2)) : n; i < k; i++) {
          const m = high[i % high.length];
          x.add('bells', t + i * (slow ? 0.18 : 0.08), Math.floor(i / high.length) % 2 && m + 12 <= 96 ? m + 12 : m, Math.min(0.32, 0.2 + 0.015 * i));
        }
      } else if (this.rush && S.parts.bells) {
        // Cards flying home: one bell each, climbing through the chord and its octave.
        // (long-ringing bells, a part with `rest`: every other card)
        const i = this.run++, m = high[i % high.length];
        if (!(S.parts.bells.rest && i % 2)) x.add('bells', t, Math.floor(i / high.length) % 2 && m + 12 <= 96 ? m + 12 : m, 0.3);
      } else {
        const tone = high[((rank - 1) % high.length + high.length) % high.length];
        me.home(x, tone, rank);
        answer('home', tone);
      }
    } else if (kind === 'flip') me.flip(x, x.C.high[0]);
    else if (kind === 'invalid') me.invalid(x);
    else if (kind === 'undo') { this.k = Math.max(0, this.k - 1); this.said.pop(); x.add('lead', t, this.tune(this.k + 1), 0.15, 0.5); x.add('lead', t + 0.09, this.tune(this.k), 0.24); }
    else if (kind === 'win' || kind === 'over') {
      // An ending. If play goes on after it (an undo), so does the music.
      const which = o.ending ?? nextEnding(S.id + kind, this.rnd), shared = which > 0 && this.endings && S.cast ? this.endings[kind][which - 1] : null;
      this.closing = true; x.ending = shared ? which : 0; x.said = this.said.slice();
      try {
        if (kind === 'over' || shared) {
          // What is sounding dies away under the ending (the Score's own win lets its chords go itself).
          for (const n of this.ringing) if (!n.gone && (kind === 'over' || n.len >= 2.5)) out.release(n, Math.max(t + 1.4, n.t + 0.3), 0.9);
          for (const n of this.pending) if (!n.gone && n.t > t) { n.gone = true; out.cancel(n); }
        }
        if (shared) {
          // The shared endings are written once for every band: `level` brings them, on this
          // band's instruments, to the loudness of the ending the Score wrote for itself.
          const level = (S.cast.level || [1, 1])[kind === 'win' ? 0 : 1], add = x.add;
          x.add = (part, when, pitch, vel, dur) => add(part, when, pitch, vel * level, dur);
          shared(x, S.cast, kind === 'win' ? S.sections.length - 1 : this.sec);
        }
        else if (kind === 'win') me.win(x);
        else if (S.over) me.over(x); else x.add('bass', t, x.C.root, 0.3);
      } finally { this.closing = false; }
      this.ended = true;
    }
  }
}
