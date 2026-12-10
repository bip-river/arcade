// Settings: one page for everything that is not a game. Sound (volume, music, lead,
// ambience), saves, and help, as grouped rows in the iPhone manner; Music and About
// are pages of their own, reached by a row and left by the link at the top.
// (The layout Jack chose: direction B, list of Scores, icons with words under them.)

import { el } from './util.js';
import * as S from './sound.js';
import { ICONS, EMBLEMS, svg } from './soundart.js';
import { PLAY_SUGGESTED } from '../scores/suggested.js';
import { fitsOf, tierOf } from '../scores/fits.js';
import { haptics } from './haptics.js';

const { sound, LEVEL_NAMES, INSTRUMENTS, SCORES, LEADS } = S;
// The single instruments the menu offers: a chosen few where sound.js names them.
const strip = () => S.STRIP || Object.keys(INSTRUMENTS);
const leadIcon = v => ICONS[(LEADS[v] && LEADS[v].icon) || v];

export function soundSummary() {
  return `${sound.volume ? `Volume ${sound.volume}` : 'Off'}, ${sound.score ? SCORES[sound.score].name : INSTRUMENTS[sound.instrument].name}`;
}

// ctx: { game: { name } | null, version, standalone, onChange(),
//        guides(), listen(), tiltTest(), details(), saveBackup(), pickBackup() }
// page: 'home' | 'music' | 'about', the page to open on.
export function openSettings(ctx, page = 'home') {
  const overlay = document.getElementById('overlay');
  const box = el('div', { class: 'set', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' });
  const back = el('button', { class: 'set-back', type: 'button' });
  const title = el('h2', { class: 'set-title' });
  const body = el('div', { class: 'set-body' });
  box.append(el('div', { class: 'set-nav' }, back, title, el('span', { class: 'set-back', 'aria-hidden': 'true' })), body);
  const close = () => { stop(); box.remove(); };
  const home = ctx.game ? ctx.game.name : 'Games';

  let marks = [];
  const redraw = () => { for (const m of marks) m(); if (ctx.onChange) ctx.onChange(); };
  // A choice is heard at once: its opening plays. A Score whose recordings are still on
  // their way plays its opening when they arrive.
  let awaited = '';
  const hear = fn => () => { fn(); sound.unlock(); if (sound.waiting) awaited = sound.waiting.id; else { awaited = ''; sound.play('deal'); } redraw(); };
  const stop = sound.watch(() => {
    if (!box.isConnected) { stop(); return; }
    if (awaited && !sound.waiting) { const id = awaited; awaited = ''; if (sound.score === id && sound.playing) sound.play('deal'); }
    redraw();
  });

  const group = (label, ...rows) => {
    const g = el('div', { class: 'set-group' }, rows.filter(Boolean));
    return label ? [el('h3', { class: 'set-label', text: label }), g] : [g];
  };
  const note = text => el('p', { class: 'set-note', text });
  // A row that goes somewhere or does something.
  const row = (label, hint, onTap, { chev = true } = {}) => {
    const h = el('span', { class: 'set-hint' });
    const b = el('button', { class: 'set-row' + (chev ? ' chev' : ''), type: 'button' }, el('span', { text: label }), h);
    if (typeof hint === 'function') marks.push(() => { h.textContent = hint(); }); else h.textContent = hint || '';
    b.addEventListener('click', onTap);
    return b;
  };
  const fact = (label, value) => el('div', { class: 'set-row' }, el('span', { text: label }), el('span', { class: 'set-hint', text: value }));
  const toggle = (label, small, isOn, onTap) => {
    const b = el('button', { class: 'set-row own-sound', type: 'button', role: 'switch' },
      el('span', {}, label, small ? el('small', { text: small }) : null), el('span', { class: 'set-switch' }));
    marks.push(() => b.setAttribute('aria-checked', String(!!isOn())));
    b.addEventListener('click', onTap);
    return b;
  };
  // A round picture with its name under it.
  const pick = (art, name, isOn, onTap) => {
    const b = el('button', { class: 'set-pick own-sound', type: 'button', role: 'radio' });
    b.innerHTML = `<i>${art}</i>`;
    b.append(el('span', { text: name }));
    marks.push(() => b.setAttribute('aria-checked', String(!!isOn())));
    b.addEventListener('click', onTap);
    return b;
  };

  const pages = {
    home() {
      // Volume (Jack, 2026-12-10, "9c"): one slider; all the way left is Off. Letting go
      // plays a little of the music at the new level, as the old Off / Quiet / On did.
      const vol = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume' });
      vol.value = String(sound.volume);
      const volSays = el('small');
      marks.push(() => { volSays.textContent = sound.volume ? '' : 'Off'; vol.setAttribute('aria-valuetext', sound.volume ? `${sound.volume} percent` : 'Off'); });
      vol.addEventListener('input', () => { sound.setVolume(vol.value); sound.unlock(); redraw(); });
      vol.addEventListener('change', hear(() => {}));
      // The chosen Score's lead instrument and the ones it can be swapped for. The first
      // is the one the Score was written for.
      const leadTitle = el('span'), leads = el('div', { class: 'set-picks', role: 'radiogroup', 'aria-label': 'Lead instrument' });
      const lead = el('div', { class: 'set-row set-tall' }, leadTitle, leads);
      let leadFor = null;
      marks.push(() => {
        const id = sound.score;
        lead.hidden = !id;
        if (!id) { leadFor = null; return; }
        if (leadFor === id) return;
        leadFor = id;
        const Sc = SCORES[id];
        leadTitle.textContent = `${Sc.name} lead`;
        const own = marks.length;
        leads.replaceChildren(...['', ...sound.leads].map(v => pick(
          svg(v ? leadIcon(v) : Sc.leadIcon ? ICONS[Sc.leadIcon] : EMBLEMS[id], 28), v ? LEADS[v].name : Sc.leadName,
          () => sound.score === id && sound.lead === v,
          () => { sound.setLead(v); sound.unlock(); sound.demo('card'); setTimeout(() => sound.demo('card'), 380); setTimeout(() => sound.demo('card'), 760); redraw(); })));
        for (const m of marks.slice(own)) m();
      });
      // You and the band (Jack, 2026-12-10, "9c"; it took the Ambience slider's place): the
      // middle is as written; toward You the band plays softer between your moves, toward
      // the band it plays fuller and your notes give a little. Only a Score has a band.
      const range = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'You and the band' });
      range.value = String(sound.balance);
      range.addEventListener('input', () => { sound.unlock(); sound.setBalance(range.value); });
      const amb = el('label', { class: 'set-row' }, el('span', {}, 'You and the band', el('small', { text: 'Left: you. Right: the band.' })), range);
      marks.push(() => { amb.hidden = !sound.score; });
      // Water: how loud the pond answers a touch (Klondike's koi pond; Jack, 2026-12-09, 6a).
      // Shown in Klondike, the one game with a pond.
      const wrange = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Pond' });
      wrange.value = String(sound.waterLevel);
      wrange.addEventListener('input', () => { sound.unlock(); sound.setWater(wrange.value); });
      const pond = sound.game === 'klondike' ? el('label', { class: 'set-row' }, el('span', {}, 'Pond', el('small', { text: 'Notes when you touch the pond' })), wrange) : null;
      const state = el('p', { class: 'set-note', 'aria-live': 'polite' });
      marks.push(() => {
        const w = sound.waiting;
        state.textContent = w ? `Downloading ${SCORES[w.id].name}…${w.total ? ` ${w.done} of ${w.total}` : ''}`
          : sound.failed ? (navigator.onLine === false ? `Connect to the internet to download ${SCORES[sound.failed].name}. You only need to do this once.` : `Couldn’t download ${SCORES[sound.failed].name}. Choose it again in Music to retry.`) : '';
        state.hidden = !state.textContent;
      });
      return ['Settings', [
        ...group('Sound',
          el('label', { class: 'set-row' }, el('span', {}, 'Volume', volSays), vol),
          row(ctx.game ? `Music for ${ctx.game.name}` : 'Music', () => (sound.score ? SCORES[sound.score].name : INSTRUMENTS[sound.instrument].name), () => go('music')),
          lead, amb, pond,
          // Sound through the iPhone's silent switch. Off unless chosen, since it pauses
          // whatever else is playing; offered only where Safari can do it.
          sound.canPlaySilenced ? toggle('Play when silenced', 'Pauses other audio, like podcasts', () => sound.playSilenced, hear(() => sound.setPlaySilenced(!sound.playSilenced))) : null,
          row('Hear every game sound', '', () => ctx.listen())),
        state,
        // A tick under the finger, offered only where the device can give one.
        ...(haptics.available ? group('Feel', (() => {
          const b = toggle('Vibrate on taps', 'A light tick when a piece lands', () => haptics.on, () => { haptics.setOn(!haptics.on); haptics.tick(); redraw(); });
          haptics.cover(b);
          return b;
        })()) : []),
        ...group('Your saves',
          row('Save a backup', '', () => ctx.saveBackup(), { chev: false }),
          row('Restore a backup', '', () => ctx.pickBackup(), { chev: false })),
        note('Your wins, games in progress and settings are saved only in this copy of the app. A backup keeps them safe, or moves them to another phone or to Safari.'),
        ...group('Help',
          row('Strategy guides', '', () => { close(); ctx.guides(); }),
          row('Tilt test', '', () => ctx.tiltTest()),
          // Starts the sound afresh and plays a little of it (Jack, 2026-12-10, "1a"), for the
          // rare time an iPhone plays nothing and nothing else notices.
          row('Restart sound', 'If you hear nothing', hear(() => sound.restart()), { chev: false }),
          row('About', ctx.version, () => go('about'))),
      ]];
    },

    music() {
      const tip = ctx.game ? sound.suggested : '';
      const score = (Sc, tag) => {
        const small = el('small');
        const b = el('button', { class: 'set-row set-score own-sound', type: 'button', role: 'radio' });
        b.innerHTML = svg(EMBLEMS[Sc.id], 40);
        b.append(el('span', { class: 'set-name' }, el('em', { text: Sc.name }), tag ? el('b', { class: 'set-tag', text: tag }) : null, small), el('span', { class: 'set-check', 'aria-hidden': 'true' }));
        marks.push(() => {
          const w = sound.waiting;
          b.setAttribute('aria-checked', String(sound.score === Sc.id));
          small.textContent = w && w.id === Sc.id ? `Downloading…${w.total ? ` ${w.done} of ${w.total}` : ''}`
            : sound.failed === Sc.id ? (navigator.onLine === false ? 'Connect to the internet, then tap again' : 'Couldn’t download. Tap to try again.') : Sc.players;
        });
        b.addEventListener('click', hear(() => sound.setScore(Sc.id)));
        return b;
      };
      // In a game (Jack, 2026-12-09): its keepers first, the rest behind a "More" row, and the
      // Scores that work against the game (scores/fits.js) not offered at all. On the
      // launcher, every Score, shelved by collection.
      const where = ctx.game ? sound.game : '';
      const keepers = where ? fitsOf(where).keep.filter(id => id !== tip && SCORES[id] && S.playsIn(id, where)) : [];
      const shelves = new Map();
      for (const Sc of Object.values(SCORES)) {
        if (Sc.id === tip || (Sc.game && Sc.game !== sound.game)) continue;      // a game's own Score is offered only in its game
        if (where && tierOf(Sc.id, where) !== 'more') continue;
        const k = Sc.collection || 'Scores';
        if (!shelves.has(k)) shelves.set(k, []);
        shelves.get(k).push(score(Sc));
      }
      const shelved = [...shelves].flatMap(([name, rows]) => group(name, ...rows));
      let more = shelved;
      if (where && shelved.length) {
        const count = [...shelves.values()].reduce((a, r) => a + r.length, 0);
        const box2 = el('div', { class: 'set-more' }, shelved);
        box2.hidden = !(sound.score && tierOf(sound.score, where) === 'more');   // open when what plays is in it
        const b = row('More Scores', () => (box2.hidden ? String(count) : 'Show less'), () => { box2.hidden = !box2.hidden; b.setAttribute('aria-expanded', String(!box2.hidden)); redraw(); });
        b.setAttribute('aria-expanded', String(!box2.hidden));
        more = [...group('', b), box2];
      }
      const one = el('div', { class: 'set-picks set-grid', role: 'radiogroup', 'aria-label': 'One instrument' }, strip().map(k => pick(
        svg(ICONS[k], 30), INSTRUMENTS[k].name, () => !sound.score && sound.instrument === k, hear(() => { sound.setScore(''); sound.setInstrument(k); }))));
      return ['Music', [
        ctx.game ? null : note(PLAY_SUGGESTED === 'all' ? 'Music for this screen. Each game keeps its own.' : 'Music for every game you haven’t set.'),
        ...(tip ? group(`For ${ctx.game.name}`, score(SCORES[tip], 'Suggested'), ...keepers.map(id => score(SCORES[id]))) : keepers.length ? group(`For ${ctx.game.name}`, ...keepers.map(id => score(SCORES[id]))) : []),
        ...more,
        ...group('One instrument', el('div', { class: 'set-row set-tall' }, one)),
        note('Tap any one to hear it.'),
      ]];
    },

    about() {
      return ['About', [
        ...group('',
          fact('Version', ctx.version),
          fact('Works offline', navigator.serviceWorker && navigator.serviceWorker.controller ? 'Ready' : 'Not yet'),
          fact('On your Home Screen', ctx.standalone ? 'Yes' : 'No'),
          fact('Recorded instruments', 'Versilian Studios, public domain'),
          fact('Recorded voices', 'VocalSet, CC BY 4.0'),
          fact('Sung voice', 'Vocal: CHiAKi (DiffSinger)'),
          fact('Pond frog', 'OpenGameArt, public domain'),
          fact('Orrery’s real constellations', 'd3-celestial, BSD-3-Clause'),
          sound.trouble ? fact('Sound problem', sound.trouble) : null),
        note('Voices: singers of VocalSet by J. Wilkins, P. Seetharaman, A. Wahl and B. Pardo (2018), doi.org/10.5281/zenodo.1442513. Choir mixed by epic-choir. Notes were cut, shortened and blended. License: creativecommons.org/licenses/by/4.0.'),
        note('Sung voice: CHiAKi (DiffSinger) by chiaki.ch. Terms: chiaki.ch/character/chiaki.'),
        note('Constellation lines and star positions in Orrery: d3-celestial, copyright (c) 2015 Olaf Frohn, used under the BSD 3-Clause License (github.com/ofrohn/d3-celestial). Planet positions: JPL’s approximate Keplerian elements (E. M. Standish).'),
        ...group('', row('Details for fixing problems', '', () => ctx.details())),
        note('Screen sizes and other details to send along if something looks wrong.'),
      ]];
    },
  };

  const stack = [];
  function show() {
    const name = stack[stack.length - 1];
    marks = [];
    const [heading, nodes] = pages[name]();
    title.textContent = heading;
    back.textContent = '‹ ' + (stack.length > 1 ? pages[stack[stack.length - 2]].label : home);
    body.replaceChildren(...nodes.filter(Boolean));
    body.scrollTop = 0;
    for (const m of marks) m();
    if (name === 'music') requestAnimationFrame(() => { const on = body.querySelector('.set-score[aria-checked="true"]'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'center' }); });
  }
  pages.home.label = 'Settings'; pages.music.label = 'Music'; pages.about.label = 'About';
  function go(name) { stack.push(name); show(); }
  back.addEventListener('click', () => { stack.pop(); if (stack.length) show(); else close(); });

  if (page !== 'home' && pages[page]) stack.push('home');
  overlay.append(box);
  go(pages[page] ? page : 'home');
  return close;
}
