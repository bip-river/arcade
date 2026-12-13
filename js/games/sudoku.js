// Sudoku: fill the grid so every row, column and box holds 1 to 9 once each. Blue and
// white porcelain. The rules come first, with nothing in them that touches the screen
// (so Node can test them); the screen is at the end. The solver that grades the puzzles
// and powers Hint is in js/solve/sudoku.js; the puzzles are in js/games/sudokubank.js.

import { el, fmtNum, fmtTime, clamp } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { guideHint } from '../guides/index.js';
import { parse, solve, candidates, clashes, hintFrom, bit, PEERS, UNITS, UNITS_OF, KIND_NAMES } from '../solve/sudoku.js';
import { BANK } from './sudokubank.js';

export const LEVELS = {
  easy: { name: 'Easy', line: 'Only singles' },
  medium: { name: 'Medium', line: 'Pointing and pairs' },
  hard: { name: 'Hard', line: 'Hidden pairs and triples' },
  expert: { name: 'Expert', line: 'Wings and fish' },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const countOf = level => BANK[level].length;

// A game: one puzzle, the digits placed (g), pencil notes (9-bit masks), the moves to
// undo, and what hints have ruled out. The answer is worked out again on load.
export function begin(level, n) {
  const g = parse(BANK[level][n - 1]);
  return { level, n, g, notes: new Array(81).fill(0), hist: [], ruled: [], time: 0, hints: 0 };
}
export const givenOf = S => parse(BANK[S.level][S.n - 1]);

// Each move is a list of [square, digit before, notes before], so Undo can put back
// everything it touched (a digit and the notes it tidied, or a whole Fill notes).
function record(S, squares) {
  const m = [...new Set(squares)].map(i => [i, S.g[i], S.notes[i]]);
  S.hist.push(m);
  return m;
}

// Where square i sits, left (-1) to right (1), for the sound.
const panOf = i => ((i % 9) / 8) * 2 - 1;

// Places digit d at square i (or takes it out, if it is already there). Notes of d in
// the same row, column and box are taken out. Returns false if i holds a given digit.
export function place(S, given, i, d) {
  if (given[i]) return false;
  const tidy = PEERS[i].filter(j => !S.g[j] && S.notes[j] & bit(d));
  record(S, [i, ...tidy]);
  if (S.g[i] === d) { S.g[i] = 0; return true; }
  S.g[i] = d;
  S.notes[i] = 0;
  for (const j of tidy) S.notes[j] &= ~bit(d);
  return true;
}

export function erase(S, given, i) {
  if (given[i] || (!S.g[i] && !S.notes[i])) return false;
  record(S, [i]);
  S.g[i] = 0;
  S.notes[i] = 0;
  return true;
}

// Writes or crosses out a note of d at an empty square.
export function note(S, given, i, d) {
  if (given[i] || S.g[i]) return false;
  record(S, [i]);
  S.notes[i] ^= bit(d);
  return true;
}

// Notes every digit still possible in every empty square (from the digits placed).
export function fillNotes(S) {
  const c = candidates(S.g);
  const empty = [];
  for (let i = 0; i < 81; i++) if (!S.g[i] && S.notes[i] !== c[i]) empty.push(i);
  if (!empty.length) return false;
  record(S, empty);
  for (const i of empty) S.notes[i] = c[i];
  return true;
}

export function undo(S) {
  const m = S.hist.pop();
  if (!m) return null;
  for (const [i, d, n] of m) { S.g[i] = d; S.notes[i] = n; }
  return m;
}

export const solved = (S, answer) => S.g.every((v, i) => v === answer[i]);

// The rows, columns and boxes square i completes: every square filled and no digit twice.
export function completes(g, i) {
  return UNITS_OF[i].filter(u => UNITS[u].every(j => g[j]) && new Set(UNITS[u].map(j => g[j])).size === 9);
}

// What Hint offers, worked out only from the given digits and the right ones placed:
//   { wrong: i }                                     a digit placed at i is wrong
//   { place: [i, d], step, before, ruled }           d must go at i; `before` holds the
//                                                    harder steps that lead to it
// null once the puzzle is solved.
export function hintFor(S, answer) {
  const wrong = S.g.findIndex((v, i) => v && v !== answer[i]);
  if (wrong >= 0) return { wrong };
  const h = hintFrom(S.g, S.ruled);
  if (!h) return null;
  return { place: h.step.place, step: h.step, before: h.before, ruled: h.before.flatMap(b => b.elim || []) };
}

const unitWord = u => (u < 9 ? 'row' : u < 18 ? 'column' : 'box');
const and = ds => (ds.length === 2 ? `${ds[0]} and ${ds[1]}` : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1]);

