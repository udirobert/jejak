import { assertEquals, assertNotEquals, assertThrows } from "jsr:@std/assert";
import { buildDecisionRecord, stableStringify, sha256Hex, tamperedCopy } from "./decisionReceipt.js";
import { defaultScenario, trueCost, wearDecision } from "./priceDesk.js";

const piece = {
  name: "Original Dungarees",
  brand: "Lucy & Yak",
  id: "lucy-yak-original",
  source: "retail",
  currency: "GBP",
  price: 5900,
  checked: "17 Dec 2026",
  url: "https://lucyandyak.com/example",
};

function buyFixture() {
  const scenario = { ...defaultScenario(piece, null), shipping: 495, wears: 60, netResale: 0 };
  const cost = trueCost(scenario);
  const wear = wearDecision({ ...scenario });
  return { scenario, cost, wear };
}

Deno.test("the canonical record seals inputs, evidence basis and verdict together", () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    bench: { ask: { count: 6, median: 4500 }, sold: { count: 0, median: null } },
    evidenceKind: "snapshot",
    timestampISO: "2026-12-21T10:00:00Z",
  });
  assertEquals(record.schema_version, "jejak.decision.v1");
  assertEquals(record.inputs.item_price_minor, 5900);
  assertEquals(record.inputs.delivery_minor, 495);
  assertEquals(record.verdict?.delivered_minor, 6395);
  assertEquals(record.verdict?.comparison?.cheaper, wear?.cheaper);
  assertEquals(record.evidence.kind, "snapshot");
  assertEquals(record.evidence.price_is_observed, false);
  assertEquals(record.piece.retail_checked, "17 Dec 2026");
});

Deno.test("stableStringify is key-order independent and drops undefined", () => {
  const a = stableStringify({ b: 1, a: { d: [1, 2], c: "x" }, u: undefined });
  const b = stableStringify({ u: undefined, a: { c: "x", d: [1, 2] }, b: 1 });
  assertEquals(a, b);
  assertEquals(a, '{"a":{"c":"x","d":[1,2]},"b":1}');
});

Deno.test("sealing is deterministic: same record, same hash — one penny changes it", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const json = stableStringify(record);
  const hashA = await sha256Hex(json);
  const hashB = await sha256Hex(stableStringify(JSON.parse(json)));
  assertEquals(hashA, hashB);
  assertEquals(/^[0-9a-f]{64}$/.test(hashA), true);

  const tampered = tamperedCopy(record);
  assertEquals(tampered.inputs.item_price_minor, 5901);
  const tamperedHash = await sha256Hex(stableStringify(tampered));
  assertNotEquals(tamperedHash, hashA);
});

Deno.test("unknown delivery seals as null, never as free postage", () => {
  const scenario = { ...defaultScenario(piece, null), shipping: null };
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost: trueCost(scenario), wear: null,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  assertEquals(record.inputs.delivery_minor, null);
  assertEquals(record.verdict?.delivered_minor, null);
});

Deno.test("resell and stock modes seal their own inputs and verdicts", () => {
  const scenario = { ...defaultScenario(piece, null), price: 6395, salePrice: 3000, feePct: 10, overhead: 500 };
  const record = buildDecisionRecord({
    piece, mode: "resell", scenario,
    resell: { contribution: -4195, fee: 300, net: 2200 },
    timestampISO: "2026-12-21T10:00:00Z",
  });
  assertEquals(record.inputs, {
    acquisition_cost_minor: 6395, assumed_sale_price_minor: 3000, fee_pct: 10, overhead_minor: 500,
  });
  assertEquals(record.verdict?.contribution_minor, -4195);
  const tampered = tamperedCopy(record);
  assertEquals(tampered.inputs.acquisition_cost_minor, 6396);
});

Deno.test("a receipt cannot be built without the piece, mode, scenario or time", () => {
  assertThrows(() => buildDecisionRecord({ piece: null, mode: "buy", scenario: {}, timestampISO: "t" }));
  assertThrows(() => buildDecisionRecord({ piece, mode: "buy", scenario: null, timestampISO: "t" }));
  assertThrows(() => buildDecisionRecord({ piece, mode: "buy", scenario: {}, timestampISO: "" }));
});

Deno.test("non-finite inputs seal as null rather than corrupting the record", () => {
  const scenario = { ...defaultScenario(piece, null), price: 1.5, shipping: 495 };
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost: null, wear: null,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  assertEquals(record.inputs.item_price_minor, null);
});
