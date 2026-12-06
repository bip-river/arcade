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
| `offline.mjs` | Service worker caches every file; all games open with the server gone |
| `sound.mjs` | Renders every sound on every instrument and measures it; drives the Sound sheet |
| `live.mjs` | Plays every sound live on every instrument, with bursts and switches |
| `glide.mjs` | Card motion timings and deal length |
| `fidelity.mjs` | Plays the audition hand through the app and compares with the recordings |
| `measure.mjs` | Level, length, rise time and brightness of each sound |
| `limiter.mjs` | Measures the safety limiter's lift (`LIMITER_LIFT` in sound.js) |
| `deals.mjs` | Every new deal in the running app is shown winnable; time to find each; no-guess Mines; FreeCell refuses an unwinnable number |
| `tilt.mjs` | The tilt test under About, with Chrome's pretend motion sensor |
| `hints.mjs` | The Hint button in every game; following hints alone to a win; Klondike's dead-end notice and the streak |

Screenshots go to `$SHOTS` (default `/tmp/shots`). Look at them; layout is judged by eye.

## Presenting options to Jack

Jack chooses look, sound and motion from concrete options shown in chat, before anything is committed.

- `tools/audition/synth.mjs`: instruments as plain arithmetic, a Freeverb-style hall, WAV writer. `demo.mjs` and `demo2.mjs` record the same 25-second "hand" on each instrument at matched loudness and encode .m4a files (ffmpeg) into `$OUT` (default `/tmp/audition`). To audition a new instrument, add it to `synth.mjs` and a line to a demo.
- `tools/audition/synth2.mjs` and `demo3.mjs`: the second audition, nine more instruments (Sounds 9 to 17).
- `tools/audition/music.mjs`: three ways the same stretch of play could sound (Music 1 to 3): as now, a written tune, moving harmony.
- `tools/design/icons.mjs` and `tools/browser/soundmenu.mjs`: instrument drawings and three mock-ups of a redesigned sound menu (Menu A to C), drawn over the running app.
- `tools/audition/port-check.mjs`: confirms `js/core/instruments.js` produces the same samples as the auditioned prototypes.
- `tools/browser/themes.mjs`: dresses the live app in alternative CSS and makes comparison sheets (needs Python with Pillow). Holds the four looks Jack declined in December 2026.
- `tools/browser/motion.mjs`: records short screen videos of motion styles (needs ffmpeg with libx264).

## Winnable deals (`tools/deals/`)

- `deep-klondike.mjs [deals]` and `deep-pyramid.mjs [deals]`: how many more deals a search 10 and 100 times longer settles. This is the measurement behind the "deals lean easier" discussion.
- `make-spare.mjs [how many]`: rewrites `js/solve/spare.js`, the list of pre-checked deals the app uses if its own search for a winnable deal runs long. Run it again if a deal function, a game's rules or a solver changes; `npm test` fails if any listed deal stops being winnable.
