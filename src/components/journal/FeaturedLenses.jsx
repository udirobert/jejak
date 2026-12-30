import React, { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Tag, MessagesSquare, Shirt, Globe2 } from "lucide-react";
import Jaya from "./Jaya";
import StampArt from "./StampArt";
import JournalButton from "./JournalButton";
import { stampPlates } from "./stampPlates";
import { Link } from "react-router-dom";
import {
  featuredDungarees as item,
  featuredPaths,
  featuredReviewSnapshot as reviews,
  wearNotes,
  styleSources,
} from "@/data/featuredDungarees";
import PairComparison from "./PairComparison";
import { useApp } from "@/lib/AppContext";
import { shopperScenario, trueCost, wearDecision } from "@/lib/priceDesk";
import { LIFE_SOURCE_URL, WEAR_RHYTHMS, typicalLife } from "@/lib/garmentLife";
import { lifeEach, wearMoney } from "@/lib/wearCopy";
import { formatMoney } from "@/lib/money";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

/** @type {[id: string, label: string, question: string, Icon: import("lucide-react").LucideIcon][]} */
const lenses = [
  ["value", "Value", "Will I wear it?", Tag],
  ["people", "People", "What do people think?", MessagesSquare],
  ["style", "Style", "How would I wear it?", Shirt],
  ["origins", "Origins", "Where is it made?", Globe2],
];

const money = (pence) => formatMoney(pence / 100, item.currency);
const wearCount = (n) => (n === 1 ? "1 wear" : `${n} wears`);
const headlineMoney = (pence) => formatMoney(pence / 100, item.currency, { minDigits: 0, maxDigits: 2 });
const count = reviews.reviewCount.toLocaleString("en-GB");

// Right-hand index folio: five questions on one sheet. No tracking,
// no persistence — only the price-desk scenario the app already holds in memory.
export default function FeaturedLenses({ lens, setLens, outfit, setOutfit, outfitRef }) {
  const reduce = useReducedMotion();
  const panelId = useId();
  const active = lenses.find(([id]) => id === lens) || lenses[0];
  return (
    <section className="fl-folio min-w-0" aria-label="About this piece">
      <div className="fl-byline">
        Your second opinion{" "}
        <span className="fl-question" aria-live="polite">{active[2]}</span>
      </div>
      <div role="group" aria-label="Choose a question" className="fl-lenses">
        {lenses.map(([id, label, question, Icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={lens === id}
            aria-controls={panelId}
            aria-label={`${label}: ${question}`}
            title={question}
            className={`fl-tab fl-tab-${id}`}
            onClick={() => setLens(id)}
          >
            <Icon aria-hidden="true" size={20} />
            {label}
          </button>
        ))}
      </div>
      <div id={panelId} className="fl-sheet">
        <motion.div
          key={lens}
          className="fl-page"
          initial={reduce ? false : { opacity: 0, y: 7, rotate: -0.6 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: reduce ? 0 : 0.23 }}
        >
          {lens === "value" ? <ValueLens /> : null}
          {lens === "people" ? <PeopleLens reduce={reduce} /> : null}
          {lens === "style" ? <StyleLens outfit={outfit} setOutfit={setOutfit} reduce={reduce} outfitRef={outfitRef} /> : null}
          {lens === "origins" ? <OriginsLens /> : null}
        </motion.div>
      </div>
      <div className="fl-actions">
        <JournalButton to={featuredPaths.market}>Check cost per wear</JournalButton>
        {lens === "value" && (
          <Link to={featuredPaths.decision} className="fl-link">Compare with OpenUI</Link>
        )}
        {lens === "origins" && (
          <Link to={featuredPaths.field} className="fl-link">Open field brief</Link>
        )}
      </div>
    </section>
  );
}

function ValueLens() {
  const { featuredBuy, setFeaturedBuy } = useApp();
  const defaults = shopperScenario(item, null);
  const s = { ...defaults, ...featuredBuy };
  const cost = trueCost(s);
  const life = typicalLife(item);
  const comparing = s.alternativeCost != null && s.alternativeWears != null;
  const decision = comparing ? wearDecision(s) : null;
  const pick = (wears) =>
    setFeaturedBuy((prev) => ({
      ...prev,
      wears,
      frequency: null,
      years: null,
      ...(wears !== 1 && prev.occasion === "One event" ? { occasion: null } : {}),
    }));

  const delivered = cost?.delivered;
  const untouched = featuredBuy.wears == null;
  const altered = s.price !== item.price || s.shipping !== item.shipping || s.netResale !== 0 || (s.upkeep ?? 0) !== 0;
  const perWearEach = wearMoney(cost?.perWear ?? 0, item.currency);

  // "until" / "from" must be true at the threshold itself: if the curves only
  // level there, say level — the win comes one wear after.
  let verdict = null;
  if (delivered == null) {
    verdict = <span>Delivery isn&rsquo;t set for this scenario — add it on the desk to see the per-wear cost.</span>;
  } else if (cost.adjusted < 0) {
    verdict = <span>Your net resale assumption exceeds the delivered price — inspect it on the desk.</span>;
  } else {
    const detail = lifeEach({ life, totalMinor: cost.adjusted, currency: item.currency });
    let line;
    if (decision) {
      const level = cost.adjusted * s.alternativeWears === s.alternativeCost * decision.threshold;
      const altText = `The ${headlineMoney(s.alternativeCost)} pair`;
      line = decision.cheaper === "alternative"
        ? `${altText} is cheaper until ${level ? "they level at " : ""}${wearCount(decision.threshold)}.`
        : decision.cheaper === "piece"
          ? `This pair is cheaper ${level ? "after" : "from"} ${wearCount(decision.threshold)}.`
          : "They cost the same per wear.";
    } else if (detail) {
      line = <>{detail.pre}<span className="fl-eu">(<a href={LIFE_SOURCE_URL} target="_blank" rel="noreferrer" className="fl-link">EU average</a>)</span>{detail.post}</>;
    }
    verdict = (
      <>
        <strong className="fl-verdict-figure">
          <span className="sr-only">This pair: </span>
          {perWearEach} <small>/ wear</small>
        </strong>
        {line && <span>{line}</span>}
      </>
    );
  }

  const noteParts = [];
  if (delivered != null) {
    noteParts.push(altered ? `Your price: ${money(delivered)} delivered.` : `${money(delivered)} delivered.`);
  }

  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        Will I wear it <em>enough?</em>
      </h1>
      <div role="group" aria-label="Wear rhythm" className="fl-wears">
        {WEAR_RHYTHMS.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={s.wears === r.wears}
            className="fl-wear"
            onClick={() => pick(r.wears)}
          >
            {r.label}
          </button>
        ))}
        {!untouched && !WEAR_RHYTHMS.some((r) => r.wears === s.wears) ? (
          <span className="fl-wear fl-wear-cur" aria-current="true">{wearCount(s.wears)}</span>
        ) : null}
      </div>
      <p className="fl-verdict" aria-live="polite">{verdict}</p>
      <p className="fl-note">{noteParts.join(" ")}</p>
      <PairComparison label="Compare real pairs" />
    </>
  );
}

