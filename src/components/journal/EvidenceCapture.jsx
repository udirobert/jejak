import React, { useEffect, useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { processPhotoFile, evidencePhotoEntry } from "@/lib/evidencePhotos";

// The registration moment — "photograph the receipt, photograph the thing."
//
// Optional but presented as the default: skipping is one tap, and the record
// simply carries less evidence — honestly, never with shame. Each photo is
// downscaled and re-encoded on-device (stripping EXIF — location data never
// leaves it), hashed as the exact bytes that get uploaded, and committed
// inside the sealed record itself, so the single existing anchor covers the
// photos with zero new transactions.
//
// What the owner is promised, in plain words: these exact pixels are
// fingerprinted into the record — swap them later and the fingerprint breaks.

const SLOT_COPY = {
  receipt: {
    label: "The receipt",
    hint: "the order confirmation, or the paper one",
  },
  firstday: {
    label: "The thing itself",
    hint: "its first photo, on day one",
  },
};

function Slot({ kind, slot, onFile }) {
  const inputRef = useRef(null);
  const copy = SLOT_COPY[kind];
  const busy = slot?.status === "processing" || slot?.status === "uploading";

  return (
    <div className="min-w-0 flex-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        data-evidence-kind={kind}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(kind, f);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`flex min-h-[96px] w-full items-center justify-center overflow-hidden rounded-[2px] border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
          slot?.status === "ready"
            ? "border-journal-rule"
            : slot?.status === "error"
              ? "border-journal-stamp/50 bg-journal-stamp/5"
              : "border-dashed border-journal-ink/30 bg-journal-card/60 hover:border-journal-ink/60"
        }`}
      >
        {slot?.previewUrl ? (
          <img
            src={slot.previewUrl}
            alt={`${copy.label} — captured`}
            className="h-full max-h-[160px] w-full object-cover"
          />
        ) : busy ? (
          <Loader2 size={16} className="animate-spin text-journal-ink-soft" />
        ) : (
          <span className="flex flex-col items-center gap-1 px-2 py-3">
            <Camera size={16} className="text-journal-ink-soft" />
            <span className="font-grotesk text-[13px] font-medium text-journal-ink">{copy.label}</span>
            <span className="font-grotesk text-[11px] leading-snug text-journal-ink-soft">{copy.hint}</span>
          </span>
        )}
      </button>
      {slot?.status === "uploading" && (
        <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft/80">
          keeping a copy…
        </p>
      )}
      {slot?.status === "ready" && (
        <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-materials">
          fingerprinted — {copy.label.toLowerCase()}
        </p>
      )}
      {slot?.status === "error" && (
        <p className="mt-1 font-grotesk text-[12px] leading-snug text-journal-stamp">
          That upload didn&apos;t land — tap the photo to try again.
        </p>
      )}
    </div>
  );
}

export default function EvidenceCapture({ busy, onSeal, onCancel }) {
  const [slots, setSlots] = useState({ receipt: null, firstday: null });
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  // Preview object-URLs are released with the component.
  useEffect(
    () => () => {
      for (const s of Object.values(slotsRef.current)) {
        if (s?.previewUrl) URL.revokeObjectURL(s.previewUrl);
      }
    },
    [],
  );

  const handleFile = async (kind, file) => {
    setSlots((s) => {
      if (s[kind]?.previewUrl) URL.revokeObjectURL(s[kind].previewUrl);
      return { ...s, [kind]: { status: "processing" } };
    });
    let processed;
    try {
      processed = await processPhotoFile(file);
    } catch {
      setSlots((s) => ({ ...s, [kind]: { status: "error" } }));
      return;
    }
    const previewUrl = URL.createObjectURL(processed.blob);
    setSlots((s) => ({ ...s, [kind]: { status: "uploading", previewUrl } }));
    try {
      const uploadFile = new File([processed.blob], `jejak-${kind}-${processed.sha256.slice(0, 12)}.jpg`, {
        type: "image/jpeg",
      });
      const res = await base44.integrations.Core.UploadFile({ file: uploadFile });
      const url = res?.file_url;
      if (typeof url !== "string" || !url.startsWith("https://")) {
        throw new Error("upload returned no public URL");
      }
      const entry = evidencePhotoEntry({
        kind,
        sha256: processed.sha256,
        url,
        width: processed.width,
        height: processed.height,
      });
      setSlots((s) => ({ ...s, [kind]: { status: "ready", previewUrl, entry } }));
    } catch {
      setSlots((s) => ({ ...s, [kind]: { status: "error", previewUrl } }));
    }
  };

  const entries = ["receipt", "firstday"]
    .map((k) => slots[k]?.entry)
    .filter(Boolean);
  const uploading = ["receipt", "firstday"].some(
    (k) => slots[k]?.status === "processing" || slots[k]?.status === "uploading",
  );

  return (
    <div className="border border-journal-rule bg-journal-card/40 p-3">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-stamp">
        before it&apos;s sealed
      </p>
      <p className="mt-1 font-grotesk text-[13px] leading-relaxed text-journal-ink">
        Photograph the receipt. Photograph the thing. These exact pixels are fingerprinted into
        the record — swap them later and the fingerprint breaks. They&apos;re re-encoded on your
        device first, so location data never leaves it.
      </p>
      <div className="mt-2.5 flex gap-2.5">
        <Slot kind="receipt" slot={slots.receipt} onFile={handleFile} />
        <Slot kind="firstday" slot={slots.firstday} onFile={handleFile} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={busy || uploading}
          onClick={() => onSeal(entries)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] bg-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] transition hover:-translate-y-px disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : uploading ? <Loader2 size={14} className="animate-spin" /> : null}
          {busy
            ? "Sealing…"
            : uploading
              ? "Keeping the copies…"
              : entries.length > 0
                ? `Seal it with ${entries.length === 2 ? "both photos" : "the photo"}`
                : "Seal it"}
        </button>
        {entries.length === 0 && !uploading && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex min-h-[40px] items-center font-grotesk text-sm text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink disabled:opacity-50"
          >
            Not now
          </button>
        )}
      </div>
      {entries.length > 0 && entries.length < 2 && !uploading && (
        <p className="mt-1.5 font-grotesk text-[12px] leading-snug text-journal-ink-soft">
          One photo is evidence; both are a record.
        </p>
      )}
    </div>
  );
}
