// frames.mjs — render the deterministic stage frame-by-frame to PNG.
// Usage: node frames.mjs <stage.html> <outDir> [t0] [t1]
import sparticuz from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const [stage, outDir, t0s, t1s] = process.argv.slice(2);
const t0 = +(t0s || 0);
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), headless: true, args: sparticuz.args });
const page = await browser.newPage();
await page.goto("file://" + stage, { waitUntil: "networkidle" });
const meta = await page.evaluate(() => ({ w: window.FILM.film === "short" ? 720 : 1280, h: window.FILM.film === "short" ? 1280 : 720, dur: window.FILM.dur, fps: window.FILM.fps }));
const t1 = t1s != null ? +t1s : meta.dur;
mkdirSync(outDir, { recursive: true });
await page.setViewportSize({ width: meta.w, height: meta.h });
await page.evaluate(() => document.fonts.ready);
const n0 = Math.round(t0 * meta.fps), n1 = Math.round(t1 * meta.fps);
console.log(`frames ${n0}..${n1} @${meta.w}x${meta.h}`);
for (let i = n0; i < n1; i++) {
  const ms = (i / meta.fps) * 1000;
  await page.evaluate((m) => window.render(m), ms);
  await page.screenshot({ path: `${outDir}/f${String(i).padStart(5, "0")}.png`, omitBackground: false });
  if (i % 120 === 0) console.log("f", i);
}
await browser.close();
console.log("done", n1 - n0);
