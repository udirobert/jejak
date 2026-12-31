import { assertEquals } from "jsr:@std/assert";
import { keepRecord, getKept, updateKept, allKept, chainForResale, KEPT_KEY } from "./keptRecords.js";
import { buildStatement } from "./sellerStatement.js";
import { buildContinuation } from "./continuation.js";

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => map.set(k, String(v)),
    removeItem: (k: string) => map.delete(k),
  };
}

const HASH = "aa".repeat(32);

Deno.test("custody round-trips through storage", () => {
  const st = fakeStorage();
  const custody = { envelope: { x: 1 }, statement: { y: 2 }, statementTx: "cc".repeat(32), chainHistory: [] };
  keepRecord(HASH, custody, st as never);
  const got = getKept(HASH, st as never);
  assertEquals(got.envelope.x, 1);
  assertEquals(typeof got.keptAt, "string");
  assertEquals(getKept("missing", st as never), null);
  assertEquals(Object.keys(allKept(st as never)), [HASH]);
});

Deno.test("chainForResale assembles history plus the keeper's own acquisition", () => {
  const s0 = buildStatement({ receiptHash: HASH, wears: 5, statedAt: "2026-12-01T00:00:00Z" });
  const c0 = buildContinuation({ predecessorHash: "dd".repeat(32) });
  const prior = { statement: s0, continuation: c0, statementTx: "ee".repeat(32), continuationTx: "ff".repeat(32) };
  const s1 = buildStatement({ receiptHash: HASH, wears: 9, statedAt: "2026-12-20T00:00:00Z" });
  const c1 = buildContinuation({ predecessorHash: "ab".repeat(32) });
  const kept = {
    statement: s1,
    statementTx: "11".repeat(32),
    continuation: c1,
    continuationTx: "22".repeat(32),
    chainHistory: [prior],
  };
  const chain = chainForResale(kept);
  assertEquals(chain.length, 2);
  assertEquals(chain[0], prior); // history verbatim
  assertEquals(chain[1].statement, s1);
  assertEquals(chain[1].continuation, c1);
  assertEquals(chain[1].continuationTx, "22".repeat(32));

  // no continuation yet — nothing to carry, honestly empty
  assertEquals(chainForResale({ statement: s1 }), []);
  // first keeper ever: empty history, just their acquisition
  assertEquals(chainForResale({ statement: s1, continuation: c1, continuationTx: "22".repeat(32) }).length, 1);
});
