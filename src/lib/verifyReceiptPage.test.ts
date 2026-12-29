import { assertEquals } from "jsr:@std/assert";
import { receiptBanner } from "./verifyReceiptPage.js";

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
