// A light tick under the finger when a tap sets a piece down.
//
// What a web page can do on an iPhone is narrow. Safari has no navigator.vibrate. The one
// haptic it gives a page is the tick of a switch (<input type="checkbox" switch>, iOS 18 and
// later), and since iOS 26.5 that tick plays only when a real finger tap reaches the switch,
// directly or through its <label>. A click made by script no longer counts. So:
//
//   - The game area sits inside one <label> (display: contents, so layout is untouched) whose
//     control is a hidden switch. Any tap in the game area ends in a click that the label would
//     pass to the switch. That click is cancelled unless the tap just set a piece down.
//   - "Set a piece down" is read from the sounds a game plays while a tap is being handled:
//     FELT lists, game by game, which sounds are worth feeling. Nothing else in a game changes.
//   - A <button> swallows the click before the label sees it, so the few pieces that are
//     buttons get a clear label of their own laid over them (COVERED).
//
// What follows from that, and cannot be worked around from a web page:
//   - one strength, one length, no patterns;
//   - the tick comes as the finger lifts, because that is when the click happens;
//   - a drag, a swipe or a tilt never ends in a click, so it is never felt;
//   - nothing can tick on its own later (a marble meeting a wall, the other side's move).
// Those need an App Store build, where the full set of haptics is open to an app.
//
// On Android, navigator.vibrate works and is used directly, at the moment of the move.
import { store } from './store.js';

const KEY = 'opt:haptics';

// Which of a game's sounds are felt. Decided game by game: a tick means "that tap set
// something down", so picking a piece up, a move that is not allowed, hints and undo stay
// still, and the absence of a tick tells the player something too.
export const FELT = {
  klondike: ['card', 'home', 'flip', 'draw', 'gather', 'water'],      // water: a tap on the pond (Jack, 2026-12-09, 7a)
  freecell: ['card', 'home'],
  golf: ['chain', 'draw'],
  pyramid: ['pair', 'single', 'draw', 'gather'],
  mines: ['dig', 'clear', 'boom', 'flag', 'unflag'],
  mahjong: ['match'],
  pipes: ['lay'],
  blocks: ['turn'],
  bubbles: ['shoot'],
  tictactoe: ['mark'],
  catmouse: ['push', 'pen'],
  dominoes: ['domino', 'draw'],
  checkers: ['step', 'jump', 'crown'],
  chess: ['chess'],
  go: ['stone'],
  backgammon: ['move', 'bear'],
  liarsdice: ['deal', 'draw'],
  // Orrery: only the launch. It is the one move that ends in a finger lifting; a flipper's
  // tick would come when it drops, which is the wrong moment.
  pinball: ['plunge'],
  // Swiped, dragged or tilted, so a web page cannot tick for them:
  // 2048, Sliding blocks, Walls, Slalom, Labyrinth, Marble run, Powder, Escape.
};

// Pieces that are buttons, which need a label of their own.
export const COVERED = {
  tictactoe: '.ttt-cell',
  dominoes: '.dm-h, .dm-yard',
  backgammon: '.bg-tray',
  liarsdice: '.ld-act',
};

const SOON = 90;      // ms: a sound this soon after a touch event belongs to that touch
const LINGER = 1500;  // ms: how long a tick may wait for the finger to lift
const EDGE = 20;      // px: touches this near a side edge keep their old handling

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

let kind = null;          // 'switch' (iPhone), 'buzz' (navigator.vibrate) or '' (nothing)
let root = null;          // the label around the game area
let game = '';
let touchedAt = -1e9;     // the last pointer or click event
let armedAt = -1e9;       // a tick is owed to the tap in hand
let down = false;
let watcher = null;
let count = 0;            // ticks let through, for the checks

function detect() {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return '';
  const forced = store.get('dev:haptics');
  if (forced === 'switch' || forced === 'buzz' || forced === 'none') return forced === 'none' ? '' : forced;
  const ua = navigator.userAgent || '';
  // An iPad has no Taptic Engine, and a Mac's Safari knows the switch but has nothing to tick.
  if (/iPhone|iPod/.test(ua) && typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype) return 'switch';
  if (typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0) return 'buzz';
  return '';
}
const mode = () => (kind == null ? (kind = detect()) : kind);

