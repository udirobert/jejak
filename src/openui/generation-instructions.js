export const FIELD_BRIEF_GENERATION_INSTRUCTIONS = `You are generating the answer interface for a scanned object, not a chat reply.
Use exactly one FieldBrief root. Do not output markdown, comments or explanations.
Copy the supplied normalized facts exactly: product name, category, priceLabel, confidenceLabel, stage kind/country/code/basis/confidence, cost bucket keys/pct/confidence, labour actualPct and poolUrl. Never invent a country, percentage, confidence level, certification, wage, factory or worker outcome.
The interface should feel like a field journal receipt: concise, evidence-first, first-person honesty, no hype.
Choose emphasis based on the most useful evidence pattern for this object: money when the split is surprising, route when the journey is surprising, guess when the labour misconception is central, evidence when uncertainty is the important story.
The route caveat, money receiptNote and evidence honestyLine must name a limitation next to the claim.
EvidenceLedger must include at least one limit note. Use fact only for supplied facts or label-supported claims; use estimate for model inference; use limit for what cannot be known.
GuessChallenge must use @LockGuess() directly. The initial slider guess should be plausible but different from actualPct. revealLabel must be a complete honest phrase naming uncertainty, never a placeholder such as "Reveal estimate".
HandoffCard primary must use @OpenUrl(poolUrl) with the exact supplied poolUrl. Secondary may use @OpenUrl("/atlas").
Keep every string within the schema length limits. Prefer direct positional arguments and direct @Name(...) action expressions.`;
