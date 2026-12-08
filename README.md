# Arcade

Classic card and puzzle games in one web app that installs to an iPhone home screen and also runs in any desktop browser. Plain HTML, CSS and JavaScript: no build step, no dependencies, nothing to compile.

## Play

- **In a browser:** <https://bip-river.github.io/arcade/> (after GitHub Pages is turned on; see below).
- **On iPhone:** open that address in Safari, tap **Share**, then **Add to Home Screen**. It then opens full screen from its own icon and works with no signal.
- Every game saves after each move, so closing the app never loses your place. Saves and statistics live on the device; the home-screen app and Safari keep separate copies.

## Games in this release (0.8.1)

| Game | What is in it |
| --- | --- |
| Klondike | Draw one or draw three, standard timed scoring, undo, Finish button once a deal cannot be lost |
| FreeCell | Numbered deals 1 to 1,000,000 using the long-established numbering (game 617 here is the well-known game 617), run moves, safe auto-play, "no moves left" detection |
| Pyramid | Pairs that make 13, two redeals, tap-tap or drag to pair |
| Golf | Classic rules, plus an easier option where kings and aces connect |
| Mines | Beginner, Intermediate, Expert; first dig always safe; no board needs a guess; press and hold to flag |
| 2048 | Swipe or arrow keys, one-step undo |
| Mahjong | Tiles taken off in matching pairs. Four shapes of 84 tiles made for a tall phone screen (Tower, Steps, Gate, Castle), tiles drawn plainly so they read small, every deal clearable, undo all the way back, Shuffle when stuck |
| Pipes | Lay pipe from a row of five coming pieces before the water gets there. Boards in a run, each asking for a longer pipe and giving less time: a countdown, then water that flows by itself, a little faster each board. Any interruption holds the water until you tap |
| Blocks | Shapes of two, three and four squares fall into a well nine wide; a full row clears. Three shapes to come are shown, Keep sets one aside, and the game speeds up every eight rows. The first real-time game: any interruption pauses it until you tap |
| Labyrinth | Tilt the phone to roll a steel marble through a maple board with walnut walls, past the holes, into the cup. Boards in a numbered ladder, each made from its number, so board 12 is the same for everyone. A fall starts the board again with the clock running. Without tilt, drag on the board or use the arrow keys |
| Cat & Mouse | Push rows of blocks to shut in the cats. Cats step on a steady beat, quicker on later boards; a cat shut into three squares or fewer is caught. Three lives a board. A series of 60 boards, then fresh ones; swipe, tap or arrow keys |
| Sliding blocks | Wooden blocks in a 6 by 6 yard, each sliding only along its length; slide them aside until the red block can leave by the gap. A ladder of 1,279 levels from 3 moves to 50, each with its exact fewest moves; play any level at any time; undo all the way back |
| Bubbles | Shoot colored bubbles up into the field: drag to aim, let go to shoot, bounce off the walls. Three of a color touching pop, and bubbles left hanging drop. Only a shot that pops nothing costs a miss, and when the misses run out the ceiling comes down a row. Boards in a run, each with more to clear. No clock |
| Slalom | A skier heads down a snowy slope, steered by sliding a thumb, between the two flags of each gate and around trees and rocks. Twelve set courses on a clock, where a missed gate adds three seconds, with bronze, silver and gold medal times and the ghost of your best run to race. Courses 7 to 11 each bring one new thing (single flags, deep snow, ice, tight pairs of gates, jumps over logs) and course 12 has them all. One more course is new every day. An open hill never ends and allows three misses or falls. Any interruption holds the run until you tap |
| Walls | Balls bounce around a window. Swipe to grow a wall both ways from your finger; when it sets, every part with no ball in it is fenced off and turns to stained glass. Fence off 75% to clear a board; each board adds a ball. A ball that hits an end still growing breaks it and costs a life |
| Powder | Skiing and snowboarding steered by tilting the phone, seen from behind the rider. Skis turn quickly and brake as they turn; a board turns slowly and keeps its speed. An endless mountain (three falls, best distance) and three set runs on a clock (Meadow, Glades, Chute). Plays by thumb or arrow keys when there is no tilt |
| Marble run | Tilt the phone to roll a marble down a raised track to the cup, against the clock. The course is seen at an angle, so its drops show: open edges, brass rails, slopes, pegs, holes, narrow parts, shortcuts and turning brass arms; fall and the marble comes back to the last ring. Race all eight courses on a countdown, where time left at the cup carries to the next course, or play one course for a best time and its brass time. Plays by drag or arrow keys where there's no tilt |
| Escape | Thirty stone rooms by lantern light, each a puzzle of keys, doors, gates and switches. Steered by leaning the phone: the walker walks where you lean and stops when the phone is level. A finger or the arrow keys do the same. A key opens one door of its color; a switch flips every gate. Undo all the way back; any interruption waits for a tap |
| Liar’s Dice | Against one to three computer players (Easy, Medium, Hard) or with friends on one phone, where a cover hides the dice while the phone changes hands. Bid on all the dice at the table, raise or call “Liar!”; a wrong call costs a die and the last player with dice wins. 1s are wild. “Spot on” says the bid is exactly right: right, and every other player loses a die. Played at a table seen from your seat: three regulars (Ada, Finn, Mara) with faces that change only with what the whole table can see, leather cups, dice with some weight. A round's roll shakes itself unless you take hold of your cup; when a bid is challenged the cups come off one seat at a time while the count climbs (a tap lifts the rest). With friends your dice stay under your cup: press and hold it to look. Dice rattle in the cup at each roll. No stakes of any kind. Hint gives a move and the odds behind it |