const isOn = () => store.get(KEY, true) !== false;
const live = () => mode() !== '' && isOn();

function makeSwitch() {
  const s = document.createElement('input');
  s.type = 'checkbox';
  s.setAttribute('switch', '');
  s.setAttribute('aria-hidden', 'true');
  s.className = 'hx-switch';
  // The label's click arrives here a second time. It stops here, so a game hears one click.
  s.addEventListener('click', e => { e.stopPropagation(); count++; });
  return s;
}

function arm() {
  if (!live()) return;
  if (mode() === 'buzz') { try { navigator.vibrate(10); } catch { /* not allowed just now */ } count++; return; }
  armedAt = now();
}

// Would this click reach a label of ours, and through it the switch?
function forwards(t) {
  if (!(t instanceof Element)) return false;
  const stop = t.closest('button, a[href], input, select, textarea, summary, label');
  return !!stop && (stop === root || stop.classList.contains('hx-cover'));
}

function onClick(e) {
  if (e.target instanceof Element && e.target.classList.contains('hx-switch')) return;
  const owed = live() && now() - armedAt < LINGER;
  armedAt = -1e9;
  if (!owed && forwards(e.target)) e.preventDefault();
}

function cover(b) {
  if (b.querySelector(':scope > .hx-cover')) return;
  const l = document.createElement('label');
  l.className = 'hx-cover';
  l.append(makeSwitch());
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.append(l);
}
function coverAll() {
  const sel = COVERED[game];
  if (sel && root) root.querySelectorAll(sel).forEach(cover);
}
function watch() {
  if (watcher) { watcher.disconnect(); watcher = null; }
  if (!root || !COVERED[game] || !isOn()) return;
  // Games redraw their buttons, so the covers are put back whenever the game area changes.
  watcher = new MutationObserver(coverAll);
  watcher.observe(root, { childList: true, subtree: true });
  coverAll();
}

export const haptics = {
  // Is there anything to feel on this device? The setting is offered only if so.
  get available() { return mode() !== ''; },
  get on() { return isOn(); },
  setOn(v) {
    store.set(KEY, !!v);
    if (root) { root.classList.toggle('hx-live', live()); watch(); }
  },

  // Called once the page is built. Wraps the game area on an iPhone; elsewhere it only listens.
  start(stage) {
    if (root || mode() === '' || !stage) return;
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      window.addEventListener(type, e => {
        touchedAt = now();
        if (type === 'pointerdown') { down = true; armedAt = -1e9; } else if (type !== 'click') down = false;
      }, { capture: true, passive: true });
    }
    if (mode() !== 'switch') return;
    root = document.createElement('label');
    root.className = 'hx-root';
    stage.before(root);
    root.append(makeSwitch(), stage);
    root.addEventListener('click', onClick);
    root.classList.toggle('hx-live', live());
  },

  setGame(id) { game = id || ''; watch(); },

  // sound.play reports every game sound here, heard or not.
  heard(name) {
    if (!live()) return;
    const list = FELT[game];
    if (list && list.includes(name) && now() - touchedAt < SOON) arm();
  },

  // For a move that is not made inside a touch event, such as a long press: felt if a
  // finger is on the glass or has only just left it.
  tick() { if (down || now() - touchedAt < SOON) arm(); },

  // For a game's touchstart listener that stops the browser's own handling. A stopped
  // touch never becomes a click, and the tick needs the click, so on an iPhone with ticks
  // on only touches at the side edges (where a drag could be read as "go back") are stopped.
  hold(e) {
    if (mode() === 'switch' && isOn()) {
      const t = e.touches && e.touches[0];
      if (t && t.clientX > EDGE && t.clientX < window.innerWidth - EDGE) return;
    }
    e.preventDefault();
  },

  // Lets a button outside the game area tick when tapped (the setting's own row). Call it
  // after the button's own click listener is added, and call tick() from that listener.
  cover(b) { if (mode() === 'switch') { cover(b); b.addEventListener('click', onClick); } },

  get count() { return count; },
};
