// Pure helpers for the Break the Feed verdict slice.
//
// The contest loop is: Mindcase product + review rows -> normalized evidence
// -> Buy / Wait / Pass under the shopper's own assumptions. This file owns the
// normalization and the judgment rules so the backend, the page and the tests
// all use the same definitions.
//
// Honesty rules (product requirements):
//   - observed: the dated marketplace row (price, rating, ratings count)
//   - reported: owner reviews (samples and aggregate star shares)
//   - assumed: expected uses and comfortable cost per use — never market data
//   - unknown: delivery cost unless supplied, long-term durability, anything
//     the source does not support (labour, environmental conditions, etc.)
//   - no price or no meaningful owner evidence -> INSUFFICIENT, not a guess.
//   - review sentiment never becomes a claim about labour or manufacturing.

export type Verdict = "BUY" | "WAIT" | "PASS" | "INSUFFICIENT";
export type EvidenceTier = "observed" | "reported" | "assumed" | "unknown";
export type EvidenceStrength = "strong" | "thin" | "none";

export interface ReviewExcerpt {
  rating: number | null;
  text: string;
  date: string | null;
  verified: boolean;
}

export interface VerdictProduct {
  key: string;
  source: "amazon" | "google";
  asin: string | null;
  url: string;
  title: string;
  brand: string | null;
  marketplace: string | null;
  currency: string;
  /** Major-unit minor amount (cents/pence); null when the source had no price. */
  priceMinor: number | null;
  listPriceMinor: number | null;
  rating: number | null;
  ratingsCount: number | null;
  boughtPastMonthMin: number | null;
  imageUrl: string | null;
  reviewSample: number;
  verifiedReviews: number | null;
  /** Share (0..1) of sampled reviews at 2 stars or below, or product star shares. */
  lowStarShare: number | null;
  lowStarSource: "sample" | "product" | null;
  reviewSummary: string | null;
  excerpts: ReviewExcerpt[];
  fetchedAt: string;
  sourceLabel: string;
  /** True when this row is the product-only stage while the review sample loads. */
  reviewsPending?: boolean;
}

export interface VerdictAssumptions {
  /** Expected number of wears/uses. An assumption, not market data. */
  uses: number;
  /** What the shopper considers comfortable per use, in minor units. */
  comfortablePerUseMinor: number;
}

export interface VerdictSignal {
  label: string;
  value: string;
  tier: EvidenceTier;
}

export interface VerdictResult {
  verdict: Verdict;
  headline: string;
  reason: string;
  perUseMinor: number | null;
  priceMinor: number | null;
  assumptions: VerdictAssumptions;
  evidenceStrength: EvidenceStrength;
  signals: VerdictSignal[];
  unknowns: string[];
  whatWouldChange: string | null;
  flipUses: number | null;
  lowStarShare: number | null;
  rating: number | null;
  ratingsCount: number | null;
  reviewSample: number;
}

export const DEFAULT_ASSUMPTIONS: VerdictAssumptions = {
  uses: 20,
  comfortablePerUseMinor: 200,
};

export const MIN_USES = 1;
export const MAX_USES = 1000;
export const MIN_COMFORTABLE_PER_USE_MINOR = 1;
export const MAX_COMFORTABLE_PER_USE_MINOR = 100000;
export const MAX_REVIEW_EXCERPTS = 3;
export const MAX_EXCERPT_CHARS = 220;

export const UNKNOWN_DELIVERY = "Delivery isn't in this price, so the delivered cost may be higher.";
export const UNKNOWN_DURABILITY = "No one can tell how long it will last from a star rating or a few reviews.";
export const UNKNOWN_PRICE_DATE = "Prices move — this is a dated observation, not a forecast.";

export function clampAssumptions(input: Partial<VerdictAssumptions> | null | undefined): VerdictAssumptions {
  const rawUses = Number(input?.uses);
  const rawCap = Number(input?.comfortablePerUseMinor);
  const uses = Number.isFinite(rawUses)
    ? Math.min(MAX_USES, Math.max(MIN_USES, Math.round(rawUses)))
    : DEFAULT_ASSUMPTIONS.uses;
  const cap = Number.isFinite(rawCap)
    ? Math.min(MAX_COMFORTABLE_PER_USE_MINOR, Math.max(MIN_COMFORTABLE_PER_USE_MINOR, Math.round(rawCap)))
    : DEFAULT_ASSUMPTIONS.comfortablePerUseMinor;
  return { uses, comfortablePerUseMinor: cap };
}

