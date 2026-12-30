import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import {
  oracleRateForFiat,
  createEscrow,
  claimBalance,
  listEscrowsForClaimant,
  escrowRecordsForReceipt,
  payoutKeypair,
  xlmForFiat,
  PAYOUT_KEY_STORAGE,
} from "@/lib/escrowPay";
import { anchorKeypair } from "@/lib/stellarDirect";
import { vibrate, HAPTIC, coinClink } from "@/lib/haptics";
import { formatMoney } from "@/lib/money";

// The proof-conditional payment. A buyer who just watched the receipt check
// itself can pay the seller *through the receipt*: XLM locked in a CAP-23
// claimable balance whose mirrored timelocks give the buyer a protection
// window and the seller a guaranteed collection after it. The conversion is
// quoted live by Reflector's testnet SEP-40 feeds and shown, never hidden —
// jejak names the limitation next to the claim, here as everywhere.

const MONO = "font-plexmono text-[11px]";

function fmtCountdown(deadline, now) {
  const left = deadline - now;
  if (left <= 0) return null;
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// Buyer window in words: 0.25h → "15 minutes", 24 → "24 hours", 168 → "7 days".
function fmtWindow(hours) {
  if (hours < 1) return `${Math.round(hours * 60)} minutes`;
  if (hours === 168) return "7 days";
  return `${hours} hours`;
}

function useNow(tickMs = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);
  return now;
}

async function balanceExists(balanceId) {
  try {
    const res = await fetch(`https://horizon-testnet.stellar.org/claimable_balances/${balanceId}`);
    return res.ok;
  } catch {
    return true; // network down — assume still there, don't misreport
  }
}

