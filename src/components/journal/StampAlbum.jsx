import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import StampArt from "./StampArt";
import TradeEvidence from "./TradeEvidence";
import { stampPlates, outfitSlot } from "./stampPlates";
import { useStampDrag } from "./useStampDrag";
import { getTradeEvidence } from "@/lib/provenance";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import "./stamp-album.css";

const DContent = /** @type {typeof import('@radix-ui/react-dialog').Content} */ (DialogContent);
const DTitle = /** @type {typeof import('@radix-ui/react-dialog').Title} */ (DialogTitle);
const DDescription = /** @type {typeof import('@radix-ui/react-dialog').Description} */ (DialogDescription);

const plates = stampPlates
  .map((p) => ({ ...p, trade: getTradeEvidence({ hs: p.hs }, "GB") }))
  .filter((p) => p.trade?.partners.length);

const countries = [...new Map(plates.flatMap((p) => p.trade.partners.map((partner) => [partner.code, partner.country])))].sort((a, b) =>
  a[1].localeCompare(b[1])
);

const TILT = [-5, 3, -2, 4, -4, 2, -3, 5, -2, 3, -4, 2];

// True on >=lg viewports: pages use it to choose ONE album position (rail vs
// below main content) so no duplicate keyboard nodes exist.
const RAIL_QUERY = "(min-width: 1024px)";
function subscribeRail(callback) {
  const mq = window.matchMedia(RAIL_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}
export function useAlbumRail() {
  return useSyncExternalStore(subscribeRail, () => window.matchMedia(RAIL_QUERY).matches, () => true);
}

export default function StampAlbum({ wide = false, outfit = null, outfitRef = null, onStyle = null }) {
  const reduce = useReducedMotion();
  const [country, setCountry] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [dialogHs, setDialogHs] = useState(null);
  const opener = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const selectId = useId();

  const outfitHs = outfit ? [outfit.top, outfit.feet, outfit.bag].filter(Boolean) : [];
  const matches = plates.filter((p) => !country || p.trade.partners.some((partner) => partner.code === country));
  if (outfit) {
    matches.sort((a, b) => Number(outfitHs.includes(b.hs)) - Number(outfitHs.includes(a.hs)));
  }
  const drag = useStampDrag(outfitRef, onStyle);
  useEffect(() => {
    const el = outfitRef?.current;
    if (!el) return;
    el.toggleAttribute("data-drop-drag", Boolean(drag.dragging));
    el.toggleAttribute("data-drop-over", Boolean(drag.over));
  }, [drag.dragging, drag.over, outfitRef]);
  const countryName = countries.find(([code]) => code === country)?.[1] || "";
  const sparse = Boolean(country) && matches.length <= 4;

  const nextCountry = () => {
    if (!country) return setCountry(countries[0]?.[0] || "");
    const i = countries.findIndex(([code]) => code === country);
    const next = countries[i + 1];
    setCountry(next ? next[0] : "");
  };

  const dialogPlate = plates.find((p) => p.hs === dialogHs) || null;
  const openIndex = dialogPlate ? matches.indexOf(dialogPlate) : -1;
  const cycle = (dir) => {
    if (matches.length < 2 || openIndex < 0) return;
    setDialogHs(matches[(openIndex + dir + matches.length) % matches.length].hs);
  };

  const partnerFor = (plate) =>
    (country && plate.trade.partners.find((p) => p.code === country)) || plate.trade.partners[0];

  return (
    <section aria-label="Trade stamp album" className={`stamp-album${wide ? " sa-wide" : ""}${country ? " sa-filtered" : ""}${sparse ? " sa-sparse" : ""}`}>
      <div className="sa-tape" aria-hidden="true" />
      <div className="sa-head">
        <h3 className="sa-title">Stamp album</h3>
        <span className="sa-hint" aria-hidden="true">{outfit ? (country ? "Filtered · inspect trade" : "Outfit first · inspect trade") : "Pick a stamp"}</span>
        <span className="sa-count font-plexmono">{matches.length}/{plates.length}</span>
      </div>
      <div className="sa-controls">
        <label className="sa-label" htmlFor={selectId}>Trading partner</label>
        <select id={selectId} aria-label="Filter stamps by trading partner" className="sa-select"
          value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map(([code, name]) => (
            <option key={code} value={code}>{name}</option>
          ))}
        </select>
        <button type="button" className="sa-next" onClick={nextCountry} aria-label="Next trading partner">
          <ChevronRight size={15} aria-hidden="true" />
        </button>
        {country ? (
          <button type="button" className="sa-clear" onClick={() => setCountry("")}>All countries</button>
        ) : null}
      </div>
      <p className="sa-source">UK imports by value · top partners, not item origins</p>
      <div className="sa-grid">
        <AnimatePresence initial={!reduce} mode="popLayout">
          {matches.map((plate, i) => (
            <motion.button
              type="button"
              key={plate.hs}
              data-hs={plate.hs}
              layout={reduce ? false : "position"}
              aria-haspopup="dialog"
              aria-label={`Inspect ${plate.name} trade stamp`}
              aria-description={outfitHs.includes(plate.hs) ? "Part of the illustrated outfit" : undefined}
              className={`sa-stamp${outfitHs.includes(plate.hs) ? " sa-fit" : ""}${onStyle && outfitSlot[plate.hs] ? " sa-drag" : ""}`}
              {...(onStyle && outfitSlot[plate.hs] ? drag.bind(plate.hs) : {})}
              initial={reduce ? false : { opacity: 0, y: 12, scale: 0.82, rotate: TILT[i % TILT.length] }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: TILT[i % TILT.length] }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 24, delay: i * 0.035 }}
              whileHover={reduce ? undefined : { rotate: 0, y: -4, transition: { type: "spring", stiffness: 400, damping: 15 } }}
              whileTap={reduce ? undefined : { scale: 0.94 }}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setDialogHs(plate.hs);
                setIsOpen(true);
              }}
            >
              <StampArt plate={plate} index={plates.indexOf(plate)} postmarkCode={country || null} className="sa-art" />
              {outfitHs.includes(plate.hs) ? <span className="sa-fit-tick" aria-hidden="true" /> : null}
            </motion.button>
          ))}
        </AnimatePresence>
        {country ? (
          <figure className="sa-partner-mark" aria-hidden="true">
            <svg viewBox="0 0 120 96" className="sa-partner-svg">
              <path d="M2 66 Q14 57 26 66 T50 66 T74 66 T98 66 T118 66" fill="none" strokeWidth="2" />
              <path d="M2 76 Q14 67 26 76 T50 76 T74 76 T98 76 T118 76" fill="none" strokeWidth="1.6" />
              <circle cx="56" cy="38" r="30" fill="none" strokeWidth="2" />
              <circle cx="56" cy="38" r="25" fill="none" strokeWidth="1" />
              <text x="56" y="36" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="16" fontWeight="700">{country}</text>
              <text x="56" y="51" textAnchor="middle" fontFamily="'IBM Plex Mono', monospace" fontSize="6.5" letterSpacing="0.8">UK IMPORTS</text>
            </svg>
            <figcaption className="sa-partner-name">{countryName}</figcaption>
          </figure>
        ) : null}
      </div>
      <p className="sa-status" role="status">
        {country ? `${countryName} · ${matches.length} categor${matches.length === 1 ? "y" : "ies"} in this album` : ""}
      </p>

      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) setIsOpen(false); }}>
        <DContent
          className="sa-dialog max-w-none border-journal-rule bg-journal-paper p-0"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
        >
          {dialogPlate ? (
            <InspectView
              plate={dialogPlate}
              index={plates.indexOf(dialogPlate)}
              partner={partnerFor(dialogPlate)}
              country={country}
              reduce={reduce}
              canCycle={matches.length > 1}
              onCycle={cycle}
              onWear={onStyle && outfitSlot[dialogPlate.hs] ? () => { onStyle(dialogPlate.hs); setIsOpen(false); } : null}
            />
          ) : null}
        </DContent>
      </Dialog>
      {drag.ghost
        ? createPortal(
            <div className="drag-ghost" aria-hidden="true" style={{ transform: `translate(${drag.ghost.x}px, ${drag.ghost.y}px)` }}>
              <StampArt plate={plates.find((p) => p.hs === drag.ghost.key)} index={stampPlates.findIndex((p) => p.hs === drag.ghost.key)} className="sa-art" />
            </div>,
            document.body
          )
        : null}
    </section>
  );
}

