import React, { useState } from "react";
import { CheckCircle2, Link2, Loader2 } from "lucide-react";
import { buildReceiptUrl } from "@/lib/receiptLink";
import { encodePayTerms, payoutKeypair } from "@/lib/escrowPay";
import AskFields, { copyTextToClipboard } from "./AskFields";
import JournalButton from "./JournalButton";
import { vibrate } from "@/lib/haptics";

// The shelf-row lifecycle actions: a receipt sealed in December becomes a
// listing in June. Copy the checkable link again — with an asking price
// attached when this is a resale — without ever re-opening the desk.
export default function ShelfReceiptActions({ decision }) {
  const [askOpen, setAskOpen] = useState(false);
  const [askAmount, setAskAmount] = useState("");
  const [askWindow, setAskWindow] = useState("24");
  const [state, setState] = useState("idle"); // idle|working|copied|failed

  if (!decision.envelope) {
    // Sealed before the shelf kept envelopes — the proof stands but the
    // receipt body is not on this device. Honest absence, not a broken button.
    return null;
  }

  // Once the receipt says you own it, the seller desk is one door away.
  const rec = decision.envelope.receipt;
  const sellState = rec?.desk_mode === "buy" && rec.piece?.name && Number.isInteger(rec.inputs?.item_price_minor)
    ? {
        desk: "journal",
        mode: "resell",
        pieces: [{
          name: rec.piece.name, brand: rec.piece.brand || "", quantity: 1,
          price: rec.inputs.item_price_minor, shipping: rec.inputs.delivery_minor ?? null,
          currency: rec.piece.currency || decision.currency || "GBP",
          source: "journal",
        }],
      }
    : null;

  const copy = async () => {
    if (state === "working") return;
    vibrate(6);
    setState("working");
    try {
      let url = await buildReceiptUrl(decision.envelope);
      if (askOpen && Number(askAmount) > 0) {
        const kp = await payoutKeypair();
        const terms = encodePayTerms({
          currency: decision.currency || "GBP",
          amount: Number(askAmount),
          address: kp.publicKey(),
          windowHours: Number(askWindow),
        });
        url = `${url}&pay=${terms}`;
      }
      const ok = await copyTextToClipboard(url);
      setState(ok ? "copied" : "failed");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 4000);
  };

  return (
    <div className="mt-1.5 w-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={copy}
          disabled={state === "working"}
          className="inline-flex min-h-[32px] items-center gap-1 font-grotesk text-[13px] font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp disabled:opacity-50"
        >
          {state === "copied" ? <CheckCircle2 size={12} /> : state === "working" ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />}
          {state === "copied" ? "Link copied" : state === "failed" ? "Copy failed" : askOpen && Number(askAmount) > 0 ? "Copy the listing link" : "Copy the checkable link"}
        </button>
        <button
          type="button"
          onClick={() => setAskOpen((v) => !v)}
          className="font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink"
        >
          {askOpen ? "remove the asking price" : "selling it? attach a price"}
        </button>
      </div>
      {askOpen && (
        <>
          <AskFields
            currency={decision.currency || "GBP"}
            amount={askAmount}
            setAmount={setAskAmount}
            windowHours={askWindow}
            setWindowHours={setAskWindow}
          />
          {sellState && (
            <JournalButton variant="secondary" to="/market" state={sellState} className="mt-2">
              What would I clear?
            </JournalButton>
          )}
        </>
      )}
    </div>
  );
}
