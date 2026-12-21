// Capture rig for the Full Orbit demo film — Playwright in the Daytona sandbox.
// Each beat records in its own browser context so every segment lands as a
// separate webm in out/. Cursor overlay + DOM clicks ported from ../ego/lib.mjs.
//
// Usage: node capture.mjs [segmentName]   (omit to run all)
import { chromium } from "playwright";
import * as fs from "node:fs/promises";

const OUT = new URL("./out/", import.meta.url).pathname;
const APP = "https://jejak.base44.app/market?piece=lucy-yak-original";
const W = 1280, H = 720;

async function injectCursor(page) {
  await page.evaluate(() => {
    if (window.__cursor) return;
    const dot = document.createElement("div");
    dot.id = "__cursor-dot";
    dot.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;width:14px;height:14px;border-radius:50%;background:#1E1B16;box-shadow:0 0 0 3px rgba(255,255,255,.85),0 2px 8px rgba(0,0,0,.35);pointer-events:none;transform:translate(-100px,-100px);transition:transform .38s cubic-bezier(.3,.7,.3,1),opacity .2s;opacity:0;";
    const ring = document.createElement("div");
    ring.id = "__cursor-ring";
    ring.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;width:34px;height:34px;margin:-10px 0 0 -10px;border-radius:50%;border:2px solid rgba(200,68,43,.9);pointer-events:none;transform:translate(-100px,-100px) scale(1);opacity:0;";
    document.documentElement.appendChild(dot);
    document.documentElement.appendChild(ring);
    window.__cursor = {
      move(x, y) {
        dot.style.opacity = "1"; ring.style.opacity = "0";
        dot.style.transform = `translate(${x - 7}px,${y - 7}px)`;
        ring.style.transform = `translate(${x - 7}px,${y - 7}px) scale(1)`;
      },
      async click() {
        ring.style.transition = "none"; ring.style.opacity = "1"; ring.style.transform += " scale(1.4)";
        await new Promise((r) => setTimeout(r, 30));
        ring.style.transition = "transform .3s ease-out,opacity .35s";
        ring.style.transform = ring.style.transform.replace(" scale(1.4)", " scale(.85)");
        await new Promise((r) => setTimeout(r, 350));
        ring.style.opacity = "0";
      },
      hide() { dot.style.opacity = "0"; ring.style.opacity = "0"; },
    };
  });
}

// Hide the Base44 editor badge and anything else fixed in the bottom-right.
async function cleanChrome(page) {
  await page.addStyleTag({
    content: `
      #base44-edit-badge, iframe[src*="base44"], [class*="base44-badge"] { display: none !important; }
    `,
  });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("div, button, a")) {
      if (/edit with base\s*44/i.test(el.textContent || "") && el.children.length < 6) {
        const host = el.closest("div[style*='position']") || el;
        host.style.display = "none";
      }
    }
  });
}

async function cursorClick(page, text) {
  const box = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((x) => x.textContent.trim().toLowerCase().includes(t.toLowerCase()));
    if (!el) return null;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, text);
  if (!box) throw new Error("cursorClick: no element with text " + text);
  await page.evaluate(([x, y]) => window.__cursor?.move(x, y), [box.x, box.y]);
  await page.waitForTimeout(650);
  const p = page.evaluate(() => window.__cursor?.click());
  await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((x) => x.textContent.trim().toLowerCase().includes(t.toLowerCase()));
    el?.click();
  }, text);
  await p;
}

async function smoothScroll(page, toY, ms = 1300) {
  await page.evaluate(
    ([toY, ms]) =>
      new Promise((resolve) => {
        const from = window.scrollY;
        const start = performance.now();
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        function step(now) {
          const t = Math.min((now - start) / ms, 1);
          window.scrollTo(0, from + (toY - from) * ease(t));
          if (t < 1) requestAnimationFrame(step); else resolve();
        }
        requestAnimationFrame(step);
      }),
    [toY, ms],
  );
}

async function newSegment(browser, name) {
  const dir = `${OUT}${name}`;
  await fs.mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir, size: { width: W, height: H } },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  return { ctx, page };
}

