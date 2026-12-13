#!/bin/bash
# Fetches the recordings the Powder drafts use (round 1, 2026-12-13), from the same two CC0
# libraries as tools/audition/fetch-samples.sh (whose take/takematch this repeats), into
# $SAMPLES/<bank>/. New banks: ocarina, saxello, marktrees. The rest are the app's banks,
# fetched whole so the drafts can be packed.   Usage: SAMPLES=/tmp/arcade-samples tools/audition/powder/fetch.sh
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
mkdir -p "$SAMPLES/src" && cd "$SAMPLES/src"
for repo in VSCO-2-CE VCSL; do
  [ -d $repo ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/$repo.git $repo
  git -C $repo config gc.auto 0
done
take() { local out="$SAMPLES/$2/$3.wav"; [ -f "$out" ] && return 0; mkdir -p "$SAMPLES/$2"; git -C "$1" checkout -q HEAD -- "$4" && cp "$1/$4" "$out" || echo "missing: $4"; }
takematch() { git -C "$1" ls-tree -r --name-only HEAD -- "$3" | grep -E "$4" | while read -r path; do
  note=$(basename "$path" | sed -E 's/.*_([A-G]#?[0-9])[_.].*/\1/'); take "$1" "$2" "$note" "$path"; done; }
# the app's banks the drafts use
for n in D3 A3 E4 B4; do take VSCO-2-CE violas "$n" "Strings/Viola Section/susvib/ViolaEns_susvib_${n}_v1_1.wav"; done
for n in G1 D2 A2 E3 B3; do take VSCO-2-CE cellos "$n" "Strings/Cello Section/susvib/susvib_${n}_v1_1.wav"; done
for n in G2 D3 'F#3' A3 E4 B4 D5; do take VSCO-2-CE violins "$n" "Strings/Violin Section/susVib/VlnEns_susVib_${n}_v1.wav"; done
for n in A3 C4 E4 A4 C5 E5 A5; do take VSCO-2-CE flute "$n" "Woodwinds/Flute/susvib/LDFlute_susvib_${n}_v1_1.wav"; done
for n in G1 'A#1' D2 F2 A2 C3; do take VSCO-2-CE horn "$n" "Brass/F Horn/sus/MOHorn_sus_${n}_v1_1.wav"; done
for n in G2 D3 A3 E4 B4; do take VSCO-2-CE violinpizz "$n" "Strings/Violin Section/Pizz/VlnEns_Pizz_${n}_v1_rr1.wav"; done
for n in C1 G1 D2 A2 E3 B3; do take VSCO-2-CE cellopizz "$n" "Strings/Cello Section/pizzT/pizzT_${n}_v1_RR1.wav"; done
for n in 'A#0' D1 'F#1' A1 'C#2' E2 'G#2'; do take VSCO-2-CE bass "$n" "Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_${n}_v1_rr1.wav"; done
for n in C5_02 G5_01 C6_01 G6_01; do take VCSL glock "${n%_*}" "Idiophones/Struck Idiophones/Glockenspiel/glock_soft_${n}.wav"; done
take VCSL timpani drum1 "Membranophones/Struck Membranophones/Timpani 1/Hit/Timpani1_Hit_v3_rr3_Sum.wav"
for k in 2 3 4 5; do take VCSL timpani drum$k "Membranophones/Struck Membranophones/Timpani 1/Hit/Timpani${k}_Hit_v3_rr1_Sum.wav"; done
takematch VCSL chimes "Idiophones/Struck Idiophones/Tubular Bells 1" "_(p|pp)_rr"
takematch VCSL vibraphone "Idiophones/Struck Idiophones/Vibraphone/Soft Mallets" "_v2_rr1_Main"
I="Idiophones/Struck Idiophones"
take VCSL hat drum1 "$I/Hi-Hat Cymbal/HiHat_HitC_v2_rr1_Mid.wav"; take VCSL hat drum2 "$I/Hi-Hat Cymbal/HiHat_HitC_v3_rr1_Mid.wav"
take VCSL snare drum1 "Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_HitSN_v3_rr1_Mid.wav"; take VCSL snare drum2 "Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_HitSN_v5_rr1_Mid.wav"
# new for Powder
takematch VCSL ocarina "Aerophones/Edge-blown Aerophones/Ocarina, Typical" "StdOcarina_Sus_[A-G]#?[0-9]\.wav"
takematch VCSL saxello "Aerophones/Reed Aerophones/Saxello" "SusNV_MainSpirit_.*_vl3_rr1"
# mark trees: the same four strokes, in the same order, as the Walls and Mahjong drafts ("marktrees", defined once)
M="$I/Mark Trees/Legacy"
k=1; for f in windchimes_slowAsc1 windchimes_slowDesc1 windchimes_asc1 windchimes_desc1; do take VCSL marktrees drum$k "$M/$f.wav"; k=$((k+1)); done
du -sh "$SAMPLES"/*/ | grep -v /src
