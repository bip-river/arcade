// Offline support. Every file the app needs is stored on first load.
// Online, each request checks the network first so a new release shows up
// straight away; offline or on a slow connection, the stored copy is used.
//
// When files are added or removed, update FILES and bump VERSION
// (tests/shell.test.mjs fails if this list drifts from the folders).

const VERSION = '0.8.0';
const CACHE = 'arcade-' + VERSION;
const WAIT_MS = 2500;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/cards.css',
  'css/mines.css',
  'css/g2048.css',
  'js/main.js',
  'js/core/util.js',
  'js/core/store.js',
  'js/core/cards.js',
  'js/core/cardgame.js',
  'js/core/winfx.js',
  'js/core/sound.js',
  'js/core/soundart.js',
  'js/core/score.js',
  'js/core/scoresound.js',
  'js/core/voices.js',
  'js/scores/index.js',
  'js/core/instruments.js',
  'js/core/deals.js',
  'js/core/motion.js',
  'js/solve/klondike.js',
  'js/solve/pyramid.js',
  'js/solve/golf.js',
  'js/solve/mines.js',
  'js/games/registry.js',
  'js/games/klondike.js',
  'js/games/freecell.js',
  'js/games/pyramid.js',
  'js/games/golf.js',
  'js/games/mines.js',
  'js/games/g2048.js',
  'assets/fonts/libre-caslon-text-latin-400-normal.woff2',
  'assets/fonts/libre-caslon-text-latin-400-italic.woff2',
  'assets/fonts/libre-caslon-text-latin-700-normal.woff2',
  'assets/img/card-back.svg',
  'assets/img/felt.png',
  'assets/icons/favicon.svg',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('arcade-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromNetwork(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (res.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(url, res.clone());
  }
  return res;
}

async function respond(request) {
  const url = request.url.split('#')[0];
  const net = fromNetwork(url);
  net.catch(() => {});
  const cache = await caches.open(CACHE);
  const stored = await cache.match(url, { ignoreSearch: true });
  if (!stored) return net;
  try {
    const res = await Promise.race([net, new Promise(resolve => setTimeout(resolve, WAIT_MS, null))]);
    if (res && res.ok) return res;
  } catch { /* offline: fall through to the stored copy */ }
  return stored;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(respond(req));
});
