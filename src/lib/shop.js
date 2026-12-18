import { featuredDungarees as item, pairTickets } from "../data/featuredDungarees.js";
import { minor, trueCost, wearComparison } from "./priceDesk.js";

// Five dated Lucy & Yak snapshots — the only products /shop recognises.
// Everything is integer minor units (pence) and fixed to the check date;
// nothing here is fetched, and unlisted variants are never guessed.
export const pieces = [
  { id: "cotton", name: "Black cotton", detail: item.detail, price: item.price, eligible: true, url: item.url },
  ...pairTickets,
].map((p) => ({ ...p, brand: item.brand, shipping: item.shipping, checked: item.checked }));

// Match a pasted product link to a checked variant. A recognised brand path
// with a single known variant is an exact match; a bare path returns the
// candidate options for the shopper to pick; anything else is unmatched but
// still a usable manual link. Invalid/unsafe input returns null.
export function matchProduct(raw) {
  let u;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".") || u.pathname === "/") return null;
  const variant = u.searchParams.getAll("variant");
  const path = u.pathname.replace(/\/$/, "");
  const options = pieces.filter((p) => {
    const ref = new URL(p.url);
    return !u.port && u.hostname.replace(/^www\./, "") === ref.hostname && path === ref.pathname;
  });
  const exact = variant.length === 1 && options.find((p) => new URL(p.url).searchParams.get("variant") === variant[0]);
  return { url: u.href, exact: exact || null, options: variant.length === 0 ? options : [] };
}

// GBP minor units from a shopper-typed price. "0" is a real value (explicit
// free shipping); blank means unknown, which is never the same as free.
export function parseMinor(text) {
  return minor(text);
}

export function parseShipping(text) {
  const t = String(text ?? "").trim();
  if (t === "") return { value: null, known: false };
  if (/^0(?:\.00?)?$/.test(t)) return { value: 0, known: true };
  const v = minor(t);
  return v == null ? { value: null, known: false } : { value: v, known: true };
}

// Per-wear cost for a snapshot or a manually entered piece. Delivery unknown
// keeps delivered/per-wear null rather than pretending free shipping.
export function costFor(piece, wears) {
  return trueCost({ price: piece.price, shipping: piece.shipping, netResale: 0, wears });
}

// Two eligible pieces only — excluded tickets (sold out, wrong size) never
// enter the comparison.
export function comparePieces(a, aWears, b, bWears) {
  if (!a?.eligible || !b?.eligible) return null;
  const aCost = costFor(a, aWears);
  const bCost = costFor(b, bWears);
  if (!aCost?.delivered || !bCost?.delivered) return null;
  const cmp = wearComparison({ adjusted: aCost.delivered, wears: aWears, alternativeCost: bCost.delivered, alternativeWears: bWears });
  if (!cmp) return null;
  return { ...cmp, a: aCost, b: bCost };
}
