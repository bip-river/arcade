# Arcade

Classic card and puzzle games in one web app that installs to an iPhone home screen and also runs in any desktop browser. Plain HTML, CSS and JavaScript: no build step, no dependencies, nothing to compile.

## Play

- **In a browser:** <https://bip-river.github.io/arcade/> (after GitHub Pages is turned on; see below).
- **On iPhone:** open that address in Safari, tap **Share**, then **Add to Home Screen**. It then opens full screen from its own icon and works with no signal.
- Every game saves after each move, so closing the app never loses your place. Saves and statistics live on the device; the home-screen app and Safari keep separate copies.

## Games in this release (0.3.0)

| Game | What is in it |
| --- | --- |
| Klondike | Draw one or draw three, standard timed scoring, undo, Finish button once a deal cannot be lost |
| FreeCell | Numbered deals 1 to 1,000,000 using the long-established numbering (game 617 here is the well-known game 617), run moves, safe auto-play, "no moves left" detection |
| Pyramid | Pairs that make 13, two redeals, tap-tap or drag to pair |
| Golf | Classic rules, plus an easier option where kings and aces connect |
| Mines | Beginner, Intermediate, Expert; first dig always safe; press and hold to flag |
| 2048 | Swipe or arrow keys, one-step undo |

Still to come: Blocks, Pipes, Cat & Mouse, Walls, Mahjong, Sliding blocks, Slalom, Bubbles, then Pinball and Marbles.

## Sound

Every sound is generated in code (`js/core/sound.js`); there are no audio files. The aim is a quiet card room, and three rules keep it soft:

- **Nothing bright.** Card sounds are low, muffled pats, and notes keep their energy under about 2 kHz, below the band where harshness is heard.
- **Nothing sudden.** Every sound eases in over a few milliseconds, so there are no clicks.
- **A little room.** Everything passes through a short, dark reverb.

Notes come from one five-note scale, so sounds that overlap stay in tune. On iPhone the sounds obey the silent switch and play over your own music or podcast instead of stopping it.

**Sound** on the launcher, or in any game's menu, sets the level (On, Quiet, Off), the instrument that plays the notes (Warm or Clear), and opens **Listen to each sound**, a list that plays every sound by name.

## Look and motion

- Court cards carry an emblem instead of a portrait: a crown for the king, a coronet for the queen, a plume for the jack.
- Cards turn over in three dimensions, lift slightly while dragged, and settle without bouncing.
- The felt has a faint woven texture; the card back is a lattice with a framed diamond.
- All artwork is drawn for this project. No emoji are used.

## iPhone Home Screen notes

- The app uses an opaque status bar. From iOS 26.1 on, a web app that draws under the clock gets a system blur over its top edge and a gap at the bottom, and no page setting turns that off.
- iOS reads the status bar setting only when the icon is added. After an update that changes it, delete the icon and add it again from Safari.
- Deleting the icon deletes that copy's saved games and statistics.
- Tap the version number at the bottom of the launcher for a readout of what the app can see about the screen. A screenshot of it is the fastest way to sort out a display problem.

## Controls

| | Touch | Mouse and keyboard |
| --- | --- | --- |
| Card games | Tap a card to send it to the best legal place, or drag it | Click or drag. `U` or Ctrl/Cmd+Z undoes, `N` deals |
| Mines | Tap digs. Press and hold flags. Or switch the toolbar to Flag. Tap a satisfied number to open around it | Left click digs, right click flags, `F` switches mode |
| 2048 | Swipe | Arrow keys or W A S D |

## Publish with GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**, then **Save**.
4. The site appears at `https://bip-river.github.io/arcade/` a minute or two later.

Each push to `main` republishes. When online, the app checks for new files on every launch, so an update shows up the next time you open it.

## Work on it

```
npm run serve     # http://localhost:8080
npm test          # rule checks for every game, plus offline-list checks
```

There is nothing to install for either command beyond Node and Python.

```
index.html            page shell: launcher and game screen
sw.js                 offline support (list of files to store, version)
manifest.webmanifest  home-screen name, icon, colors
css/                  app.css (shell), cards.css, mines.css, g2048.css
assets/img/           card back and felt texture
js/main.js            launcher, routing, status line, toolbar, dialogs
js/core/cards.js      card model and the table: layout, animation, tap and drag
js/core/cardgame.js   what all solitaires share: deal, undo, save, clock, stats, win
js/core/winfx.js      the bouncing-cards win effect
js/core/sound.js      every sound, generated in code
js/core/store.js      saved games, options, statistics (localStorage)
js/games/             one file per game, plus registry.js (the launcher list)
tests/                Node tests; no browser needed
```

Each game file keeps its rules as plain functions at the top (no screen code), which is what the tests exercise.

### Adding a game

1. Add `js/games/<name>.js` exporting a default class with `start()`, `destroy()` and `menu()`.
2. Add it to `js/games/registry.js`.
3. Add every new file to `FILES` in `sw.js`.

### Releasing a change

Bump `VERSION` in both `js/main.js` and `sw.js`. `npm test` fails if the two differ or if a file is missing from the offline list.

## Names, art and licences

The rules of these games are long-standing and widely implemented. The artwork here (cards, suits, icons, tiles) was drawn for this project, and games carry generic names. The typeface is Libre Caslon Text, used under the SIL Open Font License (`assets/fonts/OFL.txt`).

## Known limits

- Portrait is the designed layout on a phone. Landscape works but cards are small.
- Klondike deals are random, so some cannot be won.
