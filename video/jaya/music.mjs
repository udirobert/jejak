// music.mjs — original instrumental bed, synthesized offline in pure node.
// 100bpm playful pizzicato motif (Karplus-Strong plucks) over brushed clicks
// and a mellow bass. Writes a mono 44.1k 16-bit WAV. Deterministic (seeded).
// Usage: node music.mjs <out.wav> <seconds>
import { writeFileSync } from "node:fs";

const SR = 44100, BPM = 100, BEAT = 60 / BPM, BAR = 4 * BEAT;
const DUR = +(process.argv[3] || 62);
const N = Math.round(DUR * SR);
const out = new Float32Array(N);

// seeded rng
let seed = 0x2f6e2b1;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

// Karplus-Strong pluck written into out[] at offset
function pluck(freq, t0, dur = 0.5, gain = 0.5) {
  const p = Math.max(2, Math.round(SR / freq));
  const buf = new Float32Array(p);
  for (let i = 0; i < p; i++) buf[i] = (rnd() * 2 - 1);
  const start = Math.round(t0 * SR), len = Math.min(Math.round(dur * SR), N - start);
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const v = buf[idx];
    out[start + i] += v * gain * Math.min(1, i / 80); // soften click
    const n = (idx + 1) % p;
    buf[idx] = 0.5 * (v + buf[n]) * 0.996;
    idx = n;
  }
}

// mellow bass: sine + soft 3rd harmonic, gentle attack/decay
function bass(freq, t0, dur = BAR, gain = 0.22) {
  const start = Math.round(t0 * SR), len = Math.min(Math.round(dur * SR), N - start);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / (SR * 0.06)) * Math.min(1, (len - i) / (SR * 0.4));
    out[start + i] += gain * env * (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(6 * Math.PI * freq * t));
  }
}

// brushed click: short filtered noise burst
function brush(t0, dur = 0.09, gain = 0.10) {
  const start = Math.round(t0 * SR), len = Math.min(Math.round(dur * SR), N - start);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const env = 1 - i / len;
    lp = 0.25 * lp + 0.75 * (rnd() * 2 - 1); // dark brush
    out[start + i] += gain * env * lp;
  }
}

// paper flick: slightly longer sweep
function flick(t0, gain = 0.08) {
  const start = Math.round(t0 * SR), len = Math.min(Math.round(0.16 * SR), N - start);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const x = i / len;
    lp = 0.1 * lp + 0.9 * (rnd() * 2 - 1);
    out[start + i] += gain * Math.sin(Math.PI * x) * lp;
  }
}

// stamp thump: damped low sine + noise pop
function thump(t0, gain = 0.5) {
  const start = Math.round(t0 * SR), len = Math.min(Math.round(0.35 * SR), N - start);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 14);
    out[start + i] += gain * env * (Math.sin(2 * Math.PI * 64 * t) + 0.3 * (rnd() * 2 - 1) * Math.exp(-t * 60));
  }
}

// Notes (Hz) — D major pentatonic-ish motif
const P = { D3: 146.83, G3: 196, A3: 220, B3: 246.93, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33 };
const motif = [P.D4, P.Fs4, P.A4, P.B4, P.A4, P.Fs4, P.E4, P.D4];
const motif2 = [P.B4, P.A4, P.Fs4, P.E4, P.D4, P.E4, P.Fs4, P.A4];
const bassRoots = [P.D3, P.D3, P.G3, P.A3];

const endSting = DUR - 5.0; // resolve near the end
let bar = 0;
for (let t = 0; t < endSting - BAR; t += BAR, bar++) {
  bass(bassRoots[bar % 4], t, BAR, 0.2);
  const notes = bar % 2 ? motif2 : motif;
  notes.forEach((f, i) => pluck(f, t + i * BEAT * 0.5 + (rnd() - 0.5) * 0.008, 0.4, 0.34));
  brush(t + BEAT); brush(t + 3 * BEAT);
  if (bar % 4 === 3) flick(t + 3.5 * BEAT);
}
// ending sting: low pluck + thump + final warm chord
thump(endSting, 0.55);
bass(P.D3, endSting + 0.05, 2.6, 0.3);
pluck(P.D4, endSting + 0.1, 1.8, 0.5);
pluck(P.A4, endSting + 0.35, 1.6, 0.4);
pluck(P.Fs4, endSting + 0.6, 2.0, 0.4);
pluck(P.D5, endSting + 0.9, 2.4, 0.45);

// normalize to -3dBFS peak
let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
const g = 0.7 / (peak || 1);
const pcm = Buffer.alloc(44 + N * 2);
pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write("WAVE", 8); pcm.write("fmt ", 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
pcm.write("data", 36); pcm.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) {
  const s = Math.max(-1, Math.min(1, out[i] * g));
  pcm.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
}
writeFileSync(process.argv[2] || "music.wav", pcm);
console.log("music.wav", DUR.toFixed(1) + "s", "peak→", (peak * g).toFixed(2));
