# Arcade

Classic card and puzzle games in one web app that installs to an iPhone home screen and also runs in any desktop browser. Plain HTML, CSS and JavaScript: no build step, no dependencies, nothing to compile.

## Play

- **In a browser:** <https://bip-river.github.io/arcade/> (after GitHub Pages is turned on; see below).
- **On iPhone:** open that address in Safari, tap **Share**, then **Add to Home Screen**. It then opens full screen from its own icon and works with no signal.
- Every game saves after each move, so closing the app never loses your place. Saves and statistics live on the device; the home-screen app and Safari keep separate copies.

## Games in this release (0.6.0)

| Game | What is in it |
| --- | --- |
| Klondike | Draw one or draw three, standard timed scoring, undo, Finish button once a deal cannot be lost |
| FreeCell | Numbered deals 1 to 1,000,000 using the long-established numbering (game 617 here is the well-known game 617), run moves, safe auto-play, "no moves left" detection |
| Pyramid | Pairs that make 13, two redeals, tap-tap or drag to pair |
| Golf | Classic rules, plus an easier option where kings and aces connect |
| Mines | Beginner, Intermediate, Expert; first dig always safe; no board needs a guess; press and hold to flag |
| 2048 | Swipe or arrow keys, one-step undo |

Still to come: Blocks, Pipes, Cat & Mouse, Walls, Mahjong, Sliding blocks, Slalom, Bubbles; games against a computer or passed between players; games steered by tilting the phone (marbles, skiing, mazes); then Pinball.

## Winnable deals

No deal is hopeless. Every deal is checked before it is dealt.

- **Klondike, Pyramid, Golf.** A solver looks for a way to win a shuffled deal; if it finds one, that line is played through the game's own rules, and only then is the deal used. Otherwise another shuffle is tried. This takes a few thousandths of a second (Golf by the classic rules, where fewer than one deal in five can be cleared at all, takes a few hundredths).
- **What "winnable" means.** A winning line exists. In Klondike and Golf some cards are hidden, so a deal can still be lost by a reasonable choice that turns out wrong.
- **Easier on average.** The solvers stop after a set amount of searching and pass over deals they cannot settle quickly. The deals that remain lean towards those with more ways to win.
- **Mines.** After the first dig, a board never needs a guess. Mines are laid so the board can be finished using what a careful player uses: a number whose mines are all found, two neighbouring numbers compared, and counting the mines left.
- **FreeCell.** Of the first million numbered games, eight cannot be won (11982, 146692, 186216, 455889, 495505, 512118, 517776, 781948). They are never dealt, and are refused if chosen by number.

The solvers are in `js/solve/`; `js/core/deals.js` finds a deal. `tools/deals/make-spare.mjs` rebuilds the short list of pre-checked deals the app falls back on if a search ever runs long.

## Hints

Every game has a **Hint** button (and the H key on a desktop).

| Game | What a hint shows | What stands behind it |
| --- | --- | --- |
| Klondike, Pyramid, Golf | The card to move, raised, and where it goes, ringed. For a card still in the stock: "Turn the stock until the 7 of hearts shows." | A solver: the move is the first step of a line that wins. It is worked out knowing every card, including hidden ones. |
| FreeCell | A move you can make | No solver. It prefers a card home, a card out of a cell, and a run that empties a column, but does not judge whether the move is good. |
| Mines | A square that is safe, the number that proves it, and any square that number already proves to be a mine | The same reasoning the boards are built to need |
| 2048 | A direction to slide | A rule of thumb: keep the board open and the biggest tile in a corner |

- When no winning line is found in the time allowed, the hint says so and shows a move that can be made.
- When every line has been tried and none wins, the hint says the deal cannot be won from here.
- **Klondike announces a dead end** ("No winning moves left") as soon as it is certain: after a move, if every legal line from there has been tried and none wins. Only small dead ends are settled this way; a lost position with many moves left is not announced.
- Undoing out of a dead end keeps a winning streak. The deal counts as lost when it is given up.
- Hints cost nothing in score or statistics.

