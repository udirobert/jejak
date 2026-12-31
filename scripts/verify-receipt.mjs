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
//   3. The on-chain receipt registry — a Soroban smart contract
//      (CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M) — is asked
//      directly whether this fingerprint was ever anchored, and at which
//      ledger. This works even if the transaction reference was stripped
//      from the file: the registry is indexed by the hash itself, which the
//      receipt cannot fake without changing its own fingerprint. Encoded
//      and decoded by hand — no SDK.
//   4. If a passport signature is attached, the passkey's ECDSA signature
//      verifies against the embedded public key, and its challenge is the
//      receipt hash itself — proof the holder of that key signed exactly
//      this receipt, checked entirely offline. The same signature is then
//      simulated against the on-chain WebAuthn verifier contract
//      (CC7EKIHQ…) — transaction XDR encoded by hand, no SDK.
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

// --- hand-rolled XDR for the registry lookup (no SDK, no dependencies) -----
// Reads the exact ledger entries the contract writes, so nothing about the
// check trusts jejak's servers or SDK versions.
const REGISTRY_CONTRACT = "CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M";
const SOROBAN_RPC = "https://soroban-testnet.stellar.org";

function base32Decode(str) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [];
  for (const ch of str.toUpperCase()) {
    const v = alphabet.indexOf(ch);
    if (v < 0) continue;
    for (let i = 4; i >= 0; i--) bits.push((v >> i) & 1);
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    bytes.push(b);
  }
  return new Uint8Array(bytes);
}

function u32be(n) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, false);
  return b;
}

function concatBytes(...arrs) {
  const total = arrs.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

// LedgerKey for contractData(contract, key=scvBytes(hash), persistent):
//   [4] LedgerEntryType CONTRACT_DATA = 6
//   [4] SCAddress type SC_ADDRESS_TYPE_CONTRACT = 1
//   [32] contract id bytes (strkey payload, version + crc stripped)
//   [4] SCVal type SCV_BYTES = 13
//   [4] opaque length = 32
//   [32] hash bytes (already 4-aligned, no padding)
//   [4] ContractDataDurability PERSISTENT = 1
function registryLedgerKey(contractStrkey, hashHexStr) {
  const contractBytes = base32Decode(contractStrkey).slice(1, 33);
  const hashBytes = hexToBytes(hashHexStr);
  return concatBytes(
    u32be(6),
    u32be(1),
    contractBytes,
    u32be(13),
    u32be(32),
    hashBytes,
    u32be(1),
  );
}

// Ask the registry contract's storage directly whether hashHex was anchored.
// Returns { anchored, ledgerSeq } or { indeterminate: true } on RPC trouble.
async function registryLookup(hashHexStr) {
  const keyB64 = Buffer.from(registryLedgerKey(REGISTRY_CONTRACT, hashHexStr)).toString("base64");
  const res = await fetch(SOROBAN_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getLedgerEntries",
      params: { keys: [keyB64] },
    }),
  });
  if (!res.ok) return { indeterminate: true, detail: `RPC returned ${res.status}` };
  const json = await res.json();
  const entries = json?.result?.entries;
  if (!Array.isArray(entries)) return { indeterminate: true, detail: "no entries in RPC reply" };
  if (entries.length === 0) return { anchored: false, ledgerSeq: 0 };
  // The contract stores a bare u32 ledger sequence. In the LedgerEntry XDR it
  // is the final field: [... durability(4)][scval type u32 = 3 (4)][value(4)].
  const entryBytes = new Uint8Array(Buffer.from(entries[0].xdr, "base64"));
  if (entryBytes.length < 12) return { indeterminate: true, detail: "entry too short" };
  const view = new DataView(entryBytes.buffer, entryBytes.byteOffset, entryBytes.byteLength);
  const valType = view.getUint32(entryBytes.length - 8, false);
  const seq = view.getUint32(entryBytes.length - 4, false);
  if (valType !== 3 || seq === 0) return { indeterminate: true, detail: "unexpected entry layout" };
  return { anchored: true, ledgerSeq: seq };
}

