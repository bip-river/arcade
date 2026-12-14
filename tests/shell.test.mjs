// Keeps the offline file list and version numbers honest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');
const walk = dir => readdirSync(join(root, dir)).flatMap(name => {
  const rel = dir + '/' + name;
  return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel];
});

const sw = read('sw.js');
const listed = [...sw.slice(sw.indexOf('const FILES'), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map(m => m[1]);

test('every file the app loads is stored for offline use', () => {
  const needed = [
    'index.html', 'manifest.webmanifest',
    ...walk('css'), ...walk('js'), 'audio/manifest.json',
    ...walk('assets').filter(f => !/\/(icon\.svg|OFL\.txt)$/.test(f)),
  ].sort();
  const have = listed.filter(f => f !== './').sort();
  assert.deepEqual(have, needed);
  assert.ok(listed.includes('./'));
});

test('every listed file exists', () => {
  for (const f of listed) if (f !== './') assert.ok(existsSync(join(root, f)), f + ' is missing');
});

test('the page and the offline cache agree on the version', () => {
  const a = /const VERSION = '([^']+)'/.exec(sw)[1];
  const b = /export const VERSION = '([^']+)'/.exec(read('js/main.js'))[1];
  assert.equal(a, b);
});

test('index.html links only files that exist', () => {
  const html = read('index.html');
  for (const m of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    if (/^(https?:|data:)/.test(m[1])) continue;
    assert.ok(existsSync(join(root, m[1])), m[1] + ' is missing');
  }
});

test('the page asks search engines to leave it out', () => {
  assert.match(read('index.html'), /<meta name="robots" content="noindex, nofollow, noarchive">/);
});

test('the manifest icons exist', () => {
  const man = JSON.parse(read('manifest.webmanifest'));
  for (const icon of man.icons) assert.ok(existsSync(join(root, icon.src)), icon.src + ' is missing');
  assert.equal(man.display, 'standalone');
  assert.equal(man.start_url, './');
});

test('every sound a game asks for exists, and every sound is used', async () => {
  const { SOUNDS, SCORE_ONLY } = await import('../js/core/sound.js');
  const used = new Set();
  for (const f of walk('js')) for (const m of read(f).matchAll(/sound\.play\(\s*(?:[^'")]*\?\s*)?'([a-z0-9]+)'(?:\s*:\s*'([a-z0-9]+)')?/g)) {
    used.add(m[1]);
    if (m[2]) used.add(m[2]);
  }
  for (const name of used) assert.ok(SOUNDS[name] || SCORE_ONLY.has(name), `no sound called "${name}"`);
  // played by Slalom, which is made in its own app now and copies sound.js (js/games/registry.js ELSEWHERE)
  const elsewhere = new Set(['gate', 'gatemiss', 'brush', 'spill', 'skijump', 'zone', 'glow']);
  for (const name of Object.keys(SOUNDS)) assert.ok(used.has(name) || elsewhere.has(name), `sound "${name}" is never played`);
});

test('the recordings, the list of them and the offline store agree on which set this is', () => {
  const pack = JSON.parse(read('audio/manifest.json')).pack;
  assert.equal(+/const AUDIO = 'arcade\.audio\.(\d+)'/.exec(sw)[1], pack, 'sw.js AUDIO');
  assert.equal(+/export const PACK = (\d+)/.exec(read('tools/audio/pack.mjs'))[1], pack, 'tools/audio/pack.mjs PACK');
  // the recordings are stored as they are asked for, never all at install
  assert.ok(!listed.some(f => f.endsWith('.m4a')));
});
