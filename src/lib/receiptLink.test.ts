import { assertEquals, assertThrows, assertRejects } from "jsr:@std/assert";
import {
  encodeReceiptPayload,
  decodeReceiptPayload,
  buildReceiptUrl,
  payloadFromHash,
} from "./receiptLink.js";

const envelope = {
  schema: "jejak.decision.v1",
  receipt: { piece: { name: "Original Dungarees" }, sealed_at: "2026-12-22T10:00:00Z" },
  chain_of_custody: { sha256_hex: "ab".repeat(32) },
  signatures: [{ kind: "passkey", public_key: "x".repeat(200) }],
};

Deno.test("receipt payload round-trips byte-for-byte through gzip+base64url", async () => {
  const payload = await encodeReceiptPayload(envelope);
  assertEquals(/^[A-Za-z0-9_-]+$/.test(payload), true);
  const decoded = await decodeReceiptPayload(payload);
  assertEquals(decoded, envelope);
});

Deno.test("unicode content survives the round-trip", async () => {
  const unicode = { note: "worn twice — barely used · £59 ✓" };
  const decoded = await decodeReceiptPayload(await encodeReceiptPayload(unicode));
  assertEquals(decoded, unicode);
});

Deno.test("buildReceiptUrl puts the payload in the hash fragment, not the path", async () => {
  const url = await buildReceiptUrl(envelope);
  const [base, hash] = url.split("#");
  assertEquals(base, "https://jejak.base44.app/verify");
  assertEquals(hash.startsWith("r="), true);
  // nothing about the receipt travels in the part of the URL a server sees
  assertEquals(base.includes("receipt"), false);
});

Deno.test("payloadFromHash reads r= and ignores everything else", () => {
  assertEquals(payloadFromHash("#r=abc123_-"), "abc123_-");
  assertEquals(payloadFromHash("r=abc123"), "abc123");
  assertEquals(payloadFromHash("#r=abc&x=1"), "abc");
  assertEquals(payloadFromHash("#other=abc"), null);
  assertEquals(payloadFromHash(""), null);
  assertEquals(payloadFromHash("#r="), null);
});

Deno.test("corrupt payloads reject rather than producing a false receipt", async () => {
  await assertRejects(() => decodeReceiptPayload("not-valid!!!"), Error);
  await assertRejects(() => decodeReceiptPayload("short"), Error);
  // valid base64url but not gzip
  await assertRejects(() => decodeReceiptPayload("abcdefghijklmnop"), Error);
});

Deno.test("oversized payloads reject before decompression is attempted", async () => {
  await assertRejects(() => decodeReceiptPayload("A".repeat(20001)), Error);
});
