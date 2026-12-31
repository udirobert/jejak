// The "I wore it" tally on the journal's garment cards. Pure functions for
// the shape, then a thin localStorage wrapper keyed by the decision record's
// fingerprint — the record stays the record; this is just the wear diary
// beside it, on this device only. Nothing here is verified or shared.

export const GARMENTS_KEY = "jejak:garments:v1";
export const WEARS_MAX = 10000;

/** "YYYY-MM-DD" in local time. */
export function localDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** @returns {{boughtAt: string, wears: number, lastWorn: string | null, trailPhotos: any[]}} */
export function blankTally(boughtAt) {
  return { boughtAt, wears: 0, lastWorn: null, trailPhotos: [] };
}

const clampWears = (n) =>
  Number.isSafeInteger(n) && n >= 0 ? Math.min(n, WEARS_MAX) : null;

/** One wear, once per local day — a second tap the same day changes nothing. */
export function markWorn(tally, day) {
  if (!tally || tally.lastWorn === day || tally.soldFor != null) return tally;
  return { ...tally, wears: tally.wears + 1, lastWorn: day };
}

/** Undo only ever removes today's mark — yesterday's count is yours to edit. */
export function undoToday(tally, day) {
  if (!tally || tally.lastWorn !== day) return tally;
  return { ...tally, wears: Math.max(0, tally.wears - 1), lastWorn: null };
}

export function wornToday(tally, day) {
  return tally?.lastWorn === day;
}

/** "Worn it before?" — set the count directly. */
export function setWearCount(tally, n) {
  const wears = clampWears(n);
  return wears == null || !tally ? tally : { ...tally, wears };
}

/** Note that at least one buyer link was locked — gates the "Sold it" door. */
export function markListed(tally, listedAt) {
  return tally && !tally.listedAt ? { ...tally, listedAt } : tally;
}

/** A price was set on the sell sheet — also opens the "Sold it" door. */
export function markAsked(tally, askedMinor) {
  return Number.isSafeInteger(askedMinor) && askedMinor >= 0 && tally
    ? { ...tally, askedMinor }
    : tally;
}

export function markSold(tally, soldForMinor) {
  return Number.isSafeInteger(soldForMinor) && soldForMinor >= 0 && tally
    ? { ...tally, soldFor: soldForMinor }
    : tally;
}

export function undoSold(tally) {
  if (!tally || tally.soldFor == null) return tally;
  const { soldFor, ...rest } = tally;
  return rest;
}

// ── the photo trail ────────────────────────────────────────────────────────
// Each entry records one wear photo's own anchor: the photo's content hash,
// the convenience copy URL, and the transaction that locked it to this
// item's receipt. The chain of custody lives in the anchored record, not
// here — this diary copy is only how the seller's device remembers what to
// put in the statement at sale time. If this copy is lost the anchors are
// unharmed; if it is edited the anchors contradict it.
//
//   { sha256, url, tx, ledger, anchoredAt }
//
// anchoredAt is the ledger close time as seen when the anchor was written —
// on the verify page every time is re-read from the ledger, never trusted
// from here.

/** Append one anchored wear photo. Order of addition is the order kept. */
export function addTrailPhoto(tally, entry) {
  if (!tally || !entry?.sha256 || !entry?.tx) return tally;
  const trailPhotos = [...(Array.isArray(tally.trailPhotos) ? tally.trailPhotos : []), {
    sha256: entry.sha256,
    url: entry.url ?? null,
    tx: entry.tx,
    ledger: entry.ledger ?? null,
    anchoredAt: entry.anchoredAt ?? null,
  }];
  return { ...tally, trailPhotos };
}

export function trailPhotosOf(tally) {
  return Array.isArray(tally?.trailPhotos) ? tally.trailPhotos : [];
}

// ── storage ────────────────────────────────────────────────────────────────

function readAll(storage) {
  try {
    const raw = storage.getItem(GARMENTS_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

function writeAll(storage, all) {
  try {
    storage.setItem(GARMENTS_KEY, JSON.stringify(all));
  } catch {
    /* the tally is a convenience, not the record */
  }
}

const defaultStorage = () => (typeof localStorage === "undefined" ? null : localStorage);

export function getTally(recordHash, storage) {
  const st = storage ?? defaultStorage();
  if (!recordHash || !st) return null;
  const t = readAll(st)[recordHash];
  return t && typeof t === "object" ? t : null;
}

/**
 * Apply fn to one record's tally and persist. fn receives null for a record
 * that isn't bought yet; return null to leave nothing stored.
 * @returns the stored (or removed) tally
 */
export function updateTally(recordHash, fn, storage) {
  const st = storage ?? defaultStorage();
  if (!recordHash || !st) return null;
  const all = readAll(st);
  const next = fn(all[recordHash] ?? null);
  if (next == null) delete all[recordHash];
  else all[recordHash] = next;
  writeAll(st, all);
  return next;
}

/** First tap of "I bought it" — creates the tally, keeps an existing one. */
export function markBought(recordHash, boughtAt, storage) {
  return updateTally(recordHash, (t) => t ?? blankTally(boughtAt), storage);
}