function PeopleLens({ reduce }) {
  const [open, setOpen] = useState(false);
  const [noteIdx, setNoteIdx] = useState(0);
  const n = wearNotes[noteIdx];
  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        What do people <em>think?</em>
      </h1>
      <div className="fl-ticket">
        <p className="fl-ticket-head">Lucy &amp; Yak · Product group · {reviews.checked}</p>
        <p className="fl-rating" style={displayFont}>
          {reviews.rating} <span>/ 5</span>
        </p>
        <p className="fl-count">{count} reviews</p>
        <p className="fl-scope">Multiple versions · not just UK 12 Regular</p>
        <p className="fl-note">Reviews aren&rsquo;t sales. I can&rsquo;t tell how many people own this pair.</p>
        <button
          type="button"
          className="fl-peek"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          Do these reviews match my pair?
        </button>
        {open ? (
          <div className="fl-swatches">
            <p className="fl-swatches-label">Versions I saw in the reviews</p>
            <ul>
              {reviews.versions.map((version, i) => (
                <li key={version} className={`fl-slip fl-slip-${i}`}>
                  <span className={`fl-sw fl-sw-${i}`} aria-hidden="true" />
                  {version}
                </li>
              ))}
            </ul>
            <p className="fl-swatch-note">
              I can&rsquo;t isolate this size and fabric. The listing describes loose hips, adjustable
              ties and a 76&nbsp;cm inside leg. Check your length.
            </p>
          </div>
        ) : null}
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="fl-link"
        >
          Reviews &amp; fit guide ↗
        </a>
      </div>
      {open ? null : (
        <div className="fl-notes">
          <div role="group" aria-label="Wear notes" className="fl-notes-tabs">
            {wearNotes.map((w, i) => (
              <button
                key={w.label}
                type="button"
                aria-pressed={noteIdx === i}
                className="fl-note-tab"
                onClick={() => setNoteIdx(i)}
              >
                {w.label}
              </button>
            ))}
          </div>
          <div className="fl-note-slip" aria-live="polite">
            <motion.div
              key={noteIdx}
              initial={reduce ? false : { opacity: 0, y: 6, rotate: -1 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: reduce ? 0 : 0.2 }}
            >
              <p className="fl-note-scope">{n.scope}</p>
              <p className="fl-note-body">{n.body}</p>
              <a href={n.url} target="_blank" rel="noreferrer" className="fl-link">{n.source} ↗</a>
              <p className="fl-note-caveat">Selected notes · not a consensus</p>
            </motion.div>
          </div>
        </div>
      )}
    </>
  );
}

