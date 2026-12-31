// Kept records — the buyer-side custody of a continued life-record.
//
// When a buyer taps "this is mine now", everything the chain needs travels
// into their keeping: the original receipt envelope, the seller statement
// they checked, whatever chain history it carried, and — once anchored —
// their own continuation. All of it sits in localStorage on their device,
// exactly like the wear tally: the anchors are the evidence; this is only
// how the device remembers what to carry forward at the next sale.
//
// The chain assembly rule at resale time is then trivial recursion:
//   chain for the new statement = history the keeper received
//                               + the entry for their own acquisition.

export const KEPT_KEY = "jejak:kept:v1";

function readAll(storage) {
  try {
    const raw = storage.getItem(KEPT_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

function writeAll(storage, all) {
  try {
    storage.setItem(KEPT_KEY, JSON.stringify(all));
  } catch {
    /* custody is a convenience; the anchors are the record */
  }
}

const defaultStorage = () => (typeof localStorage === "undefined" ? null : localStorage);

/**
 * The custody shape, keyed by the item's receipt fingerprint:
 *   envelope:        the original purchase receipt envelope, verbatim
 *   statement:       the seller statement the buyer checked, verbatim
 *   statementTx:     where that statement was locked
 *   chainHistory:    chain entries the statement itself carried (prior keepers)
 *   continuation:    the buyer's own continuation record (once anchored)
 *   continuationTx:  where it was anchored
 *   continuationPhotoUrl: convenience copy of the first-hands photo, if any
 *   keptAt:          when this device took custody (local time, diary only)
 */
export function keepRecord(receiptHash, custody, storage) {
  const st = storage ?? defaultStorage();
  if (!receiptHash || !st) return null;
  const all = readAll(st);
  all[receiptHash] = { ...custody, keptAt: custody.keptAt ?? new Date().toISOString() };
  writeAll(st, all);
  return all[receiptHash];
}

export function getKept(receiptHash, storage) {
  const st = storage ?? defaultStorage();
  if (!receiptHash || !st) return null;
  const k = readAll(st)[receiptHash];
  return k && typeof k === "object" ? k : null;
}

export function updateKept(receiptHash, fn, storage) {
  const st = storage ?? defaultStorage();
  if (!receiptHash || !st) return null;
  const all = readAll(st);
  const next = fn(all[receiptHash] ?? null);
  if (next == null) delete all[receiptHash];
  else all[receiptHash] = next;
  writeAll(st, all);
  return next;
}

/** Every kept record, for the journal. */
export function allKept(storage) {
  const st = storage ?? defaultStorage();
  if (!st) return {};
  return readAll(st);
}

/**
 * The chain entries for the next sale's statement: the history this keeper
 * received, plus the entry for their own acquisition. Both parts must be
// present — a custody without its anchored continuation carries no chain.
 */
export function chainForResale(kept) {
  if (!kept?.continuation || !kept?.continuationTx) return [];
  const history = Array.isArray(kept.chainHistory) ? kept.chainHistory : [];
  const acquisition = {
    statement: kept.statement,
    continuation: kept.continuation,
  };
  if (kept.statementTx) acquisition.statementTx = kept.statementTx;
  acquisition.continuationTx = kept.continuationTx;
  return [...history, acquisition];
}
