import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
  encodePayTerms,
  decodePayTerms,
  payTermsFromHash,
  xlmForFiat,
} from "./escrowPay.js";

const ADDR = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

Deno.test("pay terms round-trip through encode/decode", () => {
  const enc = encodePayTerms({ currency: "gbp", amount: 14, address: ADDR, windowHours: 24 });
  assertEquals(enc, `GBP:14:${ADDR}:24`);
  const dec = decodePayTerms(enc);
  assertEquals(dec?.currency, "GBP");
  assertEquals(dec?.amount, 14);
  assertEquals(dec?.address, ADDR);
  assertEquals(dec?.windowHours, 24);
});

Deno.test("pay terms reject malformed input rather than guessing", () => {
  assertThrows(() => encodePayTerms({ currency: "gbp", amount: 0, address: ADDR, windowHours: 24 }));
  assertThrows(() => encodePayTerms({ currency: "gbp", amount: 14, address: "not-an-address", windowHours: 24 }));
  assertEquals(decodePayTerms("GBP:abc:" + ADDR + ":24"), null);
  assertEquals(decodePayTerms("GBP:14:" + ADDR + ":0.1"), null); // window below 15min floor
  assertEquals(decodePayTerms("gbp:14:" + ADDR + ":24"), null);  // ccy must be uppercase in the wire format
  assertEquals(decodePayTerms("XX:14:" + ADDR + ":24"), null);   // 2-letter ccy
  assertEquals(decodePayTerms(""), null);
  assertEquals(decodePayTerms(null as unknown as string), null);
});

Deno.test("payTermsFromHash coexists with the receipt payload", () => {
  const enc = encodePayTerms({ currency: "GBP", amount: 14, address: ADDR, windowHours: 0.5 });
  const hash = `#r=H4sIAAAAAAAA-abc123&pay=${enc}`;
  const terms = payTermsFromHash(hash);
  assertEquals(terms?.amount, 14);
  assertEquals(terms?.windowHours, 0.5);
  // no pay param → null, never a throw
  assertEquals(payTermsFromHash("#r=H4sIAAAAAAAA"), null);
  assertEquals(payTermsFromHash(""), null);
});

Deno.test("xlm conversion uses the oracle ratio so scale cancels", () => {
  // Reflector testnet live values from 30 Dec: GBP 127818722375178, XLM 10995474268758
  // (both at the same scale) — £14 should come out near 162 XLM.
  const xlm = xlmForFiat(14, 127818722375178, 10995474268758);
  const expected = 14 * (127818722375178 / 10995474268758);
  assertEquals(Math.abs(xlm - expected) < 1e-9, true);
  assertEquals(Math.round(xlm), 163);
  // doubling both prices (uniform rescale) must not change the result
  const rescaled = xlmForFiat(14, 127818722375178 * 2, 10995474268758 * 2);
  assertEquals(Math.abs(rescaled - xlm) < 1e-9, true);
});

Deno.test("xlm conversion rejects non-positive inputs", () => {
  assertThrows(() => xlmForFiat(0, 1, 1));
  assertThrows(() => xlmForFiat(14, 0, 1));
  assertThrows(() => xlmForFiat(14, 1, -5));
});
