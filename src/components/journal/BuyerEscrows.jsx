import React, { useEffect, useState } from "react";
import { claimBalance, escrowRecordsForReceipt } from "@/lib/escrowPay";
import { anchorKeypair } from "@/lib/stellarDirect";
import { vibrate, HAPTIC, coinClink } from "@/lib/haptics";

// The buyer side of payment state: escrows this device locked, enriched live
// from the ledger. Lives in the journal next to the receipts themselves —
// the settlement state of a receipt is part of its lifecycle, not a separate
// page's business.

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

function useNow(tickMs = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);
  return now;
}

export default function BuyerEscrows() {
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
      if (!row.balanceId) throw new Error("no balance id");
      await claimBalance({ keypair: kp, balanceId: row.balanceId });
      vibrate(HAPTIC.stamp);
      coinClink();
      await load();
    } catch { /* window closed or network — the refreshed row tells the truth */ }
    setWorking(null);
  };

  if (!rows || rows.length === 0) return null;

  return (
    <>
      <p className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft/70">
        payments you locked
      </p>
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
    </>
  );
}
