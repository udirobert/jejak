import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useApp } from "@/lib/AppContext";
import { base44 } from "@/api/base44Client";
import { computeSplit, formatMoney, labourPerUnit, getRoute } from "@/lib/money";
import { minor } from "@/lib/priceDesk";
import { originCountry as provenanceOrigin } from "@/lib/provenance";
import { buildMetrics, routeDistance } from "@/lib/metrics";
import ScreenShell from "@/components/ScreenShell";
import CoinDrop from "@/components/CoinDrop";
import ShareReceipt from "@/components/ShareReceipt";
import Receipt from "@/components/journal/Receipt";
import MarginNote from "@/components/journal/MarginNote";
import JournalButton from "@/components/journal/JournalButton";
import ProofDrawer from "@/components/journal/ProofDrawer";
import StoryCard from "@/components/journal/StoryCard";
import VoiceLine from "@/components/journal/VoiceLine";
import WagerPanel from "@/components/journal/WagerPanel";
import AskBrandSheet from "@/components/journal/AskBrandSheet";
import { getAnonId } from "@/lib/anonId";
import { useSaveTrace } from "@/lib/saveTrace";
import { useAuth } from "@/lib/AuthContext";
import { celebrate } from "@/lib/celebrate";
import { vibrate, coinClink, successHaptic } from "@/lib/haptics";
import { useSliderTick } from "@/hooks/useSliderTick";
import { ChevronLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };
const RECEIPT_LABELS = {
  materials: "Materials",
  labour: "The people who made it",
  freight: "Freight & duties",
  brand: "Brand",
  retail: "Shop",
};
const CAT_INK = {
  materials: "var(--j-materials)",
  labour: "var(--j-labour)",
  freight: "var(--j-freight)",
  brand: "var(--j-brand)",
  retail: "var(--j-retail)",
};

