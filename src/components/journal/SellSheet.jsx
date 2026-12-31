import React, { useMemo, useState } from "react";
import { Loader2, CheckCircle2, ExternalLink } from "lucide-react";
import JournalSheet from "./JournalSheet";
import {
  NOTE_MAX,
  buildStatement,
  statementJson,
  statementHash,
  encodeStatement,
} from "@/lib/sellerStatement";
import { buildReceiptUrl } from "@/lib/receiptLink";
import { photosFromRecord } from "@/lib/evidencePhotos";
import { trailRef } from "@/lib/trailEvidence";
import { getTally, trailPhotosOf } from "@/lib/garmentTally";
import { chainForResale } from "@/lib/keptRecords";
import { computeEvidenceGrade } from "@/lib/evidenceGrade";
import EvidenceGrade from "./EvidenceGrade";
import { encodePayTerms, payoutKeypair } from "@/lib/escrowPay";
import { anchorDecision } from "@/lib/stellarDirect";
import { formatMoney, currencySymbolOf } from "@/lib/money";
import { copyTextToClipboard } from "@/lib/share";
import { vibrate } from "@/lib/haptics";

// The "Sell it" sheet on a journal garment card (docs/one-garment.md §2).
// Three numbered parts — what it's like now, your price, what a buyer sees.
// The description is hashed and anchored like the receipt itself, tied to it
// by fingerprint: that makes it undeniable, not true. The words stay plain —
// no ledger talk in here.
const money = (minor, cur) => formatMoney(minor / 100, cur, { minDigits: 0, maxDigits: 2 });
const dateText = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function SellSheet({ open, onOpenChange, decision, wears, deliveredMinor, onListed, onAsked }) {
  const cur = decision?.currency || "GBP";
  const receipt = decision?.envelope?.receipt;
  const receiptHash = decision?.envelope?.chain_of_custody?.sha256_hex || decision?.hashHex;

  const [wearsInput, setWearsInput] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [payOn, setPayOn] = useState(false);
  const [windowHours, setWindowHours] = useState("24");
  const [phase, setPhase] = useState("idle"); // idle | locking | copied | anchor-failed
  const [lockedUrl, setLockedUrl] = useState(null);

  // Re-seed the wears field each time the sheet opens.
  const [seeded, setSeeded] = useState(false);
  if (open && !seeded) {
    setSeeded(true);
    setWearsInput(wears != null ? String(wears) : "");
    setNote("");
    setPrice("");
    setPayOn(false);
    setPhase("idle");
    setLockedUrl(null);
  } else if (!open && seeded) {
    setSeeded(false);
  }

  const statedWears = useMemo(() => {
    const n = Number(wearsInput);
    return wearsInput.trim() !== "" && Number.isSafeInteger(n) && n >= 0 && n <= 10000 ? n : null;
  }, [wearsInput]);

  // The wear-photo trail rides the locked words as compact references. Each
  // photo's evidence lives in its own anchor — the statement only points.
  const trail = useMemo(() => {
    if (!open) return [];
    return trailPhotosOf(getTally(decision?.hashHex)).map((e) =>
      trailRef({ photoHash: e.sha256, txHash: e.tx, url: e.url })
    );
  }, [open, decision?.hashHex]);

  const priceMinor = useMemo(() => {
    const n = Number(price);
    return price.trim() !== "" && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
  }, [price]);

  // Closing the sheet with a price set opens the card's "Sold it" door too.
  const askedRef = React.useRef(null);
  askedRef.current = priceMinor;
  React.useEffect(() => {
    if (!open && askedRef.current != null) onAsked?.(askedRef.current);
     
  }, [open]);

  // Any edit after locking means the old link no longer speaks for these words.
  const dirty = () => { setPhase("idle"); setLockedUrl(null); };

  const finalPerWear = useMemo(() => {
    if (priceMinor == null || statedWears == null || statedWears === 0 || deliveredMinor == null) return null;
    if (priceMinor >= deliveredMinor) return "over";
    return Math.round((deliveredMinor - priceMinor) / statedWears);
  }, [priceMinor, statedWears, deliveredMinor]);

  const sealedDate = receipt?.sealed_at ? dateText(receipt.sealed_at) : null;
  const previewGrade = useMemo(() => {
    if (!receipt) return null;
    return computeEvidenceGrade({
      photos: photosFromRecord(receipt),
      receiptAnchoredAt: receipt?.sealed_at || null,
      statementLockedAt: null,
      trailPhotos: trailPhotosOf(getTally(decision?.hashHex)).map((e) => ({
        sha256: e.sha256,
        anchoredAt: e.anchoredAt,
      })),
    });
  }, [receipt, decision?.hashHex]);
  const sellerWords = [
    statedWears != null ? `Worn about ${statedWears} ${statedWears === 1 ? "time" : "times"}.` : "",
    note.trim(),
  ].filter(Boolean).join(" ");

  const canLock = phase !== "locking" && (statedWears != null || note.trim() !== "");

  const lock = async () => {
    if (!canLock) return;
    vibrate(6);
    setPhase("locking");
    try {
      const statement = buildStatement({
        receiptHash,
        wears: statedWears,
        note,
        statedAt: new Date().toISOString(),
        trail,
        // For a thing whose record came with it, the keeper chain rides
        // forward: the history received, plus this keeper's own acquisition.
        chain: decision?.kept ? chainForResale(decision.kept) : [],
      });
      const anchored = await anchorDecision({
        canonicalJson: statementJson(statement),
        pieceId: receipt?.piece?.id,
        mode: "say",
      });
      if (anchored?.recordHashHex !== (await statementHash(statement))) {
        throw new Error("anchored hash mismatch");
      }
      let url = await buildReceiptUrl(decision.envelope);
      if (payOn && priceMinor != null) {
        const kp = await payoutKeypair();
        url += `&pay=${encodePayTerms({
          currency: cur,
          amount: priceMinor / 100,
          address: kp.publicKey(),
          windowHours: Number(windowHours),
        })}`;
      }
      url += `&say=${encodeStatement(statement, anchored.hash)}`;
      const copied = await copyTextToClipboard(url);
      setLockedUrl(url);
      setPhase(copied ? "copied" : "locked");
      onListed?.();
    } catch {
      setPhase("anchor-failed");
    }
  };

  return (
    <JournalSheet open={open} onOpenChange={onOpenChange} title="Sell it">
      <div className="px-5 pb-10 pt-4">
        <h2 className="font-serif-display text-2xl text-journal-ink">Sell it</h2>

        {/* 1 · what it's like now */}
        <section className="mt-5">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-stamp">
            1 · What&apos;s it like now?
          </p>
          <label className="mt-2 flex items-center gap-2 font-grotesk text-sm text-journal-ink">
            Worn about
            <input
              type="number"
              min="0"
              max="10000"
              value={wearsInput}
              onChange={(e) => { setWearsInput(e.target.value); dirty(); }}
              className="w-20 border border-journal-ink/30 bg-journal-paper px-2 py-1.5 font-grotesk text-sm text-journal-ink"
            />
            times
          </label>
          <div className="relative mt-2">
            <textarea
              value={note}
              rows={2}
              onChange={(e) => { setNote(e.target.value.slice(0, NOTE_MAX)); dirty(); }}
              placeholder="Small mark on left knee"
              className="w-full border border-journal-ink/30 bg-journal-paper px-3 py-2 font-grotesk text-sm text-journal-ink placeholder:text-journal-ink-soft/60"
            />
            {NOTE_MAX - note.length <= 40 && (
              <span className="absolute bottom-2 right-2 font-plexmono text-[10px] text-journal-ink-soft/70">
                {NOTE_MAX - note.length}
              </span>
            )}
          </div>
        </section>

        {/* 2 · your price */}
        <section className="mt-6">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-stamp">
            2 · Your price
          </p>
          <label className="mt-2 flex items-center gap-2 font-grotesk text-sm text-journal-ink">
            {currencySymbolOf(cur)}
            <input
              type="number"
              min="0"
              step="0.5"
              value={price}
              onChange={(e) => { setPrice(e.target.value); dirty(); }}
              placeholder="optional"
              className="w-28 border border-journal-ink/30 bg-journal-paper px-2 py-1.5 font-grotesk text-sm text-journal-ink"
            />
          </label>
          {finalPerWear != null && finalPerWear !== "over" && (
            <p className="mt-1.5 font-grotesk text-[13px] text-journal-ink-soft">
              At {money(priceMinor, cur)}, it will have cost you {money(finalPerWear, cur)} a wear.
            </p>
          )}
          {finalPerWear === "over" && (
            <p className="mt-1.5 font-grotesk text-[13px] text-journal-ink-soft">
              That&apos;s more than the price you recorded.
            </p>
          )}
          <label className={`mt-2 flex items-start gap-2 font-grotesk text-[13px] ${priceMinor == null ? "text-journal-ink-soft/60" : "text-journal-ink"}`}>
            <input
              type="checkbox"
              checked={payOn}
              disabled={priceMinor == null}
              onChange={(e) => { setPayOn(e.target.checked); dirty(); }}
              className="mt-0.5"
            />
            Let them pay through the link (test money only)
          </label>
          {payOn && priceMinor != null && (
            <div className="mt-2 border border-journal-ink/15 bg-journal-card/50 px-3 py-2">
              <select
                value={windowHours}
                onChange={(e) => { setWindowHours(e.target.value); dirty(); }}
                className="border border-journal-ink/30 bg-journal-paper px-1.5 py-1 font-grotesk text-[13px] text-journal-ink"
              >
                <option value="24">24 hours</option>
                <option value="168">7 days</option>
                <option value="0.25">15 minutes — demo</option>
              </select>
              <p className="mt-1.5 font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
                They can take the money back until then, even if the item has arrived.
              </p>
            </div>
          )}
        </section>

        {/* 3 · what a buyer sees */}
        <section className="mt-6">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-stamp">
            3 · What a buyer sees
          </p>
          <div className="mt-2 space-y-2 border border-journal-rule bg-journal-paper p-3">
            <p className="font-grotesk text-[13px] text-journal-ink">
              <span className="text-journal-materials">✓</span>{" "}
              <span className="font-medium">Checked:</span>{" "}
              {sealedDate ? `Recorded ${sealedDate}.` : "Recorded."}
              {deliveredMinor != null && ` ${money(deliveredMinor, cur)} delivered.`}
            </p>
            <p className="border-t border-dashed border-journal-rule pt-2 font-grotesk text-[13px] text-journal-ink-soft">
              <span className="font-medium text-journal-ink">Seller says:</span>{" "}
              {sellerWords || "Worn about — times."}
            </p>
            {previewGrade && (
              <div className="border-t border-dashed border-journal-rule pt-2">
                <EvidenceGrade
                  compact
                  grade={previewGrade.grade}
                  facts={previewGrade.facts}
                  copy={previewGrade.copy}
                  neverMeans={previewGrade.neverMeans}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={async () => {
              // Once a link exists it speaks for these exact words — tapping
              // again re-copies it; only an edit (dirty) anchors afresh.
              if (lockedUrl) {
                if (await copyTextToClipboard(lockedUrl)) setPhase("copied");
                return;
              }
              lock();
            }}
            disabled={!canLock}
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] bg-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] transition hover:-translate-y-px disabled:opacity-50"
          >
            {phase === "locking" && <Loader2 size={14} className="animate-spin" />}
            {phase === "copied" && <CheckCircle2 size={14} />}
            {phase === "locking" ? "Locking…" : phase === "copied" ? "Copied. Send it to your buyer." : lockedUrl ? "Copy the link" : "Lock this and copy the link"}
          </button>
          {phase === "anchor-failed" && (
            <p className="mt-2 font-grotesk text-sm text-journal-stamp">
              Couldn&apos;t lock it just now. Try again.
            </p>
          )}
          {phase === "locked" && lockedUrl && (
            <p className="mt-2 font-grotesk text-sm text-journal-ink-soft">
              The link is ready — copy it above.
            </p>
          )}
          {(phase === "locked" || phase === "copied") && lockedUrl && (
            <a href={lockedUrl} target="_blank" rel="noreferrer"
              className="mt-2 inline-flex min-h-[40px] items-center gap-1 font-grotesk text-sm text-journal-ink underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-stamp">
              Open it as a buyer <ExternalLink size={12} />
            </a>
          )}
          <p className="mt-2 font-plexmono text-[11px] leading-relaxed text-journal-ink-soft/80">
            These words can&apos;t be changed after this. You can make a new link any time.
          </p>
        </section>
      </div>
    </JournalSheet>
  );
}
