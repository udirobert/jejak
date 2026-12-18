// mix.mjs — render the full-length program audio into ONE mono 44.1k WAV:
// every narration phrase placed at its cue time, per-phrase level matched,
// original music bed ducked under speech and lifted in holds. No ffmpeg mixing.
// Usage: node mix.mjs <filmRoot> <long|short>
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { samples, resample, rms, peak, writeWav } from "./wav.mjs";

const root = process.argv[2] || ".";
const film = process.argv[3] || "long";
const SR = 44100;
const tl = JSON.parse(readFileSync(join(root, `timeline-${film}.json`), "utf8"));
const N = Math.round(tl.dur * SR);
const voice = new Float32Array(N);
const cues = tl.scenes.flatMap((s) => s.cues);

// 1) narration: resample each phrase, normalize active RMS ~0.14 (peak cap .83)
for (const c of cues) {
  const src = samples(readFileSync(join(root, c.file)));
  const d = resample(src.data, src.rate, SR);
  const ar = rms(d) || 1e-6;
  const pk = peak(d) || 1e-6;
  const g = Math.min(0.14 / ar, 0.83 / pk);
  const off = Math.round(c.s * SR);
  for (let i = 0; i < d.length && off + i < N; i++) voice[off + i] += d[i] * g;
}

// 2) music: regenerate bed, then duck ~0.018 RMS under speech, lift ~0.04 in holds
execFileSync("node", [join(root, "music.mjs"), join(root, `music-${film}.wav`), String(tl.dur)]);
const msrc = samples(readFileSync(join(root, `music-${film}.wav`)));
const music = resample(msrc.data, msrc.rate, SR).slice(0, N);
const mRms = rms(music) || 1e-6;
const gLow = 0.018 / mRms, gHigh = 0.04 / mRms;

// speech-active map: true where any phrase is playing
const active = new Uint8Array(N);
for (const c of cues) {
  for (let i = Math.round(c.s * SR); i < Math.min(N, Math.round(c.e * SR)); i++) active[i] = 1;
}
const ATK = Math.round(0.1 * SR), REL = Math.round(0.35 * SR);
let env = gHigh; // start lifted
for (let i = 0; i < N; i++) {
  const target = active[i] ? gLow : gHigh;
  const rate = target > env ? 1 / ATK : 1 / REL;
  env += (target - env) * Math.min(1, rate);
  music[i] *= env;
}

// 3) mix + single final gain, peak capped at .89
const mixd = new Float32Array(N);
let pk = 0;
for (let i = 0; i < N; i++) { mixd[i] = voice[i] + music[i]; pk = Math.max(pk, Math.abs(mixd[i])); }
const g = Math.min(1, 0.89 / (pk || 1));
if (g < 1) for (let i = 0; i < N; i++) mixd[i] *= g;
writeWav(join(root, `mix-${film}.wav`), mixd, SR);

// report segment means for verification
const seg = (s, e) => { const d = mixd.slice(Math.round(s * SR), Math.min(N, Math.round(e * SR))); return rms(d); };
console.log(`mix-${film}.wav ${(N / SR).toFixed(2)}s peak=${(pk * g).toFixed(2)} voiceFirst=${seg(cues[0].s, cues[0].e).toFixed(3)} voiceMid=${seg(cues[Math.floor(cues.length / 2)].s, cues[Math.floor(cues.length / 2)].e).toFixed(3)} voiceLast=${seg(cues[cues.length - 1].s, cues[cues.length - 1].e).toFixed(3)}`);
