import { sha256Hex, stableStringify } from "./decisionReceipt.js";

// What the seller says about the garment now, tied to one receipt by its
// fingerprint and anchored the same way. Anchoring makes it undeniable, not
// true (docs/one-garment.md §2). The asking price stays outside: it is this
// listing's terms, not a claim about the garment.
//
// It rides the receipt link as `&say=`: base64url JSON { s: record, t: txHash }.

export const STATEMENT_SCHEMA = "jejak.seller_statement.v1";
export const NOTE_MAX = 200;
const HEX64 = /^[0-9a-f]{64}$/;

const cleanNote = (note) => String(note ?? "").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);

/** @param {{ receiptHash: string, wears: number | null, note?: string, statedAt: string }} input */
export function buildStatement({ receiptHash, wears, note = "", statedAt }) {
  if (!HEX64.test(receiptHash || "")) throw new Error("A statement needs the receipt it belongs to.");
  if (wears != null && !(Number.isSafeInteger(wears) && wears >= 0 && wears <= 10000)) throw new Error("Wears must be a whole number.");
  if (Number.isNaN(Date.parse(statedAt))) throw new Error("A statement needs a time.");
  const text = cleanNote(note);
  if (wears == null && !text) throw new Error("Say how it is now before you share it.");
  return {
    schema_version: STATEMENT_SCHEMA,
    record_type: "seller_statement",
    receipt_sha256: receiptHash,
    stated_wears: wears ?? null,
    note: text,
    stated_at: new Date(statedAt).toISOString(),
    disclaimer: "The seller's own words about the item on this date. Not checked by anyone.",
  };
}

const canonical = (statement) => stableStringify(statement);
export const statementJson = canonical;
export const statementHash = (statement) => sha256Hex(canonical(statement));

function toBase64Url(text) {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function encodeStatement(statement, txHash) {
  if (!HEX64.test(txHash || "")) throw new Error("The statement isn't locked yet.");
  return toBase64Url(JSON.stringify({ s: statement, t: txHash }));
}

/**
 * Untrusted input. Rebuilding from known fields drops anything unexpected, so a
 * statement carrying extras can't match its own anchor.
 * @returns {{ statement: any, txHash: string } | null}
 */
export function statementFromHash(hash) {
  const m = typeof hash === "string" ? hash.match(/(?:^#?|&)say=([A-Za-z0-9_-]{16,4000})(?:&|$)/) : null;
  if (!m) return null;
  try {
    const bin = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    const { s, t } = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (s?.schema_version !== STATEMENT_SCHEMA || !HEX64.test(t || "")) return null;
    const statement = buildStatement({ receiptHash: s.receipt_sha256, wears: s.stated_wears, note: s.note, statedAt: s.stated_at });
    return { statement, txHash: t };
  } catch {
    return null;
  }
}

/**
 * What a buyer may be told. "locked": the words match the ledger and belong to
 * this receipt. "altered": they don't. "unchecked": the ledger couldn't be read.
 * `sameAccount` only when both were anchored by one known account.
 * @param {{ statement: any, hash: string, receiptHash: string, receiptAccount?: string | null,
 *   anchor: { state: string, memoHex?: string | null, account?: string | null, closedAt?: string } }} input
 */
export function judgeStatement({ statement, hash, receiptHash, receiptAccount = null, anchor }) {
  if (statement.receipt_sha256 !== receiptHash) return { state: "altered", sameAccount: false };
  if (anchor.state === "unavailable") return { state: "unchecked", sameAccount: false };
  if (!anchor.memoHex || anchor.memoHex !== hash) return { state: "altered", sameAccount: false };
  return { state: "locked", sameAccount: Boolean(receiptAccount && anchor.account === receiptAccount) };
}
