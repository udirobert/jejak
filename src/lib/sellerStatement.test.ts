import { assertEquals, assertThrows } from "jsr:@std/assert";
import { buildStatement, encodeStatement, judgeStatement, statementFromHash, statementHash } from "./sellerStatement.js";

const receiptHash = "a".repeat(64);
const tx = "b".repeat(64);
const base = { receiptHash, wears: 12, note: "Small mark on\n left knee  – barely shows", statedAt: "2026-12-30T21:00:00.000Z" };

Deno.test("a statement survives the link, with other params around it", async () => {
  const s = buildStatement(base);
  assertEquals(s.note, "Small mark on left knee – barely shows");
  const back = statementFromHash(`#r=abc&pay=GBP:30:G:24&say=${encodeStatement(s, tx)}`);
  assertEquals(back, { statement: s, txHash: tx });
  assertEquals(await statementHash(back!.statement), await statementHash(s));
});

Deno.test("empty, foreign or mangled statements are nothing at all", () => {
  assertThrows(() => buildStatement({ ...base, wears: null, note: "  " }));
  assertThrows(() => buildStatement({ ...base, wears: 1.5 }));
  assertThrows(() => buildStatement({ ...base, receiptHash: "nope" }));
  assertThrows(() => encodeStatement(buildStatement(base), "nope"));
  for (const h of ["", "#r=abc", "#say=!!!!", "#say=" + btoa("{}").padEnd(20, "A"), null]) assertEquals(statementFromHash(h), null);
  assertEquals(buildStatement({ ...base, wears: 0, note: "" }).stated_wears, 0);
});

Deno.test("only words that match the ledger and this receipt are locked", async () => {
  const statement = buildStatement(base);
  const hash = await statementHash(statement);
  const anchor = { state: "found", memoHex: hash, account: "GSELLER" };
  const judge = (over: Record<string, unknown>) => judgeStatement({ statement, hash, receiptHash, receiptAccount: "GSELLER", anchor, ...over });
  assertEquals(judge({}), { state: "locked", sameAccount: true });
  assertEquals(judge({ receiptAccount: "GOTHER" }), { state: "locked", sameAccount: false });
  assertEquals(judge({ receiptAccount: null, anchor: { ...anchor, account: null } }).sameAccount, false);
  assertEquals(judge({ receiptHash: "c".repeat(64) }).state, "altered");
  assertEquals(judge({ anchor: { state: "unavailable" } }).state, "unchecked");
  assertEquals(judge({ anchor: { state: "found", memoHex: null } }).state, "altered");
  const softened = buildStatement({ ...base, note: "Perfect condition" });
  assertEquals(judge({ statement: softened, hash: await statementHash(softened) }).state, "altered");
});

Deno.test("trail refs survive the encode/decode roundtrip byte-for-byte", async () => {
  const { buildStatement, statementJson, statementHash, encodeStatement, statementFromHash } = await import("./sellerStatement.js");
  const trail = [
    { p: "bb".repeat(32), t: "cc".repeat(32), u: "https://files.example/wear1.jpg" },
    { p: "dd".repeat(32), t: "ee".repeat(32) },
  ];
  const statement = buildStatement({
    receiptHash: "aa".repeat(32),
    wears: 12,
    note: "Small scuff on left knee",
    statedAt: "2026-12-31T04:30:00Z",
    trail,
  });
  assertEquals(statement.trail?.length, 2);
  assertEquals(statement.trail?.[0]?.u, "https://files.example/wear1.jpg");
  assertEquals("u" in (statement.trail?.[1] || {}), false);

  // the roundtrip: encode into the link fragment, decode back, rebuild —
  // the canonical hash must be identical or the anchor would not verify
  const encoded = encodeStatement(statement, "ff".repeat(32));
  const decoded = statementFromHash(`#r=xxxx&say=${encoded}`);
  assertEquals(decoded?.txHash, "ff".repeat(32));
  assertEquals(statementJson(decoded?.statement), statementJson(statement));
  assertEquals(await statementHash(decoded?.statement), await statementHash(statement));
});

Deno.test("trail junk is normalised on rebuild — extras can't ride the anchor", async () => {
  const { buildStatement, statementJson, statementHash, encodeStatement, statementFromHash } = await import("./sellerStatement.js");
  const statement = buildStatement({
    receiptHash: "aa".repeat(32),
    wears: 3,
    statedAt: "2026-12-31T04:30:00Z",
    trail: [
      { p: "bb".repeat(32), t: "cc".repeat(32), u: "https://files.example/w1.jpg", evil: "extra" },
      { p: "bad", t: "cc".repeat(32) },
    ],
  });
  // junk entries dropped, extra keys stripped at BUILD time
  assertEquals(statement.trail?.length, 1);
  assertEquals("evil" in (statement.trail?.[0] || {}), false);
  const encoded = encodeStatement(statement, "ff".repeat(32));
  const decoded = statementFromHash(`#say=${encoded}`);
  assertEquals(statementJson(decoded?.statement), statementJson(statement));
});

Deno.test("statements without a trail keep their exact v1 shape", async () => {
  const { buildStatement } = await import("./sellerStatement.js");
  const statement = buildStatement({
    receiptHash: "aa".repeat(32),
    wears: 3,
    statedAt: "2026-12-31T04:30:00Z",
  });
  assertEquals("trail" in statement, false);
});

Deno.test("chain entries survive the roundtrip byte-for-byte — nested statements verbatim", async () => {
  const { buildStatement, statementJson, statementHash, encodeStatement, statementFromHash } = await import("./sellerStatement.js");
  const { buildContinuation } = await import("./continuation.js");
  // the first sale's statement, then the continuation that followed it
  const s1 = buildStatement({
    receiptHash: "aa".repeat(32),
    wears: 12,
    note: "Small scuff",
    statedAt: "2026-12-31T05:00:00Z",
  });
  const s1Hash = await statementHash(s1);
  const c1 = buildContinuation({ predecessorHash: s1Hash });
  // the second keeper's sale statement embeds the chain
  const s2 = buildStatement({
    receiptHash: "aa".repeat(32),
    wears: 20,
    note: "Still the scuff, nothing new",
    statedAt: "2027-01-15T10:00:00Z",
    chain: [{ statement: s1, statementTx: "cc".repeat(32), continuation: c1, continuationTx: "dd".repeat(32) }],
  });
  assertEquals(s2.chain?.length, 1);
  const encoded = encodeStatement(s2, "ff".repeat(32));
  const decoded = statementFromHash(`#say=${encoded}`);
  assertEquals(statementJson(decoded?.statement), statementJson(s2));
  assertEquals(await statementHash(decoded?.statement), await statementHash(s2));
  // nested statement contents are exactly verbatim — pinned bytes
  assertEquals(decoded?.statement.chain[0].statement.note, "Small scuff");
});

Deno.test("statements without a chain keep their exact shape", async () => {
  const { buildStatement } = await import("./sellerStatement.js");
  const s = buildStatement({ receiptHash: "aa".repeat(32), wears: 1, statedAt: "2026-12-31T00:00:00Z" });
  assertEquals("chain" in s, false);
});
