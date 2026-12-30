import { assertEquals } from "jsr:@std/assert";
import { costPerWear, garmentType, needsLeatherCare, typicalLife } from "./garmentLife.js";
import { featuredDungarees } from "../data/featuredDungarees.js";
import { marketSnapshot } from "./marketSnapshot.js";

Deno.test("compound names resolve to what the thing is", () => {
  const cases: Record<string, string | null> = {
    "Denim jacket": "coat", "Shirt dress": "dress", "Dress shoes": "shoes", "Silk shirt": "shirt",
    "Graphic T-shirt": "tshirt", "White tee": "tshirt", "Everyday Hoodie": "jumper", "Running Trainers": "shoes",
    "Leather sandals": "sandals", "501 Jeans": "trousers", "JBL Vibe Beam": null, "Committee mug": null, "": null,
  };
  for (const [name, type] of Object.entries(cases)) assertEquals(garmentType({ name }), type, name);
  assertEquals(garmentType(null), null);
});

Deno.test("the pieces on the desk get the right lifetime", () => {
  assertEquals(typicalLife(featuredDungarees)?.wears, 70);
  assertEquals(typicalLife(marketSnapshot[0])?.wears, 85);
});

Deno.test("an explicit type wins over the name", () => {
  assertEquals(typicalLife({ name: "The Classic", garment: "coat" })?.wears, 100);
  assertEquals(typicalLife({ name: "The Classic", garment: "spaceship" }), null);
});

Deno.test("leather care is raised for leather, not its imitations", () => {
  assertEquals(needsLeatherCare({ name: "Suede jacket" }), true);
  assertEquals(needsLeatherCare({ name: "Biker", detail: "100% leather" }), true);
  assertEquals(needsLeatherCare({ name: "Vegan leather skirt" }), false);
  assertEquals(needsLeatherCare(featuredDungarees), false);
});

Deno.test("the story's numbers are right", () => {
  assertEquals(Math.round(costPerWear(6395, 70)!), 91);
  assertEquals(Math.round(costPerWear(6395, 12)!), 533);
  assertEquals(Math.round(costPerWear(6395 - 3000, 12)!), 283);
  assertEquals(costPerWear(6395, 0), null);
  assertEquals(costPerWear(-5, 3), null);
});
