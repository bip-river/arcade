// App shell: the launcher, the game screen chrome, and the small set of
// controls every game shares (status line, toolbar, sheets, dialogs, toasts).

import { GAMES, COMING, SECTIONS } from './games/registry.js';
import { el } from './core/util.js';
import { store } from './core/store.js';
import { makeBackup, backupName, readBackup, describe, restoreBackup } from './core/backup.js';
import { sound, LEVEL_NAMES, INSTRUMENTS, CATALOG, SCORES, LEADS } from './core/sound.js';
import { ICONS, EMBLEMS, VOLUME, svg } from './core/soundart.js';
import { askMotion, watchTilt, keepAwake, tryRotationLock } from './core/motion.js';
import { PLAY_SUGGESTED } from './scores/suggested.js';
import { hasGuide, loadGuide, loadHowto, guideHint } from './guides/index.js';
import { makeFigure } from './guides/figure.js';

export const VERSION = '0.16.0';

const $ = id => document.getElementById(id);
const home = $('home'), play = $('play'), hand = $('hand'), overlay = $('overlay');
const statusEl = $('status'), toolsEl = $('tools'), stage = $('stage'), lessonEl = $('lesson');

let current = null;      // { def, game }
let loadToken = 0;
let toastTimer = 0;
let dealtOnce = false;
let pendingLesson = null;  // { id, guide, n }: a lesson to start once its game has opened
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

// items: { label, hint, checked, onTap } closes the sheet when tapped.
//        { ..., stay: true } leaves it open, for trying choices one after another;
//          its `checked` is a function so the ticks can be redrawn.
//        { label, seg: [{ label, checked, onTap }] } is a row of side-by-side choices; it also stays open.
function sheet({ title, items }) {
  const s = scrim(false);
  const box = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Options' });
  if (title) box.append(el('h2', { class: 'sheet-title', text: title }));
  const isOn = it => String(!!(typeof it.checked === 'function' ? it.checked() : it.checked));
  const marks = [];
  const redraw = () => { for (const [node, attr, item] of marks) node.setAttribute(attr, isOn(item)); };
  for (const it of items) {
    if (it.seg) {
      const row = el('div', { class: 'sheet-seg', role: 'group', 'aria-label': it.label });
      for (const o of it.seg) {
        const b = el('button', { type: 'button', text: o.label, 'aria-pressed': isOn(o) });
        marks.push([b, 'aria-pressed', o]);
        b.addEventListener('click', () => { if (o.onTap) o.onTap(); redraw(); });
        row.append(b);
      }
      box.append(row);
      continue;
    }
    const radio = it.checked != null;
    const b = el('button', {
      class: 'sheet-item' + (it.stay ? ' own-sound' : ''), type: 'button',
      role: radio ? 'menuitemradio' : 'menuitem',
      'aria-checked': radio ? isOn(it) : null,
    }, el('span', { text: it.label }), el('span', { class: 'hint', text: it.hint || '' }));
    if (radio) marks.push([b, 'aria-checked', it]);
    b.addEventListener('click', () => {
      if (!it.stay) closeNode(s);
      if (it.onTap) it.onTap();
      if (it.stay) redraw();
    });
    box.append(b);
  }
  s.append(box);
  return () => closeNode(s);
}

