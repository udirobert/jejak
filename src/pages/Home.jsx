import React, { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useApp } from "@/lib/AppContext";
import { base44 } from "@/api/base44Client";
import { getProduct, DEMO_CHIPS } from "@/data";
import { featuredDungarees, featuredPaths } from "@/data/featuredDungarees";
import ScreenShell from "@/components/ScreenShell";
import ProductPicker from "@/components/ProductPicker";
import JournalButton from "@/components/journal/JournalButton";
import MarginNote from "@/components/journal/MarginNote";
import Specimen from "@/components/journal/Specimen";
import WashiTape from "@/components/journal/WashiTape";
import { formatMoney } from "@/lib/money";
import { originCountry } from "@/lib/provenance";
import { startTour, markSeen, tourSeen } from "@/lib/tour";
import { vibrate, selectHaptic } from "@/lib/haptics";
import CameraCapture from "@/components/journal/CameraCapture";
import { pieces } from "@/lib/shop";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

export default function Home() {
  const {
    product,
    market,
    currency,
    traces,
    origins,
    workerTotal,
    setPhoto,
    setPhotoFile,
    setPhotoUrl,
    setProduct,
    setPendingDescribe,
    setScreen,
    setLowConfidence,
    setCustomPrice,
    setMakerTip,
  } = useApp();
  const reduce = useReducedMotion();
  const { isAuthenticated, navigateToLogin } = useAuth();
  const navigate = useNavigate();
  const [describe, setDescribe] = useState({ description: "", price: "", brand: "" });
  const receiptRef = useRef(null);
  const cameraRef = useRef(null);
  const libraryRef = useRef(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [, setUploading] = useState(false);
  const [describeOpen, setDescribeOpen] = useState(false);
  const [tourBanner, setTourBanner] = useState(() => !tourSeen());
  const [cameraOpen, setCameraOpen] = useState(false);
  const [handoff, setHandoff] = useState(false); // photo preview shown while the screen morphs to Identifying

  const openCamera = () => setCameraOpen(true);

  const handleBarcode = (code) => {
    setCameraOpen(false);
    const hit = pieces.find((p) => p.id === code || p.sku === code || p.url?.includes(code));
    if (hit?.id === "cotton") {
      toast.success(`Barcode read — ${hit.name}. This is the featured pair.`);
      navigate(featuredPaths.market);
      return;
    }
    if (hit) {
      toast.success(`Barcode read — ${hit.name}. It's ticketed in the shop.`);
      navigate("/shop");
      return;
    }
    setDescribeOpen(true);
    setDescribe((d) => ({ ...d, description: `Barcode ${code}` }));
    toast.success(`Barcode ${code} read — describe the piece and trace it.`);
  };

  const beginTour = () => {
    setTourBanner(false);
    pickChipFlow("hoodie");
    startTour();
  };

  const dismissTourBanner = () => {
    setTourBanner(false);
    markSeen();
  };

  const handleFiles = async (files) => {
    const file = files && files[0];
    if (!file) {
      setPickerOpen(true);
      return;
    }
    vibrate(10);
    setPhoto(URL.createObjectURL(file));
    setPhotoFile(file);
    setLowConfidence(false);
    setCustomPrice(null);
    setMakerTip(0);
    // Brief preview + shared-element morph into Identifying's polaroid
    // (layoutId="trace-photo" on both sides; Flow's popLayout keeps this
    // screen mounted during the handoff so the photo can fly across).
    if (reduce) {
      setScreen("identifying");
    } else {
      setHandoff(true);
      setTimeout(() => setScreen("identifying"), 280);
    }
    try {
      setUploading(true);
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri });
      setPhotoUrl(signed_url);
    } catch {
      setPhotoUrl("");
    } finally {
      setUploading(false);
    }
  };

  const pickChipFlow = (id) => {
    vibrate(8);
    setProduct(getProduct(id));
    setLowConfidence(false);
    setCustomPrice(null);
    setMakerTip(0);
    setPhoto(null);
    setPhotoFile(null);
    setPhotoUrl(null);
    setScreen("identifying");
  };

  const submitDescribe = (e) => {
    e.preventDefault();
    if (!describe.description.trim()) return;
    vibrate(8);
    setProduct(null);
    setPhoto(null);
    setPhotoFile(null);
    setPhotoUrl(null);
    setLowConfidence(false);
    setCustomPrice(describe.price ? Number(describe.price) : null);
    setMakerTip(0);
    setPendingDescribe({
      description: describe.description.trim().slice(0, 200),
      price: describe.price ? Number(describe.price) : null,
      brand: describe.brand.trim(),
    });
    setScreen("identifying");
  };

  const handleReceiptFile = async (files) => {
    const file = files && files[0];
    if (!file) return;
    if (!isAuthenticated) { navigateToLogin(); return; }
    vibrate(8);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const rec = await base44.entities.Receipt.create({ file_uri, market, status: "uploaded" });
      navigate(`/journal?receipt=${rec.id}`);
    } catch {
      toast.error("Couldn't start that receipt — try again.");
    }
  };

  const reveal = (delay) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.4, ease: "easeOut" } };

  const statusLine =
    traces > 0
      ? `${traces} traced · ${origins.length} origin${origins.length === 1 ? "" : "s"} · ${formatMoney(workerTotal, currency)} to makers`
      : null;

  const streakChip = statusLine && (
    <button
      type="button"
      onClick={() => { vibrate(6); navigate("/impact"); }}
      className="mt-3 inline-flex items-center gap-2 border border-journal-rule bg-journal-card px-2.5 py-1 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft no-tap hover:border-journal-stamp hover:text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-journal-stamp" />
      {statusLine}
      <span className="text-journal-stamp">→</span>
    </button>
  );

  const describeForm = (
    <form onSubmit={submitDescribe} className="max-w-md border border-journal-rule bg-journal-card p-4">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">Describe it instead</p>
      <input
        value={describe.description}
        onChange={(e) => setDescribe((d) => ({ ...d, description: e.target.value }))}
        placeholder="e.g. grey merino wool jumper from Uniqlo"
        maxLength={200}
        className="mt-2 w-full border border-journal-rule bg-journal-paper px-3 py-2.5 font-grotesk text-sm text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input
          value={describe.brand}
          onChange={(e) => setDescribe((d) => ({ ...d, brand: e.target.value }))}
          placeholder="Brand (optional)"
          className="w-full border border-journal-rule bg-journal-paper px-3 py-2 font-grotesk text-sm text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
        />
        <input
          value={describe.price}
          onChange={(e) => setDescribe((d) => ({ ...d, price: e.target.value.replace(/[^0-9.]/g, "") }))}
          inputMode="decimal"
          placeholder={`Price in ${currency === "SGD" ? "S$" : "£"} (optional)`}
          className="w-full border border-journal-rule bg-journal-paper px-3 py-2 font-grotesk text-sm text-journal-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
        />
      </div>
      <div className="mt-3 flex items-center gap-4">
        <JournalButton onClick={submitDescribe}>Trace it</JournalButton>
      </div>
    </form>
  );

  const specimenCard = (c, i, compact = false) => {
    const p = getProduct(c.id);
    const origin = originCountry(p, market, null);
    return (
      <motion.button
        key={c.id}
        {...reveal(0.36 + i * 0.07)}
        type="button"
        onClick={() => pickChipFlow(c.id)}
        className={`group border border-journal-rule bg-journal-card p-4 text-left shadow-[3px_3px_0_0_transparent] transition-all no-tap hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_var(--j-stamp)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
          compact ? "w-[42%] shrink-0 snap-start" : ""
        }`}
      >
        <div className="aspect-[200/160]">
          <Specimen id={c.id} className="h-full w-full" title={`${c.label} illustration`} />
        </div>
        <p className="mt-3 font-serif-display text-lg text-journal-ink" style={displayFont}>{c.label}</p>
        <p className="mt-0.5 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
          {formatMoney(p.markets[market].price, currency, { minDigits: 0, maxDigits: 0 })} · {origin}
        </p>
      </motion.button>
    );
  };

  const featuredLink = (
    <JournalButton to={featuredPaths.trace} variant="secondary" className="mt-3">
      <Specimen id={featuredDungarees.specimen} className="w-10 shrink-0" />
      Lucy &amp; Yak dungarees · UK example
    </JournalButton>
  );

  return (
    <ScreenShell section="Trace · new entry">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <input ref={libraryRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <input ref={receiptRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleReceiptFile(e.target.files)} />

      <CameraCapture
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onCapture={(f) => { setCameraOpen(false); handleFiles([f]); }}
        onBarcode={handleBarcode}
        onFallback={() => cameraRef.current?.click()}
      />
      {handoff && photo && (
        <div className="pointer-events-none fixed inset-x-0 top-[16%] z-40 flex justify-center" aria-hidden="true">
          <motion.img layoutId="trace-photo" src={photo} alt="" className="h-28 w-28 rotate-[-3deg] border border-journal-rule object-cover shadow-[0_18px_40px_-18px_rgba(30,27,22,0.5)]" />
        </div>
      )}

      {/* ===== Mobile layout (below md) ===== */}
      <div className="flex flex-1 flex-col px-5 pb-28 pt-6 md:hidden">
        <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">New entry</p>
        <h1 className="mt-3 font-serif-display text-4xl leading-[1.02] text-journal-ink" style={displayFont}>
          What is it <em className="italic text-journal-stamp">hiding</em>?
        </h1>
        <p className="mt-3 max-w-md font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
          Scan something before you buy it, or something you already own. Guess what the label does not tell you, then reveal the route, money split and evidence behind it.
        </p>
        {statusLine && streakChip}

        {tourBanner && (
          <div className="mt-4 flex items-center justify-between border border-dashed border-journal-stamp/60 bg-journal-card px-3 py-2">
            <MarginNote tone="stamp">New here? Take the 20-second tour</MarginNote>
            <button
              type="button"
              onClick={dismissTourBanner}
              aria-label="Dismiss tour note"
              className="ml-2 shrink-0 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft no-tap hover:text-journal-ink"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Ink-stamp shutter */}
        <div className="mt-8 flex flex-col items-center">
          <motion.button
            type="button"
            whileTap={reduce ? undefined : { scale: 0.92 }}
            onClick={() => {
              selectHaptic();
              openCamera();
            }}
            aria-label="Snap a photo to trace"
            className="flex h-28 w-28 rotate-[-4deg] flex-col items-center justify-center rounded-full border-[2px] border-journal-stamp text-journal-stamp no-tap shadow-[inset_0_0_0_3px_var(--j-card),inset_0_0_0_5px_var(--j-stamp)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
          >
            <svg viewBox="0 0 48 40" className="h-8 w-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="10" width="40" height="26" rx="3" />
              <path d="M16 10 L20 4 L28 4 L32 10" />
              <circle cx="24" cy="22" r="8" />
              <circle cx="24" cy="22" r="3" />
            </svg>
            <span className="mt-1 font-plexmono text-[11px] font-medium uppercase tracking-[0.2em]">Snap</span>
          </motion.button>
          {!tourBanner && (
            <button
              type="button"
              onClick={beginTour}
              className="mt-3 font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft underline decoration-journal-stamp underline-offset-4 no-tap hover:text-journal-ink"
            >
              Take the 20-second tour
            </button>
          )}
        </div>

        {/* Secondary entries */}
        <div className="mt-6 flex flex-col items-center gap-3 font-grotesk text-sm">
          <button type="button" onClick={() => libraryRef.current?.click()} className="text-journal-ink underline decoration-journal-rule underline-offset-4 no-tap">
            or upload one
          </button>
          <button
            type="button"
            onClick={() => setDescribeOpen((v) => !v)}
            className="text-journal-ink underline decoration-journal-rule underline-offset-4 no-tap"
          >
            describe it instead
          </button>
          {describeOpen && <div className="mt-1 w-full">{describeForm}</div>}
          <button type="button" onClick={() => receiptRef.current?.click()} className="text-journal-ink underline decoration-journal-rule underline-offset-4 no-tap">
            trace a whole receipt
          </button>
        </div>

        {/* Specimen strip */}
        <div className="mt-8">
          <p className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-ink-soft">
            Or start with a specimen
          </p>
          {featuredLink}
          <div className="-mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 scrollbar-hide">
            {DEMO_CHIPS.map((c, i) => specimenCard(c, i, true))}
          </div>
        </div>

        {traces > 0 && product && (
          <button
            type="button"
            onClick={() => { vibrate(6); setScreen("journey"); }}
            className="mt-6 flex w-full items-center justify-between border border-journal-rule bg-journal-card px-4 py-3 text-left no-tap hover:bg-journal-paper/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
          >
            <span className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">Last entry</span>
            <span className="font-grotesk text-sm font-medium text-journal-ink">
              {product.name} · {formatMoney(product.markets[market].price, currency, { minDigits: 0, maxDigits: 0 })} →
            </span>
          </button>
        )}
      </div>

      {/* ===== Desktop layout (md and up) ===== */}
      <div className="hidden flex-1 gap-10 px-5 pb-10 pt-6 md:grid lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:px-10 lg:pt-12">
        {/* Capture */}
        <div>
          <motion.p {...reveal(0)} className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-stamp">
            New entry
          </motion.p>
          <motion.h1 {...reveal(0.08)} className="mt-3 font-serif-display text-5xl leading-[1.02] text-journal-ink md:text-6xl" style={displayFont}>
            What is it <em className="italic text-journal-stamp">hiding</em>?
          </motion.h1>
          <motion.p {...reveal(0.16)} className="mt-4 max-w-md font-grotesk text-[15px] leading-relaxed text-journal-ink-soft">
            Scan the thing in your hand. Guess what the label does not tell you, then compare the evidence-backed reveal with the crowd.
          </motion.p>
          {statusLine && (
            <motion.div {...reveal(0.2)}>{streakChip}</motion.div>
          )}

          <motion.div {...reveal(0.26)} className="relative mt-8 max-w-md">
            <div className="relative rotate-[-1deg] border border-journal-rule bg-journal-card p-4 shadow-[0_18px_40px_-18px_rgba(30,27,22,0.35)]">
              <WashiTape />
              <div className="flex aspect-[4/3] flex-col items-center justify-center border-2 border-dashed border-journal-rule bg-journal-paper/60 px-6 text-center">
                <svg viewBox="0 0 48 40" className="h-10 w-12 text-journal-ink-soft" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4" y="10" width="40" height="26" rx="3" />
                  <path d="M16 10 L20 4 L28 4 L32 10" />
                  <circle cx="24" cy="22" r="8" />
                  <circle cx="24" cy="22" r="3" />
                </svg>
                <p className="mt-4 font-grotesk text-sm font-medium text-journal-ink">A clear photo works best</p>
                <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                  jpg · png · your camera
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <JournalButton onClick={openCamera}>Snap a photo</JournalButton>
                <JournalButton variant="secondary" onClick={() => libraryRef.current?.click()}>
                  Upload one
                </JournalButton>
              </div>
            </div>
            <div className="mt-3">
              <MarginNote tone="ink">your photo stays private</MarginNote>
            </div>
            <div className="mt-6">{describeForm}</div>

            <div className="mt-4 flex max-w-md items-center gap-4">
              <JournalButton variant="secondary" onClick={() => receiptRef.current?.click()}>
                Trace a whole receipt
              </JournalButton>
              <button
                type="button"
                onClick={beginTour}
                className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft underline decoration-journal-stamp underline-offset-4 no-tap hover:text-journal-ink"
              >
                Take the 20-second tour
              </button>
            </div>
          </motion.div>

          {traces > 0 && product && (
            <motion.button
              {...reveal(0.34)}
              type="button"
              onClick={() => { vibrate(6); setScreen("journey"); }}
              className="mt-8 flex w-full max-w-md items-center justify-between border border-journal-rule bg-journal-card px-4 py-3 text-left no-tap hover:bg-journal-paper/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp"
            >
              <span className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">Last entry</span>
              <span className="font-grotesk text-sm font-medium text-journal-ink">
                {product.name} · {formatMoney(product.markets[market].price, currency, { minDigits: 0, maxDigits: 0 })} →
              </span>
            </motion.button>
          )}
        </div>

        {/* Specimens */}
        <div>
          <motion.p {...reveal(0.3)} className="font-plexmono text-[11px] uppercase tracking-[0.18em] text-journal-ink-soft">
            Or start with a specimen
          </motion.p>
          {featuredLink}
          <div className="mt-5 grid grid-cols-2 gap-4">
            {DEMO_CHIPS.map((c, i) => specimenCard(c, i))}
          </div>
        </div>
      </div>

      <ProductPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        message="We couldn't identify this one. Pick the closest match and we'll show a category-level estimate."
      />
    </ScreenShell>
  );
}
