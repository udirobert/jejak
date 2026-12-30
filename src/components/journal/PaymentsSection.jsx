import React from "react";
import BuyerEscrows from "./BuyerEscrows";
import { EscrowCollections } from "./EscrowPanel";

// The journal's payment section — settlement state belongs beside the
// receipts it settles, not on a page of its own. Both halves collapse
// quietly when empty: the buyer half renders null without records, the
// seller half null without a payout key or escrows, so an empty journal
// stays clean and discovery arrives through the payment flow itself.
export default function PaymentsSection() {
  return (
    <section aria-label="Your payments" className="mt-6 border border-dashed border-journal-rule bg-journal-card p-4">
      <p className="font-plexmono text-[11px] uppercase tracking-[0.16em] text-journal-stamp">Your payments</p>
      <p className="mt-1 font-grotesk text-[12px] text-journal-ink-soft">
        Escrows locked through receipts, on Stellar testnet — the answers here come from the
        ledger and this browser, not from jejak.
      </p>
      <div className="mt-3">
        <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft/70">
          payments you locked
        </p>
        <BuyerEscrows />
        <EscrowCollections />
      </div>
    </section>
  );
}
