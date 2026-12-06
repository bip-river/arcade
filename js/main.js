// App shell: the launcher, the game screen chrome, and the small set of
// controls every game shares (status line, toolbar, sheets, dialogs, toasts).

import { GAMES, UPCOMING, LAST } from './games/registry.js';
import { el } from './core/util.js';
import { store } from './core/store.js';
import { sound, LEVEL_NAMES, VOICES, CATALOG } from './core/sound.js';

export const VERSION = '0.3.0';

const $ = id => document.getElementById(id);
const home = $('home'), play = $('play'), hand = $('hand'), overlay = $('overlay');
const statusEl = $('status'), toolsEl = $('tools'), stage = $('stage');

let current = null;      // { def, game }
let loadToken = 0;
let toastTimer = 0;
let dealtOnce = false;
const toolMap = new Map();

// ---------- overlays ----------

function closeNode(node) { if (node && node.parentNode) node.remove(); }

const BACKSPACE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z M12 9.5l5 5M17 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function closeOverlays() { overlay.replaceChildren(); }
function topOverlay() { return overlay.lastElementChild; }

function scrim(center, dismissable = true) {
  const s = el('div', { class: 'scrim' + (center ? ' center' : '') });
  if (dismissable) s.addEventListener('click', e => { if (e.target === s) closeNode(s); });
  overlay.append(s);
  return s;
}

function sheet({ title, items }) {
  const s = scrim(false);
  const box = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Options' });
  if (title) box.append(el('h2', { class: 'sheet-title', text: title }));
  for (const it of items) {
    const b = el('button', {
      class: 'sheet-item', type: 'button',
      role: it.checked != null ? 'menuitemradio' : 'menuitem',
      'aria-checked': it.checked != null ? String(!!it.checked) : null,
    }, el('span', { text: it.label }), el('span', { class: 'hint', text: it.hint || '' }));
    b.addEventListener('click', () => { closeNode(s); if (it.onTap) it.onTap(); });
    box.append(b);
  }
  s.append(box);
  return () => closeNode(s);
}

function dialog(opts) {
  const s = scrim(true, opts.dismissable !== false);
  const box = el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title });
  box.append(el('h2', { text: opts.title }));
  if (opts.text) box.append(el('p', { class: opts.center ? 'c' : '', text: opts.text }));
  const addRows = rows => {
    const dl = el('dl');
    for (const [k, v] of rows) dl.append(el('dt', { text: k }), el('dd', { text: String(v) }));
    box.append(dl);
  };
  if (opts.rows && opts.rows.length) addRows(opts.rows);
  for (const g of opts.groups || []) { box.append(el('h3', { text: g.name })); addRows(g.rows); }
  if (opts.fine) box.append(el('p', { class: 'fine', text: opts.fine }));
  // A list of buttons that act without closing the dialog.
  if (opts.buttons) {
    const list = el('div', { class: 'pick-list' });
    for (const b of opts.buttons) {
      const node = el('button', { class: 'pick', type: 'button', text: b.label });
      node.addEventListener('click', () => b.onTap());
      list.append(node);
    }
    box.append(list);
  }
  // A number is typed on our own keypad rather than the phone's keyboard: on an
  // installed iOS app the system keyboard can leave the page mis-sized afterwards.
  let typed = '';
  let press = null;
  if (opts.keypad) {
    const digits = String(opts.keypad.max).length;
    const shown = el('div', { class: 'keypad-value empty', 'aria-live': 'polite', text: opts.keypad.placeholder || '' });
    press = k => {
      if (k === 'del') typed = typed.slice(0, -1);
      else if (typed.length < digits) typed = (typed + k).replace(/^0+/, '');
      shown.textContent = typed || opts.keypad.placeholder || '';
      shown.classList.toggle('empty', !typed);
    };
    const pad = el('div', { class: 'keypad' });
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0']) {
      const b = k === 'del'
        ? el('button', { class: 'key', type: 'button', 'aria-label': 'Delete', html: BACKSPACE })
        : el('button', { class: 'key', type: 'button', text: k });
      b.addEventListener('click', () => press(k));
      pad.append(b);
    }
    box.append(shown, pad);
  }
  const row = el('div', { class: 'dialog-actions' });
  let primary = null;
  for (const a of opts.actions || [{ label: 'Close', primary: true }]) {
    const b = el('button', { class: 'btn' + (a.primary ? ' primary' : ''), type: 'button', text: a.label });
    b.addEventListener('click', () => {
      const keep = a.onTap ? a.onTap(opts.keypad ? typed : undefined) : undefined;
      if (keep !== false) closeNode(s);
    });
    if (a.primary) primary = b;
    row.append(b);
  }
  box.append(row);
  s.append(box);
  // Keys for a desktop keyboard while this dialog is on top.
  s.onKey = e => {
    if (e.key === 'Enter' && primary) { e.preventDefault(); primary.click(); }
    else if (press && /^[0-9]$/.test(e.key)) press(e.key);
    else if (press && e.key === 'Backspace') press('del');
  };
  return () => closeNode(s);
}

