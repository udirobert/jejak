import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Download, ExternalLink, Fingerprint, Link2, Loader2, XCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { anchorDecision, checkAnchor, checkPasskeyOnchain, prewarmAnchor } from "@/lib/stellarDirect";
import {
  buildDecisionRecord,
  buildEnvelope,
  saveLocalDecision,
  sha256Hex,
  stableStringify,
  tamperedCopy,
  verifyPasskeySignature,
} from "@/lib/decisionReceipt";
import { buildReceiptUrl } from "@/lib/receiptLink";
import { encodePayTerms, payoutKeypair } from "@/lib/escrowPay";
import { vibrate } from "@/lib/haptics";
import Stamp from "./Stamp";
import MarginNote from "./MarginNote";
import PassportSign from "./PassportSign";

// The decision receipt — sealing a Price Desk scenario.
//
// Everything on the desk is editable and ephemeral on purpose. Sealing is the
// deliberate exception: freeze the inputs, the evidence basis and the verdict
// into one canonical record, write its fingerprint to the public ledger, and
// the scenario can be checked later — same record, same fingerprint; one penny
// different, a different fingerprint. The seal says what was assumed. It is
// not advice, and it is not the truth about the market.

export default function DecisionSeal({
  piece,
  mode,
  scenario,
  cost,
  wear,
  resell,
  stock,
  bench,
  cited,
  observed,
  evidenceKind,
  onSealChange,
}) {
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [sealed, setSealed] = useState(null);
  const [linkState, setLinkState] = useState("idle");
  const [error, setError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [tamper, setTamper] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [passkeySig, setPasskeySig] = useState(null);
  const [sigVerdict, setSigVerdict] = useState(null);
  const [onchain, setOnchain] = useState(null);
  const [askEnabled, setAskEnabled] = useState(false);
  const [askAmount, setAskAmount] = useState("");
  const [askWindow, setAskWindow] = useState("24");

  useEffect(() => {
    prewarmAnchor();
  }, []);

  const previewRecord = useMemo(
    () =>
      buildDecisionRecord({
        piece,
        mode,
        scenario,
        cost,
        wear,
        resell,
        stock,
        bench,
        cited,
        observed,
        evidenceKind,
        timestampISO: "(sealed time goes here)",
      }),
    [piece, mode, scenario, cost, wear, resell, stock, bench, cited, observed, evidenceKind]
  );

  const seal = async () => {
    vibrate([0, 10, 20, 10]);
    setBusy(true);
    setError(null);
    setVerifyResult(null);
    setTamper(false);
    // A new seal is a new record — the previous seal's signature speaks for
    // the old hash only and must never leak into this one's envelope.
    setPasskeySig(null);
    setSigVerdict(null);
    setOnchain(null);
    const record = buildDecisionRecord({
      piece,
      mode,
      scenario,
      cost,
      wear,
      resell,
      stock,
      bench,
      cited,
      observed,
      evidenceKind,
      timestampISO: new Date().toISOString(),
    });
    const canonicalJson = stableStringify(record);
    const hashHex = await sha256Hex(canonicalJson);
    const validateSealData = (data) => {
      // Never accept a malformed seal: the response must carry the hash memo
      // type and the anchorer's own recomputed fingerprint, identical to the
      // local one. Anything less means the record was not anchored — whatever
      // else happened instead. Better an honest failure than a false seal.
      const serverHash = typeof data?.recordHashHex === "string" ? data.recordHashHex : "";
      return Boolean(
        data &&
          data.ok &&
          data.hash &&
          data.memoType === "hash" &&
          /^[0-9a-f]{64}$/.test(serverHash) &&
          serverHash === hashHex,
      );
    };
    try {
      let data = null;
      let serverError = null;
      let direct = false;
      try {
        const res = await base44.functions.invoke("stellarMakerPayout", {
          action: "anchor_decision",
          pieceId: piece.id ?? piece.name,
          mode,
          canonicalJson,
        });
        if (validateSealData(res?.data)) {
          data = res.data;
        } else {
          serverError = res?.data?.error || "backend seal malformed";
        }
      } catch (invokeErr) {
        serverError = invokeErr?.message || "backend unreachable";
      }
      if (!data) {
        // The seal needs no jejak backend: the browser anchors directly
        // against public Stellar testnet infrastructure (see stellarDirect.js).
        try {
          const directData = await anchorDecision({
            canonicalJson,
            pieceId: piece.id ?? piece.name,
            mode,
          });
          if (!validateSealData(directData)) throw new Error("direct seal malformed");
          data = directData;
          direct = true;
        } catch (directErr) {
          throw new Error(
            `The ledger could not seal this right now — nothing was anchored. (${
              directErr?.message || serverError || "unknown"
            })`,
          );
        }
      }
      setSealed({
        record,
        canonicalJson,
        hashHex: data.recordHashHex || hashHex,
        direct,
        txHash: data.hash,
        ledger: data.ledger,
        explorerUrl:
          data.explorerUrl || `https://stellar.expert/explorer/testnet/tx/${data.hash}`,
      });
      try {
        saveLocalDecision({
          id: data.recordHashHex || hashHex,
          hashHex: data.recordHashHex || hashHex,
          txHash: data.hash,
          ledger: data.ledger || null,
          explorerUrl:
            data.explorerUrl || `https://stellar.expert/explorer/testnet/tx/${data.hash}`,
          pieceName: record.piece?.name || "",
          brand: record.piece?.brand || "",
          currency: record.piece?.currency || "GBP",
          mode: record.desk_mode || mode,
          verdict: record.verdict || null,
          sealedAt: record.sealed_at || new Date().toISOString(),
        });
      } catch {
        // Local history is a convenience; the sealed receipt above is the record.
      }
      vibrate([0, 30, 40, 60]);
      onSealChange?.(true);
    } catch (e) {
      setError(
        e?.message ||
          "Could not seal this right now — nothing was written. The scenario is unchanged."
      );
    } finally {
      setBusy(false);
    }
  };

  // Once the passkey has signed the sealed hash, ask the Stellar WebAuthn
  // verifier contract to check the same signature on-chain.
  useEffect(() => {
    if (!sealed || !passkeySig) return;
    let cancelled = false;
    setOnchain({ status: "pending" });
    (async () => {
      try {
        const data = await checkPasskeyOnchain(sealed.hashHex, passkeySig, {
          record: true,
        });
        if (cancelled) return;
        if (!data.ok) {
          setOnchain({ status: "error" });
        } else if (data.verified === false) {
          setOnchain({ status: "rejected", reason: data.reason });
        } else if (data.verified === true && data.txHash) {
          setOnchain({
            status: "verified",
            txHash: data.txHash,
            ledger: data.ledger || null,
            verifierContract: data.verifierContract || null,
            explorerUrl:
              data.explorerUrl ||
              `https://stellar.expert/explorer/testnet/tx/${data.txHash}`,
          });
        } else if (data.verified === true) {
          setOnchain({ status: "verified-no-tx", verifierContract: data.verifierContract || null });
        } else {
          setOnchain({ status: "error" });
        }
      } catch {
        if (!cancelled) setOnchain({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sealed, passkeySig]);

  const verify = async (tampered) => {
    if (!sealed) return;
    vibrate(8);
    setVerifying(true);
    try {
      const jsonToHash = tampered
        ? stableStringify(tamperedCopy(sealed.record))
        : sealed.canonicalJson;
      const recomputedHex = await sha256Hex(jsonToHash);
      // Verification is a public read — Horizon answers it directly.
      // No jejak backend is involved, so this keeps working even when
      // every jejak server is unreachable.
      const data = await checkAnchor(sealed.txHash, recomputedHex);
      setVerifyResult({
        matched: Boolean(data.verified),
        unverifiable: !data.verificationStatus || data.verificationStatus === "unverifiable",
        recomputedHex,
        onChainHashHex: data.onChainHashHex || null,
        tampered,
      });
      if (passkeySig) {
        const sv = await verifyPasskeySignature({
          receiptHashHex: recomputedHex,
          companion: passkeySig,
        });
        setSigVerdict({ ...sv, tampered });
      }
    } catch {
      setVerifyResult({
        matched: false,
        unverifiable: true,
        recomputedHex: null,
        onChainHashHex: null,
        tampered,
      });
    } finally {
      setVerifying(false);
    }
  };

  // One envelope, two ways out: the file for the archivist, the link for
  // everyone else. The link is the consumer path — the receipt travels inside
  // it, so a stranger can check it with nothing but a browser.
  const buildReceiptEnvelope = () => {
    if (!sealed) return null;
    return buildEnvelope({
      canonicalJson: sealed.canonicalJson,
      hashHex: sealed.hashHex,
      txHash: sealed.txHash,
      ledger: sealed.ledger,
      explorerUrl: sealed.explorerUrl,
      signatures: passkeySig
        ? [
            {
              ...passkeySig,
              ...(onchain?.status === "verified" && onchain.txHash
                ? {
                    onchain: {
                      verifier_contract: onchain.verifierContract,
                      tx_hash: onchain.txHash,
                      ledger: onchain.ledger,
                    },
                  }
                : {}),
            },
          ]
        : [],
    });
  };

  const download = () => {
    const payload = buildReceiptEnvelope();
    if (!payload) return;
    vibrate(6);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jejak-decision-${piece.id ?? "piece"}-${mode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = async () => {
    const payload = buildReceiptEnvelope();
    if (!payload || linkState === "working") return;
    vibrate(6);
    setLinkState("working");
    try {
      let url = await buildReceiptUrl(payload);
      if (askEnabled && Number(askAmount) > 0) {
        // The ask rides outside the sealed receipt — it is this listing's
        // terms, not part of the decision record. The payout key is this
        // browser's own testnet account; the seller collects from here.
        const kp = await payoutKeypair();
        const terms = encodePayTerms({
          currency: piece?.currency || "GBP",
          amount: Number(askAmount),
          address: kp.publicKey(),
          windowHours: Number(askWindow),
        });
        url = `${url}&pay=${terms}`;
      }
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // Clipboard API can refuse outside a direct gesture chain — fall back
        // to the hidden-textarea copy path before giving up.
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setLinkState("copied");
      setTimeout(() => setLinkState("idle"), 4000);
    } catch {
      setLinkState("failed");
      setTimeout(() => setLinkState("idle"), 4000);
    }
  };

  const focusScrim = busy ? (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduce ? 0 : 0.4 }}
      className="fixed inset-0 z-40 bg-journal-ink/40"
      aria-hidden="true"
    />
  ) : null;

  if (!sealed) {
    return (
      <div
        className={`mt-3 border border-dashed border-journal-rule p-3 transition-colors ${
          busy
            ? "relative z-50 border-journal-stamp/50 bg-journal-card shadow-[0_18px_50px_-18px_rgba(30,27,22,0.5)]"
            : "bg-journal-card/60"
        }`}
      >
        {focusScrim}
        <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
          Seal this decision
        </p>
        <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
          Everything on this desk is yours to change — sealing is the one act that isn&apos;t. I
          freeze this exact scenario — the prices, your assumptions, the verdict — and write its
          fingerprint to a public ledger nobody can edit. It says what you assumed, not what is
          true.
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={seal}
            disabled={busy}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-journal-stamp px-4 py-2 font-grotesk text-sm font-medium text-journal-stamp transition hover:-translate-y-px hover:bg-journal-stamp hover:text-journal-paper disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Fingerprint size={14} />}
            {busy ? "Sealing…" : "Seal this decision"}
          </button>
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="min-h-[44px] font-grotesk text-sm text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink"
          >
            {showJson ? "Hide the record" : "Read what would be sealed"}
          </button>
        </div>
        {error && (
          <p className="mt-2 font-grotesk text-sm text-journal-stamp">{error}</p>
        )}
        {showJson && (
          <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-all border border-journal-rule bg-journal-paper p-2 font-mono text-[10px] leading-relaxed text-journal-ink-soft">
            {stableStringify(previewRecord)}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 border border-journal-rule bg-journal-paper p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
            Sealed · this exact scenario
          </p>
          <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink">
            Edit the desk all you like — this seal belongs to the scenario as it was. Three steps
            make it yours:
          </p>
        </div>
        <Stamp
          animate
          shape="circle"
          country="Sealed"
          code="XLM"
          date={sealed.ledger ? `LEDGER ${sealed.ledger}` : "TESTNET"}
          rotation={-8}
        />
      </div>

      <div className="mt-3 space-y-3 border-t border-journal-rule pt-3">
        {/* step 1 — sealed (always done in this state) */}
        <div className="flex items-start gap-2.5">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-journal-stamp" />
          <div className="min-w-0">
            <p className="font-grotesk text-[13px] font-medium leading-snug text-journal-ink">
              Sealed — the fingerprint is on the ledger
              {sealed.ledger ? <span className="text-journal-ink-soft"> · ledger {sealed.ledger}</span> : null}
            </p>
            <a
              href={sealed.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp underline decoration-journal-stamp/40 underline-offset-2 no-tap hover:text-journal-ink"
            >
              open the transaction <ExternalLink size={11} />
            </a>
            {sealed.direct && (
              <p className="mt-1 font-grotesk text-[11px] leading-snug text-journal-ink-soft">
                Sealed from your browser with its own testnet account — jejak&apos;s server wasn&apos;t needed.
              </p>
            )}
          </div>
        </div>

        {/* step 2 — sign it */}
        <div className="flex items-start gap-2.5">
          {passkeySig ? (
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-journal-stamp" />
          ) : (
            <span className="mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border border-journal-stamp font-plexmono text-[9px] font-bold text-journal-stamp">
              2
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className={`font-grotesk text-[13px] font-medium leading-snug ${passkeySig ? "text-journal-ink" : "text-journal-ink"}`}>
              {passkeySig ? "Signed — it's yours, not just ours" : "Sign it with your passport — then it's yours, not just ours"}
            </p>
            <div className="mt-1.5">
              <PassportSign
                embedded
                key={sealed.hashHex}
                recordHash={sealed.hashHex}
                label={`${mode} decision`}
                kind="decision"
                onSigned={(action) => {
                  setSigVerdict(null);
                  setPasskeySig(action?.passkeySignature || null);
                }}
              />
            </div>
            {passkeySig && onchain && (
              <p className="mt-1.5 font-grotesk text-[12px] leading-snug text-journal-ink-soft">
                {onchain.status === "pending" && (
                  <>
                    <Loader2 size={11} className="mr-1 inline animate-spin" />
                    Asking the Stellar verifier contract to check your signature…
                  </>
                )}
                {onchain.status === "verified" && (
                  <>
                    Checked on-chain — the Stellar WebAuthn verifier contract accepted your passkey
                    signature.{" "}
                    <a
                      href={onchain.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-journal-stamp underline-offset-2 hover:text-journal-ink"
                    >
                      open the verification transaction <ExternalLink size={10} className="inline" />
                    </a>
                  </>
                )}
                {onchain.status === "verified-no-tx" &&
                  "The verifier contract accepts this signature (read-only check; no transaction was recorded)."}
                {onchain.status === "rejected" &&
                  "The verifier contract rejected this signature."}
                {onchain.status === "error" &&
                  "Couldn't reach the verifier contract — the signature is unchecked on-chain for now."}
              </p>
            )}
          </div>
        </div>

        {/* step 3 — keep the receipt */}
        <div className="flex items-start gap-2.5">
          {passkeySig ? (
            <span className="mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border border-journal-ink/50 font-plexmono text-[9px] font-bold text-journal-ink">
              3
            </span>
          ) : (
            <span className="mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border border-journal-ink/25 font-plexmono text-[9px] text-journal-ink-soft/70">
              3
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <button
                type="button"
                onClick={copyLink}
                disabled={linkState === "working"}
                className="inline-flex min-h-[40px] items-center gap-1 font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp disabled:opacity-50"
              >
                {linkState === "copied" ? <CheckCircle2 size={13} /> : linkState === "working" ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
                {linkState === "copied" ? "Link copied" : linkState === "failed" ? "Copy failed — try the file" : "Copy the checkable link"}
              </button>
              <button
                type="button"
                onClick={download}
                className="inline-flex min-h-[40px] items-center gap-1 font-grotesk text-sm text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink"
              >
                <Download size={13} />
                {passkeySig ? "or keep the file — signed by your passport" : "or keep the file — unsigned yet"}
              </button>
            </div>
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setAskEnabled((v) => !v)}
                className="font-plexmono text-[11px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink"
              >
                {askEnabled ? "remove the asking price" : "selling it on? attach an asking price"}
              </button>
              {askEnabled && (
                <div className="mt-2 border border-journal-ink/15 bg-journal-card/50 px-3 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <label className="flex items-center gap-1.5 font-plexmono text-[11px] text-journal-ink-soft">
                      {piece?.currency || "GBP"}
                      <input
                        type="number"
                        min="1"
                        step="0.5"
                        value={askAmount}
                        onChange={(e) => setAskAmount(e.target.value)}
                        placeholder="14"
                        className="w-20 border border-journal-ink/30 bg-journal-paper px-2 py-1 font-plexmono text-[11px] text-journal-ink"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 font-plexmono text-[11px] text-journal-ink-soft">
                      buyer protection
                      <select
                        value={askWindow}
                        onChange={(e) => setAskWindow(e.target.value)}
                        className="border border-journal-ink/30 bg-journal-paper px-1.5 py-1 font-plexmono text-[11px] text-journal-ink"
                      >
                        <option value="0.25">15 min — demo</option>
                        <option value="24">24 hours</option>
                        <option value="168">7 days</option>
                      </select>
                    </label>
                  </div>
                  <p className="mt-2 font-plexmono text-[11px] leading-relaxed text-journal-ink-soft/80">
                    The buyer pays through the receipt: escrowed on Stellar testnet at a live
                    oracle rate, pullable-back by them until the window closes, yours to collect
                    after — straight into this browser&apos;s payout account. Their protection is
                    real; yours is the honest gap — there is no referee on-chain yet.
                  </p>
                </div>
              )}
            </div>
            <p className="mt-1 font-plexmono text-[11px] leading-relaxed text-journal-ink-soft/80">
              Buying with someone else&apos;s money — or ever planning to resell? Send them the
              link. It opens straight into the check — no account, no upload; the receipt travels
              inside the link itself, and the check asks the public ledger, not jejak. It still
              passes if jejak is gone.
            </p>
            <p className="mt-1 font-plexmono text-[11px] leading-relaxed text-journal-ink-soft/80">
              The file checks itself too:{" "}
              <a
                href="https://github.com/udirobert/jejak"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-journal-ink"
              >
                clone the repo
              </a>
              , run{' '}
              <span className="text-journal-ink">
                node scripts/verify-receipt.mjs path/to/receipt.json
              </span>{' '}
              — or <span className="text-journal-ink">examples/sample-receipt.json</span> for the
              signed example.
            </p>
          </div>
        </div>
      </div>

      <details className="mt-3 font-mono text-[10px] text-journal-ink-soft">
        <summary className="cursor-pointer select-none font-plexmono uppercase tracking-[0.12em] text-journal-ink-soft/80 hover:text-journal-ink">
          the proof, in full
        </summary>
        <div className="mt-1 space-y-0.5">
          <p className="break-all">
            <span className="text-journal-ink-soft/70">fingerprint:</span> {sealed.hashHex}
          </p>
          <p className="break-all">
            <span className="text-journal-ink-soft/70">transaction:</span> {sealed.txHash}
          </p>
        </div>
      </details>

      <div className="mt-3 border-t border-dashed border-journal-rule pt-2.5">
        <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/80">
          now try to break it
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            disabled={verifying}
            onClick={() => { setTamper(false); verify(false); }}
            className="inline-flex min-h-[40px] items-center gap-1.5 font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp disabled:opacity-50"
          >
            {verifying && !tamper ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
            Check the fingerprint
          </button>
          <button
            type="button"
            disabled={verifying}
            onClick={() => { const next = !tamper; setTamper(next); verify(next); }}
            className="inline-flex min-h-[40px] items-center gap-1 font-grotesk text-sm text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink disabled:opacity-50"
          >
            {tamper ? "Back to the real record" : "Change one penny"}
          </button>
        </div>
      </div>

      {verifyResult && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-2 border p-2.5 font-grotesk text-[13px] leading-relaxed ${
            verifyResult.matched
              ? "border-journal-rule bg-journal-card text-journal-ink"
              : verifyResult.unverifiable
                ? "border-dashed border-journal-rule bg-journal-card/60 text-journal-ink-soft"
                : "border-journal-stamp bg-journal-card text-journal-ink"
          }`}
        >
          {verifyResult.matched ? (
            <p>
              <CheckCircle2 size={13} className="mr-1 inline text-journal-stamp" />
              Match — the record in front of you is exactly what was sealed, down to the penny.
            </p>
          ) : verifyResult.unverifiable ? (
            <p>The ledger couldn&apos;t be reached — the check is indeterminate right now, not failed.</p>
          ) : (
            <p>
              <XCircle size={13} className="mr-1 inline text-journal-stamp" />
              {verifyResult.tampered
                ? "No match — one penny changed and the fingerprint broke. That is the whole point: edit anything and the seal no longer speaks for it."
                : "No match — this record is not what was sealed."}
            </p>
          )}
        </motion.div>
      )}

      {sigVerdict && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-2 border p-2.5 font-grotesk text-[13px] leading-relaxed ${
            sigVerdict.ok
              ? "border-journal-rule bg-journal-card text-journal-ink"
              : "border-journal-stamp bg-journal-card text-journal-ink"
          }`}
        >
          {sigVerdict.ok ? (
            <p>
              <CheckCircle2 size={13} className="mr-1 inline text-journal-stamp" />
              Passport signature verifies — your passkey signed exactly this receipt. Check it
              yourself: the receipt JSON carries everything needed.
            </p>
          ) : (
            <p>
              <XCircle size={13} className="mr-1 inline text-journal-stamp" />
              {sigVerdict.tampered
                ? "The passport signature breaks too — one penny changed and even your own key no longer speaks for it."
                : `Passport signature does not verify — ${sigVerdict.reason || "the record changed"}.`}
            </p>
          )}
        </motion.div>
      )}

      <div className="mt-2">
        <MarginNote tone="stamp">what you assumed, kept honest</MarginNote>
      </div>
    </div>
  );
}
