import React, { useMemo, useState } from "react";
import { Link2, Loader2, CheckCircle2, ExternalLink } from "lucide-react";
import AnimatedFigure from "./AnimatedFigure";
import Tally from "./Tally";
import SellSheet from "./SellSheet";
import WearPhotoTrail from "./WearPhotoTrail";
import {
  getTally,
  updateTally,
  markBought,
  markWorn,
  undoToday,
  setWearCount,
  markListed,
  markAsked,
  markSold,
  undoSold,
  wornToday,
  localDay,
} from "@/lib/garmentTally";
import { buildReceiptUrl } from "@/lib/receiptLink";
import { copyTextToClipboard } from "@/lib/share";
import { formatMoney, currencySymbolOf } from "@/lib/money";
import { wearMoney } from "@/lib/wearCopy";
import { typicalLife } from "@/lib/garmentLife";
import { vibrate, successHaptic } from "@/lib/haptics";

// The journal's garment card (docs/one-garment.md): one sealed buy decision
// becomes the thing you own — one tap a wear, the number falls, and "Sell it"
// locks the seller's words beside the record. The tally is a local diary on
// this device; jejak hasn't verified the purchase or the wears and the card
// never says otherwise.
const money = (minor, cur) => formatMoney(minor / 100, cur, { minDigits: 0, maxDigits: 2 });
const wearEach = (minor, cur) => wearMoney(Math.round(minor), cur);

function inputs(rec) {
  const i = rec?.inputs || {};
  const v = rec?.verdict || {};
  // Money comes from the sealed verdict only: a null delivered (postage was
  // never entered) means the card shows no figures at all — the card must not
  // state a delivered price the record never checked.
  const delivered = Number.isSafeInteger(v.delivered_minor) ? v.delivered_minor : null;
  const adjusted = Number.isSafeInteger(v.adjusted_minor) ? v.adjusted_minor : null;
  const expected = Number.isSafeInteger(i.assumed_wears) && i.assumed_wears > 0 ? i.assumed_wears : null;
  return { delivered, adjusted, expected };
}

