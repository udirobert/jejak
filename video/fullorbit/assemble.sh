#!/usr/bin/env bash
# Assemble the Full Orbit demo film from the captured segments.
# Usage: bash assemble.sh   (run inside the sandbox, cwd = the film dir)
set -e
cd "$(dirname "$0")"
OUT=out
FONT=IBMPlexMono-Medium.ttf
FINAL=jejak-fullorbit-demo-v3.mp4

# Caption overlay style: lower-third, plex mono, ink on paper — the journal voice.
cap() {
  # drawtext arg separators (:) and special chars must be escaped in the text
  local esc
  esc=$(printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/:/\\:/g' -e "s/'/\\\'/g" -e 's/,/\\,/g')
  echo "drawtext=fontfile=$FONT:text='$esc':fontsize=21:fontcolor=0x1E1B16:x=(w-text_w)/2:y=h-64:box=1:boxcolor=0xF3EDE2@0.92:boxborderw=14:enable='between(t,$2,$3)'"
}

# 1. Normalise each segment: trim, constant 30fps, yuv420p, scaled exact.
#    Trims are in/out points chosen after reviewing the raw captures (see README).
seg() {
  local name=$1 ss=$2 dur=$3 caption=$4 capstart=$5 capend=$6 speed=${7:-1}
  ffmpeg -y -v error -ss "$ss" -i "$OUT/$name.webm" -t "$dur" \
    -vf "setpts=PTS/$speed,fps=30,scale=1280:720,format=yuv420p,$(cap "$caption" "$capstart" "$capend")" \
    -an -c:v libx264 -crf 19 -preset medium "$OUT/n-$name.mp4"
}

# 2. Cards become video segments (static, with a slow subtle zoom for life)
card() {
  local name=$1 dur=$2
  ffmpeg -y -v error -loop 1 -i "$OUT/$name.png" -t "$dur" \
    -vf "fps=30,scale=1280:720,format=yuv420p,zoompan=z='1+0.0006*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1280x720:fps=30" \
    -an -c:v libx264 -crf 19 -preset medium "$OUT/n-$name.mp4" 2>/dev/null || \
  ffmpeg -y -v error -loop 1 -i "$OUT/$name.png" -t "$dur" \
    -vf "fps=30,scale=1280:720,format=yuv420p" \
    -an -c:v libx264 -crf 19 -preset medium "$OUT/n-$name.mp4"
}

# --- edit decisions -------------------------------------------------------
# trim values: SS DUR — reviewed from the raw captures
card card-title 3.5
seg  seg-desk     "${DESK_SS:-3.0}"     "${DESK_DUR:-12}"   "every assumption is yours to change — the desk answers live" 2.0 10.5
seg  seg-ritual   "${RIT_SS:-5.5}"      "${RIT_DUR:-20}"   "sealed straight from this browser — no server needed at all" 1.5 14.5 1.25
seg  seg-explorer "${EXP_SS:-1.0}"      "${EXP_DUR:-7.5}"  "the same transaction — timestamped, public, uneditable by anyone" 1.0 6.5
seg  seg-verify   "${VER_SS:-1.5}"      "${VER_DUR:-11}"   "whoever you send the receipt to can check it — no account, nothing to install" 2.0 10.0
seg  seg-terminal "${TERM_SS:-0.4}"     "${TERM_DUR:-19.8}" "or check everything yourself — five checks, then one penny breaks them." 2.0 18.5
card card-end    4.5

# 3. Concat with a subtle crossfade-free hard cut chain (journal pacing)
cat > "$OUT/concat.txt" <<EOF
file 'n-card-title.mp4'
file 'n-seg-desk.mp4'
file 'n-seg-ritual.mp4'
file 'n-seg-explorer.mp4'
file 'n-seg-verify.mp4'
file 'n-seg-terminal.mp4'
file 'n-card-end.mp4'
EOF
ffmpeg -y -v error -f concat -safe 0 -i "$OUT/concat.txt" -c copy "$OUT/cut-nosound.mp4"

# 4. Music bed under everything, gentle, ducking not needed at this level.
#    Loop the bed to cover the cut, fade out over the last 1.5s.
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/cut-nosound.mp4")
FADE_START=$(python3 -c "print(max(0, $DUR - 1.5))")
ffmpeg -y -v error -i "$OUT/cut-nosound.mp4" -stream_loop -1 -i music-bed.mp3 \
  -filter_complex "[1:a]volume=0.14,afade=t=in:st=0:d=1.2,afade=t=out:st=$FADE_START:d=1.5,atrim=0:$DUR[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 128k -movflags +faststart -shortest \
  "$FINAL"
echo "assembled $FINAL ($DUR s)"
