// Break the Feed — the Mindcase-powered verdict slice.
//
// Transport and cost ceilings live here; judgment and evidence labeling live
// in base44/shared/verdict.ts. The function is intentionally cautious:
//   - only Amazon product links / ASINs in this first slice;
//   - hot-product cache in VerdictCache (server-only RLS), TTL 24h;
//   - a stale cached snapshot is shown only on upstream failure, visibly dated;
//   - no key, quota, rate limit, empty rows or malformed rows never fabricate
//     a verdict — the client renders a labelled unavailable/insufficient state.
//   - reviewer names/URLs are never stored; events carry only an event name,
//     product key, random local visitor id and optional channel ref.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  computeVerdict,
  extractAmazonAsin,
  isAmazonInput,
  mergeAmazonReviews,
  normalizeAmazonProduct,
  normalizeGoogleShoppingProduct,
} from "../../shared/verdict.ts";

const MINDCASE_BASE = "https://api.mindcase.co/v1";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REVIEW_ROW_CAP = 50;
const AMAZON_PRODUCT_COST_USD = 0.0015;
const AMAZON_REVIEW_COST_USD = AMAZON_PRODUCT_COST_USD * REVIEW_ROW_CAP;
const GOOGLE_SHOPPING_COST_USD = 0.003;
const DEFAULT_BALANCE_FLOOR_USD = 2;
// The first verdict must land inside the 15s speed gate. Leave a 1s margin
// for function/network overhead, then return an honest still-checking state.
const COLD_LOOKUP_DEADLINE_MS = 15000;
const PENDING_TTL_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 1200;
const ALLOWED_EVENTS = new Set([
  "verdict_start",
  "verdict_complete",
  "assumption_changed",
  "verdict_shared",
  "shared_arrival",
  "shared_activation",
]);
// Fixed queries for the Gate 1 data-proof run. Keeping this allowlisted avoids
// turning the diagnostic action into an open, billable Mindcase proxy.
const GOOGLE_PROOF_QUERIES = new Set([
  "Apple AirPods Pro 3",
  "JBL Vibe Beam 2",
  "Stanley Quencher H2.0 FlowState Tumbler",
  "Dyson Airwrap",
  "PlayStation 5 Slim Console",
]);

interface MindcaseResult {
  ok: boolean;
  rows?: any[];
  code?: string;
  message?: string;
  retryable?: boolean;
  jobId?: string;
}

function clean(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error || "unknown error");
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function mindcaseError(status: number, payload: any, fallback: string): MindcaseResult {
  const error = payload?.error;
  const code = error?.code || (status === 401 ? "unauthorized" : status === 402 ? "insufficient_balance" : status === 429 ? "rate_limited" : `http_${status}`);
  return {
    ok: false,
    code,
    message: typeof error?.message === "string" ? error.message : fallback,
    retryable: error?.retryable === true || status === 429 || status >= 500,
  };
}

