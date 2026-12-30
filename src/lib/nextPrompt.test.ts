import { assertEquals } from "jsr:@std/assert";
import { nextPrompt } from "./nextPrompt.js";
import { trueCost, wearComparison } from "./priceDesk.js";

const pair = { price: 5900, shipping: 495, netResale: 0, wears: 20, alternativeCost: 2500, alternativeWears: 20 };
const deliveryOptions = [
  { label: "Standard", cost: 495 },
  { label: "Locker", cost: 450 },
  { label: "Local pickup", cost: 395 },
];
const ask = (patch: Record<string, unknown> = {}, rest: Record<string, unknown> = {}) =>
  nextPrompt({ scenario: { ...pair, ...patch }, deliveryOptions, alternativeConfirmed: true, ...rest });

Deno.test("our example alternative is questioned first, then never again once confirmed or dismissed", () => {
  assertEquals(ask({}, { alternativeConfirmed: false })?.id, "alternative");
  assertEquals(ask({}, { alternativeConfirmed: false, dismissed: ["alternative"] })?.id, "resale");
  assertEquals(ask()?.id, "resale");
});

Deno.test("the resale figure is exactly what makes it even", () => {
  const prompt = ask();
  assertEquals(prompt, { id: "resale", needed: 3895 });
  const cost = trueCost({ ...pair, netResale: 3895 });
  assertEquals(wearComparison({ ...pair, adjusted: cost?.adjusted })?.cheaper, "tie");
});

Deno.test("delivery options speak at one wear count in 200", () => {
  const heard: number[] = [];
  for (let wears = 1; wears <= 200; wears++) if (ask({ wears })?.id === "delivery") heard.push(wears);
  assertEquals(heard, [51]);
  // The smallest change that is enough, not the cheapest option on the list.
  const prompt = ask({ wears: 51 });
  assertEquals(prompt?.option?.label, "Locker");
});

Deno.test("silence when nothing could change the answer", () => {
  assertEquals(ask({ wears: 60 }), null);
  assertEquals(ask({ wears: 2 }), null); // resale would need most of the price back
  assertEquals(ask({ shipping: null }), null);
  assertEquals(ask({ netResale: 7000 }), null);
  assertEquals(ask({}, { dismissed: ["resale"] }), null);
});

Deno.test("a cheaper identical offer comes first, but only when it matters", () => {
  const fleece = { price: 3456, shipping: 1728 };
  const lower = { id: "a", price: 2273, shipping: 371 };
  const prompt = ask(fleece, { cheaperOffer: lower, alternativeConfirmed: false, deliveryOptions: [] });
  assertEquals(prompt?.id, "offer");
  assertEquals(prompt?.saving, 2540);
  const pennies = { id: "b", price: 3450, shipping: 1728 };
  assertEquals(ask(fleece, { cheaperOffer: pennies, deliveryOptions: [] }), null);
});
