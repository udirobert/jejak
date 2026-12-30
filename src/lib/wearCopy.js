// The cost-per-wear sentences, shared by the buy desk, the landing example
// and the featured trace so the wording can't drift (docs/one-garment.md).
// "EU average" is always a link wrapped in unbreakable parens, so sentences
// come back as pre/post parts around "(…)" — the surfaces render the link.
import { formatMoney } from "./money.js";
import { costPerWear } from "./garmentLife.js";

// Pence under a pound in GBP ("91p"), normal money otherwise.
export function wearMoney(minorUnits, currency) {
  if (currency === "GBP" && minorUnits > 0 && minorUnits < 100) return `${minorUnits}p`;
  const amount = minorUnits / 100;
  return formatMoney(amount, currency, { minDigits: Number.isInteger(amount) ? 0 : 2, maxDigits: 2 });
}

export const wearWord = (n) => (n === 1 ? "wear" : "wears");
export const wearTimes = (n) => (n === 1 ? "once" : `${n} times`);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The figure at the garment's typical life — always computed from the same
// total, so a caller can't quote the wrong number next to the life sentence.
function atLifeText(totalMinor, life, currency) {
  const each = costPerWear(totalMinor, life?.wears);
  return each == null ? null : wearMoney(Math.round(each), currency);
}

// Support sentence for the buy-desk headline.
//   untouched: "if you wear it 70 times, about as long as trousers typically last (EU average)."
//   below:     "At 12 wears. Trousers typically last about 70 (EU average), which would be 91p."
//   past:      "At 104 wears. Trousers typically last about 70 (EU average), so that's more than most."
//   no life:   "At 12 wears."
/**
 * @param {{life: any, wears: number, totalMinor: number, currency: string, untouched?: boolean}} input
 * @returns {{lead?: string, pre?: string, post?: string}}
 */
export function lifeSupport({ life, wears, totalMinor, currency, untouched }) {
  if (!life) return { lead: `At ${wears} ${wearWord(wears)}.` };
  if (untouched) {
    return {
      pre: `if you wear it ${wearTimes(life.wears)}, about as long as ${life.label} typically last `,
      post: `.`,
    };
  }
  const past = wears >= life.wears;
  const each = atLifeText(totalMinor, life, currency);
  return {
    lead: `At ${wears} ${wearWord(wears)}.`,
    pre: `${cap(life.label)} typically last about ${life.wears} `,
    post: past || each == null ? `, so that's more than most.` : `, which would be ${each}.`,
  };
}

// The single-line life fact used on the landing card and the trace lens:
//   "Trousers typically last about 70 wears (EU average): 91p each."
/** @returns {{pre: string, post: string} | null} */
export function lifeEach({ life, totalMinor, currency }) {
  const each = atLifeText(totalMinor, life, currency);
  if (!life || each == null) return null;
  return {
    pre: `${cap(life.label)} typically last about ${life.wears} ${wearWord(life.wears)} `,
    post: `: ${each} each.`,
  };
}
