import { trueCost, wearComparison, wearDecision } from "./priceDesk.js";

// The one thing worth raising on the buy view, or null (docs/agentic.md §8).
// Pure arithmetic over the verdict's own maths. Prompts carry facts and
// amounts; the component owns the wording.

const MATERIAL_SHIFT = 0.1;
// Asking for most of the price back is not a serious resale question.
const MAX_RESALE_SHARE = 0.75;

function outcome(scenario) {
  const cost = trueCost(scenario);
  return wearComparison({ ...scenario, adjusted: cost?.adjusted });
}

function changesAnswer(now, next) {
  if (!now || !next) return false;
  return now.cheaper !== next.cheaper || now.threshold - next.threshold >= now.threshold * MATERIAL_SHIFT;
}

/**
 * @param {{
 *   scenario: any,
 *   deliveryOptions?: Array<{label: string, cost: number}>,
 *   cheaperOffer?: any,
 *   alternativeConfirmed?: boolean,
 *   dismissed?: string[],
 * }} input
 * @returns {any}
 */
export function nextPrompt({ scenario, deliveryOptions = [], cheaperOffer = null, alternativeConfirmed = false, dismissed = [] }) {
  const cost = trueCost(scenario);
  const now = wearDecision(scenario);
  if (!now || cost.adjusted <= 0) return null;
  const open = (id) => !dismissed.includes(id);

  if (open("offer") && cheaperOffer) {
    const next = outcome({ ...scenario, price: cheaperOffer.price, shipping: cheaperOffer.shipping });
    const saving = cost.delivered - cheaperOffer.price - cheaperOffer.shipping;
    if (saving > 0 && changesAnswer(now, next)) return { id: "offer", saving, offer: cheaperOffer };
  }

  if (open("delivery") && now.cheaper === "alternative") {
    const option = deliveryOptions
      .filter((o) => o.cost < scenario.shipping)
      .sort((a, b) => b.cost - a.cost)
      .find((o) => outcome({ ...scenario, shipping: o.cost })?.cheaper !== "alternative");
    if (option) return { id: "delivery", option, saving: scenario.shipping - option.cost };
  }

  if (open("alternative") && !alternativeConfirmed) {
    return { id: "alternative", amount: scenario.alternativeCost };
  }

  if (open("resale") && now.cheaper === "alternative" && scenario.netResale === 0) {
    const needed = cost.delivered - now.ceiling;
    if (needed > 0 && needed <= scenario.price * MAX_RESALE_SHARE) return { id: "resale", needed };
  }

  return null;
}