function money(minor: number | null, currency = "USD"): string {
  if (minor == null) return "unknown";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 2,
    }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency || "USD"}`;
  }
}

function pct(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Convert a major-unit amount (e.g. 19.99) to positive integer minor units. */
export function toMinor(value: unknown): number | null {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  // Keep integer cents exact for decimal strings like "19.99".
  if (/^\d+(?:\.\d{1,2})?$/.test(text.replace(/,/g, ""))) {
    const [whole, frac = ""] = text.replace(/,/g, "").split(".");
    const minor = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
    return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
  }
  const n = toNumber(value);
  if (n == null || n <= 0) return null;
  const minor = Math.round(n * 100);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

function toPositiveInt(value: unknown): number | null {
  const n = toNumber(value);
  if (n == null || n < 0) return null;
  return Math.floor(n);
}

function cleanText(value: unknown, max = 4000): string | null {
  if (typeof value !== "string") return null;
  const s = value.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : null;
}

export function extractAmazonAsin(input: string): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  if (/^[a-z0-9]{10}$/i.test(raw) && /[0-9]/.test(raw) && /[a-z]/i.test(raw)) return raw.toUpperCase();
  const patterns = [
    /\/dp\/([a-z0-9]{10})(?:[/?#]|$)/i,
    /\/gp\/product\/([a-z0-9]{10})(?:[/?#]|$)/i,
    /[?&]asin=([a-z0-9]{10})/i,
    /\/product\/([a-z0-9]{10})(?:[/?#]|$)/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(raw);
    if (match) return match[1].toUpperCase();
  }
  return null;
}

export function isAmazonInput(input: string): boolean {
  const raw = String(input || "").trim();
  if (!raw) return false;
  if (/^[a-z0-9]{10}$/i.test(raw)) return true;
  try {
    const url = new URL(raw);
    return /(^|\.)amazon\.[a-z.]+$/i.test(url.hostname);
  } catch {
    return false;
  }
}

function reviewExcerpt(row: any): ReviewExcerpt | null {
  const text = cleanText(row?.reviewText, MAX_EXCERPT_CHARS);
  if (!text) return null;
  const rating = toNumber(row?.rating);
  return {
    rating: rating == null ? null : Math.min(5, Math.max(1, rating)),
    text,
    date: cleanText(row?.posted, 32),
    verified: row?.verifiedPurchase === true,
  };
}

function pickExcerpts(rows: any[]): ReviewExcerpt[] {
  const all = rows.map(reviewExcerpt).filter((r): r is ReviewExcerpt => !!r);
  if (!all.length) return [];
  const ranked = [...rows]
    .map((row, index) => ({ row, index, excerpt: reviewExcerpt(row) }))
    .filter((x): x is { row: any; index: number; excerpt: ReviewExcerpt } => !!x.excerpt);
  const score = (r: any) => (r?.verifiedPurchase === true ? 0 : 1);
  const helpful = (r: any) => toNumber(r?.helpfulVotes) ?? 0;
  ranked.sort((a, b) => score(a.row) - score(b.row) || helpful(b.row) - helpful(a.row));
  const high = ranked.find((x) => (x.excerpt.rating ?? 0) >= 4);
  const low = ranked.find((x) => (x.excerpt.rating ?? 5) <= 3 && x !== high);
  const picked: ReviewExcerpt[] = [];
  if (high) picked.push(high.excerpt);
  if (low) picked.push(low.excerpt);
  for (const candidate of ranked) {
    if (picked.length >= MAX_REVIEW_EXCERPTS) break;
    if (!picked.includes(candidate.excerpt)) picked.push(candidate.excerpt);
  }
  return picked.slice(0, MAX_REVIEW_EXCERPTS);
}

/**
 * Shape one Mindcase `amazon/products` row plus `amazon/reviews` rows into the
 * normalized evidence the verdict engine reads. Reviewer names and URLs are
 * deliberately never copied.
 */
export function normalizeAmazonProduct(
  productRow: any,
  reviewRows: any[] = [],
  fetchedAt: string = new Date().toISOString(),
): VerdictProduct | null {
  if (!productRow || typeof productRow !== "object") return null;
  const title = cleanText(productRow.title, 240);
  if (!title) return null;
  const rows = Array.isArray(reviewRows) ? reviewRows.filter((r) => r && typeof r === "object") : [];
  const rated = rows.filter((r) => {
    const n = toNumber(r.rating);
    return n != null && n >= 1 && n <= 5;
  });
  const first = rows[0] || {};
  const rating = toNumber(productRow.rating) ?? toNumber(first.productRating);
  const ratingsCount = toPositiveInt(productRow.ratingsCount) ?? toPositiveInt(first.productRatingsTotal);
  const priceMinor = toMinor(productRow.price);
  const listPriceMinor = toMinor(productRow.listPrice);
  const sampleLow = rated.length >= 3
    ? rated.filter((r) => (toNumber(r.rating) ?? 5) <= 2).length / rated.length
    : null;
  let lowStarShare = sampleLow;
  let lowStarSource: "sample" | "product" | null = sampleLow == null ? null : "sample";
  if (lowStarShare == null) {
    const one = toNumber(first.oneStar);
    const two = toNumber(first.twoStar);
    if (one != null && two != null && (one + two) > 0) {
      lowStarShare = Math.min(1, Math.max(0, (one + two) / 100));
      lowStarSource = "product";
    }
  }
  const asin = cleanText(productRow.asin, 32) || extractAmazonAsin(String(productRow.productUrl || ""));
  const url = cleanText(productRow.productUrl, 500) || (asin ? `https://www.amazon.com/dp/${asin}` : "");
  const verifiedReviews = rated.length
    ? rated.filter((r) => r.verifiedPurchase === true).length
    : null;

  return {
    key: `amazon:${(asin || url || title).toLowerCase()}`,
    source: "amazon",
    asin,
    url,
    title,
    brand: cleanText(productRow.brand, 120),
    marketplace: cleanText(productRow.marketplace, 16),
    currency: cleanText(productRow.currency, 8)?.toUpperCase() || "USD",
    priceMinor,
    listPriceMinor,
    rating,
    ratingsCount,
    boughtPastMonthMin: toPositiveInt(productRow.boughtPastMonthMin),
    imageUrl: cleanText(productRow.mainImage, 800),
    reviewSample: rated.length,
    verifiedReviews,
    lowStarShare,
    lowStarSource,
    reviewSummary: cleanText(productRow.reviewSummary, 800),
    excerpts: pickExcerpts(rows),
    fetchedAt,
    sourceLabel: "Amazon product and review rows via Mindcase",
  };
}

