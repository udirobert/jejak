import { assertEquals, assertThrows } from "jsr:@std/assert";
import { basketMix, benchmark, deal, minor, readComparables, receiptPieces, stockScenario, trueCost, wearComparison, wearDecision } from "./priceDesk.js";

Deno.test("delivered cost stays unknown until postage is explicit; net resale is subtracted once", () => {
  const inputs = { price: 3456, shipping: 1728, netResale: 1200, wears: 20 };
  assertEquals(trueCost(inputs), { delivered: 5184, adjusted: 3984, perWear: 199 });
  assertEquals(trueCost({ ...inputs, shipping: null }), { delivered: null, adjusted: null, perWear: null });
  assertEquals(trueCost({ ...inputs, shipping: 0 })?.delivered, 3456);
  assertEquals(trueCost({ ...inputs, netResale: 5294 })?.perWear, -6);
  assertEquals(trueCost({ ...inputs, wears: 0 }), null);
  assertEquals(trueCost({ ...inputs, shipping: -1 }), null);
  assertEquals(trueCost({ ...inputs, netResale: 0.5 }), null);
});

Deno.test("shipping text respects currency, delivery thresholds and unknown fees", () => {
  const ebay = ["+\u00a33.71 delivery", "Free delivery in 3 days", "+S$4 delivery", "Free delivery on \u00a339+", undefined];
  const { accepted } = readComparables(ebay.map((shipping, item_id) => ({
    title: "Pullover", currency: "GBP", price: 30, shipping, item_id,
  })), "GBP");
  assertEquals(accepted.map((row) => row.shipping), [371, 0, null, null, null]);
  const offer = { type: "google_shopping_serp", title: "Crew", product_id: "123", price: 45, seller: "Shop", currency: "GBP",
    delivery_info: { delivery_message: "Free delivery on \u00a3100+" } };
  const shopping = readComparables([{ type: "shopping", datetime: "2026-12-16 10:00:00 +00:00", items: [
    offer, offer, { ...offer, type: "google_shopping_carousel" }, { ...offer, currency: "USD" },
  ] }], "GBP");
  assertEquals(shopping.accepted.map((r) => [r.kind, r.merchant, r.shipping, r.date]), [["ask", "Shop", null, "2026-12-16"]]);
  assertEquals(shopping.skipped, 3);
});

Deno.test("markdown reduces sales receipts but not the landed batch outlay", () => {
  const batch = { price: 10000, markdownPct: 20, inbound: 400, cost: 3500, feePct: 10,
    overhead: 500, targetPct: 40, units: 20, soldUnits: 15 };
  assertEquals(stockScenario(batch), { realised: 8000, landed: 3900, ceiling: 3100, fee: 800,
    net: 6700, contribution: 2800, outlay: 78000, cash: 22500, remaining: 5, breakEven: 12 });
  assertEquals(stockScenario({ ...batch, markdownPct: 90 })?.ceiling, null);
  assertEquals(stockScenario({ ...batch, inbound: -1 }), null);
});

Deno.test("receipt mix uses paid quantities, not label count or skipped lines", () => {
  const pieces = receiptPieces([
    { description: "Cotton", unit_price: "39.95", quantity: 2, brand: "Thread" },
    { name: "Belt", unit_price: 20, brand: "thread " },
    { description: "Tax", unit_price: 5, traceable: false },
    { description: "Return", unit_price: 50, quantity: -1 },
    { description: "Blank", unit_price: 0 },
  ], "GBP");
  assertEquals(basketMix(pieces), {
    units: 3, spend: 9990, brands: [{ label: "Thread", units: 3, spend: 9990 }],
  });
  assertThrows(() => basketMix([...pieces, { ...pieces[0], currency: "SGD" }]));
  assertEquals(minor("19.995"), null);
});

Deno.test("Monid intake keeps the two markets separate and omits uncertain sale prices", () => {
  const sale = { name: "Hoodie", currency: "GBP", sold_at: "2026-12-04T00:00:00+00:00", sold_price: "49.99", id: "8" };
  const ask = { item_id: 1, title: "Hoodie", price: 89, currency: "GBP" };
  const { accepted, skipped } = readComparables({ output: { results: [
    sale, sale, { ...sale, id: 2, best_offer_accepted: true }, { ...sale, id: 3, currency: "SGD" },
    { ...sale, id: 4, sold_at: "" }, { ...sale, id: 5, sold_price: null }, { ...sale, id: 6, sold_price: 50 },
    { ...sale, id: 7, sold_price: 20 }, { ...sale, id: 9, sold_price: 70 },
    { ...ask, url: "https://notebay.com/listing" }, { ...ask, item_id: 2, price_text: "89 to 125" },
  ] } }, "GBP");
  assertEquals(skipped, 5);
  assertEquals(accepted.at(-1)?.url, null);
  assertEquals(benchmark(accepted, "ask", "GBP"), { count: 1, median: null, low: 8900, high: 8900 });
  assertEquals(benchmark(accepted, "sold", "GBP"), { count: 4, median: 5000, low: 2000, high: 7000 });
  assertEquals(benchmark(accepted, "sold", "SGD").count, 0);
  assertThrows(() => readComparables({ error: "No results" }, "GBP"));
});

