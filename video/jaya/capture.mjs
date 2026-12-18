// capture.mjs — collect real /shop assets for the film: high-DPI element crops
// and live Jaya SVG markup in each outfit/fabric state.
// Usage: node capture.mjs  (app on :4173; API routes stubbed with {ok:true})
import sparticuz from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:4173";
const OUT = "/tmp/qa/film/assets";
mkdirSync(OUT, { recursive: true });
const URL_BLACK = "https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551707239";

const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), headless: true, args: sparticuz.args });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.route("**/*", async (route) => {
  const u = new URL(route.request().url());
  if (u.pathname.includes("/api/") || u.pathname.includes("functions")) {
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  }
  if (u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.hostname.includes("fonts.g")) return route.continue();
  return route.abort();
});

const shot = async (sel, name) => {
  await page.locator(sel).first().screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
};
const svg = async (sel, idx = 0) => page.locator(sel).nth(idx).evaluate((n) => n.outerHTML);

await page.goto(`${BASE}/shop`, { waitUntil: "networkidle" });
await page.waitForSelector(".sh-intro");

// hero: present-pose Jaya svg + the real form filled with the listing URL,
// caret reset so the field shows the start of the URL
const jayaPresent = await svg(".sh-hero-stamp [data-jaya]");
await page.locator("#sh-url").fill(URL_BLACK);
await page.evaluate(() => {
  const el = document.getElementById("sh-url");
  el.setSelectionRange(0, 0);
  el.scrollLeft = 0;
  el.blur();
});
await shot(".sh-intro-copy .sh-url", "hero-form");
await page.locator(".sh-primary", { hasText: "Make a stamp" }).click();
await page.waitForSelector(".sh-idstrip");
await shot(".sh-idstrip", "idstrip");

// style: default tee+trainers svg; looks strip in each state; then +bag
const jayaTee = await svg(".sh-lookbox [data-jaya]");
await shot(".sh-looks", "looks-default");
await page.locator(".sh-look").nth(0).click(); // hoodie
await page.waitForTimeout(300);
const jayaHoodie = await svg(".sh-lookbox [data-jaya]");
await shot(".sh-looks", "looks-hoodie");
await page.locator("button", { hasText: "Add bag" }).click();
await page.waitForTimeout(300);
const jayaBag = await svg(".sh-lookbox [data-jaya]");
await shot(".sh-looks", "looks-bag");
// mark ALL extras owned → a legible finished estimate, not blank fields
for (const cb of await page.locator(".sh-extra input[type=checkbox]").all()) await cb.check();
await page.waitForTimeout(300);
await shot(".sh-extras", "extras");

// reviews
await page.locator(".sh-tab", { hasText: "Reviews" }).click();
await page.waitForTimeout(400);
await shot(".sh-reviews", "reviews");

// compare: rail, UK6 ticket + exclusion, green pair + table
await page.locator(".sh-tab", { hasText: "Compare" }).click();
await page.waitForTimeout(400);
await shot(".sh-sec .sh-rail", "tickets");
await page.locator(".sh-ticket", { hasText: "Cotton 6R" }).click();
await page.waitForTimeout(300);
await shot(".sh-ticket-on", "ticket-uk6");
await shot(".sh-sec .sh-reviews", "excluded");
await page.locator(".sh-ticket", { hasText: "Green cord" }).click();
await page.waitForTimeout(400);
await shot(".sh-jaya-pair", "pair");
await shot(".sh-cmp", "cmp");
await shot(".sh-delta", "delta");
const pairSvgs = await page.locator(".sh-jaya-pair [data-jaya]").evaluateAll((ns) => ns.map((n) => n.outerHTML));

writeFileSync(`${OUT}/assets.json`, JSON.stringify({
  jayaPresent, jayaTee, jayaHoodie, jayaBag,
  jayaCottonPair: pairSvgs[0], jayaGreenPair: pairSvgs[1],
}, null, 1));
console.log("assets.json written");
await browser.close();
