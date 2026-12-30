#!/usr/bin/env bash
# Assemble the Full Orbit demo film from the captured segments.
# Usage: bash assemble.sh   (run inside the sandbox, cwd = the film dir)
set -e
cd "$(dirname "$0")"
OUT=out
FONT=IBMPlexMono-Medium.ttf
FINAL=jejak-fullorbit-demo-v4.mp4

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
  local name=$1 ss=$2 dur=$3 caption=$4 capstart=$5 capend=$6 speed=${7:-1} zrate=${8:-0} fx=${9:-0.5} fy=${10:-0.5}
  local zoomf=""
  if [ "$zrate" != "0" ]; then
    # camera push: zoom grows zrate per output frame, tracking toward (fx,fy)
    zoomf="zoompan=z=1+${zrate}*on:x=(iw-iw/zoom)*${fx}:y=(ih-ih/zoom)*${fy}:d=1:s=1280x720:fps=30,"
  fi
  ffmpeg -y -v error -ss "$ss" -i "$OUT/$name.webm" -t "$dur" \
    -vf "setpts=PTS/$speed,fps=30,${zoomf}scale=1280:720,format=yuv420p,$(cap "$caption" "$capstart" "$capend")" \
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
card card-open 4.5
card card-title 2.8
seg  seg-desk     "${DESK_SS:-3.0}"     "${DESK_DUR:-12}"   "every assumption is yours to change — the desk answers live" 2.0 10.5 1 0.00028 0.62 0.42
seg  seg-ritual   "${RIT_SS:-5.5}"      "${RIT_DUR:-20}"   "sealed straight from this browser — no server needed at all" 1.5 14.5 1.25 0.00023 0.58 0.55
seg  seg-explorer "${EXP_SS:-1.0}"      "${EXP_DUR:-7.5}"  "the same transaction — timestamped, public, uneditable by anyone" 1.0 6.5 1 0.0005 0.5 0.38
seg  seg-verify   "${VER_SS:-1.5}"      "${VER_DUR:-11}"   "whoever you send the receipt to can check it — no account, nothing to install" 2.0 10.0 1 0.00025 0.42 0.45
seg  seg-terminal "${TERM_SS:-0.4}"     "${TERM_DUR:-19.8}" "or check everything yourself — five checks, then one penny breaks them." 2.0 18.5
card card-end    4.5

# 3. Concat with a subtle crossfade-free hard cut chain (journal pacing)
cat > "$OUT/concat.txt" <<EOF
file 'n-card-open.mp4'
file 'n-card-title.mp4'
file 'n-seg-desk.mp4'
file 'n-seg-ritual.mp4'
file 'n-seg-explorer.mp4'
file 'n-seg-verify.mp4'
file 'n-seg-terminal.mp4'
file 'n-card-end.mp4'
EOF
ffmpeg -y -v error -f concat -safe 0 -i "$OUT/concat.txt" -c copy "$OUT/cut-nosound.mp4"

# 4. Voiceover + music bed.
#    VO lines are placed on the beat timeline (output seconds, post-trim):
#      open 0-4.5 | title 4.5-7.3 | desk 7.3-19.3 | ritual 19.3-35.3
#      explorer 35.3-42.8 | verify 42.8-53.8 | terminal 53.8-73.6 | end 73.6-end
#    The bed (elcaro, -12.5dB mean at source) sits ~10dB under the VO and is
#    ducked a further ~8dB whenever the voice is speaking (sidechaincompress,
#    VO as the key). Final loudnorm keeps the film audible — v3 lesson: a bed
#    multiplied down to -63dB mean is a silent film.
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/cut-nosound.mp4")
FADE_START=$(python3 -c "print(max(0, $DUR - 1.5))")
ffmpeg -y -v error -i "$OUT/cut-nosound.mp4" -i elcaro-bed.mp3 \
  -i vo-L1.mp3 -i vo-L2.mp3 -i vo-L3.mp3 -i vo-L4.mp3 -i vo-L5.mp3 -i vo-L6.mp3 -i vo-L7.mp3 \
  -filter_complex "
    [2:a]adelay=400|400[l1];
    [3:a]adelay=8600|8600[l2];
    [4:a]adelay=20000|20000[l3];
    [5:a]adelay=35500|35500[l4];
    [6:a]adelay=43600|43600[l5];
    [7:a]adelay=54500|54500[l6];
    [8:a]adelay=73300|73300[l7];
    [l1][l2][l3][l4][l5][l6][l7]amix=inputs=7:normalize=0,apad=whole_dur=$DUR[vo];
    [vo]asplit=2[vokey][vomix];
    [1:a]volume=0.10,afade=t=in:st=0:d=1.2,atrim=0:$DUR[bed0];
    [bed0][vokey]sidechaincompress=threshold=0.02:ratio=10:attack=30:release=600:makeup=1[duck];
    [duck][vomix]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11,afade=t=out:st=$FADE_START:d=1.5,atrim=0:$DUR[a]
  " \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -movflags +faststart \
  "$FINAL"
echo "assembled $FINAL ($DUR s)"
