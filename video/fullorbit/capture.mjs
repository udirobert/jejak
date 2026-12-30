// Capture rig for the Full Orbit demo film v2 — Playwright in the Daytona sandbox.
// v3 beats: the redesigned desk (verdict-first, adjust drawer), the seal ritual
// rail, the explorer of the SAME tx that ritual just sealed, the /verify
// second-party check in a stranger's browser, and the terminal verification
// closer (real five-check transcripts staged in terminal.html).
//
// Usage: node capture.mjs [segmentName]   (omit to run all)
import { chromium } from "playwright";
import * as fs from "node:fs/promises";

const OUT = new URL("./out/", import.meta.url).pathname;
const APP = "https://jejak.base44.app/market?piece=lucy-yak-original";
const W = 1600, H = 900;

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
    const el = [...document.querySelectorAll("button, a, summary")].find((x) => x.textContent.trim().toLowerCase().includes(t.toLowerCase()));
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
    const el = [...document.querySelectorAll("button, a, summary")].find((x) => x.textContent.trim().toLowerCase().includes(t.toLowerCase()));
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
  const files = (await fs.readdir(`${OUT}${name}`)).filter((f) => f.endsWith(".webm"));
  if (files.length === 1) {
    await fs.rename(`${OUT}${name}/${files[0]}`, `${OUT}${name}.webm`);
    await fs.rmdir(`${OUT}${name}`);
  } else {
    console.error(`segment ${name}: expected 1 webm, found ${files.length}`);
  }
}

const wait = (page, ms) => page.waitForTimeout(ms);

// ── Beat 1: the desk answers live — open the adjust drawer, flip the verdict ─
async function segDesk(browser) {
  const { ctx, page } = await newSegment(browser, "seg-desk");
  await page.goto(APP, { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 3000); // hold the first viewport: tickets, chart, break-even

  // scroll the adjust teaser into view and open the drawer
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button, a")].find((b) => /change my mind/i.test(b.textContent));
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1500);
  await cursorClick(page, "change my mind");
  await wait(page, 2200); // drawer opens

  // the shortcut chips live inside the drawer — flip the verdict with one
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => /twice as often/i.test(b.textContent));
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1300);
  await cursorClick(page, "twice as often");
  await wait(page, 3600); // the numbers recompute — the verdict responds

  // and the wears slider for the continuous feel — drag it right
  const slider = await page.evaluate(() => {
    const r = [...document.querySelectorAll("input[type=range]")][0];
    if (!r) return null;
    r.scrollIntoView({ block: "center", behavior: "instant" });
    const b = r.getBoundingClientRect();
    return { x: b.x, y: b.y + b.height / 2, w: b.width, min: +r.min, max: +r.max, val: +r.value };
  });
  if (slider) {
    const startX = slider.x + ((slider.val - slider.min) / (slider.max - slider.min)) * slider.w;
    const endX = slider.x + slider.w * 0.55;
    await page.evaluate(([x, y]) => window.__cursor?.move(x, y), [startX, slider.y]);
    await wait(page, 500);
    await page.mouse.move(startX, slider.y);
    await page.mouse.down();
    for (let i = 1; i <= 14; i++) {
      const x = startX + ((endX - startX) * i) / 14;
      await page.mouse.move(x, slider.y);
      await page.evaluate(([x, y]) => window.__cursor?.move(x, y), [x, slider.y]);
      await wait(page, 70);
    }
    await page.mouse.up();
    await wait(page, 2800); // hold the settled state
  }

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 800);
  await closeSegment(ctx, "seg-desk");
  console.log("seg-desk captured");
}

