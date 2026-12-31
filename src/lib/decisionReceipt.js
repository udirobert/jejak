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

// Local history of sealed decisions — a convenience shelf, not the proof.
// The receipt JSON and the ledger entry remain the record; this only lets
// the Journal show what was sealed on this device.
export const LOCAL_DECISIONS_KEY = "jejak:decision-receipts:v1";

export function listLocalDecisions() {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_DECISIONS_KEY));
    if (!Array.isArray(raw)) return [];
    return raw.filter((d) => d && typeof d.hashHex === "string" && d.hashHex);
  } catch {
    return [];
  }
}

export function saveLocalDecision(entry) {
  if (typeof localStorage === "undefined" || !entry?.hashHex) return listLocalDecisions();
  try {
    const next = [entry, ...listLocalDecisions().filter((d) => d.hashHex !== entry.hashHex)].slice(0, 30);
    localStorage.setItem(LOCAL_DECISIONS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return listLocalDecisions();
  }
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
/** @returns {any} */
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
      // Only when used, so receipts without upkeep keep their exact v1 shape.
      ...(int(scenario.upkeep) > 0 ? { assumed_upkeep_minor: scenario.upkeep } : {}),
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
  photos = null,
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
    // Evidence photos — the registration moment. Present only when at least
    // one photo was committed, so photoless receipts keep their exact shape.
    // Each entry is a content hash plus a convenience pointer to a copy;
    // verification is by hash, never by trusting the URL. See
    // src/lib/evidencePhotos.js and docs/life-records.md.
    ...(Array.isArray(photos) && photos.length > 0
      ? {
          photos: photos.map((p) => ({
            kind: String(p.kind),
            sha256: String(p.sha256),
            url: String(p.url),
            width: Number.isSafeInteger(p.width) ? p.width : null,
            height: Number.isSafeInteger(p.height) ? p.height : null,
            mime: "image/jpeg",
          })),
        }
      : {}),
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


// ---------------------------------------------------------------------------
// Receipt envelopes and passkey signatures
//
// The canonical record is what gets hashed — nothing else. Everything about
// the seal's life after that moment (where the hash was anchored, who signed
// it) is chain-of-custody metadata and MUST NOT be mixed into the hashed
// content. The envelope keeps the two cleanly separated:
//
//   { jejak_receipt_format, receipt, chain_of_custody, signatures }
//
// The passkey signature block carries everything an independent verifier
// needs — no trust in jejak required: the public key, the authenticator
// data, the client data and the signature itself. WebAuthn signs
// authenticatorData || SHA-256(clientDataJSON); the client data binds the
// challenge, which is the receipt hash itself in raw bytes.
// ---------------------------------------------------------------------------

export function bytesToBase64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa !== "undefined" ? btoa(bin) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  if (typeof atob !== "undefined") {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

export function hexToBytes(hex) {
  const clean = String(hex).toLowerCase().replace(/[^0-9a-f]/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// WebAuthn authenticators produce DER-encoded ECDSA signatures; WebCrypto
// verifies the IEEE-P1363 form (r || s, fixed width). Convert or throw.
export function derToP1363(derBytes, width = 32) {
  const der = derBytes instanceof Uint8Array ? derBytes : new Uint8Array(derBytes);
  if (der[0] !== 0x30) throw new Error("Not a DER sequence.");
  let offset = 2;
  if (der[1] & 0x80) offset += der[1] & 0x7f; // long-form length (unused in practice)
  const readInt = () => {
    if (der[offset] !== 0x02) throw new Error("Expected DER integer.");
    const len = der[offset + 1];
    let start = offset + 2;
    let end = start + len;
    // strip a leading zero padding byte (sign-bit padding)
    if (len > width && der[start] === 0) { start += 1; }
    const bytes = der.slice(start, end);
    offset = end;
    return bytes;
  };
  const r = readInt();
  const s = readInt();
  const out = new Uint8Array(width * 2);
  if (r.length > width || s.length > width) throw new Error("Integer wider than the curve width.");
  out.set(r, width - r.length);
  out.set(s, width * 2 - s.length);
  return out;
}

// Build the self-contained receipt envelope. `canonicalJson` is the exact
// string whose SHA-256 was anchored; it is stored verbatim (as parsed JSON —
// re-canonicalisation reproduces the string byte for byte).
export function buildEnvelope({ canonicalJson, hashHex, txHash, ledger, explorerUrl, signatures = [] }) {
  return {
    jejak_receipt_format: "jejak.decision.envelope.v1",
    receipt: JSON.parse(canonicalJson),
    chain_of_custody: {
      sha256_hex: hashHex,
      hash_input: "canonical key-sorted JSON of the receipt member — recompute with any stable-stringify implementation",
      stellar_testnet: {
        network: "Stellar Testnet",
        memo_type: "MEMO_HASH (SHA-256)",
        tx_hash: txHash,
        ledger,
        explorer_url: explorerUrl,
      },
    },
    signatures,
  };
}

// Accept every shape a receipt file can honestly arrive in and return the
// canonical JSON string to hash:
//   - the envelope (receipt member)
//   - the legacy download (canonical record with stellar_testnet_proof merged in — strip it)
//   - a bare canonical record
export function extractCanonicalJson(parsed) {
  if (!parsed || typeof parsed !== "object") throw new Error("Not a receipt file.");
  if (parsed.jejak_receipt_format === "jejak.decision.envelope.v1" && parsed.receipt) {
    return stableStringify(parsed.receipt);
  }
  const copy = JSON.parse(JSON.stringify(parsed));
  delete copy.stellar_testnet_proof;
  delete copy.jejak_receipt_format;
  if (!copy.schema_version) throw new Error("No jejak.decision.v1 record found in this file.");
  return stableStringify(copy);
}

// Verify one passkey signature block against a receipt hash. Returns a
// verdict object — never throws for a merely-invalid signature, only for a
// malformed companion. Works in the browser and in Node (webcrypto).
export async function verifyPasskeySignature({ receiptHashHex, companion }) {
  const fail = (reason) => ({ ok: false, reason });
  if (!companion || companion.type !== "webauthn-passkey-signature-v1") {
    return fail("not a passkey signature block");
  }
  try {
    const clientDataBytes = base64UrlToBytes(companion.clientDataJSON);
    const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
    if (clientData.type !== "webauthn.get") return fail("client data is not an assertion");
    // The challenge must be the receipt hash itself, raw bytes, base64url —
    // this is what binds the signature to this exact receipt.
    const expectedChallenge = bytesToBase64Url(hexToBytes(receiptHashHex));
    if (clientData.challenge !== expectedChallenge) {
      return fail("challenge does not match the receipt hash — the passkey signed something else");
    }
    const authenticatorData = base64UrlToBytes(companion.authenticatorData);
    const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientDataBytes));
    const signedBytes = new Uint8Array(authenticatorData.length + clientHash.length);
    signedBytes.set(authenticatorData, 0);
    signedBytes.set(clientHash, authenticatorData.length);

    const keyBytes = base64UrlToBytes(companion.publicKey);
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const sigBytes = derToP1363(base64UrlToBytes(companion.signature));
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigBytes,
      signedBytes
    );
    return ok
      ? { ok: true, origin: clientData.origin || null, credentialId: companion.credentialId || null }
      : fail("signature does not verify against the embedded public key");
  } catch (e) {
    return fail(`malformed signature block: ${e?.message || e}`);
  }
}
