#!/bin/bash
# Recordings for the Golf drafts (round 1, 2026-12-13), all VCSL (CC0), into $SAMPLES/<bank>/<note>.wav.
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
mkdir -p "$SAMPLES/src" && cd "$SAMPLES/src"
[ -d VCSL ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/VCSL.git VCSL
take() { local out="$SAMPLES/$2/$3.wav"; [ -f "$out" ] && return 0; mkdir -p "$SAMPLES/$2"; git -C "$1" checkout -q HEAD -- "$4" && cp "$1/$4" "$out" || echo "missing: $4"; }
P="Idiophones/Plucked Idiophones"; I="Idiophones/Struck Idiophones"
# A: a Kenyan kalimba (thumb piano), one recording per key. Its own tuning is B major pentatonic, about
# 15 cents sharp, and its other keys ring along in that scale. Autocorrelation mismeasures these files
# (the ringing keys); measured by FFT instead: 245.6 280.3 312.6 373.5 426.0 499.0 560.9 632.2 755.3 861.7 Hz.
K="$P/Kalimba, Kenya/Mbira6_Normal_MainSpirit"
for k in B2_k8 C#3_k7 D#3_k6 F#3_k5 G#3_k4 B3_k12 C#4_k2 D#4_k13 F#4_k14 A4_k1; do take VCSL kalimba "${k%_*}" "${K}_${k}_vl3_rr2.wav"; done
# B: a xylophone with soft mallets
for n in G3 C4 G4 C5 G5 C6 G6; do take VCSL xylophone "$n" "$I/Xylophone/Soft Mallets/Xylo_Soft_${n}_ff_01_far.wav"; done