async function mindcaseRun(api: string, params: Record<string, unknown>, key: string): Promise<MindcaseResult> {
  const headers = {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  };
  let response: Response;
  try {
    response = await fetch(`${MINDCASE_BASE}/data/${api}/run?wait=true&wait_timeout=20`, {
      method: "POST",
      headers,
      body: JSON.stringify({ params }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    return { ok: false, code: "network_error", message: errorMessage(error), retryable: true };
  }
  let payload = await readJson(response);
  if (!response.ok) return mindcaseError(response.status, payload, "Mindcase request failed");

  if (payload?.status === "completed") {
    return { ok: true, rows: Array.isArray(payload.data) ? payload.data : [] };
  }

  if (payload?.job_id && (payload.status === "queued" || payload.status === "running")) {
    const jobId = String(payload.job_id);
    let last: any = payload;
    for (let attempt = 0; attempt < 5; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      let pollResponse: Response;
      try {
        pollResponse = await fetch(`${MINDCASE_BASE}/jobs/${encodeURIComponent(jobId)}/results`, {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(15000),
        });
      } catch (error) {
        return { ok: false, code: "network_error", message: errorMessage(error), retryable: true };
      }
      last = await readJson(pollResponse);
      if (!pollResponse.ok) return mindcaseError(pollResponse.status, last, "Mindcase job lookup failed");
      if (last?.status === "completed") {
        return { ok: true, rows: Array.isArray(last.data) ? last.data : [] };
      }
      if (["failed", "cancelled", "rejected_balance"].includes(last?.status)) {
        return {
          ok: false,
          code: last?.error_code || last?.status,
          message: last?.error || `Mindcase job ${last?.status}`,
          retryable: last?.retryable === true,
        };
      }
    }
    return { ok: false, code: "still_running", message: "Mindcase is still working on this product.", retryable: true };
  }

  if (payload?.error) return mindcaseError(response.status, payload, "Mindcase request failed");
  if (["failed", "cancelled", "rejected_balance"].includes(payload?.status)) {
    return {
      ok: false,
      code: payload?.error_code || payload?.status,
      message: payload?.error || `Mindcase job ${payload?.status}`,
      retryable: payload?.retryable === true,
    };
  }
  return { ok: false, code: "unexpected_response", message: "Mindcase returned an unexpected response." };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function jobPayloadResult(payload: any): MindcaseResult {
  if (!payload || typeof payload !== "object") {
    return { ok: false, code: "unexpected_response", message: "Mindcase returned an unexpected response." };
  }
  if (payload.status === "completed") {
    return { ok: true, rows: Array.isArray(payload.data) ? payload.data : [] };
  }
  if (payload.job_id && (payload.status === "queued" || payload.status === "running")) {
    return {
      ok: false,
      code: "still_running",
      jobId: String(payload.job_id),
      message: "Mindcase is still working on this product.",
      retryable: true,
    };
  }
  if (["failed", "cancelled", "rejected_balance"].includes(payload.status)) {
    return {
      ok: false,
      code: payload?.error_code || payload?.status,
      message: typeof payload?.error === "string" ? payload.error : `Mindcase job ${payload?.status}`,
      retryable: payload?.retryable === true,
    };
  }
  if (payload?.error) return mindcaseError(500, payload, "Mindcase request failed");
  return { ok: false, code: "unexpected_response", message: "Mindcase returned an unexpected response." };
}

async function mindcaseStart(
  api: string,
  params: Record<string, unknown>,
  key: string,
  timeoutMs: number,
): Promise<MindcaseResult> {
  const headers = {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  };
  let response: Response;
  try {
    response = await fetch(`${MINDCASE_BASE}/data/${api}/run`, {
      method: "POST",
      headers,
      body: JSON.stringify({ params }),
      signal: AbortSignal.timeout(Math.max(1000, timeoutMs)),
    });
  } catch (error) {
    return { ok: false, code: "network_error", message: errorMessage(error), retryable: true };
  }
  const payload = await readJson(response);
  if (!response.ok) return mindcaseError(response.status, payload, "Mindcase request failed");
  return jobPayloadResult(payload);
}

async function mindcasePoll(jobId: string, deadlineAt: number, key: string): Promise<MindcaseResult> {
  let wait = 600;
  while (true) {
    const remaining = deadlineAt - Date.now();
    if (remaining <= 250) break;
    await sleep(Math.min(wait, remaining - 250));
    wait = POLL_INTERVAL_MS;
    const left = deadlineAt - Date.now();
    if (left <= 250) break;
    let pollResponse: Response;
    try {
      pollResponse = await fetch(`${MINDCASE_BASE}/jobs/${encodeURIComponent(jobId)}/results`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(Math.max(250, left)),
      });
    } catch (error) {
      return { ok: false, code: "network_error", message: errorMessage(error), retryable: true };
    }
    const payload = await readJson(pollResponse);
    if (!pollResponse.ok) return mindcaseError(pollResponse.status, payload, "Mindcase job lookup failed");
    if (payload?.status === "completed") {
      return { ok: true, rows: Array.isArray(payload.data) ? payload.data : [] };
    }
    if (["failed", "cancelled", "rejected_balance"].includes(payload?.status)) {
      return {
        ok: false,
        code: payload?.error_code || payload?.status,
        message: typeof payload?.error === "string" ? payload.error : `Mindcase job ${payload?.status}`,
        retryable: payload?.retryable === true,
      };
    }
  }
  return {
    ok: false,
    code: "still_running",
    jobId,
    message: "Mindcase is still working on this product.",
    retryable: true,
  };
}

function cacheKeyFor(asin: string, input: string): { key: string; lookup: string } {
  const raw = input.trim();
  let host = "www.amazon.com";
  try {
    const parsed = new URL(raw);
    if (/(^|\.)amazon\.[a-z.]+$/i.test(parsed.hostname)) host = parsed.hostname.toLowerCase();
  } catch {
    // bare ASIN — defaults to the US marketplace, same as Mindcase.
  }
  const lookup = host === "www.amazon.com" && /^[a-z0-9]{10}$/i.test(raw)
    ? asin
    : raw;
  return { key: `amazon:${host}:${asin}`, lookup };
}

type CacheEntry =
  | { kind: "product"; product: any; fetchedAt: string; stale: boolean }
  | { kind: "pending"; jobId: string; lookup: string; fetchedAt: string; stale: boolean };

async function readCache(sr: any, cacheKey: string): Promise<CacheEntry | null> {
  try {
    const entity = sr?.entities?.VerdictCache;
    if (!entity?.filter) return null;
    const rows = await entity.filter({ cache_key: cacheKey }, "-fetched_at", 1);
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.payload_json) return null;
    const parsed = JSON.parse(row.payload_json);
    if (!parsed || typeof parsed !== "object") return null;
    const fetchedAt = String(row.fetched_at || parsed.fetchedAt || "");
    const time = Date.parse(fetchedAt);
    if (parsed.__pendingJobId) {
      const fresh = Number.isFinite(time) && Date.now() - time < PENDING_TTL_MS;
      return {
        kind: "pending",
        jobId: String(parsed.__pendingJobId),
        lookup: String(parsed.lookup || ""),
        fetchedAt,
        stale: !fresh,
      };
    }
    const fresh = Number.isFinite(time) && Date.now() - time < CACHE_TTL_MS;
    return { kind: "product", product: parsed, fetchedAt, stale: !fresh };
  } catch (error) {
    console.warn("[breakTheFeed] cache read failed:", errorMessage(error));
    return null;
  }
}

async function writeCache(sr: any, cacheKey: string, product: any): Promise<void> {
  try {
    const entity = sr?.entities?.VerdictCache;
    if (!entity?.create) return;
    await entity.create({
      cache_key: cacheKey,
      source: "amazon",
      product_url: product.url || "",
      payload_json: JSON.stringify(product),
      fetched_at: product.fetchedAt,
    });
  } catch (error) {
    // Cache is an optimization; a failed write must not hide a live verdict.
    console.warn("[breakTheFeed] cache write failed:", errorMessage(error));
  }
}

async function writePendingCache(sr: any, cacheKey: string, jobId: string, lookup: string): Promise<void> {
  const fetchedAt = new Date().toISOString();
  await writeCache(sr, cacheKey, { __pendingJobId: jobId, lookup, fetchedAt });
}

async function expirePendingCache(sr: any, cacheKey: string, jobId: string, lookup: string): Promise<void> {
  const fetchedAt = new Date(Date.now() - PENDING_TTL_MS - 1000).toISOString();
  await writeCache(sr, cacheKey, { __pendingJobId: jobId, lookup, fetchedAt });
}

function balanceFloorUsd(): number {
  const raw = Number(Deno.env.get("MINDCASE_BALANCE_FLOOR_USD"));
  return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_BALANCE_FLOOR_USD;
}

async function readBalanceUsd(key: string): Promise<number | null> {
  try {
    const response = await fetch(`${MINDCASE_BASE}/balance`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
    });
    const payload = await readJson(response);
    const remaining = Number(payload?.usd_remaining);
    return response.ok && Number.isFinite(remaining) && remaining >= 0 ? remaining : null;
  } catch {
    return null;
  }
}

// Hard spend ceiling: never start a new paid Mindcase run if it would leave the
// wallet below the floor. Resumed pending jobs are already paid for and skip this.
async function budgetCheck(key: string, costUsd: number): Promise<MindcaseResult> {
  const remaining = await readBalanceUsd(key);
  if (remaining == null) {
    return {
      ok: false,
      code: "budget_unavailable",
      message: "I can't confirm the live product data budget right now.",
      retryable: true,
    };
  }
  if (remaining - costUsd < balanceFloorUsd()) {
    return {
      ok: false,
      code: "budget_capped",
      message: "The live product data budget has reached its cap.",
      retryable: false,
    };
  }
  return { ok: true };
}

function upstreamFailureMessage(result: MindcaseResult): string {
  if (result.code === "budget_capped") return "The live product data budget has reached its cap for this contest.";
  if (result.code === "budget_unavailable") return "I can't confirm the live product data budget right now. Try again in a moment.";
  if (result.code === "insufficient_balance") return "The live product data budget is exhausted right now.";
  if (result.code === "rate_limited") return "Live product data is rate-limited right now. Try again in a minute.";
  if (result.code === "still_running") return "Mindcase is still working on this product. Try again shortly.";
  if (result.code === "unauthorized" || result.code === "missing_api_key" || result.code === "invalid_api_key" || result.code === "revoked_api_key" || result.code === "expired_api_key") {
    return "Live product data isn't connected right now.";
  }
  return "Live product data is unavailable right now.";
}

export default async function (req: Request) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    let body: any;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const action = typeof body?.action === "string" ? body.action : "";

    if (action === "track") {
      return await runTrack(req, body);
    }
    if (action === "gate1Proof") {
      return await runGate1Proof(body);
    }
    if (action !== "verdict") {
      return Response.json({ error: `unknown action: ${action || "(none)"}` }, { status: 400 });
    }

    const rawInput = clean(body?.input, 500);
    if (!rawInput) return Response.json({ error: "input is required" }, { status: 400 });
    if (!isAmazonInput(rawInput)) {
      return Response.json({
        ok: false,
        code: "unsupported_input",
        message: "This first slice only reads Amazon product links or 10-character ASINs.",
      });
    }
    const asin = extractAmazonAsin(rawInput);
    if (!asin) {
      return Response.json({
        ok: false,
        code: "unsupported_input",
        message: "I couldn't find an Amazon ASIN in that link. Paste a product page like amazon.com/dp/ASIN.",
      });
    }

    const key = Deno.env.get("MINDCASE_API_KEY");
    if (!key || !key.startsWith("mk_live_")) {
      return Response.json({
        ok: false,
        code: "evidence_unavailable",
        message: "Live product data isn't connected yet.",
        reason: "MINDCASE_API_KEY is not configured",
      });
    }

    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;
    const { key: cacheKey, lookup } = cacheKeyFor(asin, rawInput);
    // `product` returns the product row only (fast, provisional); `reviews`
    // folds the slower owner sample into the cached product row. The default
    // full path is kept for older clients and as the fallback when no staged
    // row is cached.
    const stage = body?.stage === "product" ? "product" : body?.stage === "reviews" ? "reviews" : "full";
    const startedAt = Date.now();
    const deadlineAt = startedAt + COLD_LOOKUP_DEADLINE_MS - 1000;
    const cached = await readCache(sr, cacheKey);
    if (
      cached?.kind === "product" &&
      !cached.stale &&
      (stage !== "reviews" || cached.product?.reviewsPending !== true)
    ) {
      const pending = cached.product?.reviewsPending === true;
      return Response.json({
        ok: true,
        cached: true,
        stale: false,
        reviews_pending: pending,
        partial: pending,
        product: cached.product,
        fetched_at: cached.fetchedAt,
      });
    }

    if (stage === "product") {
      const productCached = cached?.kind === "product" ? cached : null;
      const pendingCached = cached?.kind === "pending" && !cached.stale ? cached : null;
      let jobId = pendingCached?.jobId || "";
      let productResult: MindcaseResult;
      if (jobId) {
        productResult = await mindcasePoll(jobId, deadlineAt, key);
      } else {
        const budget = await budgetCheck(key, AMAZON_PRODUCT_COST_USD);
        if (!budget.ok) {
          if (productCached) {
            return Response.json({
              ok: true,
              cached: true,
              stale: true,
              partial: productCached.product?.reviewsPending === true,
              product: productCached.product,
              fetched_at: productCached.fetchedAt,
              note: `${upstreamFailureMessage(budget)} Showing the cached snapshot from ${productCached.fetchedAt}.`,
            });
          }
          return Response.json({
            ok: false,
            code: budget.code === "budget_capped" ? "budget_capped" : "evidence_unavailable",
            message: upstreamFailureMessage(budget),
            upstream_code: budget.code || "unknown",
          });
        }
        const remaining = Math.max(1000, deadlineAt - Date.now());
        productResult = await mindcaseStart("amazon/products", { urls: [lookup] }, key, Math.min(remaining, 10000));
        if (!productResult.ok && productResult.code === "still_running" && productResult.jobId) {
          jobId = productResult.jobId;
          productResult = await mindcasePoll(jobId, deadlineAt, key);
        }
      }
      if (!productResult.ok && productResult.code === "still_running" && jobId) {
        if (!pendingCached) await writePendingCache(sr, cacheKey, jobId, lookup);
        return Response.json({
          ok: true,
          cached: false,
          stale: false,
          stage: "product",
          still_checking: true,
          reviews_pending: true,
          partial: true,
          fetched_at: new Date().toISOString(),
          note: "Mindcase is still working on this product. No verdict yet — I'm keeping this lookup open and checking again automatically.",
        });
      }
      if (!productResult.ok && pendingCached && ["failed", "cancelled", "rejected_balance"].includes(productResult.code || "")) {
        await expirePendingCache(sr, cacheKey, pendingCached.jobId, pendingCached.lookup || lookup);
      }
      if (!productResult.ok) {
        if (productCached) {
          return Response.json({
            ok: true,
            cached: true,
            stale: true,
            partial: productCached.product?.reviewsPending === true,
            product: productCached.product,
            fetched_at: productCached.fetchedAt,
            note: `${upstreamFailureMessage(productResult)} Showing the cached snapshot from ${productCached.fetchedAt}.`,
          });
        }
        return Response.json({
          ok: false,
          code: "evidence_unavailable",
          message: upstreamFailureMessage(productResult),
          upstream_code: productResult.code || "unknown",
        });
      }
      const productRows = Array.isArray(productResult.rows) ? productResult.rows : [];
      if (!productRows.length) {
        return Response.json({
          ok: false,
          code: "not_found",
          message: "I couldn't find that product on Amazon. Check the link and try another.",
        });
      }
      const fetchedAt = new Date().toISOString();
      const product = normalizeAmazonProduct(productRows[0], [], fetchedAt);
      if (!product) {
        return Response.json({
          ok: false,
          code: "not_found",
          message: "The product row came back without enough detail to read a decision.",
        });
      }
      product.reviewsPending = true;
      await writeCache(sr, cacheKey, product);
      return Response.json({
        ok: true,
        cached: false,
        stale: false,
        stage: "product",
        reviews_pending: true,
        partial: true,
        product,
        fetched_at: fetchedAt,
        note: "I have the product row; the owner review sample is still loading. This call is provisional and will firm up in a moment.",
      });
    }

    if (stage === "reviews" && cached?.kind === "product" && cached.product) {
      // Resumable like the product stage: a fresh pending marker under
      // `${cacheKey}:reviews` means a job is already running — poll it instead
      // of starting (and paying for) another. 20s budget so no request comes
      // near the platform's ~30s sync ceiling.
      const reviewsCacheKey = `${cacheKey}:reviews`;
      const reviewsDeadlineAt = Date.now() + 20_000;
      const reviewsCached = await readCache(sr, reviewsCacheKey);
      const pendingReviews = reviewsCached?.kind === "pending" && !reviewsCached.stale ? reviewsCached : null;
      let jobId = pendingReviews?.jobId || "";
      let reviewResult: MindcaseResult;
      if (jobId) {
        reviewResult = await mindcasePoll(jobId, reviewsDeadlineAt, key);
      } else {
        const budget = await budgetCheck(key, AMAZON_REVIEW_COST_USD);
        if (!budget.ok) {
          return Response.json({
            ok: true,
            cached: false,
            stale: false,
            stage: "reviews",
            partial: true,
            reviews_pending: false,
            product: cached.product,
            fetched_at: cached.fetchedAt,
            note: `${upstreamFailureMessage(budget)} Using the product rating only.`,
          });
        }
        const remaining = Math.max(1000, reviewsDeadlineAt - Date.now());
        reviewResult = await mindcaseStart("amazon/reviews", { urls: lookup, maxResults: REVIEW_ROW_CAP }, key, Math.min(remaining, 10000));
        if (!reviewResult.ok && reviewResult.code === "still_running" && reviewResult.jobId) {
          jobId = reviewResult.jobId;
          reviewResult = await mindcasePoll(jobId, reviewsDeadlineAt, key);
        }
      }
      if (!reviewResult.ok && reviewResult.code === "still_running" && jobId) {
        if (!pendingReviews) await writePendingCache(sr, reviewsCacheKey, jobId, lookup);
        return Response.json({
          ok: true,
          cached: false,
          stale: false,
          stage: "reviews",
          still_checking: true,
          reviews_pending: true,
          partial: true,
          product: cached.product,
          fetched_at: cached.fetchedAt,
        });
      }
      if (!reviewResult.ok) {
        if (pendingReviews) await expirePendingCache(sr, reviewsCacheKey, pendingReviews.jobId, pendingReviews.lookup || lookup);
        return Response.json({
          ok: true,
          cached: false,
          stale: false,
          stage: "reviews",
          partial: true,
          reviews_pending: false,
          product: cached.product,
          fetched_at: cached.fetchedAt,
          note: "The owner review sample didn't load, so this call uses the product rating only. Try again for the review sample.",
        });
      }
      if (pendingReviews) await expirePendingCache(sr, reviewsCacheKey, pendingReviews.jobId, pendingReviews.lookup || lookup);
      const merged = mergeAmazonReviews(cached.product, reviewResult.rows || []);
      // Upstream can complete with blank rows. That is a missing sample, not a
      // finished verdict, so it must not be cached as one.
      if (!merged.reviewSample) {
        return Response.json({
          ok: true,
          cached: false,
          stale: false,
          stage: "reviews",
          partial: true,
          reviews_pending: false,
          product: cached.product,
          fetched_at: cached.fetchedAt,
          note: "The owner review sample didn't load, so this call uses the product rating only. Try again for the review sample.",
        });
      }
      merged.fetchedAt = new Date().toISOString();
      await writeCache(sr, cacheKey, merged);
      return Response.json({
        ok: true,
        cached: false,
        stale: false,
        stage: "reviews",
        partial: false,
        product: merged,
        fetched_at: merged.fetchedAt,
      });
    }

    const budget = await budgetCheck(key, AMAZON_PRODUCT_COST_USD + AMAZON_REVIEW_COST_USD);
    if (!budget.ok) {
      if (cached?.kind === "product") {
        return Response.json({
          ok: true,
          cached: true,
          stale: true,
          product: cached.product,
          fetched_at: cached.fetchedAt,
          note: `${upstreamFailureMessage(budget)} Showing the cached snapshot from ${cached.fetchedAt}.`,
        });
      }
      return Response.json({
        ok: false,
        code: budget.code === "budget_capped" ? "budget_capped" : "evidence_unavailable",
        message: upstreamFailureMessage(budget),
        upstream_code: budget.code || "unknown",
      });
    }

    const [productResult, reviewResult] = await Promise.all([
      mindcaseRun("amazon/products", { urls: [lookup] }, key),
      mindcaseRun("amazon/reviews", { urls: lookup, maxResults: REVIEW_ROW_CAP }, key),
    ]);

    if (!productResult.ok) {
      if (cached?.kind === "product") {
        return Response.json({
          ok: true,
          cached: true,
          stale: true,
          product: cached.product,
          fetched_at: cached.fetchedAt,
          note: `${upstreamFailureMessage(productResult)} Showing the cached snapshot from ${cached.fetchedAt}.`,
        });
      }
      return Response.json({
        ok: false,
        code: "evidence_unavailable",
        message: upstreamFailureMessage(productResult),
        upstream_code: productResult.code || "unknown",
      });
    }

    const productRows = Array.isArray(productResult.rows) ? productResult.rows : [];
    if (!productRows.length) {
      return Response.json({
        ok: false,
        code: "not_found",
        message: "I couldn't find that product on Amazon. Check the link and try another.",
      });
    }

    const fetchedAt = new Date().toISOString();
    const reviewRows = reviewResult.ok && Array.isArray(reviewResult.rows) ? reviewResult.rows : [];
    const product = normalizeAmazonProduct(productRows[0], reviewRows, fetchedAt);
    if (!product) {
      return Response.json({
        ok: false,
        code: "not_found",
        message: "The product row came back without enough detail to read a decision.",
      });
    }

    const partial = !reviewResult.ok || !product.reviewSample;
    if (!partial) await writeCache(sr, cacheKey, product);
    return Response.json({
      ok: true,
      cached: false,
      stale: false,
      product,
      fetched_at: product.fetchedAt,
      partial,
      note: partial
        ? "The owner review sample didn't load; this call uses the product rating only. Try again for the review sample."
        : undefined,
    });
  } catch (error) {
    console.error("[breakTheFeed] failed:", errorMessage(error));
    return Response.json({ ok: false, code: "internal_error", message: "The verdict service failed. Try again." }, { status: 500 });
  }
}

