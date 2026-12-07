#!/bin/bash
# Fetches the recordings of real instruments used by the Score auditions (scores.mjs).
# Both libraries are Creative Commons 0 (public domain), by Versilian Studios:
#   VSCO 2 Community Edition   https://github.com/sgossner/VSCO-2-CE
#   VCSL                       https://github.com/sgossner/VCSL
# Only the few notes needed are downloaded (a clone without file contents, then a
# checkout of chosen paths). They land in $SAMPLES/<instrument>/<note>.wav and are NOT
# kept in this repo.   Usage: SAMPLES=/tmp/arcade-samples tools/audition/fetch-samples.sh
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
mkdir -p "$SAMPLES/src" && cd "$SAMPLES/src"
for repo in VSCO-2-CE VCSL; do
  [ -d $repo ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/$repo.git $repo
  git -C $repo config gc.auto 0
done
take() {   # take <repo> <instrument> <note> <path>
  local out="$SAMPLES/$2/$3.wav"
  [ -f "$out" ] && return 0
  mkdir -p "$SAMPLES/$2"
  git -C "$1" checkout -q HEAD -- "$4" && cp "$1/$4" "$out" || echo "missing: $4"
}
# Note names here are as the libraries write them. VSCO 2 CE numbers octaves one lower
# than usual (its E0 is the bass's open E string); sampler.mjs measures the real pitch.
for n in 'A#0' D1 'F#1' A1 'C#2' E2 'G#2'; do      # the open E is too quiet in the library to measure
  take VSCO-2-CE bass "$n" "Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_${n}_v1_rr1.wav"; done
for n in G1 D2 A2 E3 B3; do take VSCO-2-CE cellos "$n" "Strings/Cello Section/susvib/susvib_${n}_v1_1.wav"; done
for n in D3 A3 E4 B4; do take VSCO-2-CE violas "$n" "Strings/Viola Section/susvib/ViolaEns_susvib_${n}_v1_1.wav"; done
for n in A3 E4 B4 D5; do take VSCO-2-CE violins "$n" "Strings/Violin Section/susVib/VlnEns_susVib_${n}_v1.wav"; done
for n in G1_mp D2_mf A2_mf E3_mf B3_mf D4_mf F4_mf A4_mf C5_mf E5_mf G5_mf B5_mf D6_mf; do take VSCO-2-CE harp "${n%_*}" "Strings/Harp/KSHarp_${n}.wav"; done
for n in C2 E2 'G#2' C3 E3 'G#3' C4 E4 'G#4' C5 E5 'G#5' C6; do take VCSL grand "$n" "Chordophones/Zithers/Grand Piano, Steinway B/Sus/JHPiano_Sus_Close_${n}_vl2_rr1.wav"; done
du -sh "$SAMPLES"/*/ | grep -v /src
