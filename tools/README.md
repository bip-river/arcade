# Tools for working on Arcade

None of this is loaded by the app. It is here so any session can pick up the work.

## Browser checks (`tools/browser/`)

Drive the real app in Chrome at iPhone size (simulated touch) and desktop size. Run before every release.

Setup, once per machine:

```
npm i -g playwright          # the scripts find it in the global node_modules
# Chrome is expected at /usr/bin/google-chrome (set CHROME= to change)
npm run serve                # in another shell: serves the app on :8080
```

Then from `tools/browser/`:

| Script | What it checks |
| --- | --- |
| `smoke.mjs` | Launcher loads, every game opens, no console errors |
| `cards.mjs` | Klondike, FreeCell, Pyramid, Golf: tap, drag, undo, resume, finish, win, stats |
| `grid.mjs` | Mines and 2048 on phone; mouse and keyboard on desktop |
| `views.mjs` | End-of-game dialogs and their Undo |
| `standalone.mjs` | Home Screen mode: no history entries, relaunch reopens the game |
| `offline.mjs` | Service worker caches every file; all games open with the server gone; a recorded Score chosen online plays offline, and one never fetched says so |
| `sound.mjs` | Renders every sound on every instrument and measures it; drives the Sound sheet (volume, the row of eight instruments, the listen list) |
| `live.mjs` | Plays every sound live on every instrument, with bursts and switches |
| `glide.mjs` | Card motion timings and deal length |
| `fidelity.mjs` | Plays the audition hand through the app and compares with the recordings |
| `measure.mjs` | Level, length, rise time and brightness of each sound |
| `limiter.mjs` | Measures the safety limiter's lift (`LIMITER_LIFT` in sound.js) |
| `scores.mjs` | Scores: a new player's sound sheet (the shelf, nothing fetched), choosing a Score with and without recordings, the lead row (two or three leads for each Score), "Hear each game sound" and the five endings coming round, Klondike with a recorded Score on, every Score played into a recording inside the page (loudness, peak, its lost-game ending), fast play through the app's own loudspeaker, the instruments, and stocking up the recordings |
| `suggested.mjs` | A suggested Score per game (played everywhere, Jack's choice): each game plays its suggestion until a Score is chosen in it, a choice in a game stays with that game, a launcher choice stays on the launcher, and a player from 0.10.0 hears the suggestions |
| `deals.mjs` | No new deal in the running app is one the app can prove hopeless; time to deal; no-guess Mines; FreeCell refuses an unwinnable number |
| `tilt.mjs` | The tilt test under About, with Chrome's pretend motion sensor |
| `labyrinth.mjs` | Labyrinth at phone size with the pretend motion sensor: fits, waits for a tap, rolls by tilt and by drag, a fall, Route, the cup, the next board |
| `hints.mjs` | The Hint button in every game; following hints alone to a win; Klondike's dead-end notice and the streak |
| `guides.mjs` | Strategy guides: the library on the launcher and the Strategy entry in each game's menu; Golf, Pyramid, FreeCell and Mines lessons answered wrong and right; the game in progress coming back as it was, with nothing counted; the Mines hint saying why; Klondike's and 2048's principles |
| `figures.mjs` | The pictures in the strategy guides: each draws inside its box at phone size, plays or steps through, and shows its last picture at once with Reduce Motion on; screenshots of each |
| `checkers.mjs` | Checkers: the New game sheet, play by hints against the computer (thinking in a worker), Undo, a saved game coming back, the board turning for a friend, a win and its statistics |
| `go.mjs` | Go: the New game sheet, a stone and the computer's answer, Hint, Undo, coming back to a saved game, passing into the count, marking a group dead, the result and statistics, the full board's magnifier, 13 by 13 as White, and the guide's pictures; screenshots of each |
| `opponents.mjs` | The shared parts of the Opponents games (`js/core/opponents.js`): the launcher's sections, the "New game" sheet (computer or a friend, Easy / Medium / Hard, a game's own choices), the cover for handing the phone over, and the statistics; screenshots of each |
| `tictactoe.mjs` | Tic-tac-toe: the Opponents section on the launcher, the first-visit "New game" sheet, marks drawing themselves, the computer's pause, Hint and its reason, Undo, following hints to a win over Easy, resume, twelve random games against Hard with no win, a friend game, statistics and the guide; screenshots |
| `haptics.mjs` | "Vibrate on taps": a tap that sets a piece down sends one click to the hidden switch, and other taps, swipes, the other side's moves and the setting turned off send none; the row in Sound; Android's buzz. The feel itself needs a real iPhone. `HAPTICS=switch` in front of any other check runs it the way an iPhone does |
| `chess.mjs` | Chess: the New game sheet for a first-time player, tap-tap and drag, the computer answering from its worker, Hint, Undo, promotion, a mate counted, a saved game coming back, and the three ways the board sits for two players; screenshots of each |