/**
 * Shape one Mindcase `google/shopping` row into the normalized evidence the
 * verdict engine reads. Google Shopping supplies aggregate rating and review
 * count, not individual review text; those unknowns stay explicit.
 */
export function normalizeGoogleShoppingProduct(
  productRow: any,
  fetchedAt: string = new Date().toISOString(),
): VerdictProduct | null {
  if (!productRow || typeof productRow !== "object") return null;
  const title = cleanText(productRow.title, 240);
  if (!title) return null;
  const productId = cleanText(productRow.productId, 80);
  const url = cleanText(productRow.productUrl, 500) || "";
  return {
    key: `google:${(productId || url || title).toLowerCase()}`,
    source: "google",
    asin: null,
    url,
    title,
    brand: null,
    marketplace: null,
    currency: cleanText(productRow.currency, 8)?.toUpperCase() || "USD",
    priceMinor: toMinor(productRow.priceValue) ?? toMinor(productRow.price),
    listPriceMinor: null,
    rating: toNumber(productRow.rating),
    ratingsCount: toPositiveInt(productRow.reviewCount ?? productRow.reviews),
    boughtPastMonthMin: null,
    imageUrl: cleanText(productRow.image, 800),
    reviewSample: 0,
    verifiedReviews: null,
    lowStarShare: null,
    lowStarSource: null,
    reviewSummary: null,
    excerpts: [],
    fetchedAt,
    sourceLabel: "Google Shopping row via Mindcase",
  };
}

/**
 * Fold Mindcase `amazon/reviews` rows into a product row already normalized in
 * the fast product-only stage. Mirrors the review-derived fields in
 * normalizeAmazonProduct so the two-stage response ends up identical.
 */