// --- check 4 helpers: simulate the verifier contract, XDR by hand -----------
// Calls verify(signature_payload, key_data, sig_data) on the OpenZeppelin
// WebAuthn verifier contract through simulateTransaction. The envelope is
// encoded field by field — verified byte-for-byte against stellar-sdk.
const VERIFIER_CONTRACT = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
const SOROBAN_RPC_URL =
  process.env.JEJAK_SOROBAN_RPC || "https://soroban-testnet.stellar.org";
const P256_ORDER = BigInt(
  "0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551",
);

function xdrPad(bytes) {
  const p = (4 - (bytes.length % 4)) % 4;
  return p ? concatBytes(bytes, new Uint8Array(p)) : bytes;
}
function scvBytes(b) {
  return concatBytes(u32be(13), xdrPad(concatBytes(u32be(b.length), b)));
}
function scvSymbol(s) {
  const b = new TextEncoder().encode(s);
  return concatBytes(u32be(15), xdrPad(concatBytes(u32be(b.length), b)));
}
function scvMap(entries) {
  const inner = [u32be(entries.length)];
  for (const [k, v] of entries) inner.push(k, v);
  return concatBytes(u32be(17), u32be(1), ...inner);
}
// SCSymbol / opaque-style string (length + padded bytes, no type tag)
function opaqueString(s) {
  const b = new TextEncoder().encode(s);
  return xdrPad(concatBytes(u32be(b.length), b));
}
function i64be(n) {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigInt64(0, BigInt(n), false);
  return b;
}

// Signature with s normalised low, as the verifier contract requires.
function normaliseLowS(sig64) {
  const r = sig64.slice(0, 32);
  let s = BigInt(`0x${hex(sig64.slice(32))}`);
  if (s > P256_ORDER / 2n) s = P256_ORDER - s;
  const sLow = hexToBytes(s.toString(16).padStart(64, "0"));
  return concatBytes(r, sLow);
}

// TransactionEnvelope{ENVELOPE_TYPE_TX, tx{ed25519 source, fee, seq 0,
// precond none, memo none, [op{no source, INVOKE_HOST_FUNCTION}], ext none},
// signatures[]}.
function buildSimTxXdr(contractStrkey, payload, keyData, sigDataScVal, opts = {}) {
  const contractBytes = base32Decode(contractStrkey).slice(1, 33);
  const srcBytes =
    opts.sourceBytes || base32Decode(SIMULATION_SOURCE_ACCOUNT).slice(1, 33);
  const invoke = concatBytes(
    u32be(0), // HOST_FUNCTION_TYPE_INVOKE_CONTRACT
    concatBytes(u32be(1), contractBytes), // SCAddress SC_ADDRESS_TYPE_CONTRACT
    opaqueString("verify"), // SCSymbol function name
    u32be(3),
    scvBytes(payload),
    scvBytes(keyData),
    sigDataScVal, // already a complete ScVal (SCV_BYTES wrapping the map XDR)
  );
  const op = concatBytes(
    u32be(0), // no per-op source account
    u32be(24), // OperationBody INVOKE_HOST_FUNCTION
    invoke,
    u32be(0), // op ext
  );
  const tx = concatBytes(
    u32be(0), // MuxedAccount KEY_TYPE_ED25519
    srcBytes,
    u32be(100), // fee
    i64be(opts.seqNum ?? 1), // account seq 0 + 1, as TransactionBuilder does
    u32be(1), // Preconditions TIME
    i64be(0), // minTime
    i64be(opts.maxTime ?? 0xffffffff), // maxTime: far future, deterministic
    u32be(0), // Memo NONE
    u32be(1), // operation count
    op,
    u32be(0), // TransactionExt NONE
  );
  return concatBytes(u32be(2), tx, u32be(0)); // envelope + 0 signatures
}
// Any valid account works for simulation; use a real testnet account's key so
// the RPC's SDK-side unmarshal accepts the envelope. Deterministic, public.
const SIMULATION_SOURCE_ACCOUNT =
  "GDAAB55WAH5BPKSFFSJ4XFCGCT6C2FOCM5I24WJIBQLEJ4C3VRCDGUGQ";

