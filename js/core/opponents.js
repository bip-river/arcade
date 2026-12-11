// Shared parts for the games in the Board and table family: games played against the
// computer or against a friend on the same phone. Each game keeps its own rules, board
// and computer player; this module holds what they would otherwise each write again.
//
// ---------------------------------------------------------------------------------
// HOW A GAME USES THIS
//
// 1. The launcher. In js/games/registry.js add the game to GAMES and put its id in the
//    'board' family's `games` list in SECTIONS:
//
//      { id: 'checkers', name: 'Checkers', blurb: 'Computer or a friend',
//        load: () => import('./checkers.js'), note: () => vsNote('checkers'), emblem: svg(...) }
//
//    The launcher shows it under the "Board and table" heading. `vsNote(id)` (exported
//    by the registry) says "Won 12" once the player has beaten the computer.
//
// 2. Who is playing. A setup is a plain object, saved per game:
//
//      { mode: 'computer' | 'friend', level: 'easy' | 'medium' | 'hard', ...the game's own }
//
//      const setup = loadSetup('checkers', { first: 'you' });     // defaults for own options
//      askSetup({                                                 // the "New game" sheet
//        id: 'checkers', setup,
//        options: [{ key: 'first', label: 'First move', when: s => s.mode === 'computer',
//                    choices: [['you', 'You'], ['computer', 'Computer']] }],
//        onStart: s => this.newGame(s),      // s is saved already
//      });
//      isNew('checkers')      // true until the player has started a first game: show the sheet then
//      setupLabel(setup)      // "Computer, Medium" or "A friend", for a menu hint
//
// 3. Seats and turns.
//
//      const seats = makeSeats(setup, { names: ['Black', 'White'], human: 0 });
//      // => [{ index, kind: 'human' | 'computer', name, level }]   (name is "You" /
//      //    "Computer" against the computer, and the names given with a friend)
//      const turns = new Turns(seats, { first: 0, onTurn: seat => this.refresh() });
//      turns.seat, turns.index, turns.isHuman, turns.thinking
//      turns.next()           // pass the turn on (or turns.set(i))
//      turns.think(() => bestMove(state, turns.seat.level), move => this.play(move));
//      //    runs the computer's move after a short pause, so it never answers instantly;
//      //    the function may return a promise. Nothing is played if the turn has changed
//      //    or turns.stop() was called meanwhile. Call turns.stop() in destroy().
//      turnText(seat)         // "Your turn" / "Computer’s turn" / "Black’s turn"
//
// 4. Handing the phone over. Only games with something to hide need it (dominoes in
//    hand, dice under a cup). It covers the whole screen until the next player taps:
//
//      await handOff({ to: seat.name });          // "Pass the phone to Player 2" [Ready]
//
// 5. The end of a game.
//
//      const end = outcome(seats, winnerIndexOrNull);   // null is a tie
//      // => { result: 'won' | 'lost' | 'tied', title: 'You won!' | 'Computer won' |
//      //      'Black won!' | 'Tie game' }
//      const r = record('checkers', setup, end.result); // counts it; r.stats, r.newBestStreak
//      showStats(shell, 'checkers', { names: ['Black', 'White'], ties: false });
//      // or statsGroups(id, opts) for the rows, to add to a dialog of the game's own
//
//    Against the computer, wins, losses and ties are kept per level under the stats keys
//    `<id>-easy`, `<id>-medium`, `<id>-hard`. With a friend they are kept under
//    `<id>-friend`, from the first seat's side (won = seat 0 won). All of it is in the
//    backup file like any other statistic.
//
// With a friend, a board that has two sides (Checkers, Chess) turns round after each
// move, for a phone passed hand to hand: Jack's choice for Checkers (2026-12-08), and the
// default for such boards. A game where that makes no sense decides for itself.
//
// Rules decided for every game here (2026-12-06): the computer runs on the phone with no
// network; Easy / Medium / Hard for every computer player, never adjusting by itself;
// two people share one phone, never two phones.
// ---------------------------------------------------------------------------------
//
// Nothing here touches the DOM at import time, so the rule parts can be tested in Node.

import { el, fmtNum } from './util.js';
import { store, stats } from './store.js';

export const LEVELS = ['easy', 'medium', 'hard'];
export const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const MODES = ['computer', 'friend'];
export const MODE_NAMES = { computer: 'Computer', friend: 'A friend' };

// ---------- setup ----------

const setupKey = id => `opt:${id}:setup`;