export function mergeAmazonReviews(product: VerdictProduct, reviewRows: any[] = []): VerdictProduct {
  const rows = Array.isArray(reviewRows) ? reviewRows.filter((r) => r && typeof r === "object") : [];
  const rated = rows.filter((r) => {
    const n = toNumber(r.rating);
    return n != null && n >= 1 && n <= 5;
  });
  const first = rows[0] || {};
  const sampleLow = rated.length >= 3
    ? rated.filter((r) => (toNumber(r.rating) ?? 5) <= 2).length / rated.length
    : null;
  let lowStarShare = sampleLow;
  let lowStarSource: "sample" | "product" | null = sampleLow == null ? null : "sample";
  if (lowStarShare == null) {
    const one = toNumber(first.oneStar);
    const two = toNumber(first.twoStar);
    if (one != null && two != null && (one + two) > 0) {
      lowStarShare = Math.min(1, Math.max(0, (one + two) / 100));
      lowStarSource = "product";
    }
  }
  const rest: VerdictProduct = { ...product };
  delete rest.reviewsPending;
  return {
    ...rest,
    rating: product.rating ?? toNumber(first.productRating),
    ratingsCount: product.ratingsCount ?? toPositiveInt(first.productRatingsTotal),
    reviewSample: rated.length,
    verifiedReviews: rated.length
      ? rated.filter((r) => r.verifiedPurchase === true).length
      : null,
    lowStarShare,
    lowStarSource,
    excerpts: pickExcerpts(rows),
  };
}

export function evidenceStrengthFor(product: VerdictProduct): EvidenceStrength {
  if (product.reviewSample >= 20 || (product.ratingsCount ?? 0) >= 200) return "strong";
  if (product.reviewSample >= 5 || (product.ratingsCount ?? 0) >= 20) return "thin";
  return "none";
}

function evidenceSummary(product: VerdictProduct, strength: EvidenceStrength): string {
  const pieces: string[] = [];
  if (product.rating != null && product.ratingsCount != null) {
    pieces.push(`${product.rating.toFixed(1)}★ from ${product.ratingsCount.toLocaleString("en-US")} ratings`);
  } else if (product.rating != null) {
    pieces.push(`${product.rating.toFixed(1)}★ rating`);
  }
  if (product.reviewSample > 0) {
    pieces.push(`${product.reviewSample} sampled owner review${product.reviewSample === 1 ? "" : "s"}`);
  }
  if (product.lowStarShare != null && product.lowStarSource) {
    const where = product.lowStarSource === "sample" ? "of sampled reviews" : "of product star shares";
    pieces.push(`${pct(product.lowStarShare)} at 2★ or below ${where}`);
  }
  const base = pieces.length ? pieces.join(" · ") : "no owner evidence in the data";
  return strength === "thin" ? `${base} (thin sample)` : base;
}

/**
 * The verdict. Pure, deterministic, and driven by the shopper's assumptions.
 */
