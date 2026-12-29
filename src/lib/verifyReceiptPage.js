// Pure logic for the /verify second-party page — kept dependency-free so it
// can be unit-tested under Deno.
//
// Check states:
//   fingerprint: "pass" | "fail"          (recomputed hash vs claimed hash)
//   ledger:      "pass" | "fail" | "unavailable"
//   signatures[i].local:   "pass" | "fail"   (offline passkey check)
//   signatures[i].onchain: "accept" | "reject" | "unreachable"
//
// Banner rules (spec): "checks-out" only when the fingerprint and the ledger
// check pass AND every present signature passes both its checks. Any failure
// is "fails". Anything that could not run makes it "incomplete".

/**
 * @param {{
 *   fingerprint: "pass" | "fail" | string,
 *   ledger: "pass" | "fail" | "unavailable" | string,
 *   signatures?: Array<{ local: string, onchain: string }>,
 * }} checks
 */
export function receiptBanner({ fingerprint, ledger, signatures = [] }) {
  if (fingerprint === "fail" || ledger === "fail") return "fails";
  for (const s of signatures) {
    if (s.local === "fail" || s.onchain === "reject") return "fails";
  }
  if (fingerprint !== "pass" || ledger !== "pass") return "incomplete";
  for (const s of signatures) {
    if (s.local !== "pass" || s.onchain !== "accept") return "incomplete";
  }
  return "checks-out";
}

export const BANNER_COPY = {
  "checks-out": "Checks out",
  fails: "Does not check out",
  incomplete: "Not verified — not every check could run",
};

const INPUT_LABELS = {
  item_price_minor: "Item price",
  delivery_minor: "Delivery",
  assumed_wears: "Assumed wears",
  assumed_net_resale_minor: "Assumed net resale",
  alternative_total_minor: "Alternative total",
  alternative_wears: "Alternative wears",
  cost_stage: "Cost stage",
  offer_id: "Offer",
  acquisition_cost_minor: "Acquisition cost",
  assumed_sale_price_minor: "Assumed sale price",
  fee_pct: "Fee",
  overhead_minor: "Overhead",
  selling_price_minor: "Selling price",
  unit_cost_minor: "Unit cost",
  inbound_per_unit_minor: "Inbound per unit",
  markdown_pct: "Markdown",
  target_pct: "Target margin",
  batch_units: "Batch units",
  sold_units: "Units sold",
};

const VERDICT_LABELS = {
  delivered_minor: "Delivered cost",
  adjusted_minor: "Adjusted cost",
  per_wear_minor: "Cost per wear",
  delivered_ceiling_minor: "Delivered ceiling",
  alternative_per_wear_minor: "Alternative per wear",
  break_even_wears: "Break-even wears",
  contribution_minor: "Contribution",
  fee_minor: "Fees",
  net_minor: "Net",
  profit_minor: "Profit",
  margin_pct: "Margin",
  stock_value_minor: "Stock value",
};

// Turn the sealed record into display rows. Money fields end in `_minor` and
// are formatted with the piece's currency; anything else renders as text.
// `fmt(minor)` converts minor units to a display string.
export function recordSummary(record, fmt) {
  if (!record || typeof record !== "object") return null;
  const rows = [];
  const fmtField = (label, value, key) => {
    if (value === null || value === undefined) return;
    const money = key.endsWith("_minor");
    const text = money && Number.isSafeInteger(value) ? fmt(value) : String(value);
    rows.push({ label, text });
  };
  const piece = record.piece || {};
  const title = [piece.name, piece.brand].filter(Boolean).join(" · ");
  const inputs = record.inputs || {};
  for (const [k, v] of Object.entries(inputs)) {
    fmtField(INPUT_LABELS[k] || k, v, k);
  }
  const verdict = record.verdict || {};
  const vrows = [];
  const vfmt = (label, value, key) => {
    if (value === null || value === undefined) return;
    const money = key.endsWith("_minor");
    const text = money && Number.isSafeInteger(value) ? fmt(value) : String(value);
    vrows.push({ label, text });
  };
  for (const [k, v] of Object.entries(verdict)) {
    if (k === "comparison" && v && typeof v === "object") {
      for (const [ck, cv] of Object.entries(v)) {
        vfmt(VERDICT_LABELS[ck] || ck, cv, ck);
      }
    } else {
      vfmt(VERDICT_LABELS[k] || k, v, k);
    }
  }
  return { title, mode: record.desk_mode || null, sealedAt: record.sealed_at || null, inputs: rows, verdict: vrows };
}