Still to come: a mystery game against the computer; then, if they earn their place, Pinball and Marbles.

## Deals

Deals are plain shuffles. They are not picked for being winnable, so they are not made easier, and some cannot be won. The one exception: a deal the app can prove hopeless on the spot is passed over.

- **Klondike.** A quick search looks for a win. If it finds none, every legal line is tried; if that runs out without a win, the deal is hopeless and another shuffle is dealt. Few deals are small enough to settle this way: fewer than 1 in 100 at draw one and about 1 in 15 at draw three. Of the deals dealt, at least 9 in 10 can be won at draw one and at least 8 in 10 at draw three.
- **Pyramid.** A deal is passed over when a card can never be removed: all four of the cards that pair with it lie above or below it in the pyramid, so one of the pair would always have to go first. About 1 shuffle in 7. Of the deals dealt, about 8 in 10 can be cleared.
- **Golf.** Every line of play is tried, up to a limit. By the classic rules about five shuffles in six cannot be cleared; around two thirds of all shuffles are shown hopeless in the moment allowed and passed over, which leaves about half of the deals dealt clearable. With kings and aces connecting, about 1 shuffle in 8 is passed over and nearly every deal dealt can be cleared. Golf is the one game where a longer check would settle every deal; see `tools/deals/golf-settle.mjs`.
- **The check is given a moment** (150 thousandths of a second). If it runs out, the next shuffle is dealt unchecked.
- **Mines.** After the first dig, a board never needs a guess. Most squares fall to what a careful player uses (a number whose mines are all found, two neighbouring numbers compared, counting the mines left), but boards are also allowed that need longer chains of thought: a square counts as workable if it is clear in every arrangement of mines that fits the numbers showing. About 1 expert board in 4 has such a step; on the smaller levels, about 1 in 20 to 1 in 40.
- **Mahjong.** The one game where every deal is known to be clearable. Tiles are laid by a plain shuffle (four each of 21 of the 36 kinds), and the shuffle is kept if a quick search finds a way to clear it; about 9 shuffles in 10 are kept. Nearly all the rest are not shown to be lost, only not settled in the moment allowed, so the deals lean very slightly towards boards whose way through is quicker to find. `tools/deals/mahjong.mjs` measures it.
- **Cat & Mouse.** Boards are laid at random and kept only if a search finds a way to catch every cat. The search plays at a fixed pace (two moves of the mouse to each step of the cats), so on the beat its way through is a guide, not a promise. `tools/deals/catmouse.mjs` makes the tables: the series of 60, and 240 fresh boards (about 1 layout in 6 of the hardest kind is kept).
- **Sliding blocks.** Not dealt but made ahead: `tools/deals/slide-levels.mjs` lays blocks at random, improves a yard a block at a time, charts every position its blocks can reach, and keeps the position farthest from a way out. The ladder in `js/games/slidelevels.js` takes those in order of fewest moves. Every level can be solved, and no position in a level is a dead end.
- **FreeCell.** Of the first million numbered games, eight cannot be won (11982, 146692, 186216, 455889, 495505, 512118, 517776, 781948). They are never dealt, and are refused if chosen by number.

