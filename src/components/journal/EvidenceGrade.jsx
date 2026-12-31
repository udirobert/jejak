import React from "react";

// The evidence grade display (src/lib/evidenceGrade.js computes it).
// The letter is the summary; the table is the substance — per-record facts
// with real dates, never generic claims. The never-means row is part of the
// component, not optional copy: no grade is ever shown without it.
//
// Copy rules from docs/one-garment.md: plain words, two parts that never
// blur — checked facts versus the seller's word — and never implied
// authentication.

const dateText = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

function FactRow({ yes, children }) {
  return (
    <li className="flex items-start gap-2 font-grotesk text-[13px] leading-relaxed">
      <span className={`mt-px shrink-0 ${yes ? "text-journal-materials" : "text-journal-ink-soft/50"}`}>
        {yes ? "✓" : "–"}
      </span>
      <span className={yes ? "text-journal-ink" : "text-journal-ink-soft/70"}>{children}</span>
    </li>
  );
}

export default function EvidenceGrade({ grade, facts, copy, neverMeans, compact = false }) {
  if (!grade || !copy) return null;
  const receiptDate = dateText(facts?.receiptAnchoredAt);
  const statementDate = dateText(facts?.statementLockedAt);

  return (
    <div className="border border-journal-rule bg-journal-card/40 p-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/80">
          How much evidence
        </p>
        <p className="font-serif-display text-lg leading-none text-journal-ink">
          <span className="mr-1.5 inline-flex h-7 w-7 items-center justify-center border-2 border-journal-ink/70 align-middle font-serif-display text-base">
            {grade}
          </span>
          {copy.label}
        </p>
      </div>
      <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink">{copy.meaning}</p>

      {!compact && (
        <ul className="mt-2.5 space-y-1 border-t border-dashed border-journal-rule pt-2.5">
          <FactRow yes={facts?.hasReceiptPhoto}>
            Receipt photo from the start{facts?.hasReceiptPhoto && receiptDate ? ` — kept ${receiptDate}` : ""}
          </FactRow>
          <FactRow yes={facts?.hasFirstdayPhoto}>
            First-day photo of the thing itself
          </FactRow>
          <FactRow yes={facts?.verifiedTrailCount > 0}>
            {facts?.verifiedTrailCount > 0
              ? `${facts.verifiedTrailCount} photo${facts.verifiedTrailCount === 1 ? "" : "s"} along the way, across ${facts.spanDays} day${facts.spanDays === 1 ? "" : "s"}`
              : "Photos along the way — none yet"}
          </FactRow>
          <FactRow yes={facts?.hasStatement}>
            {facts?.hasStatement
              ? `Seller's words locked in${statementDate ? ` ${statementDate}` : ""} — their word, dated`
              : "No locked seller's words"}
          </FactRow>
          {facts?.recordDaysBeforeSale != null && (
            <li className="pt-1 font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
              The record existed{" "}
              {facts.recordDaysBeforeSale === 0
                ? "less than a day"
                : `${facts.recordDaysBeforeSale} day${facts.recordDaysBeforeSale === 1 ? "" : "s"}`}{" "}
              before the sale.
            </li>
          )}
        </ul>
      )}

      <p className="mt-2.5 border-t border-journal-rule pt-2 font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
        {neverMeans}
      </p>
    </div>
  );
}