function toast(text) {
  clearTimeout(toastTimer);
  document.querySelectorAll('.toast').forEach(n => n.remove());
  const t = el('div', { class: 'toast', role: 'status', text });
  document.body.append(t);
  toastTimer = setTimeout(() => t.remove(), 2200);
}

// ---------- status line and toolbar ----------

function setStatus(items) {
  if (statusEl.children.length !== items.length) {
    statusEl.replaceChildren(...items.map(() => el('span', {}, document.createTextNode(''), el('b'))));
  }
  items.forEach(([k, v], i) => {
    const span = statusEl.children[i], text = String(v);
    if (span.firstChild.nodeValue !== k) span.firstChild.nodeValue = k;
    if (span.lastChild.textContent !== text) span.lastChild.textContent = text;
  });
}

function setTools(defs) {
  toolsEl.replaceChildren();
  toolMap.clear();
  for (const d of defs) {
    let node;
    if (d.seg) {
      node = el('div', { class: 'seg', role: 'group', 'aria-label': d.label });
      for (const o of d.seg) {
        const b = el('button', { type: 'button', text: o.label, 'aria-pressed': String(o.value === d.value) });
        b.dataset.value = o.value;
        b.addEventListener('click', () => { patchTool(d.id, { value: o.value }); d.onChange(o.value); });
        node.append(b);
      }
    } else {
      node = el('button', { class: 'tool' + (d.primary ? ' primary' : ''), type: 'button' },
        el('span', { class: 'tool-face', html: d.face || '' }), el('span', { class: 'lbl', text: d.label }));
      node.firstChild.hidden = !d.face;
      node.addEventListener('click', () => d.onTap());
    }
    node.hidden = !!d.hidden;
    if (d.disabled) node.disabled = true;
    toolMap.set(d.id, node);
    toolsEl.append(node);
  }
}

function patchTool(id, patch) {
  const node = toolMap.get(id);
  if (!node) return;
  if ('hidden' in patch) node.hidden = !!patch.hidden;
  if ('disabled' in patch) node.disabled = !!patch.disabled;
  if ('label' in patch) node.querySelector('.lbl').textContent = patch.label;
  if ('face' in patch && node._face !== patch.face) { node._face = patch.face; const f = node.querySelector('.tool-face'); f.innerHTML = patch.face || ''; f.hidden = !patch.face; }
  if ('value' in patch) for (const b of node.children) b.setAttribute('aria-pressed', String(b.dataset.value === patch.value));
}

// Installed to the home screen there is no browser Back button, and iOS treats an
// edge swipe as "back". So the installed app keeps a single history entry, and
// remembers which game was open so a relaunch returns to it.
const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

function go(id) {
  const hash = '#/' + (id || '');
  if (standalone) location.replace(hash); else location.hash = hash;
}

const shell = {
  status: setStatus,
  tools: setTools,
  tool: patchTool,
  sheet, dialog, toast,
  home: () => go(''),
};

// ---------- launcher ----------

function soundLabel() { return `Sound: ${LEVEL_NAMES[sound.level]}`; }

// Sound settings: how loud, which instrument plays the notes, and a way to hear each sound.
function soundSheet() {
  const set = fn => () => {
    fn();
    sound.unlock();
    sound.play('single');
    $('btn-sound').textContent = soundLabel();
  };
  sheet({
    title: 'Sound',
    items: [
      ...Object.keys(LEVEL_NAMES).map(k => ({ label: LEVEL_NAMES[k], hint: k === 'quiet' ? 'Softer' : '', checked: sound.level === k, onTap: set(() => sound.setLevel(k)) })),
      ...Object.keys(VOICES).map(k => ({ label: `${VOICES[k].name} notes`, hint: k === 'warm' ? 'Fuller' : 'Purer, longer ring', checked: sound.voice === k, onTap: set(() => sound.setVoice(k)) })),
      { label: 'Listen to each sound', onTap: listen },
    ],
  });
}

function listen() {
  dialog({
    title: 'Listen',
    text: 'Tap a name to hear it. Tell me which ones to change.',
    center: true,
    buttons: CATALOG.map(([label, name, kind]) => ({ label, onTap: () => { sound.unlock(); sound.demo(name, kind); } })),
    actions: [{ label: 'Done', primary: true }],
  });
}

// What this copy of the app can see about the device: for sorting out display problems.
function about() {
  const probe = el('div', { style: 'position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' });
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const edges = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(v => Math.round(parseFloat(v) || 0)).join(' / ');
  probe.remove();
  const d = document.documentElement, vv = window.visualViewport, box = $('app').getBoundingClientRect();
  const size = (w, h) => `${Math.round(w)} × ${Math.round(h)}`;
  dialog({
    title: 'About this copy',
    rows: [
      ['Version', VERSION],
      ['On the Home Screen', standalone ? 'Yes' : 'No'],
      ['Offline copy', navigator.serviceWorker && navigator.serviceWorker.controller ? 'Ready' : 'Not yet'],
      ['Sound', `${LEVEL_NAMES[sound.level]} (${sound.state})`],
      ['Window', size(window.innerWidth, window.innerHeight)],
      ['Page', size(d.clientWidth, d.clientHeight)],
      ['App area', size(box.width, box.height)],
      ['Visible area', vv ? size(vv.width, vv.height) : '–'],
      ['Screen', size(screen.width, screen.height)],
      ['Edges T / R / B / L', edges],
      ['Pixel ratio', window.devicePixelRatio || 1],
    ],
    fine: navigator.userAgent,
    actions: [{ label: 'Close', primary: true }],
  });
}

