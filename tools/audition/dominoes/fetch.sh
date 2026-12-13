#!/bin/bash
# Recordings for the Dominoes drafts (round 1, 2026-12-13), all VCSL (CC0), into $SAMPLES/<bank>/<note>.wav.
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
mkdir -p "$SAMPLES/src" && cd "$SAMPLES/src"
[ -d VCSL ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/VCSL.git VCSL
take() { local out="$SAMPLES/$2/$3.wav"; [ -f "$out" ] && return 0; mkdir -p "$SAMPLES/$2"; git -C "$1" checkout -q HEAD -- "$4" && cp "$1/$4" "$out" || echo "missing: $4"; }
Z="Chordophones/Zithers"; I="Idiophones/Struck Idiophones"; M="Membranophones/Struck Membranophones"
# A: an upright piano (Yamaha), soft
for n in C1 G1 C2 G2 C3 G3 C4 G4 C5 G5 C6; do take VCSL upright "$n" "$Z/Upright Piano, Yamaha/Sustains/Upright1_Sus_${n}_vl2_rr1.wav"; done
# B: a strumstick played with the fingers (a small three-string guitar), claves, bongos
for f in $(git -C VCSL ls-tree -r --name-only HEAD "Chordophones/Composite Chordophones/Strumstick/Finger" | grep '_vl2_rr1' | sed 's|.*/||'); do
  n=$(echo "$f" | sed -E 's/.*_Main_([A-G]#?[0-9])_.*/\1/'); take VCSL strumstick "$n" "Chordophones/Composite Chordophones/Strumstick/Finger/$f"; done
take VCSL claves drum1 "$I/Claves/Claves1_Hit_v1_rr1_Mid.wav"
take VCSL bongos drum1 "$M/Bongos/BongoH_HitMuted1_v1_rr1_Mid.wav"
# C: a dan tranh (zither), a psaltery bowed and plucked, Nepalese hand bells, a gong
for f in $(git -C VCSL ls-tree -r --name-only HEAD "$Z/Dan Tranh/Normal" | grep '_mf_1' | sed 's|.*/||'); do take VCSL dantranh "${f%%_*}" "$Z/Dan Tranh/Normal/$f"; done
for f in $(git -C VCSL ls-tree -r --name-only HEAD "$Z/Psaltery, Bowed and Plucked/LongBow" | sed 's|.*/||'); do
  n=$(echo "$f" | sed -E 's/BowedPsaltery_([A-G]#?[0-9])_.*/\1/'); take VCSL psaltery "$n" "$Z/Psaltery, Bowed and Plucked/LongBow/$f"; done
for f in $(git -C VCSL ls-tree -r --name-only HEAD "$Z/Psaltery, Bowed and Plucked/Pluck" | sed 's|.*/||'); do
  n=$(echo "$f" | sed -E 's/BowedPsaltery_([A-G]#?[0-9])_.*/\1/'); take VCSL psalterypluck "$n" "$Z/Psaltery, Bowed and Plucked/Pluck/$f"; done
take VCSL handbells drum1 "$I/Hand Bells, Nepalese/HB_1.wav"
take VCSL gong drum1 "$I/Gong 1/gong_p.wav"
