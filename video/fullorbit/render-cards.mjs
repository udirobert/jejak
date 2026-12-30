// Render the title/end cards to PNG at exactly 1280x720.
// Usage: node render-cards.mjs
import { chromium } from "playwright";
import * as fs from "node:fs/promises";

const OUT = new URL("./out/", import.meta.url).pathname;
await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
for (const name of ["card-title", "card-end", "card-open"]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("file://" + new URL(`./${name}.html`, import.meta.url).pathname);
  await page.waitForTimeout(2500); // webfonts settle
  await page.screenshot({ path: `${OUT}${name}.png` });
  await page.close();
  console.log(`${name}.png rendered`);
}
await browser.close();
