#!/usr/bin/env bash
# assemble.sh — build the judge films from rendered assets + timeline.
# Usage: FF=<ffmpeg> bash assemble.sh <filmRoot> <judges|stamps>
set -euo pipefail
ROOT="${1:-.}"; FILM="${2:-judges}"
FF="${FF:-/tmp/qa/node_modules/@ffmpeg-installer/linux-x64/ffmpeg}"
A="$ROOT/assets"; MASTER="$ROOT/master.mp4"; FONT="$ROOT/DMSans-Medium.ttf"

# Build the filter_complex graph into a file (quoting-safe, reviewable).
node "$ROOT/fgen.mjs" "$ROOT" "$FILM" "$FONT" > "$ROOT/fg-$FILM.txt"
cat "$ROOT/fg-$FILM.txt"

# Master slices (25fps source bounded by -ss/-t; this build's trim is broken):
#  1: src 1..11 | 2: src 17..37 | 3: src 36.8..41.4 | 4: src 41.4..45 | 5: src 45..51
M=(-loop 1 -t 5 -i "$A/title.png"
   -ss 1 -t 10 -i "$MASTER"
   -ss 17 -t 20 -i "$MASTER"
   -ss 36.8 -t 4.6 -i "$MASTER"
   -ss 41.4 -t 3.6 -i "$MASTER"
   -ss 45 -t 6 -i "$MASTER"
   -loop 1 -t 5 -i "$A/openui.png"
   -loop 1 -t 5.5 -i "$A/end.png"
   -loop 1 -t 5 -i "$A/desk-bg-1.png"
   -loop 1 -t 4 -i "$A/desk-bg-2.png"
   -loop 1 -t 6 -i "$A/desk-bg-3.png")

if [ "$FILM" = judges ]; then
  DUR=60.5
  "$FF" -y -loglevel warning "${M[@]}" \
    -i "$ROOT/mix-$FILM.wav" \
    -filter_complex_script "$ROOT/fg-$FILM.txt" \
    -map "[v]" -map 11:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
    -c:a aac -b:a 160k -movflags +faststart -t $DUR "$ROOT/jejak-openui-judges.mp4"
else
  DUR=74.5
  "$FF" -y -loglevel warning "${M[@]}" \
    -loop 1 -t 4.5 -i "$A/pb-brief.png" \
    -loop 1 -t 3.2 -i "$A/pb-wrong.png" \
    -framerate 12 -i "$A/pb-drag-%02d.png" \
    -loop 1 -t 1.85 -i "$A/pb-green.png" \
    -loop 1 -t 1.3 -i "$A/pb-applied.png" \
    -loop 1 -t 2 -i "$A/pb-desk.png" \
    -i "$ROOT/mix-$FILM.wav" \
    -filter_complex_script "$ROOT/fg-$FILM.txt" \
    -map "[v]" -map 17:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
    -c:a aac -b:a 160k -movflags +faststart -t $DUR "$ROOT/jejak-openui-stamps.mp4"

  # ~3s end signature: unmixed music stem, ending sting starts at dur-5
  "$FF" -y -loglevel error -ss 69.2 -t 3.0 -i "$ROOT/music-stamps.wav" \
    -af "afade=t=out:st=1.0:d=2.0" "$ROOT/jejak-signature.wav"
fi
echo "wrote $FILM outputs"
