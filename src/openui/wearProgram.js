import { validateSheet } from "../../base44/shared/marketSheet";
import { inspectMarketProgram } from "./market";

// The focused shopper decision is always this one context — the deployed
// openuiMarket function accepts only mode/asks/sold/basket, and the host
// resolves every number. The model may only pick instruments.
export const wearContext = Object.freeze({ mode: "buy", asks: false, sold: false, basket: false });

// Exact openuiMarket response documented in docs/burn-the-chat.md, 17 Dec 2026.
export const recordedWearProgram = 'root = MarketSheet([TrueCost("wear"), EvidenceGap("listings")])';

// A program is usable only if it canonicalizes under the buy context AND
// parses clean with the market library.
export function checkedWearProgram(raw) {
  if (typeof raw !== "string") return null;
  const program = validateSheet(raw, wearContext);
  return program && !inspectMarketProgram(program).errors.length ? program : null;
}

export async function requestWearProgram(invoke) {
  const response = await invoke("openuiMarket", wearContext);
  const data = response?.data ?? response;
  const program = data?.ok === true && checkedWearProgram(data.program);
  if (!program) throw new Error("The comparison could not be verified.");
  return program;
}
