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
