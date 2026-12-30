import React from "react";
import BuyerEscrows from "./BuyerEscrows";
import { EscrowCollections } from "./EscrowPanel";
import { escrowRecordsForReceipt, PAYOUT_KEY_STORAGE } from "@/lib/escrowPay";

// The journal's payment section — settlement state belongs beside the
// receipts it settles, not on a page of its own. Both halves collapse
// quietly when empty: the buyer half renders null without records, the
// seller half null without a payout key or escrows, so an empty journal
// stays clean and discovery arrives through the payment flow itself.
export default function PaymentsSection() {
  // Collapse entirely when this device has no payment life: no locked escrows
  // and no payout key. The empty journal stays clean; discovery arrives
  // through the payment flow itself.
  let quiet = true;
  try {
    quiet =
      escrowRecordsForReceipt(null).length === 0 &&
      !localStorage.getItem(PAYOUT_KEY_STORAGE);
  } catch { /* memoryless contexts render nothing */ }
  if (quiet) return null;
  return (
    <section aria-label="Your payments" className="mt-6 border border-dashed border-journal-rule bg-journal-card p-4">
      <p className="font-plexmono text-[11px] uppercase tracking-[0.16em] text-journal-stamp">Your payments</p>
      <p className="mt-1 font-grotesk text-[12px] text-journal-ink-soft">
        Escrows locked through receipts, on Stellar testnet — the answers here come from the
        ledger and this browser, not from jejak.
      </p>
      <div className="mt-3">
        <BuyerEscrows />
        <EscrowCollections />
      </div>
    </section>
  );
}
