// fgen.mjs — emit the filter_complex graph for a judge film.
// Usage: node fgen.mjs <filmRoot> <judges|stamps> <font.ttf>
// Inputs (see assemble.sh): 0 title | 1-5 master slices mA..mE | 6 openui |
// 7 end | 8-10 desk bg cards | (stamps: 11-16 prototype cards) | last: mix wav.
// NOTE: trim/select bounds are unreliable on this ffmpeg build, so master
// slices are bounded by -ss/-t on the inputs; short desk clips extend with
// overlay's default eof_action=repeat.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const [root, film, font] = process.argv.slice(2);
const tl = JSON.parse(readFileSync(join(root, `timeline-${film}.json`), "utf8"));
const cues = tl.scenes[0].cues;

// Source recording is 1440x810 @25fps with a legacy caption band at y720-810:
// crop the top 722 px, pad an ink band, present our own captions on top.
const FULL = "fps=24,crop=1440:722:0:0,pad=1440:810:0:0:0x241d15,setpts=PTS-STARTPTS";
const DESK = "fps=24,crop=600:712:720:0,setpts=PTS-STARTPTS";

const seg = [
  "[0:v]fps=24,format=yuv420p[s0]",
  `[1:v]${FULL}[s1]`,
  "[6:v]fps=24,format=yuv420p[s2]",
  `[2:v]${FULL}[s3]`,
  `[3:v]${DESK}[v1];[8:v]fps=24[bg1];[bg1][v1]overlay=840:0[s4]`,
  `[4:v]${DESK}[v2];[9:v]fps=24[bg2];[bg2][v2]overlay=840:0[s5]`,
  `[5:v]${DESK}[v3];[10:v]fps=24[bg3];[bg3][v3]overlay=840:0[s6]`,
];
const labels = ["s0", "s1", "s2", "s3", "s4", "s5", "s6"];
let n = 7;
if (film === "stamps") {
  // prototype interlude 55-69: 11 brief, 12 wrong, 13 drag(12fps), 14 green,
  // 15 applied, 16 desk, then 7 end
  seg.push("[11:v]fps=24,format=yuv420p[s7]", "[12:v]fps=24,format=yuv420p[s8]",
    "[13:v]fps=24,format=yuv420p[s9]", "[14:v]fps=24,format=yuv420p[s10]",
    "[15:v]fps=24,format=yuv420p[s11]", "[16:v]fps=24,format=yuv420p[s12]",
    "[7:v]fps=24,format=yuv420p[s13]");
  labels.push("s7", "s8", "s9", "s10", "s11", "s12", "s13"); n = 14;
} else {
  seg.push("[7:v]fps=24,format=yuv420p[s7]"); labels.push("s7"); n = 8;
}

// captions: one drawtext per spoken cue (end-card cue has no caption — URL hold)
const dt = [];
for (let i = 0; i < cues.length - 1; i++) {
  const c = cues[i];
  const e = Math.min(c.e + 0.05, tl.dur);
  dt.push(`drawtext=fontfile=${font}:textfile=${join(root, "caps", `cap-${film}-${i}.txt`)}:fontsize=30:fontcolor=0xf4ecdc:x=(w-text_w)/2:y=756:enable='between(t,${c.s.toFixed(2)},${e.toFixed(2)})'`);
}

console.log(`${seg.join(";")};${labels.map((l) => `[${l}]`).join("")}concat=n=${n}:v=1:a=0,${dt.join(",")},format=yuv420p[v]`);