function dialog(opts) {
  const s = scrim(true, opts.dismissable !== false);
  const box = el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title });
  box.append(el('h2', { text: opts.title }));
  // Text with line breaks is a list of short lines: each starts on its own, a blank line
  // starts a new group, and a lead-in label ("Goal:") is set in bold so lines can be told apart.
  if (opts.text && opts.text.includes('\n')) {
    const lines = el('div', { class: 'lines' + (opts.center ? ' c' : '') });
    let gap = false;
    for (const line of opts.text.split('\n')) {
      if (!line.trim()) { gap = true; continue; }
      const m = /^([A-Z][A-Za-z ]{0,20}): (.+)$/.exec(line);
      lines.append(el('p', { class: gap ? 'gap' : '' }, ...(m ? [el('b', { text: m[1] + ':' }), ' ' + m[2]] : [line])));
      gap = false;
    }
    box.append(lines);
  } else if (opts.text) box.append(el('p', { class: opts.center ? 'c' : '', text: opts.text }));
  const addRows = rows => {
    const dl = el('dl');
    for (const [k, v] of rows) dl.append(el('dt', { text: k }), el('dd', { text: String(v) }));
    box.append(dl);
  };
  // Pictures, each under a short heading: How to play, a rule at a time.
  if (opts.panels) box.append(el('div', { class: 'howto' }, opts.panels.flatMap(p => [el('h3', { text: p.head }), makeFigure(p.fig).node])));
  // Numbered advice: a bold lead-in, its picture if it has one, then the rest of the sentence.
  if (opts.tips) box.append(el('ol', { class: 'tips' }, opts.tips.map(t => el('li', {}, el('b', { text: t.head }), t.fig ? makeFigure(t.fig).node : null, t.text ? el('span', { class: 'tip-text', text: ' ' + t.text }) : null, t.note ? el('span', { class: 'tip-note', text: ' ' + t.note }) : null))));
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
  // long enough to read: a short notice for about two seconds, a sentence for longer
  toastTimer = setTimeout(() => t.remove(), 2200 + Math.max(0, text.length - 30) * 50);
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

// ---------- strategy guides and lessons ----------

// The bar above the table during a lesson: what to do, then how it went.
function lessonBar(o) {
  if (!o) { lessonEl.hidden = true; lessonEl.replaceChildren(); return; }
  lessonEl.hidden = false;
  lessonEl.classList.toggle('good', !!o.good);
  const acts = (o.actions || []).map(a => {
    const b = el('button', { class: 'lesson-btn' + (a.primary ? ' primary' : ''), type: 'button', text: a.label });
    b.addEventListener('click', () => a.onTap());
    return b;
  });
  lessonEl.replaceChildren(el('p', { class: 'lesson-title', text: o.title }), el('p', { class: 'lesson-text', text: o.text }));
  if (acts.length) lessonEl.append(el('div', { class: 'lesson-acts' }, acts));
}

// One game's guide: its principles, then its lessons.
async function openGuide(id) {
  let guide = null;
  try { guide = await loadGuide(id); } catch (err) { console.error(err); }
  if (!guide) { toast('Couldn’t load this guide. Check your connection and try again.'); return; }
  const lessons = guide.lessons || [];
  const close = dialog({
    title: guide.title,
    text: lessons.length ? `${guide.tips.length} tips, then ${lessons.length} lessons you play on real games.` : '',
    tips: guide.tips.map(t => ({ ...t, note: t.lesson != null ? `(Lesson ${t.lesson + 1})` : '' })),
    buttons: lessons.map((L, n) => ({ label: `Lesson ${n + 1}: ${L.title}`, onTap: () => { close(); startLesson(id, guide, n); } })),
    fine: guide.fine,
    actions: [{ label: 'Close', primary: true }],
  });
}

// How to play: in pictures where the game has them, otherwise the game's own words.
async function openHowto(id, title, text, opts) {
  let h = null;
  try { h = await loadHowto(id, opts); } catch (err) { console.error(err); }
  if (!h) { dialog({ title, text, actions: [{ label: 'Close', primary: true }] }); return; }
  dialog({ title: h.title || title, panels: h.panels, fine: h.fine, actions: [{ label: 'Close', primary: true }] });
}

function startLesson(id, guide, n) {
  if (current && current.def.id === id && current.game.startLesson) { current.game.startLesson(guide, n); return; }
  pendingLesson = { id, guide, n };
  go(id);
}

// The library on the launcher: every game, and its guide where there is one yet.
function guidesSheet() {
  sheet({
    title: 'Strategy guides',
    items: GAMES.map(g => hasGuide(g.id)
      ? { label: g.name, hint: guideHint(g.id), onTap: () => openGuide(g.id) }
      : { label: g.name, hint: 'Coming soon', onTap: () => toast(`The ${g.name} guide is coming soon.`) }),
  });
}

const shell = {
  status: setStatus,
  tools: setTools,
  tool: patchTool,
  sheet, dialog, toast,
  lesson: lessonBar,
  guide: openGuide,
  howto: openHowto,
  home: () => go(''),
};

// ---------- launcher ----------

function soundLabel() { return `Sound: ${LEVEL_NAMES[sound.level]}`; }