export default function MoneySplit() {
  const {
    product,
    market,
    currency,
    setScreen,
    compareMode,
    setCompareMode,
    setDetailCategory,
    addTrace,
    photoFile,
    shareMode,
    setShareMode,
    customPrice,
    setCustomPrice,
    guessedLabourPct,
    setGuessedLabourPct,
    labelEvidence,
    provenanceRecord,
    reset,
  } = useApp();
  const [guess, setGuess] = useState(15);
  const tickGuess = useSliderTick(5); // % detents, not a continuous buzz
  const tickPrice = useSliderTick(10); // £10 detents on the price adjuster
  const [guessProof, setGuessProof] = useState(null);
  const [poolResult, setPoolResult] = useState(null);
  const [poolSize, setPoolSize] = useState(0); // how many people have guessed this one
  const [anchorState, setAnchorState] = useState("idle"); // idle | anchoring | anchored | failed
  const [commitState, setCommitState] = useState("idle"); // idle | committing | failed
  const [resolveState, setResolveState] = useState("idle"); // idle | loading | failed
  const [claimState, setClaimState] = useState({ status: "idle" }); // idle | claiming | claimed | failed
  const [proofOpen, setProofOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const { isAuthenticated, savedScanId, ensureSaved, setVisibility } = useSaveTrace();
  const { navigateToLogin } = useAuth();
  const navigate = useNavigate();

  const reduce = useReducedMotion();
  const basePrice = product?.markets?.[market]?.price ?? 0;
  const price = customPrice != null && customPrice > 0 ? customPrice : basePrice;
  const minPrice = Math.max(1, Math.round(basePrice * 0.3));
  const maxPrice = Math.round(basePrice * 3);
  const split = product ? computeSplit(product, market, compareMode ? "transparent" : "split", price) : [];
  const labour = split.find((s) => s.key === "labour") || { pct: { low: 0, mid: 0, high: 0 }, amount: 0, confidence: "low", basis: "" };
  const metrics = product ? buildMetrics(product, market, currency, price) : [];
  const perUnit = product
    ? labourPerUnit(compareMode ? product.transparentAlternative.split : product.split, currency)
    : { midLabel: "" };
  const route = product ? getRoute(product, market) : [];
  const originCountry = (product && provenanceOrigin(product, market, labelEvidence)) || route[0]?.country || "Origin";
  const revealed = guessedLabourPct != null;
  const guessedAmount = (price * (guessedLabourPct ?? guess)) / 100;

  // Celebrate the first trace of this product & stamp origin into the journal.
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current || !product) return;
    celebrated.current = true;
    addTrace(labour.amount, routeDistance(product, market), originCountry);
    successHaptic();
    coinClink();
    if (!reduce) {
      const t = setTimeout(celebrate, 350);
      return () => clearTimeout(t);
    }
  }, [reduce]);

  // Save this trace once on reveal; anchor data lands as an update on the
  // same record when the user anchors via the ProofDrawer.
  useEffect(() => {
    if (revealed) ensureSaved();
  }, [revealed, ensureSaved]);

  useEffect(() => {
    if (!savedScanId || !provenanceRecord?.txHash) return;
    base44.entities.Scan.update(savedScanId, {
      stellar_tx_hash: provenanceRecord.txHash,
      stellar_ledger: Number(provenanceRecord.ledger) || 0,
      record_sha256: provenanceRecord.recordHashHex || "",
      canonical_json: provenanceRecord.canonicalJson || "",
      stellar_memo: provenanceRecord.recordHashHex ? `SHA256:${provenanceRecord.recordHashHex.slice(0, 12)}` : "",
    }).catch(() => {});
  }, [savedScanId, provenanceRecord]);

  const routeCodes = route.map((st) => st.code || st.country?.slice(0, 2).toUpperCase()).filter(Boolean).join(" → ");

  // The pool is keyed by CATEGORY, not by the product instance — so two
  // people who photograph the same jacket land in the same pool, and can
  // see each other's guesses.
  const poolKey = product?.hs || product?.id || "unknown";
  const fieldBriefQuery = `${product?.name || "Scanned object"}, ${currency === "SGD" ? "S$" : "£"}${Math.round(price * 100) / 100}`;

  // How many people have already guessed this item. The count is safe to
  // show before the reveal — the distribution isn't — and it is the thing
  // that makes a guess feel like it's going somewhere.
  useEffect(() => {
    const pid = poolKey;
    if (!pid || pid === "unknown") return;
    let alive = true;
    base44.functions
      .invoke("guessPool", { action: "pool_state", product_id: pid })
      .then((r) => {
        const d = r?.data || r;
        if (alive && d?.ok) setPoolSize(d.pool_size || 0);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [poolKey]);

  if (!product) {
    setScreen("home");
    return null;
  }

  const receiptLines = split.map((s) => ({
    key: s.key,
    label: RECEIPT_LABELS[s.key],
    amount: s.amount,
    sub: `${formatMoney(s.amountLow, currency)}–${formatMoney(s.amountHigh, currency)}`,
    color: CAT_INK[s.key],
  }));

  // The Price Desk is the primary next step from a scan; the split and
  // crowd comparison stay one step down as the evidence layer.
  const deskPiece = minor(price) && ["GBP", "SGD"].includes(currency)
    ? {
        name: product.name,
        brand: product.brand || "",
        quantity: 1,
        currency,
        price: minor(price),
        source: "scan",
        id: product.id,
        adjusted: customPrice != null,
      }
    : null;

  const guessNote = revealed
    ? `you guessed ${formatMoney(guessedAmount, currency)}`
    : "have a guess first";

  // The wager: commit the guess hash onchain before the reveal, then settle
  // the pool to the closest guess via a claimable balance. Testnet.
  //
  // The pool is scoped to the CATEGORY, so every trace of the same kind of
  // thing lands in the same field — two people who photograph the same
  // jacket can see each other's guesses. Identity is resolved from auth on
  // the server (or from a browser-local id); the client never says who it
  // is.
  const anchorGuess = (guessId, anonId) => {
    if (!guessId) return;
    setAnchorState("anchoring");
    base44.functions
      .invoke("guessPool", {
        action: "anchor_commit",
        guess_id: guessId,
        product_id: poolKey,
        anon_id: anonId,
      })
      .then((ar) => (ar?.data || ar))
      .then((ad) => {
        if (ad?.ok && ad.commit_tx) {
          setGuessProof((p) => ({ ...(p || {}), ...ad, ok: true }));
          setAnchorState("anchored");
        } else {
          console.warn("[guessPool] anchor did not land:", ad);
          setAnchorState("failed");
        }
      })
      .catch((err) => {
        console.warn("[guessPool] anchor failed:", err);
        setAnchorState("failed");
      });
  };

  const settlePool = (anonId) => {
    base44.functions
      .invoke("guessPool", {
        action: "settle",
        product_id: poolKey,
        labour_pct: labour.pct?.mid ?? 0,
        anon_id: anonId,
      })
      .then((sr) => {
        const sd = sr?.data || sr;
        if (sd?.ok) setPoolResult((prev) => (prev ? { ...prev, ...sd } : sd));
      })
      .catch(() => {});
  };

  const resolvePool = (anonId) => {
    setResolveState("loading");
    base44.functions
      .invoke("guessPool", {
        action: "resolve",
        product_id: poolKey,
        labour_pct: labour.pct?.mid ?? 0,
        anon_id: anonId,
        defer_settle: true,
      })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) throw new Error(data?.error || data?.reason || "resolve failed");
        setResolveState("idle");
        setPoolResult(data);
        if (data.settling) settlePool(anonId);
      })
      .catch((err) => {
        console.warn("[guessPool] field resolve failed:", err);
        setResolveState("failed");
      });
  };

  const commitGuess = () => {
    const anonId = getAnonId();
    setCommitState("committing");
    setAnchorState("idle");
    setResolveState("idle");
    // Consumer-speed lock: the guess is recorded and the field opens at once;
    // the ledger anchor and pot settlement land behind the reveal.
    base44.functions
      .invoke("guessPool", {
        action: "commit",
        product_id: poolKey,
        product_name: product?.name || "",
        guess_pct: guess,
        anon_id: anonId,
        defer_anchor: true,
      })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) throw new Error(data?.error || data?.reason || "commit rejected");
        setGuessProof(data);
        setCommitState("idle");
        // The proof of timing catches up in the background.
        anchorGuess(data.guess_id, anonId);
        resolvePool(anonId);
      })
      .catch((err) => {
        console.warn("[guessPool] commit failed:", err);
        setCommitState("failed");
      });
  };

  const handleReveal = () => {
    vibrate(10);
    setGuessedLabourPct(guess);
    commitGuess();
  };

  // Collect the pot. The claim is signed by the winner's own derived key —
  // the claimant address the pot was created for — so only they can take it.
  const claimPot = () => {
    setClaimState({ status: "claiming" });
    base44.functions
      .invoke("guessPool", {
        action: "claim",
        product_id: poolKey,
        anon_id: getAnonId(),
      })
      .then((r) => {
        const data = r?.data || r;
        if (!data?.ok) {
          const reason = data?.reason || data?.error || "claim rejected";
          throw new Error(
            reason === "sign_in_required"
              ? "Sign in to claim the pot."
              : reason === "nothing_to_claim"
                ? "There's no pot waiting for you."
                : "The claim didn't go through — try again."
          );
        }
        setClaimState({ status: "claimed", ...data });
        toast.success(`${data.amount || ""} XLM is yours — it's on the ledger.`);
      })
      .catch((err) => {
        setClaimState({ status: "failed", error: err?.message });
        toast.error(err?.message || "The claim didn't go through — try again.");
      });
  };

  return (
    <ScreenShell section="Trace · where the money went">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-6 lg:px-10 lg:pt-10">
        <button
          type="button"
          onClick={() => setScreen("journey")}
          className="flex min-h-[44px] items-center gap-1 font-grotesk text-sm font-medium text-journal-ink-soft no-tap hover:text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
        >
          <ChevronLeft size={16} /> The journey
        </button>
        {deskPiece && (
          <JournalButton
            to="/market"
            state={{ desk: "scan", pieces: [deskPiece] }}
          >Check the price →</JournalButton>
        )}
        {revealed && (
          <button
            type="button"
            onClick={() => setProofOpen(true)}
            className="inline-flex min-h-[44px] rotate-[-3deg] flex-col items-center justify-center border-[1.5px] border-journal-stamp px-3 py-1.5 font-plexmono text-journal-stamp shadow-[inset_0_0_0_1.5px_var(--j-card),inset_0_0_0_3px_var(--j-stamp)] transition-transform hover:-translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            aria-label="Open proof record"
          >
            <span className="text-[9px] uppercase tracking-[0.08em]">Open</span>
            <span className="text-[12px] font-medium uppercase tracking-[0.08em]">Proof</span>
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-10 px-5 pb-12 lg:grid-cols-[1fr_1.15fr] lg:gap-14 lg:px-10">
        {/* Receipt */}
        <div>
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">
            The honest maths
          </p>
          <h1 className="mt-2 font-serif-display text-4xl leading-[1.05] text-journal-ink md:text-5xl" style={displayFont}>
            Where your {formatMoney(price, currency, { minDigits: 0, maxDigits: 0 })} went
          </h1>
          <p className="mt-3 max-w-md font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
            {product.name} · {product?.markets?.[market]?.retailer} · every figure is a range with a confidence level.
          </p>

          <AnimatePresence mode="wait">
            {revealed ? (
              <motion.div
                key="revealed-receipt"
                initial={reduce ? false : { opacity: 0, scale: 0.98, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="relative mt-6"
              >
                <Receipt
                  title={compareMode ? "Jejak field receipt · a fairer version" : "Jejak field receipt"}
                  lines={receiptLines}
                  total={price}
                  currency={currency}
                  highlightKey="labour"
                  highlightNote={`${formatMoney(labour.amount, currency)} to the people who sewed it · ${guessNote}`}
                  onLineClick={(key) => setDetailCategory(key)}
                  className="w-full max-w-md shadow-[0_16px_36px_-16px_rgba(30,27,22,0.3)]"
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                    tap a line for its basis
                  </p>
                  {product.id === "hoodie" && !compareMode && <VoiceLine line="moneySplit" />}
                </div>
                {deskPiece && (
                  <div className="mt-4">
                    <JournalButton to="/market" state={{ desk: "scan", pieces: [deskPiece] }}>
                      Check the price →
                    </JournalButton>
                  </div>
                )}
                {(commitState === "committing" ||
                  commitState === "failed" ||
                  resolveState === "failed" ||
                  ((anchorState === "anchoring" || anchorState === "failed") && guessProof && !guessProof.commit_tx)) && (
                  <div
                    className="mt-1 max-w-md font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft"
                    role={commitState === "failed" || anchorState === "failed" ? "alert" : "status"}
                  >
                    {commitState === "committing" && <span>recording your guess…</span>}
                    {commitState === "failed" && (
                      <span className="text-journal-stamp">
                        Your guess wasn't recorded — the reveal above is only local.
                        <button type="button" onClick={commitGuess}
                          className="ml-2 underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-ink no-tap">
                          try again
                        </button>
                      </span>
                    )}
                    {commitState !== "failed" && resolveState === "failed" && (
                      <span>
                        Your guess is counted, but the crowd field didn't load.
                        <button type="button" onClick={() => resolvePool(getAnonId())}
                          className="ml-2 underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-ink no-tap">
                          reload field
                        </button>
                      </span>
                    )}
                    {commitState !== "failed" && resolveState !== "failed" && anchorState === "anchoring" && guessProof && !guessProof.commit_tx && (
                      <span>writing the ledger proof behind your guess…</span>
                    )}
                    {commitState !== "failed" && resolveState !== "failed" && anchorState === "failed" && guessProof && !guessProof.commit_tx && (
                      <span className="text-journal-stamp">
                        Your guess counts, but its ledger timestamp didn't land — there's no proof link yet.
                        <button type="button" onClick={() => anchorGuess(guessProof.guess_id, getAnonId())}
                          className="ml-2 underline decoration-journal-stamp/40 underline-offset-2 hover:text-journal-ink no-tap">
                          retry proof
                        </button>
                      </span>
                    )}
                  </div>
                )}
                <WagerPanel
                  guessProof={guessProof}
                  poolResult={poolResult}
                  estimate={{ low: labour.pct?.low ?? 0, high: labour.pct?.high ?? 0 }}
                  claimState={claimState}
                  onClaim={claimPot}
                  poolKey={poolKey}
                  subject={product?.name}
                  reduce={reduce}
                  // The reveal bridge — the wager resolves into the next trace.
                  // The bottom "Trace another thing" action stays a utility
                  // line; the bridge speaks the point, at the moment it's
                  // true. reset() clears the flow so the next entry starts
                  // clean, and the trace route opens the scan home.
                  onTraceYours={() => { vibrate(10); reset(); navigate("/trace"); }}
                />

                {/* Publishing is opt-in and stays opt-in — but it used to be a
                    toggle in the far column, which is why the shared map
                    stayed empty. Offer it here, at the moment the trace
                    has just proved itself, with the reason attached. */}
                {shareMode === "private" && (
                  <div className="mt-4 max-w-md border border-dashed border-journal-rule bg-journal-card p-4">
                    <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
                      Let others see this one
                    </p>
                    <p className="mt-1.5 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                      Publish this trace to the Atlas — no photo, no account, just the route and the
                      numbers. Then anyone who traces the same thing can see they weren't the only
                      one.
                    </p>
                    <div className="mt-3">
                      <JournalButton
                        variant="secondary"
                        onClick={() => { vibrate(6); setShareMode("count"); setVisibility(true); }}
                      >
                        Publish to the Atlas
                      </JournalButton>
                    </div>
                  </div>
                )}
                <div className="mt-5 max-w-md">
                  <StoryCard
                    scanId={savedScanId}
                    productName={product.name}
                    routeCodes={routeCodes}
                    labourLine={`≈ ${formatMoney(labour.amount, currency)} to the people who made it`}
                    currency={currency}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="guess-box"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -10 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="mt-6 max-w-md border border-journal-rule bg-journal-card p-5 shadow-[0_10px_30px_-16px_rgba(30,27,22,0.3)]"
              >
                <p className="font-serif-display text-2xl text-journal-ink" style={displayFont}>
                  Guess first
                </p>
                <p className="mt-1 font-grotesk text-sm text-journal-ink-soft">
                  Out of the {formatMoney(price, currency, { minDigits: 0, maxDigits: 0 })} price, how much reached the people who made it?
                </p>
                {poolSize > 0 && (
                  <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp">
                    {poolSize} {poolSize === 1 ? "person has" : "people have"} already guessed this one
                  </p>
                )}
                <input
                  type="range"
                  min={1}
                  max={40}
                  step={1}
                  value={guess}
                  onChange={(e) => { const v = Number(e.target.value); tickGuess(v); setGuess(v); }}
                  aria-label="Guess the maker share percent"
                  className="mt-4 w-full cursor-pointer accent-journal-stamp"
                />
                <div className="mt-1 flex justify-between font-plexmono text-[10px] text-journal-ink-soft">
                  <span>1%</span>
                  <span className="font-medium text-journal-stamp">{guess}% · ≈{formatMoney((price * guess) / 100, currency)}</span>
                  <span>40%</span>
                </div>
                <div className="mt-4">
                  <JournalButton onClick={handleReveal}>
                    Reveal the split
                  </JournalButton>
                </div>
                <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
                  locked in first · compare with the crowd after the reveal
                </p>
                {deskPiece && (
                  <Link
                    to="/market"
                    state={{ desk: "scan", pieces: [deskPiece] }}
                    className="mt-3 inline-block font-grotesk text-sm text-journal-ink-soft underline decoration-journal-stamp underline-offset-4 hover:text-journal-ink"
                  >
                    Just check the price first →
                  </Link>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Actions / notes */}
        <div className="space-y-8">
          {!revealed && (
            <div className="max-w-md border border-dashed border-journal-rule bg-journal-card p-4">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
                the receipt stays sealed
              </p>
              <p className="mt-1.5 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
                I'll keep the split and crowd comparison closed until your guess is locked in.
              </p>
            </div>
          )}

          {/* Compare segmented control */}
          {revealed && (
          <div>
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-ink-soft">Compare</p>
            <div className="mt-2 inline-flex border border-journal-rule bg-journal-card p-0.5" role="group" aria-label="Compare split scenario">
              {[
                { id: false, label: "As sold" },
                { id: true, label: "A fairer version" },
              ].map((t) => (
                <button
                  key={String(t.id)}
                  type="button"
                  onClick={() => { vibrate(6); setCompareMode(t.id); }}
                  aria-pressed={compareMode === t.id}
                  className={`pressable min-h-[44px] px-4 py-2 font-grotesk text-sm no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
                    compareMode === t.id
                      ? "bg-journal-ink font-medium text-journal-paper"
                      : "text-journal-ink-soft hover:text-journal-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
              {perUnit.midLabel} per {currency === "SGD" ? "S$1" : "£1"} to makers · range {labour.pct.low}–{labour.pct.high}%
            </p>
            {compareMode && (
              <p className="mt-1 font-grotesk text-[12px] text-journal-ink-soft">
                {product.transparentAlternative.note}
              </p>
            )}
            {product.livingWage && product.livingWage.wageRisePct > 0 && !compareMode && (
              <p className="mt-2 max-w-md font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
                If factories in {product.livingWage.madeIn} paid a living wage, this price would rise by
                about {product.livingWage.retailRisePct}% —{" "}
                {formatMoney(price * product.livingWage.retailRisePct / 100, currency)} on{" "}
                {formatMoney(price, currency, { minDigits: 0, maxDigits: 0 })}.{" "}
                <span className="font-plexmono text-[9px] uppercase tracking-[0.08em]">
                  modelled estimate · {product.livingWage.source}
                </span>
              </p>
            )}
          </div>
          )}

          {/* Adjust what you paid */}
          <div>
            <button
              type="button"
              onClick={() => setEditingPrice((v) => !v)}
              className="font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            >
              {editingPrice ? "Done" : `Paid something else? Adjust ${formatMoney(basePrice, currency, { minDigits: 0, maxDigits: 0 })}`}
            </button>
            {editingPrice && (
              <div className="mt-3 max-w-md border border-journal-rule bg-journal-card p-4">
                <input
                  type="range"
                  min={minPrice}
                  max={maxPrice}
                  step={basePrice < 10 ? 0.25 : 1}
                  value={price}
                  onChange={(e) => { const v = parseFloat(e.target.value); tickPrice(v); setCustomPrice(v); }}
                  aria-label="Adjust the price you paid"
                  className="w-full cursor-pointer accent-journal-stamp"
                />
                <div className="mt-1 flex justify-between font-plexmono text-[10px] text-journal-ink-soft">
                  <span>{formatMoney(minPrice, currency, { minDigits: 0, maxDigits: 0 })}</span>
                  <span className="font-medium text-journal-ink">{formatMoney(price, currency)}</span>
                  <span>{formatMoney(maxPrice, currency, { minDigits: 0, maxDigits: 0 })}</span>
                </div>
                {customPrice != null && (
                  <button
                    type="button"
                    onClick={() => setCustomPrice(null)}
                    className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft underline no-tap"
                  >
                    Reset to {formatMoney(basePrice, currency)}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Margin notes — metric cards */}
          {revealed && (
          <>
          <div>
            <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-ink-soft">Margin notes</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {metrics.map((m) => (
                <div key={m.key} className="border border-journal-rule bg-journal-card p-3.5">
                  <p className="font-plexmono text-[9px] uppercase tracking-[0.14em] text-journal-ink-soft">{m.label}</p>
                  <p className="mt-1.5 font-serif-display text-2xl leading-none text-journal-ink" style={displayFont}>{m.value}</p>
                  <p className="mt-1.5 font-grotesk text-[12px] leading-snug text-journal-ink-soft">{m.everyday}</p>
                  <p className="mt-2 border-t border-dotted border-journal-rule pt-1.5 font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
                    {m.source} · {m.basis}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* CoinDrop — secondary interaction */}
          <div>
            <div className="flex items-baseline justify-between">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-ink-soft">
                Drop the 100 coins
              </p>
              <MarginNote tone="ink">each coin = 1% of the price</MarginNote>
            </div>
            <div className="mt-3 border border-journal-rule bg-journal-card p-4">
              <CoinDrop split={split} />
            </div>
          </div>
          </>
          )}

          {/* Share to Atlas + share image */}
          {revealed && (
          <div className="border-t border-journal-rule pt-5">
            {!isAuthenticated ? (
              <div className="border border-journal-rule bg-journal-card p-4">
                <p className="font-serif-display text-xl text-journal-ink" style={displayFont}>Keep this entry</p>
                <p className="mt-1 font-grotesk text-sm text-journal-ink-soft">Sign in to keep this entry — we'll write its story for you.</p>
                <div className="mt-3"><JournalButton onClick={navigateToLogin}>Sign in</JournalButton></div>
              </div>
            ) : (
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
              <span>
                <span className="font-grotesk text-sm font-medium text-journal-ink">Add this to the public Atlas</span>
                <span className="block font-grotesk text-[12px] text-journal-ink-soft">Anonymised — just this estimate, no photo needed.</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={shareMode !== "private"}
                onClick={() => { vibrate(6); setShareMode(shareMode === "private" ? "count" : "private"); setVisibility(shareMode === "private"); }}
                className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
                  shareMode !== "private" ? "border-journal-ink bg-journal-ink" : "border-journal-rule bg-journal-card"
                }`}
              >
                <motion.span
                  className="absolute top-0.5 h-5 w-5 rounded-full bg-journal-paper shadow"
                  animate={{ left: shareMode !== "private" ? 22 : 2 }}
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                />
              </button>
            </label>
            )}
            <div className="mt-4">
              <ShareReceipt />
            </div>
          </div>
          )}

          <div className="flex flex-wrap gap-4 border-t border-journal-rule pt-5">
            <JournalButton onClick={() => { vibrate(10); reset(); }}>Scan another thing</JournalButton>
            {revealed && <JournalButton variant="secondary" onClick={() => setProofOpen(true)}>Open the proof</JournalButton>}
            {revealed && (
              <JournalButton
                variant="secondary"
                onClick={() => navigate(`/field?object=${encodeURIComponent(fieldBriefQuery)}&autostart=1`)}
              >
                Compose field brief
              </JournalButton>
            )}
            <JournalButton variant="secondary" onClick={() => setAskOpen(true)}>Ask the brand</JournalButton>
          </div>
        </div>
      </div>

      <ProofDrawer open={proofOpen} onOpenChange={setProofOpen} />
      <AskBrandSheet open={askOpen} onClose={() => setAskOpen(false)} product={product} />
    </ScreenShell>
  );
}
