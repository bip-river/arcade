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
| `scores.mjs` | Scores: the early switch, the sound sheet with its shelf, choosing a Score, playing Klondike with one on, and a short game recorded inside the page to check it sounds and is not too loud |
| `deals.mjs` | No new deal in the running app is one the app can prove hopeless; time to deal; no-guess Mines; FreeCell refuses an unwinnable number |
| `tilt.mjs` | The tilt test under About, with Chrome's pretend motion sensor |
| `hints.mjs` | The Hint button in every game; following hints alone to a win; Klondike's dead-end notice and the streak |

Screenshots go to `$SHOTS` (default `/tmp/shots`). Look at them; layout is judged by eye.

## Presenting options to Jack

Jack chooses look, sound and motion from concrete options shown in chat, before anything is committed.

- `tools/audition/synth.mjs`: instruments as plain arithmetic, a Freeverb-style hall, WAV writer. `demo.mjs` and `demo2.mjs` record the same 25-second "hand" on each instrument at matched loudness and encode .m4a files (ffmpeg) into `$OUT` (default `/tmp/audition`). To audition a new instrument, add it to `synth.mjs` and a line to a demo.
- `tools/audition/synth2.mjs` and `demo3.mjs`: the second audition, nine more instruments (Sounds 9 to 17).
- `tools/audition/music.mjs`: three ways the same stretch of play could sound (Music 1 to 3): as now, a written tune, moving harmony.
- `tools/audition/scores.mjs`: the Score auditions, now twelve (Scores 7 to 12 are Cathedral, Harbour, Sunday, Veranda, Neon and Nocturne, built for the kinds of music Jack said were missing). It began as six **Scores** (several instruments sharing the music the player makes), Parlour, Cabinet, Music Box, Barn Dance, Overture, Bronze. (Trio, with brushes built from hiss, was dropped after Jack found it harsh; Overture, an orchestra made entirely of recordings, is the model for "deep and rich".) After Jack approved Overture's depth, the other five were reworked to the same plan (three sections that move on as cards go home, harmony that moves at the end of each phrase, a held singing line, warmth where a phone speaker can play it); those are the "v2" files he was sent. Run with `STEMS=1` to see each instrument's own brightness: a whole-Score figure hid the harsh brush, so every part is now checked by itself. Loudness is matched on what an iPhone speaker can play (above about 200 Hz), since that is what Jack listens on. All set to the same session (`session.mjs`). Read the comment at its top for how a Score works (lead, bass, bells, ornament, the band's answer, the pulse that follows the player's pace, filling out as cards go home, the win). Prints each part's share of the sound and how bright the result is.
- `tools/audition/synth3.mjs`: the voices built in code for those Scores (game-chip voices including a soft thump and a held chord voice, music box, glockenspiel, banjo, mandolin, bronze bars, kettles and gongs; the brushes are kept only as a record and are not to be used).
- `tools/audition/sampler.mjs` and `fetch-samples.sh`: recordings of real instruments, used where they sound better than a model (harp, string sections bowed and plucked, solo violin, clarinet, flute, horn, timpani, glockenspiel, upright bass, grand piano). The recordings are public domain (CC0) from VSCO 2 Community Edition and VCSL by Versilian Studios, fetched from GitHub into `$SAMPLES` (default `/tmp/arcade-samples`) and **not kept in this repo**. Run `fetch-samples.sh` before `scores.mjs`. The sampler measures each recording's real pitch, because the libraries number octaves differently.
- `tools/design/emblems.mjs` and `tools/browser/scoremenu.mjs`: a small drawing for each of the twelve Scores, the collections they sit in, and three mock-ups of the sound menu once it holds Scores (Menu D two pages, Menu E by collection, Menu F a shelf), drawn over the running app. Shown to Jack on 2026-12-06; build nothing until he chooses.
- `tools/design/icons.mjs` and `tools/browser/soundmenu.mjs`: instrument drawings and three mock-ups of a redesigned sound menu (Menu A to C), drawn over the running app.
- `tools/audition/port-check.mjs`: confirms `js/core/instruments.js` produces the same samples as the auditioned prototypes.
- `tools/browser/themes.mjs`: dresses the live app in alternative CSS and makes comparison sheets (needs Python with Pillow). Holds the four looks Jack declined in December 2026.
- `tools/browser/motion.mjs`: records short screen videos of motion styles (needs ffmpeg with libx264).

## Deals (`tools/deals/`)

- `dealt.mjs [deals]`: what the dealing rule lets through. For each card game: how many shuffles are passed over as provably hopeless, how long the check takes, and (by a much longer search) how the deals that are dealt divide into winnable, unwinnable and unsettled. Slow: a few minutes.
- `golf-settle.mjs`: how quickly Golf deals are settled at growing search limits; the measurement behind the limits in `hopeless()` in `js/games/golf.js`.
- `mines-rates.mjs [boards]`: how many random Mines boards need no guess, how many of those need the thorough step, and how long it takes to find one.
- `deep-klondike.mjs [deals]` and `deep-pyramid.mjs [deals]`: how many more deals a search 10 and 100 times longer settles. This is the measurement behind the "deals lean easier" discussion that ended winnable-only dealing.
- `make-spare.mjs [how many]`: rewrites `tests/fixtures/winnable-deals.mjs`, a list of deals known to be winnable that the tests use. Run it again if a deal function, a game's rules or a solver changes; `npm test` fails if any listed deal stops being winnable.
