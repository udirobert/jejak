// The wear-photo trail — phase 3 of docs/life-records.md.
//
// The anti-backdating property is the whole point: photos must be anchored
// near when they are taken, never all at sale time, or a liar can fabricate
// the entire trail the night before selling. So every wear photo is its own
// anchor, written when the photo is added. Testnet cost is trivial; the
// Merkle-batch upgrade path is noted in the plan, not built.
//
// The anchored trail record is deliberately MINIMAL:
//
//   { schema_version, record_type, receipt_sha256, photo_sha256 }
//
// It commits to exactly two things: the photo's content hash, and the
// fingerprint of the item's original purchase receipt — the chain-of-custody
// link that ties the trail to the object. Because the schema is fixed and
// carries no variable fields beyond those two hashes, anyone holding
// (receipt hash, photo hash) can reproduce the canonical record byte for
// byte — which means the verify page needs nothing more than the compact
// reference in the seller's statement to check an entry end to end:
//
//   recompute record → hash → compare the anchor transaction's memo
//
// and the chain-of-custody check falls out for free: a trail photo committed
// to a DIFFERENT receipt can never match a memo recomputed with THIS one.
//
// Dates are never in the record. The only time that matters is the ledger's
// — claimed times are not evidence.

import { stableStringify, sha256Hex } from "./decisionReceipt.js";

export const TRAIL_SCHEMA = "jejak.trail.v1";
const HEX64 = /^[0-9a-f]{64}$/;

/** The canonical minimal trail record. Both hashes required, lowercase hex. */
export function buildTrailRecord({ receiptHash, photoHash }) {
  if (!HEX64.test(receiptHash || "")) throw new Error("A trail record needs the receipt it belongs to.");
  if (!HEX64.test(photoHash || "")) throw new Error("A trail record needs the photo's content hash.");
  return {
    schema_version: TRAIL_SCHEMA,
    record_type: "wear_photo",
    receipt_sha256: receiptHash.toLowerCase(),
    photo_sha256: photoHash.toLowerCase(),
  };
}

export const trailRecordJson = (record) => stableStringify(record);
export const trailRecordHash = (record) => sha256Hex(trailRecordJson(record));

// ---------------------------------------------------------------------------
// Compact references — how the trail rides the seller's statement.
//   { p: photo sha256, t: anchor tx hash, u: convenience copy URL }
// The URL is display-only, exactly as with receipt photos: verification is
// by content hash and ledger memo, never by trusting where a copy sits.
// ---------------------------------------------------------------------------

/** @param {{ photoHash: string, txHash: string, url?: string }} input
 *  @returns {{ p: string, t: string, u?: string }} */
export function trailRef({ photoHash, txHash, url }) {
  /** @type {{ p: string, t: string, u?: string }} */
  const ref = { p: String(photoHash).toLowerCase(), t: String(txHash).toLowerCase() };
  if (typeof url === "string" && url.startsWith("https://")) ref.u = url;
  return ref;
}

/** Untrusted input sanitiser — drops malformed refs silently, caps the count. */
export function trailRefsFromStatement(statement) {
  if (!Array.isArray(statement?.trail)) return [];
  const out = [];
  for (const r of statement.trail) {
    if (!r || typeof r !== "object") continue;
    if (!HEX64.test(String(r.p || ""))) continue;
    if (!HEX64.test(String(r.t || ""))) continue;
    /** @type {{ p: string, t: string, u?: string }} */
    const ref = { p: String(r.p).toLowerCase(), t: String(r.t).toLowerCase() };
    if (typeof r.u === "string" && /^https:\/\/.+/.test(r.u) && r.u.length <= 600) ref.u = r.u;
    out.push(ref);
    if (out.length >= 24) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Verification. An entry is verified when every link holds:
//   1. the anchor transaction exists on the ledger
//   2. its memo is the hash of the canonical record rebuilt from THIS
//      receipt's fingerprint and the entry's photo hash — which also proves
//      the photo was committed to this item, not some other one
// The verified time is the ledger close time, never anything claimed.
// ---------------------------------------------------------------------------

/**
 * @param {{ ref: {p: string, t: string}, receiptHash: string,
 *   lookupTx: (txHash: string) => Promise<any> }} input
 * `lookupTx` is injected so tests need no network; it must return
 * { state: "found", memoHex, closedAt, ledger } or { state: "unavailable" }.
 */
export async function verifyTrailRef({ ref, receiptHash, lookupTx }) {
  const record = buildTrailRecord({ receiptHash, photoHash: ref.p });
  const expectedHash = await trailRecordHash(record);
  const tx = await lookupTx(ref.t);
  if (tx.state !== "found") {
    return { state: "unverifiable", ref, expectedHash };
  }
  if (tx.memoHex !== expectedHash) {
    // Either the memo commits to a different photo, or to a different
    // receipt — indistinguishable from here, and both mean the same thing:
    // this entry is not evidence for this item.
    return { state: "mismatch", ref, expectedHash, txHash: ref.t };
  }
  return {
    state: "verified",
    ref,
    expectedHash,
    txHash: ref.t,
    anchoredAt: tx.closedAt,
    ledger: tx.ledger,
  };
}
