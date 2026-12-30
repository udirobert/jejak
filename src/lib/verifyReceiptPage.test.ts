import { assertEquals } from "jsr:@std/assert";
import { receiptBanner, receiptStory } from "./verifyReceiptPage.js";
import sample from "../../examples/sample-receipt.json" with { type: "json" };

Deno.test("all checks pass → checks-out", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "pass",
      ledger: "pass",
      signatures: [{ local: "pass", onchain: "accept" }],
    }),
    "checks-out"
  );
});

Deno.test("edited record → fails", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "fail",
      ledger: "fail",
      signatures: [{ local: "fail", onchain: "reject" }],
    }),
    "fails"
  );
});

Deno.test("ledger unreachable → incomplete", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "pass",
      ledger: "unavailable",
      signatures: [{ local: "pass", onchain: "accept" }],
    }),
    "incomplete"
  );
});

Deno.test("signature fail → fails", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "pass",
      ledger: "pass",
      signatures: [{ local: "fail", onchain: "accept" }],
    }),
    "fails"
  );
});

Deno.test("contract reject → fails", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "pass",
      ledger: "pass",
      signatures: [{ local: "pass", onchain: "reject" }],
    }),
    "fails"
  );
});

Deno.test("unsigned but anchored → checks-out", () => {
  assertEquals(
    receiptBanner({ fingerprint: "pass", ledger: "pass", signatures: [] }),
    "checks-out"
  );
});

Deno.test("contract unreachable → incomplete", () => {
  assertEquals(
    receiptBanner({
      fingerprint: "pass",
      ledger: "pass",
      signatures: [{ local: "pass", onchain: "unreachable" }],
    }),
    "incomplete"
  );
});

const pounds = (minor: number) => `£${minor % 100 ? (minor / 100).toFixed(2) : minor / 100}`;
const buy = (inputs = {}, verdict = {}, comparison: Record<string, unknown> | null = {}) => ({
  desk_mode: "buy",
  inputs: { ...sample.receipt.inputs, ...inputs },
  verdict: { ...sample.receipt.verdict, ...verdict, comparison: comparison && { ...sample.receipt.verdict.comparison, ...comparison } },
});

Deno.test("the story says what was recorded, never that it was bought or true", () => {
  assertEquals(
    receiptStory(sample.receipt, pounds),
    "Someone recorded that at £63.95 delivered, it needs 52 wears to match a £25 alternative. They expected 20.",
  );
  assertEquals(
    receiptStory(buy({ assumed_wears: 60 }, {}, { cheaper: "piece" }), pounds),
    "Someone recorded that at £63.95 delivered, it matches or beats a £25 alternative from 52 wears. They expected 60.",
  );
});

Deno.test("resale assumptions are named, and a surplus makes no per-wear claim", () => {
  assertEquals(
    receiptStory(buy({ assumed_net_resale_minor: 2000 }, { adjusted_minor: 4395 }, { break_even_wears: 36 }), pounds),
    "Someone recorded that at £63.95 delivered and £20 back on resale, it needs 36 wears to match a £25 alternative. They expected 20.",
  );
  assertEquals(
    receiptStory(buy({ assumed_net_resale_minor: 7000 }, { adjusted_minor: -605 }), pounds),
    "Someone recorded a cost of £63.95 delivered and £70 back on resale.",
  );
});

Deno.test("without an alternative the story is the cost per wear", () => {
  assertEquals(
    receiptStory(buy({ assumed_wears: 12 }, { per_wear_minor: 533 }, null), pounds),
    "Someone recorded that at £63.95 delivered, 12 wears would make it £5.33 a wear.",
  );
  assertEquals(
    receiptStory(buy({ assumed_wears: 1, assumed_upkeep_minor: 3000, assumed_net_resale_minor: 2000 }, { per_wear_minor: 7395, adjusted_minor: 7395 }, null), pounds),
    "Someone recorded that at £63.95 delivered, £30 of upkeep and £20 back on resale, 1 wear would make it £73.95 a wear.",
  );
});

Deno.test("missing or hostile fields never become a sentence about nothing", () => {
  assertEquals(receiptStory(buy({}, { delivered_minor: null }, null), pounds), "Someone recorded a price of £59, with delivery unknown.");
  assertEquals(receiptStory(buy({ assumed_wears: null }, {}, null), pounds), "Someone recorded a cost of £63.95 delivered.");
  assertEquals(receiptStory({ desk_mode: "buy", verdict: { delivered_minor: "<b>" }, inputs: {} }, pounds), null);
  assertEquals(receiptStory({ desk_mode: "other" }, pounds), null);
  assertEquals(receiptStory(null, pounds), null);
});

Deno.test("resell and stock name a loss as a loss", () => {
  assertEquals(
    receiptStory({ desk_mode: "resell", inputs: { assumed_sale_price_minor: 3456 }, verdict: { contribution_minor: -2574 } }, pounds),
    "Someone recorded that selling it for £34.56 would lose £25.74.",
  );
  assertEquals(
    receiptStory({ desk_mode: "stock", inputs: { batch_units: 20 }, verdict: { contribution_minor: 1200 } }, pounds),
    "Someone recorded that each sale from a batch of 20 would clear £12.",
  );
});

import { recordSummary } from "./verifyReceiptPage.js";

Deno.test("figures show every field a person can read, and only those", () => {
  const sum = recordSummary(sample.receipt, pounds)!;
  const inputKeys = sum.inputs.map((r) => r.label);
  assertEquals(inputKeys.includes("Cost stage"), false);
  assertEquals(inputKeys.includes("Offer"), false);
  const cheaper = sum.verdict.find((r) => r.label === "Cheaper per wear");
  assertEquals(cheaper?.text, "The alternative");
});

Deno.test("unknown keys still show — no field is silently dropped", () => {
  const rec = {
    desk_mode: "buy",
    piece: { name: "X" },
    inputs: { mystery_field: "kept" },
    verdict: { unknown_minor: 500 },
  };
  const sum = recordSummary(rec, pounds)!;
  assertEquals(sum.inputs.some((r) => r.label === "mystery_field" && r.text === "kept"), true);
  assertEquals(sum.verdict.some((r) => r.label === "unknown_minor" && r.text === "£5"), true);
});
