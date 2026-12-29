import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ExternalLink, Fingerprint, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "@/lib/AppContext";
import { signTraceRecord } from "@/lib/wallet";
import { toast } from "sonner";
import JournalButton from "./JournalButton";
import MarginNote from "./MarginNote";

// The passport acting on something.
//
// The app can anchor a trace on its own account. That proves the record
// wasn't edited — it doesn't prove the record is *yours*. This is the
// difference: the passkey signs, and a transaction carrying your key lands
// on the public ledger next to the record.
//
// If there's no passport yet, this says so plainly instead of hiding.
export default function PassportSign({ recordHash, label, kind, onSigned, embedded = false }) {
  const { walletSession, setWalletSession } = useApp();
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  if (!recordHash) return null;

  const sign = async () => {
    setBusy(true);
    setError(null);
    try {
      const session = await signTraceRecord({ recordHash, label, kind });
      setWalletSession(session);
      const action = session?.passportActions?.[0] || null;
      setResult(action);
      onSigned?.(action);
      toast.success(
        action?.hash
          ? "Signed with your passkey. A note of the signing was logged on testnet."
          : "Signed with your passkey."
      );
    } catch (e) {
      const msg =
        e?.code === "PASSKEY_CANCELLED"
          ? "Signature cancelled — nothing was signed."
          : e?.code === "NOT_CONNECTED"
            ? "Create your passport first."
            : e?.message || "Couldn't sign that right now.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  if (!walletSession) {
    if (embedded) {
      return (
        <p className="font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
          You need a passport first — one minute, on{" "}
          <Link
            to="/impact"
            className="font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp"
          >
            the record page
          </Link>
          . Then come back and sign.
        </p>
      );
    }
    return (
      <div className="mt-3 border border-dashed border-journal-rule bg-journal-paper p-3">
        <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
          Your passport
        </p>
        <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
          Create a passport and you can sign this record with your own key, so the ledger shows the
          trace is yours — not just that we wrote it down.
        </p>
      </div>
    );
  }

  const body = result ? (
    <div className={embedded ? "" : "mt-2"}>
      <p className="font-grotesk text-[13px] leading-relaxed text-journal-ink">
        {embedded
          ? "Signed — the signature travels inside the receipt, checkable against your key by anyone."
          : result.hash
            ? "Signed. Your passkey's signature travels inside the receipt itself — anyone can check it against your key, no trust in us required. The moment is journaled on the public ledger too."
            : "Signed. Your passkey's signature travels inside the receipt itself — anyone can check it against your key."}
      </p>
      {result.explorerUrl && (
        <a
          href={result.explorerUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp underline decoration-journal-stamp/40 underline-offset-2 no-tap hover:text-journal-ink"
        >
          the logged note, on testnet
          <ExternalLink size={11} />
        </a>
      )}
      {!embedded && (
        <div className="mt-2">
          <MarginNote tone="stamp">now the record is yours, not just ours</MarginNote>
        </div>
      )}
    </div>
  ) : (
    <>
      {!embedded && (
        <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink-soft">
          We anchored this on our account, which proves nobody edited it afterwards. Your passkey
          signs the fingerprint itself — proof it is <em>your</em> record, verifiable offline.
        </p>
      )}
      <div className={embedded ? "" : "mt-2.5"}>
        <JournalButton onClick={sign} disabled={busy} className={busy ? "opacity-60" : ""}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Fingerprint size={13} />}
          {busy ? "Waiting for your fingerprint…" : "Sign this record with my passport"}
        </JournalButton>
      </div>
      {error && (
        <motion.p
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-stamp"
        >
          {error}
        </motion.p>
      )}
    </>
  );

  if (embedded) return body;

  return (
    <div className="mt-3 border border-journal-rule bg-journal-paper p-3">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
        Your passport signs this too
      </p>
      {body}
    </div>
  );
}
