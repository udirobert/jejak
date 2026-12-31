// Evidence grades — phase 2 of docs/life-records.md.
//
// The grade answers one question honestly: HOW HARD WOULD THIS EVIDENCE BE
// TO FAKE? Faking jejak evidence means planting it in advance — anchors
// can't be backdated — so the grade measures two things: what evidence was
// committed, and over how much verified time. It never measures truth:
// a grade says nothing about whether photos show THIS item or the seller's
// words are accurate, and the display always says so next to the letter.
//
// What counts, and what doesn't:
//   - In-receipt photos (receipt, first-day) are committed inside the sealed
//     record itself — their anchor is the receipt's anchor, verified on-chain.
//   - Wear-trail photos (phase 3) count ONLY when their anchor times are
//     independently verified. Claimed dates in any user input are not
//     evidence — the seller could write any date; the ledger can't be
//     persuaded. Unverified trail entries count for nothing, by design.
//   - The seller statement is locked words, not evidence about the life —
//     it appears in the table as a fact but never lifts the grade.
//
// The letters (the public rule — visible next to every grade):
//   A — a documented life: both registration photos AND a verified photo
//       trail spanning 30+ days. Faking it means planting evidence months
//       ahead, in advance of knowing there'd be a sale.
//   B — evidence on record: both registration photos committed, or a
//       verified trail spanning 7+ days — real evidence, but the dates may
//       cover little time. The table shows the dates; read them.
//   C — mostly their word: little or no committed evidence.
//
// Until phase 3 ships there is no mechanism for a verified wear trail, so
// no record can yet reach A — and that is the honest state of the product,
// visible in the table as "photos along the way: none yet".

const DAY_MS = 86400000;

export const GRADE_COPY = {
  A: {
    label: "A documented life",
    meaning:
      "Both photos from the start, and photos kept appearing across at least a month. Faking this means planting evidence months in advance.",
  },
  B: {
    label: "Evidence on record",
    meaning:
      "Real evidence was committed — but it may cover little time. Read the dates below before relying on it.",
  },
  C: {
    label: "Mostly their word",
    meaning:
      "Little or no committed evidence. You're trusting the seller's description.",
  },
};

export const GRADE_NEVER_MEANS =
  "No grade proves the item is genuine, that photos show this item, or that anyone's words are true. It means what's here can't have been changed after the fact.";

// Pure computation — every input is already-verified fact, never claims.
//   photos:           sanitised in-receipt entries (kind, sha256, …)
//   receiptAnchoredAt: verified ledger close time of the receipt anchor (ISO|null)
//   statementLockedAt:  verified ledger close time of the statement anchor (ISO|null)
//   trailPhotos:      wear-trail entries with VERIFIED anchor times:
//                     [{ sha256, anchoredAt }] — anything unverified must be
//                     filtered out by the caller, never passed in hope.
//   now:              evaluation time (ISO) — tests pin it.
/** @param {{photos?: any[], receiptAnchoredAt?: string|null, statementLockedAt?: string|null, trailPhotos?: any[], now?: string|null}} input */
export function computeEvidenceGrade({
  photos = [],
  receiptAnchoredAt = null,
  statementLockedAt = null,
  trailPhotos = [],
  now = null,
} = {}) {
  const kinds = new Set(photos.map((p) => p.kind));
  const hasReceiptPhoto = kinds.has("receipt");
  const hasFirstdayPhoto = kinds.has("firstday");
  const registrationComplete = hasReceiptPhoto && hasFirstdayPhoto;

  // Verified time points of photo evidence. Registration photos share the
  // receipt anchor; trail photos carry their own verified times.
  const timePoints = [];
  if (receiptAnchoredAt && (hasReceiptPhoto || hasFirstdayPhoto)) {
    timePoints.push(Date.parse(receiptAnchoredAt));
  }
  for (const t of trailPhotos) {
    const ms = Date.parse(t?.anchoredAt || "");
    if (Number.isFinite(ms)) timePoints.push(ms);
  }
  timePoints.sort((a, b) => a - b);
  const spanDays =
    timePoints.length >= 2 ? Math.floor((timePoints[timePoints.length - 1] - timePoints[0]) / DAY_MS) : 0;

  const verifiedTrailCount = trailPhotos.filter((t) => Number.isFinite(Date.parse(t?.anchoredAt || ""))).length;

  let grade = "C";
  if (registrationComplete && verifiedTrailCount >= 1 && spanDays >= 30) {
    grade = "A";
  } else if (registrationComplete || (verifiedTrailCount >= 2 && spanDays >= 7)) {
    grade = "B";
  }

  // Verified record-age context: how long before the sale the record already
  // existed. Not part of the letter — part of the table, where facts belong.
  let recordDaysBeforeSale = null;
  if (receiptAnchoredAt && statementLockedAt) {
    const days = Math.floor((Date.parse(statementLockedAt) - Date.parse(receiptAnchoredAt)) / DAY_MS);
    if (days >= 0) recordDaysBeforeSale = days;
  }

  return {
    grade,
    facts: {
      hasReceiptPhoto,
      hasFirstdayPhoto,
      registrationComplete,
      verifiedTrailCount,
      spanDays,
      hasStatement: Boolean(statementLockedAt),
      statementLockedAt,
      receiptAnchoredAt,
      recordDaysBeforeSale,
    },
    copy: GRADE_COPY[grade],
    neverMeans: GRADE_NEVER_MEANS,
  };
}
