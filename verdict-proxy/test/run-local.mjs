// Local verification of the bundled handler: fake key, stubbed Mindcase
// fetch, in-memory blobs. Run: node test/run-local.mjs  (after build-test)
const __dump = () => Object.fromEntries([...(globalThis.__blobmem||new Map()).entries()].map(([n,s])=>[n,[...s.entries()]]));
import handler from "../functions/verdict-test.mjs";

// ---- stub Mindcase fetch ----
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push(url);
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/jobs/")) {
    return j({ status: "completed", data: [{ title: "Test Widget", price: 29.99, currency: "USD", rating: 4.5, ratingsCount: 100, productUrl: "https://www.amazon.com/dp/B0TESTTEST", asin: "B0TESTTEST", brand: "TestCo", marketplace: "com", oneStar: 5, twoStar: 10 }] });
  }
  if (url.includes("/data/amazon/products/run")) {
    return j({ status: "queued", job_id: "job-1" });
  }
  if (url.includes("/data/amazon/reviews/run")) {
    return j({ status: "completed", data: [{ rating: 5, reviewText: "great", verifiedPurchase: true }, { rating: 1, reviewText: "broke", verifiedPurchase: true }, { rating: 5, reviewText: "ok", verifiedPurchase: false }] });
  }
  return j({ error: "unmocked " + url }, 500);
};

const origin = { origin: "https://jejak.base44.app" };
const post = (body, headers = {}) =>
  handler(new Request("https://x/api/verdict", { method: "POST", headers: { "content-type": "application/json", ...origin, ...headers }, body: JSON.stringify(body) }));

process.env.MINDCASE_API_KEY = "mk_live_fake_test";

// 1. wrong origin
let r = await handler(new Request("https://x/api/verdict", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ action: "track", event: "verdict_start", visitor_id: "v1" }) }));
console.log("wrong-origin:", r.status, r.status === 403 ? "OK" : "FAIL");

// 2. gate1Proof rejected by wrapper
r = await post({ action: "gate1Proof" });
console.log("gate1Proof:", r.status, r.status === 400 ? "OK" : "FAIL");

// 3. track writes blob key
r = await post({ action: "track", event: "verdict_start", visitor_id: "agent-test", ref: "agent-test", product_key: "amazon:b0testtest" });
console.log("track:", r.status, (await r.json()).ok ? "OK" : "FAIL");

// 4. verdict product stage -> mindcase product call + cache write
r = await post({ action: "verdict", input: "B0TESTTEST", stage: "product" });
let d = await r.json();
console.log("verdict1:", r.status, d.ok, "cached:", d.cached, "title:", d.product?.title || d.product?.name);

// 5. second call -> cached, no new mindcase product call
const before = calls.filter((u) => u.includes("amazon/products")).length;
r = await post({ action: "verdict", input: "B0TESTTEST", stage: "product" });
d = await r.json();
const after = calls.filter((u) => u.includes("amazon/products")).length;
console.log("verdict2-cached:", d.ok, d.cached === true, "productCalls:", before, "->", after, after === before ? "OK" : "FAIL");

// 6. budget floor: balance 5.0, floor default? entry refuses if remaining-cost < floor
process.env.MINDCASE_BALANCE_FLOOR_USD = "100";
r = await post({ action: "verdict", input: "B0NEWBUDG1", stage: "product" });
d = await r.json();
console.log("budget-floor:", r.status, d.ok === false || d.message ? JSON.stringify(d).slice(0, 140) : "?", );
delete process.env.MINDCASE_BALANCE_FLOOR_USD;

// 7. pending-job resume: stub a still-running job
globalThis.fetch = async (url, opts = {}) => {
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  if (url.includes("/balance")) return j({ usd_remaining: 5.0 });
  if (url.includes("/data/amazon/products/run")) return j({ job_id: "job-123", status: "queued" });
  if (url.includes("/jobs/")) return j({ status: "running" });
  if (url.includes("/data/amazon/reviews/run")) return j({ status: "completed", data: [] });
  return j({ error: "unmocked " + url }, 500);
};
// shorten deadline via env? entry has COLD_LOOKUP_DEADLINE_MS const — pending path writes pending cache then returns still_checking
r = await post({ action: "verdict", input: "B0PENDTES1", stage: "product" });
d = await r.json();
console.log("pending1:", r.status, JSON.stringify(d).slice(0, 160));

// second call -> should resume same jobId (pending cache)
r = await post({ action: "verdict", input: "B0PENDTES1", stage: "product" });
d = await r.json();
console.log("pending2:", r.status, JSON.stringify(d).slice(0, 160));

// 8. no key -> not configured
delete process.env.MINDCASE_API_KEY;
r = await post({ action: "verdict", input: "B0NOKEY001" });
d = await r.json();
console.log("nokey:", r.status, d.reason || d.code, /not configured/.test(d.reason || "") ? "OK" : "FAIL");

console.log("BLOBKEYS:", JSON.stringify(Object.keys(__dump()["verdict-events"] || {}).slice(0, 5)));