// Sound settings: how loud, which Score or instrument, and a way to hear each sound.
// A shelf of Scores to swipe through, then single instruments in a row (the layout Jack
// chose, "Menu F"). The sheet stays open while choosing, and each choice plays its
// opening, so they can be compared one after another.
function soundSheet() {
  const s = scrim(false);
  const box = el('div', { class: 'sheet sm-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sound' });
  const art = (cls, html) => { const b = el('button', { class: cls, type: 'button' }); b.innerHTML = html; return b; };
  const marks = [];
  let drawLead = () => {};
  const redraw = () => { for (const [node, attr, on] of marks) node.setAttribute(attr, String(!!on())); drawLead(); $('btn-sound').textContent = soundLabel(); };
  // A choice is heard at once: its opening plays. A Score whose recordings are still on
  // their way plays its opening when they arrive.
  let awaited = '';
  const hear = fn => () => { fn(); sound.unlock(); if (sound.waiting) awaited = sound.waiting.id; else { awaited = ''; sound.play('deal'); } redraw(); };
  const stop = sound.watch(() => {
    if (!box.isConnected) { stop(); return; }
    if (awaited && !sound.waiting) { const id = awaited; awaited = ''; if (sound.score === id && sound.playing) sound.play('deal'); }
    redraw();
  });

  const vol = el('div', { class: 'sm-vol', role: 'group', 'aria-label': 'Volume' });
  for (const k of Object.keys(LEVEL_NAMES)) {
    const b = art('', svg(VOLUME[k], 26));
    b.setAttribute('aria-label', LEVEL_NAMES[k]);
    marks.push([b, 'aria-pressed', () => sound.level === k]);
    b.addEventListener('click', hear(() => sound.setLevel(k)));
    vol.append(b);
  }
  box.append(el('div', { class: 'sm-head' }, el('h2', { class: 'sm-title', text: 'Sound' }), vol));

  // With a game open, the Scores are chosen for that game, and its suggested one is marked.
  const here = current ? current.def.name : '', tip = sound.suggested;
  const shelf = el('div', { class: 'sm-shelf', role: 'radiogroup', 'aria-label': here ? `Music for ${here}` : 'Music' });
  for (const S of Object.values(SCORES)) {
    const b = art('sm-card own-sound', svg(EMBLEMS[S.id], 64) + '<p></p>');
    b.setAttribute('role', 'radio');
    b.querySelector('p').append(S.name, el('small', { text: S.players }));
    if (S.id === tip) { b.classList.add('sm-suggested'); b.prepend(el('span', { class: 'sm-tag', text: 'Suggested' })); }
    marks.push([b, 'aria-checked', () => sound.score === S.id]);
    b.addEventListener('click', hear(() => sound.setScore(S.id)));
    shelf.append(b);
  }
  box.append(el('div', { class: 'sm-sub', text: here ? `Music for ${here}` : PLAY_SUGGESTED === 'all' ? 'Music for this screen. Each game keeps its own.' : 'Music for every game you haven’t set' }), shelf);

  // The chosen Score's lead instrument, and the ones it can be swapped for. The first is
  // the one the Score was written for.
  const lead = el('div', { class: 'sm-lead' }), leadName = el('small'), leadTitle = el('p', {}, el('span'), leadName);
  const leadRow = el('div', { class: 'sm-leads', role: 'radiogroup', 'aria-label': 'Lead instrument' });
  lead.append(leadTitle, leadRow);
  box.append(lead);
  let leadFor = null;
  drawLead = () => {
    const id = sound.score;
    lead.hidden = !id;
    if (!id) { leadFor = null; return; }
    const S = SCORES[id], now = sound.lead;
    if (leadFor !== id) {
      leadFor = id;
      leadTitle.firstChild.textContent = S.name + ' lead';
      leadRow.replaceChildren(...['', ...sound.leads].map(v => {
        const b = art('sm-pick own-sound', svg(v ? ICONS[v] : S.leadIcon ? ICONS[S.leadIcon] : EMBLEMS[id], v || S.leadIcon ? 28 : 26));
        b.setAttribute('role', 'radio'); b.dataset.lead = v;
        b.setAttribute('aria-label', v ? LEADS[v].name : S.leadName);
        b.addEventListener('click', () => { sound.setLead(v); sound.unlock(); sound.demo('card'); setTimeout(() => sound.demo('card'), 380); setTimeout(() => sound.demo('card'), 760); redraw(); });
        return b;
      }));
      leadRow.scrollLeft = 0;
    }
    leadName.textContent = now ? LEADS[now].name : S.leadName;
    for (const b of leadRow.children) b.setAttribute('aria-checked', String(b.dataset.lead === now));
  };

  box.append(el('div', { class: 'sm-sub', text: 'One instrument' }));
  const strip = el('div', { class: 'sm-strip', role: 'radiogroup', 'aria-label': 'One instrument' });
  for (const k of Object.keys(INSTRUMENTS)) {
    const b = art('sm-pick own-sound', svg(ICONS[k], 30));
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', INSTRUMENTS[k].name);
    marks.push([b, 'aria-checked', () => !sound.score && sound.instrument === k]);
    b.addEventListener('click', hear(() => { sound.setScore(''); sound.setInstrument(k); }));
    strip.append(b);
  }
  box.append(strip);
  const now = el('div', { class: 'sm-now' });
  marks.push([now, 'data-on', () => {
    const w = sound.waiting, id = sound.score;
    now.textContent = w ? `Downloading ${SCORES[w.id].name}…${w.total ? ` ${w.done} of ${w.total}` : ''}`
      : sound.failed ? (navigator.onLine === false ? `Connect to the internet to download ${SCORES[sound.failed].name}. You only need to do this once.` : `Couldn’t download ${SCORES[sound.failed].name}. Tap it to try again.`)
        : id ? SCORES[id].name : INSTRUMENTS[sound.instrument].name;
    return true;
  }]);
  box.append(now);

  // Ambience: how loud the Score's soft bed is, under the tune (0 is none). Only a Score
  // has one, so it shows with a Score chosen.
  const ambRange = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Ambience' });
  ambRange.value = String(sound.ambience);
  ambRange.addEventListener('input', () => { sound.unlock(); sound.setAmbience(ambRange.value); });
  const amb = el('label', { class: 'sm-amb' }, el('span', { class: 'sm-through-text' }, 'Ambience', el('small', { text: 'Soft music under the tune' })), ambRange);
  marks.push([amb, 'data-on', () => { amb.hidden = !sound.score; return true; }]);
  box.append(amb);

  // Sound through the iPhone's silent switch. Off unless chosen, since it pauses
  // whatever else is playing; offered only where Safari can do it.
  if (sound.canPlaySilenced) {
    const knob = el('span', { class: 'sm-knob' });
    const through = el('button', { class: 'sm-through', type: 'button', role: 'switch' },
      el('span', { class: 'sm-through-text' }, 'Play when silenced', el('small', { text: 'Pauses other audio, like podcasts' })), knob);
    marks.push([through, 'aria-checked', () => sound.playSilenced]);
    through.addEventListener('click', hear(() => sound.setPlaySilenced(!sound.playSilenced)));
    box.append(through);
  }

  const hearAll = el('button', { class: 'sm-listen', type: 'button', text: 'Hear every game sound' });
  hearAll.addEventListener('click', () => { closeNode(s); listen(); });
  box.append(hearAll);
  const done = el('button', { class: 'sm-done', type: 'button', text: 'Done' });
  done.addEventListener('click', () => closeNode(s));
  box.append(done);
  redraw();
  s.append(box);
  requestAnimationFrame(() => {
    for (const row of [shelf, leadRow, strip]) { const on = row.querySelector('[aria-checked="true"]') || (row === shelf && row.querySelector('.sm-suggested')); if (on) row.scrollLeft = Math.max(0, on.offsetLeft - row.offsetLeft - 16); }
  });
}