// The saved setup for a game, with anything missing or no longer valid put right.
// `own` holds the defaults for the game's own options.
export function loadSetup(id, own = {}) {
  const saved = store.get(setupKey(id), null);
  const s = { mode: 'computer', level: 'medium', ...own, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!MODES.includes(s.mode)) s.mode = 'computer';
  if (!LEVELS.includes(s.level)) s.level = 'medium';
  return s;
}
export function saveSetup(id, setup) { store.set(setupKey(id), setup); }
export const isNew = id => store.get(setupKey(id), null) == null;
export const setupLabel = setup => (setup.mode === 'computer' ? `Computer, ${LEVEL_NAMES[setup.level]}` : MODE_NAMES.friend);

// The "New game" sheet: against whom, how strong, and the game's own choices.
//   id       the game, so the choices are saved for it
//   setup    the setup to start from (it is not changed; onStart gets a copy)
//   options  [{ key, label, choices: [[value, label], ...], when: setup => boolean }]
//   modes    leave one out for a game that has only one way to play
//   onStart  called with the chosen setup when Start is tapped
// Returns a function that closes the sheet.
export function askSetup({ id, setup, options = [], modes = MODES, title = 'New game', start = 'Start', onStart }) {
  const s = { ...setup };
  if (!modes.includes(s.mode)) s.mode = modes[0];
  const scrim = el('div', { class: 'scrim' });
  const box = el('div', { class: 'sheet opp-setup', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const close = () => { if (scrim.parentNode) scrim.remove(); };
  scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
  box.append(el('h2', { class: 'sheet-title', text: title }));

  const rows = [];
  const row = (key, label, choices, when) => {
    const group = el('div', { class: 'sheet-seg opp-seg', role: 'group', 'aria-label': label });
    for (const [value, text] of choices) {
      const b = el('button', { type: 'button', text });
      b.dataset.value = value;
      b.addEventListener('click', () => { s[key] = value; redraw(); });
      group.append(b);
    }
    const wrap = el('div', { class: 'opp-row' }, el('p', { class: 'opp-label', text: label }), group);
    rows.push({ key, wrap, group, when, choices });
    box.append(wrap);
  };
  const redraw = () => {
    for (const r of rows) {
      r.wrap.hidden = !!(r.when && !r.when(s));
      if (!r.choices.some(([v]) => v === s[r.key])) s[r.key] = r.choices[0][0];
      for (const b of r.group.children) b.setAttribute('aria-pressed', String(b.dataset.value === String(s[r.key])));
    }
  };
  if (modes.length > 1) row('mode', 'Play against', modes.map(m => [m, MODE_NAMES[m]]));
  if (modes.includes('computer')) row('level', 'Level', LEVELS.map(l => [l, LEVEL_NAMES[l]]), x => x.mode === 'computer');
  for (const o of options) row(o.key, o.label, o.choices, o.when);
  redraw();

  const go = el('button', { class: 'btn primary opp-start', type: 'button', text: start });
  go.addEventListener('click', () => {
    close();
    if (id) saveSetup(id, s);
    if (onStart) onStart({ ...s });
  });
  box.append(go);
  scrim.append(box);
  scrim.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } };
  document.getElementById('overlay').append(scrim);
  return close;
}

// ---------- seats and turns ----------

// Who sits where. Against the computer the person is "You" in seat `human` and every
// other seat is the computer at the chosen level; with a friend every seat is a person,
// called by `names` (the sides of the game, or "Player 1", "Player 2").
export function makeSeats(setup, { count = 2, human = 0, names = null } = {}) {
  const out = [];
  const rivals = count - 1;
  let n = 0;
  for (let i = 0; i < count; i++) {
    if (setup.mode === 'computer') {
      if (i === human) out.push({ index: i, kind: 'human', name: 'You', level: null });
      else { n++; out.push({ index: i, kind: 'computer', name: rivals > 1 ? `Computer ${n}` : 'Computer', level: setup.level }); }
    } else out.push({ index: i, kind: 'human', name: names && names[i] ? names[i] : `Player ${i + 1}`, level: null });
  }
  return out;
}

export const turnText = seat => (seat.name === 'You' ? 'Your turn' : `${seat.name}’s turn`);

// Whose turn it is, and the computer's moves played after a short pause.
export class Turns {
  constructor(seats, { first = 0, onTurn = null } = {}) {
    this.seats = seats;
    this.index = first;
    this.onTurn = onTurn;
    this.thinking = false;
    this.token = 0;
  }
  get seat() { return this.seats[this.index]; }
  get isHuman() { return this.seat.kind === 'human'; }
  get isComputer() { return this.seat.kind === 'computer'; }

  set(i) {
    this.token++;
    this.thinking = false;
    this.index = ((i % this.seats.length) + this.seats.length) % this.seats.length;
    if (this.onTurn) this.onTurn(this.seat);
    return this.seat;
  }
  next() { return this.set(this.index + 1); }

