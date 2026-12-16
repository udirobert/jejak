export const FIELD_BRIEF_FACTS = {
  productName: "Organic cotton hoodie",
  category: "apparel",
  priceLabel: "£68",
  confidenceLabel: "medium confidence",
  poolUrl: "/pool/6110",
  routeStages: [
    { kind: "materials", label: "Cotton grown", country: "India", code: "IN", basis: "inferred", confidence: "medium" },
    { kind: "processing", label: "Spun and knitted", country: "Bangladesh", code: "BD", basis: "inferred", confidence: "low" },
    { kind: "assembly", label: "Cut and sewn", country: "Bangladesh", code: "BD", basis: "confirmed", confidence: "high" },
    { kind: "port", label: "Shipped through", country: "Singapore", code: "SG", basis: "strongly_inferred", confidence: "medium" },
    { kind: "retail", label: "Sold in", country: "United Kingdom", code: "GB", basis: "confirmed", confidence: "high" },
  ],
  costLines: [
    { key: "materials", label: "Materials", pct: 31, note: "Fibre, trims and dyeing inputs dominate the physical cost.", confidence: "medium" },
    { key: "labour", label: "Labour", pct: 7, note: "The people making it are a small share of the shelf price.", confidence: "low" },
    { key: "freight", label: "Freight", pct: 5, note: "Shipping matters, but it is rarely the dominant line.", confidence: "medium" },
    { key: "brand", label: "Brand", pct: 22, note: "Design, marketing and brand margin sit inside the price.", confidence: "low" },
    { key: "retail", label: "Retail", pct: 35, note: "The shop, platform and retail margin take the largest visible slice.", confidence: "medium" },
  ],
  labourActualPct: 7,
};

export const FIELD_BRIEF_FIXTURE = `root = FieldBrief(hero, route, money, challenge, evidence, handoff, "money")
hero = ScanHero("Organic cotton hoodie", "apparel", "£68", "medium confidence", "Is the labour behind this hoodie really the expensive part?", "I can trace the broad journey, but only the label-backed Bangladesh manufacture is solid enough to treat as fact.")
route = RouteStrip("The route I can defend", [{ kind: "materials", label: "Cotton grown", country: "India", code: "IN", basis: "inferred", confidence: "medium" }, { kind: "processing", label: "Spun and knitted", country: "Bangladesh", code: "BD", basis: "inferred", confidence: "low" }, { kind: "assembly", label: "Cut and sewn", country: "Bangladesh", code: "BD", basis: "confirmed", confidence: "high" }, { kind: "port", label: "Shipped through", country: "Singapore", code: "SG", basis: "strongly_inferred", confidence: "medium" }, { kind: "retail", label: "Sold in", country: "United Kingdom", code: "GB", basis: "confirmed", confidence: "high" }], "The farm and mill steps are estimates; I would need supply-chain records to prove them.")
money = MoneyReceipt("Where £68 goes", [{ key: "materials", label: "Materials", pct: 31, note: "Fibre, trims and dyeing inputs dominate the physical cost.", confidence: "medium" }, { key: "labour", label: "Labour", pct: 7, note: "The people making it are a small share of the shelf price.", confidence: "low" }, { key: "freight", label: "Freight", pct: 5, note: "Shipping matters, but it is rarely the dominant line.", confidence: "medium" }, { key: "brand", label: "Brand", pct: 22, note: "Design, marketing and brand margin sit inside the price.", confidence: "low" }, { key: "retail", label: "Retail", pct: 35, note: "The shop, platform and retail margin take the largest visible slice.", confidence: "medium" }], "Labour is small enough to hide inside the price — not small enough to ignore.", "This is a midpoint estimate, not a payroll receipt for one worker.")
challenge = GuessChallenge("What share goes to labour?", 18, 7, "Lock my guess", "The midpoint estimate is lower than most people expect, but the range is still uncertain.", @LockGuess())
evidence = EvidenceLedger("What I know, estimate and cannot prove", [{ tone: "fact", label: "Label", detail: "The manufacture claim is the only stage strengthened by visible evidence." }, { tone: "estimate", label: "Money split", detail: "The midpoint percentages are model estimates normalised to the shelf price." }, { tone: "limit", label: "Worker wage", detail: "I cannot infer an individual wage, factory or hour count from this scan alone." }, { tone: "limit", label: "Farm proof", detail: "The cotton origin is plausible, not proven by the label." }], "I am useful as a receipt-shaped hypothesis, not as a certification.")
handoff = HandoffCard("Compare the hoodie wall", "The generated brief answers this object. The pool shows how the same evidence pattern shifts across similar garments.", "Open the pool", @OpenUrl("/pool/6110"), "See the atlas", @OpenUrl("/atlas"))`;
