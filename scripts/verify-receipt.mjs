#!/usr/bin/env node
// Independent verification of a jejak decision receipt.
//
// Nothing in here trusts jejak: not the app, not the relayer, not the
// download. What it checks, in order:
//
//   1. The receipt re-hashes to the fingerprint it claims (canonical
//      key-sorted JSON, SHA-256).
//   2. That exact fingerprint is the memo of the Stellar testnet transaction
//      the receipt points to — read from Horizon, a public API anyone can run.
//   3. If a passport signature is attached, the passkey's ECDSA signature
//      verifies against the embedded public key, and its challenge is the
//      receipt hash itself — proof the holder of that key signed exactly
//      this receipt, checked entirely offline.
//
// Usage:
//   node scripts/verify-receipt.mjs <receipt.json> [--tx <txHash>]
//
// No dependencies. Node 20+.

import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";

const subtle = webcrypto.subtle;

// --- canonical serialization (must match src/lib/decisionReceipt.js) -------
function stableStringify(value) {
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

const hex = (buf) =>
  Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

async function sha256Hex(str) {
  return hex(await subtle.digest("SHA-256", new TextEncoder().encode(str)));
}

function base64UrlToBytes(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  return new Uint8Array(Buffer.from(padded, "base64"));
}

function bytesToBase64Url(bytes) {
  return Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function hexToBytes(h) {
  const clean = String(h).toLowerCase().replace(/[^0-9a-f]/g, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function derToP1363(der, width = 32) {
  if (der[0] !== 0x30) throw new Error("not a DER sequence");
  let offset = 2;
  const readInt = () => {
    if (der[offset] !== 0x02) throw new Error("expected DER integer");
    const len = der[offset + 1];
    let start = offset + 2;
    const end = start + len;
    if (len > width && der[start] === 0) start += 1;
    const bytes = der.slice(start, end);
    offset = end;
    return bytes;
  };
  const r = readInt();
  const s = readInt();
  const out = new Uint8Array(width * 2);
  out.set(r, width - r.length);
  out.set(s, width * 2 - s.length);
  return out;
}

function extractCanonicalJson(parsed) {
  if (parsed.jejak_receipt_format === "jejak.decision.envelope.v1" && parsed.receipt) {
    return stableStringify(parsed.receipt);
  }
  const copy = JSON.parse(JSON.stringify(parsed));
  delete copy.stellar_testnet_proof;
  delete copy.jejak_receipt_format;
  if (!copy.schema_version) throw new Error("no jejak.decision.v1 record found in this file");
  return stableStringify(copy);
}

// --- checks ----------------------------------------------------------------
async function verifyPasskey(receiptHashHex, companion) {
  const clientDataBytes = base64UrlToBytes(companion.clientDataJSON);
  const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
  const expectedChallenge = bytesToBase64Url(hexToBytes(receiptHashHex));
  if (clientData.challenge !== expectedChallenge) {
    return { ok: false, reason: "challenge mismatch — the passkey signed something else" };
  }
  const authenticatorData = base64UrlToBytes(companion.authenticatorData);
  const clientHash = new Uint8Array(await subtle.digest("SHA-256", clientDataBytes));
  const signedBytes = new Uint8Array(authenticatorData.length + clientHash.length);
  signedBytes.set(authenticatorData, 0);
  signedBytes.set(clientHash, authenticatorData.length);
  if (!companion.publicKey) {
    return { ok: false, reason: "no public key embedded — signature cannot be verified" };
  }
  const key = await subtle.importKey(
    "raw",
    base64UrlToBytes(companion.publicKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const ok = await subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    derToP1363(base64UrlToBytes(companion.signature)),
    signedBytes,
  );
  return ok
    ? { ok: true, origin: clientData.origin }
    : { ok: false, reason: "signature invalid against the embedded public key" };
}

const PASS = "\x1b[32m✓\x1b[0m";
const FAIL = "\x1b[31m✗\x1b[0m";
const WARN = "\x1b[33m!\x1b[0m";

async function main() {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) {
    console.error("usage: node scripts/verify-receipt.mjs <receipt.json> [--tx <txHash>]");
    process.exit(2);
  }
  const txFlag = rest.includes("--tx") ? rest[rest.indexOf("--tx") + 1] : null;
  const parsed = JSON.parse(readFileSync(file, "utf8"));

  let failures = 0;
  const canonicalJson = extractCanonicalJson(parsed);
  const recomputed = await sha256Hex(canonicalJson);

  // 1 — recompute
  const claimed = parsed.chain_of_custody?.sha256_hex || parsed.stellar_testnet_proof?.sha256_hex || null;
  if (claimed) {
    const match = claimed === recomputed;
    console.log(`${match ? PASS : FAIL} receipt re-hashes to the claimed fingerprint`);
    if (!match) failures++;
  } else {
    console.log(`${WARN} no claimed fingerprint in file — computed: ${recomputed}`);
  }
  console.log(`  fingerprint: ${recomputed}`);

  // 2 — on-chain memo
  const txHash = txFlag || parsed.chain_of_custody?.stellar_testnet?.tx_hash || parsed.stellar_testnet_proof?.tx_hash;
  let ledgerChecked = false;
  if (!txHash) {
    console.log(`${WARN} no transaction reference — ledger check skipped (pass --tx <hash>)`);
  } else {
    const url = `https://horizon-testnet.stellar.org/transactions/${txHash}`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.log(`${WARN} Horizon returned ${res.status} — ledger check indeterminate`);
      } else {
        const tx = await res.json();
        ledgerChecked = true;
        if (tx.memo_type !== "hash") {
          console.log(`${FAIL} transaction memo type is "${tx.memo_type}", not "hash"`);
          failures++;
        } else {
          const memoHex = hex(Buffer.from(tx.memo, "base64"));
          const match = memoHex === recomputed;
          console.log(
            `${match ? PASS : FAIL} ledger memo ${match ? "matches" : "does NOT match"} the receipt fingerprint`,
          );
          console.log(`  tx ${txHash.slice(0, 16)}… · ledger ${tx.ledger} · ${tx.created_at}`);
          console.log(`  anchored by account ${tx.source_account}`);
          if (!match) failures++;
        }
      }
    } catch (e) {
      console.log(`${WARN} ledger check could not reach Horizon — ${e?.message || e}`);
    }
  }

  // 3 — passkey signature
  const sigs = parsed.signatures || [];
  if (!sigs.length) {
    console.log(`${WARN} no passport signature attached — the seal is platform-anchored only`);
  } else {
    for (const sig of sigs) {
      const verdict = await verifyPasskey(recomputed, sig);
      console.log(
        `${verdict.ok ? PASS : FAIL} passport signature ${verdict.ok ? "verifies" : "fails"} — ${verdict.ok ? "the holder of the embedded key signed exactly this receipt" : verdict.reason}`,
      );
      if (!verdict.ok) failures++;
    }
  }

  if (failures > 0) {
    console.log(`\n${FAIL} ${failures} check${failures === 1 ? "" : "s"} failed.`);
    process.exit(1);
  }
  if (!ledgerChecked) {
    console.log(`\n${FAIL} incomplete — the ledger was not checked, so this receipt is not verified.`);
    process.exit(3);
  }
  console.log(`\n${PASS} everything that can be checked, checks.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(`${FAIL} verification errored: ${e?.message || e}`);
  process.exit(1);
});
