import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import ScreenShell from "@/components/ScreenShell";
import { EscrowCollections } from "@/components/journal/EscrowPanel";
import { claimBalance, escrowRecordsForReceipt } from "@/lib/escrowPay";
import { anchorKeypair } from "@/lib/stellarDirect";
import { vibrate, HAPTIC, coinClink } from "@/lib/haptics";

// /escrow — where payment state lives. The receipt-link architecture is
// deliberately stateless, but money is not: a locked escrow spans days, and
// both sides need one place that answers "where is my payment right now".
// Buyer side reads this device's records and asks the ledger whether each
// balance still exists; seller side asks the ledger who claims to this
// browser's payout key. No jejak server anywhere in either answer.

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

async function balanceExists(balanceId) {
  if (!balanceId) return true; // never got the id — assume it exists, don't misreport
  try {
    const res = await fetch(`https://horizon-testnet.stellar.org/claimable_balances/${balanceId}`);
    return res.ok;
  } catch {
    return true;
  }
}

function BuyerEscrows() {
  const now = useNow();
  const [rows, setRows] = useState(null);
  const [working, setWorking] = useState(null);

  const load = async () => {
    const records = escrowRecordsForReceipt(null);
    const enriched = await Promise.all(
      records.map(async (r) => ({ ...r, exists: await balanceExists(r.balanceId) }))
    );
    setRows(enriched);
  };

  useEffect(() => {
    load();
  }, []);

  const reclaim = async (row) => {
    vibrate(6);
    setWorking(row.balanceId || row.txHash);
    try {
      const kp = await anchorKeypair();
      if (!row.balanceId) throw new Error("this browser never learned the balance id — reclaim from the explorer link instead");
      await claimBalance({ keypair: kp, balanceId: row.balanceId });
      vibrate(HAPTIC.stamp);
      coinClink();
      await load();
    } catch { /* window closed or network — the row refreshes and tells the truth */ }
    setWorking(null);
  };

  if (!rows || rows.length === 0) {
    return (
      <p className={`mt-3 ${MONO} text-journal-ink-soft/60`}>
        No payments locked from this browser yet. When you pay through a receipt, the escrow — and
        its protection window — is tracked here.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {rows.map((r) => {
        const left = fmtCountdown(r.deadline, now);
        const busyThis = working === (r.balanceId || r.txHash);
        return (
          <li key={r.txHash} className="border border-journal-ink/15 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`${MONO} text-journal-ink`}>
                {Number(r.amount).toFixed(2)} XLM
                <span className="ml-2 text-journal-ink-soft/70">
                  {!r.exists
                    ? "empty — the payment has moved"
                    : left
                      ? `locked · ${left} of protection left`
                      : "window closed — the seller can collect"}
                </span>
              </span>
              {r.exists && left && (
                <button
                  type="button"
                  disabled={busyThis}
                  onClick={() => reclaim(r)}
                  className="border border-journal-stamp/50 px-3 py-1.5 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp transition-colors hover:bg-journal-stamp/10 disabled:opacity-40"
                >
                  {busyThis ? "pulling back…" : "pull back"}
                </button>
              )}
            </div>
            <div className={`mt-1 flex gap-3 ${MONO}`}>
              <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 text-journal-ink-soft hover:text-journal-ink">
                escrow transaction
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function useNow(tickMs = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);
  return now;
}

export default function Escrow() {
  const reduce = useReducedMotion();
  return (
    <ScreenShell section="Payments" showCurrency={false} showHelp={false}>
      <div className="mx-auto max-w-xl px-5 py-10">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
        >
          <h1 className="font-serif-display text-3xl text-journal-ink">Your payments</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-journal-ink-soft">
            Escrows locked through receipts, on Stellar testnet. The answers here come from the
            ledger and this browser — not from jejak.
          </p>

          <section className="mt-8">
            <p className={`${MONO} uppercase tracking-[0.14em] text-journal-ink-soft/70`}>
              payments you locked
            </p>
            <BuyerEscrows />
          </section>

          <section className="mt-8">
            <EscrowCollections />
          </section>

          <p className="mt-8 border-l-2 border-journal-ink/20 pl-4 text-[12px] leading-relaxed text-journal-ink-soft">
            The protection window is the buyer&apos;s: pull back before it closes if the piece
            never arrives or isn&apos;t as described. After it closes the seller collects. There is
            no referee on-chain — disputes are still human, and jejak says so rather than promising
            otherwise.
          </p>
        </motion.div>
      </div>
    </ScreenShell>
  );
}
