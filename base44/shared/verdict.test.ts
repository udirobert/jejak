import { assertEquals, assert } from "jsr:@std/assert@1";
import {
  clampAssumptions,
  computeVerdict,
  evidenceStrengthFor,
  extractAmazonAsin,
  isAmazonInput,
  mergeAmazonReviews,
  normalizeAmazonProduct,
  normalizeGoogleShoppingProduct,
  toMinor,
  type VerdictProduct,
} from "./verdict.ts";

function product(overrides: Partial<VerdictProduct> = {}): VerdictProduct {
  return {
    key: "amazon:b0test1234",
    source: "amazon",
    asin: "B0TEST1234",
    url: "https://www.amazon.com/dp/B0TEST1234",
    title: "Viral impulse gadget",
    brand: "Acme",
    marketplace: "com",
    currency: "USD",
    priceMinor: 2999,
    listPriceMinor: 4999,
    rating: 4.4,
    ratingsCount: 4000,
    boughtPastMonthMin: 1000,
    imageUrl: null,
    reviewSample: 24,
    verifiedReviews: 22,
    lowStarShare: 0.08,
    lowStarSource: "sample",
    reviewSummary: null,
    excerpts: [],
    fetchedAt: "2026-12-23T00:00:00.000Z",
    sourceLabel: "Amazon product and review rows via Mindcase",
    ...overrides,
  };
}

Deno.test("toMinor handles decimal strings and numbers without inventing a price", () => {
  assertEquals(toMinor("29.99"), 2999);
  assertEquals(toMinor(19.98), 1998);
  assertEquals(toMinor("1,299.50"), 129950);
  assertEquals(toMinor(0), null);
  assertEquals(toMinor(""), null);
  assertEquals(toMinor("not a price"), null);
});

Deno.test("Amazon input and ASIN extraction", () => {
  assertEquals(extractAmazonAsin("https://www.amazon.co.uk/gp/product/B0FQFB8FMG/ref=x"), "B0FQFB8FMG");
  assertEquals(extractAmazonAsin("https://www.amazon.com/dp/B0BQPNMXQV?th=1"), "B0BQPNMXQV");
  assertEquals(extractAmazonAsin("b0bqpnMxqv"), "B0BQPNMXQV");
  assert(isAmazonInput("https://www.amazon.de/dp/B0BQPNMXQV"));
  assert(!isAmazonInput("https://www.tiktok.com/shop/item/1"));
});

Deno.test("normalizes Mindcase Amazon rows and never copies reviewer names", () => {
  const p = normalizeAmazonProduct(
    {
      asin: "B0ABC12345",
      title: "  Viral  gadget  ",
      brand: "Acme",
      productUrl: "https://www.amazon.co.uk/dp/B0ABC12345",
      marketplace: "co.uk",
      price: 24.99,
      currency: "gbp",
      listPrice: 39.99,
      rating: 4.2,
      ratingsCount: 321,
      mainImage: "https://m.media-amazon.com/x.jpg",
      reviewSummary: "Owners like the ease but mention the battery.",
    },
    [
      { rating: 1, reviewText: "Stopped working after a week", posted: "2026-12-01", verifiedPurchase: true, reviewer: "Private Name", reviewUrl: "https://x" },
      { rating: 2, reviewText: "Battery died quickly", posted: "2026-12-02", verifiedPurchase: false, reviewer: "Another Name" },
      { rating: 5, reviewText: "Great little thing for the price", posted: "2026-12-03", verifiedPurchase: true, helpfulVotes: 4 },
      { rating: 4, reviewText: "Does the job", posted: "2026-12-04", verifiedPurchase: true },
    ],
    "2026-12-23T12:00:00.000Z",
  )!;
  assertEquals(p.title, "Viral gadget");
  assertEquals(p.currency, "GBP");
  assertEquals(p.priceMinor, 2499);
  assertEquals(p.listPriceMinor, 3999);
  assertEquals(p.reviewSample, 4);
  assertEquals(p.verifiedReviews, 3);
  assertEquals(p.lowStarShare, 0.5);
  assertEquals(p.lowStarSource, "sample");
  assert(p.excerpts.length <= 3);
  assertEquals(JSON.stringify(p).includes("Private Name"), false);
  assertEquals(JSON.stringify(p).includes("Another Name"), false);
});

