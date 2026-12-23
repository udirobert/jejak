import React, { useEffect, useRef, useState } from "react";
import JournalSheet from "@/components/journal/JournalSheet";
import { successHaptic, tapHaptic } from "@/lib/haptics";

// Live camera capture (docs/consumer-feel.md §7): an in-app viewfinder with
// framing corners, torch where the hardware offers it, and barcode SKU
// scanning via the native BarcodeDetector where available. Falls back to
// the OS file picker when the camera is denied/unavailable (or insecure
// context) — capture must never hard-fail. Photo mode hands a real File to
// the existing identify flow, so downstream behaviour is unchanged.
export default function CameraCapture({ open, onOpenChange, onCapture, onBarcode, onFallback }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [mode, setMode] = useState("photo"); // photo | barcode
  const [error, setError] = useState(null);
  const [torch, setTorch] = useState(false);
  const [torchCapable, setTorchCapable] = useState(false);
  const [barcodeDatum, setBarcodeDatum] = useState("");
  const barcodeSupported = typeof window !== "undefined" && "BarcodeDetector" in window;

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setError(null);
    setMode("photo");
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const track = stream.getVideoTracks()[0];
        setTorchCapable(Boolean(track?.getCapabilities?.().torch));
      } catch {
        if (!cancelled) setError("camera");
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open]);

  // Barcode loop — only in barcode mode, only where the platform offers it.
  useEffect(() => {
    if (!open || mode !== "barcode" || !barcodeSupported) return undefined;
    let detector;
    try {
      detector = new window.BarcodeDetector({
        formats: ["qr_code", "ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39"],
      });
    } catch {
      return undefined;
    }
    const id = setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      try {
        const codes = await detector.detect(video);
        const value = codes?.[0]?.rawValue;
        if (value) {
          successHaptic();
          setBarcodeDatum(value);
          onBarcode?.(value);
        }
      } catch {
        // transient frame errors are normal while aiming
      }
    }, 300);
    return () => clearInterval(id);
  }, [open, mode, barcodeSupported, onBarcode]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorch(next);
      tapHaptic();
    } catch {
      // torch is best-effort hardware sugar
    }
  };

  const snap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      successHaptic();
      onCapture?.(new File([blob], `scan-${Date.now()}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.85);
  };

  return (
    <JournalSheet open={open} onOpenChange={onOpenChange} title="Camera">
      <div className="px-4 pb-6 pt-2">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex border border-journal-rule p-0.5" role="group" aria-label="Capture mode">
            {[["photo", "Photo"], ["barcode", "Barcode"]].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={mode === k}
                onClick={() => { tapHaptic(); setMode(k); }}
                className={`pressable min-h-[40px] px-3 font-plexmono text-[11px] uppercase tracking-[0.12em] no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${mode === k ? "bg-journal-ink text-journal-paper" : "text-journal-ink-soft"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {torchCapable && (
              <button type="button" aria-pressed={torch} onClick={toggleTorch}
                className="pressable min-h-[40px] border border-journal-rule bg-journal-card px-3 font-plexmono text-[11px] uppercase tracking-[0.12em] text-journal-ink no-tap">
                Torch {torch ? "on" : "off"}
              </button>
            )}
            <button type="button" onClick={() => onOpenChange(false)} aria-label="Close camera"
              className="pressable flex min-h-[40px] min-w-[40px] items-center justify-center border border-journal-rule bg-journal-card font-plexmono text-sm text-journal-ink no-tap">
              ✕
            </button>
          </div>
        </div>

        {error ? (
          <div className="mt-4 border border-dashed border-journal-stamp/60 bg-journal-paper p-5 text-center">
            <p className="font-grotesk text-sm text-journal-ink">The camera isn't available here.</p>
            <p className="mt-1 font-grotesk text-[13px] text-journal-ink-soft">No permission, no camera, or an insecure page — the file picker does the same job.</p>
            <button type="button" onClick={() => { onOpenChange(false); onFallback?.(); }}
              className="pressable mt-4 inline-flex min-h-[44px] items-center bg-journal-ink px-5 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] no-tap">
              Use the file picker
            </button>
          </div>
        ) : (
          <>
            <div className="relative mx-auto mt-4 aspect-[3/4] max-h-[54dvh] w-full max-w-[420px] overflow-hidden border border-journal-rule bg-journal-ink">
              <video ref={videoRef} className="h-full w-full object-cover" playsInline muted autoPlay />
              {/* framing corners */}
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-8 w-8 border-l-2 border-t-2 border-journal-paper/90" />
              <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 h-8 w-8 border-r-2 border-t-2 border-journal-paper/90" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 h-8 w-8 border-b-2 border-l-2 border-journal-paper/90" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 h-8 w-8 border-b-2 border-r-2 border-journal-paper/90" />
              {mode === "barcode" && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-1/2 h-[2px] -translate-y-1/2 animate-pulse bg-journal-stamp" />
              )}
            </div>
            <p className="mt-3 text-center font-grotesk text-[13px] text-journal-ink-soft" aria-live="polite">
              {mode === "barcode"
                ? barcodeDatum
                  ? `Read: ${barcodeDatum}`
                  : barcodeSupported
                    ? "Point at a barcode or QR on the label or tag…"
                    : "Barcode scanning needs Chrome — photo capture still works."
                : "Frame the item, then tap the stamp."}
            </p>
            {mode === "photo" && (
              <div className="mt-4 flex justify-center">
                <button type="button" onClick={snap} aria-label="Take photo"
                  className="pressable flex h-20 w-20 rotate-[-4deg] flex-col items-center justify-center rounded-full border-[2px] border-journal-stamp text-journal-stamp shadow-[inset_0_0_0_3px_var(--j-card),inset_0_0_0_5px_var(--j-stamp)] no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
                  <span className="font-plexmono text-[10px] font-medium uppercase tracking-[0.2em]">Snap</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </JournalSheet>
  );
}