Until version 0.6.0 only deals with a known win were dealt. That leaned towards easier deals, because a deal whose win was found quickly was the one kept.

The solvers are in `js/solve/`; `js/core/deals.js` deals. `tools/deals/dealt.mjs` measures what the rule lets through.

## Scores

A Score is several instruments sharing the music the player makes: a placed card is the next note of the tune, the stock moves the harmony, a card going home rings bells, and the band keeps time at the player's own pace. Eleven are in the app, each approved by ear from recordings.

- **On the Sound sheet for everyone.** A shelf of Scores sits above the single instruments, and under the shelf the chosen Score's lead instrument, which can be swapped for any single instrument built in code. A new player still starts with the single soft piano; nothing is fetched until a Score is chosen.
- The eleven, as shelved: Parlour; Overture, Nocturne; Music Box, Cathedral; Barn Dance, Harbour; Sunday, Veranda; Cabinet, Neon. Each is one object in `js/scores/` (parts, three sections of chords and phrases, and hooks for each thing a game reports).
- The engine is `js/core/score.js` (which notes sound; no sound of its own) and `js/core/scoresound.js` (the loudspeaker). Instruments are built in code (`js/core/voices.js`, `js/core/instruments.js`) or are recordings of real instruments (`js/core/recordings.js`).
- **Fast play.** Moves less than 0.42 s apart are a run. In a run nothing already sounding is cut: the player's own notes all sound, the band holds its answer until the run is over, parts that keep the beat (`pulse: true`) keep their own pace instead of striking on every tap, a stock turned fast gets a short bass note per turn while the harmony keeps its own step, and cards flying home ring one bell each.
- **The music builds.** Games report how far along they are (Klondike: cards turned up and cards home; 2048: the largest tile), and play itself counts for something, so a long game with nothing home still moves on. From that the engine takes the section (three), a stage from 0 to 5 that the Scores use to thicken chords and fills (`voices()` and `fills()` in `js/scores/shared.js`), a swell that brings the band up under the tune, an instrument's first entries eased in, and near the end a `crown`: the tune doubled an octave up.
- **Endings.** Each Score has five endings for a won game and five for a lost one: the one it writes for itself (`win`, `over`) and four of each written once in `js/scores/endings.js` as harmony and a line, played by each Score's own instruments (its `cast`). They come round in shuffled order, all five before any repeats. In the Sound sheet, "Hear each game sound", tapping "Game won" or "No moves left" again plays the next.
- **Recordings.** Nine Scores use them: 152 single notes, 7.2 MB, in `audio/` (public domain; `audio/README.md` says where they come from). They are not part of the app's own offline files. The chosen Score's are fetched when it is chosen (and again at each launch, from the offline store); the service worker keeps every recording it is asked for, in a cache of its own that survives new releases; and once a Score has ever been chosen, twelve seconds after launch, the app fetches them all once so every Score works offline. Only the chosen Score's recordings are held decoded in memory (up to about 45 MB, for Overture). Until a Score's recordings arrive, the single instrument plays.
- With a Score on, menu taps make no sound.
- `tools/audition/scores.mjs` plays these same definitions, through the same engine, into recordings: that is how a Score, or a change to one, is shown to Jack before it ships. It also measures: how the music builds over a whole game, and every ending's loudness and peak.

## Hints

Every game has a **Hint** button (and the H key on a desktop).