Deno.test("undated sold-feed records stay review-only and missing shipping is not free", () => {
  const row = { id: "80", name: "Fleece", sold_price: 19.99, currency: "GBP" };
  const { accepted, undated, skipped } = readComparables({ results: [
    row, row, { ...row, id: "81", shipping_price: 44.46 }, { ...row, id: "82", shipping_price: 0 },
    { ...row, id: "83", sold_at: "invalid" }, { ...row, id: "84", best_offer_accepted: true },
  ] }, "GBP");
  assertEquals(accepted, []);
  assertEquals(skipped, 3);
  assertEquals(undated.map((r) => r.shipping), [null, 4446, 0]);
  assertEquals(benchmark(undated, "sold", "GBP").count, 0);
  assertEquals(benchmark(undated, "ask", "GBP").count, 0);
});

Deno.test("whole-wear threshold compares unrounded costs and can reverse", () => {
  const s = { adjusted: 6395, wears: 51, alternativeCost: 2500, alternativeWears: 20 };
  assertEquals(wearComparison(s), { threshold: 52, alternativePerWear: 125, cheaper: "alternative" });
  assertEquals(wearComparison({ ...s, wears: 52 })?.cheaper, "piece");
  assertEquals(wearComparison({ ...s, wears: 60, alternativeWears: 40 })?.cheaper, "alternative");
  assertEquals(wearComparison({ ...s, adjusted: 5000, wears: 40 })?.cheaper, "tie");
  assertEquals(wearComparison({ ...s, adjusted: 7500 })?.threshold, 60);
  assertEquals(wearComparison({ ...s, adjusted: -1 })?.threshold, 1);
  assertEquals(wearComparison({ ...s, alternativeCost: 1 })?.threshold, 127900);
  for (const patch of [{ adjusted: null }, { alternativeCost: 0 }, { alternativeWears: 0 }, { wears: 1.5 }]) {
    assertEquals(wearComparison({ ...s, ...patch }), null);
  }
});

Deno.test("buy ceiling and batch cash do not count unsold stock as revenue", () => {
  const batch = { price: 12000, feePct: 10, overhead: 500, targetPct: 40, units: 20, soldUnits: 15, cost: 5000 };
  assertEquals(deal(batch), {
    fee: 1200, net: 10300, ceiling: 5500, contribution: 5300,
    outlay: 100000, cash: 54500, remaining: 5, breakEven: 10,
  });
  assertEquals(deal({ ...batch, soldUnits: 0 })?.cash, -100000);
  assertEquals(deal({ ...batch, feePct: 100 })?.breakEven, null);
  assertEquals(deal({ ...batch, targetPct: 90 })?.ceiling, null);
  assertEquals(deal({ ...batch, soldUnits: 21 }), null);
  assertEquals(deal({ ...batch, price: 999, feePct: 0, overhead: 0 })?.ceiling, 599);
});

Deno.test('the first strictly cheaper alternative wear is not a rounded tie', () => {
  const s = {price:5900, shipping:495, netResale:0, wears:60, alternativeCost:2500, alternativeWears:20};
  assertEquals(wearDecision(s)?.flip,24);
  assertEquals(wearDecision({...s,alternativeWears:23})?.cheaper,'piece');
  assertEquals(wearDecision({...s,alternativeWears:24})?.cheaper,'alternative');
  assertEquals(wearDecision({...s,shipping:395})?.threshold,51);
  assertEquals(wearDecision({...s,shipping:null}),null);
  assertEquals(wearDecision({...s,netResale:6395})?.flip,null);
  const doubled = {...s,alternativeWears:40};
  assertEquals(wearDecision(doubled),{threshold:103,alternativePerWear:63,cheaper:'alternative',ceiling:3750,exact:true,flip:24});
  const tie = {...doubled,price:3255};
  assertEquals(wearDecision(tie)?.cheaper,'tie');
  assertEquals(wearDecision(tie)?.flip,41);
  assertEquals(wearDecision({...doubled,netResale:500})?.ceiling,4250);
  const fractional = {...s,alternativeWears:23};
  assertEquals(wearDecision(fractional)?.ceiling,6521);
  assertEquals(wearDecision(fractional)?.exact,false);
  assertEquals(wearDecision({...fractional,price:6521-495})?.cheaper,'piece');
  assertEquals(wearDecision({...fractional,price:6522-495})?.cheaper,'alternative');
});