## Sound

Every sound in every game is a note, or a few notes, played on one instrument. There are no audio files: each note is worked out in code, so there is nothing to download or license.

- **One scale.** All notes come from a single five-note scale (D major pentatonic), so whatever overlaps is in tune. A card going to a foundation plays one step higher for each rank, ace to king.
- **Four instruments.** Soft piano (the default), singing bowls, electric piano and flute. They were chosen by ear from recorded samples, and the app runs the same arithmetic that made those samples (`js/core/instruments.js`).
- **A small hall.** Each instrument is heard in its own gentle reverb.
- **No noises.** A move that is not allowed is two low notes, not a buzz. A mine is three falling notes, not a bang.

On iPhone the sounds obey the silent switch and play over your own music or podcast instead of stopping it.

**Sound** on the launcher, or in any game's menu, sets the volume (On, Quiet, Off) and the instrument. The sheet stays open and plays a chord for each choice, so the instruments can be compared one after another. **Listen to each sound** plays every sound by name.

For anyone changing the sounds: `SOUNDS` in `js/core/sound.js` lists the notes each sound plays. The piano, electric piano and flute are worked out as samples the first time each note is needed and kept; the bowls are a few pure tones played live. `node --test` checks that every note is clean and that almost none of its energy is above 2 kHz, the band where harshness is heard. How it sounds is still a judgement for the ear.

## Look and motion

- Court cards carry an emblem instead of a portrait: a crown for the king, a coronet for the queen, a plume for the jack.
- Cards glide: a move takes about a third of a second and eases to a stop without bouncing. A card turns over in three dimensions in half a second, and lifts slightly while dragged.
- A deal sends the cards out one after another, and never takes more than about a second to get going.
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
| Card games | Tap a card to send it to the best legal place, or drag it | Click or drag. `U` or Ctrl/Cmd+Z undoes, `N` deals, `H` hints |
| Mines | Tap digs. Press and hold flags. Or switch the toolbar to Flag. Tap a satisfied number to open around it | Left click digs, right click flags, `F` switches mode, `H` hints |
| 2048 | Swipe | Arrow keys or W A S D, `H` hints |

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
js/core/sound.js      the notes each sound plays, and the player
js/core/instruments.js the four instruments and the hall, as plain arithmetic
js/core/store.js      saved games, options, statistics (localStorage)
js/core/deals.js      finds a deal that is known to be winnable
js/core/motion.js     phone tilt, for games to come; feeds the tilt test under About
js/solve/             solvers: Klondike, Pyramid, Golf, Mines; spare.js is a list of pre-checked deals
js/games/             one file per game, plus registry.js (the launcher list)
tests/                Node tests; no browser needed
tools/                browser checks and audition tools (see tools/README.md)
```

Each game file keeps its rules as plain functions at the top (no screen code), which is what the tests exercise.

### Adding a game

1. Add `js/games/<name>.js` exporting a default class with `start()`, `destroy()` and `menu()`.
2. Add it to `js/games/registry.js`.
3. Add every new file to `FILES` in `sw.js`.

### Releasing a change

1. Bump `VERSION` in both `js/main.js` and `sw.js`. `npm test` fails if the two differ or if a file is missing from the offline list.
2. Run `npm test`, then the browser checks in `tools/browser/` (see `tools/README.md`).
3. Push to `main`. Pages publishes in about a minute; `curl -s https://bip-river.github.io/arcade/sw.js | grep VERSION` confirms it.

## Names, art and licences

The rules of these games are long-standing and widely implemented. The artwork here (cards, suits, icons, tiles) was drawn for this project, and games carry generic names. The typeface is Libre Caslon Text, used under the SIL Open Font License (`assets/fonts/OFL.txt`).

## Known limits

- Portrait is the designed layout on a phone. Landscape works but cards are small.
- "Winnable" means a winning line exists, not that every sensible line wins. See Winnable deals above.
