// Shim for `npm:@base44/sdk@*` — bundled in place of the SDK by build.mjs so
// base44/functions/breakTheFeed/entry.ts can run verbatim on Netlify.
// createClientFromRequest returns { asServiceRole: { entities: { VerdictCache,
// VerdictEvent } } } backed by Netlify Blobs instead of Base44 entities.

import { getStore } from "@netlify/blobs";

function cacheStore() {
  return getStore({ name: "verdict-cache", consistency: "strong" });
}

function eventsStore() {
  return getStore({ name: "verdict-events", consistency: "strong" });
}

const VerdictCache = {
  // entry.ts: filter({ cache_key }, "-fetched_at", 1) — one blob per
  // cache_key, newest write wins, so the stored row is already the newest.
  async filter(criteria: Record<string, unknown>, sort?: string, limit?: number) {
    const key = String(criteria?.cache_key ?? "");
    if (!key) return [];
    const row = await cacheStore().get(key, { type: "json" }).catch(() => null);
    return row ? [row] : [];
  },
  async create(row: Record<string, unknown>) {
    const key = String(row?.cache_key ?? "");
    if (!key) return;
    // Overwrite = newest. Keep the shape entry.ts reads back.
    await cacheStore().setJSON(key, {
      cache_key: key,
      payload_json: row.payload_json,
      fetched_at: row.fetched_at,
    });
  },
};

const VerdictEvent = {
  // Keys encode the record so `netlify blobs:list verdict-events --json`
  // (and verdict-proxy/metrics.mjs) can read stats without touching values.
  async create(row: Record<string, unknown>) {
    const created = String(row?.created_at || new Date().toISOString());
    const day = created.slice(0, 10);
    const parts = [
      day,
      row?.event ?? "unknown",
      row?.visitor_id ?? "unknown",
      row?.ref || "-",
      row?.product_key ?? "unknown",
    ].map((p) => encodeURIComponent(String(p)));
    await eventsStore().set(parts.join("/"), created);
  },
};

export function createClientFromRequest(_req: Request) {
  return { asServiceRole: { entities: { VerdictCache, VerdictEvent } } };
}
