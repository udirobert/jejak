import React, { useMemo, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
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
import { formatMoney } from "@/lib/money";
import sampleReceipt from "../../examples/sample-receipt.json";

// /verify — the second-party page. A friend, partner or parent who was sent
// a decision receipt checks it here: no account, no jejak trust required for
// the cryptographic checks (the ledger lookup and the verifier contract are
// public infrastructure).
//
// The file is untrusted input: capped at 200KB, parsed defensively, and only
// validated 64-hex transaction hashes ever reach a URL or an API call.

const HORIZON_TX = "https://horizon-testnet.stellar.org/transactions/";
const MAX_FILE_BYTES = 200 * 1024;
const TX_RE = /^[0-9a-f]{64}$/;

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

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

function Row({ ok, children }) {
  const mark = ok === true ? "✓" : ok === false ? "✗" : "!";
  const cls = ok === true
    ? "text-journal-materials"
    : ok === false
      ? "text-journal-stamp"
      : "text-journal-labour";
  return (
    <li className="flex items-start gap-2 font-plexmono text-[12px] leading-relaxed">
      <span className={`mt-px shrink-0 ${cls}`}>{mark}</span>
      <span className="min-w-0 text-journal-ink-soft">{children}</span>
    </li>
  );
}

export default function VerifyReceipt() {
  const inputRef = useRef(null);
  const [result, setResult] = useState(null); // {status:"bad-file"} | {status:"checked", ...}
  const [checking, setChecking] = useState(false);

  const analyse = async (parsed) => {
    setChecking(true);
    try {
      let canonicalJson;
      try {
        canonicalJson = extractCanonicalJson(parsed);
      } catch {
        setResult({ status: "bad-file" });
        return;
      }
      const fingerprint = await sha256Hex(canonicalJson);
      const custody = parsed.chain_of_custody || {};
      const claimedHex = typeof custody.sha256_hex === "string" ? custody.sha256_hex.toLowerCase() : null;
      const claimedOk = !claimedHex || claimedHex === fingerprint;
      const fingerprintState = claimedOk ? "pass" : "fail";

      const txHash = custody.stellar_testnet?.tx_hash;
      const ledger = await checkLedger(txHash, fingerprint);

      const sigs = Array.isArray(parsed.signatures) ? parsed.signatures : [];
      const sigResults = [];
      for (const sig of sigs) {
        const local = await verifyPasskeySignature({ receiptHashHex: fingerprint, companion: sig });
        let onchain = { state: "unreachable", reason: "not attempted" };
        try {
          const res = await base44.functions.invoke("stellarFeeRelayer", {
            action: "verify_passkey_onchain",
            receiptHashHex: fingerprint,
            companion: {
              publicKey: sig.publicKey,
              authenticatorData: sig.authenticatorData,
              clientDataJSON: sig.clientDataJSON,
              signature: sig.signature,
            },
          });
          const d = res?.data || res;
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
      }

      const banner = receiptBanner({
        fingerprint: fingerprintState,
        ledger: ledger.state,
        signatures: sigResults.map((s) => ({
          local: s.local,
          onchain: s.onchain.state === "accept" ? "accept" : s.onchain.state === "reject" ? "reject" : "unreachable",
        })),
      });
      setResult({
        status: "checked",
        record: parsed.receipt || parsed,
        fingerprint,
        fingerprintState,
        ledger,
        sigResults,
        banner,
      });
    } finally {
      setChecking(false);
    }
  };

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
    if (result?.status !== "checked") return null;
    const currency = result.record?.piece?.currency || "GBP";
    return recordSummary(result.record, (minor) => formatMoney(minor / 100, currency));
  }, [result]);

  return (
    <div className="min-h-screen bg-journal-paper">
    <div className="mx-auto max-w-xl px-5 py-10">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.2em] text-journal-ink-soft/70">
        jejak · receipt check
      </p>
      <h1 className="mt-2 font-serif-display text-3xl text-journal-ink" style={displayFont}>
        Check a receipt
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-journal-ink-soft">
        Someone sealed a buying decision and sent you the receipt. Choose the file to see
        what they assumed, when it was sealed, and whether it has changed since.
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

      {checking && (
        <p className="mt-8 font-plexmono text-[12px] text-journal-ink-soft">Checking…</p>
      )}

      {result?.status === "bad-file" && (
        <p className="mt-8 border border-journal-stamp/40 bg-journal-stamp/5 px-4 py-3 text-sm text-journal-stamp">
          That file isn&apos;t a jejak decision receipt.
        </p>
      )}

      {result?.status === "checked" && (
        <div className="mt-8">
          <p
            className={`border px-4 py-3 font-serif-display text-xl ${
              result.banner === "checks-out"
                ? "border-journal-materials/40 bg-journal-materials/10 text-journal-materials"
                : result.banner === "fails"
                  ? "border-journal-stamp/40 bg-journal-stamp/5 text-journal-stamp"
                  : "border-journal-labour/50 bg-journal-labour/10 text-journal-labour"
            }`}
            style={displayFont}
          >
            {BANNER_COPY[result.banner]}
          </p>

          <ul className="mt-5 space-y-2">
            <Row ok={result.fingerprintState === "pass"}>
              {result.fingerprintState === "pass"
                ? "The receipt matches its fingerprint"
                : "The receipt has been changed since it was sealed"}
            </Row>
            <Row ok={result.ledger.state === "pass" ? true : result.ledger.state === "fail" ? false : null}>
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
            {result.sigResults.length === 0 && <Row ok={null}>No signature — anchored only</Row>}
            {result.sigResults.map((s, i) => (
              <React.Fragment key={i}>
                <Row ok={s.local === "pass" ? true : false}>
                  {s.local === "pass"
                    ? "The signature matches the key in this receipt"
                    : "The signature does not match"}
                </Row>
                <Row ok={s.onchain.state === "accept" ? true : s.onchain.state === "reject" ? false : null}>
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

          {summary && (
            <div className="mt-8 border-t border-journal-ink/15 pt-5">
              {summary.title && (
                <p className="font-serif-display text-lg text-journal-ink" style={displayFont}>
                  {summary.title}
                </p>
              )}
              <p className="mt-1 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft/70">
                {[summary.mode && `${summary.mode} desk`, summary.sealedAt && `sealed ${summary.sealedAt}`]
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
              {result.ledger.anchoredBy && (
                <p className="mt-4 break-all font-plexmono text-[10px] text-journal-ink-soft/70">
                  anchored by account {result.ledger.anchoredBy}
                </p>
              )}
            </div>
          )}

          <p className="mt-8 text-[12px] leading-relaxed text-journal-ink-soft/80">
            This shows the record hasn&apos;t changed since that ledger. It doesn&apos;t prove
            who made it, or that the assumptions were true.
          </p>
        </div>
      )}
    </div>
    </div>
  );
}
