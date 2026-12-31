import React, { useRef, useState } from "react";
import { Camera, Loader2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { processPhotoFile } from "@/lib/evidencePhotos";
import { buildTrailRecord, trailRecordJson } from "@/lib/trailEvidence";
import { anchorDecision } from "@/lib/stellarDirect";
import { updateTally, addTrailPhoto, markWorn, localDay, trailPhotosOf } from "@/lib/garmentTally";
import { vibrate, successHaptic } from "@/lib/haptics";

// The photo-first journal — phase 3 of docs/life-records.md.
//
// The photo IS the wear evidence. People already photograph what they wear;
// the journal stops asking for bookkeeping and makes that existing behaviour
// the record. Every photo is anchored WHEN IT IS ADDED — never held back and
// committed at sale time, because that is exactly what a fabricator would do:
// anti-backdating only exists if the trail grows in real time.
//
// What each anchor commits to is deliberately minimal: the photo's content
// hash, and the fingerprint of this item's purchase receipt — the
// chain-of-custody link. Nothing else. The ledger's time is the only time
// that ever means anything.
//
// Honest degradation, as everywhere in jejak: if the upload or the anchor
// fails, nothing is half-kept — the owner is told plainly and the tally is
// untouched. Sparse is fine: five photos across a year is a documented life.

const shortDay = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export default function WearPhotoTrail({ decision, tally, onTally }) {
  const inputRef = useRef(null);
  const [state, setState] = useState("idle"); // idle|processing|uploading|anchoring|error
  const [errorNote, setErrorNote] = useState("");
  const photos = trailPhotosOf(tally);
  const busy = state === "processing" || state === "uploading" || state === "anchoring";

  const handleFile = async (file) => {
    setErrorNote("");
    setState("processing");
    vibrate(6);
    let processed;
    try {
      processed = await processPhotoFile(file);
    } catch {
      setState("error");
      setErrorNote("That photo couldn't be read — try another.");
      return;
    }
    setState("uploading");
    let url;
    try {
      const uploadFile = new File([processed.blob], `jejak-wear-${processed.sha256.slice(0, 12)}.jpg`, {
        type: "image/jpeg",
      });
      const res = await base44.integrations.Core.UploadFile({ file: uploadFile });
      url = res?.file_url;
      if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("no public URL");
    } catch {
      setState("error");
      setErrorNote("The copy didn't land — nothing was locked. Try again in a moment.");
      return;
    }
    setState("anchoring");
    try {
      const record = buildTrailRecord({ receiptHash: decision.hashHex, photoHash: processed.sha256 });
      const anchor = await anchorDecision({
        canonicalJson: trailRecordJson(record),
        pieceId: decision.envelope?.receipt?.piece?.id || decision.pieceName || "piece",
        mode: "wear",
      });
      const entry = {
        sha256: processed.sha256,
        url,
        tx: anchor.hash,
        ledger: anchor.ledger,
        anchoredAt: new Date().toISOString(),
      };
      // The photo is the day's wear — one tap fewer, and the count stays approximate.
      onTally(updateTally(decision.hashHex, (t) => markWorn(addTrailPhoto(t, entry), localDay())));
      successHaptic();
      setState("idle");
    } catch {
      setState("error");
      setErrorNote("The ledger couldn't lock it right now — nothing was anchored.");
    }
  };

  return (
    <div className="mt-3">
      {photos.length > 0 && (
        <div className="mb-2 flex flex-wrap items-end gap-2.5">
          {photos.map((p) => (
            <figure key={p.tx} className="w-14">
              <img
                src={p.url}
                alt="A photo along the way"
                className="h-14 w-14 rounded-[2px] border border-journal-rule object-cover"
              />
              <figcaption className="mt-0.5 text-center font-plexmono text-[9px] uppercase tracking-[0.06em] text-journal-ink-soft">
                {shortDay(p.anchoredAt)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-journal-ink/40 bg-journal-paper px-3 py-1.5 font-grotesk text-[13px] font-medium text-journal-ink transition hover:-translate-y-px disabled:opacity-50"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
          {state === "processing"
            ? "Reading it…"
            : state === "uploading"
              ? "Keeping a copy…"
              : state === "anchoring"
                ? "Locking it on the ledger…"
                : photos.length > 0
                  ? "Add another photo"
                  : "Add a photo"}
        </button>
        {photos.length === 0 && !busy && (
          <span className="font-grotesk text-[12px] leading-snug text-journal-ink-soft">
            A photo is locked to the record the day you add it — the trail grows in real time or it means nothing.
          </span>
        )}
      </div>
      {state === "error" && (
        <p className="mt-1.5 flex items-start gap-1 font-grotesk text-[12px] leading-snug text-journal-stamp">
          <AlertCircle size={12} className="mt-0.5 shrink-0" /> {errorNote}
        </p>
      )}
    </div>
  );
}