  // The computer's move. `choose` works it out (it may return a promise); `play` gets
  // the move once at least `pause` ms have passed. A turn that has moved on meanwhile,
  // or a stop(), drops the move. Resolves true when the move was played.
  async think(choose, play, { pause = 650 } = {}) {
    const token = ++this.token;
    this.thinking = true;
    const began = Date.now();
    let move;
    try { move = await choose(this.seat); } catch (err) {
      if (token === this.token) this.thinking = false;
      throw err;
    }
    const wait = pause - (Date.now() - began);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (token !== this.token) return false;
    this.thinking = false;
    play(move, this.seat);
    return true;
  }

  // Forget any move being worked out: on a new game, an undo, or leaving the game.
  stop() { this.token++; this.thinking = false; }
}

// ---------- handing the phone over ----------

// Covers the screen until the next player says they have the phone. Resolves when they
// tap (or the cover is closed some other way, such as Escape on a desktop).
export function handOff({ to, text = '', button = 'Ready' } = {}) {
  return new Promise(resolve => {
    const overlay = document.getElementById('overlay');
    const title = `Pass the phone to ${to}`;
    const cover = el('div', { class: 'scrim center opp-cover', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const go = el('button', { class: 'btn primary', type: 'button', text: button });
    cover.append(el('div', { class: 'opp-pass' },
      el('h2', { text: `Pass the phone to ${String(to).replace(/ /g, '\u00a0')}` }),
      text ? el('p', { text }) : null,
      go));
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      watch.disconnect();
      if (cover.parentNode) cover.remove();
      resolve();
    };
    const watch = new MutationObserver(() => { if (!cover.isConnected) finish(); });
    watch.observe(overlay, { childList: true });
    go.addEventListener('click', finish);
    cover.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); finish(); } };
    overlay.append(cover);
  });
}

// ---------- results and statistics ----------

export const statsKey = (id, setup) => (setup.mode === 'computer' ? `${id}-${setup.level}` : `${id}-friend`);

// How a finished game went. `winner` is a seat index, or null for a tie. Against the
// computer the result is the person's; with a friend it is the first seat's.
export function outcome(seats, winner) {
  if (winner == null) return { result: 'tied', title: 'Tie game' };
  const w = seats[winner];
  const me = seats.find(s => s.kind === 'human' && s.name === 'You');
  if (me) return me.index === winner ? { result: 'won', title: 'You won!' } : { result: 'lost', title: `${w.name} won` };
  return { result: winner === 0 ? 'won' : 'lost', title: `${w.name} won!` };
}

// Counts a finished game. `result` is 'won', 'lost' or 'tied' (see outcome).
// Returns { stats, newBestStreak }.
export function record(id, setup, result) {
  const key = statsKey(id, setup);
  const s = { lost: 0, tied: 0, ...stats.get(key) };
  s.played++;
  let newBestStreak = false;
  if (result === 'won') {
    s.won++; s.streak++;
    if (s.streak > s.bestStreak) { s.bestStreak = s.streak; newBestStreak = s.streak > 1; }
  } else {
    if (result === 'lost') s.lost++; else s.tied++;
    s.streak = 0;
  }
  stats.put(key, s);
  return { stats: s, newBestStreak };
}

export const vsStats = key => ({ lost: 0, tied: 0, ...stats.get(key) });

// Games won against the computer, over all three levels: for the launcher card.
export const winsVsComputer = id => LEVELS.reduce((n, l) => n + stats.get(`${id}-${l}`).won, 0);

// The statistics as groups of rows for shell.dialog({ groups }).
//   names  the two sides, for the "With a friend" rows
//   ties   false for a game that cannot be tied
//   modes  leave one out for a game with only one way to play
export function statsGroups(id, { names = ['Player 1', 'Player 2'], ties = true, modes = MODES } = {}) {
  const groups = [];
  if (modes.includes('computer')) {
    for (const l of LEVELS) {
      const s = vsStats(`${id}-${l}`);
      groups.push({ name: `Computer, ${LEVEL_NAMES[l]}`, rows: [
        ['Won', fmtNum(s.won)], ['Lost', fmtNum(s.lost)],
        ...(ties ? [['Tied', fmtNum(s.tied)]] : []),
        ['Best streak', fmtNum(s.bestStreak)],
      ] });
    }
  }
  if (modes.includes('friend')) {
    const s = vsStats(`${id}-friend`);
    groups.push({ name: 'With a friend', rows: [
      [`${names[0]} won`, fmtNum(s.won)], [`${names[1]} won`, fmtNum(s.lost)],
      ...(ties ? [['Tied', fmtNum(s.tied)]] : []),
    ] });
  }
  return groups;
}

export function showStats(shell, id, opts = {}) {
  return shell.dialog({ title: 'Statistics', groups: statsGroups(id, opts), actions: [{ label: 'Close', primary: true }] });
}
