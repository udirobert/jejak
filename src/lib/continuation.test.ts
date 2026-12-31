import { assertEquals, assertNotEquals } from "jsr:@std/assert";
import {
  buildContinuation,
  continuationJson,
  continuationHash,
  chainEntriesFromStatement,
  verifyChainEntry,
} from "./continuation.js";
import { buildStatement, statementHash } from "./sellerStatement.js";
import { stableStringify, sha256Hex } from "./decisionReceipt.js";

const RECEIPT = "aa".repeat(32);
const PHOTO = "bb".repeat(32);
const TX = "cc".repeat(32);

async function makeStatement() {
  const s = buildStatement({
    receiptHash: RECEIPT,
    wears: 12,
    note: "Small scuff",
    statedAt: "2026-12-31T05:00:00Z",
  });
  return { statement: s, hash: await statementHash(s) };
}

Deno.test("the continuation is minimal — predecessor plus optional first photo", async () => {
  const bare = buildContinuation({ predecessorHash: RECEIPT });
  assertEquals(Object.keys(bare).sort(), ["predecessor_sha256", "record_type", "schema_version"]);
  const withPhoto = buildContinuation({ predecessorHash: RECEIPT, photoHash: PHOTO });
  assertEquals(withPhoto.photo_sha256, PHOTO);
  assertNotEquals(await continuationHash(withPhoto), await continuationHash(bare));
  // canonical reproduction from the same inputs — the fixture property
  assertEquals(continuationJson(buildContinuation({ predecessorHash: RECEIPT })), continuationJson(bare));
});

Deno.test("chain entries sanitize — junk dropped, shapes rebuilt", async () => {
  const { statement } = await makeStatement();
  const cont = buildContinuation({ predecessorHash: "dd".repeat(32) });
  const entries = chainEntriesFromStatement({
    chain: [
      { statement, continuation: cont, statementTx: TX, continuationTx: TX, evil: 1 },
      { statement: null, continuation: cont },
      { statement, continuation: { predecessor_sha256: "not-hex" } },
      null,
    ],
  });
  assertEquals(entries.length, 1);
  assertEquals("evil" in entries[0], false);
  assertEquals(entries[0].statementTx, TX);
  assertEquals(chainEntriesFromStatement({}), []);
});

Deno.test("verifyChainEntry: connectivity is cryptographic, no network needed", async () => {
  const { statement, hash } = await makeStatement();
  const cont = buildContinuation({ predecessorHash: hash });
  const memoHex = await continuationHash(cont);
  const lookupTx = async () => ({ state: "found", memoHex, closedAt: "2026-12-31T06:00:00Z", ledger: 700 });
  const out = await verifyChainEntry({
    entry: { statement, continuation: cont, continuationTx: TX },
    lookupTx,
  });
  assertEquals(out.link, "connected");
  assertEquals(out.anchor, "verified");
  assertEquals(out.anchoredAt, "2026-12-31T06:00:00Z");
});

Deno.test("verifyChainEntry: a wrong predecessor fingerprint is a broken chain", async () => {
  const { statement } = await makeStatement();
  // the continuation commits to a DIFFERENT fingerprint than this statement's
  const cont = buildContinuation({ predecessorHash: "ee".repeat(32) });
  const memoHex = await continuationHash(cont);
  const lookupTx = async () => ({ state: "found", memoHex, closedAt: "x", ledger: 1 });
  const out = await verifyChainEntry({
    entry: { statement, continuation: cont, continuationTx: TX },
    lookupTx,
  });
  assertEquals(out.link, "broken");
  // the anchor itself is still genuine — it just doesn't connect to THIS history
  assertEquals(out.anchor, "verified");
});

Deno.test("verifyChainEntry: tampered statement contents break the link self-evidently", async () => {
  const { statement, hash } = await makeStatement();
  const cont = buildContinuation({ predecessorHash: hash });
  // the seller edits the embedded statement after the fact — the pinned
  // contents no longer hash to what the continuation committed to
  const tampered = { ...statement, note: "Actually it is perfect condition" };
  const out = await verifyChainEntry({
    entry: { statement: tampered, continuation: cont, continuationTx: TX },
    lookupTx: async () => ({ state: "unavailable" }),
  });
  assertEquals(out.link, "broken");
});