export function computeVerdict(product: VerdictProduct, input?: Partial<VerdictAssumptions> | null): VerdictResult {
  const assumptions = clampAssumptions(input);
  const strength = evidenceStrengthFor(product);
  const priceMinor = product.priceMinor;
  const perUseMinor = priceMinor != null ? Math.round(priceMinor / assumptions.uses) : null;
  const budgetMinor = assumptions.comfortablePerUseMinor * assumptions.uses;
  const flipUses = priceMinor != null
    ? Math.max(1, Math.ceil(priceMinor / assumptions.comfortablePerUseMinor))
    : null;

  const signals: VerdictSignal[] = [
    {
      label: "Price",
      value: priceMinor != null ? money(priceMinor, product.currency) : "not in the data",
      tier: "observed",
    },
    {
      label: "Rating",
      value: product.rating != null
        ? `${product.rating.toFixed(1)}★${product.ratingsCount != null ? ` · ${product.ratingsCount.toLocaleString("en-US")} ratings` : ""}`
        : "not in the data",
      tier: "observed",
    },
    {
      label: "Low-star reports",
      value: product.lowStarShare != null
        ? `${pct(product.lowStarShare)} at 2★ or below${product.lowStarSource === "sample" ? ` across ${product.reviewSample} sampled reviews` : " across the product's star shares"}`
        : "not sampled",
      tier: "reported",
    },
    {
      label: "Expected uses",
      value: `${assumptions.uses}`,
      tier: "assumed",
    },
    {
      label: "Comfortable per use",
      value: money(assumptions.comfortablePerUseMinor, product.currency),
      tier: "assumed",
    },
  ];
  if (product.listPriceMinor != null && priceMinor != null && product.listPriceMinor > priceMinor) {
    const off = Math.round((1 - priceMinor / product.listPriceMinor) * 100);
    signals.push({
      label: "Against list price",
      value: `${off}% lower than the listed reference — a seller reference, not a proven saving`,
      tier: "observed",
    });
  }

  const baseUnknowns = [UNKNOWN_DELIVERY, UNKNOWN_DURABILITY, UNKNOWN_PRICE_DATE];
  if (strength === "thin") baseUnknowns.unshift("The owner sample is thin — the verdict could move with more reviews.");
  if (strength === "none") baseUnknowns.unshift("Too few ratings or reviews to call the owner-reported quality.");

  const finish = (
    verdict: Verdict,
    headline: string,
    reason: string,
    whatWouldChange: string | null,
  ): VerdictResult => ({
    verdict,
    headline,
    reason,
    perUseMinor,
    priceMinor,
    assumptions,
    evidenceStrength: strength,
    signals,
    unknowns: baseUnknowns,
    whatWouldChange,
    flipUses,
    lowStarShare: product.lowStarShare,
    rating: product.rating,
    ratingsCount: product.ratingsCount,
    reviewSample: product.reviewSample,
  });

  if (priceMinor == null) {
    return finish(
      "INSUFFICIENT",
      "I can't call it without a price.",
      "The product row came back without a current price, so there is no cost per use to test.",
      null,
    );
  }

  if (strength === "none") {
    return finish(
      "INSUFFICIENT",
      "Not enough owner evidence to call it.",
      `There are ${product.ratingsCount != null ? product.ratingsCount.toLocaleString("en-US") : "0"} ratings and ${product.reviewSample} sampled reviews — too thin to judge quality honestly.`,
      "Once the product has a larger owner sample, the same price math can give you a call.",
    );
  }

  const strongSample = product.reviewSample >= 10;
  const lowStarRed = product.lowStarShare != null && product.lowStarShare >= 0.35 && strongSample;
  const aggregateRed = product.rating != null && product.rating <= 3.3 && (product.ratingsCount ?? 0) >= 50;
  const lowStarMixed = product.lowStarShare != null && product.lowStarShare >= 0.20 && strongSample;
  const aggregateMixed = product.rating != null && product.rating < 4.0 && (product.ratingsCount ?? 0) >= 50;
  const reviewFlag = lowStarRed || aggregateRed;
  const mixedFlag = lowStarMixed || aggregateMixed;
  const summary = evidenceSummary(product, strength);
  const perUse = perUseMinor != null ? money(perUseMinor, product.currency) : "unknown";
  const cap = money(assumptions.comfortablePerUseMinor, product.currency);

  if (reviewFlag) {
    const driver = lowStarRed
      ? `${pct(product.lowStarShare!)} of sampled owner reviews are 2★ or below.`
      : `Its ${product.rating!.toFixed(1)}★ rating across ${product.ratingsCount!.toLocaleString("en-US")} ratings points to frequent owner-reported problems.`;
    return finish(
      "PASS",
      "Pass — owner-reported problems are too common.",
      `${driver} At ${assumptions.uses} uses, the price is ${perUse} per use against your ${cap} mark, but the review evidence outweighs the price here.`,
      `If the low-star share dropped below 20%, the price alone would read differently (${money(priceMinor, product.currency)} for ${assumptions.uses} uses is ${perUse} per use).`,
    );
  }

  if (priceMinor > budgetMinor * 3) {
    return finish(
      "PASS",
      "Pass — the cost per use is far above your mark.",
      `At ${assumptions.uses} uses, ${money(priceMinor, product.currency)} works out to ${perUse} per use — more than three times your ${cap} comfortable mark. ${summary}.`,
      `At ${flipUses} uses it would reach your ${cap} mark; you said you'd use it ${assumptions.uses} times.`,
    );
  }

  if (priceMinor > budgetMinor) {
    return finish(
      "WAIT",
      "Wait — the price needs more uses to work.",
      `At ${assumptions.uses} uses, ${money(priceMinor, product.currency)} is ${perUse} per use — above your ${cap} mark. ${summary}.`,
      `At ${flipUses} uses it drops to your ${cap} mark. If you'd call ${perUse} per use comfortable, it becomes a Buy.`,
    );
  }

  if (mixedFlag) {
    return finish(
      "WAIT",
      "Wait — the price works, but owner reviews are mixed.",
      `At ${assumptions.uses} uses, the price is ${perUse} per use — under your ${cap} mark. But ${summary}.`,
      `If the low-star reports were under 20% — or a larger owner sample looked cleaner — the price alone would make this a Buy.`,
    );
  }

  const thinCaveat = strength === "thin" ? " The owner sample is still thin, so treat the quality read as provisional." : "";
  return finish(
    "BUY",
    "Buy — if you'll really use it that much.",
    `At ${assumptions.uses} uses, ${money(priceMinor, product.currency)} is ${perUse} per use — under your ${cap} mark. ${summary}.${thinCaveat}`,
    `Below ${flipUses} uses it stops clearing your ${cap} mark and becomes a Wait.`,
  );
}
