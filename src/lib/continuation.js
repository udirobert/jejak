// Continuation records — phase 4 of docs/life-records.md. The transfer flow.
//
// When a buyer taps "this is mine now", a continuation is anchored: the
// moment the record passes to its next keeper. The record is again
// deliberately minimal:
//
//   { schema_version, record_type, predecessor_sha256, photo_sha256? }
//
// predecessor_sha256 is the fingerprint of the seller statement the buyer
// checked — the chain link. Because a hash commitment can only point at
// something that already exists, the temporal ordering of the chain is
// guaranteed by the cryptography itself: a continuation can never precede
// the sale it continues from. The statement in turn commits to the item's
// receipt, so the whole chain resolves back to the original purchase record.
//
// photo_sha256 is optional: the first photo in the new keeper's hands.
// Present, it is evidence the item physically changed hands as described;
// absent, the continuation is still a chain link — weaker, honestly so.
//
// What the chain proves, in the product's plain copy: continuity of the
// RECORD. Never legal ownership, never identity. The anchoring keypairs of
// seller and buyer differing is a signal, not a proof — the copy says so.
//
// What the trail never needs: keeper awareness. Wear photos commit to the
// item's original receipt fingerprint no matter whose hands it is in, so the
// evidence flows continuously across owners — keeper changes are events in
// the chain, not breaks in the evidence.

import { stableStringify, sha256Hex } from "./decisionReceipt.js";

export const CONTINUATION_SCHEMA = "jejak.continuation.v1";
const HEX64 = /^[0-9a-f]{64}$/;

/** The canonical minimal continuation record.
 *  @param {{ predecessorHash: string, photoHash?: string | null }} input */
export function buildContinuation({ predecessorHash, photoHash = null }) {
  if (!HEX64.test(predecessorHash || "")) {
    throw new Error("A continuation needs the fingerprint of what it continues from.");
  }
  if (photoHash != null && !HEX64.test(photoHash || "")) {
    throw new Error("A continuation photo hash must be a content hash.");
  }
  return {
    schema_version: CONTINUATION_SCHEMA,
    record_type: "continuation",
    predecessor_sha256: predecessorHash.toLowerCase(),
    ...(photoHash ? { photo_sha256: photoHash.toLowerCase() } : {}),
  };
}

export const continuationJson = (record) => stableStringify(record);
export const continuationHash = (record) => sha256Hex(continuationJson(record));

// ---------------------------------------------------------------------------
// How the chain rides forward in later seller statements. When the second
// keeper sells, their statement embeds the history that connects it back:
//
//   chain: [{
//     statement:   the prior seller statement, verbatim — its contents are
//                  pinned by the continuation's commitment to its hash, so
//                  verbatim carriage is self-authenticating
//     statementTx: where it was locked (display + time evidence)
//     continuation: the continuation record that followed it
//     continuationTx: where that was anchored
//   }, ...]
//
// One array entry per keeper change, oldest first. Compact keys ride the
// wire; this sanitizer rebuilds the trusted shape.
// ---------------------------------------------------------------------------

/** Untrusted input sanitiser for a chain entry embedded in a statement. */
export function chainEntriesFromStatement(statement) {
  if (!Array.isArray(statement?.chain)) return [];
  const out = [];
  for (const e of statement.chain) {
    if (!e || typeof e !== "object") continue;
    const s = e.statement;
    const c = e.continuation;
    if (!s || typeof s !== "object" || s.schema_version !== "jejak.seller_statement.v1") continue;
    if (!c || typeof c !== "object" || c.schema_version !== CONTINUATION_SCHEMA) continue;
    if (!HEX64.test(String(c.predecessor_sha256 || ""))) continue;
    /** @type {{ statement: any, continuation: any, statementTx?: string, continuationTx?: string }} */
    const entry = {
      statement: s,
      continuation: buildContinuation({
        predecessorHash: c.predecessor_sha256,
        photoHash: HEX64.test(String(c.photo_sha256 || "")) ? c.photo_sha256 : null,
      }),
    };
    if (HEX64.test(String(e.statementTx || ""))) entry.statementTx = String(e.statementTx).toLowerCase();
    if (HEX64.test(String(e.continuationTx || ""))) entry.continuationTx = String(e.continuationTx).toLowerCase();
    out.push(entry);
    if (out.length >= 12) break;
  }
  return out;
}

/**
 * Verify one chain entry's connectivity and anchor. The connectivity check
 * needs no network: the embedded statement either hashes to the
 * continuation's predecessor fingerprint or it doesn't — cryptographic
 * equality, self-authenticating either way. The anchor check confirms the
// continuation exists on the ledger with the time the display will use.
 *
 * @param {{ entry: any, lookupTx: (txHash: string) => Promise<any> }} input
 * @returns chain entry verdict:
 *   link:      "connected" | "broken"   — does statement hash match the predecessor?
 *   anchor:    "verified" | "mismatch" | "unverifiable" | "unchecked"
 *   anchoredAt: ledger close time when verified
 */
export async function verifyChainEntry({ entry, lookupTx }) {
  const sHash = await sha256Hex(stableStringify(entry.statement));
  const link = sHash === entry.continuation.predecessor_sha256 ? "connected" : "broken";
  if (!entry.continuationTx) {
    return { link, anchor: "unchecked", entry };
  }
  const expectedHash = await continuationHash(entry.continuation);
  const tx = await lookupTx(entry.continuationTx);
  if (tx.state !== "found") {
    return { link, anchor: "unverifiable", entry, expectedHash };
  }
  if (tx.memoHex !== expectedHash) {
    return { link, anchor: "mismatch", entry, expectedHash };
  }
  return {
    link,
    anchor: "verified",
    entry,
    expectedHash,
    anchoredAt: tx.closedAt,
    ledger: tx.ledger,
  };
}
