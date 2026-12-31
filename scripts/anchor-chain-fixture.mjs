// Chain fixture harness — phase 4 end-to-end on real testnet anchors.
//
// Builds the full two-owner life on top of the trail fixture:
//   receipt R (anchored) → statement S1 (anchored) → continuation C1
//   (anchored now, really) → second-keeper statement S2 embedding the chain
//   (anchored, really) → the buyer-3 URL.
//
// Plus the break-detection fixture: S2b genuinely anchored but carrying a
// chain entry whose embedded statement doesn't match the continuation's
// predecessor — the locked statement renders with a visibly broken link.
//
// Usage: node scripts/anchor-chain-fixture.mjs
// Writes: examples/chain-fixture.json

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const { buildContinuation, continuationJson } = await import("../src/lib/continuation.js");
const { buildStatement, statementJson, statementHash, encodeStatement } = await import("../src/lib/sellerStatement.js");
const { encodeReceiptPayload } = await import("../src/lib/receiptLink.js");
const { trailRef } = await import("../src/lib/trailEvidence.js");

const StellarSdk = await import("@stellar/stellar-sdk");
const { Horizon, Keypair, TransactionBuilder, Networks, Operation, Memo } = StellarSdk;
const HORIZON = "https://horizon-testnet.stellar.org";

async function anchorDecision({ canonicalJson, pieceId, mode }) {
  const recordHashHex = createHash("sha256").update(canonicalJson, "utf8").digest("hex");
  const kp = Keypair.random();
  const server = new Horizon.Server(HORIZON);
  await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(kp.publicKey())}`);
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

const fixture = JSON.parse(readFileSync("examples/trail-fixture.json", "utf8"));
const envelope = JSON.parse(readFileSync("examples/sample-receipt-with-photos.json", "utf8"));
const receiptHash = fixture.receiptHash;
const s1 = fixture.statement;
const s1Tx = fixture.statementTx;
console.log("receipt:", receiptHash.slice(0, 20), "…  s1 tx:", s1Tx.slice(0, 20), "…");

// 1 · the buyer's continuation — committing to the fingerprint of the
// statement they checked, with a first-photo hash (wear1 stands in)
const s1Hash = await statementHash(s1);
console.log("s1 fingerprint:", s1Hash.slice(0, 20), "…");
const handsHash = createHash("sha256").update(readFileSync("examples/evidence-photos/wear1.jpg")).digest("hex");
const continuation = buildContinuation({ predecessorHash: s1Hash, photoHash: handsHash });
const c1Anchor = await anchorDecision({ canonicalJson: continuationJson(continuation), pieceId: "dungarees", mode: "keep" });
console.log("continuation anchored:", c1Anchor.hash, "ledger", c1Anchor.ledger);

// 2 · the second keeper's sale statement — chain embedded, trail carried forward
const trail = fixture.wears.map((w) => trailRef({ photoHash: w.photoHash, txHash: w.tx, url: w.url }));
const chainEntry = {
  statement: s1,
  statementTx: s1Tx,
  continuation,
  continuationTx: c1Anchor.hash,
};
const s2 = buildStatement({
  receiptHash,
  wears: 23,
  note: "Small scuff on left knee, there since the second month. No new marks since.",
  statedAt: new Date().toISOString(),
  trail,
  chain: [chainEntry],
});
const s2Anchor = await anchorDecision({ canonicalJson: statementJson(s2), pieceId: "dungarees", mode: "say" });
console.log("s2 anchored:", s2Anchor.hash, "ledger", s2Anchor.ledger);

// 3 · the buyer-3 URL
const payload = await encodeReceiptPayload(envelope);
const url = `https://jejak.base44.app/verify#r=${payload}&say=${encodeStatement(s2, s2Anchor.hash)}`;
console.log("buyer-3 URL length:", url.length);

// 4 · the break fixture: a genuinely anchored statement whose chain entry
// pairs the real continuation with a statement that ISN'T the one it
// committed to — link must render broken while everything else verifies
const tamperedS1 = { ...s1, note: "Perfect condition, no marks at all." };
const s2b = buildStatement({
  receiptHash,
  wears: 23,
  note: "Small scuff on left knee.",
  statedAt: new Date().toISOString(),
  trail,
  chain: [{ statement: tamperedS1, statementTx: s1Tx, continuation, continuationTx: c1Anchor.hash }],
});
const s2bAnchor = await anchorDecision({ canonicalJson: statementJson(s2b), pieceId: "dungarees", mode: "say" });
console.log("s2b (break fixture) anchored:", s2bAnchor.hash, "ledger", s2bAnchor.ledger);
const breakUrl = `https://jejak.base44.app/verify#r=${payload}&say=${encodeStatement(s2b, s2bAnchor.hash)}`;

writeFileSync(
  "examples/chain-fixture.json",
  JSON.stringify({
    receiptHash,
    s1Hash,
    continuation,
    continuationTx: c1Anchor.hash,
    continuationLedger: c1Anchor.ledger,
    s2,
    s2Tx: s2Anchor.hash,
    s2Ledger: s2Anchor.ledger,
    url,
    breakUrl,
  }, null, 2),
);
console.log("written: examples/chain-fixture.json");
