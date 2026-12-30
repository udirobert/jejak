import { assertEquals } from "jsr:@std/assert";
import { nextPrompt } from "./nextPrompt.js";
import { shopperScenario, trueCost, wearComparison } from "./priceDesk.js";
import { featuredDungarees } from "../data/featuredDungarees.js";

const alone = shopperScenario(featuredDungarees, null);
const versus = { ...alone, wears: 20, alternativeCost: 2500, alternativeWears: 20 };
const ask = (scenario: Record<string, unknown>, rest: Record<string, unknown> = {}) =>
  nextPrompt({ scenario, piece: featuredDungarees, deliveryOptions: featuredDungarees.deliveryOptions, ...rest });

Deno.test("the shopper starts with a typical life and no invented rival", () => {
  assertEquals([alone.wears, alone.alternativeCost, alone.alternativeWears], [70, null, null]);
  assertEquals(shopperScenario({ price: 3000, name: "Mystery" }, null).wears, 20);
  assertEquals(trueCost(alone)?.perWear, 91);
});

Deno.test("silence is the default when nothing is being compared", () => {
  for (const wears of [1, 12, 51, 70, 200]) assertEquals(ask({ ...alone, wears }), null);
  assertEquals(ask({ ...alone, shipping: null }), null);
});

Deno.test("renting is raised for a dress worn a few times, never for dungarees or cheap things", () => {
  const dress = { name: "Midi dress", currency: "GBP" };
  const s = { ...alone, price: 12000, wears: 1 };
  assertEquals(ask(s, { piece: dress }), { id: "rent", wears: 1 });
  assertEquals(ask({ ...s, wears: 3 }, { piece: dress })?.id, "rent");
  assertEquals(ask({ ...s, wears: 4 }, { piece: dress }), null);
  assertEquals(ask({ ...s, price: 2000 }, { piece: dress }), null);
  assertEquals(ask(s, { piece: { ...dress, currency: "SGD" } }), null);
  assertEquals(ask(s, { piece: dress, dismissed: ["rent"] }), null);
});

Deno.test("upkeep is raised for leather until it is answered, and counts towards the cost", () => {
  const jacket = { name: "Leather jacket", currency: "GBP" };
  const s = { ...alone, price: 25000, shipping: 0, wears: 100 };
  assertEquals(ask(s, { piece: jacket }), { id: "upkeep", low: 3000, high: 9000 });
  assertEquals(ask({ ...s, upkeep: 6000 }, { piece: jacket }), null);
  assertEquals(ask({ ...s, price: 150000 }, { piece: jacket }), null); // under a tenth: not worth interrupting
  assertEquals(trueCost({ ...s, upkeep: 6000 })?.perWear, 310);
});

Deno.test("comparing: the resale figure is exactly what makes it even", () => {
  assertEquals(ask(versus), { id: "resale", needed: 3895 });
  const cost = trueCost({ ...versus, netResale: 3895 });
  assertEquals(wearComparison({ ...versus, adjusted: cost?.adjusted })?.cheaper, "tie");
  assertEquals(ask({ ...versus, wears: 2 }), null); // would need most of the price back
  const kept = ask({ ...versus, upkeep: 500 }) as { needed: number };
  const withUpkeep = trueCost({ ...versus, upkeep: 500, netResale: kept.needed });
  assertEquals(wearComparison({ ...versus, adjusted: withUpkeep?.adjusted })?.cheaper, "tie");
});

Deno.test("comparing: delivery options speak at one wear count in 200", () => {
  const heard: number[] = [];
  for (let wears = 1; wears <= 200; wears++) if (ask({ ...versus, wears })?.id === "delivery") heard.push(wears);
  assertEquals(heard, [51]);
  assertEquals(ask({ ...versus, wears: 51 })?.option?.label, "Locker");
});

Deno.test("a cheaper identical offer comes first, but only when it matters", () => {
  const fleece = { ...alone, price: 3456, shipping: 1728 };
  const lower = { id: "a", price: 2273, shipping: 371 };
  assertEquals(ask(fleece, { cheaperOffer: lower })?.saving, 2540);
  assertEquals(ask(fleece, { cheaperOffer: { id: "b", price: 3450, shipping: 1728 } }), null);
});