Deno.test("normalizes Google Shopping rows and reaches a verdict", () => {
  const row = {
    title: "  Sony PlayStation 5 Video Game Console  ",
    merchant: "Walmart",
    price: "$304.58",
    priceValue: 304.58,
    rating: 4.4,
    reviewCount: 1100,
    productId: "16190674337627920569",
    productUrl: "https://google.com/search?ibp=oshop&q=PS5",
    image: "https://encrypted-tbn3.gstatic.com/shopping?q=tbn:x",
    currency: "usd",
  };
  const p = normalizeGoogleShoppingProduct(row, "2026-12-23T15:00:00.000Z")!;
  assertEquals(p.title, "Sony PlayStation 5 Video Game Console");
  assertEquals(p.source, "google");
  assertEquals(p.priceMinor, 30458);
  assertEquals(p.rating, 4.4);
  assertEquals(p.ratingsCount, 1100);
  assertEquals(p.currency, "USD");
  assertEquals(p.reviewSample, 0);
  assertEquals(p.lowStarShare, null);
  const r = computeVerdict(p);
  assertEquals(r.verdict, "PASS");
  assert(r.reason.includes("$304.58"));
});

Deno.test("Google Shopping price falls back to the display price and missing evidence stays insufficient", () => {
  const priced = normalizeGoogleShoppingProduct({ title: "Gadget", price: "$19.99", rating: 4.5, reviewCount: 50 })!;
  assertEquals(priced.priceMinor, 1999);
  assertEquals(priced.currency, "USD");
  const bare = normalizeGoogleShoppingProduct({ title: "Mystery listing" })!;
  assertEquals(bare.priceMinor, null);
  assertEquals(computeVerdict(bare).verdict, "INSUFFICIENT");
});

Deno.test("merging the review stage matches the single-call normalization", () => {
  const productRow = {
    asin: "B0ABC12345",
    title: "Gadget",
    price: 10,
    currency: "USD",
    rating: 4.1,
    ratingsCount: 900,
  };
  const reviewRows = [
    { rating: 1, reviewText: "Broke early", verifiedPurchase: true },
    { rating: 2, reviewText: "Battery faded", verifiedPurchase: false },
    { rating: 5, reviewText: "Love it", verifiedPurchase: true },
  ];
  const oneShot = normalizeAmazonProduct(productRow, reviewRows, "2026-12-23T12:00:00.000Z")!;
  const staged = normalizeAmazonProduct(productRow, [], "2026-12-23T12:00:00.000Z")!;
  staged.reviewsPending = true;
  const merged = mergeAmazonReviews(staged, reviewRows);
  assertEquals(merged.reviewsPending, undefined);
  assertEquals(merged.reviewSample, oneShot.reviewSample);
  assertEquals(merged.verifiedReviews, oneShot.verifiedReviews);
  assertEquals(merged.lowStarShare, oneShot.lowStarShare);
  assertEquals(merged.lowStarSource, oneShot.lowStarSource);
  assertEquals(merged.excerpts, oneShot.excerpts);
  assertEquals(computeVerdict(merged).verdict, computeVerdict(oneShot).verdict);
});

Deno.test("falls back to product star shares when the review sample is too small", () => {
  const p = normalizeAmazonProduct(
    {
      asin: "B0ABC12345",
      title: "Gadget",
      price: 10,
      currency: "USD",
      rating: 4.1,
      ratingsCount: 900,
    },
    [{ rating: 5, reviewText: "Fine", oneStar: 7, twoStar: 6 }],
  )!;
  assertEquals(p.lowStarShare, 0.13);
  assertEquals(p.lowStarSource, "product");
  assertEquals(p.reviewSample, 1);
});

