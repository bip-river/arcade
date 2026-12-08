#!/bin/bash
# Makes the CHiAKi recordings the Scores play: a singer made by a neural singing voice
# (DiffSinger), rendered once here and shipped as recordings, like the instruments.
#   SAMPLES=/tmp/arcade-samples tools/audition/chiaki.sh
# CHiAKi (https://chiaki.ch/character/chiaki): songs made with her may be used and sold,
# in games and apps too, with the credit "Vocal: CHiAKi (DiffSinger)" (given in the app's
# About box). Her terms come with the app, in Singers/Chiaki/terms.txt.
# Needs the official OpenUtau-Chiaki build for Linux (x64, ~830 MB; it has her inside and a
# command-line OpenUtau.Cli), ffmpeg and node. Rendering runs on the CPU, a minute or two.
#
# The sound (Jack, 2026-12-08, take 2 of three, "clearer, tuned naturally"): less breath
# (brec -40), a little more tension (tenc 15), her pitch held closer to the note (pexp 40),
# 50 diffusion steps; then noise taken out, less 300 Hz, more 3.2 kHz, a de-esser and
# gentle compression.
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$SAMPLES/src/chiaki"
if [ ! -x "$APP/OpenUtau.Cli" ]; then
  mkdir -p "$APP"
  curl -sSLf https://github.com/chiakich/OpenUtau-chiaki/releases/latest/download/OpenUtau-Chiaki-linux-x64.tar.gz | tar xz -C "$APP"
fi
W="$SAMPLES/src/chiaki-work"; mkdir -p "$W"
# Held "ah", a whole note each, every other semitone from C4 to A#5, a rest between.
node -e '
const N = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"], nm = m => N[m % 12] + (Math.floor(m / 12) - 1), notes = [];
for (let m = 60; m < 84; m += 2) notes.push(["ah", nm(m), "1/1"], { rest: "1/2" });
const head = { bpm: 66, singer: "Chiaki", phonemizer: "OpenUtau.Core.DiffSinger.DiffSingerEnglishPhonemizer" };
require("fs").writeFileSync(process.argv[1] + "/held.json", JSON.stringify({ ...head, notes }));
// Pond: the last line of the koi theme with its words, for a won game (words: Claude, 2026-12-08, kept by Jack)
const line = [["bring","C5","1/4"],["me","A4","1/4"],["home","G4","1/4"],["bring","A4","3/8"],["me","E4","1/8"],["home","D4","7/8"]];
require("fs").writeFileSync(process.argv[1] + "/pondwin.json", JSON.stringify({ ...head, notes: line }));
' "$W"
POLISH="afftdn=nr=10:nf=-50,highpass=f=90,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=2,deesser=i=0.4,acompressor=threshold=-20dB:ratio=2.5:attack=15:release=200:makeup=2"
for v in held pondwin; do
  "$APP/OpenUtau.Cli" ustx "$W/$v.json" --out "$W/$v.ustx" > /dev/null
  "$APP/OpenUtau.Cli" render "$W/$v.ustx" --out "$W/$v.raw.wav" --load-pitch untuned --seed 1 --runner cpu \
    --curve brec=-40 --curve tenc=15 --curve pexp=40 --steps 50 > "$W/$v.render.json"
  ffmpeg -loglevel error -y -i "$W/$v.raw.wav" -af "$POLISH" -c:a pcm_s16le "$W/$v.wav"
done
rm -rf "$SAMPLES/chiaki" "$SAMPLES/chiakiwin"
node "$HERE/chiaki-cut.mjs" "$W/held.wav" "$W/held.render.json" "$SAMPLES/chiaki"
# The sung line is played as recorded, at its own pitch: a "drum" to the tools (no pitch to change).
node "$HERE/chiaki-cut.mjs" "$W/pondwin.wav" "$W/pondwin.render.json" "$SAMPLES/chiakiwin" drum1
ls "$SAMPLES/chiaki" "$SAMPLES/chiakiwin"
