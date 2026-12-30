import { assertEquals, assertStringIncludes } from "jsr:@std/assert";
import { wearMoney, wearWord, lifeSupport, lifeEach } from "./wearCopy.js";
import { typicalLife } from "./garmentLife.js";

const trousers = typicalLife({ name: "Dungarees" });
const TOTAL = 6395; // £63.95 delivered — 91p each at the 70-wear typical life

Deno.test("wearMoney: GBP under a pound reads as pence", () => {
  assertEquals(wearMoney(91, "GBP"), "91p");
  assertEquals(wearMoney(533, "GBP"), "£5.33");
  assertEquals(wearMoney(6395, "GBP"), "£63.95");
  assertEquals(wearMoney(99, "SGD"), "S$0.99");
});

Deno.test("lifeSupport: untouched explains the default", () => {
  const s = lifeSupport({ life: trousers, wears: 70, totalMinor: TOTAL, currency: "GBP", untouched: true });
  assertEquals(s.pre, "if you wear it 70 times, about as long as trousers typically last ");
  assertEquals(s.post, ".");
});

Deno.test("lifeSupport: below life quotes the cost at typical life, not the headline", () => {
  const s = lifeSupport({ life: trousers, wears: 12, totalMinor: TOTAL, currency: "GBP" });
  assertEquals(s.lead, "At 12 wears.");
  assertEquals(s.pre, "Trousers typically last about 70 ");
  assertEquals(s.post, ", which would be 91p.");
});

Deno.test("lifeSupport: at life reads more than most", () => {
  const s = lifeSupport({ life: trousers, wears: 70, totalMinor: TOTAL, currency: "GBP" });
  assertEquals(s.lead, "At 70 wears.");
  assertEquals(s.post, ", so that's more than most.");
});

Deno.test("lifeSupport: past life says more than most", () => {
  const s = lifeSupport({ life: trousers, wears: 104, totalMinor: TOTAL, currency: "GBP" });
  assertEquals(s.lead, "At 104 wears.");
  assertEquals(s.post, ", so that's more than most.");
});

Deno.test("lifeSupport: unknown type gets the count only", () => {
  const s = lifeSupport({ life: null, wears: 12, totalMinor: TOTAL, currency: "GBP" });
  assertEquals(s, { lead: "At 12 wears." });
});

Deno.test("lifeEach: one-line fact for landing and trace, computed at life", () => {
  const s = lifeEach({ life: trousers, totalMinor: TOTAL, currency: "GBP" });
  assertEquals(s?.pre, "Trousers typically last about 70 wears ");
  assertEquals(s?.post, ": 91p each.");
  assertEquals(lifeEach({ life: null, totalMinor: TOTAL, currency: "GBP" }), null);
});

Deno.test("wearWord singular", () => {
  assertEquals(wearWord(1), "wear");
  assertEquals(wearWord(2), "wears");
});
