import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { GarmentArt } from "./GarmentStamp";
import {
  featuredDungarees as item,
  featuredPaths,
  pairTickets,
} from "@/data/featuredDungarees";
import { useApp } from "@/lib/AppContext";
import { defaultScenario } from "@/lib/priceDesk";
import { formatMoney } from "@/lib/money";
import { useStampDrag } from "./useStampDrag";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const DContent = /** @type {typeof import('@radix-ui/react-dialog').Content} */ (DialogContent);
const DTitle = /** @type {typeof import('@radix-ui/react-dialog').Title} */ (DialogTitle);
const DDescription = /** @type {typeof import('@radix-ui/react-dialog').Description} */ (DialogDescription);

const money = (pence) => formatMoney(pence / 100, item.currency);

function Ticket({ t }) {
  return (
    <span className={`pair-ticket pair-${t.id}`}>
      {t.id === "denim" ? <span className="pair-flag">Sold out</span> : null}
      {t.id === "size" ? <span className="pair-flag">UK 6</span> : null}
      <span className="pair-art" aria-hidden="true">
        <GarmentArt width="55" height="65" fabric={t.id} title={`Ink study: ${t.detail}`} />
      </span>
      <span className="pair-name">{t.name}</span>
      <span className="pair-price">
        {t.was ? <s>{money(t.was)}<span className="sr-only"> retailer reference price</span></s> : null} {money(t.price)}
      </span>
    </span>
  );
}

// Static comparison of dated brand listings — the featured pair pinned against
// four sibling tickets. Drag or tap a ticket to compare; applying an eligible
// alternative only copies its delivered total into the existing scenario.
export default function PairComparison({ label = "Compare pairs" }) {
  const { featuredBuy, setFeaturedBuy } = useApp();
  const altWears = featuredBuy?.alternativeWears ?? featuredBuy?.wears ?? defaultScenario(item, null).wears;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(pairTickets[0]);
  const [applied, setApplied] = useState(null);
  const opener = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const targetRef = useRef(null);
  const drag = useStampDrag(targetRef, (key) => {
    const next = pairTickets.find((t) => t.id === key);
    if (next) setSelected(next);
  });

  const delivered = selected.price + item.shipping;
  const own = item.price + item.shipping;
  const delta = delivered - own;
  const ghostTicket = drag.ghost ? pairTickets.find((t) => t.id === drag.ghost.key) : null;

  const apply = () => {
    // Comparing needs a total AND an expected wear count — the shopper's own
    // wears are the honest default for the alternative.
    setFeaturedBuy((prev) => ({ ...prev, alternativeCost: delivered, alternativeWears: prev.alternativeWears ?? prev.wears ?? altWears }));
    setApplied(delivered);
  };

  return (
    <>
      <button
        type="button"
        className="pair-trigger"
        aria-haspopup="dialog"
        onClick={(e) => { opener.current = e.currentTarget; setOpen(true); setApplied(null); }}
      >
        {label}
      </button>
      <Dialog open={open} onOpenChange={(o) => { if (!o) setOpen(false); }}>
        <DContent
          className="pair-dialog max-w-none border-journal-rule bg-journal-paper p-0"
          onCloseAutoFocus={(e) => { e.preventDefault(); opener.current?.focus(); }}
        >
          <div className="pair-sheet">
            <DTitle className="pair-title">Does the cheaper ticket fit?</DTitle>
            <DDescription className="pair-source">
              Lucy &amp; Yak · UK · {item.checked} · UK standard delivery · listing snapshot, not live stock · independent of your desk edits
            </DDescription>

            <div className="pair-arena">
              <figure className="pair-pinned">
                <span className="pair-art" aria-hidden="true">
                  <GarmentArt width="62" height="74" title="Ink study: featured black cotton pair" />
                </span>
                <figcaption>
                  <strong>{item.name}</strong>
                  <span>{item.detail}</span>
                  <span className="pair-fig">{money(item.price)} + {money(item.shipping)} = {money(own)}</span>
                </figcaption>
              </figure>
              <div
                ref={targetRef}
                className={`pair-target${drag.dragging ? " pair-target-on" : ""}${drag.over ? " pair-target-over" : ""}`}
                data-drop-hint={drag.dragging ? "Drop here" : undefined}
              >
                <figure className={`pair-slot pair-slot-${selected.id}`}>
                  <span className="pair-art" aria-hidden="true">
                    <GarmentArt width="62" height="74" fabric={selected.id} title={`Ink study: ${selected.detail}`} />
                  </span>
                  <figcaption>
                    <strong>{selected.name}</strong>
                    <span>{selected.detail}</span>
                    <span className="pair-fig">
                      {selected.eligible
                        ? `${money(selected.price)} + ${money(item.shipping)} = ${money(delivered)}`
                        : `${money(selected.price)} item only · excluded`}
                    </span>
                  </figcaption>
                </figure>
              </div>
            </div>

            <p className="pair-hint">Drag or tap a ticket to check it</p>
            <div className="pair-rail" role="group" aria-label="Alternative tickets">
              {pairTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  {...drag.bind(t.id)}
                  onClick={() => setSelected(t)}
                  aria-pressed={selected.id === t.id}
                  className={`pair-btn${selected.id === t.id ? " pair-on" : ""}`}
                >
                  <Ticket t={t} />
                </button>
              ))}
            </div>

            <div className="pair-result" aria-live="polite">
              {selected.eligible ? (
                <>
                  <p className="pair-line">
                    <strong>{money(delivered)} delivered</strong>
                    <span> · {delta < 0 ? `${money(-delta)} less` : `${money(delta)} more`} than this pair · Listed in stock at check · differs in fabric</span>
                  </p>
                  <button
                    type="button"
                    className="pair-apply"
                    aria-disabled={applied === delivered || undefined}
                    onClick={applied === delivered ? undefined : apply}
                  >
                    {applied === delivered ? `Applied ${money(delivered)}` : `Try ${money(delivered)} as alternative`}
                  </button>
                  {applied === delivered ? (
                    <p className="pair-applied" role="status">
                      Assumed alternative total set to {money(delivered)}.{" "}
                      <Link to={featuredPaths.market} className="fl-link">See comparison →</Link>
                    </p>
                  ) : (
                    <p className="pair-note">It is compared at {altWears} {altWears === 1 ? "wear" : "wears"}, same as your estimate.</p>
                  )}
                </>
              ) : (
                <>
                  <p className="pair-excluded">Excluded</p>
                  <p className="pair-line">{selected.reason}</p>
                </>
              )}
            </div>

            <p className="pair-links">
              <a href={selected.url} target="_blank" rel="noreferrer" className="fl-link">Selected listing ↗</a>{" "}
              <a href={item.url} target="_blank" rel="noreferrer" className="fl-link">Original listing ↗</a>
            </p>
          </div>
        </DContent>
      </Dialog>
      {ghostTicket
        ? createPortal(
            <div className="drag-ghost" aria-hidden="true" style={{ transform: `translate(${drag.ghost.x}px, ${drag.ghost.y}px)` }}>
              <Ticket t={ghostTicket} />
            </div>,
            document.body
          )
        : null}
    </>
  );
}
