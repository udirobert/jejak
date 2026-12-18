// build-timeline.mjs — derive scene timing + caption cues from the real
// generated narration durations, then emit self-contained stage-<film>.html
// compositors (all copy, cue data and Jaya SVGs inlined; PNGs referenced).
// Usage: node build-timeline.mjs <filmRoot> <assetsDir>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] || ".";
const nar = JSON.parse(readFileSync(join(root, "narration.json"), "utf8"));
const phrases = JSON.parse(readFileSync(join(root, "phrases.json"), "utf8"));
const assets = JSON.parse(readFileSync(join(root, "assets/assets.json"), "utf8"));
const GAP = 0.22; // breath between phrases

function build(film, minDur, maxDur) {
  let t = 0;
  const scenes = [];
  const byScene = {};
  for (const p of phrases[film]) (byScene[p.scene] ??= []).push(p);
  for (const sc of nar[film].scenes) {
    const ps = byScene[sc.id] || [];
    const audioLen = ps.reduce((s, p) => s + p.dur, 0) + GAP * Math.max(0, ps.length - 1);
    let tail = sc.tail;
    let dur = sc.pad + audioLen + tail;
    const cues = [];
    let ct = t + sc.pad;
    for (const p of ps) {
      cues.push({ s: +ct.toFixed(3), e: +(ct + p.dur).toFixed(3), cap: p.cap, env: p.env, file: p.file });
      ct += p.dur + GAP;
    }
    scenes.push({ id: sc.id, s: +t.toFixed(3), e: +(t + dur).toFixed(3), cues });
    t += dur;
  }
  // shrink if over target: trim scene tails (floor 0.5s) proportionally;
  // phrase cue times are never touched — tails are silence only.
  let total = t;
  if (total > maxDur) {
    const over = total - maxDur;
    const tails = nar[film].scenes.map((s) => s.tail);
    const sumTail = tails.reduce((a, b) => a + b - 0.5, 0);
    const cutT = Math.min(over, sumTail);
    scenes.forEach((s, i) => { const cut = cutT * (tails[i] - 0.5) / sumTail; s.e -= cut; for (let j = i + 1; j < scenes.length; j++) { scenes[j].s -= cut; scenes[j].e -= cut; scenes[j].cues.forEach((c) => { c.s -= cut; c.e -= cut; }); } });
    total -= cutT;
    t = total;
  }
  if (total < minDur) {
    const need = minDur - total;
    const d = need / 2;
    scenes[0].e += d; scenes[0].s0 = scenes[0].s; // shift all later scenes
    scenes[scenes.length - 1].e += d;
    for (let i = 1; i < scenes.length - 1; i++) {
      scenes[i].s += d; scenes[i].e += d;
      scenes[i].cues.forEach((c) => { c.s += d; c.e += d; });
    }
    scenes[scenes.length - 1].s += d;
    scenes[scenes.length - 1].cues.forEach((c) => { c.s += d; c.e += d; });
    total += need;
  }
  return { film, dur: +total.toFixed(3), fps: 30, scenes };
}

const tlLong = build("long", 58, 64);
const tlShort = build("short", 26, 30);
writeFileSync(join(root, "timeline-long.json"), JSON.stringify(tlLong, null, 1));
writeFileSync(join(root, "timeline-short.json"), JSON.stringify(tlShort, null, 1));
console.log("long", tlLong.dur, "s ·", tlLong.scenes.length, "scenes | short", tlShort.dur, "s ·", tlShort.scenes.length, "scenes");

// Jaya for the curious review scene: raise the right brow
const jayaCurious = assets.jayaTee.replace('d="M138 77 Q146 72 154 77"', 'd="M138 74 Q146 66 154 71"');
const SVGS = { ...assets, jayaCurious };

const stageTpl = (tl, W, H, film) => `<!doctype html><html><head><meta charset="utf-8"><style>
@import url("https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700&family=IBM+Plex+Mono:wght@400;500&display=swap");
html,body{margin:0;background:#f4ecdc;overflow:hidden}
#stage{position:relative;width:${W}px;height:${H}px;background:
 radial-gradient(1200px 600px at 70% -10%, #faf4e6 0%, #f4ecdc 60%),
 repeating-linear-gradient(0deg, transparent 0 3px, rgba(60,45,30,.015) 3px 4px),
 #f4ecdc;font-family:'Schibsted Grotesk','DM Sans',system-ui,sans-serif}
.word{font-family:'Fraunces',Georgia,serif;font-variation-settings:'opsz' 144,'SOFT' 50,'WONK' 1}
.mono{font-family:'IBM Plex Mono',ui-monospace,monospace}
#proto{position:absolute;top:14px;right:16px;z-index:60;font:600 ${W>1000?13:11}px 'IBM Plex Mono',monospace;letter-spacing:.14em;color:#fff;background:#b34429;padding:5px 10px;border-radius:2px}
#cap{position:absolute;left:50%;transform:translateX(-50%);bottom:${W>1000?30:110}px;z-index:55;width:max-content;max-width:${W*0.86}px;box-sizing:border-box;background:rgba(38,30,22,.94);color:#f6efdf;font:500 ${W>1000?27:30}px/1.35 'Schibsted Grotesk',sans-serif;padding:12px 26px;border-radius:8px;text-align:center;display:none}
.panel{position:absolute;background:#f9f3e5;border:1px solid rgba(45,33,22,.28);box-shadow:0 16px 34px -18px rgba(30,25,18,.45);padding:10px}
.panel img{display:block;width:100%;height:auto}
.tape{position:absolute;width:80px;height:20px;background:rgba(214,199,160,.85);top:-10px;box-shadow:0 2px 3px rgba(30,25,18,.18)}
.jstamp{position:absolute;background:#efe6cf;border:1px solid rgba(45,33,22,.3);outline:1px dashed rgba(45,33,22,.35);outline-offset:-5px;box-shadow:0 18px 40px -18px rgba(30,27,22,.5)}
.jstamp .inner{background:#3d7a74;display:flex;align-items:center;justify-content:center;overflow:hidden}
.jaya svg{display:block}
.redstamp{position:absolute;font:700 ${W>1000?20:22}px 'IBM Plex Mono',monospace;color:#b34429;border:3px double #b34429;border-radius:4px;padding:4px 12px;transform:rotate(-9deg);letter-spacing:.1em;background:rgba(246,239,224,.7)}
.ktype{font-family:'Fraunces',Georgia,serif;font-variation-settings:'opsz' 144}
.abs{position:absolute}
</style></head><body><div id="stage">
<div id="proto">PROTOTYPE</div>
<div id="cap"></div>
<div id="layers"></div>
</div>
<script>window.FILM=${JSON.stringify(tl)};window.SVGS=${JSON.stringify(SVGS)};</script>
<script src="stage.js"></script>
</body></html>`;

writeFileSync(join(root, `stage-long.html`), stageTpl(tlLong, 1280, 720, "long"));
writeFileSync(join(root, `stage-short.html`), stageTpl(tlShort, 720, 1280, "short"));
console.log("stages written");
