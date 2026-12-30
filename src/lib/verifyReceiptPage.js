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
  assumed_upkeep_minor: "Assumed upkeep",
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

// Internal plumbing, not evidence for a second party: the desk's stage flag
// and the offer pin explain how a scenario was built, never what it means.
const INTERNAL_INPUT_KEYS = new Set(["cost_stage", "offer_id"]);

const CHEAPER_TEXT = {
  piece: "This one",
  alternative: "The alternative",
  tie: "The same",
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
  realised_price_minor: "Price after markdown",
  landed_cost_minor: "Landed cost per unit",
  max_supplier_price_minor: "Most to pay a supplier",
  break_even_units: "Break-even units",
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
  const title = [piece.name, piece.brand].filter((t) => typeof t === "string" && t).join(" · ");
  const inputs = record.inputs || {};
  for (const [k, v] of Object.entries(inputs)) {
    if (INTERNAL_INPUT_KEYS.has(k)) continue;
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
        if (ck === "cheaper") {
          vfmt("Cheaper per wear", CHEAPER_TEXT[cv] ?? cv, ck);
        } else {
          vfmt(VERDICT_LABELS[ck] || ck, cv, ck);
        }
      }
    } else {
      vfmt(VERDICT_LABELS[k] || k, v, k);
    }
  }
  return { title, mode: record.desk_mode || null, sealedAt: record.sealed_at || null, inputs: rows, verdict: vrows };
}

const isMinor = (v) => Number.isSafeInteger(v);
const wearsOf = (n) => `${n.toLocaleString("en-GB")} ${n === 1 ? "wear" : "wears"}`;

// One plain sentence for what a receipt records. The record is untrusted input
// and says what was assumed, not what happened — so it "recorded", never
// "proved" or "bought". Returns null when the fields can't support a sentence.
/**
 * @param {any} record
 * @param {(minor: number) => string} fmt
 * @returns {string | null}
 */
export function receiptStory(record, fmt) {
  const i = record?.inputs || {};
  const v = record?.verdict || {};
  if (record?.desk_mode === "buy") {
    if (!isMinor(v.delivered_minor)) return isMinor(i.item_price_minor) ? `Someone recorded a price of ${fmt(i.item_price_minor)}, with delivery unknown.` : null;
    const cost = `${fmt(v.delivered_minor)} delivered`;
    const extras = [
      i.assumed_upkeep_minor > 0 && isMinor(i.assumed_upkeep_minor) && `${fmt(i.assumed_upkeep_minor)} of upkeep`,
      i.assumed_net_resale_minor > 0 && isMinor(i.assumed_net_resale_minor) && `${fmt(i.assumed_net_resale_minor)} back on resale`,
    ].filter(Boolean);
    const resale = extras.length ? `${extras.length > 1 ? ", " : " and "}${extras.join(" and ")}` : "";
    const c = v.comparison;
    const known = c && isMinor(c.break_even_wears) && isMinor(i.assumed_wears) && isMinor(i.alternative_total_minor);
    if (!(v.adjusted_minor > 0)) return `Someone recorded a cost of ${cost}${resale}.`;
    if (!known) return isMinor(i.assumed_wears) && i.assumed_wears > 0 && isMinor(v.per_wear_minor)
      ? `Someone recorded that at ${cost}${resale}, ${wearsOf(i.assumed_wears)} would make it ${fmt(v.per_wear_minor)} a wear.`
      : `Someone recorded a cost of ${cost}${resale}.`;
    const plan = `They expected ${i.assumed_wears.toLocaleString("en-GB")}.`;
    const alt = `a ${fmt(i.alternative_total_minor)} alternative`;
    if (c.cheaper === "alternative") return `Someone recorded that at ${cost}${resale}, it needs ${wearsOf(c.break_even_wears)} to match ${alt}. ${plan}`;
    if (c.cheaper === "piece") return `Someone recorded that at ${cost}${resale}, it matches or beats ${alt} from ${wearsOf(c.break_even_wears)}. ${plan}`;
    if (c.cheaper === "tie") return `Someone recorded that at ${cost}${resale}, it costs the same per wear as ${alt} at ${wearsOf(i.assumed_wears)}.`;
    return `Someone recorded a cost of ${cost}${resale}.`;
  }
  const each = (minor) => `${minor < 0 ? "lose" : "clear"} ${fmt(Math.abs(minor))}`;
  if (record?.desk_mode === "resell" && isMinor(v.contribution_minor) && isMinor(i.assumed_sale_price_minor)) {
    return `Someone recorded that selling it for ${fmt(i.assumed_sale_price_minor)} would ${each(v.contribution_minor)}.`;
  }
  if (record?.desk_mode === "stock" && isMinor(v.contribution_minor) && isMinor(i.batch_units)) {
    return `Someone recorded that each sale from a batch of ${i.batch_units.toLocaleString("en-GB")} would ${each(v.contribution_minor)}.`;
  }
  return null;
}