async function closeSegment(ctx, name) {
  await ctx.close();
  // playwright writes one webm per context into the dir; rename deterministically
  const files = (await fs.readdir(`${OUT}${name}`)).filter((f) => f.endsWith(".webm"));
  if (files.length === 1) {
    await fs.rename(`${OUT}${name}/${files[0]}`, `${OUT}${name}.webm`);
    await fs.rmdir(`${OUT}${name}`);
  } else {
    console.error(`segment ${name}: expected 1 webm, found ${files.length}`);
  }
}

const wait = (page, ms) => page.waitForTimeout(ms);

// ── Beat 1: the desk is live — click a chip, the verdict flips ─────────────
async function segDesk(browser) {
  const { ctx, page } = await newSegment(browser, "seg-desk");
  await page.goto(APP, { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 2500); // let the desk settle on screen

  // scroll the wear comparison into view
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("twice as often"));
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1500);

  // click the verdict-flipping chip
  await cursorClick(page, "Wear the other pair twice as often");
  await wait(page, 3200); // numbers + verdict animate

  await cursorClick(page, "60 wears");
  await wait(page, 3200);

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 1200);
  await closeSegment(ctx, "seg-desk");
  console.log("seg-desk captured");
}

// ── Beat 2: seal — the stamp lands, ledger number appears ──────────────────
async function segSeal(browser) {
  const { ctx, page } = await newSegment(browser, "seg-seal");
  await page.goto(APP, { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 1800);

  // scroll the seal card into view
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Seal this decision");
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1600);

  await cursorClick(page, "Seal this decision");
  // sealing takes seconds — the stamp animates in when the tx lands
  await page.waitForFunction(
    () => document.body.innerText.includes("SEALED") || document.body.innerText.includes("could not seal"),
    { timeout: 45000 }
  );
  await wait(page, 4500); // hold on the sealed state — ledger + fingerprint visible

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 600);
  await closeSegment(ctx, "seg-seal");
  console.log("seg-seal captured");
}

// ── Beat 3: the ledger — stellar.expert shows the memo hash, timestamped ────
async function segExplorer(browser, txHash) {
  const { ctx, page } = await newSegment(browser, "seg-explorer");
  await page.goto(`https://stellar.expert/explorer/testnet/tx/${txHash}`, { waitUntil: "domcontentloaded" });
  await wait(page, 5000); // explorer is JS-heavy
  // slow scroll down the transaction page — memo + timestamp visible
  await smoothScroll(page, 500, 2200);
  await wait(page, 2600);
  await closeSegment(ctx, "seg-explorer");
  console.log("seg-explorer captured");
}

// ── Beat 4+5: verify match, then one penny breaks it ───────────────────────
async function segVerify(browser) {
  const { ctx, page } = await newSegment(browser, "seg-verify");
  await page.goto(APP, { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 1800);

  // seal first (off-camera-quick) so the verify buttons exist
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Seal this decision");
    el?.scrollIntoView({ block: "center", behavior: "instant" });
    el?.click();
  });
  await page.waitForFunction(
    () => document.body.innerText.includes("SEALED") || document.body.innerText.includes("could not seal"),
    { timeout: 45000 }
  );
  // jump cut: scroll so the verify buttons are centred
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => /check the fingerprint/i.test(b.textContent));
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1800);

  await cursorClick(page, "check the fingerprint");
  await page.waitForFunction(
    () => /exactly what was sealed|no match/i.test(document.body.innerText),
    { timeout: 20000 }
  );
  await wait(page, 3200); // hold the match verdict

  await cursorClick(page, "penny");
  await page.waitForFunction(
    () => /one penny changed|fingerprint broke/i.test(document.body.innerText),
    { timeout: 20000 }
  );
  await wait(page, 4200); // hold the mismatch — the money shot

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 600);
  await closeSegment(ctx, "seg-verify");
  console.log("seg-verify captured");
}

const segments = {
  "seg-desk": segDesk,
  "seg-seal": segSeal,
  "seg-explorer": segExplorer,
  "seg-verify": segVerify,
};

const only = process.argv[2];
const txHash = process.argv[3] || "a79f7937e3ec5b1636b0669a97de587f9b268c158869075b80ea88e071a0b711";

const browser = await chromium.launch({
  args: ["--disable-dev-shm-usage", "--force-color-profile=srgb"],
});
for (const [name, fn] of Object.entries(segments)) {
  if (only && name !== only) continue;
  try {
    await fn(browser, txHash);
  } catch (e) {
    console.error(`${name} failed:`, e.message);
  }
}
await browser.close();
console.log("capture run complete");
