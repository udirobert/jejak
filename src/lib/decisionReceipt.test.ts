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

import {
  base64UrlToBytes,
  buildEnvelope,
  bytesToBase64Url,
  derToP1363,
  extractCanonicalJson,
  hexToBytes,
  verifyPasskeySignature,
} from "./decisionReceipt.js";

Deno.test("envelope round-trips: extractCanonicalJson reproduces the sealed hash exactly", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const canonicalJson = stableStringify(record);
  const hashHex = await sha256Hex(canonicalJson);
  const envelope = buildEnvelope({
    canonicalJson, hashHex, txHash: "abc", ledger: 123, explorerUrl: "https://x",
  });
  // serialize and reparse like a downloaded file would
  const reparsed = JSON.parse(JSON.stringify(envelope));
  const extracted = extractCanonicalJson(reparsed);
  assertEquals(extracted, canonicalJson);
  assertEquals(await sha256Hex(extracted), hashHex);
});

Deno.test("extractCanonicalJson strips the legacy merged proof block", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const canonicalJson = stableStringify(record);
  const legacy = { ...JSON.parse(canonicalJson), stellar_testnet_proof: { tx_hash: "x" } };
  assertEquals(extractCanonicalJson(legacy), canonicalJson);
  // bare record also works
  assertEquals(extractCanonicalJson(JSON.parse(canonicalJson)), canonicalJson);
});

Deno.test("derToP1363 converts DER integers with and without sign padding", () => {
  // r and s both 32 bytes, r with leading zero padding (33 bytes in DER)
  const r = new Uint8Array(32); r[31] = 7; r[0] = 0x80; // high bit set -> DER pads
  const s = new Uint8Array(32); s[31] = 9;
  const der = new Uint8Array([
    0x30, 0x44,
    0x02, 0x21, 0x00, ...r, // 33 bytes with pad
    0x02, 0x20, ...s,       // 32 bytes
  ]);
  const out = derToP1363(der);
  assertEquals(out.length, 64);
  assertEquals(out[31], 7);
  assertEquals(out[0], 0x80);
  assertEquals(out[63], 9);
});

async function fabricatePasskeySignature(receiptHashHex: string, { wrongChallenge = false } = {}) {
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"],
  );
  const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey));
  const challengeBytes = wrongChallenge
    ? crypto.getRandomValues(new Uint8Array(32))
    : hexToBytes(receiptHashHex);
  const clientDataJSON = new TextEncoder().encode(JSON.stringify({
    type: "webauthn.get",
    challenge: bytesToBase64Url(challengeBytes),
    origin: "https://jejak.base44.app",
  }));
  const authenticatorData = crypto.getRandomValues(new Uint8Array(37));
  const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientDataJSON));
  const signedBytes = new Uint8Array(authenticatorData.length + clientHash.length);
  signedBytes.set(authenticatorData, 0);
  signedBytes.set(clientHash, authenticatorData.length);
  // sign in P1363 then convert to DER-ish (Deno webcrypto emits P1363; the
  // verify path expects DER, so produce DER from the raw parts)
  const p1363 = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, keyPair.privateKey, signedBytes,
  ));
  const toDerInt = (x: Uint8Array) => {
    let i = 0;
    while (i < x.length - 1 && x[i] === 0) i++;
    let v = x.slice(i);
    const pad = v[0] & 0x80 ? 1 : 0;
    const out = new Uint8Array(2 + v.length + pad);
    out[0] = 0x02; out[1] = v.length + pad;
    if (pad) out[2] = 0;
    out.set(v, 2 + pad);
    return out;
  };
  const rd = toDerInt(p1363.slice(0, 32));
  const sd = toDerInt(p1363.slice(32, 64));
  const der = new Uint8Array(2 + rd.length + sd.length);
  der[0] = 0x30; der[1] = rd.length + sd.length;
  der.set(rd, 2); der.set(sd, 2 + rd.length);
  return {
    companion: {
      type: "webauthn-passkey-signature-v1",
      credentialId: "test-cred",
      publicKey: bytesToBase64Url(rawKey),
      authenticatorData: bytesToBase64Url(authenticatorData),
      clientDataJSON: bytesToBase64Url(clientDataJSON),
      signature: bytesToBase64Url(der),
    },
  };
}

Deno.test("a genuine passkey signature over the receipt hash verifies", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const hashHex = await sha256Hex(stableStringify(record));
  const { companion } = await fabricatePasskeySignature(hashHex);
  const verdict = await verifyPasskeySignature({ receiptHashHex: hashHex, companion });
  assertEquals(verdict.ok, true);
});

Deno.test("a signature over a different challenge is rejected — binding is to the exact receipt", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const hashHex = await sha256Hex(stableStringify(record));
  const { companion } = await fabricatePasskeySignature(hashHex, { wrongChallenge: true });
  const verdict = await verifyPasskeySignature({ receiptHashHex: hashHex, companion });
  assertEquals(verdict.ok, false);
  assertEquals(typeof (verdict as { reason?: string }).reason, "string");
});

Deno.test("a genuine signature checked against the tampered receipt hash fails — one penny breaks the signature too", async () => {
  const { scenario, cost, wear } = buyFixture();
  const record = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-21T10:00:00Z",
  });
  const hashHex = await sha256Hex(stableStringify(record));
  const { companion } = await fabricatePasskeySignature(hashHex);
  const tamperedHash = await sha256Hex(stableStringify(tamperedCopy(record)));
  const verdict = await verifyPasskeySignature({ receiptHashHex: tamperedHash, companion });
  assertEquals(verdict.ok, false);
});

Deno.test("evidence photos seal inside the canonical record — and absent when empty", async () => {
  const { scenario, cost, wear } = buyFixture();
  const photos = [
    {
      kind: "receipt",
      sha256: "a".repeat(64),
      url: "https://files.example/copy-one.jpg",
      width: 1200,
      height: 1600,
      mime: "image/jpeg",
    },
    {
      kind: "firstday",
      sha256: "b".repeat(64),
      url: "https://files.example/copy-two.jpg",
      width: 1600,
      height: 1200,
      mime: "image/jpeg",
    },
  ];
  const withPhotos = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear, photos,
    timestampISO: "2026-12-31T10:00:00Z",
  });
  assertEquals(withPhotos.photos?.length, 2);
  assertEquals(withPhotos.photos?.[0]?.kind, "receipt");

  // Photoless receipts keep their exact v1 shape — no empty array, no key.
  const without = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear, photos: [],
    timestampISO: "2026-12-31T10:00:00Z",
  });
  assertEquals("photos" in without, false);
  const legacy = buildDecisionRecord({
    piece, mode: "buy", scenario, cost, wear,
    timestampISO: "2026-12-31T10:00:00Z",
  });
  assertEquals(stableStringify(without), stableStringify(legacy));

  // Canonicalization is deterministic with photos inside…
  const json = stableStringify(withPhotos);
  assertEquals(await sha256Hex(json), await sha256Hex(stableStringify(JSON.parse(json))));

  // …and one pixel's worth of difference — a different content hash — is a
  // different fingerprint. This is the anti-swap property in miniature.
  const swapped = JSON.parse(json);
  swapped.photos[0].sha256 = "c".repeat(64);
  assertNotEquals(await sha256Hex(stableStringify(swapped)), await sha256Hex(json));
});
