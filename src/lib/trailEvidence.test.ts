import { assertEquals, assertNotEquals } from "jsr:@std/assert";
import {
  buildTrailRecord,
  trailRecordJson,
  trailRecordHash,
  trailRef,
  trailRefsFromStatement,
  verifyTrailRef,
} from "./trailEvidence.js";
import { stableStringify, sha256Hex } from "./decisionReceipt.js";

const RECEIPT = "aa".repeat(32);
const PHOTO = "bb".repeat(32);
const TX = "cc".repeat(32);

Deno.test("the trail record is minimal and canonical — reproducible from the two hashes alone", async () => {
  const record = buildTrailRecord({ receiptHash: RECEIPT, photoHash: PHOTO });
  assertEquals(Object.keys(record).sort(), ["photo_sha256", "receipt_sha256", "record_type", "schema_version"]);
  // anyone holding the two hashes rebuilds the exact same canonical string
  const rebuilt = buildTrailRecord({ receiptHash: RECEIPT, photoHash: PHOTO });
  assertEquals(trailRecordJson(record), trailRecordJson(rebuilt));
  assertEquals(await trailRecordHash(record), await sha256Hex(stableStringify(rebuilt)));
  // a different receipt — the chain-of-custody break — is a different hash
  const other = buildTrailRecord({ receiptHash: "dd".repeat(32), photoHash: PHOTO });
  assertNotEquals(await trailRecordHash(other), await trailRecordHash(record));
});

Deno.test("trailRef keeps the url only when it is https; sanitiser drops junk", () => {
  const withUrl = trailRef({ photoHash: PHOTO, txHash: TX, url: "https://files.example/x.jpg" });
  assertEquals(withUrl.u, "https://files.example/x.jpg");
  const insecure = trailRef({ photoHash: PHOTO, txHash: TX, url: "http://x.example/y.jpg" });
  assertEquals("u" in insecure, false);

  const refs = trailRefsFromStatement({
    trail: [
      withUrl,
      { p: "not-hex", t: TX },
      { p: PHOTO },
      null,
      { p: PHOTO, t: TX, u: "javascript:alert(1)" },
    ],
  });
  assertEquals(refs.length, 2);
  assertEquals(refs[1].u, undefined);
  assertEquals(trailRefsFromStatement({}), []);
  assertEquals(trailRefsFromStatement(null), []);
});

Deno.test("verifyTrailRef: memo match verifies with the ledger time as the only time", async () => {
  const record = buildTrailRecord({ receiptHash: RECEIPT, photoHash: PHOTO });
  const memoHex = await trailRecordHash(record);
  const lookupTx = async () => ({ state: "found", memoHex, closedAt: "2026-12-31T04:00:00Z", ledger: 6533200 });
  const out = await verifyTrailRef({ ref: { p: PHOTO, t: TX }, receiptHash: RECEIPT, lookupTx });
  assertEquals(out.state, "verified");
  assertEquals(out.anchoredAt, "2026-12-31T04:00:00Z");
  assertEquals(out.ledger, 6533200);
});

Deno.test("verifyTrailRef: a photo committed to a different receipt can never verify for this one", async () => {
  // the anchor is real — but it commits to some OTHER receipt's fingerprint
  const foreign = buildTrailRecord({ receiptHash: "dd".repeat(32), photoHash: PHOTO });
  const memoHex = await trailRecordHash(foreign);
  const lookupTx = async () => ({ state: "found", memoHex, closedAt: "2026-12-31T04:00:00Z", ledger: 1 });
  const out = await verifyTrailRef({ ref: { p: PHOTO, t: TX }, receiptHash: RECEIPT, lookupTx });
  assertEquals(out.state, "mismatch");
});

Deno.test("verifyTrailRef: an unreachable ledger is unverifiable, never a failure", async () => {
  const lookupTx = async () => ({ state: "unavailable" });
  const out = await verifyTrailRef({ ref: { p: PHOTO, t: TX }, receiptHash: RECEIPT, lookupTx });
  assertEquals(out.state, "unverifiable");
});