function InspectView({ plate, index, partner, country, reduce, canCycle, onCycle, onWear }) {
  return (
    <div className="sa-inspect">
      <div className="sa-inspect-art">
        <motion.div
          key={plate.hs}
          initial={reduce ? false : { opacity: 0, scale: 0.9, rotate: -3 }}
          animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 22 }}
        >
          <StampArt plate={plate} index={index} postmarkCode={country || null} className="sa-art-big" />
        </motion.div>
        {canCycle ? (
          <div className="sa-cycle">
            <button type="button" className="sa-chip" onClick={() => onCycle(-1)}>
              <ArrowLeft size={14} aria-hidden="true" /> Prev
            </button>
            <button type="button" className="sa-chip" onClick={() => onCycle(1)}>
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
      <div className="sa-inspect-body">
        <DTitle className="sa-inspect-title" aria-live="polite">{plate.trade.label}</DTitle>
        <DDescription className="sr-only">
          UK import partners for {plate.trade.label} (HS {plate.hs}) from UN Comtrade {plate.trade.period}.
        </DDescription>
        <p className="sa-evidence-copy">
          In {plate.trade.period}, {partner.country} accounted for {partner.share}% of UK import value in this category.
        </p>
        <p className="sa-caveat">
          I can show the leading trading partners for this category, not where a particular item was made.
        </p>
        <TradeEvidence evidence={plate.trade} market="GB" highlightCountry={partner.code} />
        <p className="sa-evidence-line">
          <a href={plate.trade.sourceUrl} target="_blank" rel="noreferrer" className="sa-link">UN Comtrade source ↗</a>
          {onWear ? <button type="button" className="sa-chip sa-wear" onClick={onWear}>Wear this stamp</button> : null}
        </p>
      </div>
    </div>
  );
}