export default function EscrowPanel({ terms, receiptHashHex }) {
  const reduce = useReducedMotion();
  const now = useNow();
  const [rate, setRate] = useState(null); // {xlmPerFiat, ageSeconds,...}
  const [rateError, setRateError] = useState(null);
  const [phase, setPhase] = useState("reading"); // reading|ready|locking|locked|reclaiming|reclaimed|error
  const [record, setRecord] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false); // step 2: what the lock means
  const step2Ref = useRef(null);

  // Restore any escrow this browser already locked against this receipt.
  useEffect(() => {
    const existing = escrowRecordsForReceipt(receiptHashHex)[0];
    if (existing) {
      setRecord(existing);
      balanceExists(existing.balanceId).then((exists) => {
        setPhase(exists ? "locked" : "moved");
      });
    }
  }, [receiptHashHex]);

  // The oracle read is independent — start it immediately.
  useEffect(() => {
    let cancelled = false;
    oracleRateForFiat(terms.currency)
      .then((r) => !cancelled && (setRate(r), setPhase((p) => (p === "reading" ? "ready" : p))))
      .catch((e) => !cancelled && (setRateError(String(e?.message || e)), setPhase((p) => (p === "reading" ? "error" : p))));
    return () => { cancelled = true; };
  }, [terms.currency]);

  const xlmAmount = useMemo(() => {
    if (!rate) return null;
    return xlmForFiat(terms.amount, rate.fiatPrice, rate.xlmPrice);
  }, [rate, terms.amount]);

  const lock = async () => {
    if (phase !== "ready" || !xlmAmount) return;
    vibrate(6);
    setPhase("locking");
    setError(null);
    try {
      const kp = await anchorKeypair();
      const rec = await createEscrow({
        buyerKeypair: kp,
        sellerAddress: terms.address,
        xlmAmount,
        windowHours: terms.windowHours,
        receiptHashHex,
      });
      setRecord(rec);
      setPhase("locked");
      vibrate(HAPTIC.stamp);
      coinClink();
    } catch (e) {
      setError(String(e?.message || e).slice(0, 200));
      setPhase("ready");
    }
  };

  const reclaim = async () => {
    if (!record || phase !== "locked") return;
    vibrate(6);
    setPhase("reclaiming");
    setError(null);
    try {
      const kp = await anchorKeypair();
      await claimBalance({ keypair: kp, balanceId: record.balanceId });
      setPhase("reclaimed");
      vibrate(HAPTIC.stamp);
    } catch (e) {
      setError(String(e?.message || e).slice(0, 200));
      setPhase("locked");
    }
  };

  const countdown = record ? fmtCountdown(record.deadline, now) : null;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 24, delay: 0.3 }}
      className="mt-8 border border-journal-ink/20 bg-journal-card/70 px-5 py-5"
    >
      <p className={`${MONO} uppercase tracking-[0.14em] text-journal-ink-soft/70`}>
        paying through the receipt
      </p>
      <p className="mt-2 font-serif-display text-xl text-journal-ink">
        The seller is asking {formatMoney(terms.amount, terms.currency, { minDigits: Number.isInteger(terms.amount) ? 0 : 2 })}
      </p>

      {rateError && (
        <p className="mt-3 border border-journal-stamp/40 bg-journal-stamp/5 px-3 py-2 text-[12px] text-journal-stamp">
          {rateError} — payment can&apos;t be offered without a rate jejak can stand behind.
        </p>
      )}

      {!record && !open && !rateError && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => step2Ref.current?.focus());
          }}
          className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 border border-journal-ink bg-journal-ink px-4 py-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-paper transition-colors hover:bg-journal-ink/90"
        >
          Pay through this receipt
        </button>
      )}

      {!record && open && (
        <div className="mt-4 border-t border-journal-ink/15 pt-3">
          {rate && xlmAmount ? (
            <>
              <h2 ref={step2Ref} tabIndex={-1} className="font-serif-display text-lg text-journal-ink outline-none">
                You lock {xlmAmount.toFixed(2)} XLM for {fmtWindow(terms.windowHours)}.
              </h2>
              <p className={`mt-1 ${MONO} text-journal-ink-soft/70`}>
                Testnet money, not real. 1 {terms.currency} ≈ {rate.xlmPerFiat.toFixed(2)} XLM,{" "}
                {Math.max(1, Math.round(rate.ageSeconds / 60))} min old, from Reflector.
              </p>
              <p className="mt-3 text-[12px] leading-relaxed text-journal-ink-soft">
                If it doesn&apos;t arrive or isn&apos;t right, pull it back within{" "}
                {fmtWindow(terms.windowHours)}. After that the seller can collect.
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-journal-ink-soft/90">
                The receipt doesn&apos;t prove this garment&apos;s condition, or that it&apos;s
                the same one.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={lock}
                  disabled={phase === "locking"}
                  className="inline-flex min-h-[40px] items-center gap-1.5 border border-journal-ink bg-journal-ink px-4 py-2 font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-paper transition-colors hover:bg-journal-ink/90 disabled:opacity-50"
                >
                  {phase === "locking" && <Loader2 size={12} className="animate-spin" />}
                  {phase === "locking" ? "locking…" : `Lock ${xlmAmount.toFixed(2)} XLM`}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink"
                >
                  Not now
                </button>
              </div>
              {error && <p className="mt-2 text-[12px] text-journal-stamp">{error}</p>}
            </>
          ) : (
            <>
              <h2 ref={step2Ref} tabIndex={-1} className="font-serif-display text-lg text-journal-ink outline-none">
                Pay through this receipt
              </h2>
              <p className={`mt-3 ${MONO} text-journal-ink-soft/70`}>
                <Loader2 size={11} className="mr-1 inline animate-spin" /> asking the Reflector oracle for a live rate…
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-3 min-h-[40px] font-grotesk text-[13px] text-journal-ink-soft underline decoration-journal-ink/30 underline-offset-4 hover:text-journal-ink"
              >
                Not now
              </button>
            </>
          )}
        </div>
      )}

      {record && (phase === "locked" || phase === "reclaiming") && (
        <div className="mt-3">
          <p className="text-[13px] text-journal-ink">
            {countdown ? (
              <>Payment locked — <span className="font-medium">{countdown}</span> of your protection window left.</>
            ) : "The protection window has closed — the seller can collect now."}
          </p>
          <div className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 ${MONO}`}>
            <a href={record.explorerUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 text-journal-ink-soft hover:text-journal-ink">
              escrow transaction
            </a>
            <a href="/journal" className="underline underline-offset-2 text-journal-ink-soft hover:text-journal-ink">
              your payments
            </a>
            {countdown && (
              <button
                type="button"
                onClick={reclaim}
                disabled={phase === "reclaiming"}
                className="border border-journal-stamp/50 px-3 py-1.5 uppercase tracking-[0.14em] text-journal-stamp transition-colors hover:bg-journal-stamp/10 disabled:opacity-50"
              >
                {phase === "reclaiming" ? "pulling back…" : "pull the payment back"}
              </button>
            )}
          </div>
          {error && <p className="mt-2 text-[12px] text-journal-stamp">{error}</p>}
        </div>
      )}

      {record && phase === "reclaimed" && (
        <p className="mt-3 text-[13px] text-journal-ink">
          Payment pulled back — the escrow is empty and the XLM is back in this browser&apos;s
          testnet account. The receipt itself is untouched; it still checks out.
        </p>
      )}

      {record && phase === "moved" && (
        <p className="mt-3 text-[13px] text-journal-ink">
          The escrow is empty — the payment has moved.{" "}
          <a href={record.explorerUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            escrow transaction
          </a>
        </p>
      )}
    </motion.div>
  );
}

// The seller's side: any browser that generated a payout key can see and
// collect its escrows — discovered by asking the ledger who's a claimant,
// never a jejak server.
export function EscrowCollections() {
  const [items, setItems] = useState(null);
  const [claiming, setClaiming] = useState(null);
  const [collected, setCollected] = useState([]);
  const [hasKey, setHasKey] = useState(false);
  const now = useNow();

  const refresh = async () => {
    let secret = null;
    try { secret = localStorage.getItem(PAYOUT_KEY_STORAGE); } catch { /* */ }
    if (!secret) return;
    setHasKey(true);
    const kp = await payoutKeypair();
    const list = await listEscrowsForClaimant(kp.publicKey());
    setItems(list);
  };

  useEffect(() => {
    refresh();
  }, []);

  const collect = async (id) => {
    vibrate(6);
    setClaiming(id);
    try {
      const kp = await payoutKeypair();
      const res = await claimBalance({ keypair: kp, balanceId: id });
      setCollected((c) => [...c, { id, ...res }]);
      vibrate(HAPTIC.stamp);
      coinClink();
      await refresh();
    } catch { /* claim not open yet, or network — the row stays and can retry */ }
    setClaiming(null);
  };

  if (!hasKey || (items && items.length === 0 && collected.length === 0)) return null;

  return (
    <div className="mt-8 border-t border-journal-ink/15 pt-6">
      <p className={`${MONO} uppercase tracking-[0.14em] text-journal-ink-soft/70`}>
        collecting as the seller
      </p>
      {items === null && <p className={`mt-2 ${MONO} text-journal-ink-soft/60`}>asking the ledger…</p>}
      <ul className="mt-3 space-y-2">
        {items?.map((it) => {
          const open = it.myClaimOpen;
          const left = it.deadline ? fmtCountdown(it.deadline, now) : null;
          return (
            <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 border border-journal-ink/15 px-3 py-2">
              <span className={`${MONO} text-journal-ink`}>
                {Number(it.amount).toFixed(2)} XLM
                <span className="ml-2 text-journal-ink-soft/70">
                  {open ? "ready to collect" : left ? `locked for you · ${left} left of buyer protection` : "window closed — ready"}
                </span>
              </span>
              <button
                type="button"
                disabled={!open && !!left}
                onClick={() => collect(it.id)}
                className="border border-journal-ink px-3 py-1.5 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink transition-colors hover:bg-journal-ink hover:text-journal-paper disabled:opacity-40"
              >
                {claiming === it.id ? "collecting…" : "collect"}
              </button>
            </li>
          );
        })}
      </ul>
      {collected.map((c) => (
        <motion.div
          key={c.id}
          initial={{ opacity: 0, scale: 1.3, rotate: -4 }}
          animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
          transition={{ type: "spring", stiffness: 320, damping: 17 }}
          className="mt-3 inline-block border-2 border-journal-materials/60 bg-journal-materials/10 px-4 py-2.5"
        >
          <p className="font-serif-display text-lg text-journal-materials">
            Paid — because the receipt checked out
          </p>
          <a
            href={c.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className={`${MONO} underline underline-offset-2 text-journal-materials/80 hover:text-journal-materials`}
          >
            collection transaction
          </a>
        </motion.div>
      ))}
    </div>
  );
}
