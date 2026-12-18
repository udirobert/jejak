// gen-audio.mjs — render judge-film narration with piper and emit mix.mjs
// timelines. Usage: node gen-audio.mjs <filmRoot>
// Expects ./tts/p11/piper/piper, ./tts/alba-old.onnx[.json] (pre-retrain rev,
// piper 1.1-compatible), ../../judge-script.json, ../jaya/wav.mjs.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { wavInfo } from "../jaya/wav.mjs";

const root = process.argv[2] || ".";
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = process.env.JUDGE_SCRIPT || join(here, "../judge-script.json");
const script = JSON.parse(readFileSync(scriptPath, "utf8"));
const PIPER = join(root, "tts/p11/piper/piper");
const MODEL = join(root, "tts/alba-old.onnx");
const CFG = join(root, "tts/alba-old.onnx.json");
const FF = process.env.FF || "/tmp/qa/node_modules/@ffmpeg-installer/linux-x64/ffmpeg";
mkdirSync(join(root, "audio"), { recursive: true });
mkdirSync(join(root, "caps"), { recursive: true });

const LEAD = 0.12, PAD = 0.26;

// film -> [ [absStart, absEnd, say, caption] ]
const films = {
  judges: { dur: 60.5, cues: [...script.production, script.end.map((c) => [55 + c[0], 55 + c[1], c[2], c[3]])[0]] },
  stamps: { dur: 74.5, cues: [...script.production, ...script.preview, script.end.map((c) => [69 + c[0], 69 + c[1], c[2], c[3]])[0]] },
};

for (const [film, { dur, cues }] of Object.entries(films)) {
  const tl = { dur, scenes: [{ id: "film", cues: [] }] };
  cues.forEach(([s, e, say, cap], i) => {
    const spoken = say.replace(/Jejak/g, "juh-JACK");
    const tmp = join(root, "audio", `raw-${film}-${i}.wav`);
    const file = join(root, "audio", `${film}-${i}.wav`);
    execFileSync(PIPER, ["-m", MODEL, "-c", CFG, "-f", tmp, "-q"], { input: spoken });
    let d = wavInfo(readFileSync(tmp)).n / wavInfo(readFileSync(tmp)).rate;
    const budget = e - s - PAD;
    if (d > budget) { // too long: speed up just this phrase
      const a = Math.min(2, d / budget);
      execFileSync(FF, ["-y", "-loglevel", "error", "-i", tmp, "-af", `atempo=${a.toFixed(3)}`, file]);
      d = wavInfo(readFileSync(file)).n / wavInfo(readFileSync(file)).rate;
      console.log(`${film}-${i} atempo ${a.toFixed(2)} -> ${d.toFixed(2)}s (budget ${budget.toFixed(2)})`);
    } else {
      execFileSync(FF, ["-y", "-loglevel", "error", "-i", tmp, file]);
    }
    const start = s + LEAD;
    tl.scenes[0].cues.push({ s: +start.toFixed(3), e: +(start + d).toFixed(3), file: `audio/${film}-${i}.wav`, say, cap });
    if (cap) writeFileSync(join(root, "caps", `cap-${film}-${i}.txt`), cap);
  });
  writeFileSync(join(root, `timeline-${film}.json`), JSON.stringify(tl, null, 1));
  console.log(`${film}: ${tl.scenes[0].cues.length} cues, dur ${dur}s`);
}
