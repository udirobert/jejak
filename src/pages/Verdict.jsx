import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import ScreenShell from "@/components/ScreenShell";
import JournalButton from "@/components/journal/JournalButton";
import MarginNote from "@/components/journal/MarginNote";
import Stamp from "@/components/journal/Stamp";
import AnimatedFigure from "@/components/journal/AnimatedFigure";
import { useSliderTick } from "@/hooks/useSliderTick";
import { selectHaptic, successHaptic } from "@/lib/haptics";
import { BREAK_THE_FEED_KEY, callVerdict, mindcaseFinish, mindcaseStart } from "@/lib/breakTheFeed";
import MindcaseBadge from "@/components/MindcaseBadge";
import { toast } from "sonner";
import featuredVerdicts from "@/data/verdictFeatures.json";
import verdictSnapshots from "@/data/verdictSnapshots.json";
import {
  DEFAULT_ASSUMPTIONS,
  computeVerdict,
  extractAmazonAsin,
  isAmazonInput,
} from "../../base44/shared/verdict.ts";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };
const VISITOR_KEY = "jejak:verdict-visitor:v1";
const UI_MIN_USES = 1;
const UI_MAX_USES = 100;
const UI_MIN_CAP_MINOR = 25;
const UI_MAX_CAP_MINOR = 1000;

function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}

function eventKeyFor(value) {
  const asin = extractAmazonAsin(value);
  return asin ? `amazon:${asin.toLowerCase()}` : "unknown";
}

// Snapshots were exported from the live cache while Mindcase lookups were
// funded — a dated product row for each featured check, served without a
// function call. US-marketplace only: a bare ASIN has no host so it may use
// the snapshot, but an amazon.co.uk (or any non-.com) link must not borrow
// the US row for the same ASIN.
function snapshotForInput(value) {
  const asin = extractAmazonAsin(value);
  if (!asin) return null;
  try {
    const host = new URL(String(value).trim()).hostname.toLowerCase();
    if (!/(^|\.)amazon\.com$/i.test(host)) return null;
  } catch {
    // Not a URL — a bare ASIN.
  }
  return verdictSnapshots[asin] || null;
}

function snapshotNote(fetchedAt) {
  const d = new Date(fetchedAt);
  const date = Number.isNaN(d.getTime())
    ? "earlier"
    : `${d.getUTCDate()} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return `Snapshot of Mindcase data fetched ${date}. Price and reviews may have changed since.`;
}

function formatMinor(minor, currency) {
  if (minor == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 2,
    }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency || "USD"}`;
  }
}

function formatFetched(iso) {
  if (!iso) return "unknown time";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return `${new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(date)} UTC`;
  } catch {
    return iso;
  }
}

function readNumberParam(searchParams, name, fallback, min, max) {
  const value = searchParams.get(name);
  if (value == null || value === "") return fallback;
  const raw = Number(value);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, Math.round(raw)));
}

const TIER_STYLE = {
  observed: "border-journal-ink/50 text-journal-ink",
  reported: "border-journal-stamp/50 text-journal-stamp",
  assumed: "border-journal-rule text-journal-ink-soft",
  unknown: "border-dashed border-journal-rule text-journal-ink-soft",
};

const VERDICT_COLOR = {
  BUY: "var(--j-materials)",
  WAIT: "var(--j-labour)",
  PASS: "var(--j-stamp)",
  INSUFFICIENT: "var(--j-ink-soft)",
};

