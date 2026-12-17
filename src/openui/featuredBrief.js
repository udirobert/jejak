import { fieldBriefFacts } from "../../base44/shared/fieldBrief";
import { featuredDungarees as item, featuredPaths } from "@/data/featuredDungarees";
import { hoodie } from "@/data/hoodie";

// An illustrative apparel split, not Lucy & Yak's accounts. No SKU-specific wage or factory evidence.
export const featuredProduct = {
  id: item.id,
  name: item.name,
  category: item.detail,
  confidence: "low",
  markets: { GB: { currency: item.currency, price: item.price / 100, retailer: item.brand } },
  split: Object.fromEntries(Object.entries(hoodie.split).map(([k, line]) => [k, { pct: line.pct, confidence: "low" }])),
  route: [{ stage: "Possible assembly", kind: "final_manufacture", country: "India", code: "IN", basis: "Estimated", confidence: "low" }],
  finalStop: { GB: { country: "United Kingdom", code: "GB" } },
  labourContext: "Illustrative apparel split only, not brand accounts, payroll or an individual wage. The supplier list does not verify this pair.",
};

const f = fieldBriefFacts(featuredProduct);

// The live-scan path must match these facts exactly, including the /atlas pool.
export const featuredLiveFacts = f;
export const featuredFacts = { ...f, poolUrl: featuredPaths.market };

// Static arrays serialize with unquoted identifier keys, matching the fixture style.
const serialize = (values) => JSON.stringify(values).replace(/"([A-Za-z]+)":/g, "$1:");

const notes = {
  materials: "Cloth, trims and processing.",
  labour: "Illustrative factory labour, not take-home pay.",
  freight: "Transport and duties, not home delivery.",
  brand: "Design and overhead in the example.",
  retail: "Selling costs in the example.",
};
const lines = f.costLines.map((line) => ({ ...line, note: notes[line.key] }));

export const featuredProgram = `root = FieldBrief(hero, route, money, challenge, evidence, handoff, "money")
hero = ScanHero("${f.productName}", "${f.category}", "${f.priceLabel}", "${f.confidenceLabel}", "How much can I tell from the listing?", "I can check the UK price. I cannot verify this pair's factory or wages from a product page.")
route = RouteStrip("One possible route", ${serialize(f.routeStages)}, "Lucy & Yak lists woven clothing suppliers in India. I have no label tying this pair to that country.")
money = MoneyReceipt("An illustrative apparel split", ${serialize(lines)}, "I cannot read wages from a price tag.", "I used Jejak's generic clothing example. These are not Lucy & Yak's accounts.")
challenge = GuessChallenge("What share goes to labour in this example?", 12, ${f.labourActualPct}, "Lock my guess", "This is an illustrative clothing estimate, not verified pay.", @LockGuess())
evidence = EvidenceLedger("What I can check", [{tone:"fact",label:"Brand listing",detail:"Lucy & Yak describes the fabric as 100% organic cotton."},{tone:"estimate",label:"Assembly",detail:"A supplier list suggests a possible route, not this garment's journey."},{tone:"limit",label:"Resale",detail:"I have no verified sale for this variant. I start with zero resale."}], "I cannot measure durability or labour conditions from a selling price.")
handoff = HandoffCard("How many wears?", "Take this pair to the price desk and compare it with your own alternative.", "Compare cost per wear", @OpenUrl("${featuredPaths.market}"))`;
