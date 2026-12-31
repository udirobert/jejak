// Generates compositions/captions.html + assets/caption-words.json from
// per-line whisper transcripts and absolute line start times.
// Usage: node build-captions-v9.mjs timings.json
// timings.json: [{ "id": "L0a", "start": 1.2 }, ...] — seconds in film time.
// Reads assets/transcript-<id>.json for word offsets relative to line start.
import * as fs from "node:fs";

const timings = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const FIX = { jejak: "jejak" }; // display corrections — whisper hears "Jay Jack"/"GJax"
function displayWord(w) {
  const clean = w.replace(/[.,—–-]/g, "").toLowerCase();
  if (["gjax", "g-jack", "jay", "jay jack", "jejak", "g"].includes(clean) || /^jay$/i.test(clean)) return "jejak";
  return w;
}

const groups = [];
const wordsOut = [];
for (const line of timings) {
  const tr = JSON.parse(fs.readFileSync(`assets/transcript-${line.id}.json`, "utf8"));
  const words = (Array.isArray(tr) ? tr : tr.words || tr.entries || []).map((w) => ({
    text: displayWord((w.word ?? w.text ?? "").trim()),
    start: line.start + (w.start ?? w.startSeconds ?? 0),
    end: line.start + (w.end ?? w.endSeconds ?? 0),
  })).filter((w) => w.text);
  // merge "Jay" + "Jack" style splits of jejak
  const merged = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const n = words[i + 1];
    if (/^(jay|jejak)$/i.test(w.text.replace(/[.,]/g, "")) && n && /^jack/i.test(n.text.replace(/[.,]/g, ""))) {
      merged.push({ text: "jejak.", start: w.start, end: n.end });
      i++;
    } else if (/^g-?jack/i.test(w.text) || /^gjax/i.test(w.text)) {
      merged.push({ ...w, text: "jejak" });
    } else if (/^everywhere$/i.test(w.text) && line.id === "L5w") {
      merged.push({ ...w, text: "Every wear" });
    } else if (/^god$/i.test(w.text) && line.id === "L1") {
      merged.push({ ...w, text: /says/i.test(n?.text || "") ? "Gut" : "gut" });
    } else if (/^time$/i.test(w.text) && n && /^stamped/i.test(n.text) && line.id === "L4") {
      merged.push({ text: "timestamped,", start: w.start, end: n.end });
      i++;
    } else if (/^or$/i.test(w.text) && line.id === "L6") {
      merged.push({ ...w, text: "Or" });
    } else merged.push(w);
  }
  // group into chunks of <=5 words, break at sentence punctuation
  let cur = [];
  const flush = () => { if (cur.length) { groups.push(cur); cur = []; } };
  for (const w of merged) {
    cur.push(w);
    if (cur.length >= 5 || /[.!?…]$/.test(w.text)) flush();
  }
  flush();
}

let html = `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    .cap-group {
      position: absolute; left: 0; right: 0; bottom: 76px; text-align: center;
      font-family: "IBM Plex Mono", monospace; font-size: 32px; font-weight: 500;
      letter-spacing: 0.01em; color: #1e1b16; visibility: hidden; overflow: visible; padding: 0 240px;
    }
    .cw {
      display: inline-block; margin: 0 4px; background: rgba(243, 237, 226, 0.93);
      padding: 5px 9px; box-shadow: 0 2px 10px rgba(30, 27, 22, 0.10);
    }
  </style>
  <div id="root" data-composition-id="captions">
`;
const scripts = [];
groups.forEach((g, gi) => {
  const id = `cap-g${gi}`;
  html += `    <div class="cap-group" id="${id}" style="opacity:0">` +
    g.map((w, wi) => `<span class="cw" id="${id}-w${wi}">${w.text}</span>`).join("\n      ") +
    `</div>\n`;
  const on = Math.max(0, g[0].start - 0.06);
  let off = g[g.length - 1].end + 0.28;
  const nxt = groups[gi + 1];
  if (nxt) off = Math.min(off, nxt[0].start - 0.22);
  scripts.push(
    `    tl.set("#${id}", { visibility: "visible" }, ${on.toFixed(2)});`,
    `    tl.fromTo("#${id}", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power1.out" }, ${on.toFixed(2)});`,
    `    tl.to("#${id}", { opacity: 0, duration: 0.12, ease: "power2.in" }, ${off.toFixed(2)});`,
    `    tl.set("#${id}", { visibility: "hidden" }, ${(off + 0.12).toFixed(2)});`,
  );
  g.forEach((w) => wordsOut.push({ ...w, group: gi }));
});
html += `  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${scripts.join("\n")}
    window.__timelines["captions"] = tl;
    tl.seek(0);
  </script>
</template>
`;
fs.writeFileSync("compositions/captions.html", html);
fs.writeFileSync("assets/caption-words.json", JSON.stringify(wordsOut, null, 1));
console.log(`captions.html: ${groups.length} groups, ${wordsOut.length} words`);