Deno.test("no price or no evidence is INSUFFICIENT, never fabricated", () => {
  const noPrice = computeVerdict(product({ priceMinor: null }));
  assertEquals(noPrice.verdict, "INSUFFICIENT");
  assert(noPrice.reason.includes("without a current price"));

  const noEvidence = computeVerdict(product({ rating: null, ratingsCount: null, reviewSample: 0, lowStarShare: null, lowStarSource: null }));
  assertEquals(noEvidence.verdict, "INSUFFICIENT");
  assertEquals(evidenceStrengthFor(product({ ratingsCount: 19, reviewSample: 0 })), "none");
  assertEquals(evidenceStrengthFor(product({ ratingsCount: 20, reviewSample: 0 })), "thin");
  assertEquals(evidenceStrengthFor(product({ ratingsCount: 200, reviewSample: 0 })), "strong");
});

Deno.test("BUY when price per use clears the assumption and reviews are clean", () => {
  const r = computeVerdict(product(), { uses: 20, comfortablePerUseMinor: 200 });
  assertEquals(r.verdict, "BUY");
  assertEquals(r.perUseMinor, 150);
  assertEquals(r.flipUses, 15);
  assert(r.headline.includes("Buy"));
  assert(r.reason.includes("$29.99"));
  assert(r.signals.find((s) => s.label === "Price")?.value === "$29.99");
  assert(r.signals.some((s) => s.tier === "observed"));
  assert(r.signals.some((s) => s.tier === "reported"));
  assert(r.signals.some((s) => s.tier === "assumed"));
  assert(r.unknowns.some((u) => u.includes("Delivery")));
  assert(r.whatWouldChange?.includes("15"));
});

Deno.test("changing uses flips WAIT to BUY (the assumption interaction)", () => {
  const low = computeVerdict(product(), { uses: 8, comfortablePerUseMinor: 200 });
  assertEquals(low.perUseMinor, 375);
  assertEquals(low.verdict, "WAIT");
  assertEquals(low.flipUses, 15);

  const high = computeVerdict(product(), { uses: 15, comfortablePerUseMinor: 200 });
  assertEquals(high.verdict, "BUY");
});

Deno.test("PASS when cost per use is more than three times the comfortable mark", () => {
  const r = computeVerdict(product({ priceMinor: 12000 }), { uses: 10, comfortablePerUseMinor: 200 });
  assertEquals(r.verdict, "PASS");
  assert(r.headline.includes("far above"));
});

Deno.test("PASS when owner-reported problems are frequent", () => {
  const r = computeVerdict(product({ lowStarShare: 0.4, reviewSample: 20 }), { uses: 100, comfortablePerUseMinor: 500 });
  assertEquals(r.verdict, "PASS");
  assert(r.reason.includes("40%"));
});

Deno.test("PASS on low aggregate rating with enough ratings", () => {
  const r = computeVerdict(product({ rating: 3.1, ratingsCount: 500, lowStarShare: null, lowStarSource: null, reviewSample: 0 }), { uses: 100, comfortablePerUseMinor: 500 });
  assertEquals(r.verdict, "PASS");
});

Deno.test("WAIT when reviews are mixed even if the price works", () => {
  const r = computeVerdict(product({ lowStarShare: 0.25, reviewSample: 20 }), { uses: 20, comfortablePerUseMinor: 200 });
  assertEquals(r.verdict, "WAIT");
  assert(r.headline.includes("mixed"));
});

Deno.test("thin samples still produce a verdict but carry the caveat", () => {
  const r = computeVerdict(product({ ratingsCount: 25, reviewSample: 0, lowStarShare: null, lowStarSource: null }), { uses: 20, comfortablePerUseMinor: 200 });
  assertEquals(r.evidenceStrength, "thin");
  assertEquals(r.verdict, "BUY");
  assertEquals(r.unknowns[0].includes("thin"), true);
  assert(r.reason.includes("provisional"));
});

Deno.test("assumptions clamp to safe ranges", () => {
  assertEquals(clampAssumptions({ uses: 0, comfortablePerUseMinor: 0 }), { uses: 1, comfortablePerUseMinor: 1 });
  assertEquals(clampAssumptions({ uses: 99999, comfortablePerUseMinor: 99999999 }), { uses: 1000, comfortablePerUseMinor: 100000 });
  assertEquals(clampAssumptions(null), { uses: 20, comfortablePerUseMinor: 200 });
});
