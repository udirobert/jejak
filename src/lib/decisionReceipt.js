// Decision receipts (`jejak.decision.v1`) — sealing a Price Desk scenario.
//
// The desk's scenarios are ephemeral by design: in-memory edits, cleared on
// reload. Sealing is the explicit opposite act — it freezes the inputs, the
// evidence citations and the computed verdict into one canonical record,
// whose SHA-256 is anchored on Stellar testnet. The record says what was
// assumed and what the maths produced at seal time. It is a receipt of a
// decision process, never advice, a prediction, or market data.

// Canonical JSON: keys sorted at every level, undefined dropped, so the same
// record always serializes to the same string — the property the hash relies
// on. Integers only for money (minor units); no floats, no locale formatting.
export function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    if (value === undefined) return undefined;
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item) ?? "null").join(",")}]`;
  }
  const parts = [];
  for (const key of Object.keys(value).sort()) {
    const out = stableStringify(value[key]);
    if (out !== undefined) parts.push(`${JSON.stringify(key)}:${out}`);
  }
  return `{${parts.join(",")}}`;
}

export async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const int = (v) => (Number.isSafeInteger(v) ? v : null);

// A citation row is the one offer the scenario is pinned to, if any. Only
// evidence fields — never a guess at availability or authenticity.
function citeRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    kind: row.kind,
    title: String(row.title || "").slice(0, 160),
    item_price_minor: int(row.price),
    delivery_minor: row.shipping == null ? null : int(row.shipping),
    date: row.date || null,
    source: row.source || null,
    url: row.url || null,
  };
}

// Mode-relevant inputs only, all integer minor units or unitless counts.
// Everything here is either an observed citation or a labelled assumption —
// the `observed` flag on the record says which the headline price is.
function sealedInputs(mode, scenario) {
  if (mode === "buy") {
    return {
      item_price_minor: int(scenario.price),
      delivery_minor: scenario.shipping == null ? null : int(scenario.shipping),
      assumed_wears: int(scenario.wears),
      assumed_net_resale_minor: int(scenario.netResale),
      alternative_total_minor: int(scenario.alternativeCost),
      alternative_wears: int(scenario.alternativeWears),
      cost_stage: int(scenario.stage),
      offer_id: scenario.offerId || null,
    };
  }
  if (mode === "resell") {
    return {
      acquisition_cost_minor: int(scenario.price),
      assumed_sale_price_minor: int(scenario.salePrice),
      fee_pct: int(scenario.feePct),
      overhead_minor: int(scenario.overhead),
    };
  }
  return {
    selling_price_minor: int(scenario.price),
    unit_cost_minor: int(scenario.cost),
    inbound_per_unit_minor: int(scenario.inbound),
    markdown_pct: int(scenario.markdownPct),
    fee_pct: int(scenario.feePct),
    overhead_minor: int(scenario.overhead),
    target_pct: int(scenario.targetPct),
    batch_units: int(scenario.units),
    sold_units: int(scenario.soldUnits),
  };
}

function sealedVerdict(mode, { cost, wear, resell, stock }) {
  if (mode === "buy") {
    if (!cost) return null;
    return {
      delivered_minor: cost.delivered,
      adjusted_minor: cost.adjusted,
      per_wear_minor: cost.perWear,
      comparison: wear
        ? {
            break_even_wears: wear.threshold,
            cheaper: wear.cheaper,
            delivered_ceiling_minor: wear.ceiling,
            alternative_per_wear_minor: wear.alternativePerWear,
          }
        : null,
    };
  }
  if (mode === "resell") {
    if (!resell) return null;
    return {
      contribution_minor: resell.contribution,
      fee_minor: resell.fee,
      net_minor: resell.net,
    };
  }
  if (!stock) return null;
  return {
    realised_price_minor: stock.realised,
    landed_cost_minor: stock.landed,
    max_supplier_price_minor: stock.ceiling,
    break_even_units: stock.breakEven,
    contribution_minor: stock.contribution,
  };
}

// Build the canonical decision record. `evidence` carries the desk's citation
// context: which row the price is pinned to (if any), the benchmark shape and
// what kind of rows were on the desk — snapshot, imported, sample or none.
// Fields are loosely typed — the desk passes live computation results; the
// record itself normalises everything to safe integers or null.
/** @param {any} args */
export function buildDecisionRecord({
  piece,
  mode,
  scenario,
  cost = null,
  wear = null,
  resell = null,
  stock = null,
  bench = null,
  cited = null,
  observed = false,
  evidenceKind = "none",
  timestampISO,
}) {
  if (!piece || !mode || !scenario || !timestampISO) {
    throw new Error("A decision receipt needs the piece, the desk mode, the scenario and the seal time.");
  }
  return {
    schema_version: "jejak.decision.v1",
    record_type: "sealed_decision_scenario",
    disclaimer:
      "Sealed record of a purchase-decision scenario: the inputs, their evidence basis and the computed verdict at seal time. Assumptions are the sealer's own — this is not advice, a prediction, or market data.",
    piece: {
      name: String(piece.name || "").slice(0, 120),
      brand: String(piece.brand || "").slice(0, 80),
      id: String(piece.id ?? ""),
      source: piece.source || "custom",
      currency: piece.currency,
      ticket_price_minor: int(piece.price),
      retail_checked: piece.checked || null,
      retail_url: piece.url || null,
    },
    desk_mode: mode,
    sealed_at: timestampISO,
    inputs: sealedInputs(mode, scenario),
    evidence: {
      kind: evidenceKind,
      price_is_observed: Boolean(observed),
      cited_offer: citeRow(cited),
      benchmarks: bench
        ? {
            ask_count: int(bench.ask?.count),
            ask_median_minor: bench.ask?.median ?? null,
            sold_count: int(bench.sold?.count),
            sold_median_minor: bench.sold?.median ?? null,
          }
        : null,
    },
    verdict: sealedVerdict(mode, { cost, wear, resell, stock }),
    methods: {
      true_cost: "sticker + delivery − assumed net resale, divided by assumed wears — never a quality or durability score",
      comparison: "fractions compared before rounding; the alternative is an editable generic foil, not market data",
      evidence:
        evidenceKind === "snapshot"
          ? "dated, reviewed capture of asking offers — not live prices"
          : evidenceKind === "retail"
            ? "brand-published price and delivery on the recorded checked date — an independent example, not a live quote"
            : evidenceKind === "imported"
            ? "user-reviewed import rows — matches on model, size and condition not guaranteed"
            : evidenceKind === "sample"
              ? "illustrative sample rows — synthetic, not market evidence"
              : "no comparison rows on the desk",
    },
  };
}

// One-line change for the tamper demo: alter the sealed price by a single
// minor unit (a penny) — proof the fingerprint depends on the exact inputs.
export function tamperedCopy(record) {
  const copy = JSON.parse(JSON.stringify(record));
  if (copy.inputs && Number.isSafeInteger(copy.inputs.item_price_minor)) {
    copy.inputs.item_price_minor += 1;
  } else if (copy.inputs && Number.isSafeInteger(copy.inputs.selling_price_minor)) {
    copy.inputs.selling_price_minor += 1;
  } else if (copy.inputs && Number.isSafeInteger(copy.inputs.acquisition_cost_minor)) {
    copy.inputs.acquisition_cost_minor += 1;
  }
  return copy;
}
