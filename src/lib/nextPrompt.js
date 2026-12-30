import { trueCost, wearComparison, wearDecision } from "./priceDesk.js";
import { LEATHER_CLEAN_MINOR, needsLeatherCare, typicalLife } from "./garmentLife.js";

// The one thing worth raising on the buy view, or null (docs/agentic.md §8).
// Pure arithmetic over the desk's own maths. Prompts carry facts and amounts;
// the component owns the wording.

const MATERIAL_SHIFT = 0.1;
// Asking for most of the price back is not a serious resale question.
const MAX_RESALE_SHARE = 0.75;
const HIRE_MAX_WEARS = 3;
const HIRE_MIN_COST_MINOR = 4000;

function outcome(scenario) {
  const cost = trueCost(scenario);
  return wearComparison({ ...scenario, adjusted: cost?.adjusted });
}

/**
 * @param {{
 *   scenario: any,
 *   piece?: any,
 *   deliveryOptions?: Array<{label: string, cost: number}>,
 *   cheaperOffer?: any,
 *   dismissed?: string[],
 * }} input
 * @returns {any}
 */
export function nextPrompt({ scenario, piece = null, deliveryOptions = [], cheaperOffer = null, dismissed = [] }) {
  const cost = trueCost(scenario);
  if (cost?.adjusted == null || cost.adjusted <= 0) return null;
  const now = wearDecision(scenario); // null unless the shopper is comparing
  const open = (id) => !dismissed.includes(id);
  const pounds = piece?.currency === "GBP";

  if (open("offer") && cheaperOffer) {
    const saving = cost.delivered - cheaperOffer.price - cheaperOffer.shipping;
    const next = now && outcome({ ...scenario, price: cheaperOffer.price, shipping: cheaperOffer.shipping });
    const flips = now && next && now.cheaper !== next.cheaper;
    if (saving > 0 && (flips || saving >= cost.adjusted * MATERIAL_SHIFT)) return { id: "offer", saving, offer: cheaperOffer };
  }

  if (open("rent") && pounds && scenario.wears <= HIRE_MAX_WEARS && cost.delivered >= HIRE_MIN_COST_MINOR && typicalLife(piece)?.hire) {
    return { id: "rent", wears: scenario.wears };
  }

  if (open("upkeep") && pounds && !scenario.upkeep && needsLeatherCare(piece) && LEATHER_CLEAN_MINOR.high >= cost.adjusted * MATERIAL_SHIFT) {
    return { id: "upkeep", ...LEATHER_CLEAN_MINOR };
  }

  if (now?.cheaper !== "alternative") return null;

  if (open("delivery")) {
    // The smallest change that is enough, not the cheapest option on the list.
    const option = deliveryOptions
      .filter((o) => o.cost < scenario.shipping)
      .sort((a, b) => b.cost - a.cost)
      .find((o) => outcome({ ...scenario, shipping: o.cost })?.cheaper !== "alternative");
    if (option) return { id: "delivery", option, saving: scenario.shipping - option.cost };
  }

  if (open("resale") && scenario.netResale === 0) {
    const needed = cost.delivered - now.ceiling;
    if (needed > 0 && needed <= scenario.price * MAX_RESALE_SHARE) return { id: "resale", needed };
  }

  return null;
}