export default function GarmentCard({ decision }) {
  const rec = decision.envelope?.receipt;
  const cur = rec?.piece?.currency || decision.currency || "GBP";
  const name = decision.pieceName || rec?.piece?.name || "Unnamed piece";
  const { delivered, adjusted, expected } = useMemo(() => inputs(rec), [rec]);
  const life = useMemo(() => typicalLife({ name: rec?.piece?.name || name }), [rec, name]);

  const [tally, setTally] = useState(() => getTally(decision.hashHex));
  const [copyState, setCopyState] = useState("idle"); // idle|working|copied|failed
  const [sellOpen, setSellOpen] = useState(false);
  const [setCount, setSetCount] = useState(false);
  const [countDraft, setCountDraft] = useState("");
  const [soldAsk, setSoldAsk] = useState(false);
  const [soldDraft, setSoldDraft] = useState("");
  const [celebrated, setCelebrated] = useState(false);
  const today = localDay();

  const save = (next) => { setTally(next); };

  const buy = () => save(markBought(decision.hashHex, new Date().toISOString()));
  const wear = () => {
    save(updateTally(decision.hashHex, (t) => markWorn(t, today)));
    vibrate(6);
  };
  const undo = () => save(updateTally(decision.hashHex, (t) => undoToday(t, today)));
  const commitCount = () => {
    const n = Number(countDraft);
    if (countDraft.trim() !== "" && Number.isSafeInteger(n)) {
      save(updateTally(decision.hashHex, (t) => setWearCount(t, n)));
      if (n > 0) successHaptic();
    }
    setSetCount(false);
  };
  const listed = () => save(updateTally(decision.hashHex, (t) => markListed(t, new Date().toISOString())));
  const sellFor = () => {
    const minor = Math.round(Number(soldDraft) * 100);
    if (soldDraft.trim() !== "" && Number.isFinite(minor) && minor >= 0) {
      save(updateTally(decision.hashHex, (t) => markSold(t, minor)));
      successHaptic();
    }
    setSoldAsk(false);
    setSoldDraft("");
  };

  const share = async () => {
    if (copyState === "working") return;
    vibrate(6);
    setCopyState("working");
    try {
      const url = await buildReceiptUrl(decision.envelope);
      setCopyState((await copyTextToClipboard(url)) ? "copied" : "failed");
    } catch {
      setCopyState("failed");
    }
    setTimeout(() => setCopyState("idle"), 4000);
  };

  const wears = tally?.wears ?? 0;
  const owned = tally != null;
  const sold = owned && tally.soldFor != null;
  const perWear = delivered != null && wears > 0 ? delivered / wears : null;
  const finalPerWear = sold && wears > 0 && delivered != null
    ? Math.max(0, (delivered - tally.soldFor) / wears)
    : null;

  // One milestone line at most — the later one wins.
  const milestone = !sold && owned && life && wears >= life.wears
    ? "worn-well"
    : !sold && owned && expected != null && wears >= expected
      ? "expected"
      : null;

  return (
    <li className="border-t border-dotted border-journal-rule pt-3">
      <p className="font-medium text-journal-ink">{name}</p>
      {decision.kept && (
        <p className="mt-0.5 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-materials">
          its record came with it — continued into your keeping
        </p>
      )}

      {!owned && (
        <>
          {expected != null && (
            <p className="mt-0.5 font-grotesk text-[13px] text-journal-ink-soft">
              You expected {expected} {expected === 1 ? "wear" : "wears"}
              {adjusted != null && `, ${wearEach(adjusted / expected, cur)} each`}.
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <button type="button" onClick={buy}
              className="inline-flex min-h-[40px] items-center rounded-[2px] bg-journal-ink px-3.5 py-1.5 font-grotesk text-sm font-medium text-journal-paper shadow-[2px_2px_0_0_var(--j-stamp)] transition hover:-translate-y-px">
              I bought it
            </button>
            <button type="button" onClick={share} disabled={copyState === "working"}
              className="inline-flex min-h-[36px] items-center gap-1 font-grotesk text-[13px] text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp disabled:opacity-50">
              {copyState === "working" ? <Loader2 size={12} className="animate-spin" /> : copyState === "copied" ? <CheckCircle2 size={12} /> : <Link2 size={12} />}
              {copyState === "copied" ? "Link copied" : copyState === "failed" ? "Copy failed" : "Share the record"}
            </button>
            {decision.explorerUrl && (
              <a href={decision.explorerUrl} target="_blank" rel="noreferrer"
                className="inline-flex min-h-[36px] items-center gap-0.5 font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink">
                record <ExternalLink size={11} />
              </a>
            )}
          </div>
        </>
      )}

      {owned && !sold && (
        <>
          <p className="mt-1 font-serif-display text-2xl text-journal-ink">
            {perWear != null ? (
              <><AnimatedFigure value={perWear} format={(v) => wearEach(v, cur)} /> a wear</>
            ) : delivered != null ? (
              money(delivered, cur)
            ) : null}
          </p>
          <p className="font-grotesk text-[13px] text-journal-ink-soft">
            {wears === 0
              ? (delivered != null ? "Not worn yet." : "Not worn yet.")
              : `Worn ${wears} ${wears === 1 ? "time" : "times"}.`}
            {expected != null && ` You expected ${expected}.`}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <Tally wears={wears} />
            {milestone === "expected" && (
              <span className="font-grotesk text-[12px] italic text-journal-ink-soft">That&apos;s what you expected.</span>
            )}
            {milestone === "worn-well" && (
              <span className="inline-block -rotate-3 border-[1.5px] border-journal-materials px-1.5 py-0.5 font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-materials">
                Worn well
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {wornToday(tally, today) ? (
              <span className="inline-flex min-h-[40px] items-center gap-2 font-grotesk text-sm text-journal-materials">
                <CheckCircle2 size={14} /> Worn today
                <button type="button" onClick={undo}
                  className="inline-flex min-h-[44px] items-center font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-stamp">
                  Undo
                </button>
              </span>
            ) : (
              <button type="button" onClick={wear}
                className="inline-flex min-h-[40px] items-center rounded-[2px] bg-journal-ink px-3.5 py-1.5 font-grotesk text-sm font-medium text-journal-paper shadow-[2px_2px_0_0_var(--j-stamp)] transition hover:-translate-y-px">
                Wore it today
              </button>
            )}
            {!setCount ? (
              <button type="button" onClick={() => { setSetCount(true); setCountDraft(String(wears)); }}
                className="inline-flex min-h-[44px] items-center font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink">
                Worn it before? Set the number
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <input type="number" min="0" max="10000" value={countDraft} autoFocus
                  onChange={(e) => setCountDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") commitCount(); if (e.key === "Escape") setSetCount(false); }}
                  className="w-20 border border-journal-ink/30 bg-journal-paper px-2 py-1 font-grotesk text-[13px] text-journal-ink" />
                <button type="button" onClick={commitCount}
                  className="inline-flex min-h-[44px] items-center font-grotesk text-[13px] font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4">Set</button>
              </span>
            )}
            <button type="button" onClick={() => setSellOpen(true)}
              className="inline-flex min-h-[40px] items-center rounded-[2px] border border-journal-ink bg-journal-paper px-3.5 py-1.5 font-grotesk text-sm font-medium text-journal-ink shadow-[2px_2px_0_0_var(--j-rule)] transition hover:-translate-y-px">
              Sell it
            </button>
            {(tally.listedAt || tally.askedMinor != null) && !soldAsk && (
              <button type="button" onClick={() => setSoldAsk(true)}
                className="inline-flex min-h-[44px] items-center font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-stamp">
                Sold it
              </button>
            )}
            {soldAsk && (
              <span className="inline-flex items-center gap-1.5 font-grotesk text-[13px] text-journal-ink">
                For how much? {currencySymbolOf(cur)}
                <input type="number" min="0" step="0.5" value={soldDraft} autoFocus
                  onChange={(e) => setSoldDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") sellFor(); if (e.key === "Escape") setSoldAsk(false); }}
                  className="w-20 border border-journal-ink/30 bg-journal-paper px-2 py-1 text-[13px]" />
                <button type="button" onClick={sellFor}
                  className="inline-flex min-h-[44px] items-center font-grotesk text-[13px] font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4">Done</button>
              </span>
            )}
          </div>
          <WearPhotoTrail decision={decision} tally={tally} onTally={save} />
        </>
      )}

      {sold && (
        <>
          <p className="mt-1 font-serif-display text-2xl text-journal-ink">
            {finalPerWear != null ? <>{wearEach(finalPerWear, cur)} a wear, all in.</> : "Sold."}
          </p>
          <p className="font-grotesk text-[13px] text-journal-ink-soft">
            Sold for {money(tally.soldFor, cur)}.
            <button type="button" onClick={() => save(updateTally(decision.hashHex, undoSold))}
              className="ml-2 inline-flex min-h-[44px] items-center font-grotesk text-[13px] underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-stamp">
              Undo
            </button>
          </p>
        </>
      )}

      <SellSheet
        open={sellOpen}
        onOpenChange={setSellOpen}
        decision={decision}
        wears={wears}
        deliveredMinor={delivered}
        onListed={listed}
        onAsked={(minor) => save(updateTally(decision.hashHex, (t) => markAsked(t, minor)))}
      />
    </li>
  );
}