Screenshots go to `$SHOTS` (default `/tmp/shots`). Look at them; layout is judged by eye.

## Presenting options to Jack

Jack chooses look, sound and motion from concrete options shown in chat, before anything is committed.

- `tools/audition/synth.mjs`: instruments as plain arithmetic, a Freeverb-style hall, WAV writer. `demo.mjs` and `demo2.mjs` record the same 25-second "hand" on each instrument at matched loudness and encode .m4a files (ffmpeg) into `$OUT` (default `/tmp/audition`). To audition a new instrument, add it to `synth.mjs` and a line to a demo.
- `tools/audition/synth2.mjs` and `demo3.mjs`: the second audition, nine more instruments (Sounds 9 to 17), kept as they were auditioned. The app's versions are in `js/core/instruments.js`.
- `tools/audition/music.mjs`: three ways the same stretch of play could sound (Music 1 to 3): as now, a written tune, moving harmony.
- `tools/audition/newcomers.mjs`: instruments the app does not have yet, each alone on the same short piece ("New 1 Harpsichord.m4a" ...), with how bright each is. A new instrument is heard this way before any Score uses it.
- `tools/audition/leads.mjs`: each Score on each lead it offers ("Leads Overture.m4a": its own, then the others), with how bright each lead is by itself; `leads.mjs fit` prints the `leadTrim` that keeps a Score as loud on another lead. `loud.mjs` prints `LOUD` and `LEAD_LOUD` for `js/core/voices.js`.
- `tools/audition/scores.mjs`: plays the app's own Scores (`js/scores/`) through the app's own engine into recordings, with a tape recorder in place of the loudspeaker. To change a Score, change it in `js/scores/` and record it from here for Jack before shipping. `STEMS=1` prints how bright each part is by itself: the check that caught the brush in the dropped "Trio". It also exports `perform`, `mix`, `sound`, `save`, `fastSession` and `wholeGame` for one-off recordings.

  | `node tools/audition/scores.mjs ...` | What it does |
  | --- | --- |
  | `[name]` | "Score N Name.m4a": the 41-second Klondike session (`session.mjs`) the Scores were approved on |
  | `endings <name>` | "Endings Name.m4a": a few moves, then each of the five endings for a won game and the five for a lost one, 15 s apiece |
  | `fast <name>` | "Fast play Name.m4a": cards placed four or five a second, the stock turned fast, cards flying home |
  | `game <name>` | "Whole game Name.m4a": about two minutes from the deal to a win, for hearing the music build |
  | `build` | Prints, for each Score, loudness and number of instruments in each sixth of a Klondike-shaped game |
  | `check [name]` | Prints, for every ending early, midway and late in a game: loudness beside the play before it, peak, brightness, and what is still sounding after ten seconds |
  | `level [name]` | Prints the `level` each Score's `cast` needs so the shared endings are as loud as the Score's own (measured above 200 Hz, as a phone plays them) |
