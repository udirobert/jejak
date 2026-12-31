// Trail fixture harness — anchors REAL wear-photo trail records on testnet
// for the photos sample receipt, then a REAL seller statement pointing at
// them. Produces a complete buyer URL for end-to-end verification of the
// phase-3 machinery without needing Base44 upload credits (photo copies are
// hosted from the repo's own examples/ directory, exactly as in phase 1).
//
// Usage: node scripts/anchor-trail-fixture.mjs
// Writes: examples/trail-fixture.json with every hash + tx + the buyer URL.

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const { buildTrailRecord, trailRecordJson } = await import("../src/lib/trailEvidence.js");
const { buildStatement, statementJson, encodeStatement } = await import("../src/lib/sellerStatement.js");
const { encodeReceiptPayload } = await import("../src/lib/receiptLink.js");
// stellarDirect.js uses Vite-style extensionless imports, so the harness
// replicates its anchor inline — same mechanism exactly: manageData
// breadcrumb + Memo.hash of the canonical record's sha256, browser-style
// throwaway keypair, friendbot-funded.
const StellarSdk = await import("@stellar/stellar-sdk");
const { Horizon, Keypair, TransactionBuilder, Networks, Operation, Memo } = StellarSdk;
const HORIZON = "https://horizon-testnet.stellar.org";

async function anchorDecision({ canonicalJson, pieceId, mode }) {
  const recordHashHex = createHash("sha256").update(canonicalJson, "utf8").digest("hex");
  const kp = Keypair.random();
  const server = new Horizon.Server(HORIZON);
  await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(kp.publicKey())}`);
  // friendbot is async-ish — wait for the account to be visible
  let sender = null;
  for (let i = 0; i < 20 && !sender; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    sender = await server.loadAccount(kp.publicKey()).catch(() => null);
  }
  if (!sender) throw new Error("friendbot funding never became visible");
  const pieceSlug = String(pieceId || "piece").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "piece";
  const deskMode = String(mode || "buy").toLowerCase().replace(/[^a-z]/g, "").slice(0, 6) || "buy";
  const tx = new TransactionBuilder(sender, { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.manageData({
      name: `jejak_dec_${pieceSlug}`.slice(0, 64),
      value: `${deskMode}:${recordHashHex.slice(0, 48)}`.slice(0, 64),
    }))
    .addMemo(Memo.hash(recordHashHex))
    .setTimeout(25)
    .build();
  tx.sign(kp);
  const result = await server.submitTransaction(tx);
  return { hash: result.hash, ledger: result.ledger, recordHashHex };
}

const sha256File = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

const envelope = JSON.parse(readFileSync("examples/sample-receipt-with-photos.json", "utf8"));
const receiptHash = envelope.chain_of_custody.sha256_hex;
console.log("receipt fingerprint:", receiptHash);

// 1 · anchor both wear photos — each its own real testnet transaction
const wears = [];
for (const n of [1, 2]) {
  const path = `examples/evidence-photos/wear${n}.jpg`;
  const photoHash = sha256File(path);
  const record = buildTrailRecord({ receiptHash, photoHash });
  const canonical = trailRecordJson(record);
  console.log(`\nwear${n}: photo sha256 ${photoHash.slice(0, 16)}…`);
  console.log(`  canonical: ${canonical}`);
  const anchor = await anchorDecision({ canonicalJson: canonical, pieceId: "dungarees", mode: "wear" });
  console.log(`  anchored: tx ${anchor.hash} ledger ${anchor.ledger}`);
  wears.push({
    photoHash,
    tx: anchor.hash,
    ledger: anchor.ledger,
    url: `https://raw.githubusercontent.com/udirobert/jejak/main/examples/evidence-photos/wear${n}.jpg`,
  });
}

// 2 · the seller statement, with the trail riding inside — really anchored
const { trailRef } = await import("../src/lib/trailEvidence.js");
const statement = buildStatement({
  receiptHash,
  wears: 14,
  note: "Small scuff on left knee, there since the second month.",
  statedAt: new Date().toISOString(),
  trail: wears.map((w) => trailRef({ photoHash: w.photoHash, txHash: w.tx, url: w.url })),
});
console.log("\nstatement:", statementJson(statement).slice(0, 200), "…");
const sayAnchor = await anchorDecision({ canonicalJson: statementJson(statement), pieceId: "dungarees", mode: "say" });
console.log(`statement anchored: tx ${sayAnchor.hash} ledger ${sayAnchor.ledger}`);

// 3 · the full buyer URL
const payload = await encodeReceiptPayload(envelope);
const say = encodeStatement(statement, sayAnchor.hash);
const url = `https://jejak.base44.app/verify#r=${payload}&say=${say}`;
console.log(`\nbuyer URL length: ${url.length} chars`);

writeFileSync(
  "examples/trail-fixture.json",
  JSON.stringify({ receiptHash, wears, statement, statementTx: sayAnchor.hash, statementLedger: sayAnchor.ledger, url }, null, 2),
);
console.log("written: examples/trail-fixture.json");
