import { assertEquals, assertExists } from "jsr:@std/assert";
import { fieldBriefFacts, sanitizeFieldBriefProduct } from "./fieldBrief.ts";

function product() {
  return {
    name: "Everyday Hoodie",
    category: "apparel",
    confidence: "medium",
    hs: "6110",
    markets: {
      GB: { currency: "GBP", price: 120, retailer: "Shop" },
      SG: { currency: "SGD", price: 100, retailer: "Shop", converted: true },
    },
    split: {
      materials: { pct: { low: 12, mid: 15, high: 18 }, confidence: "medium" },
      labour: { pct: { low: 0.5, mid: 2, high: 4 }, confidence: "medium" },
      freight: { pct: { low: 7, mid: 9.5, high: 11 }, confidence: "medium" },
      brand: { pct: { low: 24, mid: 29, high: 32 }, confidence: "low" },
      retail: { pct: { low: 40, mid: 44.5, high: 48 }, confidence: "medium" },
    },
    route: [
      { stage: "Cotton farming", kind: "raw_material", country: "India", code: "IN", basis: "Estimated", confidence: "medium" },
      { stage: "Cut & sew", kind: "final_manufacture", country: "Bangladesh", code: "BD", basis: "Read from label", confidence: "high" },
    ],
    finalStop: {
      GB: { stage: "Sold", country: "United Kingdom", code: "GB" },
      SG: { stage: "Sold", country: "Singapore", code: "SG" },
    },
  };
}

Deno.test("fieldBriefFacts maps route kinds and appends the confirmed retail stop", () => {
  const facts = fieldBriefFacts(product());
  assertEquals(facts.productName, "Everyday Hoodie");
  assertEquals(facts.priceLabel, "£120");
  assertEquals(facts.poolUrl, "/pool/6110");
  assertEquals(facts.routeStages.map((stage: any) => stage.kind), ["materials", "assembly", "retail"]);
  assertEquals(facts.routeStages[0].basis, "strongly_inferred");
  assertEquals(facts.routeStages[1].basis, "confirmed");
  assertEquals(facts.routeStages[2], {
    kind: "retail",
    label: "Sold in",
    country: "United Kingdom",
    code: "GB",
    basis: "confirmed",
    confidence: "high",
  });
});

Deno.test("fieldBriefFacts carries exact midpoint percentages", () => {
  const facts = fieldBriefFacts(product());
  assertEquals(facts.costLines.map((line: any) => [line.key, line.pct]), [
    ["materials", 15],
    ["labour", 2],
    ["freight", 9.5],
    ["brand", 29],
    ["retail", 44.5],
  ]);
  assertEquals(facts.labourActualPct, 2);
});

Deno.test("sanitizeFieldBriefProduct accepts the normalized app product shape", () => {
  const clean = sanitizeFieldBriefProduct(product(), "GB");
  assertExists(clean);
  assertEquals(clean.name, "Everyday Hoodie");
  assertEquals(clean.markets.GB.price, 120);
  assertEquals(clean.route.length, 2);
  assertEquals(clean.split.labour.pct.mid, 2);
});

Deno.test("sanitizeFieldBriefProduct rejects incomplete or inconsistent facts", () => {
  assertEquals(sanitizeFieldBriefProduct(null, "GB"), null);
  const missingRoute = product() as any;
  missingRoute.route = [];
  assertEquals(sanitizeFieldBriefProduct(missingRoute, "GB"), null);
  const badSplit = product() as any;
  badSplit.split.labour.pct.mid = 20;
  assertEquals(sanitizeFieldBriefProduct(badSplit, "GB"), null);
});

function featuredProduct() {
  const p = product() as any;
  p.id = "ORI-BLA-COT-000-12R";
  p.name = "Lucy & Yak Original Dungarees";
  p.category = "Black cotton · UK 12 Regular";
  delete p.hs;
  p.markets = { GB: { currency: "GBP", price: 59, retailer: "Lucy & Yak" } };
  return p;
}

Deno.test("the curated SKU routes generated facts to its own desk only", () => {
  const clean = sanitizeFieldBriefProduct(featuredProduct(), "GB");
  assertExists(clean);
  assertEquals(clean.id, "ORI-BLA-COT-000-12R");
  assertEquals(fieldBriefFacts(clean).poolUrl, "/market?piece=lucy-yak-original");

  const wrongId = featuredProduct();
  wrongId.id = "OTHER-1";
  const cleanWrongId = sanitizeFieldBriefProduct(wrongId, "GB") as any;
  assertEquals(cleanWrongId.id, undefined);
  assertEquals(fieldBriefFacts(cleanWrongId).poolUrl, "/atlas");

  const wrongName = featuredProduct();
  wrongName.name = "Plain Dungarees";
  assertEquals(fieldBriefFacts(sanitizeFieldBriefProduct(wrongName, "GB") as any).poolUrl, "/atlas");

  const wrongPrice = featuredProduct();
  wrongPrice.markets.GB.price = 60;
  assertEquals(fieldBriefFacts(sanitizeFieldBriefProduct(wrongPrice, "GB") as any).poolUrl, "/atlas");

  // The ordinary hs-coded path is untouched.
  assertEquals(fieldBriefFacts(product()).poolUrl, "/pool/6110");
});
