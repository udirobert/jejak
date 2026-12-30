import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  extractCanonicalJson,
  sha256Hex,
  verifyPasskeySignature,
} from "@/lib/decisionReceipt";
import {
  receiptBanner,
  BANNER_COPY,
  recordSummary,
} from "@/lib/verifyReceiptPage";
import { payloadFromHash, decodeReceiptPayload } from "@/lib/receiptLink";
import { formatMoney } from "@/lib/money";
import { checkPasskeyOnchain } from "@/lib/stellarDirect";
import { vibrate, HAPTIC, coinClink } from "@/lib/haptics";
import ScreenShell from "@/components/ScreenShell";
import EscrowPanel, { EscrowCollections } from "@/components/journal/EscrowPanel";
import { payTermsFromHash } from "@/lib/escrowPay";
import sampleReceipt from "../../examples/sample-receipt.json";

// /verify — the second-party ceremony. A friend, partner, parent or resale
// buyer who was sent a decision receipt checks it here: no account, and no
// jejak trust required — the ledger lookup and the verifier contract are
// public infrastructure.
//
// Design spec: docs/receipt-artifact.md. The ceremony order is deliberate —
// the artefact first, then the checks land one at a time in trust order, and
// the verdict stamps last, after the evidence. Never the reverse.
//
// The file/link payload is untrusted input: capped, parsed defensively, and
// only validated 64-hex transaction hashes ever reach a URL or an API call.

const HORIZON_TX = "https://horizon-testnet.stellar.org/transactions/";
const MAX_FILE_BYTES = 200 * 1024;
const TX_RE = /^[0-9a-f]{64}$/;

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };


function formatSealedAt(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toUTCString().replace(/:\d{2} GMT$/, " GMT");
}

function memoBase64ToHex(b64) {
  try {
    const bin = atob(b64);
    let out = "";
    for (let i = 0; i < bin.length; i++) out += bin.charCodeAt(i).toString(16).padStart(2, "0");
    return out;
  } catch {
    return null;
  }
}

async function checkLedger(txHash, fingerprint) {
  if (!TX_RE.test(txHash || "")) {
    return { state: "unavailable", reason: "no valid transaction reference in the file" };
  }
  try {
    const res = await fetch(`${HORIZON_TX}${txHash}`);
    if (!res.ok) return { state: "unavailable", reason: `Horizon returned ${res.status}` };
    const tx = await res.json();
    const memoHex = memoBase64ToHex(tx.memo || "");
    return {
      state: memoHex === fingerprint ? "pass" : "fail",
      ledger: tx.ledger,
      closedAt: tx.created_at,
      anchoredBy: tx.source_account,
      txHash,
    };
  } catch (e) {
    return { state: "unavailable", reason: String(e?.message || e).slice(0, 120) };
  }
}

function Row({ ok, children, index }) {
  const reduce = useReducedMotion();
  const mark = ok === true ? "✓" : ok === false ? "✗" : "!";
  const cls = ok === true
    ? "text-journal-materials"
    : ok === false
      ? "text-journal-stamp"
      : "text-journal-labour";
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 28, delay: reduce ? 0 : index * 0.08 }}
      className="flex items-start gap-2 font-plexmono text-[12px] leading-relaxed"
    >
      <span className={`mt-px shrink-0 ${cls}`}>{mark}</span>
      <span className="min-w-0 text-journal-ink-soft">{children}</span>
    </motion.li>
  );
}

