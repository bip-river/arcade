#!/bin/bash
# Recordings tried for Walls' own Score (2026-12-13), from VCSL (CC0). Same layout as
# tools/audition/fetch-samples.sh: $SAMPLES/<instrument>/<note>.wav
set -e
SAMPLES=${SAMPLES:-/tmp/arcade-samples}
mkdir -p "$SAMPLES/src" && cd "$SAMPLES/src"
[ -d VCSL ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/VCSL.git VCSL
take() { local out="$SAMPLES/$2/$3.wav"; [ -f "$out" ] && return 0; mkdir -p "$SAMPLES/$2"; git -C "$1" checkout -q HEAD -- "$4" && cp "$1/$4" "$out" || echo "missing: $4"; }
takematch() { git -C "$1" ls-tree -r --name-only HEAD -- "$3" | grep -E "$4" | while read -r path; do note=$(basename "$path" | sed -E 's/.*_([A-G]#?[0-9])_.*/\1/'); take "$1" "$2" "$note" "$path"; done; }
G="Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow"
take VCSL wineglass 'D#4' "$G/glass1_D#4_Slow_1_Main.wav"; take VCSL wineglass 'F#4' "$G/glass2_F#4_Slow_1_Main.wav"
take VCSL wineglass 'A#4' "$G/glass3_A#4_Slow_1_Main.wav"; take VCSL wineglass D5 "$G/glass4_D5_Slow_2_Main.wav"
takematch VCSL vibesbow "Idiophones/Struck Idiophones/Vibraphone/Bowed" "_rr1_Main"
takematch VCSL pluckpsaltery "Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck" "_Main_Pluck"
takematch VCSL bowpsaltery "Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow" "_Main_LongBow"
B="Idiophones/Struck Idiophones/Bell Tree/Individual"
git -C VCSL ls-tree -r --name-only HEAD -- "$B" | while read -r p; do n=$(basename "$p" | sed -E 's/BellTree_Hit_([A-G]#?[0-9])_.*/\1/'); take VCSL belltree "$n" "$p"; done
M="Idiophones/Struck Idiophones/Mark Trees/Legacy"
k=1; for f in windchimes_slowAsc1 windchimes_slowDesc1; do take VCSL marktrees drum$k "$M/$f.wav"; k=$((k+1)); done
