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
HERE="$(cd "$(dirname "$0")" && pwd)"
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
# For the orchestra (Score "Overture")
for n in D2 F2 'A#2' D3 F3 'A#3' D4 F4 'A#4' D5; do take VSCO-2-CE clarinet "$n" "Woodwinds/Clarinet/susLong/DCClar_susLong_${n}_v1_rr1_sum.wav"; done
for n in A3 C4 E4 A4 C5 E5 A5; do take VSCO-2-CE flute "$n" "Woodwinds/Flute/susvib/LDFlute_susvib_${n}_v1_1.wav"; done
for n in G1 'A#1' D2 F2 A2 C3; do take VSCO-2-CE horn "$n" "Brass/F Horn/sus/MOHorn_sus_${n}_v1_1.wav"; done
for n in G2 D3 A3 E4 B4; do take VSCO-2-CE violinpizz "$n" "Strings/Violin Section/Pizz/VlnEns_Pizz_${n}_v1_rr1.wav"; done
for n in C1 G1 D2 A2 E3 B3; do take VSCO-2-CE cellopizz "$n" "Strings/Cello Section/pizzT/pizzT_${n}_v1_RR1.wav"; done
for n in G2 D3 'F#3'; do take VSCO-2-CE violins "$n" "Strings/Violin Section/susVib/VlnEns_susVib_${n}_v1.wav"; done
# A solo violin, played as a fiddle in "Barn Dance"
for n in G3 A3 C4 E4 G4 A4 C5 E5 G5 A5; do take VSCO-2-CE fiddle "$n" "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_${n}_p.wav"; done
# Timpani and glockenspiel. The timpani files do not say which note each drum is tuned to;
# sampler.mjs works it out (files named "drum...").
take VCSL timpani drum1 "Membranophones/Struck Membranophones/Timpani 1/Hit/Timpani1_Hit_v3_rr3_Sum.wav"
for k in 2 3 4 5; do take VCSL timpani drum$k "Membranophones/Struck Membranophones/Timpani 1/Hit/Timpani${k}_Hit_v3_rr1_Sum.wav"; done
for n in C5_02 G5_01 C6_01 G6_01; do take VCSL glock "${n%_*}" "Idiophones/Struck Idiophones/Glockenspiel/glock_soft_${n}.wav"; done
# For the Scores built after the first six. takematch copies every file in a folder whose
# name matches, calling each by the note written in its name.
takematch() {   # takematch <repo> <instrument> <folder> <pattern>
  git -C "$1" ls-tree -r --name-only HEAD -- "$3" | grep -E "$4" | while read -r path; do
    note=$(basename "$path" | sed -E 's/.*_([A-G]#?[0-9])_.*/\1/')
    take "$1" "$2" "$note" "$path"
  done
}
takematch VCSL sax "Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato" "_vl2_rr1"
takematch VCSL folkharp "Chordophones/Composite Chordophones/Folk Harp" "Normal_(C|D#?|F#?|G|A#?)[0-9]_v2_RR1"
takematch VCSL recorder "Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/SusVib" "_rr1_Main"
takematch VCSL organ "Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet" "Man3Quiet_.*_rr1"
takematch VCSL pedal "Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet Pedal" "PedalQuiet_.*_rr1"
takematch VCSL chimes "Idiophones/Struck Idiophones/Tubular Bells 1" "_(p|pp)_rr"
take VCSL framedrum drum1 "Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_v2_rr1_Sum.wav"
# (The large drum's muted stroke was fetched for the audition but never played; "Harbour" uses these two, in this order.)
take VCSL framedrum drum2 "Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_v2_rr1_Sum.wav"
# A worship band's kit (Klondike's "Anthem"): bass drum, a giant drum, toms, snare, hi-hat,
# shaker, a suspended cymbal (a swell, then a hit), claps, tambourine. Every stroke here is
# played, so the Score's stroke numbers match the app's (pack.mjs checks).
M="Membranophones/Struck Membranophones"; I="Idiophones/Struck Idiophones"
k=1; for v in 3 5 7; do take VCSL kick drum$k "$M/Bass Drum 1/BDrumNew_hit_v${v}_rr1_Sum.wav"; k=$((k+1)); done
take VSCO-2-CE taiko drum1 "VSCO 1 Percussion/drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_ff_1.wav"
take VCSL tom drum1 "$M/Legacy Toms/tenor_lower/tenor_mf_rr1.wav"; take VCSL tom drum2 "$M/Legacy Toms/tenor_lower/tenor_f_rr1.wav"; take VCSL tom drum3 "$M/Legacy Toms/tenor_higher/tenorH_mf_rr1.wav"
take VCSL snare drum1 "$M/Snare Drum, Modern 1/Snare2_HitSN_v3_rr1_Mid.wav"; take VCSL snare drum2 "$M/Snare Drum, Modern 1/Snare2_HitSN_v5_rr1_Mid.wav"
take VCSL hat drum1 "$I/Hi-Hat Cymbal/HiHat_HitC_v2_rr1_Mid.wav"; take VCSL hat drum2 "$I/Hi-Hat Cymbal/HiHat_HitC_v3_rr1_Mid.wav"
take VCSL shaker drum1 "$I/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav"; take VCSL shaker drum2 "$I/Shaker, Small/Mid_ShakerDouble_Up_rr1.wav"
take VCSL cymbal drum1 "$I/Suspended Cymbal 1/susCymb1_cresc_2s.wav"; take VCSL cymbal drum2 "$I/Suspended Cymbal 1/susCymb1_hit_mp1.wav"
take VCSL clap drum1 "$I/Claps/Clap_rr1.wav"; take VCSL clap drum2 "$I/Claps/Clap_rr2.wav"
take VCSL tamb drum1 "$I/Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav"
du -sh "$SAMPLES"/*/ | grep -v /src
# Instruments auditioned for the 25 Scores added after 0.16.0 (tools/audition/newcomers.mjs).
# An accordion and a steel pan are in neither library: those two are built in code.
takematch VCSL harpsichord "Chordophones/Zithers/Harpsichord, French/Sustains" "_rr1_Main"
takematch VCSL marimba "Idiophones/Struck Idiophones/Marimba" "_(F1|C2|G2|B2|F3|C4|G4|B4|F5)_med_01"     # its top C measures wrongly
takematch VCSL vibraphone "Idiophones/Struck Idiophones/Vibraphone/Soft Mallets" "_v2_rr1_Main"
takematch VSCO-2-CE mutedtrumpet "Brass/Trumpet/straightM-sus" "_v1_rr1"
takematch VSCO-2-CE harmontrumpet "Brass/Trumpet/harmonM-sus" "_v1_rr1"
for n in C3 E3 C4 E4 G4 C5 E5 G5 C6; do take VCSL harmonica "$n" "Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal/Hohner-Special20_Normal_${n}.wav"; done
# Voices (Pond first). Not CC0: these are recordings of the 20 professional singers of
# VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018, https://doi.org/10.5281/zenodo.1442513),
# licensed CC BY 4.0: free for any use, a paid app too, with credit (given in the app's
# About box and audio/README.md). Zenodo is out of reach from some machines, so they come
# from two GitHub copies:
#   a choir: github.com/thepok/epic-choir (3 to 10 VocalSet singers summed per note; one
#     release zip per part, ~170 MB each, of which only "oo" sung softly and "ah" at mf are kept)
#   one soprano: singer f4's long tones on "ah", from github.com/mblackman/vocalset-vowel-voicebanks (unused since
#     CHiAKi took the solo in Pond; kept for Scores to come)
choirpart() {   # choirpart <S|A|T|B> <bank name for "oo"> <bank name for "ah">
  local zip="$SAMPLES/src/epic-choir-$1.zip"
  [ -d "$SAMPLES/$2" ] && [ -d "$SAMPLES/$3" ] && return 0
  [ -f "$zip" ] || curl -sSLf -o "$zip" "https://github.com/thepok/epic-choir/releases/download/v1.0/epic-choir-v1.0-$1.zip"
  for pair in "oo_p:$2" "ah_mf:$3"; do
    mkdir -p "$SAMPLES/${pair#*:}"
    unzip -qoj "$zip" "samples/$1/$1_${pair%:*}_*.wav" -d "$SAMPLES/${pair#*:}"
    for f in "$SAMPLES/${pair#*:}"/$1_*.wav; do       # S_oo_p_Cs4.wav -> C#4.wav
      n=$(basename "$f" .wav | sed -E 's/.*_([A-G]s?[0-9])$/\1/; s/s/#/'); mv "$f" "$SAMPLES/${pair#*:}/$n.wav"
    done
  done
}
choirpart S choirsop choirsopah
choirpart A choiralto choiraltoah
choirpart T choirtenor choirtenorah
choirpart B choirbass choirbassah
[ -d VVB ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/mblackman/vocalset-vowel-voicebanks.git VVB
git -C VVB config gc.auto 0
if [ ! -d "$SAMPLES/soprano" ]; then
  git -C VVB checkout -q HEAD -- source/vocalset/f4_long_straight_a.wav source/vocalset/LICENSE-vocalset.txt
  node "$HERE/split-tones.mjs" VVB/source/vocalset/f4_long_straight_a.wav "$SAMPLES/soprano" C4 C5 F5
fi
# CHiAKi, a sung voice (Pond): made, not fetched; see chiaki.sh (needs an 830 MB download).
[ -d "$SAMPLES/chiaki" ] || echo "no CHiAKi recordings yet: run tools/audition/chiaki.sh"
# For Walnut, Mines' own Score (2026-12-13): a soft-mallet marimba, hand chimes, a slit (log) drum and a woodblock
for n in F1 C2 G2 B2 F3 C4 G4 B4 F5 C6; do take VCSL marimba "$n" "Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_${n}_soft_01.wav"; done
takematch VCSL handchimes "Idiophones/Struck Idiophones/Hand Chimes" "sus_.*_r01_main"
take VCSL slitdrum drum1 "Idiophones/Struck Idiophones/Slit Drum/LogDrumLo_MedM_v1_rr1_Sum.wav"

take VCSL woodblock drum1 "Idiophones/Struck Idiophones/Woodblock/wood_click_pp_rr1.wav"

# For Sudoku's own Score drafts (2026-12-13): a plucked zither (dan tranh), a psaltery plucked and bowed,
# a bowed vibraphone, rubbed wine glasses. Drafts add them with tools/audio/addbanks.mjs; they are packed at build.
for n in B1 C#2 D#2 F#2 G#2 b2 C#3 D#3 F#3 G#3 B3 C#4 D#4 F#4 G#4 B4; do take VCSL dantranh "$(echo ${n:0:1} | tr a-z A-Z)${n:1}" "Chordophones/Zithers/Dan Tranh/Normal/${n}_mf_1.wav"; done
takematch VCSL pluckpsaltery "Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck" "_Pluck_"
takematch VCSL bowpsaltery "Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow" "_LongBow_"
takematch VCSL vibesbow "Idiophones/Struck Idiophones/Vibraphone/Bowed" "_rr1_Main"
takematch VCSL wineglass "Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow" "_Main"
# For Pavilion, Mahjong's own Score (2026-12-13): it shares the dan tranh and both psalteries above, and
# adds the zither's slow glissando up, a Nepalese hand bell and a gong (soft and medium). Mark trees were
# for a round 1 draft only.
git -C VCSL ls-tree -r --name-only HEAD -- "Chordophones/Zithers/Dan Tranh" | grep -E 'Gliss_Up_Slw_mf_1' | { k=1; while read -r p; do take VCSL dangliss drum$k "$p"; k=$((k+1)); done; }
take VCSL handbells drum1 "Idiophones/Struck Idiophones/Hand Bells, Nepalese/HB_1.wav"
take VCSL gong drum1 "Idiophones/Struck Idiophones/Gong 1/gong_p.wav"
take VCSL gong drum2 "Idiophones/Struck Idiophones/Gong 1/gong_mf.wav"

# For Walls' own Score, Rose Window (2026-12-13): a bell tree and mark trees (the wine glasses are above).
B="Idiophones/Struck Idiophones/Bell Tree/Individual"
git -C VCSL ls-tree -r --name-only HEAD -- "$B" | while read -r p; do n=$(basename "$p" | sed -E 's/BellTree_Hit_([A-G]#?[0-9])_.*/\1/'); take VCSL belltree "$n" "$p"; done
take VCSL marktrees drum1 "Idiophones/Struck Idiophones/Mark Trees/Legacy/windchimes_slowAsc1.wav"
take VCSL marktrees drum2 "Idiophones/Struck Idiophones/Mark Trees/Legacy/windchimes_slowDesc1.wav"
# For Ivory, Dominoes' own Score (2026-12-13): an upright piano (Yamaha), played softly
for n in C1 G1 C2 G2 C3 G3 C4 G4 C5 G5 C6; do take VCSL upright "$n" "Chordophones/Zithers/Upright Piano, Yamaha/Sustains/Upright1_Sus_${n}_vl2_rr1.wav"; done

# For Chess's own Score drafts (2026-12-13): a harpsichord (English, lute stop), a bassoon, and a French horn
# with two high notes (bank "courthorn"). Drafts add them with tools/audio/addbanks.mjs; packed at build if chosen.
for n in C1 D2 F#2 A#2 D3 F#3 A#3 D4 F#4 A#4 C5 D5; do take VCSL harpsichord "$n" "Chordophones/Zithers/Harpsichord, English/Sustains/Lute/ZuckermannKitHarpsi_Lute_Sus_${n}_rr1.wav"; done
for n in A#0 C#1 F1 A1 C2 G2 C3 G#3 C4; do take VSCO-2-CE bassoon "$n" "Woodwinds/Bassoon/sus/PSBassoon_${n}_v1_1.wav"; done
for n in G1 A#1 D2 F2 A2 C3 D4 F4; do take VSCO-2-CE courthorn "$n" "Brass/F Horn/sus/MOHorn_sus_${n}_v1_1.wav"; done
