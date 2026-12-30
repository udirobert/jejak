import { typicalLife } from "./garmentLife.js";

// Prices are integer minor units throughout the desk. Never convert a listing
// just because the visitor changed the currency on another screen.
export function minor(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const amount = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  return amount > 0 ? amount : null;
}

export function receiptPieces(items, currency) {
  if (!["GBP", "SGD"].includes(currency) || !Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const price = minor(item?.unit_price);
    const quantity = item?.quantity ?? 1;
    const name = [item?.name, item?.description].find((v) => typeof v === "string" && v.trim());
    if (!name || !price || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999 ||
        item.traceable === false || item.status === "skipped") return [];
    const brand = typeof item.brand === "string" ? item.brand.trim() : "";
    return [{ name: name.trim(), price, quantity, currency, brand, source: "receipt" }];
  });
}

export function basketMix(pieces) {
  const brands = new Map();
  let spend = 0;
  let units = 0;
  for (const { price, quantity, brand, currency } of pieces) {
    if (currency !== pieces[0].currency) throw new Error("Compare purchases in one currency.");
    const label = brand || "Unspecified brand";
    const key = label.toLowerCase();
    const row = brands.get(key) || { label, spend: 0, units: 0 };
    row.spend += price * quantity;
    row.units += quantity;
    brands.set(key, row);
    spend += price * quantity;
    units += quantity;
  }
  return { spend, units, brands: [...brands.values()].sort((a, b) => b.spend - a.spend) };
}

// Parse only unambiguous charges. A free-delivery threshold is not a price.
function delivery(row, currency) {
  if (row.shipping_price != null) {
    return /^0(?:\.0{1,2})?$/.test(String(row.shipping_price).trim()) ? 0 : minor(row.shipping_price);
  }
  const text = typeof row.shipping === "string" ? row.shipping.trim() : "";
  if (/^free delivery(?: in \d+ days?)?$/i.test(text)) return 0;
  const charge = /^\+?\s*(\u00a3|S\$)(\d+(?:\.\d{1,2})?) delivery$/i.exec(text);
  if (!charge || charge[1].toUpperCase() !== (currency === "GBP" ? "\u00a3" : "S$")) return null;
  return Number(charge[2]) === 0 ? 0 : minor(charge[2]);
}