function listen() {
  dialog({
    title: 'Game sounds',
    text: sound.score ? `Tap a sound to hear it in ${SCORES[sound.score].name}.` : `Tap a sound to hear it on the ${INSTRUMENTS[sound.instrument].name.toLowerCase()}.`,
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
      ['Sound', `${sound.score ? SCORES[sound.score].name + (sound.playing ? '' : ' (not playing yet)') : INSTRUMENTS[sound.instrument].name}, ${LEVEL_NAMES[sound.level].toLowerCase()} (${sound.state})`],
      ...(sound.trouble ? [['Sound problem', sound.trouble]] : []),
      ['Recorded instruments', 'Versilian Studios, public domain'],
      ['Window', size(window.innerWidth, window.innerHeight)],
      ['Page', size(d.clientWidth, d.clientHeight)],
      ['App area', size(box.width, box.height)],
      ['Visible area', vv ? size(vv.width, vv.height) : '–'],
      ['Screen', size(screen.width, screen.height)],
      ['Edges T / R / B / L', edges],
      ['Pixel ratio', window.devicePixelRatio || 1],
    ],
    fine: navigator.userAgent,
    buttons: [{ label: 'Tilt test', onTap: tiltTest }],
    actions: [{ label: 'Close', primary: true }],
  });
}

