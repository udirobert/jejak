// Typical wears by garment type: EU averages used for footprint calculations
// (PEFCR A&F v3.1 representative-product study, Table 7). Not a test of any
// item, and not split by material. See docs/one-garment.md.
export const LIFE_SOURCE_URL = "https://www.goodstag.com/a-fw-pefcr-v3.1-rp-study.pdf";

export const GARMENT_TYPES = {
  tshirt: { label: "T-shirts", wears: 45 },
  shirt: { label: "shirts and blouses", wears: 40 },
  jumper: { label: "jumpers and hoodies", wears: 85 },
  coat: { label: "coats and jackets", wears: 100, hire: true },
  trousers: { label: "trousers", wears: 70 },
  dress: { label: "dresses and skirts", wears: 70, hire: true },
  shoes: { label: "closed shoes and boots", wears: 100 },
  sandals: { label: "open shoes", wears: 50 },
};

// First match wins, so compound names resolve to what the thing is:
// "shirt dress" is a dress, "denim jacket" a jacket, "dress shoes" shoes.
const RULES = [
  ["sandals", /\b(sandals?|flip[- ]?flops?|sliders|espadrilles?)\b/],
  ["shoes", /\b(shoes?|boots?|trainers?|sneakers?|loafers?|brogues?|heels)\b/],
  ["trousers", /\b(dungarees?|overalls?)\b/],
  ["coat", /\b(coats?|jackets?|blazers?|parkas?|overcoats?|raincoats?|puffers?)\b/],
  ["dress", /\b(dress|dresses|skirts?|jumpsuits?|playsuits?|gowns?)\b/],
  ["jumper", /\b(jumpers?|sweaters?|sweatshirts?|hoodies?|hoody|cardigans?|fleeces?|knitwear)\b/],
  ["tshirt", /\b(t-?shirts?|tees?|tee-?shirts?)\b/],
  ["shirt", /\b(shirts?|blouses?)\b/],
  ["trousers", /\b(jeans|trousers|chinos|joggers|leggings|shorts)\b/],
];

/** @param {any} piece */
export function garmentType(piece) {
  if (GARMENT_TYPES[piece?.garment]) return piece.garment;
  const text = [piece?.name, piece?.title].filter((t) => typeof t === "string").join(" ").toLowerCase();
  return RULES.find(([, rule]) => rule.test(text))?.[0] ?? null;
}

/** @param {any} piece */
export function typicalLife(piece) {
  const type = garmentType(piece);
  return type ? { type, ...GARMENT_TYPES[type] } : null;
}

// Professional clean, UK guide prices seen Nov-Dec 2026. GBP only.
export const LEATHER_CLEAN_MINOR = { low: 3000, high: 9000 };

/** @param {any} piece */
export function needsLeatherCare(piece) {
  const text = [piece?.name, piece?.title, piece?.detail, piece?.material]
    .filter((t) => typeof t === "string").join(" ").toLowerCase();
  if (/\b(faux|vegan|fake|imitation|pu)[ -]?(leather|suede)\b/.test(text)) return false;
  return /\b(leather|suede|nubuck|shearling)\b/.test(text);
}

// How often, over one year.
export const WEAR_RHYTHMS = [
  { id: "once", label: "Once", wears: 1 },
  { id: "monthly", label: "Monthly", wears: 12 },
  { id: "fortnightly", label: "Fortnightly", wears: 26 },
  { id: "weekly", label: "Weekly", wears: 52 },
];

/** Cost per wear in minor units, unrounded, or null. */
export function costPerWear(totalMinor, wears) {
  return Number.isSafeInteger(totalMinor) && totalMinor > 0 && Number.isSafeInteger(wears) && wears > 0
    ? totalMinor / wears : null;
}
