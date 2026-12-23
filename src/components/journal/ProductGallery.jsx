import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel";
import { tickHaptic } from "@/lib/haptics";

// The one slide builder for every product surface (shop, journal, public
// trace, desk, atlas sheet): retailer photos when the data carries them,
// then the shopper's own photo, then the labelled ink illustration. Keep
// this order/labels identical everywhere so the gallery reads the same
// whatever screen you're on.
export function productSlides({ images = [], photoUrl = null, photoLabel = "Your photo", name = "Piece", illustration = null } = {}) {
  const slides = (images || []).map((src, i) => ({
    id: `retail-${i}`, src,
    alt: `${name} — retailer photo ${i + 1}`,
    label: "Retailer photo",
  }));
  if (photoUrl) slides.push({ id: "photo", src: photoUrl, alt: `Your photo of ${name}`, label: photoLabel });
  if (illustration) slides.push({ id: "illustration", label: "Illustration", node: illustration });
  return slides;
}

// Best-in-class fashion PDP primitive (docs/consumer-feel.md §7): a swipeable
// photo carousel (Embla) with counter + dots, and tap-to-zoom lightbox with
// pinch / wheel / double-tap zoom and drag pan. Slides are photos when the
// data carries them (`src`); an illustration slide (`node`) is labelled as
// such — never presented as a photograph.
export default function ProductGallery({ slides, ariaLabel = "Product photos" }) {
  const reduce = useReducedMotion();
  const [api, setApi] = useState(null);
  const [index, setIndex] = useState(0);
  const prevIndex = useRef(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => {
      const i = api.selectedScrollSnap();
      if (i !== prevIndex.current) tickHaptic(prevIndex.current, i, 1);
      prevIndex.current = i;
      setIndex(i);
    };
    onSelect();
    api.on("select", onSelect);
    return () => api.off("select", onSelect);
  }, [api]);

  if (!slides?.length) return null;
  const many = slides.length > 1;

  return (
    <section className="pg" aria-label={ariaLabel}>
      <Carousel setApi={setApi} opts={{ align: "start", loop: false }} aria-label={ariaLabel}>
        <CarouselContent className="ml-0">
          {slides.map((s) => (
            <CarouselItem key={s.id} className="pl-0">
              <GallerySlide slide={s} many={many} />
            </CarouselItem>
          ))}
        </CarouselContent>
        {many && (
          <>
            <button type="button" className="pg-arrow pressable" onClick={() => api?.scrollPrev()}
              disabled={index === 0} aria-label="Previous photo">←</button>
            <button type="button" className="pg-arrow pg-arrow-next pressable" onClick={() => api?.scrollNext()}
              disabled={index === slides.length - 1} aria-label="Next photo">→</button>
          </>
        )}
      </Carousel>
      <div className="pg-meta">
        {many ? (
          <div className="pg-dots" role="group" aria-label="Choose photo">
            {slides.map((s, i) => (
              <button key={s.id} type="button" className={`pg-dot pressable${i === index ? " pg-dot-on" : ""}`}
                aria-label={`Photo ${i + 1}: ${s.label || s.alt || ""}`} aria-current={i === index || undefined}
                onClick={() => api?.scrollTo(i)} />
            ))}
          </div>
        ) : <span />}
        <span className="pg-count" aria-live="polite">{index + 1} / {slides.length}</span>
      </div>
    </section>
  );
}

// One slide. Photo slides carry their own lightbox state via ZoomLightbox
// mounted above keyed by the active index — simpler: the figure itself is
// the zoom surface (double-click / pinch right on the slide, fashion apps
// zoom in place or fullscreen; we do fullscreen for thumb space).
function GallerySlide({ slide, many }) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  return (
    <figure className="pg-fig">
      {slide.src && !broken ? (
        <button type="button" className="pg-photo-btn pressable" onClick={() => setOpen(true)}
          aria-label={`Zoom photo: ${slide.alt || slide.label || "product photo"}`}>
          <img className="pg-photo" src={slide.src} alt={slide.alt || ""} draggable={false}
            onError={() => setBroken(true)} />
          <span className="pg-zoomhint" aria-hidden="true">Tap to zoom</span>
        </button>
      ) : (
        <div className="pg-node">{broken ? <span>Photo unavailable</span> : slide.node}</div>
      )}
      {slide.label && <figcaption className="pg-label">{slide.label}</figcaption>}
      <AnimatePresence>
        {open && slide.src && (
          <ZoomOverlay key="zoom" src={slide.src} alt={slide.alt || ""} onClose={() => setOpen(false)} />
        )}
      </AnimatePresence>
    </figure>
  );
}

function ZoomOverlay({ src, alt, onClose }) {
  const reduce = useReducedMotion();
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const last = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const clamp = (v) => Math.min(4, Math.max(1, v));
  const reset = () => { setScale(1); setPan({ x: 0, y: 0 }); };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    last.current = { x: e.clientX, y: e.clientY };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale };
    }
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.dist > 0) setScale(clamp(pinch.current.scale * (dist / pinch.current.dist)));
    } else if (pointers.current.size === 1 && scale > 1 && last.current) {
      setPan((p) => ({ x: p.x + e.clientX - last.current.x, y: p.y + e.clientY - last.current.y }));
      last.current = { x: e.clientX, y: e.clientY };
    }
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    last.current = null;
    if (scale <= 1.05) reset();
  };

  // Portal: Embla's transformed track would otherwise become the containing
  // block for position:fixed and trap the lightbox inside the slide.
  return createPortal(
    <motion.div className="pg-lightbox" role="dialog" aria-modal="true" aria-label={`Zoomed photo: ${alt}`}
      initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}>
      <button type="button" className="pg-close pressable" onClick={onClose} aria-label="Close zoom">✕</button>
      <span className="pg-zoomhint pg-zoomhint-light">Pinch, scroll or double-tap to zoom · drag to pan</span>
      <motion.img src={src} alt={alt} draggable={false}
        className="pg-zoom-img"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, cursor: scale > 1 ? "grab" : "zoom-in" }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onWheel={(e) => { e.preventDefault(); setScale((s) => clamp(s + (e.deltaY < 0 ? 0.25 : -0.25))); }}
        onDoubleClick={() => (scale > 1 ? reset() : setScale(2.5))} />
    </motion.div>,
    document.body,
  );
}
