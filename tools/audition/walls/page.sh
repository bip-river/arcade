#!/bin/bash
# Assembles the Walls round-1 options page into $1 (default /tmp/wpage): the page, the engine
# files it imports, Walls' rules without the screen (js/games/wallsrules.js), the recordings
# its drafts use as mp3 (artifacts don't serve .m4a), and the clips from $2 (wav renders).
set -e
OUT=${1:-/tmp/wpage}; CLIPS=${2:-/tmp/wr}; R="$(cd "$(dirname "$0")/../../.." && pwd)"
rm -rf "$OUT"; mkdir -p "$OUT"/js/core "$OUT"/js/scores "$OUT"/js/games "$OUT"/tools/audition/walls "$OUT"/audio "$OUT"/clips
cp "$R/tools/audition/walls/page/index.html" "$OUT/"
for f in scoresound recordings score voices instruments; do cp "$R/js/core/$f.js" "$OUT/js/core/"; done
for f in shared endings arcade; do cp "$R/js/scores/$f.js" "$OUT/js/scores/"; done
cp "$R/tools/audition/walls/wdrafts.js" "$OUT/tools/audition/walls/"
{ echo "const clamp = (v, a, b) => Math.max(a, Math.min(b, v));"; awk 'NR>=15 && /^export function hintWords/{exit} NR>=15' "$R/js/games/walls.js"; } > "$OUT/js/games/wallsrules.js"
BANKS="wineglass bowedvibes belltree glock marktree psaltery recorder folkharp cellos framedrum violins violas harp"
node -e "
const fs=require('fs'),m=JSON.parse(fs.readFileSync('$R/audio/manifest.json'));const keep='$BANKS'.split(' ');
const out={pack:m.pack,banks:{}};for(const b of keep){out.banks[b]=m.banks[b].map(n=>({...n,file:n.file.replace(/\.m4a$/,'.mp3')}));}
fs.writeFileSync('$OUT/audio/manifest.json',JSON.stringify(out));"
for b in $BANKS; do mkdir -p "$OUT/audio/$b"; for f in "$R/audio/$b"/*.m4a; do ffmpeg -y -loglevel error -i "$f" -c:a libmp3lame -b:a 96k "$OUT/audio/$b/$(basename "${f%.m4a}").mp3"; done; done
for f in "$CLIPS"/{rosewindow,leadlight,vespers,starfield}-{run,lost,fast}.wav; do ffmpeg -y -loglevel error -i "$f" -c:a libmp3lame -b:a 128k "$OUT/clips/$(basename "${f%.wav}").mp3"; done
du -sh "$OUT"; find "$OUT" -type f | wc -l