- `tools/audition/versus.mjs`: the Scores as they are now beside an earlier release (a `git worktree` of it), each played by its own engine. `cut` counts notes cut short in a run of quick moves, `build` prints loudness and instruments through a whole game with peaks, `fast` records "Fast play Name - before then after.m4a". The top of the file gives the commands. This is where the 0.10.0 figures came from (cut-short notes in fast play, 0.9.0 then 0.10.0: every Score to 0, but Neon 93 to 20).
- `tools/audition/loud.mjs`: how loud each lead instrument is (each Score's `loud`, and `LOUD` in `js/core/voices.js`), so a swapped lead plays as loud as the one it replaces. Run it after changing a lead part or an instrument.
- `tools/audition/sampler.mjs` and `fetch-samples.sh`: the original recordings of real instruments, for the audition tool and for building `audio/`. Both libraries are public domain (CC0), by Versilian Studios: VSCO 2 Community Edition and VCSL. `fetch-samples.sh` fetches the few hundred files needed into `$SAMPLES` (default `/tmp/arcade-samples`, about 150 MB, not kept in the repo); `sampler.mjs` measures each file's real pitch and plays any note from the nearest recording.
- `tools/audio/pack.mjs`: builds `audio/` (what the app ships): plays every Score for several long made-up games through the app's engine to find each recorded note that can be asked for and how much of it, then cuts, mixes to mono and compresses them, and writes `manifest.json`. Raise `PACK` there and `AUDIO` in `sw.js` together when the result changes.
- `tools/design/emblems.mjs` and `tools/browser/scoremenu.mjs`: a small drawing for each Score, the collections they sit in, and three mock-ups of the sound menu once it holds Scores (Menu D two pages, Menu E by collection, Menu F a shelf), drawn over the running app. Shown to Jack on 2026-12-06; build nothing until he chooses.
- `tools/design/icons.mjs` and `tools/browser/soundmenu.mjs`: instrument drawings and three mock-ups of a redesigned sound menu (Menu A to C), drawn over the running app.
- `tools/audition/port-check.mjs`: confirms `js/core/instruments.js` and `js/core/voices.js` produce the same samples as the auditioned prototypes (`synth.mjs`, `synth2.mjs`). The two breathy flutes are meant to differ: their breath was cut after Jack heard it as fuzz.
- `tools/browser/themes.mjs`: dresses the live app in alternative CSS and makes comparison sheets (needs Python with Pillow). Holds the four looks Jack declined in December 2026.
- `tools/browser/motion.mjs`: records short screen videos of motion styles (needs ffmpeg with libx264).

## Deals (`tools/deals/`)

- `dealt.mjs [deals]`: what the dealing rule lets through. For each card game: how many shuffles are passed over as provably hopeless, how long the check takes, and (by a much longer search) how the deals that are dealt divide into winnable, unwinnable and unsettled. Slow: a few minutes.
- `golf-settle.mjs`: how quickly Golf deals are settled at growing search limits; the measurement behind the limits in `hopeless()` in `js/games/golf.js`.
- `mines-rates.mjs [boards]`: how many random Mines boards need no guess, how many of those need the thorough step, and how long it takes to find one.
- `deep-klondike.mjs [deals]` and `deep-pyramid.mjs [deals]`: how many more deals a search 10 and 100 times longer settles. This is the measurement behind the "deals lean easier" discussion that ended winnable-only dealing.
- `make-spare.mjs [how many]`: rewrites `tests/fixtures/winnable-deals.mjs`, a list of deals known to be winnable that the tests use. Run it again if a deal function, a game's rules or a solver changes; `npm test` fails if any listed deal stops being winnable.
- `freecell-solve.mjs [from] [to] [positions]`: the FreeCell solver on numbered deals: how many it wins, proves lost or gives up on, and how long it takes. With `11982 11982 3000000` it proves that deal cannot be won (about 62,000 positions).
- `freecell-midgame.mjs [deals] [random moves] [positions]`: the FreeCell solver on positions met in play (a deal, then random legal moves): how often it says won or lost within the limit, and how long that takes. Set `DEEP=1` to run the undecided ones again with a much longer search.
- `tools/backgammon/train.mjs`: trains the Backgammon computer player by self-play and writes its numbers (see the top of the file). `tools/browser/backgammon.mjs` checks the game in a browser at phone size.