export default function VerifyReceipt() {
  const inputRef = useRef(null);
  const reduce = useReducedMotion();
  const [result, setResult] = useState(null); // {status:"bad-file"|"bad-link"|"checking"|"checked", ...}
  const [fromLink, setFromLink] = useState(false);
  // Payment terms ride the same hash as the receipt (`&pay=`) — per-listing,
  // deliberately outside the sealed record.
  const payTerms = useMemo(() => payTermsFromHash(window.location.hash), []);

  const analyse = async (parsed, opts = {}) => {
    let canonicalJson;
    try {
      canonicalJson = extractCanonicalJson(parsed);
    } catch {
      setResult({ status: opts.fromLink ? "bad-link" : "bad-file" });
      return;
    }
    const record = parsed.receipt || parsed;
    // The artefact renders first — evidence follows in trust order.
    setResult({ status: "checking", record, fingerprintState: null, ledger: null, sigResults: null, banner: null });

    const fingerprint = await sha256Hex(canonicalJson);
    const custody = parsed.chain_of_custody || {};
    const claimedHex = typeof custody.sha256_hex === "string" ? custody.sha256_hex.toLowerCase() : null;
    const claimedOk = !claimedHex || claimedHex === fingerprint;
    const fingerprintState = claimedOk ? "pass" : "fail";
    setResult((r) => (r ? { ...r, fingerprint, fingerprintState } : r));

    const txHash = custody.stellar_testnet?.tx_hash;
    const ledger = await checkLedger(txHash, fingerprint);
    setResult((r) => (r ? { ...r, ledger } : r));

    const sigs = Array.isArray(parsed.signatures) ? parsed.signatures : [];
    const sigResults = [];
    for (const sig of sigs) {
      const local = await verifyPasskeySignature({ receiptHashHex: fingerprint, companion: sig });
      let onchain = { state: "unreachable", reason: "not attempted" };
      try {
        const d = await checkPasskeyOnchain(fingerprint, sig, { record: false });
        if (d?.ok && d.verified === true) {
          onchain = { state: "accept", txHash: TX_RE.test(d.txHash || "") ? d.txHash : null };
        } else if (d?.ok && d.verified === false) {
          onchain = { state: "reject", reason: d.reason || "rejected" };
        } else {
          onchain = { state: "unreachable", reason: d?.error || "the verifier contract could not be reached" };
        }
      } catch (e) {
        onchain = { state: "unreachable", reason: String(e?.message || e).slice(0, 120) };
      }
      sigResults.push({ local: local.ok ? "pass" : "fail", localReason: local.reason, onchain });
      setResult((r) => (r ? { ...r, sigResults: [...sigResults] } : r));
    }
    if (sigs.length === 0) setResult((r) => (r ? { ...r, sigResults: [] } : r));

    const banner = receiptBanner({
      fingerprint: fingerprintState,
      ledger: ledger.state,
      signatures: sigResults.map((s) => ({
        local: s.local,
        onchain: s.onchain.state === "accept" ? "accept" : s.onchain.state === "reject" ? "reject" : "unreachable",
      })),
    });
    setResult((r) => (r ? { ...r, status: "checked", banner } : r));
    vibrate(HAPTIC.stamp);
    if (banner === "checks-out") coinClink();
  };

  // A receipt riding in the URL hash checks itself — no buttons, no forms.
  useEffect(() => {
    const payload = payloadFromHash(window.location.hash);
    if (!payload) return;
    setFromLink(true);
    decodeReceiptPayload(payload)
      .then((envelope) => analyse(envelope, { fromLink: true }))
      .catch(() => setResult({ status: "bad-link" }));
     
  }, []);

  const onFile = async (file) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setResult({ status: "bad-file" });
      return;
    }
    try {
      analyse(JSON.parse(await file.text()));
    } catch {
      setResult({ status: "bad-file" });
    }
  };

  const summary = useMemo(() => {
    if (!result?.record) return null;
    const currency = result.record?.piece?.currency || "GBP";
    return recordSummary(result.record, (minor) => formatMoney(minor / 100, currency));
  }, [result?.record]);

  const checking = result?.status === "checking";
  const settled = result?.status === "checked";
  const rowsReady = result && result.status !== "bad-file" && result.status !== "bad-link";

  return (
    <ScreenShell section="Receipt check" showCurrency={false} showHelp={false}>
    <div className="mx-auto max-w-xl px-5 py-10">
      <h1 className="font-serif-display text-3xl text-journal-ink" style={displayFont}>
        Check a receipt
      </h1>

      {!result && (
        <>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-journal-ink-soft">
            Someone sealed a buying decision and sent you the receipt. Choose the file — or open
            the link they sent — to see what they assumed, when it was sealed, and whether it
            has changed since.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="border border-journal-ink bg-journal-ink px-4 py-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-paper transition-colors hover:bg-journal-ink/90"
            >
              Choose receipt file
            </button>
            <button
              type="button"
              onClick={() => analyse(sampleReceipt)}
              className="border border-journal-ink/30 px-4 py-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink transition-colors hover:border-journal-ink/60"
            >
              Try the sample receipt
            </button>
          </div>
        </>
      )}

      {result?.status === "bad-file" && (
        <p className="mt-8 border border-journal-stamp/40 bg-journal-stamp/5 px-4 py-3 text-sm text-journal-stamp">
          That file isn&apos;t a jejak decision receipt.
        </p>
      )}
      {result?.status === "bad-link" && (
        <p className="mt-8 border border-journal-stamp/40 bg-journal-stamp/5 px-4 py-3 text-sm text-journal-stamp">
          That link doesn&apos;t hold a readable receipt — it may have been cut short when it was
          copied. Ask for the file instead.
        </p>
      )}

      {rowsReady && summary && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
          className="mt-8 border border-journal-ink/15 bg-journal-card/60 px-5 py-5 shadow-[0_1px_0_rgba(0,0,0,0.04)]"
        >
          {summary.title && (
            <p className="font-serif-display text-lg text-journal-ink" style={displayFont}>
              {summary.title}
            </p>
          )}
          <p className="mt-1 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft/70">
            {[summary.mode && `${summary.mode} desk`, summary.sealedAt && `sealed ${formatSealedAt(summary.sealedAt)}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {summary.inputs.length > 0 && (
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
              {summary.inputs.map((r) => (
                <div key={r.label} className="flex justify-between gap-3 font-plexmono text-[11px]">
                  <dt className="text-journal-ink-soft/80">{r.label}</dt>
                  <dd className="text-right text-journal-ink">{r.text}</dd>
                </div>
              ))}
            </dl>
          )}
          {summary.verdict.length > 0 && (
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 border-t border-journal-ink/10 pt-3 sm:grid-cols-2">
              {summary.verdict.map((r) => (
                <div key={r.label} className="flex justify-between gap-3 font-plexmono text-[11px]">
                  <dt className="text-journal-ink-soft/80">{r.label}</dt>
                  <dd className="text-right text-journal-ink">{r.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </motion.div>
      )}

      {rowsReady && (
        <div className="mt-8">
          <ul className="space-y-2">
            {result.fingerprintState && (
              <Row index={0} ok={result.fingerprintState === "pass"}>
                {result.fingerprintState === "pass"
                  ? "The receipt matches its fingerprint"
                  : "The receipt has been changed since it was sealed"}
              </Row>
            )}
            {result.ledger && (
              <Row index={1} ok={result.ledger.state === "pass" ? true : result.ledger.state === "fail" ? false : null}>
                {result.ledger.state === "pass" && (
                  <>
                    That fingerprint is on Stellar testnet · ledger {result.ledger.ledger} ·{" "}
                    {new Date(result.ledger.closedAt).toUTCString()}
                    {result.ledger.txHash && (
                      <>
                        {" · "}
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${result.ledger.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="underline underline-offset-2 hover:text-journal-ink"
                        >
                          transaction
                        </a>
                      </>
                    )}
                  </>
                )}
                {result.ledger.state === "fail" && "The ledger holds a different fingerprint"}
                {result.ledger.state === "unavailable" && "Couldn't check the ledger"}
              </Row>
            )}
            {result.sigResults && result.sigResults.length === 0 && result.ledger && (
              <Row index={2} ok={null}>No signature — anchored only</Row>
            )}
            {result.sigResults?.map((s, i) => (
              <React.Fragment key={i}>
                <Row index={2 + i * 2} ok={s.local === "pass" ? true : false}>
                  {s.local === "pass"
                    ? "The signature matches the key in this receipt"
                    : "The signature does not match"}
                </Row>
                <Row index={3 + i * 2} ok={s.onchain.state === "accept" ? true : s.onchain.state === "reject" ? false : null}>
                  {s.onchain.state === "accept" && (
                    <>
                      The Stellar verifier contract accepts the signature
                      {s.onchain.txHash && (
                        <>
                          {" · "}
                          <a
                            href={`https://stellar.expert/explorer/testnet/tx/${s.onchain.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-2 hover:text-journal-ink"
                          >
                            verification transaction
                          </a>
                        </>
                      )}
                    </>
                  )}
                  {s.onchain.state === "reject" && "The Stellar verifier contract rejects the signature"}
                  {s.onchain.state === "unreachable" && "Couldn't reach the verifier contract"}
                </Row>
              </React.Fragment>
            ))}
          </ul>
          {checking && (
            <p className="mt-3 font-plexmono text-[11px] text-journal-ink-soft/70">Checking…</p>
          )}
        </div>
      )}

      {settled && result.banner && (
        <>
          <motion.p
            initial={reduce ? false : { opacity: 0, scale: 1.35, rotate: -4 }}
            animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
            transition={{ type: "spring", stiffness: 320, damping: 17 }}
            className={`mt-8 inline-block border-2 px-5 py-3 font-serif-display text-2xl ${
              result.banner === "checks-out"
                ? "border-journal-materials/60 bg-journal-materials/10 text-journal-materials"
                : result.banner === "fails"
                  ? "border-journal-stamp/60 bg-journal-stamp/5 text-journal-stamp"
                  : "border-journal-labour/60 bg-journal-labour/10 text-journal-labour"
            }`}
            style={displayFont}
          >
            {BANNER_COPY[result.banner]}
          </motion.p>

          <div className="mt-6 border-l-2 border-journal-ink/20 pl-4">
            <p className="text-[12px] leading-relaxed text-journal-ink-soft">
              <span className="font-medium text-journal-ink">What this proves:</span> this exact
              record — every figure above — existed by that ledger time and has not changed since.
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-journal-ink-soft/85">
              <span className="font-medium text-journal-ink-soft">What it does not:</span> who made
              it, whether the assumptions came true, or anything about the garment itself.
            </p>
          </div>

          <p className="mt-5 text-[12px] leading-relaxed text-journal-ink-soft/80">
            These checks read the Stellar ledger and the verifier contract — public infrastructure,
            not jejak&apos;s servers. They would pass with jejak gone.
            {fromLink && " The receipt itself travelled inside the link; it never leaves this browser."}
          </p>

          {result.ledger?.anchoredBy && (
            <p className="mt-4 break-all font-plexmono text-[10px] text-journal-ink-soft/60">
              anchored by account {result.ledger.anchoredBy}
            </p>
          )}

          {payTerms && result.banner === "checks-out" && (
            <EscrowPanel terms={payTerms} receiptHashHex={result.fingerprint || null} />
          )}
          {payTerms && result.banner !== "checks-out" && (
            <p className="mt-6 border border-journal-ink/15 px-4 py-3 text-[12px] leading-relaxed text-journal-ink-soft">
              The seller attached an asking price to this link — but payment is only offered when
              the receipt checks out, and this one doesn&apos;t. That is the point of paying
              through the receipt.
            </p>
          )}

          <div className="mt-10 border-t border-journal-ink/15 pt-6">
            <p className="text-sm text-journal-ink-soft">
              Decision receipts are what jejak makes.{" "}
              <a href="/" className="font-medium text-journal-ink underline underline-offset-2 hover:text-journal-stamp">
                Seal your own decisions
              </a>{" "}
              — free, no account.
            </p>
          </div>
        </>
      )}
      <EscrowCollections />
    </div>
    </ScreenShell>
  );
}
