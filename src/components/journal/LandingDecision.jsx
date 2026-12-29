import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, animate, useReducedMotion, useInView } from "framer-motion";
import { useApp } from "@/lib/AppContext";
import { featuredDungarees as item, featuredPaths } from "@/data/featuredDungarees";
import { defaultScenario, trueCost, wearDecision } from "@/lib/priceDesk";
import { GarmentArt } from "@/components/journal/GarmentStamp";
import AnimatedFigure from "@/components/journal/AnimatedFigure";
import Specimen from "@/components/journal/Specimen";
import { formatMoney, formatSmallMoney } from "@/lib/money";
import { SPRING_SNAP } from "@/lib/motion";
import { tickHaptic, successHaptic, coinClink } from "@/lib/haptics";
import { isAmazonInput, extractAmazonAsin } from "../../../base44/shared/verdict.ts";
import "./landing-decision.css";

const defaults = defaultScenario(item, null);
const money = (pence) => formatMoney(pence / 100, item.currency);
const price = (pence) => formatMoney(pence / 100, item.currency, { minDigits: 0 });

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

// Small hand-drawn tally: one mark per five wears, gates of five, capped so
// the strip stays decorative rather than a chart.
function Tally({ wears }) {
  const marks = Math.min(Math.max(1, Math.ceil(wears / 5)), 20);
  const gates = Math.ceil(marks / 5);
  return (
    <svg
      className="ld-tally"
      viewBox={`0 0 ${gates * 16} 20`}
      aria-hidden="true"
      width={gates * 8}
      height="10"
    >
      {Array.from({ length: marks }).map((_, i) => {
        const g = Math.floor(i / 5);
        const k = i % 5;
        return k < 4 ? (
          <line key={i} x1={g * 16 + 3 + k * 3.4} y1={3} x2={g * 16 + 3 + k * 3.4} y2={17} />
        ) : (
          <line key={i} x1={g * 16 + 1} y1={16.5} x2={g * 16 + 14.5} y2={3.5} />
        );
      })}
    </svg>
  );
}

// One ticket in the comparison: torn paper, garment art, totals, per-wear.
function Ticket({ tone, art, name, wears, perWear, winner, tag, tagSide }) {
  const reduce = useReducedMotion();
  return (
    <article className={`ld-ticket ld-ticket--${tone}`}>
      <span className={`ld-tag ld-tag--${tagSide}`}>
        <span className="ld-tag-string" aria-hidden="true" />
        <span className="ld-tag-card">{tag}</span>
      </span>
      <div className="ld-ticket-art">{art}</div>
      <h3 className="ld-ticket-name">{name}</h3>
      <p className="ld-ticket-meta">{wears} {wears === 1 ? "wear" : "wears"}</p>
      <p className="ld-perwear">
        <AnimatedFigure value={perWear} format={money} />
        <span className="ld-perwear-unit"> / wear</span>
      </p>
      <div className="ld-ticket-foot">
        <Tally wears={wears} />
        <span className="ld-stamp-slot">
          {winner && (
            <motion.span
              layoutId={reduce ? undefined : "ld-lower-stamp"}
              initial={reduce ? false : { scale: 1.5, rotate: -14, opacity: 0.4 }}
              animate={{ scale: 1, rotate: -7, opacity: 1 }}
              transition={reduce ? { duration: 0 } : SPRING_SNAP}
              className="ld-stamp-lower"
            >
              Lower cost / wear
            </motion.span>
          )}
        </span>
      </div>
    </article>
  );
}

// A tiny ink earbud drawing for the JBL example on the shelf.
function EarbudArt() {
  return (
    <svg viewBox="0 0 120 100" className="ld-shelf-art" role="img" aria-label="Ink study of wireless earbuds">
      <g fill="none" stroke="var(--j-ink)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M38 18 C52 10 66 20 62 34 C60 42 52 46 46 44 L44 58 C43 66 32 66 32 58 L34 38 C28 32 30 22 38 18 Z" />
        <path d="M78 26 C92 18 106 28 102 42 C100 50 92 54 86 52 L84 66 C83 74 72 74 72 66 L74 46 C68 40 70 30 78 26 Z" />
        <circle cx="46" cy="30" r="5" />
        <circle cx="86" cy="38" r="5" />
      </g>
      <path d="M30 84 Q60 76 92 84" fill="none" stroke="var(--j-rule)" strokeWidth="2.4" strokeDasharray="4 5" />
    </svg>
  );
}

