#!/usr/bin/env bash
# assemble.sh — frames + one pre-mixed program WAV -> H.264/AAC +faststart mp4
# Usage: bash assemble.sh <filmRoot> <long|short>
set -euo pipefail
ROOT="${1:-.}"; FILM="${2:-long}"
FF="/tmp/qa/node_modules/@ffmpeg-installer/linux-x64/ffmpeg"
TL="$ROOT/timeline-$FILM.json"
FRAMES="$ROOT/frames-$FILM/f%05d.png"
OUT="$ROOT/jejak-jaya-$FILM.mp4"
DUR="$(node -e "console.log(JSON.parse(require('fs').readFileSync('$TL','utf8')).dur)")"

node "$ROOT/mix.mjs" "$ROOT" "$FILM"

"$FF" -y -framerate 30 -i "$FRAMES" -i "$ROOT/mix-$FILM.wav" \
  -map 0:v -map 1:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -movflags +faststart -t "$DUR" "$OUT"
echo "wrote $OUT"
