// Price desk OpenUI composition contract — shared between the Vite app and
// the openuiMarket backend function. Every value resolves in the host; the
// model only picks and orders calls, never supplies numbers.

export type Mode = "buy" | "resell" | "stock";
export type Context = { mode: Mode; asks: boolean; sold: boolean; basket: boolean };

export const choices = [
  'PriceRail("ask")',
  'PriceRail("sold")',
  'MarginTicket("resell")',
  'MarginTicket("stock")',
  'StockRun("batch")',
  'BasketMix("brands")',
  'EvidenceGap("listings")',
  'SaleTrail("history")',
  'TrueCost("wear")',
] as const;

const ASK = choices[0];
const SOLD = choices[1];
const RESELL = choices[2];
const STOCK_TICKET = choices[3];
const STOCK_RUN = choices[4];
const BASKET = choices[5];
const GAP = choices[6];
const TRAIL = choices[7];
const COST = choices[8];

export function modulesFor(c: Context): string[] {
  const ask = c.asks ? ASK : null;
  const sold = c.sold ? SOLD : null;
  const core = c.mode === "buy"
    ? [COST, ask, sold]
    : c.mode === "stock"
    ? [STOCK_TICKET, STOCK_RUN, ask, sold]
    : [RESELL, sold, ask];
  return [...new Set(
    [...core, c.basket ? BASKET : null, !ask && !sold ? GAP : null, c.sold ? TRAIL : null]
      .filter((x): x is (typeof choices)[number] => !!x),
  )];
}

export const sheet = (parts: string[]) => `root = MarketSheet([${parts.join(", ")}])`;

export function localSheet(c: Context): string {
  return sheet(modulesFor(c));
}

export function marketPrompt(c: Context): string {
  return `Write one OpenUI Lang statement for a fashion ${c.mode} decision. Output one statement starting exactly with root = MarketSheet([ and ending with ]), the selected calls inline, no prose or markdown. Never omit the root = assignment. Pick and order only the useful calls from: ${modulesFor(c).join(", ")}. Each at most once. Lead with TrueCost for buying, the margin ticket when reselling or stocking, otherwise a basket or missing evidence. Include the stock run for stock. Include at least one rail if available. Include the basket when available. Include sale history for a resale decision if available. Put the most relevant evidence near the top. All values resolve in the host; never add arguments or numbers.`;
}

// Strip whitespace that sits outside double-quoted string literals.
function collapse(source: string): string {
  let out = "";
  let inString = false;
  for (const ch of source) {
    if (ch === '"') inString = !inString;
    if (inString || !/\s/.test(ch)) out += ch;
  }
  return out;
}

// Validate a model-written program against the strict allowlist and the
// ordering rules for this context. Returns the canonical sheet or null.
export function validateSheet(program: string, c: Context): string | null {
  const compact = collapse(String(program ?? ""));
  // Models often drop the `root =` assignment; a bare root expression is
  // canonicalized, never repaired in any other way.
  const match = /^(?:root=)?MarketSheet\(\[(.*)\]\)$/.exec(compact);
  if (!match) return null;
  const body = match[1];
  const parts = body.length ? body.split(",") : [];
  if (!parts.length) return null;
  const allowed: Set<string> = new Set(modulesFor(c));
  const seen = new Set<string>();
  for (const part of parts) {
    if (!allowed.has(part) || seen.has(part)) return null;
    seen.add(part);
  }
  const rails = [ASK, SOLD].filter((r) => allowed.has(r));
  const hasRail = parts.some((p) => p === ASK || p === SOLD);
  if (c.mode === "resell" && parts[0] !== RESELL) return null;
  if (c.mode === "stock" && parts[0] !== STOCK_TICKET) return null;
  if (c.mode === "buy" && parts[0] !== COST) return null;
  if (c.mode === "stock" && !seen.has(STOCK_RUN)) return null;
  if (rails.length && !hasRail) return null;
  if (allowed.has(BASKET) && !seen.has(BASKET)) return null;
  if (!rails.length && !seen.has(GAP)) return null;
  if (c.mode === "resell" && c.sold && !seen.has(TRAIL)) return null;
  return sheet(parts);
}