function renderHome() {
  hand.replaceChildren(...GAMES.map((g, i) => {
    let note = null;
    try { note = g.note ? g.note() : null; } catch { note = null; }
    const a = el('a', { class: 'game-card', href: '#/' + g.id, style: `--i:${i}`, draggable: 'false', html: g.emblem },
      el('span', {}, el('span', { class: 'game-name', text: g.name }), el('span', { class: 'game-note', text: note || g.blurb })));
    a.addEventListener('click', e => { e.preventDefault(); go(g.id); });
    return a;
  }));
  if (!dealtOnce) {
    dealtOnce = true;
    hand.classList.add('dealing');
    setTimeout(() => hand.classList.remove('dealing'), 1200);
  }
}

function setupHome() {
  $('deck-list').textContent = `${UPCOMING.join(', ')}. ${LAST.join(' and ')} come last.`;
  $('btn-about').textContent = `Version ${VERSION}`;
  $('btn-about').addEventListener('click', about);
  $('btn-sound').textContent = soundLabel();
  $('btn-sound').addEventListener('click', soundSheet);
  document.documentElement.classList.toggle('standalone', standalone);
  const ua = navigator.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('install-tip').hidden = !(ios && !standalone);
}

// ---------- routing ----------

function closeCurrent() {
  if (current) {
    try { current.game.destroy(); } catch (err) { console.error(err); }
    current = null;
  }
  closeOverlays();
}

function showHome() {
  ++loadToken;
  closeCurrent();
  store.del('open');
  play.hidden = true;
  home.hidden = false;
  document.title = 'Arcade';
  renderHome();
}

async function openGame(def) {
  const token = ++loadToken;
  closeCurrent();
  home.hidden = true;
  play.hidden = false;
  $('play-title').textContent = def.name;
  document.title = `${def.name} – Arcade`;
  statusEl.replaceChildren();
  toolsEl.replaceChildren();
  toolMap.clear();
  stage.replaceChildren();
  try {
    const mod = await def.load();
    if (token !== loadToken) return;
    const game = new mod.default({ id: def.id, def, stage, shell });
    current = { def, game };
    game.start();
    store.set('open', def.id);
  } catch (err) {
    console.error(err);
    if (token !== loadToken) return;
    stage.replaceChildren(el('p', { class: 'stage-msg', text: 'This game did not load. Check your connection, then go back and open it again.' }));
  }
}

let routed = null;

function route() {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const def = GAMES.find(g => g.id === id);
  const key = def ? def.id : '';
  if (key === routed) return;
  routed = key;
  if (def) openGame(def); else showHome();
}

// A handle for the browser console and for automated checks.
window.arcade = { get game() { return current ? current.game : null; }, version: VERSION };

// ---------- wiring ----------

$('btn-back').addEventListener('click', () => go(''));
$('btn-menu').addEventListener('click', () => {
  if (!current || !current.game.menu) return;
  sheet({
    title: current.def.name,
    items: [
      ...current.game.menu(),
      { label: 'Sound', hint: LEVEL_NAMES[sound.level], onTap: soundSheet },
    ],
  });
});

// Audio may only start from inside a touch, click or key press.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(type, () => sound.unlock(), { capture: true, passive: true });
}
// A quiet tick for menus, dialogs and the launcher. Game moves make their own sounds.
document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target.closest('.sheet-item, .btn, .key, .bar-btn, .game-card, .seg button, .home-btn') : null;
  if (t) sound.play('tap');
}, true);

window.addEventListener('hashchange', route);

window.addEventListener('keydown', e => {
  const top = topOverlay();
  if (top) {
    if (e.key === 'Escape') closeNode(top);
    else if (top.onKey) top.onKey(e);
    return;
  }
  if (current && current.game.onKey) current.game.onKey(e);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) sound.background();
  if (!current) return;
  const g = current.game;
  if (document.hidden) { if (g.pause) g.pause(); } else if (g.resume) g.resume();
});
window.addEventListener('pagehide', () => { if (current && current.game.pause) current.game.pause(); });

// iOS only shows :active press states when a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// Stop Safari's pinch and double-tap zoom from fighting the games.
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

setupHome();
// Relaunched from the home screen while a game was open: go straight back to it.
const reopen = standalone && !location.hash.replace(/^#\/?/, '') ? store.get('open') : null;
if (reopen && GAMES.some(g => g.id === reopen)) location.replace('#/' + reopen);
route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline support is unavailable:', err));
  });
}