// Backup: everything this copy has saved, as a file the player keeps. Safari and the
// Home Screen app keep separate saves, and removing the icon erases its copy.
function backup() {
  dialog({
    title: 'Backup',
    text: 'Your wins, games in progress and settings are saved only in this copy of the app. Save a backup to keep them safe, or to move them to another phone or to Safari.',
    center: true,
    buttons: [
      { label: 'Save a backup', onTap: saveBackup },
      { label: 'Restore a backup', onTap: pickBackup },
    ],
    actions: [{ label: 'Done', primary: true }],
  });
}

async function saveBackup() {
  const now = new Date();
  const name = backupName(now);
  const text = JSON.stringify(makeBackup(localStorage, { version: VERSION, now }), null, 1);
  const file = new File([text], name, { type: 'application/json' });
  // On iPhone the share sheet is the way to a file: "Save to Files", AirDrop, Mail.
  // (A download link in the Home Screen app opens a page with no way back.)
  const touch = navigator.maxTouchPoints > 0;
  if (touch && navigator.canShare && navigator.share) {
    let shareable = false;
    try { shareable = navigator.canShare({ files: [file] }); } catch { shareable = false; }
    if (shareable) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (err) {
        if (err && err.name === 'AbortError') return;      // closed the share sheet
      }
    }
  }
  const url = URL.createObjectURL(file);
  const a = el('a', { href: url, download: name, hidden: '' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`Saved ${name}`);
}

function pickBackup() {
  // No `accept` filter: iOS can grey out a .json file when one is given.
  const input = el('input', { type: 'file', hidden: '' });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    input.remove();
    if (!f) return;
    let text = '';
    try { text = await f.text(); } catch { text = ''; }
    const got = f.size > 5e6 ? { ok: false, why: 'This file is too big to be an Arcade backup.' } : readBackup(text);
    if (!got.ok) { dialog({ title: 'Can’t restore', text: got.why, center: true }); return; }
    const d = describe(got.backup);
    dialog({
      title: 'Restore this backup?',
      text: 'This replaces everything saved here with what’s in the file. You can’t undo this.',
      rows: [
        ['Saved', d.saved],
        ['App version', d.version],
        ['Games won', d.wins],
        ['Games in progress', d.games],
      ],
      actions: [
        { label: 'Cancel' },
        { label: 'Restore', primary: true, onTap: () => {
          if (!restoreBackup(localStorage, got.backup)) {
            dialog({ title: 'Can’t restore', text: 'There isn’t enough room on this phone for the backup. Nothing was changed.', center: true });
            return;
          }
          // Start afresh so every game and the sound settings read the restored saves.
          location.replace(location.pathname + location.search);
        } },
      ],
    });
  });
  document.body.append(input);
  input.click();
}