async function simulateVerifierOnce(hashHex, companion) {
  const der = base64UrlToBytes(companion.signature);
  const sig64 = normaliseLowS(derToP1363(der));
  const sigData = scvMap([
    [scvSymbol("authenticator_data"), scvBytes(base64UrlToBytes(companion.authenticatorData))],
    [scvSymbol("client_data"), scvBytes(base64UrlToBytes(companion.clientDataJSON))],
    [scvSymbol("signature"), scvBytes(sig64)],
  ]);
  const env = buildSimTxXdr(
    VERIFIER_CONTRACT,
    hexToBytes(hashHex),
    base64UrlToBytes(companion.publicKey),
    scvBytes(sigData), // sig_data is Bytes holding the XDR of the map
  );
  const res = await fetch(SOROBAN_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "simulateTransaction",
      params: { transaction: Buffer.from(env).toString("base64") },
    }),
  });
  if (!res.ok) return { indeterminate: `soroban RPC returned ${res.status}` };
  const json = await res.json();
  const errStr = json?.result?.error || json?.error?.data || json?.error?.message;
  if (errStr) {
    const first = String(errStr).split("\n")[0].slice(0, 200);
    if (first.includes("Error(Contract") || first.includes("Error(Crypto")) {
      return { rejected: first };
    }
    return { indeterminate: first };
  }
  const xdrB64 = json?.result?.results?.[0]?.xdr;
  if (!xdrB64) return { indeterminate: "no result in simulation reply" };
  const b = new Uint8Array(Buffer.from(xdrB64, "base64"));
  if (b.length === 8 && new DataView(b.buffer).getUint32(0, false) === 0) {
    return { accepted: b[7] === 1 };
  }
  return { indeterminate: "unexpected simulation result" };
}