async function runGate1Proof(body: any): Promise<Response> {
  const query = clean(body?.query, 120);
  if (!query || !GOOGLE_PROOF_QUERIES.has(query)) {
    return Response.json({ error: "query is not in the Gate 1 proof set" }, { status: 400 });
  }
  const key = Deno.env.get("MINDCASE_API_KEY");
  if (!key || !key.startsWith("mk_live_")) {
    return Response.json({ ok: false, code: "evidence_unavailable", message: "Live product data isn't connected yet." });
  }
  const budget = await budgetCheck(key, GOOGLE_SHOPPING_COST_USD);
  if (!budget.ok) {
    return Response.json({
      ok: false,
      source: "google",
      query,
      code: budget.code === "budget_capped" ? "budget_capped" : "evidence_unavailable",
      message: upstreamFailureMessage(budget),
      upstream_code: budget.code || "unknown",
    });
  }
  const result = await mindcaseRun(
    "google/shopping",
    { queries: query, maxResults: 1, country: "us", language: "en" },
    key,
  );
  if (!result.ok) {
    return Response.json({
      ok: false,
      source: "google",
      query,
      code: "evidence_unavailable",
      message: upstreamFailureMessage(result),
      upstream_code: result.code || "unknown",
    });
  }
  const row = Array.isArray(result.rows) ? result.rows[0] : null;
  if (!row) {
    return Response.json({
      ok: false,
      source: "google",
      query,
      code: "not_found",
      message: "No Google Shopping row returned for this query.",
    });
  }
  const fetchedAt = new Date().toISOString();
  const product = normalizeGoogleShoppingProduct(row, fetchedAt);
  if (!product) {
    return Response.json({
      ok: false,
      source: "google",
      query,
      code: "not_found",
      message: "The product row came back without enough detail to read a decision.",
    });
  }
  return Response.json({
    ok: true,
    source: "google",
    query,
    merchant: clean(row.merchant, 120) || null,
    product,
    verdict: computeVerdict(product),
    fetched_at: fetchedAt,
  });
}

async function runTrack(req: Request, body: any) {
  const event = clean(body?.event, 40);
  if (!ALLOWED_EVENTS.has(event)) return Response.json({ error: "unknown event" }, { status: 400 });
  const visitor = clean(body?.visitor_id, 80);
  if (!visitor) return Response.json({ error: "visitor_id is required" }, { status: 400 });
  const productKey = clean(body?.product_key, 160) || "unknown";
  const ref = clean(body?.ref, 40);
  try {
    const base44 = createClientFromRequest(req);
    const entity = base44.asServiceRole?.entities?.VerdictEvent;
    if (entity?.create) {
      await entity.create({
        event,
        product_key: productKey,
        visitor_id: visitor,
        ref: ref || "",
        created_at: new Date().toISOString(),
      });
    }
  } catch (error) {
    // Tracking is best-effort and must never break the verdict.
    console.warn("[breakTheFeed] event write failed:", errorMessage(error));
  }
  return Response.json({ ok: true });
}
