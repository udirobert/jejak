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
  receiptStory,
} from "@/lib/verifyReceiptPage";
import { payloadFromHash, decodeReceiptPayload } from "@/lib/receiptLink";
import { photosFromRecord, pixelCheckPhoto, sha256HexBytes } from "@/lib/evidencePhotos";
import { computeEvidenceGrade } from "@/lib/evidenceGrade";
import EvidenceGrade from "@/components/journal/EvidenceGrade";
import { formatMoney } from "@/lib/money";
import { checkPasskeyOnchain } from "@/lib/stellarDirect";
import { vibrate, HAPTIC, coinClink } from "@/lib/haptics";
import ScreenShell from "@/components/ScreenShell";
import EscrowPanel from "@/components/journal/EscrowPanel";
import { payTermsFromHash } from "@/lib/escrowPay";
import { statementFromHash, statementHash, judgeStatement } from "@/lib/sellerStatement";
import { trailRefsFromStatement, verifyTrailRef } from "@/lib/trailEvidence";
import { chainEntriesFromStatement, verifyChainEntry } from "@/lib/continuation";
import ContinueRecord from "@/components/journal/ContinueRecord";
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

// "22 Dec 2026" for the kicker; null when sealed_at can't be a date.
function sealedDateText(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// "22 Dec 2026, 22:18 UTC" for the ledger check row.
function ledgerTimeText(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${date}, ${time} UTC`;
}

// The record is untrusted: only strings become text, only ISO codes a currency.
const textOf = (v) => (typeof v === "string" ? v.trim().slice(0, 120) : "");
const currencyOf = (record) => (/^[A-Z]{3}$/.test(record?.piece?.currency) ? record.piece.currency : "GBP");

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

async function lookupTx(txHash) {
  if (!TX_RE.test(txHash || "")) {
    return { state: "unavailable", reason: "no valid transaction reference in the file" };
  }
  try {
    const res = await fetch(`${HORIZON_TX}${txHash}`);
    if (!res.ok) return { state: "unavailable", reason: `Horizon returned ${res.status}` };
    const tx = await res.json();
    return {
      state: "found",
      memoHex: memoBase64ToHex(tx.memo || ""),
      ledger: tx.ledger,
      closedAt: tx.created_at,
      anchoredBy: tx.source_account,
      txHash,
    };
  } catch (e) {
    return { state: "unavailable", reason: String(e?.message || e).slice(0, 120) };
  }
}

async function checkLedger(txHash, fingerprint) {
  const tx = await lookupTx(txHash);
  if (tx.state !== "found") return tx;
  return { ...tx, state: tx.memoHex === fingerprint ? "pass" : "fail" };
}

function Row({ ok, children, index, mark: markProp }) {
  const reduce = useReducedMotion();
  const mark = markProp ?? (ok === true ? "✓" : ok === false ? "✗" : "!");
  const cls = markProp
    ? "text-journal-ink-soft"
    : ok === true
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

  // The file-drop floor: photos supplied beside the link, hashed on arrival.
  // Maps committed hash → object URL for display, so a copy that could not be
  // fetched still renders and still verifies — the evidence layer cannot die
  // with any byte shelf.
  const [dropped, setDropped] = useState({}); // sha256 -> objectURL
  const dropInputRef = useRef(null);
  const acceptDrops = async (files) => {
    const out = {};
    for (const file of files || []) {
      if (!file || !/^image\//.test(file.type || "")) continue;
      try {
        const bytes = await file.arrayBuffer();
        if (bytes.byteLength > 8 * 1024 * 1024) continue;
        const hash = await sha256HexBytes(bytes);
        out[hash] = URL.createObjectURL(file);
      } catch { /* a file that can't be read is simply not evidence */ }
    }
    if (Object.keys(out).length > 0) setDropped((d) => ({ ...d, ...out }));
  };
  const srcFor = (url, sha256) => dropped[sha256] || url;
  const droppedHas = (sha256) => Boolean(dropped[sha256]);

  // Aggregate pixel state including the floor: an entry passes if either the
  // fetched copy matched or a matching file was supplied directly.
  const photoCheckWithFloor = useMemo(() => {
    const base = result?.photoCheck;
    if (!base) return null;
    const entries = result.photos || [];
    const anyFail = base.state === "fail";
    if (anyFail) return base; // a real mismatch is never papered over
    const covered = entries.every((p) => droppedHas(p.sha256));
    if (base.state === "pass") return { ...base, files: entries.filter((p) => droppedHas(p.sha256)).length };
    if (base.state === "unverifiable" && (covered || entries.some((p) => droppedHas(p.sha256)))) {
      const fileCount = entries.filter((p) => droppedHas(p.sha256)).length;
      return covered
        ? { state: "pass", count: base.count, files: fileCount }
        : { state: "partial", count: base.count, files: fileCount };
    }
    return base;
  }, [result?.photoCheck, result?.photos, dropped]);

  const analyse = async (parsed, opts = {}) => {
    let canonicalJson;
    try {
      canonicalJson = extractCanonicalJson(parsed);
    } catch {
      setResult({ status: opts.fromLink ? "bad-link" : "bad-file" });
      return;
    }
    const record = parsed.receipt || parsed;
    const photos = photosFromRecord(record);
    // The artefact renders first — evidence follows in trust order.
    setResult({ status: "checking", record, envelope: parsed, photos, fingerprintState: null, ledger: null, sigResults: null, banner: null, photoCheck: null });

    const fingerprint = await sha256Hex(canonicalJson);
    const custody = parsed.chain_of_custody || {};
    const claimedHex = typeof custody.sha256_hex === "string" ? custody.sha256_hex.toLowerCase() : null;
    const claimedOk = !claimedHex || claimedHex === fingerprint;
    const fingerprintState = claimedOk ? "pass" : "fail";
    setResult((r) => (r ? { ...r, fingerprint, fingerprintState } : r));

    // Pixel checks run alongside the ledger lookup: each photo copy is
    // fetched, hashed, and compared with the content hash committed inside
    // the record itself. The copy's URL is never trusted — only the bytes.
    const pixelChecks = photos.length
      ? Promise.all(photos.map((photo) => pixelCheckPhoto(photo))).then((checks) => {
          const agg = checks.some((c) => c.state === "fail")
            ? "fail"
            : checks.every((c) => c.state === "pass")
              ? "pass"
              : "unverifiable";
          setResult((r) => (r ? { ...r, photoCheck: { state: agg, count: photos.length } } : r));
        })
      : null;

    const txHash = custody.stellar_testnet?.tx_hash;
    const ledger = await checkLedger(txHash, fingerprint);
    setResult((r) => (r ? { ...r, ledger } : r));
    if (pixelChecks) await pixelChecks;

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
    // The last check gets its beat before the verdict lands on top of it.
    if (!reduce) await new Promise((done) => setTimeout(done, 400));
    setResult((r) => (r ? { ...r, status: "checked", banner } : r));
    vibrate(HAPTIC.stamp);
    if (banner === "checks-out") coinClink();

    // The seller's words ride the same link as `&say=` — checked after the
    // verdict lands, never delaying or changing it.
    const sayParsed = statementFromHash(window.location.hash);
    const sayPresent = /(?:^#?|&)say=/.test(window.location.hash);
    if (sayPresent) {
      if (!sayParsed) {
        setResult((r) => (r ? { ...r, say: { judge: { state: "altered", sameAccount: false } } } : r));
      } else {
        const [hash, anchor] = await Promise.all([
          statementHash(sayParsed.statement),
          lookupTx(sayParsed.txHash),
        ]);
        const judge = judgeStatement({
          statement: sayParsed.statement,
          hash,
          receiptHash: fingerprint,
          receiptAccount: ledger.anchoredBy ?? null,
          anchor: anchor.state === "found"
            ? { state: "found", memoHex: anchor.memoHex, account: anchor.anchoredBy, closedAt: anchor.closedAt }
            : { state: "unavailable" },
        });
        setResult((r) => (r ? { ...r, say: { statement: sayParsed.statement, txHash: sayParsed.txHash, judge, closedAt: anchor.closedAt } } : r));

        // The wear-photo trail rides inside the locked words as compact
        // references — but only a locked statement's references mean anything
        // (an altered statement could point anywhere). Each entry is then
        // verified against its OWN anchor transaction: the memo must be the
        // hash of the trail record rebuilt from THIS receipt's fingerprint,
        // which also proves the photo was committed to this item, not
        // another one. The pixel check of the copy is gated on that — a copy
        // of uncommitted pixels is not evidence however well it hashes.
        if (judge.state === "locked") {
          const refs = trailRefsFromStatement(sayParsed.statement);
          if (refs.length > 0) {
            const entries = await Promise.all(
              refs.map(async (ref) => {
                const memo = await verifyTrailRef({ ref, receiptHash: fingerprint, lookupTx });
                const pixel = memo.state === "verified" && ref.u
                  ? await pixelCheckPhoto({ sha256: ref.p, url: ref.u })
                  : { state: "unchecked" };
                return { ref, memo, pixel };
              }),
            );
            setResult((r) => (r ? { ...r, trail: entries } : r));
          }
        }

        // The keeper chain — the life of the object across hands. Each entry
        // pairs a prior locked statement with the continuation that followed
        // it. Connectivity is cryptographic and needs no network: the pinned
        // statement either hashes to the continuation's predecessor or the
        // link is broken, self-evidently. Anchors are then checked on the
        // ledger for existence and time. Statement times are display
        // enrichment only — connectivity never depends on them.
        const chainEntries = chainEntriesFromStatement(sayParsed.statement);
        if (chainEntries.length > 0) {
          const chainVerdicts = await Promise.all(
            chainEntries.map(async (entry) => {
              const verdict = await verifyChainEntry({ entry, lookupTx });
              let statementClosedAt = null;
              if (entry.statementTx) {
                const stx = await lookupTx(entry.statementTx);
                if (stx.state === "found") statementClosedAt = stx.closedAt;
              }
              return { ...verdict, statementClosedAt };
            }),
          );
          setResult((r) => (r ? { ...r, chain: chainVerdicts } : r));
        }
      }
    }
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
    const currency = currencyOf(result.record);
    return recordSummary(result.record, (minor) => formatMoney(minor / 100, currency));
  }, [result?.record]);

  const checking = result?.status === "checking";
  const settled = result?.status === "checked";
  const rowsReady = result && result.status !== "bad-file" && result.status !== "bad-link";

  const record = result?.record || null;
  const currency = currencyOf(record);
  const fmt = (minor) => formatMoney(minor / 100, currency, { minDigits: 0, maxDigits: 2 });
  const story = useMemo(() => receiptStory(record, fmt), [record]);
  const name = textOf(record?.piece?.name);
  const brand = textOf(record?.piece?.brand);
  const pieceName = name && brand && !name.toLowerCase().includes(brand.toLowerCase())
    ? `${name} · ${brand}`
    : name || "Check a receipt";
  const sealedDate = sealedDateText(record?.sealed_at);
  const [figsOpen, setFigsOpen] = useState(false);
  // A forger can recompute the hash; only the ledger gives that away.
  const altered = settled && (result.fingerprintState === "fail" || result.ledger?.state === "fail");

  // The seller's words — only beside a receipt that checks out. Untrusted
  // text: rendered as text only, long words broken.
  const say = settled && result.banner === "checks-out" ? result.say : null;
  const sayState = say?.judge?.state ?? null;
  const sayWords = say?.statement
    ? [
        say.statement.stated_wears != null
          ? `Worn about ${say.statement.stated_wears} ${say.statement.stated_wears === 1 ? "time" : "times"}.`
          : "",
        textOf(say.statement.note),
      ].filter(Boolean).join(" ")
    : "";
  const sayWhen = (() => {
    if (sayState !== "locked" || !say?.closedAt) return null;
    const when = `Written ${new Date(say.closedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
    if (!result.ledger?.closedAt) return `${when}.`;
    const days = Math.floor((Date.parse(say.closedAt) - Date.parse(result.ledger.closedAt)) / 86400000);
    if (days < 0) return `${when}.`;
    return `${when}, ${days === 0 ? "the same day as the record" : `${days} ${days === 1 ? "day" : "days"} after the record`}.`;
  })();
  const evidenceGrade = useMemo(() => {
    if (!settled || !result?.record) return null;
    return computeEvidenceGrade({
      photos: result.photos || [],
      receiptAnchoredAt: result.ledger?.state === "pass" ? result.ledger.closedAt : null,
      statementLockedAt: result.say?.judge?.state === "locked" ? result.say?.closedAt ?? null : null,
      trailPhotos: (result.trail || [])
        .filter((e) => e.memo.state === "verified")
        .map((e) => ({ sha256: e.ref.p, anchoredAt: e.memo.anchoredAt })),
    });
  }, [settled, result?.record, result?.photos, result?.ledger, result?.say, result?.trail]);

  const payRefusal = sayState === "altered"
    ? "The seller attached a price, but the description was changed after it was locked — payment isn't offered."
    : sayState === "unchecked"
      ? "The seller attached a price, but the seller's words couldn't be checked — payment isn't offered. Reload to try again."
      : null;

  return (
    <ScreenShell section="Receipt check" showCurrency={false} showHelp={false}>
    <div className="mx-auto max-w-xl px-5 py-10">
      {!result && (
        <>
          <h1 className="font-serif-display text-3xl text-journal-ink" style={displayFont}>
            Check a receipt
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-journal-ink-soft">
            Someone sent you a receipt? Open their link, or choose the file.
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
        <>
          <h1 className="font-serif-display text-3xl text-journal-ink" style={displayFont}>Check a receipt</h1>
          <p className="mt-8 border border-journal-stamp/40 bg-journal-stamp/5 px-4 py-3 text-sm text-journal-stamp">
            That file isn&apos;t a jejak decision receipt.
          </p>
        </>
      )}
      {result?.status === "bad-link" && (
        <>
          <h1 className="font-serif-display text-3xl text-journal-ink" style={displayFont}>Check a receipt</h1>
          <p className="mt-8 border border-journal-stamp/40 bg-journal-stamp/5 px-4 py-3 text-sm text-journal-stamp">
            That link doesn&apos;t hold a readable receipt — it may have been cut short when it was
            copied. Ask for the file instead.
          </p>
        </>
      )}

      {rowsReady && record && (
        <>
          {sealedDate && (
            <p className="font-plexmono text-[11px] uppercase tracking-[0.16em] text-journal-stamp">
              Receipt check · sealed {sealedDate}
            </p>
          )}
          <h1 className="mt-2 break-words font-serif-display text-3xl text-journal-ink" style={displayFont}>
            {pieceName}
          </h1>
          {altered ? (
            <p className="mt-2 max-w-md text-sm font-medium leading-relaxed text-journal-stamp">
              This copy isn&apos;t what was sealed. Don&apos;t rely on its figures.
            </p>
          ) : story && (
            <p className="mt-2 max-w-md text-sm leading-relaxed text-journal-ink-soft">{story}</p>
          )}

          {result.photos?.length > 0 && (
            <div className="mt-5">
              <div className="grid grid-cols-2 gap-2.5">
                {result.photos.map((photo) => (
                  <figure key={photo.sha256} className="min-w-0">
                    <img
                      src={srcFor(photo.url, photo.sha256)}
                      alt={photo.kind === "receipt" ? "The receipt, as committed" : "The item on day one, as committed"}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="max-h-[220px] w-full rounded-[2px] border border-journal-rule object-cover"
                    />
                    <figcaption className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft/80">
                      {photo.kind === "receipt" ? "the receipt" : "day one"}
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-journal-ink-soft">
                These exact pixels were sealed into the record — they can&apos;t have been swapped
                since. What they show is the sealer&apos;s word, not proof.
              </p>
            </div>
          )}

          {result.trail?.some((e) => e.memo.state === "verified" && (e.pixel.state === "pass" || droppedHas(e.ref.p))) && (
            <div className="mt-5">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/80">
                along the way — dates from the ledger
              </p>
              <div className="mt-2 flex flex-wrap items-end gap-2.5">
                {result.trail
                  .filter((e) => e.memo.state === "verified" && (e.pixel.state === "pass" || droppedHas(e.ref.p)))
                  .sort((a, b) => Date.parse(a.memo.anchoredAt) - Date.parse(b.memo.anchoredAt))
                  .map((e) => (
                    <figure key={e.ref.t} className="w-16">
                      <img
                        src={srcFor(e.ref.u, e.ref.p)}
                        alt="A photo along the way, as committed"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-[2px] border border-journal-rule object-cover"
                      />
                      <figcaption className="mt-0.5 text-center font-plexmono text-[9px] uppercase tracking-[0.06em] text-journal-ink-soft">
                        {new Date(e.memo.anchoredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </figcaption>
                    </figure>
                  ))}
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-journal-ink-soft">
                Each was locked to this record on the day shown — they can&apos;t have been gathered
                afterwards. Whether they show this item is still the seller&apos;s word.
              </p>
            </div>
          )}

          {result.chain?.length > 0 && (
            <div className="mt-5 border border-journal-rule bg-journal-card/40 p-3">
              <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/80">
                the life of this thing — dates from the ledger
              </p>
              {result.chain.some((v) => v.link === "broken") ? (
                <p className="mt-2 text-[13px] leading-relaxed text-journal-stamp">
                  One of the links in this history doesn&apos;t connect — the record&apos;s chain of
                  keepers can&apos;t be relied on. The purchase record itself still checks out on its own.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {result.ledger?.state === "pass" && (
                    <li className="flex items-baseline gap-2 text-[13px] leading-relaxed text-journal-ink">
                      <span className="font-plexmono text-[10px] uppercase tracking-[0.08em] text-journal-ink-soft/70">·</span>
                      <span>
                        Recorded {new Date(result.ledger.closedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} — the first purchase
                      </span>
                    </li>
                  )}
                  {result.chain.map((v, i) => (
                    <React.Fragment key={v.entry.continuationTx || i}>
                      <li className="flex items-baseline gap-2 text-[13px] leading-relaxed text-journal-ink">
                        <span className="font-plexmono text-[10px] uppercase tracking-[0.08em] text-journal-ink-soft/70">·</span>
                        <span>
                          Sold {v.statementClosedAt
                            ? new Date(v.statementClosedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                            : "— date unchecked"}
                          {v.entry.statement.stated_wears != null && ` — “worn about ${v.entry.statement.stated_wears} times”`}
                        </span>
                      </li>
                      <li className="flex items-baseline gap-2 text-[13px] leading-relaxed text-journal-ink">
                        <span className="font-plexmono text-[10px] uppercase tracking-[0.08em] text-journal-materials">·</span>
                        <span>
                          {v.anchor === "verified" ? (
                            <>
                              Continued {new Date(v.anchoredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} — the record changed hands
                              {v.entry.continuation.photo_sha256 ? ", a first photo in new keeping" : ""}
                            </>
                          ) : v.anchor === "mismatch" ? (
                            <span className="text-journal-stamp">A continuation record doesn&apos;t match its anchor</span>
                          ) : (
                            "A continuation couldn't be checked — unchecked, not failed"
                          )}
                        </span>
                      </li>
                    </React.Fragment>
                  ))}
                  <li className="flex items-baseline gap-2 text-[13px] leading-relaxed text-journal-ink">
                    <span className="font-plexmono text-[10px] uppercase tracking-[0.08em] text-journal-ink-soft/70">·</span>
                    <span>
                      Now for sale{result.say?.closedAt
                        ? ` — words locked ${new Date(result.say.closedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                        : ""}
                    </span>
                  </li>
                </ul>
              )}
              <p className="mt-2 text-[12px] leading-relaxed text-journal-ink-soft">
                The chain shows the record passing between keepers — continuity of the record,
                never who anyone is.
              </p>
            </div>
          )}

          {(result.photos?.length > 0 || result.trail?.length > 0) && (
            <div
              className="mt-4"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                acceptDrops(e.dataTransfer?.files);
              }}
            >
              <input
                ref={dropInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  acceptDrops(e.target.files);
                  e.target.value = "";
                }}
              />
              {photoCheckWithFloor?.state === "unverifiable" ? (
                <button
                  type="button"
                  onClick={() => dropInputRef.current?.click()}
                  className="w-full border border-dashed border-journal-stamp/50 bg-journal-stamp/5 px-3 py-2.5 text-left transition hover:border-journal-stamp/70"
                >
                  <span className="font-grotesk text-[13px] font-medium text-journal-ink">
                    Did the seller send the photo files themselves?
                  </span>
                  <span className="mt-0.5 block font-grotesk text-[12px] leading-relaxed text-journal-ink-soft">
                    Drop them here or tap to choose — I&apos;ll check them exactly the same way. The
                    bytes either are the committed pixels or they aren&apos;t; where they arrive from
                    never matters.
                  </span>
                </button>
              ) : Object.keys(dropped).length === 0 ? (
                <button
                  type="button"
                  onClick={() => dropInputRef.current?.click()}
                  className="font-grotesk text-[12px] text-journal-ink-soft/80 underline decoration-journal-ink/20 underline-offset-4 hover:text-journal-ink"
                >
                  Have the photo files? You can check them directly
                </button>
              ) : null}
            </div>
          )}

          {/* The verdict's place is above the checks; its moment is last.
             Reserved height means nothing under it ever moves. */}
          <div className="mt-6 flex min-h-[72px] items-center" aria-live="polite">
            {settled && result.banner ? (
              <motion.p
                initial={reduce ? false : { opacity: 0, scale: 1.35, rotate: -4 }}
                animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
                transition={{ type: "spring", stiffness: 320, damping: 17 }}
                className={`inline-block border-2 px-5 py-3 font-serif-display text-2xl ${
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
            ) : (
              checking && <p className="font-plexmono text-[11px] text-journal-ink-soft/70">Checking…</p>
            )}
          </div>
          <ul className="mt-2 space-y-1.5">
            {result.fingerprintState && (
              <Row index={0} ok={result.fingerprintState === "pass"}>
                {result.fingerprintState === "pass"
                  ? "Matches its own fingerprint"
                  : "Doesn't match its own fingerprint"}
              </Row>
            )}
            {result.ledger && (
              <Row index={1} ok={result.ledger.state === "pass" ? true : result.ledger.state === "fail" ? false : null}>
                {result.ledger.state === "pass" && (
                  <>
                    On the public ledger since {ledgerTimeText(result.ledger.closedAt)}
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
            {photoCheckWithFloor && (
              <Row index={2} ok={photoCheckWithFloor.state === "pass" ? true : photoCheckWithFloor.state === "fail" ? false : null}>
                {photoCheckWithFloor.state === "pass" && (
                  <>
                    The photos are pixel-for-pixel what was committed
                    {photoCheckWithFloor.files > 0 && ` — ${photoCheckWithFloor.files} checked against ${photoCheckWithFloor.files === 1 ? "a file" : "files"} you supplied`}
                  </>
                )}
                {photoCheckWithFloor.state === "fail" &&
                  "A photo copy doesn't match the committed pixels"}
                {photoCheckWithFloor.state === "partial" &&
                  `${photoCheckWithFloor.files} of ${photoCheckWithFloor.count} photos checked against files you supplied — the rest couldn't be fetched`}
                {photoCheckWithFloor.state === "unverifiable" &&
                  "The photo copies couldn't be fetched — unchecked, not failed"}
              </Row>
            )}
            {result.trail?.length > 0 && (() => {
              const verified = result.trail.filter((e) => e.memo.state === "verified");
              const mismatched = result.trail.some((e) => e.memo.state === "mismatch");
              const allUnavailable = verified.length === 0 && !mismatched;
              if (mismatched) {
                return (
                  <Row index={2.5} ok={false}>
                    A photo along the way doesn&apos;t belong to this record
                  </Row>
                );
              }
              if (allUnavailable) {
                return (
                  <Row index={2.5} ok={null}>
                    The photos along the way couldn&apos;t be checked — unchecked, not failed
                  </Row>
                );
              }
              const days = verified.length > 1
                ? Math.round((Date.parse(verified[verified.length - 1].memo.anchoredAt) - Date.parse(verified[0].memo.anchoredAt)) / 86400000)
                : 0;
              return (
                <Row index={2.5} ok={true}>
                  {verified.length} {verified.length === 1 ? "photo" : "photos"} along the way, each locked on its own day
                  {days >= 1 ? ` — ${days} ${days === 1 ? "day" : "days"} apart` : ""}
                </Row>
              );
            })()}
            {result.sigResults && result.sigResults.length === 0 && result.ledger && (
              <Row index={3} ok={null} mark="–">Not signed with a passkey (optional)</Row>
            )}
            {result.sigResults?.map((sig, i) => (
              <React.Fragment key={i}>
                <Row index={4 + i * 2} ok={sig.local === "pass" ? true : false}>
                  {sig.local === "pass"
                    ? "Signed with a passkey"
                    : "The signature does not match"}
                </Row>
                <Row index={5 + i * 2} ok={sig.onchain.state === "accept" ? true : sig.onchain.state === "reject" ? false : null}>
                  {sig.onchain.state === "accept" && (
                    <>
                      Stellar&apos;s verifier contract accepts the signature
                      {sig.onchain.txHash && (
                        <>
                          {" · "}
                          <a
                            href={`https://stellar.expert/explorer/testnet/tx/${sig.onchain.txHash}`}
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
                  {sig.onchain.state === "reject" && "The Stellar verifier contract rejects the signature"}
                  {sig.onchain.state === "unreachable" && "Couldn't reach the verifier contract"}
                </Row>
              </React.Fragment>
            ))}
          </ul>

          {settled && result.banner && (
            <>
              {result.banner !== "fails" && (
                <p className="mt-4 text-[12px] leading-relaxed text-journal-ink-soft">
                  It doesn&apos;t prove who made it, whether the guesses came true, or what condition
                  the item is in. The checks asked the public ledger, not jejak.
                </p>
              )}

              {evidenceGrade && result.banner !== "fails" && (
                <div className="mt-4">
                  <EvidenceGrade
                    grade={evidenceGrade.grade}
                    facts={evidenceGrade.facts}
                    copy={evidenceGrade.copy}
                    neverMeans={evidenceGrade.neverMeans}
                  />
                </div>
              )}

              {say && (
                <div className="mt-4 border-l-2 border-journal-ink/25 pl-3">
                  <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/80">
                    Seller says
                  </p>
                  {sayState === "altered" && (
                    <p className="mt-1 break-words text-sm leading-relaxed text-journal-stamp">
                      The seller&apos;s description was changed after it was locked, so I&apos;m not
                      showing it.
                    </p>
                  )}
                  {sayState === "unchecked" && (
                    <>
                      <p className="mt-1 break-words text-sm leading-relaxed text-journal-ink">
                        &ldquo;{sayWords}&rdquo;
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-journal-ink-soft">
                        I couldn&apos;t check whether these words were changed. Reload to try again.
                      </p>
                    </>
                  )}
                  {sayState === "locked" && (
                    <>
                      <p className="mt-1 break-words text-sm leading-relaxed text-journal-ink">
                        &ldquo;{sayWords}&rdquo;
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-journal-ink-soft">
                        {sayWhen} The words can&apos;t have been changed since, but nobody has checked
                        they&apos;re true.
                        {say.judge.sameAccount ? " Written from the same account that made the record." : ""}
                      </p>
                    </>
                  )}
                </div>
              )}

              {sayState === "locked" && result.banner === "checks-out" && (
                <ContinueRecord
                  receiptHash={result.fingerprint}
                  pieceId={record?.piece?.id}
                  statement={say.statement}
                  statementTx={say.txHash}
                  chainHistory={chainEntriesFromStatement(say.statement)}
                  envelope={result.envelope}
                />
              )}

              {summary && (
                <div className="mt-5 border-t border-journal-ink/15">
                  <button
                    type="button"
                    aria-expanded={figsOpen}
                    onClick={() => setFigsOpen((v) => !v)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft hover:text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
                  >
                    See the figures
                    <span aria-hidden="true">{figsOpen ? "–" : "+"}</span>
                  </button>
                  {figsOpen && (
                    <div className="pb-4">
                      {summary.inputs.length > 0 && (
                        <>
                          <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/70">They entered</p>
                          <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1">
                            {summary.inputs.map((r) => (
                              <div key={r.label} className="flex justify-between gap-3 font-plexmono text-[11px]">
                                <dt className="text-journal-ink-soft/80">{r.label}</dt>
                                <dd className="break-all text-right text-journal-ink">{r.text}</dd>
                              </div>
                            ))}
                          </dl>
                        </>
                      )}
                      {summary.verdict.length > 0 && (
                        <>
                          <p className="mt-3 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft/70">Worked out</p>
                          <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1">
                            {summary.verdict.map((r) => (
                              <div key={r.label} className="flex justify-between gap-3 font-plexmono text-[11px]">
                                <dt className="text-journal-ink-soft/80">{r.label}</dt>
                                <dd className="break-all text-right text-journal-ink">{r.text}</dd>
                              </div>
                            ))}
                          </dl>
                        </>
                      )}
                      <dl className="mt-3 space-y-1 border-t border-journal-ink/10 pt-2 font-plexmono text-[10px]">
                        {result.ledger?.ledger != null && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-journal-ink-soft/70">Ledger</dt>
                            <dd className="text-journal-ink">{result.ledger.ledger}</dd>
                          </div>
                        )}
                        {record.sealed_at && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-journal-ink-soft/70">Sealed at</dt>
                            <dd className="text-journal-ink">{formatSealedAt(record.sealed_at)}</dd>
                          </div>
                        )}
                        {result.ledger?.anchoredBy && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-journal-ink-soft/70">Anchored by</dt>
                            <dd className="break-all text-right text-journal-ink">{result.ledger.anchoredBy}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                </div>
              )}

              {payTerms && result.banner === "checks-out" && !payRefusal && !(/(?:^#?|&)say=/.test(window.location.hash) && !say) && (
                <EscrowPanel terms={payTerms} receiptHashHex={result.fingerprint || null} />
              )}
              {payTerms && (result.banner !== "checks-out" || payRefusal || (say === null && /(?:^#?|&)say=/.test(window.location.hash))) && (
                <p className="mt-6 border border-journal-ink/15 px-4 py-3 text-[12px] leading-relaxed text-journal-ink-soft">
                  {payRefusal ||
                    (/say=/.test(window.location.hash) && !say && result.banner === "checks-out"
                      ? "The seller attached a price, but payment is only offered once the seller's words can be checked."
                      : "The seller attached a price, but payment is only offered when the receipt checks out.")}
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
        </>
      )}
    </div>
    </ScreenShell>
  );
}
