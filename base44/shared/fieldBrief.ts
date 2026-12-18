const COST_KEYS = ["materials", "labour", "freight", "brand", "retail"] as const;

const COST_LABELS: Record<(typeof COST_KEYS)[number], string> = {
  materials: "Materials",
  labour: "Labour",
  freight: "Freight",
  brand: "Brand",
  retail: "Retail",
};

const CATEGORY_BY_HS: Record<string, string> = {
  "6110": "apparel",
  "6109": "apparel",
  "6203": "apparel",
  "6204": "apparel",
  "6404": "footwear",
  "6403": "footwear",
  "090111": "coffee",
  "0902": "tea",
  "1806": "chocolate",
  "851713": "smartphone",
  "847130": "laptop",
  "4202": "bag",
  "392690": "phone case",
  "9503": "toy",
};

function routeKind(kind: unknown): string {
  if (kind === "raw_material") return "materials";
  if (kind === "processing") return "processing";
  if (kind === "final_manufacture") return "assembly";
  return "port";
}

function routeBasis(stage: any): string {
  if (stage?.basis === "Read from label") return "confirmed";
  return stage?.confidence === "medium" ? "strongly_inferred" : "inferred";
}

function marketKey(product: any): string {
  const entry = Object.entries(product?.markets ?? {}).find(([, market]: [string, any]) => !market?.converted);
  return entry?.[0] === "SG" ? "SG" : "GB";
}

function formatPrice(price: number, currency: string): string {
  const rounded = Math.round(price * 100) / 100;
  const amount = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return currency === "SGD" ? `S$${amount}` : `£${amount}`;
}

function boundedText(value: unknown, max: number, fallback = ""): string {
  return String(value ?? fallback).replace(/[<>]/g, "").trim().slice(0, max);
}

function boundedPrice(value: unknown): number | null {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 && price <= 10000 ? Math.round(price * 100) / 100 : null;
}

export function sanitizeFieldBriefProduct(raw: any, marketInput: string) {
  if (!raw || typeof raw !== "object") return null;
  const market = marketInput === "SG" ? "SG" : "GB";
  const currency = market === "SG" ? "SGD" : "GBP";
  const marketInfo = raw.markets?.[market] ?? {};
  const price = boundedPrice(marketInfo.price);
  if (!price) return null;

  const split: Record<string, any> = {};
  let midSum = 0;
  for (const key of COST_KEYS) {
    const rawMid = Number(raw.split?.[key]?.pct?.mid);
    const mid = Math.round(rawMid * 2) / 2;
    if (!Number.isFinite(rawMid) || mid < 0 || mid > 100) return null;
    midSum += mid;
    split[key] = {
      pct: { mid },
      confidence: raw.split?.[key]?.confidence === "medium" ? "medium" : "low",
    };
  }
  if (Math.round(midSum * 10) / 10 !== 100) return null;

  const route = (Array.isArray(raw.route) ? raw.route : [])
    .slice(0, 8)
    .map((stage: any) => ({
      stage: boundedText(stage?.stage, 40),
      kind: ["raw_material", "processing", "final_manufacture", "logistics"].includes(stage?.kind) ? stage.kind : "processing",
      country: boundedText(stage?.country, 40),
      code: boundedText(stage?.code, 2).toUpperCase(),
      basis: stage?.basis === "Read from label" ? "Read from label" : "Estimated",
      confidence: ["high", "medium", "low"].includes(stage?.confidence) ? stage.confidence : "low",
    }))
    .filter((stage: any) => stage.stage && stage.country)
    .slice(0, 4);
  if (!route.length) return null;

  const finalRaw = raw.finalStop?.[market] ?? raw.finalStop?.GB ?? {};
  const finalStop = {
    [market]: {
      country: boundedText(finalRaw.country, 40, market === "SG" ? "Singapore" : "United Kingdom"),
      code: boundedText(finalRaw.code, 2, market).toUpperCase(),
    },
  };
  const hs = /^[A-Za-z0-9]{2,6}$/.test(String(raw.hs ?? "")) ? String(raw.hs) : null;
  return {
    name: boundedText(raw.name, 48) || "Scanned object",
    // Only the fixed curated SKU keeps an id — no arbitrary identifiers.
    ...(raw.id === "ORI-BLA-COT-000-12R" ? { id: raw.id } : {}),
    category: boundedText(raw.category, 32) || (hs ? CATEGORY_BY_HS[hs] : "") || "goods",
    confidence: raw.confidence === "medium" ? "medium" : "low",
    hs,
    markets: {
      [market]: { currency, price, retailer: boundedText(marketInfo.retailer, 60) || "Shop" },
    },
    split,
    route,
    finalStop,
    labourContext: boundedText(raw.labourContext, 300),
  };
}

export function fieldBriefFacts(product: any) {
  const market = marketKey(product);
  const marketInfo = product?.markets?.[market] ?? { currency: market === "SG" ? "SGD" : "GBP", price: 20 };
  const finalStop = product?.finalStop?.[market];
  const upstreamRoute = (Array.isArray(product?.route) ? product.route : []).slice(0, 4).map((stage: any) => ({
    kind: routeKind(stage?.kind),
    label: String(stage?.stage ?? "Stage").slice(0, 40),
    country: String(stage?.country ?? "Unknown").slice(0, 40),
    code: typeof stage?.code === "string" ? stage.code.slice(0, 2).toUpperCase() : "",
    basis: routeBasis(stage),
    confidence: stage?.confidence === "high" || stage?.confidence === "medium" ? stage.confidence : "low",
  }));
  if (finalStop?.country && upstreamRoute.length < 5) {
    upstreamRoute.push({
      kind: "retail",
      label: "Sold in",
      country: String(finalStop.country).slice(0, 40),
      code: typeof finalStop.code === "string" ? finalStop.code.slice(0, 2).toUpperCase() : "",
      basis: "confirmed",
      confidence: "high",
    });
  }
  const costLines = COST_KEYS.map((key) => ({
    key,
    label: COST_LABELS[key],
    pct: Number(product?.split?.[key]?.pct?.mid ?? 0),
    confidence: product?.split?.[key]?.confidence === "medium" ? "medium" : "low",
  }));
  // The curated dungarees SKU hands off to its own desk — never a URL the
  // input supplied; everything else keeps pool/atlas routing.
  const featured = market === "GB" && product?.id === "ORI-BLA-COT-000-12R" && product.name === "Lucy & Yak Original Dungarees" && product.category === "Black cotton · UK 12 Regular" && marketInfo.price === 59 && marketInfo.currency === "GBP" && !product.hs;
  return {
    productName: String(product?.name ?? "Scanned object").slice(0, 48),
    category: String(product?.category || CATEGORY_BY_HS[product?.hs ?? ""] || "goods").slice(0, 32),
    priceLabel: formatPrice(Number(marketInfo.price ?? 20), String(marketInfo.currency ?? "GBP")),
    confidenceLabel: `${product?.confidence === "medium" ? "medium" : "low"} confidence`,
    poolUrl: featured ? "/market?piece=lucy-yak-original" : product?.hs ? `/pool/${product.hs}` : "/atlas",
    routeStages: upstreamRoute,
    costLines,
    labourActualPct: Number(product?.split?.labour?.pct?.mid ?? 0),
    labourContext: String(product?.labourContext ?? "").slice(0, 300),
  };
}