// What this phone reports when it is tipped: a check ahead of the games steered by tilt.
function tiltTest() {
  const access = askMotion();            // first, while still inside the tap
  const awake = keepAwake();
  const lock = tryRotationLock();
  const turned = () => {
    const o = screen.orientation;
    return o && o.type ? `${o.type.replace('-primary', '').replace('-secondary', ' (flipped)')}, ${o.angle}°` : String(window.orientation ?? 'unknown');
  };
  dialog({
    title: 'Tilt test',
    text: 'Tilt the phone and watch the numbers change.',
    center: true,
    rows: [
      ['Access', 'asking'],
      ['Side to side', '–'],
      ['Front to back', '–'],
      ['Per second', '–'],
      ['Stays awake', 'asking'],
      ['Screen turned', turned()],
      ['Turn lock', 'asking'],
    ],
    actions: [{ label: 'Done', primary: true }],
  });
  const box = topOverlay();
  const cells = box.querySelectorAll('dd');
  const deg = v => `${v > 0 ? '+' : ''}${Math.round(v)}°`;
  let count = 0, release = null;
  access.then(v => { cells[0].textContent = v; });
  awake.then(r => { cells[4].textContent = r.ok ? 'yes' : `no (${r.why})`; release = r.release || null; if (!box.isConnected && release) release(); });
  lock.then(v => { cells[6].textContent = v; });
  const stop = watchTilt(t => { count++; cells[1].textContent = deg(t.side); cells[2].textContent = deg(t.front); });
  const timer = setInterval(() => {
    if (!box.isConnected) { clearInterval(timer); stop(); if (release) release(); return; }
    cells[3].textContent = count ? String(count) : 'none yet';
    cells[5].textContent = turned();
    count = 0;
  }, 1000);
}

function renderHome() {
  // The games in their sections. A heading is shown only once two sections have games.
  const groups = SECTIONS.map(sec => [sec, GAMES.filter(g => (g.section || SECTIONS[0].id) === sec.id)]).filter(([, list]) => list.length);
  let i = 0;
  hand.replaceChildren(...groups.flatMap(([sec, list]) => {
    const grid = el('div', { class: 'hand' }, list.map(g => {
      let note = null;
      try { note = g.note ? g.note() : null; } catch { note = null; }
      const a = el('a', { class: 'game-card', href: '#/' + g.id, style: `--i:${i++}`, draggable: 'false', html: g.emblem },
        el('span', {}, el('span', { class: 'game-name', text: g.name }), el('span', { class: 'game-note', text: note || g.blurb })));
      a.addEventListener('click', e => { e.preventDefault(); go(g.id); });
      return a;
    }));
    if (groups.length < 2) return [grid];
    return [el('h2', { class: 'home-section', text: sec.name }, sec.sub ? el('small', { text: sec.sub }) : null), grid];
  }));
  if (!dealtOnce) {
    dealtOnce = true;
    const grids = [...hand.children];
    for (const g of grids) g.classList.add('dealing');
    setTimeout(() => { for (const g of grids) g.classList.remove('dealing'); }, 1200 + i * 70);
  }
}

function setupHome() {
  $('deck-list').replaceChildren(...COMING.map(([kind, names]) => el('p', {}, el('span', { class: 'deck-kind', text: kind }), names.join(', '))));
  $('btn-about').textContent = `Version ${VERSION}`;
  $('btn-about').addEventListener('click', about);
  $('btn-sound').textContent = soundLabel();
  $('btn-sound').addEventListener('click', soundSheet);
  $('btn-backup').addEventListener('click', backup);
  $('btn-guides').addEventListener('click', guidesSheet);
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
  lessonBar(null);
  closeOverlays();
}

function showHome() {
  ++loadToken;
  pendingLesson = null;
  closeCurrent();
  store.del('open');
  sound.setGame('');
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
  sound.setGame(def.id);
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
    const L = pendingLesson;
    pendingLesson = null;
    if (L && L.id === def.id && game.startLesson) game.startLesson(L.guide, L.n);
  } catch (err) {
    console.error(err);
    if (token !== loadToken) return;
    stage.replaceChildren(el('p', { class: 'stage-msg', text: 'Couldn’t load this game. Check your connection, then go back and open it again.' }));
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
// A quiet note for menus, dialogs and the launcher. Game moves make their own
// sounds, and so do the choices in the sound sheet.
document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target.closest('.sheet-item:not(.own-sound), .btn, .key, .bar-btn, .game-card, .seg button, .opp-seg button, .home-btn, .lesson-btn') : null;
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

// Scores that use recordings: the chosen one's are fetched now, so they are ready by the
// first touch; all the others a while later, so every Score then works offline.
try { sound.prepare(); } catch { /* sound is never worth stopping the app for */ }
setTimeout(() => { if (!document.hidden) sound.stockUp(); }, 12000);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline support is unavailable:', err));
  });
}