// The specimen film, moved verbatim from the legacy landing rows: same
// in-view autoplay/pause logic, same controls and accessibility.
function JournalFilm() {
  const ref = useRef(null);
  const videoRef = useRef(null);
  const inView = useInView(ref, { margin: "-12% 0px -12% 0px" });
  const reduce = useReducedMotion();
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (inView && !reduce && !userPaused.current) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [inView, reduce]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPaused.current = false;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  };

  return (
    <figure ref={ref} className="ld-film">
      <video
        ref={videoRef}
        src="/assets/adobe/field-journal-loop.mp4"
        poster="/assets/adobe/key-art.jpg"
        className="ld-film-video"
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="A hand-drawn field journal opens to a blank specimen page"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="ld-film-scrim" aria-hidden="true" />
      <figcaption className="ld-film-overlay-caption">
        specimen film · the journal opens
      </figcaption>
      <button
        type="button"
        onClick={toggle}
        className="ld-film-toggle"
      >
        {playing ? "Pause film" : "Play film"}
      </button>
    </figure>
  );
}

export default function LandingDecision() {
  const { setFeaturedBuy } = useApp();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [wears, setWears] = useState(defaults.wears);
  const scenario = { ...defaults, wears };
  const cost = trueCost(scenario);
  const decision = wearDecision(scenario);
  const wins = decision?.cheaper === "piece";
  const gap = decision ? Math.abs(cost.perWear - decision.alternativePerWear) : 0;
  const threshold = decision?.threshold ?? 52;

  const demoRef = useRef(null);
  const demoFlagRef = useRef(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const basketInputRef = useRef(null);
  const [basketInput, setBasketInput] = useState("");
  const [basketError, setBasketError] = useState("");

  // Only an explicit same-tab click on a "continue this example" link hands
  // the current wear count to the desk. Never silently mutates featuredBuy.
  const openExample = (e) => {
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      setFeaturedBuy({ wears });
    }
  };

  const flagDemoSeen = () => {
    if (demoFlagRef.current) return;
    demoFlagRef.current = true;
    try { sessionStorage.setItem("jejak:landing-demo", "1"); } catch { /* private mode */ }
  };

  const stopDemo = () => {
    if (demoRef.current) {
      demoRef.current.stop();
      demoRef.current = null;
      flagDemoSeen();
      setDemoRunning(false);
    }
  };

  // One short interruptible demo on first view — the tape slides to 60 wears,
  // then stops. Once per tab, never under reduced motion. The seen flag is
  // written on first movement (or interruption), so a Strict Mode remount
  // still gets its single play rather than none.
  useEffect(() => {
    if (reduce) return undefined;
    let seen = false;
    try { seen = sessionStorage.getItem("jejak:landing-demo") === "1"; } catch { /* private mode */ }
    if (seen) return undefined;
    const controls = animate(defaults.wears, 60, {
      delay: 1.4,
      duration: 1.6,
      ease: "easeInOut",
      onPlay: () => setDemoRunning(true),
      onUpdate: (v) => {
        flagDemoSeen();
        setWears(Math.round(v));
      },
      onComplete: () => setDemoRunning(false),
      onStop: () => setDemoRunning(false),
    });
    demoRef.current = controls;
    return () => {
      controls.stop();
      demoRef.current = null;
    };
  }, [reduce]);

  const changeWears = (v) => {
    stopDemo();
    if (!reduce) {
      tickHaptic(wears, v);
      const next = wearDecision({ ...defaults, wears: v });
      if (next && decision && next.cheaper !== decision.cheaper) {
        successHaptic();
        coinClink();
      }
    }
    setWears(v);
  };

  const checkBasket = (e) => {
    e.preventDefault();
    const raw = basketInput.trim();
    const asin = isAmazonInput(raw) && extractAmazonAsin(raw);
    if (!asin) {
      setBasketError("Paste an Amazon product link or a 10-character ASIN.");
      return;
    }
    navigate(`/verdict?url=${encodeURIComponent(asin)}`);
  };

  const goToBasket = () => {
    document.getElementById("basket")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    basketInputRef.current?.focus({ preventScroll: true });
  };

  const wearWord = wears === 1 ? "wear" : "wears";
  const upfront = cost.delivered - defaults.alternativeCost;
  const gapText = gap >= 100 ? money(gap) : formatSmallMoney(gap / 100, item.currency);
  const verdictTitle = decision?.cheaper === "tie"
    ? "Same cost per wear."
    : wins
      ? `The ${money(cost.delivered)} pair wins from ${decision.threshold} wears.`
      : `Wear the ${money(cost.delivered)} pair ${decision?.threshold ?? "—"} times to beat ${price(defaults.alternativeCost)}.`;
  const verdictDetail = `${money(upfront)} more today, ${gapText} ${wins ? "less" : "more"} per wear.`;

  const actions = (
    <>
      <button type="button" className="ld-cta-primary" onClick={goToBasket}>
        Check my own purchase
      </button>
      <Link to={featuredPaths.market} onClick={openExample} className="ld-cta-quiet">
        Explore this comparison
      </Link>
      <p className="ld-cta-note">
        Decided? Seal the reasoning on Stellar testnet and check later what you assumed.{" "}
        <Link to={featuredPaths.market} onClick={openExample} className="ld-cta-quiet">
          Seal a decision →
        </Link>
      </p>
    </>
  );

  return (
    <div className="ld">
      {/* ── 01 · Decide ───────────────────────────────────────── */}
      <section
        id="decide"
        className="ld-hero"
        aria-label="A worked example: dungarees versus a cheaper pair"
        onPointerDown={stopDemo}
        onKeyDown={stopDemo}
        onFocusCapture={stopDemo}
      >
        <div className="ld-grid">
          <div className="ld-intro">
            <p className="ld-kicker">A second opinion before you buy.</p>
            <h1 className="ld-title" style={displayFont}>
              <span className="ld-title-line">Love it.</span>
              <em className="ld-title-stamp">But worth it?</em>
            </h1>
            <p className="ld-sub">
              See which pair costs less each time you wear it.
            </p>
          </div>

          <div className="ld-spread">
            <div className="ld-spread-head">
              <h2 className="ld-spread-title">
                Can {money(cost.delivered)} beat {price(defaults.alternativeCost)}?
              </h2>
              <p className="ld-spread-sub">Delivered prices · example</p>
            </div>
            <div className="ld-tickets">
              <Ticket
                tone="love"
                art={<GarmentArt title="Ink study of black cotton dungarees" />}
                name="The pair you love"
                wears={wears}
                perWear={cost.perWear}
                winner={wins}
                tag={price(cost.delivered)}
                tagSide="left"
              />
              <Ticket
                tone="cheap"
                art={<GarmentArt fabric="denim" title="Illustrative alternative" />}
                name="The cheaper pair"
                wears={defaults.alternativeWears}
                perWear={decision?.alternativePerWear}
                winner={decision?.cheaper === "alternative"}
                tag={price(defaults.alternativeCost)}
                tagSide="right"
              />
            </div>

            <div className="ld-tape-wrap">
              <div className="ld-tape-head">
                <label htmlFor="ld-wears" className="ld-tape-question">
                  Drag to change wears
                  <span className="max-[420px]:sr-only"> · {money(cost.delivered)} pair</span>
                </label>
                <span className="ld-tape-value">{wears} {wearWord}</span>
              </div>
              <div className="ld-tape-track">
                <input
                  id="ld-wears"
                  type="range"
                  min="1"
                  max="100"
                  step="1"
                  value={wears}
                  onChange={(e) => changeWears(Number(e.target.value))}
                  className="ld-range"
                  aria-valuetext={`${wears} ${wearWord}`}
                  aria-describedby="ld-verdict"
                />
                <span
                  className="ld-tape-mark"
                  style={{ left: `${((threshold - 1) / 99) * 100}%` }}
                  aria-hidden="true"
                >
                  {threshold}
                </span>
              </div>
              <div className="ld-presets" role="group" aria-label="Wear presets">
                {[20, threshold, 100].map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={wears === p}
                    onClick={() => changeWears(p)}
                    className="ld-preset"
                  >
                    {p}
                    {p === threshold && (
                      <span className="ld-preset-note">Weekly for a year</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div id="ld-verdict" className="ld-verdict" aria-live={demoRunning ? "off" : "polite"}>
              <p className="ld-verdict-title">{verdictTitle}</p>
              <p className="ld-verdict-detail">{verdictDetail}</p>
            </div>
          </div>

          <div className="ld-cta">{actions}</div>
        </div>
      </section>

      {/* ── 02 · Investigate ──────────────────────────────────── */}
      <section id="basket" className="ld-basket" aria-label="Check your own purchase">
        <p className="ld-kicker">Investigate</p>
        <h2 className="ld-h2" style={displayFont}>What&rsquo;s in your basket?</h2>
        <form className="ld-form" onSubmit={checkBasket} noValidate>
          <label htmlFor="basket-input" className="ld-form-label">
            Amazon product link or ASIN
          </label>
          <div className="ld-form-row">
            <input
              id="basket-input"
              ref={basketInputRef}
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck="false"
              placeholder="https://amazon.co.uk/dp/… or B0XXXXXXXX"
              value={basketInput}
              onChange={(e) => { setBasketInput(e.target.value); setBasketError(""); }}
              className="ld-form-input"
              aria-invalid={basketError ? "true" : undefined}
              aria-describedby={basketError ? "basket-error" : undefined}
            />
            <button type="submit" className="ld-cta-primary">Check it</button>
          </div>
          {basketError && (
            <p id="basket-error" role="alert" className="ld-form-error">{basketError}</p>
          )}
          <p className="ld-form-alt">
            <Link to="/trace" className="ld-cta-quiet">Or take a photo</Link>
          </p>
        </form>

        <div className="ld-shelf">
          <Link to={featuredPaths.market} onClick={openExample} className="ld-shelf-card">
            <GarmentArt title="Ink study of black cotton dungarees" className="ld-shelf-art" />
            <span className="ld-shelf-name">The dungarees</span>
            <span className="ld-shelf-q">When does spending more pay off?</span>
          </Link>
          <Link to="/verdict/jbl-vibe-beam" className="ld-shelf-card">
            <EarbudArt />
            <span className="ld-shelf-name">JBL Vibe Beam</span>
            <span className="ld-shelf-q">What do reviewers say?</span>
          </Link>
          <Link to="/trace?sample=hoodie" className="ld-shelf-card">
            <Specimen id="hoodie" className="ld-shelf-art" title="Line drawing of a hoodie" />
            <span className="ld-shelf-name">Everyday hoodie</span>
            <span className="ld-shelf-q">Where does the money go?</span>
          </Link>
        </div>
      </section>

      {/* ── 03 · Understand ───────────────────────────────────── */}
      <section id="how" className="ld-how" aria-label="What is behind the numbers">
        <p className="ld-kicker">Understand</p>
        <h2 className="ld-h2" style={displayFont}>What&rsquo;s behind the numbers?</h2>
        <div className="ld-receipt-wrap">
          <article id="ld-receipt" className="ld-receipt" tabIndex={-1} aria-label="Cost-per-wear workings, written out">
            <header className="ld-receipt-head">
              <p className="ld-receipt-title">Jejak · cost-per-wear workings</p>
              <p className="ld-receipt-checked">— checked {item.checked} —</p>
            </header>
            <div className="ld-receipt-lines">
              <p className="ld-receipt-line">
                <span className="ld-receipt-label">
                  {item.name}
                  <span className="ld-receipt-variant">{item.detail}</span>
                </span>
                <span className="ld-leader" aria-hidden="true" />
                <span className="ld-receipt-amount">{money(item.price)}</span>
              </p>
              <p className="ld-receipt-line">
                <span className="ld-receipt-label">Delivery, standard</span>
                <span className="ld-leader" aria-hidden="true" />
                <span className="ld-receipt-amount">{money(item.shipping)}</span>
              </p>
              <p className="ld-receipt-line ld-receipt-line--total">
                <span className="ld-receipt-label">Delivered</span>
                <span className="ld-leader" aria-hidden="true" />
                <span className="ld-receipt-amount">{money(cost.delivered)}</span>
              </p>
            </div>
            <p className="ld-receipt-maths">
              <span className="ld-receipt-maths-text">
                {money(cost.delivered)} ÷ {wears} {wearWord} = {money(cost.perWear)} a wear
              </span>
              <svg className="ld-receipt-maths-ellipse" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M 14 32 C 10 12, 140 4, 248 8 C 294 11, 298 28, 292 42 C 284 60, 100 61, 44 56 C 12 53, 4 44, 13 26"
                  fill="none"
                  stroke="var(--j-stamp)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </p>
            <ul className="ld-receipt-facts">
              <li className="ld-receipt-fact-row">
                <span className="ld-chip ld-chip--source">Source</span>
                <span className="ld-receipt-fact">
                  <a href={item.url} target="_blank" rel="noreferrer">{money(item.price)} price</a>
                  {" + "}
                  <a href={item.deliveryUrl} target="_blank" rel="noreferrer">{money(item.shipping)} delivery</a>
                  <span className="ld-receipt-fact-note">brand listing, checked {item.checked}</span>
                </span>
              </li>
              <li className="ld-receipt-fact-row">
                <span className="ld-chip ld-chip--assumption">Assumption</span>
                <span className="ld-receipt-fact">
                  {wears} {wearWord} · {money(cost.delivered)} pair
                  <span className="ld-receipt-fact-note">adjustable on the tape</span>
                </span>
                <span className="ld-receipt-aside">
                  <svg viewBox="0 0 34 20" className="ld-receipt-aside-arrow" aria-hidden="true">
                    <path d="M 32 2 C 22 3, 12 7, 5 15 M 5 15 l -2 -6 M 5 15 l 6 -2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  you control this one
                </span>
              </li>
              <li className="ld-receipt-fact-row">
                <span className="ld-chip ld-chip--assumption">Assumption</span>
                <span className="ld-receipt-fact">
                  {price(defaults.alternativeCost)} pair · {defaults.alternativeWears} wears
                  <span className="ld-receipt-fact-note">illustrative stand-in, not a real listing</span>
                </span>
              </li>
              <li className="ld-receipt-fact-row">
                <span className="ld-chip ld-chip--derived">Derived</span>
                <span className="ld-receipt-fact">
                  {money(cost.perWear)} vs {decision ? money(decision.alternativePerWear) : "—"} per wear
                  <span className="ld-receipt-fact-note">same numbers, live</span>
                </span>
              </li>
            </ul>
            <p className="ld-receipt-back">
              <a
                href="#decide"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("ld-wears")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
                  document.getElementById("ld-wears")?.focus({ preventScroll: true });
                }}
              >
                ← Adjust the wears
              </a>
            </p>
          </article>
        </div>
      </section>

      {/* ── 04 · Remember ─────────────────────────────────────── */}
      <section className="ld-remember" aria-label="Keep the receipt of your decision">
        <div className="ld-remember-inner">
          <div className="ld-remember-copycol">
            <p className="ld-kicker">Remember</p>
            <h2 className="ld-h2" style={displayFont}>Remember why you bought it.</h2>
            <p className="ld-remember-copy">
              Keep the prices and the assumptions, and check later whether they changed.
              It records what you <em>assumed</em>, not what&rsquo;s true.
            </p>
            <div className="ld-sealcard">
              <p className="ld-sealcard-badge">Example · not sealed</p>
              <p className="ld-sealcard-line">
                {item.name} · {wears} {wearWord} · {money(cost.perWear)} per wear
              </p>
              <p className="ld-sealcard-print">fingerprint: written when you seal it</p>
              <Link to={featuredPaths.market} onClick={openExample} className="ld-cta-quiet">
                Continue to seal this example →
              </Link>
            </div>
          </div>
          <div className="ld-film-specimen">
            <JournalFilm />
            <p className="ld-film-caption">the journal · every decision gets a page</p>
          </div>
        </div>
      </section>
    </div>
  );
}
