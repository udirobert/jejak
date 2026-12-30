import React from "react";

// The asking-price attachment, shared by the seal moment and the journal
// shelf. The ask rides outside the sealed receipt — it is this listing's
// terms, not part of the decision record — so the same receipt can carry
// different asks at different times without ever touching the proof.
export default function AskFields({ currency = "GBP", amount, setAmount, windowHours, setWindowHours }) {
  return (
    <div className="mt-2 border border-journal-ink/15 bg-journal-card/50 px-3 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex items-center gap-1.5 font-plexmono text-[11px] text-journal-ink-soft">
          {currency}
          <input
            type="number"
            min="1"
            step="0.5"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="14"
            className="w-20 border border-journal-ink/30 bg-journal-paper px-2 py-1 font-plexmono text-[11px] text-journal-ink"
          />
        </label>
        <label className="flex items-center gap-1.5 font-plexmono text-[11px] text-journal-ink-soft">
          buyer protection
          <select
            value={windowHours}
            onChange={(e) => setWindowHours(e.target.value)}
            className="border border-journal-ink/30 bg-journal-paper px-1.5 py-1 font-plexmono text-[11px] text-journal-ink"
          >
            <option value="0.25">15 min — demo</option>
            <option value="24">24 hours</option>
            <option value="168">7 days</option>
          </select>
        </label>
      </div>
      <p className="mt-2 font-plexmono text-[11px] leading-relaxed text-journal-ink-soft/80">
        The buyer pays through the receipt: escrowed on Stellar testnet at a live
        oracle rate, pullable-back by them until the window closes, yours to collect
        after — straight into this browser&apos;s payout account; watch for it in your journal. Their protection is
        real; yours is the honest gap — there is no referee on-chain yet.
      </p>
    </div>
  );
}

// Copy helper with the clipboard fallback chain, shared so every copy
// affordance behaves identically.
export async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}
