import React, { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Tag, MessagesSquare, TrendingUp, Shirt, Globe2 } from "lucide-react";
import Jaya from "./Jaya";
import StampArt from "./StampArt";
import JournalButton from "./JournalButton";
import { stampPlates } from "./stampPlates";
import {
  featuredDungarees as item,
  featuredPaths,
  featuredReviewSnapshot as reviews,
  wearNotes,
  styleSources,
  excludedResale,
} from "@/data/featuredDungarees";
import PairComparison from "./PairComparison";
import { useApp } from "@/lib/AppContext";
import { defaultScenario, trueCost, wearDecision } from "@/lib/priceDesk";
import { formatMoney } from "@/lib/money";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

/** @type {[id: string, label: string, question: string, Icon: import("lucide-react").LucideIcon][]} */
const lenses = [
  ["value", "Value", "Is it worth it?", Tag],
  ["people", "People", "What do people think?", MessagesSquare],
  ["popularity", "Popularity", "How popular is it?", TrendingUp],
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
          {lens === "popularity" ? <PopularityLens goLens={setLens} /> : null}
          {lens === "style" ? <StyleLens outfit={outfit} setOutfit={setOutfit} reduce={reduce} outfitRef={outfitRef} /> : null}
          {lens === "origins" ? <OriginsLens /> : null}
        </motion.div>
      </div>
      <div className="fl-actions">
        {lens === "value" ? (
          <>
            <JournalButton to={featuredPaths.decision}>Compare with OpenUI</JournalButton>
            <JournalButton variant="secondary" to={featuredPaths.market}>Check cost per wear</JournalButton>
          </>
        ) : (
          <JournalButton to={featuredPaths.market}>Check cost per wear</JournalButton>
        )}
        <JournalButton variant="secondary" to={featuredPaths.field}>Open field brief</JournalButton>
      </div>
    </section>
  );
}

function ValueLens() {
  const { featuredBuy, setFeaturedBuy } = useApp();
  const defaults = defaultScenario(item, null);
  const s = { ...defaults, ...featuredBuy };
  const cost = trueCost(s);
  const decision = wearDecision(s);
  const pick = (wears) =>
    setFeaturedBuy((prev) => ({
      ...prev,
      wears,
      frequency: null,
      years: null,
      ...(wears !== 1 && prev.occasion === "One event" ? { occasion: null } : {}),
    }));

  const delivered = cost?.delivered;
  const altered = s.price !== item.price || s.shipping !== item.shipping || s.netResale !== 0;
  const altAltered = s.alternativeCost !== defaults.alternativeCost || s.alternativeWears !== defaults.alternativeWears;

  let verdict;
  if (delivered == null) {
    verdict = <span>Delivery isn&rsquo;t set for this scenario — add it on the desk to compare per wear.</span>;
  } else if (cost.adjusted < 0) {
    verdict = <span>Your net resale assumption exceeds the delivered price — inspect it on the desk.</span>;
  } else if (decision) {
    const who = { piece: "This pair costs less", alternative: "Alternative costs less", tie: "Same per wear" }[decision.cheaper];
    verdict = (
      <>
        <strong className="fl-verdict-figure">
          <span className="sr-only">This pair: </span>
          {money(cost.perWear)} <small>/ wear</small>
        </strong>
        <span>{who} · <span className="whitespace-nowrap">Break-even: {wearCount(decision.threshold)}</span></span>
      </>
    );
  } else {
    verdict = <span>Open the desk to compare per wear.</span>;
  }

  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        {altAltered
          ? <>Which costs less <em>per wear?</em></>
          : <>Can a {headlineMoney(s.price)} pair beat a <em>{headlineMoney(s.alternativeCost)}</em> pair?</>}
      </h1>
      <dl className="fl-ledger">
        <div><dt>Item</dt><dd>{money(s.price)}</dd></div>
        <div><dt>{s.shipping === item.shipping && s.price === item.price ? "Standard delivery" : "Delivery"}</dt><dd>{s.shipping == null ? "not set" : `+ ${money(s.shipping)}`}</dd></div>
        <div className="fl-ledger-total"><dt>Delivered</dt><dd>{delivered == null ? "—" : money(delivered)}</dd></div>
      </dl>
      <p className="fl-note">
        {altered ? "Your price scenario" : `Brand listing · ${item.checked}`}
        {s.netResale > 0 ? ` · Assumed net resale ${money(s.netResale)}` : ""}
      </p>
      <p className="fl-note">
        {altAltered ? "Your" : "Illustrative"} alternative: {money(s.alternativeCost)} total over {wearCount(s.alternativeWears)}
      </p>
      <p className="fl-wears-label">My estimate</p>
      <div role="group" aria-label="Wear estimate" className="fl-wears">
        {[20, 60].map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={s.wears === w}
            className="fl-wear"
            onClick={() => pick(w)}
          >
            {w} wears
          </button>
        ))}
        {s.wears !== 20 && s.wears !== 60 ? (
          <span className="fl-wear fl-wear-cur" aria-current="true">{wearCount(s.wears)}</span>
        ) : null}
        <PairComparison />
      </div>
      <p className="fl-verdict" aria-live="polite">{verdict}</p>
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

const popularity = {
  attention: {
    note: `I found ${count} reviews across versions on Lucy & Yak (${reviews.checked}). That isn't a trend over time.`,
    follow: "Do you want reassurance, or are you checking how common it is?",
    link: ["See the listing", item.url],
  },
  owners: {
    note: "I can't verify how many people wear this pair. A review isn't a wear record.",
    follow: "Looking for fit advice? Check which versions the reviews cover.",
    link: ["Reviews & fit guide", item.url],
  },
  sales: {
    note: "I have no verified completed sales for this size and fabric. That doesn't mean none sold.",
    follow: "Compare dated sales of the same fabric, size and condition on the Price Desk.",
    link: null,
  },
};

function PopularityLens({ goLens }) {
  const [q, setQ] = useState("attention");
  const entry = popularity[q];
  return (
    <>
      <h1 className="fl-h1" style={displayFont}>
        How <em>popular</em> is it?
      </h1>
      <div role="group" aria-label="Popularity question" className="fl-questions">
        {Object.keys(popularity).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={q === id}
            className="fl-chip"
            onClick={() => setQ(id)}
          >
            {id[0].toUpperCase() + id.slice(1)}
          </button>
        ))}
      </div>
      <div className="fl-stampnote" aria-live="polite">
        <p>{entry.note}</p>
        <p className="fl-follow"><em>{entry.follow}</em></p>
        {entry.link ? (
          <a href={entry.link[1]} target="_blank" rel="noreferrer" className="fl-link">{entry.link[0]} ↗</a>
        ) : null}
        {q === "owners" ? (
          <button
            type="button"
            className="fl-peek"
            onClick={() => {
              goLens?.("people");
              requestAnimationFrame(() => /** @type {HTMLElement|null} */ (document.querySelector(".fl-tab-people"))?.focus());
            }}
          >
            Read wear notes
          </button>
        ) : null}
        {q === "sales" ? (
          <>
            <p className="fl-excluded">
              Vinted marked a black denim pair sold. Different fabric, no confirmed final price or sale date. I left it out.{" "}
              <a href={excludedResale} target="_blank" rel="noreferrer" className="fl-link">Excluded listing ↗</a>
            </p>
            <div className="fl-compare"><PairComparison /></div>
          </>
        ) : null}
      </div>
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