| Game | What a hint shows | What stands behind it |
| --- | --- | --- |
| Klondike, Pyramid, Golf | The card to move, raised, and where it goes, ringed. For a card still in the stock: "Turn the stock until the 7 of hearts shows." | A solver: the move is the first step of a line that wins. It is worked out knowing every card, including hidden ones. |
| FreeCell | A move you can make | No solver. It prefers a card home, a card out of a cell, and a run that empties a column, but does not judge whether the move is good. |
| Mines | A square that is safe, the number that proves it, and any square that number already proves to be a mine. For a harder step it rings the numbers beside the square and says it is safe in every way the mines can fit | The same reasoning the boards are built to need |
| 2048 | A direction to slide | A rule of thumb: keep the board open and the biggest tile in a corner |
| Mahjong | A pair to take, ringed, with the kind of choice it is: safe because every tile of its kind is free; one of three free, where it matters which two go; or a step on a winning line | A search that knows every tile, including the hidden ones. The line that showed the deal could be cleared is carried along from move to move, so the pair shown keeps the board clearable. If the board can no longer be cleared, it says so. |
| Pipes | A square for the next piece, ringed, and why: it fits the end of the pipe, it replaces a dry piece that doesn’t connect, it can wait a square beyond the end, or it belongs out of the way. Once the pipe is long enough it says so | A search over the five pieces showing: lay each at the end of the pipe or set it aside, keeping the plan that makes the longest pipe still leading into open space. It doesn’t plan a whole route, and it ignores the clock. A player who only follows it at 1.5 seconds a piece clears about four boards |
| Blocks | A place for the falling shape, outlined, and why: it completes rows, it sits flat, it covers no gap, or it leaves the fewest gaps | Every place a straight drop can reach, weighed by the stack it leaves (rows cleared, covered gaps, height, bumps) and by the best place the next shape would then have. It ignores Keep, slides under an overhang and the clock. A player who only follows it, with no clock, never fills the well: about 790 rows in 2,000 shapes (`tools/deals/blocks.mjs`) |
| Labyrinth | Route: the way through, dotted, for five seconds | The shortest way across the board's squares, bent around any hole that sits on it. A test follows it with a simple steady hand on boards 1 to 40 and reaches the cup without a fall |
| Cat & Mouse | An arrow from the mouse: the first move of a way to shut a cat in, and about how many moves it takes; or a move that keeps out of reach | A search that tries first the positions where the cats have least room. The cats don't wait, so it is a guide |
| Sliding blocks | The block to slide, ringed, with an outline where it goes, what the move is for (the way is clear; the block is in the red block's way; it makes room) and how many moves are left at best | A chart of every position the level's blocks can reach, each with its exact distance from a way out. The move shown is always on a shortest way out from where the player is. |
| Bubbles | The shot to make, drawn as a whole path with its landing spot, and why: it pops a group, it pops one that others hang from, the waiting bubble is the one to use (swap), or nothing pops and the bubble should go beside its own color or high out of the way | A sweep of every aim from the launcher, flown by the same rules as a real shot. It takes the shot that clears the most now (a dropped bubble counts double), preferring a straight shot and room for error. It doesn’t look past this shot |
| Slalom | A dotted line through the next four gates, and the one thing that matters most on the way to the next: which flag to pass near, which side of a single flag, to line up for a ramp or for ice, or that the straight way clips deep snow | The line a racer takes: through each gate on the side the following gate is on, so the next turn starts sooner. A clean run along it sets each course's medal times. It doesn’t steer |
| Walls | Stops the balls and shows a wall as a dashed line, with how much it fences off | Every other square is tried, across and up and down, on a copy of the game run forward until the wall sets or breaks. The rules are exact, so the trial is what will happen. It shows the wall that fences off the most with neither end broken, and it is right for that instant only. A game that uses it sets no best score |
| Powder | Line: gold dots down a way through that is always clear, for six seconds | Every hill is made around one clear line; the trees and rocks are placed off it. It isn’t the fastest way |
| Marble run | Look ahead: the screen travels down the rest of the course to the cup and back while the clock waits | No search: in a game of touch, the help is seeing what's coming |
| Escape | The next key, door or switch on the way out, ringed, with the squares to walk marked, and why. It warns when a key has two doors to choose from, and says so when there is no way out from here | A search of everything that can still happen in the room from where the walker stands, for the way out that needs the fewest keys, doors and switches |

- When no winning line is found in the time allowed, the hint says so and shows a move that can be made.
- When every line has been tried and none wins, the hint says the deal cannot be won from here. If the deal could not be won even before a card was played, it says that instead, since Undo would not help.
- **Klondike announces a dead end** ("No winning moves left") as soon as it is certain: after a move, if every legal line from there has been tried and none wins. Only small dead ends are settled this way; a lost position with many moves left is not announced.
- Undoing out of a dead end keeps a winning streak. The deal counts as lost when it is given up.
- Hints cost nothing in score or statistics.

## Sound

Every sound in every game is a note, or a few notes, played on one instrument (or, with a Score chosen, a part in that Score's music). The single instruments use no audio files: each note is worked out in code.

- **One scale.** All notes come from a single five-note scale (D major pentatonic), so whatever overlaps is in tune. A card going to a foundation plays one step higher for each rank, ace to king.
- **Thirteen instruments.** Soft piano (the default), singing bowls, electric piano, flute, Native American-style flute, shakuhachi, harp, handpan, mountain dulcimer, kalimba, koto, classical guitar and glass armonica. They were chosen by ear from recorded samples, and the app runs the same arithmetic that made those samples (`js/core/instruments.js`). One change since: the two breathy flutes have far less breath in them than when auditioned (see the note above `blown()` there).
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
| Mahjong | Tap two free tiles that match | Click; `U` or Ctrl+Z undoes, `N` new game, `H` hints |
| Pipes | Tap a square to lay the next piece; tap a dry pipe to lay over it. Any pause waits for a tap | Click; `N` new game, `H` hints, `F` flow, space to go on |
| Blocks | Drag sideways to slide, tap to turn, drag down to lower, swipe down to drop. Any pause waits for a tap | Arrow keys or W A S D (up turns, down lowers), space drops, `K` keeps, `H` hints, `P` pauses, `N` new game |
| Labyrinth | Tilt; or drag on the board to lean it. Any pause waits for a tap | Arrow keys or `W` `A` `S` `D` to lean; space to start, `R` restart, `H` route |
| Cat & Mouse | Swipe, or tap a square, to step that way | Arrow keys or WASD; `U` or Ctrl+Z undoes, `R` starts the board again, `H` hints |
| Sliding blocks | Drag a block along its length | Drag with the mouse; `U` or Ctrl+Z undoes, `R` resets, `L` picks a level, `H` hints |
| Bubbles | Drag to aim and let go to shoot, or tap where the bubble should go. Let go below the launcher to call a shot off. Tap the waiting bubble to swap | Click or drag; left and right arrows aim (Shift for fine), space shoots, `S` swaps, `N` new game, `H` hints |
| Slalom | Slide a thumb left or right anywhere on the snow; the skier follows. Any pause waits for a tap | Left and right arrows steer; `N` new run, `H` hints, space to go on |
| Walls | Swipe across or up and down from where the wall should start. A touch on a wall moves to the open square beside it. Any pause waits for a tap | Drag with the mouse; `N` new game, `H` hints, `P` pauses, space to go on |
| Powder | Tilt left or right to steer; tap the hill to pause. Without tilt, slide a thumb left or right | Arrow keys or A D steer, space pauses and goes on, `N` new run, `H` shows the clear line |
| Marble run | Tilt the phone; however it's held at the tap to go is level. Or drag anywhere | Arrow keys or W A S D; space to go, `R` restarts or starts a new race, `H` looks ahead |
| Escape | Lean the phone to walk; Level sets how you hold it as standing still. Or drag a finger. Any pause waits for a tap | Arrow keys or W A S D walk; `U` or Ctrl+Z undoes, `H` hints, space to go on |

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
js/core/score.js      Scores: decides which notes sound for what a game reports (no sound of its own)
js/core/scoresound.js Scores: turns those notes into sound
js/core/voices.js     instruments built in code for the Scores
js/core/recordings.js recordings of real instruments: fetching, decoding, finding the nearest note
js/core/soundart.js   line drawings for the sound sheet
js/scores/            the Scores themselves, a file for each collection (index.js lists them)
audio/                the recordings (README.md there says where they come from)
js/core/instruments.js the thirteen instruments and the hall, as plain arithmetic
js/core/marble.js     a marble on a board (rolling, walls, holes) for the tilt games; steer() in motion.js feeds it
js/core/store.js      saved games, options, statistics (localStorage)
js/core/deals.js      deals a plain shuffle, passing over any that is provably hopeless
js/core/motion.js     phone tilt, for games to come; feeds the tilt test under About
js/core/realtime.js   the loop real-time games share: fixed steps, holds, beats, the Tap to go banner
js/core/motion.js     phone tilt: asks for motion, the level the player set, lean from tilt, touch or keys
js/core/marble.js     a marble on a board: rolling, walls and holes, for the tilt games with a ball
js/games/marblecourses.js  Marble run's courses and rules (the track and its heights, falls, slopes, rings, turning arms), on top of js/core/marble.js
js/solve/             solvers: Klondike, Pyramid, Golf, Mines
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

The code, art, music and sounds of this project are copyright, all rights reserved: the repository is public to read, not to reuse. See `LICENSE`, which also lists the material by others and its licences (the typeface, and the public-domain recordings in `audio/`).

## Known limits

- Portrait is the designed layout on a phone. Landscape works but cards are small.
- Some card deals cannot be won, and the app cannot always tell. See Deals above.