// One retry for the network leg only.
async function simulateVerifier(hashHex, companion) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await simulateVerifierOnce(hashHex, companion);
      if (!out.indeterminate) return out;
      last = out;
    } catch (e) {
      last = { indeterminate: String(e?.message || e).slice(0, 200) };
    }
  }
  return last;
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
    console.error("usage: node scripts/verify-receipt.mjs <receipt.json> [evidence-photo.jpg ...] [--tx <txHash>]");
    process.exit(2);
  }
  const txFlag = rest.includes("--tx") ? rest[rest.indexOf("--tx") + 1] : null;
  const photoFiles = rest.filter((a, i) => a !== "--tx" && (i === 0 || rest[i - 1] !== "--tx"));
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

  // 3 — contract registry (independent of the tx reference)
  try {
    const reg = await registryLookup(recomputed);
    if (reg.indeterminate) {
      console.log(`${WARN} registry lookup indeterminate — ${reg.detail}`);
    } else if (reg.anchored) {
      console.log(`${PASS} on-chain registry confirms this fingerprint — first anchored at ledger ${reg.ledgerSeq}`);
      console.log(`  contract ${REGISTRY_CONTRACT}`);
      console.log("  this check needs no transaction reference: the registry is indexed by the hash itself");
      ledgerChecked = true;
      try {
        const lr = await fetch(`https://horizon-testnet.stellar.org/ledgers/${reg.ledgerSeq}`);
        if (lr.ok) {
          const lj = await lr.json();
          console.log(`  ledger ${reg.ledgerSeq} closed ${lj.closed_at}`);
        }
      } catch {}
    } else {
      console.log(`${WARN} not in the contract registry — either sealed before the registry existed or never contract-anchored`);
    }
  } catch (e) {
    console.log(`${WARN} registry lookup failed — ${e?.message || e}`);
  }

  // 4 — passkey signature (offline), then the same signature on-chain
  let checkSkipped = false;
  const sigs = parsed.signatures || [];
  if (!sigs.length) {
    console.log(`${WARN} no passport signature attached — the seal is platform-anchored only`);
  } else {
    for (const sig of sigs) {
      const verdict = await verifyPasskey(recomputed, sig);
      console.log(
        `${verdict.ok ? PASS : FAIL} passport signature ${verdict.ok ? "verifies" : "fails"} — ${verdict.ok ? "the holder of the embedded key signed exactly this receipt" : verdict.reason}`,
      );
      if (!verdict.ok) {
        failures++;
        continue; // no point asking the contract about a broken signature
      }
      const onchain = await simulateVerifier(recomputed, sig);
      if (onchain.accepted === true) {
        console.log(
          `${PASS} Stellar verifier contract accepts the signature (CC7EKIHQ…, simulated on testnet)`,
        );
      } else if (onchain.accepted === false || onchain.rejected) {
        console.log(
          `${FAIL} Stellar verifier contract rejects the signature — ${onchain.rejected || "contract returned false"}`,
        );
        failures++;
      } else {
        console.log(
          `${WARN} on-chain signature check could not run — ${onchain.indeterminate}`,
        );
        checkSkipped = true;
      }
    }
  }

  // 5 — evidence photos. The entries are content hashes committed inside the
  // canonical record, so the anchor above already covers them: what gets
  // checked here is whether the FILES IN FRONT OF YOU are those exact bytes.
  // The URL in an entry is a convenience pointer, never evidence — pass the
  // downloaded files as positional arguments and they are hashed locally.
  const record = parsed.receipt || parsed;
  const entries = Array.isArray(record.photos) ? record.photos : [];
  const validEntries = entries.filter(
    (e) => e && typeof e === "object" && /^[0-9a-f]{64}$/.test(String(e.sha256 || "")),
  );
  if (validEntries.length) {
    console.log(`\n  evidence photos committed in the record:`);
    for (const e of validEntries) {
      const dims = Number.isSafeInteger(e.width) && Number.isSafeInteger(e.height)
        ? ` · ${e.width}×${e.height}`
        : "";
      console.log(`    ${e.kind || "photo"}${dims} · sha256 ${String(e.sha256).slice(0, 16)}…`);
    }
  }
  if (photoFiles.length) {
    if (!validEntries.length) {
      console.log(`${WARN} evidence files given, but the record commits to no photos`);
    }
    const unmatched = new Set(validEntries.map((e) => String(e.sha256)));
    for (const photoPath of photoFiles) {
      let hash;
      try {
        hash = hex(await subtle.digest("SHA-256", readFileSync(photoPath)));
      } catch (e) {
        console.log(`${FAIL} ${photoPath} — could not read: ${e?.message || e}`);
        failures++;
        continue;
      }
      const entry = validEntries.find((e) => String(e.sha256) === hash);
      if (entry) {
        unmatched.delete(hash);
        console.log(`${PASS} ${photoPath} is pixel-for-pixel the committed "${entry.kind}" photo`);
      } else {
        console.log(`${FAIL} ${photoPath} does NOT match any committed photo — these are not the pixels that were sealed`);
        failures++;
      }
    }
    for (const missing of unmatched) {
      const entry = validEntries.find((e) => String(e.sha256) === missing);
      console.log(`${WARN} no file supplied for the committed "${entry?.kind || "photo"}" photo (${missing.slice(0, 16)}…) — unchecked, not failed`);
    }
  } else if (validEntries.length) {
    console.log(`  pass the photo files as arguments to check them: node scripts/verify-receipt.mjs receipt.json photo1.jpg photo2.jpg`);
  }

  if (failures > 0) {
    console.log(`\n${FAIL} ${failures} check${failures === 1 ? "" : "s"} failed.`);
    process.exit(1);
  }
  if (!ledgerChecked || checkSkipped) {
    console.log(`\n${FAIL} incomplete — not every check could run, so this receipt is not verified.`);
    process.exit(3);
  }
  console.log(`\n${PASS} everything that can be checked, checks.`);
  process.exit(0);
}

export const __internals = {
  buildSimTxXdr,
  scvMap,
  scvSymbol,
  scvBytes,
  normaliseLowS,
  VERIFIER_CONTRACT,
};

const invokedAsScript =
  process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedAsScript) {
  main().catch((e) => {
    console.error(`${FAIL} verification errored: ${e?.message || e}`);
    process.exit(1);
  });
}