// ── Beat 2: the ritual — seal lands, the rail stamps step 1, step 2 pulses ──
async function segRitual(browser) {
  const { ctx, page } = await newSegment(browser, "seg-ritual");
  await page.goto(APP, { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 1800);

  // the desk renders the seal card late — wait for it to exist before scrolling,
  // otherwise the scrollIntoView no-ops and the beat's timeline drifts
  await page.waitForFunction(
    () => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Seal this decision"),
    { timeout: 20000 }
  );
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Seal this decision");
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await wait(page, 1600);

  await cursorClick(page, "Seal this decision");
  await page.waitForFunction(
    () => document.body.innerText.includes("ledger") && /open the transaction/i.test(document.body.innerText),
    { timeout: 45000 }
  );
  // reframe on the sealed state explicitly — the layout reflows when the
  // receipt + rail replace the card, and the pre-click centring misses it
  await page.evaluate(() => {
    // centre on the transaction link itself — the rail around it is the shot
    const a = [...document.querySelectorAll("a")].find((x) => /open the transaction/i.test(x.textContent) || /stellar\.expert/.test(x.href));
    if (a) {
      const y = a.getBoundingClientRect().top + window.scrollY - 330;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
    window.__cursor?.move(1480, 820); // park the cursor off the content
  });
  // the rail is up: step 1 stamped, ledger number, step 2 pulsing — hold it
  await wait(page, 7000);

  // capture this seal's tx hash so the explorer beat shows the SAME transaction
  const tx = await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => /open the transaction/i.test(x.textContent) || /stellar\.expert/.test(x.href));
    const m = (a?.href || "").match(/tx\/([0-9a-f]{64})/);
    return m ? m[1] : null;
  });
  if (tx) {
    await fs.writeFile(`${OUT}ritual-tx.txt`, tx);
    console.log("ritual tx:", tx.slice(0, 12) + "…");
  }

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 600);
  await closeSegment(ctx, "seg-ritual");
  console.log("seg-ritual captured");
}

// ── Beat 3: the ledger — the SAME transaction, timestamped, public ─────────
async function segExplorer(browser) {
  let txHash = "4a641304b84845abd15c6ba1a35228220e90be23eb3f2105dfc1e0c62ce1dbc2"; // signed sample fallback
  try {
    txHash = (await fs.readFile(`${OUT}ritual-tx.txt`, "utf8")).trim() || txHash;
  } catch {}
  const { ctx, page } = await newSegment(browser, "seg-explorer");
  await page.goto(`https://stellar.expert/explorer/testnet/tx/${txHash}`, { waitUntil: "domcontentloaded" });
  await wait(page, 5000);
  await smoothScroll(page, 500, 2200);
  await wait(page, 2600);
  await closeSegment(ctx, "seg-explorer");
  console.log("seg-explorer captured (tx", txHash.slice(0, 10) + "…)");
}

// ── Beat 4: the second party — /verify checks a stranger's receipt in-browser
async function segVerify(browser) {
  const { ctx, page } = await newSegment(browser, "seg-verify");
  await page.goto("https://jejak.base44.app/verify", { waitUntil: "networkidle" });
  await cleanChrome(page);
  await injectCursor(page);
  await wait(page, 2200); // hold the premise: "someone sent you the receipt"

  await cursorClick(page, "try the sample receipt");

  // the checks run live against Horizon + the contracts — wait for the verdict
  await page.waitForFunction(
    () => /checks out|does not check out|not verified/i.test(document.body.innerText),
    { timeout: 60000 }
  );
  await page.evaluate(() => window.__cursor?.move(1480, 820)); // park off the content
  await wait(page, 3600); // hold the banner + the green rows as they land

  // drift down through the rows into the receipt detail — what was assumed
  await smoothScroll(page, 460, 2400);
  await wait(page, 2800); // hold the detail grid: inputs, verdict, anchored-by

  await page.evaluate(() => window.__cursor?.hide());
  await wait(page, 600);
  await closeSegment(ctx, "seg-verify");
  console.log("seg-verify captured");
}

// ── Beat 5: the terminal — verify the signed receipt, then break it ─────────
async function segTerminal(browser) {
  const { ctx, page } = await newSegment(browser, "seg-terminal");
  await page.goto("file://" + new URL("./terminal.html", import.meta.url).pathname, { waitUntil: "load" });
  await wait(page, 900);
  await page.evaluate(() => window.termStart());
  await page.waitForFunction(() => window.termDone === true, { timeout: 60000 });
  await wait(page, 900);
  await closeSegment(ctx, "seg-terminal");
  console.log("seg-terminal captured");
}

const segments = {
  "seg-desk": segDesk,
  "seg-ritual": segRitual,
  "seg-explorer": segExplorer,
  "seg-verify": segVerify,
  "seg-terminal": segTerminal,
};

const only = process.argv[2];
const browser = await chromium.launch({
  args: ["--disable-dev-shm-usage", "--force-color-profile=srgb", "--allow-file-access-from-files"],
});
for (const [name, fn] of Object.entries(segments)) {
  if (only && name !== only) continue;
  try {
    await fn(browser);
  } catch (e) {
    console.error(`${name} failed:`, e.message);
  }
}
await browser.close();
console.log("capture run complete");