function singleWords(s) {
  const d = s.place[1];
  if (s.kind === 'full') return `This is the last gap in its ${unitWord(s.unit)}: ${d}.`;
  if (s.kind === 'hiddenBox') return `${d} has one place left in this box.`;
  if (s.kind === 'hiddenLine') return `${d} has one place left in this ${unitWord(s.unit)}.`;
  return `Only ${d} is left for this square.`;
}

function stepWords(s) {
  const d = s.digits && s.digits[0];
  switch (s.kind) {
    case 'pointing': return `In the shaded box, ${d} sits in one ${unitWord(s.other)}, so no other ${d} goes in that ${unitWord(s.other)}.`;
    case 'claiming': return `In the shaded ${unitWord(s.unit)}, ${d} sits in one box, so no other ${d} goes in that box.`;
    case 'nakedPair': case 'nakedTriple': return `The ringed squares hold only ${and(s.digits)}, so those go nowhere else here.`;
    case 'hiddenPair': case 'hiddenTriple': return `${and(s.digits)} fit only in the ringed squares, so nothing else goes there.`;
    case 'xwing': case 'swordfish': return `${d} fits only where the ringed ${s.byRow ? 'rows' : 'columns'} line up, so no other ${d} goes in those ${s.byRow ? 'columns' : 'rows'}.`;
    case 'ywing': return `One outer ringed square must be ${d}, so a square that sees both can’t be.`;
    default: return '';
  }
}

// What a hint says: the last of any harder steps that lead to the digit, then the
// single that places it. Hint's button then reads "Place it" (or "Take it out").
export function hintWords(S, h) {
  if (!h) return '';
  if (h.wrong != null) return `This ${S.g[h.wrong]} doesn’t belong here.`;
  const last = h.before[h.before.length - 1];
  return last ? `${KIND_NAMES[last.kind]}. ${stepWords(last)} Then: ${singleWords(h.step)}` : `${KIND_NAMES[h.step.kind]}. ${singleWords(h.step)}`;
}

// What a hint shows on the board: the target square, the group that proves it (shaded),
// and the pattern squares of a harder step (ringed).
export function hintMarks(h) {
  if (!h) return null;
  if (h.wrong != null) return { target: h.wrong, shade: [], ring: [] };
  const last = h.before[h.before.length - 1], [i] = h.place;
  const shade = last ? (last.unit != null ? UNITS[last.unit] : []) : h.step.unit != null ? UNITS[h.step.unit] : PEERS[i];
  return { target: i, shade: [...shade], ring: last ? [...last.cells] : [] };
}

// Which puzzles are solved, with the best time: { easy: { n: seconds } }.
export const records = () => store.get('sudoku:solved', {});
export function nextUnsolved(level, done = records(), from = 1) {
  const mine = done[level] || {}, N = countOf(level);
  for (let n = from; n <= N; n++) if (mine[n] == null) return n;
  for (let n = 1; n < from; n++) if (mine[n] == null) return n;
  return clamp(from, 1, N);
}

const valid = S => S && LEVELS[S.level] && S.n >= 1 && S.n <= countOf(S.level) && Array.isArray(S.g) && S.g.length === 81 &&
  Array.isArray(S.notes) && S.notes.length === 81 && Array.isArray(S.hist) && Array.isArray(S.ruled);

// ---------- screen ----------

