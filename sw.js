// Offline support. Every file the app needs is stored on first load.
// Online, each request checks the network first so a new release shows up
// straight away; offline or on a slow connection, the stored copy is used.
//
// When files are added or removed, update FILES and bump VERSION
// (tests/shell.test.mjs fails if this list drifts from the folders).
//
// The recordings of real instruments (audio/, about 6.5 MB) are kept apart: they are not
// fetched at install, each is stored the first time the app asks for it, and they stay
// through new releases. Stored copies are used without asking the network, so when the
// recordings change AUDIO must change too (tools/audio/pack.mjs has the matching number).

const VERSION = '0.60.0';
const CACHE = 'arcade-' + VERSION;
const AUDIO = 'arcade.audio.11';
const WAIT_MS = 2500;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/cards.css',
  'css/pond.css',
  'css/ponddepth.css',
  'css/spider.css',
  'css/mines.css',
  'css/g2048.css',
  'css/guides.css',
  'css/mahjong.css',
  'css/pipes.css',
  'css/blocks.css',
  'css/labyrinth.css',
  'css/dominoes.css',
  'css/liarsdice.css',
  'css/hearts.css',
  'css/blueribbon.css',
  'css/chess.css',
  'css/backgammon.css',
  'css/opponents.css',
  'css/tictactoe.css',
  'css/catmouse.css',
  'css/slide.css',
  'css/sudoku.css',
  'css/nonogram.css',
  'css/bubbles.css',
  'css/chimes.css',
  'css/slalom.css',
  'css/walls.css',
  'css/pinball.css',
  'css/powder.css',
  'css/marblerun.css',
  'css/escape.css',
  'css/checkers.css',
  'css/reversi.css',
  'css/go.css',
  'js/main.js',
  'js/core/util.js',
  'js/core/store.js',
  'js/core/haptics.js',
  'js/core/dragtick.js',
  'js/core/feel.js',
  'js/core/backup.js',
  'js/core/cards.js',
  'js/core/cardgame.js',
  'js/core/winfx.js',
  'js/core/sound.js',
  'js/core/soundart.js',
  'js/core/score.js',
  'js/core/scoresound.js',
  'js/core/voices.js',
  'js/core/water.js',
  'js/core/recordings.js',
  'js/scores/index.js',
  'js/scores/endings.js',
  'js/scores/shared.js',
  'js/scores/suggested.js',
  'js/scores/fits.js',
  'js/scores/quiet.js',
  'js/scores/hall.js',
  'js/scores/chamber.js',
  'js/scores/roots.js',
  'js/scores/night.js',
  'js/scores/arcade.js',
  'js/scores/anthem.js',
  'js/scores/walnut.js',
  'js/scores/lantern.js',
  'js/scores/blueglaze.js',
  'js/scores/pavilion.js',
  'js/scores/ivory.js',
  'js/scores/rosewindow.js',
  'js/scores/crisp.js',
  'audio/manifest.json',
  'js/core/marble.js',
  'js/core/instruments.js',
  'js/core/deals.js',
  'js/core/motion.js',
  'js/core/realtime.js',
  'js/core/opponents.js',
  'js/core/settings.js',
  'js/solve/klondike.js',
  'js/solve/pyramid.js',
  'js/solve/golf.js',
  'js/solve/mines.js',
  'js/solve/mystery.js',
  'js/solve/freecell.js',
  'js/solve/mahjong.js',
  'js/solve/tictactoe.js',
  'js/solve/slide.js',
  'js/solve/sudoku.js',
  'js/solve/nonogram.js',
  'js/solve/checkers.js',
  'js/solve/checkers-worker.js',
  'js/solve/reversi.js',
  'js/solve/reversi-worker.js',
  'js/solve/chess.js',
  'js/solve/chessworker.js',
  'js/guides/index.js',
  'js/guides/figure.js',
  'js/guides/golf.js',
  'js/guides/spider.js',
  'js/guides/klondike.js',
  'js/guides/freecell.js',
  'js/guides/pyramid.js',
  'js/guides/mines.js',
  'js/guides/g2048.js',
  'js/guides/mahjong.js',
  'js/guides/pipes.js',
  'js/guides/blocks.js',
  'js/guides/labyrinth.js',
  'js/guides/tictactoe.js',
  'js/games/tictactoe.js',
  'js/games/tictactoeart.js',
  'js/guides/catmouse.js',
  'js/guides/slide.js',
  'js/guides/belldrops.js',
  'js/guides/sudoku.js',
  'js/guides/sudokufig.js',
  'js/guides/nonogram.js',
  'js/guides/bubbles.js',
  'js/guides/chimes.js',
  'js/guides/slalom.js',
  'js/guides/walls.js',
  'js/guides/pinball.js',
  'js/guides/powder.js',
  'js/guides/marblerun.js',
  'js/guides/escape.js',
  'js/guides/dominoes.js',
  'js/guides/dominoesfig.js',
  'js/guides/checkers.js',
  'js/guides/checkersfig.js',
  'js/guides/ckpuzzle.js',
  'js/guides/puzzlerun.js',
  'js/guides/liarsdice.js',
  'js/guides/hearts.js',
  'js/guides/liarsdicefig.js',
  'js/guides/mahjongfig.js',
  'js/guides/slidefig.js',
  'js/guides/nonofig.js',
  'js/guides/pipesfig.js',
  'js/guides/catmousefig.js',
  'js/guides/sketch.js',
  'js/guides/blueribbon.js',
  'js/guides/chess.js',
  'js/guides/chessfig.js',
  'js/guides/go.js',
  'js/guides/backgammon.js',
  'js/guides/backgammonfig.js',
  'js/games/registry.js',
  'js/games/klondike.js',
  'js/games/pond.js',
  'js/games/pondart.js',
  'js/games/pondplay.js',
  'js/games/pondwater.js',
  'js/games/klondikedepth.js',
  'js/games/pondhint.js',
  'js/games/pondlife.js',
  'js/games/freecell.js',
  'js/games/pyramid.js',
  'js/games/golf.js',
  'js/games/spider.js',
  'js/games/spiderart.js',
  'js/games/mines.js',
  'js/games/g2048.js',
  'js/games/mahjong.js',
  'js/games/mahjongart.js',
  'js/games/pipes.js',
  'js/games/pipesart.js',
  'js/games/blocks.js',
  'js/games/blocksart.js',
  'js/games/labyrinth.js',
  'js/games/catmouse.js',
  'js/games/slide.js',
  'js/games/belldrops.js',
  'js/games/sudoku.js',
  'js/games/sudokubank.js',
  'js/games/slidelevels.js',
  'js/games/nonogram.js',
  'js/games/nonopics.js',
  'js/games/bubbles.js',
  'js/games/bubblesart.js',
  'js/games/chimes.js',
  'js/games/slalom.js',
  'js/games/slalomart.js',
  'js/games/slalompaper.js',
  'js/games/slalomskier.js',
  'js/games/slalomsnow.js',
  'js/games/slalomcards.js',
  'js/games/slalommap.js',
  'js/games/slalomedges.js',
  'js/games/slalomcrest.js',
  'js/games/walls.js',
  'js/games/pinball.js',
  'js/games/pinballrules.js',
  'js/games/pinballsky.js',
  'js/games/pinballart.js',
  'js/games/pinballfx.js',
  'js/games/pinballprogress.js',
  'js/games/pinballreal.js',
  'js/games/powder.js',
  'js/games/powderhill.js',
  'js/games/marblerun.js',
  'js/games/marblecourses.js',
  'js/games/marbleart.js',
  'js/games/escape.js',
  'js/games/escapeart.js',
  'js/games/escapedata.js',
  'js/games/escaperooms.js',
  'js/games/dominoes.js',
  'js/games/dominoesart.js',
  'js/games/dominoesrules.js',
  'js/games/checkers.js',
  'js/games/checkersart.js',
  'js/games/reversi.js',
  'js/games/reversiart.js',
  'js/guides/reversi.js',
  'js/games/liarsdice.js',
  'js/games/hearts.js',
  'js/games/heartsrules.js',
  'js/games/liarsdicerules.js',
  'js/games/liarsdiceart.js',
  'js/games/liarsdicesound.js',
  'js/games/blueribbon.js',
  'js/games/blueribbonart.js',
  'js/games/chess.js',
  'js/games/chessart.js',
  'js/games/chessrules.js',
  'js/games/go.js',
  'js/games/goart.js',
  'js/games/gorules.js',
  'js/solve/go.js',
  'js/games/backgammon.js',
  'js/games/backgammonart.js',
  'js/games/backgammonrules.js',
  'js/solve/backgammon.js',
  'js/solve/backgammonnet.js',
  'assets/fonts/libre-caslon-text-latin-400-normal.woff2',
  'assets/fonts/libre-caslon-text-latin-400-italic.woff2',
  'assets/fonts/libre-caslon-text-latin-700-normal.woff2',
  'assets/fonts/im-fell-english-latin-400-normal.woff2',
  'assets/fonts/im-fell-english-latin-400-italic.woff2',
  'assets/img/card-back.svg',
  'assets/img/felt.png',
  'assets/img/orrery/paper.webp',
  'assets/img/pond/back.webp',
  'assets/img/pond/face-c.webp',
  'assets/img/pond/face-d.webp',
  'assets/img/pond/face-h.webp',
  'assets/img/pond/face-s.webp',
  'assets/img/pond/court-c.webp',
  'assets/img/pond/court-d.webp',
  'assets/img/pond/court-h.webp',
  'assets/img/pond/court-s.webp',
  'assets/img/pond/water-day.webp',
  'assets/img/pond/water-night.webp',
  'assets/icons/favicon.svg',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/sounds/frog.mp3',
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
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('arcade-') && k !== CACHE) || (k.startsWith('arcade.audio.') && k !== AUDIO)).map(k => caches.delete(k))))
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

// A recording: the stored copy if there is one, else from the network, and stored.
async function recording(request) {
  const cache = await caches.open(AUDIO);
  const stored = await cache.match(request.url);
  if (stored) return stored;
  const res = await fetch(request.url);
  if (res.status === 200) await cache.put(request.url, res.clone());
  return res;
}

self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(/\/audio\/.+\.m4a$/.test(url.pathname) ? recording(req) : respond(req));
});
