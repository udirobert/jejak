// gen-audio.mjs — synthesize every narration phrase with piper, measure real
// durations, compute 40ms RMS mouth envelopes. Writes wavs + phrases.json.
// Usage: node gen-audio.mjs <filmRoot> (expects ./narration.json, ./tts/piper/, ./tts/alba.onnx*)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { wavInfo } from "./wav.mjs";

const root = process.argv[2] || ".";
const nar = JSON.parse(readFileSync(join(root, "narration.json"), "utf8"));
const PIPER = join(root, "tts/piper/piper");
const MODEL = join(root, "tts/alba.onnx");
const CFG = join(root, "tts/alba.onnx.json");
const OUT = join(root, "audio");
mkdirSync(OUT, { recursive: true });

function envelope(buf, winMs = 40) {
  const { rate, start, n } = wavInfo(buf);
  const win = Math.round(rate * winMs / 1000);
  const env = [];
  let peak = 0;
  for (let i = 0; i < n; i += win) {
    let sum = 0, c = 0;
    for (let j = i; j < Math.min(i + win, n); j++) { const s = buf.readInt16LE(start + j * 2) / 32768; sum += s * s; c++; }
    const r = Math.sqrt(sum / c);
    env.push(r); if (r > peak) peak = r;
  }
  return env.map((v) => +(v / (peak || 1)).toFixed(3));
}

const phrases = { long: [], short: [] };
for (const film of ["long", "short"]) {
  let idx = 0;
  for (const sc of nar[film].scenes) {
    for (const ph of sc.phrases) {
      const name = `${film}-${sc.id}-${idx++}`;
      const file = join(OUT, `${name}.wav`);
      execFileSync(PIPER, ["-m", MODEL, "-c", CFG, "-f", file, "-q"], { input: ph.say });
      const buf = readFileSync(file);
      const { rate, n } = wavInfo(buf);
      phrases[film].push({ name, scene: sc.id, say: ph.say, cap: ph.cap, file: `audio/${name}.wav`, dur: +(n / rate).toFixed(3), env: envelope(buf) });
    }
  }
}
writeFileSync(join(root, "phrases.json"), JSON.stringify(phrases, null, 1));
console.log("phrases:", phrases.long.length + phrases.short.length,
  "long audio total", phrases.long.reduce((s, p) => s + p.dur, 0).toFixed(2),
  "short", phrases.short.reduce((s, p) => s + p.dur, 0).toFixed(2));