const NOTE_POS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export default class Sudoku {
  constructor(ctx) {
    this.ctx = ctx;
    this.shell = ctx.shell;
    this.stage = ctx.stage;
    this.level = LEVELS[store.get('opt:sudoku:level')] ? store.get('opt:sudoku:level') : 'easy';
    this.S = null;
    this.given = null;
    this.answer = null;
    this.sel = -1;
    this.held = 0;
    this.mode = 'pen';
    this.pending = null;
    this.marks = null;
    this.dead = false;

    this.wrap = el('div', { class: 'sd-wrap' });
    this.boardEl = el('div', { class: 'sd-board', role: 'grid', 'aria-label': 'Sudoku board' });
    this.cells = [...Array(81)].map((_, i) => el('button', { class: 'sd-cell', dataset: { i } }));
    this.cells.forEach((n, i) => n.style.setProperty('--d', (((i / 9) | 0) + (i % 9)) * 45));
    this.boardEl.append(...this.cells);
    this.padEl = el('div', { class: 'sd-pad' });
    this.keys = NOTE_POS.map(d => el('button', { class: 'sd-key', dataset: { d }, 'aria-pressed': 'false' }, el('span', { text: String(d) })));
    this.padEl.append(...this.keys);
    this.lowEl = el('div', { class: 'sd-low' });
    this.fillBtn = el('button', { class: 'sd-fill', text: 'Fill notes' });
    this.heldEl = el('p', { class: 'sd-say', 'aria-live': 'polite' });
    this.lowEl.append(this.heldEl, this.fillBtn);
    this.box = el('div', { class: 'sd-box' }, this.boardEl, this.padEl, this.lowEl);
    this.wrap.append(this.box);
    this.stage.append(this.wrap);

    this.boardEl.addEventListener('click', e => { const t = e.target.closest('.sd-cell'); if (t) this.tapCell(+t.dataset.i); });
    this.padEl.addEventListener('click', e => { const t = e.target.closest('.sd-key'); if (t) this.tapDigit(+t.dataset.d); });
    this.fillBtn.addEventListener('click', () => this.fill());

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.stage);
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  get rules() {
    return 'Goal: Fill the grid so every row, every column and every 3 × 3 box holds 1 to 9 once each.\nPlay: Tap a square, then a digit. Or, with no square picked, tap a digit to hold it and tap squares to place it. Tap a digit again to take it out.\nNotes: Switch to Notes to write small digits for what might go in a square. Fill notes writes every possible digit at once. Notes tidy themselves as you place digits.\nMistakes: Two of the same digit in a row, column or box turn red. A wrong digit that breaks no rule isn’t shown, but Hint finds it.\n\nEvery puzzle has one answer and never needs a guess. Levels go by the hardest step a puzzle needs. Hint shows the next digit you can be sure of and says why. Tap Place it to put it in.';
  }

  tools() {
    return [
      { id: 'undo', label: 'Undo', onTap: () => this.undo() },
      { id: 'erase', label: 'Erase', onTap: () => this.eraseSel() },
      { id: 'mode', label: 'Write', seg: [{ value: 'pen', label: 'Digit' }, { value: 'notes', label: 'Note' }], value: this.mode, onChange: v => { this.mode = v; this.draw(); } },
      { id: 'hint', label: 'Hint', onTap: () => this.showHint() },
    ];
  }

  start() {
    this.shell.tools(this.tools());
    const saved = store.get('save:sudoku');
    if (valid(saved) && !saved.won) { this.S = saved; this.level = saved.level; this.open(); } else this.load(this.level, nextUnsolved(this.level));
  }

  destroy() {
    this.dead = true;
    clearInterval(this.ticker);
    this.ro.disconnect();
    this.pause();
    this.wrap.remove();
  }

  pause() { if (this.S && !this.S.won && this.S.counted) store.set('save:sudoku', this.S); }

  tick() {
    const S = this.S;
    if (!S || S.won || this.dead || document.hidden || !S.counted) return;
    S.time++;
    if (S.time % 10 === 0) this.pause();
  }

  load(level, n) {
    this.level = level;
    store.set('opt:sudoku:level', level);
    this.S = begin(level, clamp(n, 1, countOf(level)));
    store.del('save:sudoku');
    sound.play('deal');
    this.open();
  }

  open() {
    this.given = givenOf(this.S);
    this.answer = solve(this.given);
    this.sel = -1;
    this.held = 0;
    this.pending = null;
    this.marks = null;
    this.said = '';
    this.boardEl.classList.remove('won');
    this.fit();
    this.draw();
    this.tellProgress();
  }

  fit() {
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (W <= 0 || H <= 0) return;
    // the board is square; under it the keypad, then a row of three lines for what Hint says
    const side = Math.floor(clamp(Math.min(W - 20, (H - 140) / 1.2), 180, 640));
    this.box.style.setProperty('--side', side + 'px');
  }

  tellProgress() {
    const open = this.given.filter(v => !v).length;
    const right = this.S.g.filter((v, i) => v && !this.given[i] && v === this.answer[i]).length;
    sound.progress(open ? right / open : 1);
  }

  // ---- drawing ----

  draw() {
    const S = this.S, g = S.g, given = this.given;
    const clash = clashes(g);
    const focus = this.held || (this.sel >= 0 ? g[this.sel] : 0);
    const peers = this.sel >= 0 ? new Set(PEERS[this.sel]) : null;
    const M = this.marks, shade = M ? new Set(M.shade) : null, ring = M ? new Set(M.ring) : null;
    for (let i = 0; i < 81; i++) {
      const n = this.cells[i], v = g[i];
      const cls = ['sd-cell'];
      if (given[i]) cls.push('given');
      if (peers && peers.has(i)) cls.push('peer');
      if (focus && v === focus) cls.push('same');
      if (i === this.sel) cls.push('sel');
      if (shade && shade.has(i)) cls.push('shade');
      if (ring && ring.has(i)) cls.push('ring');
      if (M && M.target === i) cls.push('target');
      if (v && !given[i] && clash.has(i)) cls.push('bad');
      n.className = cls.join(' ');
      const label = `Row ${((i / 9) | 0) + 1}, column ${(i % 9) + 1}, ${v ? v + (given[i] ? ', given' : '') : 'empty'}`;
      n.setAttribute('aria-label', label);
      const ghost = M && M.target === i && M.digit && !v ? M.digit : 0;
      const shown = !v && M && M.notes && M.notes[i] != null ? M.notes[i] : S.notes[i];
      const key = ghost ? 'g' + ghost : v ? 'v' + v : 'n' + shown + ':' + focus;
      if (n.dataset.k === key) continue;
      n.dataset.k = key;
      if (ghost) n.innerHTML = `<span class="sd-ghost">${ghost}</span>`;
      else if (v) n.textContent = v;
      else if (shown) n.innerHTML = `<span class="sd-notes">${NOTE_POS.map(d => `<i${focus === d ? ' class="on"' : ''}>${shown & bit(d) ? d : ''}</i>`).join('')}</span>`;
      else n.textContent = '';
    }
    for (const k of this.keys) {
      const d = +k.dataset.d, left = 9 - g.filter(v => v === d).length;
      k.classList.toggle('done', left <= 0);
      k.classList.toggle('held', this.held === d);
      k.setAttribute('aria-pressed', String(this.held === d));
      k.classList.toggle('noting', this.mode === 'notes');
    }
    this.heldEl.textContent = this.said || (this.held ? `Holding ${this.held}. Tap squares to ${this.mode === 'notes' ? 'note' : 'place'} it. Tap ${this.held} again to let go.` : this.mode === 'notes' ? 'Note is on: digits go in small.' : '');
    this.heldEl.classList.toggle('hint', !!this.said);
    this.refresh();
  }

  refresh() {
    const S = this.S, empty = S.g.filter(v => !v).length;
    this.shell.status([['Level', LEVELS[S.level].name], ['Puzzle', fmtNum(S.n)], ['Left', empty]]);
    this.shell.tool('undo', { disabled: !S.hist.length || !!S.won });
    this.shell.tool('erase', { disabled: !!S.won || this.sel < 0 || !!this.given[this.sel] || (!S.g[this.sel] && !S.notes[this.sel]) });
    this.shell.tool('hint', { disabled: !!S.won, label: this.pending ? (this.pending.wrong != null ? 'Take out' : 'Place it') : 'Hint' });
    this.fillBtn.disabled = !!S.won;
  }

  // ---- input ----

  tapCell(i) {
    if (this.dead || this.S.won) return;
    this.clearHint();
    if (this.held && !this.given[i]) { this.sel = i; this.enter(i, this.held); return; }
    this.sel = this.sel === i ? -1 : i;
    this.draw();
  }

  tapDigit(d) {
    if (this.dead || this.S.won) return;
    const canPlace = this.sel >= 0 && !this.given[this.sel];
    if (this.held || !canPlace) {
      this.held = this.held === d ? 0 : d;
      if (this.held) this.sel = -1;
      this.clearHint();
      this.draw();
      return;
    }
    this.clearHint();
    this.enter(this.sel, d);
  }

  enter(i, d) {
    if (this.mode === 'notes') {
      if (note(this.S, this.given, i, d)) { this.counted(); sound.play('pencil', { d, on: !!(this.S.notes[i] & bit(d)), pan: panOf(i) }); this.pause(); }
      this.draw();
      return;
    }
    this.put(i, d);
  }

  counted() {
    const S = this.S;
    if (!S.counted) { S.counted = true; stats.played('sudoku-' + S.level); }
  }

  // Places a digit and plays it. The sound hears the digit, where it sits (pan), the rows,
  // columns and boxes it finishes (in that order: row, column, box), whether it clashes with a
  // digit the player can already see, and whether it is the ninth of its digit. A Score of
  // the game's own plays the digit's own note; others play the next note of their tune.
  put(i, d) {
    const S = this.S;
    const was = S.g[i];
    if (!place(S, this.given, i, d)) return;
    this.counted();
    this.pending = null;
    if (S.g[i]) {
      const done = completes(S.g, i);
      const units = done.length;
      const kinds = done.map(u => (u < 9 ? 'row' : u < 18 ? 'col' : 'box'));
      const clash = PEERS[i].some(j => S.g[j] === d);
      const nine = S.g.filter(v => v === d).length === 9 && !clashes(S.g).size;
      const o = { d, pan: panOf(i), kinds, clash };
      if (nine) o.nine = d; else if (units) o.units = units;
      sound.play('digit', o);
    } else if (was) sound.play('undo', { d: was, pan: panOf(i) });
    this.draw();
    this.tellProgress();
    if (solved(S, this.answer)) this.win(); else this.pause();
  }

  eraseSel() {
    if (this.dead || this.S.won || this.sel < 0) return;
    const i = this.sel, was = this.S.g[i];
    if (erase(this.S, this.given, i)) { sound.play('undo', was ? { d: was, pan: panOf(i) } : {}); this.clearHint(); this.draw(); this.tellProgress(); this.pause(); }
  }

  fill() {
    if (this.dead || this.S.won) return;
    if (fillNotes(this.S)) { this.counted(); sound.play('select', { fill: true }); this.clearHint(); this.draw(); this.pause(); }
    else this.shell.toast('Every possible digit is already noted.');
  }

  undo() {
    const S = this.S;
    if (this.dead || S.won || !S.hist.length) return;
    const now = S.hist[S.hist.length - 1].map(([i]) => [i, S.g[i]]);
    undo(S);
    this.clearHint();
    // the digit the undo takes back out, if the move undone placed one
    const out = now.find(([i, d]) => d && S.g[i] !== d);
    sound.play('undo', out ? { d: out[1], pan: panOf(out[0]) } : {});
    this.draw();
    this.tellProgress();
    this.pause();
  }

  // ---- hint: the first tap shows and explains, the second places (or takes out) ----

  clearHint() { this.pending = null; this.marks = null; this.said = ''; }

  showHint() {
    const S = this.S;
    if (this.dead || S.won) return;
    if (this.pending) {
      const h = this.pending;
      this.clearHint();
      if (h.wrong != null) { this.sel = h.wrong; this.eraseSel(); return; }
      this.sel = h.place[0];
      this.put(h.place[0], h.place[1]);
      return;
    }
    const h = hintFor(S, this.answer);
    if (!h) return;
    S.hints = (S.hints || 0) + 1;
    if (h.ruled && h.ruled.length) {
      // what the harder steps ruled out stays ruled out, and comes off any notes too
      const seen = new Set(S.ruled.map(([i, d]) => i * 10 + d));
      for (const r of h.ruled) if (!seen.has(r[0] * 10 + r[1])) S.ruled.push(r);
      const touched = h.ruled.filter(([i, d]) => S.notes[i] & bit(d));
      if (touched.length) {
        record(S, touched.map(([i]) => i));
        for (const [i, d] of touched) S.notes[i] &= ~bit(d);
      }
    }
    this.pending = h;
    this.marks = { ...hintMarks(h), digit: h.place ? h.place[1] : 0, notes: this.patternNotes(h) };
    this.sel = this.marks.target;
    this.held = 0;
    this.said = hintWords(S, h);
    sound.play('select', { hint: true });
    this.draw();
    this.pause();
  }

  // The notes a harder step reads, shown in its ringed squares for as long as the hint is
  // up: what can go there once the steps before it have ruled digits out.
  patternNotes(h) {
    const S = this.S, last = h.before && h.before[h.before.length - 1];
    if (!last) return {};
    const own = new Set((last.elim || []).map(([i, d]) => i * 10 + d)), c = candidates(S.g);
    for (const [i, d] of S.ruled) if (!own.has(i * 10 + d)) c[i] &= ~bit(d);
    return Object.fromEntries(last.cells.filter(i => !S.g[i]).map(i => [i, c[i]]));
  }

  // ---- the end ----

  win() {
    const S = this.S, done = records();
    S.won = true;
    this.sel = -1;
    this.held = 0;
    store.del('save:sudoku');
    const mine = done[S.level] || (done[S.level] = {});
    const old = mine[S.n];
    if (old == null || S.time < old) mine[S.n] = S.time;
    store.set('sudoku:solved', done);
    const rec = stats.won('sudoku-' + S.level, { time: S.time });
    this.draw();
    this.boardEl.classList.add('won');
    sound.play('win', { delay: 0.2 });
    const next = nextUnsolved(S.level, done, S.n);
    const solvedHere = Object.keys(mine).length, N = countOf(S.level);
    setTimeout(() => {
      if (this.dead || this.S !== S) return;
      this.shell.dialog({
        title: 'Solved!',
        center: true,
        rows: [
          ['Level', LEVELS[S.level].name],
          ['Puzzle', fmtNum(S.n)],
          ['Time', fmtTime(S.time) + (rec.newBestTime ? ' · New best!' : '')],
          ['Hints', fmtNum(S.hints || 0)],
          [`${LEVELS[S.level].name} solved`, `${fmtNum(solvedHere)} of ${fmtNum(N)}`],
        ],
        actions: [
          { label: 'Close' },
          ...(solvedHere < N ? [{ label: 'Next puzzle', primary: true, onTap: () => this.load(S.level, next) }] : []),
        ],
      });
    }, 900);
  }

  // A puzzle is under way once a digit or note is written; leaving it counts as a loss.
  underway() { const S = this.S; return !!(S && S.counted && !S.won); }

  goTo(level, n) {
    const go = () => { if (this.underway()) stats.lost('sudoku-' + this.S.level); this.load(level, n); };
    if (!this.underway()) { go(); return; }
    this.shell.dialog({
      title: `Start ${LEVELS[level].name} puzzle ${fmtNum(n)}?`,
      text: 'This puzzle will count as not solved.',
      center: true,
      actions: [{ label: 'Keep playing' }, { label: 'Start it', primary: true, onTap: go }],
    });
  }

  restart() {
    const S = this.S;
    if (!S || S.won || !S.hist.length) return;
    this.shell.dialog({
      title: 'Clear this puzzle?',
      text: 'Your digits and notes come off. The clock keeps going.',
      center: true,
      actions: [{ label: 'Keep playing' }, {
        label: 'Clear', primary: true, onTap: () => {
          S.g = this.given.slice(); S.notes = new Array(81).fill(0); S.hist = [];
          this.clearHint(); sound.play('gather'); this.draw(); this.tellProgress(); this.pause();
        },
      }],
    });
  }

  levelItems() {
    const done = records();
    return LEVEL_IDS.map(id => ({
      label: LEVELS[id].name, group: 'Level',
      hint: `${fmtNum(Object.keys(done[id] || {}).length)} of ${fmtNum(countOf(id))} solved`,
      checked: id === this.S.level,
      onTap: () => { if (id !== this.S.level) this.goTo(id, nextUnsolved(id, done)); },
    }));
  }

  chooseNumber() {
    const S = this.S, N = countOf(S.level), done = records()[S.level] || {};
    let close = null;
    const jump = n => { close(); this.goTo(S.level, n); };
    const first = nextUnsolved(S.level);
    close = this.shell.dialog({
      title: `${LEVELS[S.level].name} puzzles`,
      text: `You’re on puzzle ${fmtNum(S.n)} of ${fmtNum(N)}, and you’ve solved ${fmtNum(Object.keys(done).length)}. Pick any puzzle by number.`,
      center: true,
      buttons: [
        ...(S.n > 1 ? [{ label: `Previous: ${fmtNum(S.n - 1)}`, onTap: () => jump(S.n - 1) }] : []),
        ...(S.n < N ? [{ label: `Next: ${fmtNum(S.n + 1)}`, onTap: () => jump(S.n + 1) }] : []),
        ...(done[first] == null && first !== S.n ? [{ label: `First unsolved: ${fmtNum(first)}`, onTap: () => jump(first) }] : []),
      ],
      keypad: { max: N, placeholder: 'Puzzle number' },
      actions: [
        { label: 'Close' },
        {
          label: 'Go', primary: true, onTap: typed => {
            const n = parseInt(typed, 10);
            if (!(n >= 1 && n <= N)) { this.shell.toast(`Pick a number from 1 to ${fmtNum(N)}`); return false; }
            this.goTo(S.level, n);
            return true;
          },
        },
      ],
    });
  }

  menu() {
    return [
      ...this.levelItems(),
      { label: 'Pick a puzzle by number', onTap: () => this.chooseNumber() },
      { label: 'Clear this puzzle', onTap: () => this.restart() },
      { label: 'Statistics', onTap: () => this.showStats() },
      { label: 'How to play', onTap: () => this.shell.howto('sudoku', 'Sudoku', this.rules) },
      { label: 'Strategy', hint: guideHint('sudoku'), onTap: () => this.shell.guide('sudoku') },
    ];
  }

  showStats() {
    const done = records();
    this.shell.dialog({
      title: 'Statistics',
      groups: LEVEL_IDS.map(id => {
        const s = stats.get('sudoku-' + id);
        return {
          name: LEVELS[id].name,
          rows: [
            ['Solved', `${fmtNum(Object.keys(done[id] || {}).length)} of ${fmtNum(countOf(id))}`],
            ['Best time', s.bestTime == null ? '–' : fmtTime(s.bestTime)],
            ['Most solved in a row', fmtNum(s.bestStreak)],
          ],
        };
      }),
      actions: [{ label: 'Close', primary: true }],
    });
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (/^[1-9]$/.test(k)) { if (this.sel >= 0 && !this.given[this.sel]) { this.clearHint(); this.enter(this.sel, +k); } return; }
    if (k === 'backspace' || k === 'delete' || k === '0') { this.eraseSel(); return; }
    const mv = { arrowup: -9, arrowdown: 9, arrowleft: -1, arrowright: 1 }[k];
    if (mv) { e.preventDefault(); this.sel = this.sel < 0 ? 40 : (this.sel + mv + 81) % 81; this.draw(); return; }
    if ((k === 'z' && (e.ctrlKey || e.metaKey)) || k === 'u') { e.preventDefault(); this.undo(); }
    else if (k === 'n') { this.mode = this.mode === 'notes' ? 'pen' : 'notes'; this.shell.tool('mode', { value: this.mode }); this.draw(); }
    else if (k === 'h') this.showHint();
    else if (k === 'escape') { this.held = 0; this.sel = -1; this.draw(); }
  }
}