function StyleLens({ outfit, setOutfit, reduce, outfitRef }) {
  const top = stampPlates.find((p) => p.hs === outfit.top) || stampPlates[0];
  const feet = stampPlates.find((p) => p.hs === outfit.feet) || stampPlates[1];
  const swapTop = () => setOutfit((o) => ({ ...o, top: o.top === "6109" ? "6110" : "6109" }));
  const swapShoes = () => setOutfit((o) => ({ ...o, feet: o.feet === "6404" ? "6403" : "6404" }));
  const toggleBag = () => setOutfit((o) => ({ ...o, bag: o.bag ? null : "4202" }));
  const source = outfit.feet === "6403"
    ? ["Boots with denim · JUNO ↗", styleSources.winter]
    : outfit.top === "6110"
      ? ["Hoodie + trainers · A Fashion Oddity ↗", styleSources.hoodie]
      : ["Striped top + trainers · Lucy & Yak ↗", styleSources.tee];
  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        How would I <em>wear it?</em>
      </h1>
      <div
        ref={outfitRef}
        className="fl-outfit"
        data-drop-hint="Drop here"
      >
        <motion.div
          key={top.hs}
          className="fl-plate fl-plate-l"
          initial={reduce ? false : { opacity: 0, y: 8, rotate: -6 }}
          animate={{ opacity: 1, y: 0, rotate: -4 }}
          transition={{ duration: reduce ? 0 : 0.22 }}
        >
          <StampArt plate={top} index={stampPlates.indexOf(top)} className="fl-plate-art" />
        </motion.div>
        <div className="fl-garment">
          <Jaya className="fl-look" top={outfit.top} feet={outfit.feet} bag={Boolean(outfit.bag)} />
        </div>
        <motion.div
          key={feet.hs}
          className="fl-plate fl-plate-r"
          initial={reduce ? false : { opacity: 0, y: 8, rotate: 6 }}
          animate={{ opacity: 1, y: 0, rotate: 4 }}
          transition={{ duration: reduce ? 0 : 0.22, delay: reduce ? 0 : 0.06 }}
        >
          <StampArt plate={feet} index={stampPlates.indexOf(feet)} className="fl-plate-art" />
        </motion.div>
        {outfit.bag ? (
          <motion.div
            className="fl-plate fl-plate-b"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
          >
            <StampArt plate={stampPlates.find((p) => p.hs === outfit.bag)} index={stampPlates.findIndex((p) => p.hs === outfit.bag)} className="fl-plate-art" />
          </motion.div>
        ) : null}
        <span className="fl-drop-live" aria-hidden="true">Drop here</span>
      </div>
      <p className="fl-drop-hint">Drag stamps from the album · tap one to inspect</p>
      <p className="fl-caption" aria-live="polite">
        Illustrated idea · not a trend — {top.name} + dungarees{outfit.bag ? " + bag" : ""} + {feet.name}
      </p>
      <p className="fl-caption">
        Inspiration: <a href={source[1]} target="_blank" rel="noreferrer" className="fl-link">{source[0]}</a>
      </p>
      <div className="fl-swaps">
        <button type="button" className="fl-chip" onClick={swapTop}>Swap top</button>
        <button type="button" className="fl-chip" onClick={swapShoes}>Swap shoes</button>
        <button type="button" className="fl-chip" aria-pressed={Boolean(outfit.bag)} onClick={toggleBag}>
          {outfit.bag ? "Remove bag" : "Add bag"}
        </button>
      </div>
      <Link to="/shop?sample=lucy-yak-original" className="fl-link">Style with Jaya</Link>
    </>
  );
}

function OriginsLens() {
  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        Where is it <em>made?</em>
      </h1>
      <div className="fl-route" aria-hidden="true">
        <figure className="fl-mark fl-mark-a">
          <svg viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="30" fill="none" strokeWidth="2" />
            <circle cx="36" cy="36" r="24" fill="none" strokeWidth="1" />
            <text x="36" y="41" textAnchor="middle" fontSize="15">India?</text>
          </svg>
          <figcaption>Possible assembly</figcaption>
        </figure>
        <svg className="fl-trail" viewBox="0 0 90 24" preserveAspectRatio="none">
          <path d="M4 16 Q30 4 46 14 T86 10" fill="none" strokeWidth="1.6" strokeDasharray="4 4" />
        </svg>
        <figure className="fl-mark fl-mark-b">
          <svg viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="30" fill="none" strokeWidth="2" />
            <circle cx="36" cy="36" r="24" fill="none" strokeWidth="1" />
            <text x="36" y="41" textAnchor="middle" fontSize="15">UK</text>
          </svg>
          <figcaption>Listing only</figcaption>
        </figure>
      </div>
      <p className="fl-copy">
        Lucy &amp; Yak lists suppliers in India. I haven&rsquo;t seen this pair&rsquo;s label or a factory match.
      </p>
      <p className="fl-copy">
        The album shows UK trade by category, not this pair&rsquo;s journey.
      </p>
      <a href={item.suppliersUrl} target="_blank" rel="noreferrer" className="fl-link">Supplier list ↗</a>
    </>
  );
}
