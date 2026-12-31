import React, { useRef, useState } from "react";
import { Camera, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { processPhotoFile } from "@/lib/evidencePhotos";
import { buildContinuation, continuationJson } from "@/lib/continuation";
import { anchorDecision } from "@/lib/stellarDirect";
import { keepRecord, getKept } from "@/lib/keptRecords";
import { statementHash } from "@/lib/sellerStatement";
import { markBought } from "@/lib/garmentTally";
import { vibrate, successHaptic } from "@/lib/haptics";

// "Is this yours now? Continue the record." — phase 4 of docs/life-records.md.
//
// One tap, never a signup. The buyer's browser anchors a continuation
// committing to the fingerprint of the seller statement they just checked —
// because a hash commitment can only point at something that already exists,
// the moment honestly orders itself: the sale came first, the keeping after.
//
// The optional first photo in their hands is the same evidence pattern as
// everywhere in jejak: hashed on-device, copy kept, content hash committed.
// Skipping it is one tap and never shamed — the continuation is still a real
// chain link, honestly weaker.
//
// What the panel never says: that anyone is who they are. The chain proves
// continuity of the record — the copy underneath says exactly that.

export default function ContinueRecord({ receiptHash, pieceId, statement, statementTx, chainHistory, envelope, onKept }) {
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState(null); // { sha256, url, previewUrl } | null
  const [photoState, setPhotoState] = useState("idle"); // idle|processing|uploading|ready|error
  const [state, setState] = useState("idle"); // idle|anchoring|done|error
  const [errorNote, setErrorNote] = useState("");

  const alreadyKept = getKept(receiptHash);
  if (alreadyKept?.continuationTx) {
    return (
      <p className="mt-4 border border-journal-materials/30 bg-journal-materials/5 px-4 py-3 text-[13px] leading-relaxed text-journal-ink">
        This record is already in your keeping — it&apos;s waiting in your journal.
      </p>
    );
  }

  const handleFile = async (file) => {
    setPhotoState("processing");
    let processed;
    try {
      processed = await processPhotoFile(file);
    } catch {
      setPhotoState("error");
      return;
    }
    const previewUrl = URL.createObjectURL(processed.blob);
    setPhotoState("uploading");
    try {
      const uploadFile = new File([processed.blob], `jejak-hands-${processed.sha256.slice(0, 12)}.jpg`, {
        type: "image/jpeg",
      });
      const res = await base44.integrations.Core.UploadFile({ file: uploadFile });
      const url = res?.file_url;
      if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("no public URL");
      setPhoto({ sha256: processed.sha256, url, previewUrl });
      setPhotoState("ready");
    } catch {
      setPhoto({ sha256: processed.sha256, url: null, previewUrl });
      setPhotoState("error");
    }
  };

  const proceed = async () => {
    vibrate(6);
    setState("anchoring");
    setErrorNote("");
    try {
      const predHash = await statementHash(statement);
      const continuation = buildContinuation({ predecessorHash: predHash, photoHash: photo?.sha256 ?? null });
      const anchor = await anchorDecision({
        canonicalJson: continuationJson(continuation),
        pieceId: pieceId || "piece",
        mode: "keep",
      });
      const custody = {
        envelope,
        statement,
        statementTx: statementTx ?? null,
        chainHistory: Array.isArray(chainHistory) ? chainHistory : [],
        continuation,
        continuationTx: anchor.hash,
        continuationPhotoUrl: photo?.url ?? null,
      };
      keepRecord(receiptHash, custody);
      // Continuing the record IS acquiring the thing — the wear diary starts now.
      markBought(receiptHash, new Date().toISOString());
      successHaptic();
      setState("done");
      onKept?.();
    } catch {
      setState("error");
      setErrorNote("The ledger couldn't lock it right now — nothing was anchored. Try again in a moment.");
    }
  };

  if (state === "done") {
    return (
      <div className="mt-4 border border-journal-materials/40 bg-journal-materials/5 px-4 py-3">
        <p className="flex items-center gap-1.5 font-grotesk text-sm font-medium text-journal-ink">
          <CheckCircle2 size={14} className="text-journal-materials" /> It&apos;s in your keeping now.
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-journal-ink-soft">
          The record of its life travels with the thing — your keeping of it was locked onto the
          ledger just now, continuing from the words you checked. When you pass it on one day,
          the next keeper sees the whole life, including your part.
        </p>
        <a href="/journal" className="mt-2 inline-flex min-h-[40px] items-center font-grotesk text-[13px] font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp">
          Open your journal
        </a>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-6 border-t border-journal-ink/15 pt-5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] items-center rounded-[2px] border border-journal-ink bg-journal-paper px-4 py-2 font-grotesk text-sm font-medium text-journal-ink shadow-[2px_2px_0_0_var(--j-rule)] transition hover:-translate-y-px"
        >
          Is this yours now? Continue the record
        </button>
      </div>
    );
  }

  return (
    <div className="mt-6 border-t border-journal-ink/15 pt-5">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
        passing it on
      </p>
      <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-journal-ink">
        If this thing is yours now, you can continue its record. One tap locks your keeping of it
        onto the ledger, continuing from the seller&apos;s words you just checked — the life of the
        object goes on in your hands, and one day the next keeper sees the whole of it.
      </p>
      <p className="mt-1 max-w-md text-[12px] leading-relaxed text-journal-ink-soft">
        What this proves is continuity of the record — never who anyone is. No account, nothing
        to sign up for.
      </p>

      <div className="mt-3 flex items-start gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) handleFile(f);
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border transition ${
            photoState === "ready" || photo?.previewUrl
              ? "border-journal-rule"
              : "border-dashed border-journal-ink/30 bg-journal-card/60 hover:border-journal-ink/60"
          }`}
        >
          {photo?.previewUrl ? (
            <img src={photo.previewUrl} alt="Its first photo in your hands" className="h-full w-full object-cover" />
          ) : photoState === "processing" || photoState === "uploading" ? (
            <Loader2 size={14} className="animate-spin text-journal-ink-soft" />
          ) : (
            <span className="flex flex-col items-center gap-1 px-1">
              <Camera size={14} className="text-journal-ink-soft" />
              <span className="font-grotesk text-[10px] leading-tight text-journal-ink-soft">its first photo in your hands</span>
            </span>
          )}
        </button>
        <div className="min-w-0 flex-1">
          {photoState === "ready" && (
            <p className="font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-materials">
              fingerprinted — rides the continuation
            </p>
          )}
          {photoState === "error" && (
            <p className="font-grotesk text-[12px] leading-snug text-journal-stamp">
              The copy didn&apos;t land — the continuation will carry no photo, honestly weaker. You can try again or go ahead without.
            </p>
          )}
          {photoState === "idle" && (
            <p className="font-grotesk text-[12px] leading-snug text-journal-ink-soft">
              A photo is optional — it&apos;s evidence the thing really changed hands as described.
              Re-encoded on your device first, so location data never leaves it.
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={state === "anchoring" || photoState === "processing" || photoState === "uploading"}
          onClick={proceed}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] bg-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] transition hover:-translate-y-px disabled:opacity-50"
        >
          {state === "anchoring" && <Loader2 size={14} className="animate-spin" />}
          {state === "anchoring"
            ? "Locking it on the ledger…"
            : photo?.sha256 && photoState === "ready"
              ? "Continue it, with the photo"
              : "Continue the record"}
        </button>
        <button
          type="button"
          disabled={state === "anchoring"}
          onClick={() => setOpen(false)}
          className="inline-flex min-h-[40px] items-center font-grotesk text-[13px] text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink disabled:opacity-50"
        >
          Not mine
        </button>
      </div>
      {state === "error" && (
        <p className="mt-2 flex items-start gap-1 font-grotesk text-[12px] leading-snug text-journal-stamp">
          <AlertCircle size={12} className="mt-0.5 shrink-0" /> {errorNote}
        </p>
      )}
    </div>
  );
}