function VerdictCard({ result, product, uses, onShare, shared }) {
  const currency = product.currency;
  const verdictCode = result.verdict === "INSUFFICIENT" ? "NO CALL" : result.verdict;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-journal-rule bg-journal-card p-5 shadow-[0_10px_30px_-16px_rgba(30,27,22,0.3)]"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-[220px] flex-1">
          <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
            The call
          </p>
          <h2 className="mt-2 font-serif-display text-3xl leading-[1.05] text-journal-ink md:text-4xl" style={displayFont}>
            {result.headline}
          </h2>
          <p className="mt-3 font-grotesk text-[14px] leading-relaxed text-journal-ink-soft">
            At {uses} uses ·{" "}
            <span className="font-medium text-journal-ink">
              <AnimatedFigure
                value={result.perUseMinor}
                format={(v) => formatMinor(Math.round(v), currency)}
              />
            </span>{" "}
            per use · your mark {formatMinor(result.assumptions.comfortablePerUseMinor, currency)}
          </p>
        </div>
        <Stamp
          key={`${product.key}:${result.verdict}`}
          country="Buying verdict"
          code={verdictCode}
          date={`${uses} USES`}
          rotation={-5}
          animate
          shape="rect"
          color={VERDICT_COLOR[result.verdict] || "var(--j-stamp)"}
          className="shrink-0"
        />
      </div>
      <p className="mt-4 font-grotesk text-[15px] leading-relaxed text-journal-ink">
        {result.reason}
      </p>
      {result.whatWouldChange && (
        <div className="mt-4 flex border-t border-dashed border-journal-rule pt-3">
          <MarginNote tone="stamp">{result.whatWouldChange}</MarginNote>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-journal-rule pt-3">
        <p className="font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
          Send it to someone — they can move the slider and test the assumption.
        </p>
        <JournalButton onClick={onShare} className="min-h-[40px]">
          {shared ? "Verdict copied" : "Share this verdict"}
        </JournalButton>
      </div>
    </motion.div>
  );
}

export default function Verdict() {
  const [searchParams] = useSearchParams();
  const reduce = useReducedMotion();
  const slug = useParams().slug || "";
  const featuredBySlug = slug ? featuredVerdicts.find((item) => item.slug === slug) : null;
  const initialUrl = searchParams.get("url") || "";
  const initialInput = featuredBySlug?.asin || initialUrl;
  const initialUses = readNumberParam(searchParams, "uses", DEFAULT_ASSUMPTIONS.uses, UI_MIN_USES, UI_MAX_USES);
  const initialCap = readNumberParam(searchParams, "cap", DEFAULT_ASSUMPTIONS.comfortablePerUseMinor, UI_MIN_CAP_MINOR, UI_MAX_CAP_MINOR);
  const startedFromShare = searchParams.get("s") === "1";
  const refCode = (searchParams.get("ref") || "").slice(0, 40);
  const visitorId = useMemo(() => getVisitorId(), []);
  const featuredCategoryCount = useMemo(() => new Set(featuredVerdicts.map((item) => item.category)).size, []);

  const [input, setInput] = useState(initialInput);
  const [status, setStatus] = useState("idle"); // idle | loading | checking | ready | unavailable
  const [product, setProduct] = useState(null);
  const [message, setMessage] = useState("");
  const [meta, setMeta] = useState({ cached: false, stale: false, partial: false, pending: false, fetchedAt: null, note: "" });
  const [uses, setUses] = useState(initialUses);
  const [capMinor, setCapMinor] = useState(initialCap);
  const [shared, setShared] = useState(false);

  const inputRef = useRef(null);
  const lookupIdRef = useRef(0);
  const tickUses = useSliderTick(10);
  const tickCap = useSliderTick(100);
  const bootedRef = useRef(false);
  const completedRef = useRef(null);
  const prevVerdictRef = useRef(null);
  const sharedActivatedRef = useRef(false);
  const lastTrackedAssumptionsRef = useRef(`${initialUses}:${initialCap}`);
  const shareResetRef = useRef(null);

  const track = useCallback((event, key) => {
    callVerdict({
      action: "track",
      event,
      product_key: key || "unknown",
      visitor_id: visitorId,
      ref: refCode,
    }).catch(() => {});
  }, [visitorId, refCode]);

  const fireSharedActivation = useCallback((key) => {
    if (!startedFromShare || sharedActivatedRef.current) return;
    sharedActivatedRef.current = true;
    track("shared_activation", key);
  }, [startedFromShare, track]);

  const lookupProduct = useCallback(async (rawInput) => {
    const value = String(rawInput || "").trim();
    if (!value) {
      setMessage("Paste an Amazon product link or ASIN first.");
      setStatus("unavailable");
      return;
    }
    if (!isAmazonInput(value) || !extractAmazonAsin(value)) {
      setMessage("This first slice only reads Amazon product links or 10-character ASINs — paste a product page like amazon.com/dp/ASIN.");
      setStatus("unavailable");
      return;
    }
    const requestId = ++lookupIdRef.current;
    const startKey = eventKeyFor(value);
    prevVerdictRef.current = null;
    setStatus("loading");
    setMessage("");
    setProduct(null);
    setMeta({ cached: false, stale: false, partial: false, pending: false, fetchedAt: null, note: "" });
    track("verdict_start", startKey);
    mindcaseStart();
    fireSharedActivation(startKey);
    const snapshot = snapshotForInput(value);
    if (snapshot) {
      setProduct(snapshot.product);
      setMeta({
        cached: true,
        stale: false,
        partial: false,
        pending: false,
        fetchedAt: snapshot.fetched_at,
        note: snapshotNote(snapshot.fetched_at),
      });
      setStatus("ready");
      return;
    }
    try {
      // Stage 1: the product row returns fast and renders a provisional call.
      // At the 15s deadline a slow Mindcase job returns still-checking; keep
      // invoking the same lookup (the server resumes its pending job) until
      // the product row arrives or we run out of patience.
      let data = null;
      const maxAttempts = 6;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (attempt > 0) {
          if (requestId !== lookupIdRef.current) return;
          setStatus("checking");
          await new Promise((resolve) => setTimeout(resolve, 800));
          if (requestId !== lookupIdRef.current) return;
        }
        const response = await callVerdict({ action: "verdict", input: value, stage: "product" });
        if (requestId !== lookupIdRef.current) return;
        const result = response?.data || response;
        if (result?.still_checking || result?.code === "still_running") {
          const note = result?.note || "Mindcase is still working on this product. No verdict yet — I'm keeping this lookup open and checking again automatically.";
          if (attempt === maxAttempts - 1) {
            setMessage("Mindcase is still working on this product. The lookup is still open, so try again in a moment.");
            setStatus("unavailable");
            return;
          }
          setMessage(note);
          continue;
        }
        data = result;
        break;
      }
      if (!data || (typeof data?.reason === "string" && data.reason.includes("not configured"))) {
        setMessage("Live lookups for new links are paused right now. Pick one of the featured checks below.");
        setStatus("unavailable");
        return;
      }
      if (!data?.ok) {
        setMessage(data?.message || "I couldn't read that product right now. Try again in a moment.");
        setStatus("unavailable");
        return;
      }
      const pending = !!(data.reviews_pending || data.product?.reviewsPending);
      setProduct(data.product);
      setMeta({
        cached: !!data.cached,
        stale: !!data.stale,
        partial: !!data.partial,
        pending,
        fetchedAt: data.fetched_at || data.product?.fetchedAt || null,
        note: data.note || "",
      });
      setStatus("ready");
      if (!pending) return;

      // Stage 2: fold in the slower owner review sample and firm up the call.
      // The proxy resumes the same Mindcase job while it answers
      // still_checking — keep polling a few times, then give up with the
      // provisional (rating-only) card.
      try {
        let reviewData = null;
        for (let attempt = 0; attempt < 8; attempt++) {
          const reviewResponse = await callVerdict({ action: "verdict", input: value, stage: "reviews" });
          if (requestId !== lookupIdRef.current) return;
          reviewData = reviewResponse?.data || reviewResponse;
          if (!reviewData?.still_checking) break;
          if (attempt === 7) break;
          await new Promise((resolve) => setTimeout(resolve, 1500));
          if (requestId !== lookupIdRef.current) return;
        }
        if (!reviewData?.ok || !reviewData?.product || reviewData?.still_checking) {
          setMeta((prev) => ({
            ...prev,
            partial: true,
            pending: false,
            note: reviewData?.message || "The owner review sample didn't load, so this call uses the product rating only. Try again for the review sample.",
          }));
          return;
        }
        setProduct(reviewData.product);
        setMeta({
          cached: !!reviewData.cached,
          stale: !!reviewData.stale,
          partial: !!reviewData.partial,
          pending: !!reviewData.reviews_pending,
          fetchedAt: reviewData.fetched_at || reviewData.product?.fetchedAt || null,
          note: reviewData.note || "",
        });
      } catch (error) {
        if (requestId !== lookupIdRef.current) return;
        console.warn("[verdict] review stage failed:", error);
        setMeta((prev) => ({
          ...prev,
          partial: true,
          pending: false,
          note: "The owner review sample didn't load, so this call uses the product rating only. Try again for the review sample.",
        }));
      }
    } catch (error) {
      if (requestId !== lookupIdRef.current) return;
      console.warn("[verdict] lookup failed:", error);
      setMessage("Live lookups for new links are paused right now. Pick one of the featured checks below.");
      setStatus("unavailable");
    }
  }, [track, fireSharedActivation]);

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    if (startedFromShare) track("shared_arrival", eventKeyFor(initialInput));
    if (slug && !featuredBySlug) {
      setMessage("That verdict link isn't one of the featured checks. Paste an Amazon link below or pick a featured check.");
      setStatus("unavailable");
      return;
    }
    if (initialInput) lookupProduct(initialInput);
    // Boot once from the shared URL; later lookups are explicit submissions.
     
  }, []);

  const result = useMemo(
    () => (product ? computeVerdict(product, { uses, comfortablePerUseMinor: capMinor }) : null),
    [product, uses, capMinor],
  );

  useEffect(() => {
    if (status === "ready" && product && completedRef.current !== product.key) {
      completedRef.current = product.key;
      track("verdict_complete", product.key);
      mindcaseFinish();
    }
  }, [status, product, track]);

  useEffect(() => {
    if (status !== "ready" || !product) return;
    const key = `${uses}:${capMinor}`;
    if (key === lastTrackedAssumptionsRef.current) return;
    const timer = setTimeout(() => {
      lastTrackedAssumptionsRef.current = key;
      track("assumption_changed", product.key);
    }, 500);
    return () => clearTimeout(timer);
  }, [uses, capMinor, status, product, track]);

  useEffect(() => {
    const verdict = result?.verdict || null;
    if (verdict && prevVerdictRef.current && prevVerdictRef.current !== verdict) {
      successHaptic();
    }
    prevVerdictRef.current = verdict;
  }, [result?.verdict]);

  useEffect(() => () => {
    if (shareResetRef.current) clearTimeout(shareResetRef.current);
  }, []);

  const changeUses = (value) => {
    const next = Number(value);
    tickUses(next);
    setUses(next);
    fireSharedActivation(product?.key || "unknown");
  };

  const changeCap = (value) => {
    const next = Number(value);
    tickCap(next);
    selectHaptic();
    setCapMinor(next);
    fireSharedActivation(product?.key || "unknown");
  };

  const onSubmit = (event) => {
    event.preventDefault();
    lookupProduct(input);
  };

  const startFeatured = (feature) => {
    setInput(feature.asin);
    lookupProduct(feature.asin);
  };

  const reset = () => {
    lookupIdRef.current += 1;
    setInput("");
    setProduct(null);
    setStatus("idle");
    setMessage("");
    setMeta({ cached: false, stale: false, partial: false, pending: false, fetchedAt: null, note: "" });
    prevVerdictRef.current = null;
    completedRef.current = null;
    lastTrackedAssumptionsRef.current = `${uses}:${capMinor}`;
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const shareVerdict = async () => {
    if (!result || !product) return;
    track("verdict_shared", product.key);
    const asinForShare = product.asin || extractAmazonAsin(product.url || input);
    const featured = featuredVerdicts.find((item) => item.asin.toUpperCase() === String(asinForShare || "").toUpperCase());
    const shareUrl = new URL(featured ? `/verdict/${featured.slug}.html` : "/verdict", window.location.origin);
    if (!featured) shareUrl.searchParams.set("url", product.url || input);
    shareUrl.searchParams.set("uses", String(uses));
    shareUrl.searchParams.set("cap", String(capMinor));
    shareUrl.searchParams.set("s", "1");
    if (refCode) shareUrl.searchParams.set("ref", refCode);
    const text = `${result.headline} ${formatMinor(result.perUseMinor, product.currency)} per use at ${uses} uses. Test the assumption: ${shareUrl.toString()}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Jejak — buying verdict", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared(true);
        toast.success("Verdict copied — send it to a friend.");
        shareResetRef.current = setTimeout(() => setShared(false), 1800);
      }
    } catch {
      // share sheet dismissed
    }
  };

  const currency = product?.currency || "USD";

  return (
    <ScreenShell section="Buying verdict" showHelp={false}>
      <MindcaseBadge />
      <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-6 lg:px-10 lg:pt-10">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">
            A second opinion before you buy
          </p>
          <h1 className="mt-3 font-serif-display text-4xl leading-[1.02] text-journal-ink md:text-6xl" style={displayFont}>
            Should you <em className="italic text-journal-stamp">buy it?</em>
          </h1>
          <p className="mt-4 max-w-xl font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
            Paste an Amazon link or pick a featured check. I&rsquo;ll call it
            Buy, Wait or Pass, and show the assumption that changes my mind.
          </p>
        </motion.div>

        <form onSubmit={onSubmit} className="mt-7 border border-journal-rule bg-journal-card p-4 shadow-[0_10px_30px_-18px_rgba(30,27,22,0.3)]">
          <label htmlFor="verdict-product" className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
            Amazon product link or ASIN
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              ref={inputRef}
              id="verdict-product"
              type="text"
              inputMode="url"
              autoComplete="off"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="https://www.amazon.com/dp/..."
              className="min-h-[44px] flex-1 border border-journal-rule bg-journal-paper px-3 py-2 font-grotesk text-sm text-journal-ink placeholder:text-journal-ink-soft/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            />
            <JournalButton type="submit" disabled={status === "loading" || status === "checking"} className="min-h-[44px] w-full sm:w-auto">
              {status === "loading" || status === "checking" ? "Reading the evidence…" : "Get the verdict"}
            </JournalButton>
          </div>
          <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
            Amazon links or 10-character ASINs in this first slice · no account needed
          </p>
        </form>

        {(status === "idle" || status === "unavailable") && (
          <div className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
                Featured checks · {featuredVerdicts.length} dated Mindcase snapshots · {featuredCategoryCount} categories
              </p>
              <span className="font-plexmono text-[9px] uppercase tracking-[0.1em] text-journal-ink-soft">
                cached with fetched time · no account
              </span>
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {featuredVerdicts.map((feature) => (
                <button
                  key={feature.slug}
                  type="button"
                  onClick={() => startFeatured(feature)}
                  className="pressable group border border-journal-rule bg-journal-card p-4 text-left shadow-[0_8px_20px_-16px_rgba(30,27,22,0.35)] hover:border-journal-ink/50 no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
                >
                  <span className="block font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-ink-soft">
                    {feature.category}
                  </span>
                  <span className="mt-1 block font-serif-display text-xl leading-tight text-journal-ink" style={displayFont}>
                    {feature.label}
                  </span>
                  <span className="mt-2 block font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp">
                    Check the call →
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
              Each featured row is already cached, so it opens quickly; each verdict shows when its evidence was fetched.
            </p>
          </div>
        )}

        {status === "loading" && (
          <div className="mt-6 border border-journal-rule bg-journal-card p-5" role="status" aria-live="polite">
            <p className="flex items-center gap-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-stamp">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-journal-stamp" aria-hidden="true" />
              Reading the product row first, then the owner reviews…
            </p>
            <p className="mt-2 font-grotesk text-[14px] leading-relaxed text-journal-ink-soft">
              The product row lands first so you get a provisional call quickly; the review sample follows. Repeated checks use a dated cached snapshot.
            </p>
          </div>
        )}

        {status === "checking" && (
          <div className="mt-6 border border-journal-rule bg-journal-card p-5" role="status" aria-live="polite">
            <p className="flex items-center gap-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-stamp">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-journal-stamp" aria-hidden="true" />
              Still checking this link…
            </p>
            <p className="mt-2 font-grotesk text-[14px] leading-relaxed text-journal-ink-soft">
              {message || "Mindcase is still working on this product. No verdict yet — I'm keeping this lookup open and checking again automatically."}
            </p>
            <p className="mt-2 font-plexmono text-[9px] uppercase tracking-[0.1em] text-journal-ink-soft">
              Same lookup · no new charge · checking again automatically
            </p>
          </div>
        )}

        {status === "unavailable" && (
          <div className="mt-6 border border-journal-rule bg-journal-card p-5" role="alert">
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
              No call yet
            </p>
            <p className="mt-2 font-grotesk text-[15px] leading-relaxed text-journal-ink">
              {message}
            </p>
            <button
              type="button"
              onClick={() => lookupProduct(input)}
              className="mt-3 min-h-[36px] font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-ink no-tap"
            >
              Try again
            </button>
          </div>
        )}

        {status === "ready" && product && result && (
          <div className="mt-6 space-y-4" aria-live="polite">
            {(meta.note || meta.stale || meta.partial) && (
              <div className="border border-journal-rule bg-journal-paper p-3" role="status">
                <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp">
                  {meta.stale ? "Showing a cached snapshot" : meta.pending ? "Provisional call — review sample loading" : "Evidence note"}
                </p>
                <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                  {meta.note || "Some evidence was unavailable; the call uses what came back."}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-4 border border-journal-rule bg-journal-card p-4 sm:flex-row">
              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt=""
                  loading="lazy"
                  className="h-24 w-24 shrink-0 border border-journal-rule bg-journal-paper object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
                  {product.brand || "Product"} · Amazon{product.marketplace ? ` ${product.marketplace}` : ""}
                </p>
                <h2 className="mt-1 font-serif-display text-2xl leading-tight text-journal-ink" style={displayFont}>
                  {product.title}
                </h2>
                <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
                  {formatMinor(product.priceMinor, currency)}
                  {product.rating != null ? ` · ${product.rating.toFixed(1)}★` : ""}
                  {product.ratingsCount != null ? ` from ${product.ratingsCount.toLocaleString("en-US")} ratings` : ""}
                  {product.reviewSample > 0 ? ` · ${product.reviewSample} owner reviews sampled` : ""}
                </p>
                <p className="mt-1 font-plexmono text-[9px] uppercase tracking-[0.1em] text-journal-ink-soft">
                  Fetched {formatFetched(meta.fetchedAt)} · {meta.cached ? "cached snapshot" : "live query"} · Mindcase data
                </p>
              </div>
            </div>

            <VerdictCard result={result} product={product} uses={uses} onShare={shareVerdict} shared={shared} />

            <div className="border border-journal-rule bg-journal-card p-5">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
                The assumptions — yours to change
              </p>
              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="verdict-uses" className="font-grotesk text-[14px] text-journal-ink">
                    How many times will you use it?
                  </label>
                  <span className="font-plexmono text-[12px] text-journal-stamp">{uses}</span>
                </div>
                <input
                  id="verdict-uses"
                  type="range"
                  min={UI_MIN_USES}
                  max={UI_MAX_USES}
                  step={1}
                  value={uses}
                  onChange={(event) => changeUses(event.target.value)}
                  aria-label="Expected number of uses"
                  className="mt-2 w-full cursor-pointer accent-journal-stamp"
                />
                <div className="mt-1 flex justify-between font-plexmono text-[10px] text-journal-ink-soft">
                  <span>{UI_MIN_USES}</span>
                  <span>{UI_MAX_USES}</span>
                </div>
                <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                  At {uses} uses, {formatMinor(product.priceMinor, currency)} is{" "}
                  <strong className="text-journal-ink">{formatMinor(result.perUseMinor, currency)}</strong> per use.
                </p>
              </div>

              <div className="mt-5 border-t border-dashed border-journal-rule pt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="verdict-cap" className="font-grotesk text-[14px] text-journal-ink">
                    Feels worth it at… per use
                  </label>
                  <span className="font-plexmono text-[12px] text-journal-stamp">{formatMinor(capMinor, currency)}</span>
                </div>
                <input
                  id="verdict-cap"
                  type="range"
                  min={UI_MIN_CAP_MINOR}
                  max={UI_MAX_CAP_MINOR}
                  step={25}
                  value={capMinor}
                  onChange={(event) => changeCap(event.target.value)}
                  aria-label="Comfortable cost per use"
                  className="mt-2 w-full cursor-pointer accent-journal-stamp"
                />
                <div className="mt-1 flex justify-between font-plexmono text-[10px] text-journal-ink-soft">
                  <span>{formatMinor(UI_MIN_CAP_MINOR, currency)}</span>
                  <span>{formatMinor(UI_MAX_CAP_MINOR, currency)}</span>
                </div>
                <p className="mt-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                  This mark is your assumption, not market data. Move either slider and the call changes with it.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="border border-journal-rule bg-journal-card p-5">
                <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
                  What I read
                </p>
                <ul className="mt-3 space-y-2.5">
                  {result.signals.map((signal) => (
                    <li key={`${signal.label}:${signal.tier}`} className="flex items-start gap-2">
                      <span className={`mt-0.5 shrink-0 border px-1.5 py-0.5 font-plexmono text-[8px] uppercase tracking-[0.08em] ${TIER_STYLE[signal.tier] || TIER_STYLE.unknown}`}>
                        {signal.tier}
                      </span>
                      <span className="font-grotesk text-[13px] leading-snug text-journal-ink">
                        <span className="font-medium">{signal.label}:</span>{" "}
                        <span className="text-journal-ink-soft">{signal.value}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border border-journal-rule bg-journal-card p-5">
                <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
                  What this doesn&rsquo;t tell you
                </p>
                <ul className="mt-3 space-y-2 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                  {result.unknowns.map((unknown) => (
                    <li key={unknown} className="border-l border-dashed border-journal-rule pl-2.5">
                      {unknown}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {(product.reviewSummary || product.excerpts.length > 0) && (
              <div className="border border-journal-rule bg-journal-card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
                    What owners report
                  </p>
                  <MarginNote>owner-reported, not a lab test</MarginNote>
                </div>
                {product.reviewSummary && (
                  <p className="mt-3 font-grotesk text-[14px] leading-relaxed text-journal-ink">
                    {product.reviewSummary}
                  </p>
                )}
                {product.excerpts.length > 0 && (
                  <ul className="mt-3 space-y-3">
                    {product.excerpts.map((excerpt, index) => (
                      <li key={`${excerpt.date || "review"}:${index}`} className="border-t border-dashed border-journal-rule pt-3 first:border-t-0 first:pt-0">
                        <p className="font-plexmono text-[9px] uppercase tracking-[0.1em] text-journal-ink-soft">
                          {excerpt.rating != null ? `${excerpt.rating}★` : "Unrated"}
                          {excerpt.verified ? " · verified purchase" : " · unverified"}
                          {excerpt.date ? ` · ${excerpt.date}` : ""}
                        </p>
                        <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                          {excerpt.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
                  Sampled from the review rows returned for this product; not a full census.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">
              <JournalButton variant="secondary" onClick={reset}>
                Check another product
              </JournalButton>
            </div>
          </div>
        )}

        <div className="mt-10 border-t border-dashed border-journal-rule pt-4">
          <MarginNote tone="ink">
            prices are dated observations · reviews are owner-reported · the assumptions are yours
          </MarginNote>
          <p className="mt-2 font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
            Reviews and ratings describe what owners say, not how a product was made or how long it will last.
            No account, no wager and no ledger involved in this verdict.
          </p>
          {BREAK_THE_FEED_KEY ? (
            <p className="mt-2 font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
              This page carries a “Built with Mindcase” contest badge that counts verified users; it stores a scrambled IP address and which button was used.
            </p>
          ) : null}
        </div>
      </div>
    </ScreenShell>
  );
}
