// wav.mjs — minimal 16-bit PCM mono WAV parse/write + linear resample.
import { writeFileSync } from "node:fs";

export function wavInfo(buf) {
  let off = 12, rate = 22050;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === "fmt ") rate = buf.readUInt32LE(off + 12);
    if (id === "data") return { rate, start: off + 8, n: Math.floor(sz / 2), buf };
    off += 8 + sz + (sz % 2);
  }
  throw new Error("no data chunk");
}

export function samples(buf) {
  const { rate, start, n } = wavInfo(buf);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(start + i * 2) / 32768;
  return { rate, data: out };
}

export function resample(data, from, to) {
  if (from === to) return data;
  const n = Math.round((data.length * to) / from);
  const out = new Float32Array(n);
  const ratio = from / to;
  for (let i = 0; i < n; i++) {
    const x = i * ratio, i0 = Math.floor(x), f = x - i0;
    const a = data[Math.min(i0, data.length - 1)], b = data[Math.min(i0 + 1, data.length - 1)];
    out[i] = a + (b - a) * f;
  }
  return out;
}

export function rms(d, s = 0, e = d.length) {
  let sum = 0;
  for (let i = s; i < e; i++) sum += d[i] * d[i];
  return Math.sqrt(sum / Math.max(1, e - s));
}

export function peak(d) {
  let p = 0;
  for (const v of d) p = Math.max(p, Math.abs(v));
  return p;
}

export function writeWav(file, data, rate = 44100) {
  const N = data.length;
  const pcm = Buffer.alloc(44 + N * 2);
  pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write("WAVE", 8); pcm.write("fmt ", 12);
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(rate, 24);
  pcm.writeUInt32LE(rate * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
  pcm.write("data", 36); pcm.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    pcm.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  writeFileSync(file, pcm);
}