// EveryInfra eBay and DataForSEO Google Shopping exports. Treat only
// explicit sold-feed prices as sales, never search results.
export function readComparables(payload, currency) {
  if (!["GBP", "SGD"].includes(currency)) throw new Error("Choose a GBP or SGD piece first.");
  let rows = payload;
  for (let depth = 0; depth < 5 && !Array.isArray(rows); depth++) {
    rows = rows?.output ?? rows?.data ?? rows?.results ?? rows?.items ?? rows?.listings ?? rows?.sales;
  }
  if (Array.isArray(rows) && rows.length && rows.every((page) => page?.type === "shopping" && Array.isArray(page.items))) {
    rows = rows.flatMap((page) => page.items.map((item) => {
      if (item?.type !== "google_shopping_serp" || !item.product_id || !item.seller || item.price_multiplier) return null;
      return {
        item_id: `shopping:${item.product_id}:${item.seller}`, title: item.title,
        price: item.price, currency: item.currency, merchant: item.seller,
        scraped_at: page.datetime?.slice(0, 10), shipping: item.delivery_info?.delivery_message,
      };
    }));
  }
  if (!Array.isArray(rows) || rows.length > 500) throw new Error("Choose a Monid eBay or Google Shopping JSON export (up to 500 rows).");
  const seen = new Set();
  const accepted = [];
  const undated = [];
  for (const row of rows) {
    if (!row || row.currency !== currency || row.best_offer_accepted || row.sold_only) continue;
    const sold = "sold_price" in row;
    const rawId = sold ? row.id : row.item_id;
    if (typeof rawId !== "string" && !Number.isSafeInteger(rawId)) continue;
    const id = String(rawId).trim();
    const title = sold ? row.name : row.title;
    const price = minor(sold ? row.sold_price : row.price);
    if (!id || !price || typeof title !== "string" || !title.trim() || (!sold && row.sold_at)) continue;
    // A single numeric field on a multi-variant listing can be the lowest price only.
    if (!sold && /\d\s*(?:to|[-\u2013\u2014])\s*\D*\d/i.test(row.price_text || "")) continue;
    const date = sold ? row.sold_at : row.scraped_at;
    const time = typeof date === "string" && /^\d{4}-\d{2}-\d{2}(T|$)/.test(date) ? Date.parse(date) : NaN;
    if (sold && date && !Number.isFinite(time)) continue;
    let url = null;
    try {
      const link = new URL(row.url);
      if (link.protocol === "https:" && /(^|\.)ebay\.(co\.uk|com|com\.sg)$/.test(link.hostname)) url = link.href;
    } catch { /* Some exports have just the listing ID. */ }
    // EveryInfra can omit sold_at even for a bounded lookback. Keep those
    // prices inspectable, but never date them from the query or file time.
    const kind = !sold ? "ask" : Number.isFinite(time) ? "sold" : "undated";
    const key = `${kind}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const shipping = delivery(row, currency);
    (kind === "undated" ? undated : accepted).push({
      id: key, kind, currency, price, title: title.trim().slice(0, 160), url,
      shipping,
      date: Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : null,
      condition: typeof row.condition === "string" ? row.condition.slice(0, 64) : "",
      merchant: typeof row.merchant === "string" ? row.merchant.slice(0, 80) : "",
      source: "import",
    });
  }
  return { accepted, undated, skipped: rows.length - accepted.length - undated.length };
}

// Defaults only — never materialised into state until the user edits.
// Shared starting point for a Buy scenario — Market and the featured
// lenses merge saved in-memory overrides over this. Not market data.
export function defaultScenario(piece, soldMedian) {
  return {
    price: piece.price,
    salePrice: soldMedian ?? piece.price,
    feePct: 10,
    overhead: 500,
    cost: 5000,
    targetPct: 40,
    units: 20,
    soldUnits: 15,
    shipping: piece.shipping ?? null,
    netResale: 0,
    wears: 20,
    // Generic £25-in-current-currency foil: editable total incl. delivery,
    // net of any assumed recovery — not market data.
    alternativeCost: 2500,
    alternativeWears: 20,
    stage: 1,
    inbound: 0,
    markdownPct: 0,
    offerId: piece.ticketId ?? null,
  };
}


// The shopper's starting point: no invented alternative, and wears at the
// garment type's typical life when we know it (docs/one-garment.md).
export function shopperScenario(piece, soldMedian) {
  return {
    ...defaultScenario(piece, soldMedian),
    wears: typicalLife(piece)?.wears ?? 20,
    alternativeCost: null,
    alternativeWears: null,
    upkeep: 0,
  };
}

// Net resale is the user's after-fee assumption, never an asking price.
// Unknown delivery blocks every downstream amount, including cost per wear.
export function trueCost({ price, shipping, netResale, wears, upkeep = 0 }) {
  if (![price, netResale, wears, upkeep].every(Number.isSafeInteger) || upkeep < 0 || upkeep > 999999999 ||
      price < 1 || price > 999999999 || netResale < 0 || netResale > 999999999 ||
      wears < 1 || wears > 10000) return null;
  if (shipping == null) return { delivered: null, adjusted: null, perWear: null };
  if (!Number.isSafeInteger(shipping) || shipping < 0 || shipping > 999999999) return null;
  const delivered = price + shipping;
  const adjusted = delivered + upkeep - netResale;
  const perWear = Math.round(Math.abs(adjusted) / wears);
  return { delivered, adjusted, perWear: adjusted < 0 && perWear ? -perWear : perWear };
}

// Compare fractions before rounding: a displayed tie can be a fraction of a penny apart.
export function wearComparison({ adjusted, wears, alternativeCost, alternativeWears }) {
  if (![adjusted, wears, alternativeCost, alternativeWears].every(Number.isSafeInteger) ||
      Math.abs(adjusted) > 1999999998 || alternativeCost < 1 || alternativeCost > 999999999 ||
      wears < 1 || wears > 10000 || alternativeWears < 1 || alternativeWears > 10000) return null;
  const left = adjusted * alternativeWears;
  const right = alternativeCost * wears;
  return {
    threshold: Math.max(1, Math.ceil(left / alternativeCost)),
    alternativePerWear: Math.round(alternativeCost / alternativeWears),
    cheaper: left === right ? "tie" : left < right ? "piece" : "alternative",
  };
}

// Hold expected use and net resale fixed. Floor the delivered ceiling so
// the trial never costs more per wear because of a fractional penny.
export function wearDecision(scenario) {
  const cost = trueCost(scenario);
  const comparison = wearComparison({ ...scenario, adjusted: cost?.adjusted });
  if (!comparison) return null;
  const { alternativeCost, alternativeWears, wears, netResale } = scenario;
  const budget = alternativeCost * wears;
  const ceiling = Math.max(0, Math.floor(budget / alternativeWears) + netResale - (scenario.upkeep ?? 0));
  // At exact equality the alternative is not yet cheaper.
  const flip = cost.adjusted > 0 ? Math.floor(budget / cost.adjusted) + 1 : null;
  return { ...comparison, ceiling, exact: budget % alternativeWears === 0, flip };
}

// Freight/duty is incurred on every unit purchased. Markdown only changes
// the realised selling price, not the original batch outlay.
export function stockScenario({ inbound = 0, markdownPct = 0, ...batch }) {
  if (![inbound, markdownPct, batch.price, batch.cost].every(Number.isSafeInteger) ||
      inbound < 0 || markdownPct < 0 || markdownPct > 100 ||
      batch.price < 1 || batch.price > 999999999 || batch.cost < 0) return null;
  const realised = Math.round(batch.price * (100 - markdownPct) / 100);
  const landed = batch.cost + inbound;
  const result = deal({ ...batch, price: realised, cost: landed });
  if (!result) return null;
  const ceiling = result.ceiling == null || result.ceiling < inbound ? null : result.ceiling - inbound;
  return { ...result, realised, landed, ceiling };
}

export function benchmark(rows, kind, currency) {
  const prices = rows.filter((r) => r.kind === kind && r.currency === currency)
    .map((r) => r.price).sort((a, b) => a - b);
  const count = prices.length;
  const mid = Math.floor(count / 2);
  // A single listing is an observation, not a benchmark.
  const median = count < 3 ? null : Math.round((prices[mid] + prices[Math.floor((count - 1) / 2)]) / 2);
  return { count, median, low: prices[0] ?? null, high: prices[count - 1] ?? null };
}

// The buying ceiling targets contribution / realised selling price. Unsold
// stock is not revenue; break-even assumes it has no cash recovery yet.
export function deal({ price, feePct, overhead, targetPct, units, soldUnits, cost }) {
  if (![price, feePct, overhead, targetPct, units, soldUnits, cost].every(Number.isSafeInteger) ||
      price <= 0 || price > 999999999 || feePct < 0 || feePct > 100 || targetPct < 0 ||
      targetPct > 100 || cost < 0 || overhead < 0 || cost > 999999999 || overhead > 999999999 ||
      units < 1 || units > 9999 || soldUnits < 0 || soldUnits > units) return null;
  const fee = Math.round(price * feePct / 100);
  const net = price - fee - overhead;
  const ceiling = net - Math.ceil(price * targetPct / 100);
  const outlay = cost * units;
  return {
    fee, net, ceiling: ceiling < 0 ? null : ceiling, contribution: net - cost,
    outlay, cash: net * soldUnits - outlay, remaining: units - soldUnits,
    breakEven: outlay === 0 ? 0 : net > 0 ? Math.ceil(outlay / net) : null,
  };
}
