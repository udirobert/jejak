import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, animate, useReducedMotion } from "framer-motion";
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
        <details id="ld-receipt" className="ld-receipt">
          <summary className="ld-receipt-summary">
            <span className="ld-receipt-tab">How I calculated cost per wear</span>
            <span className="ld-receipt-total">{money(cost.delivered)}</span>
          </summary>
          <div className="ld-receipt-body">
            <p className="ld-receipt-line">
              <span>{item.name} — {item.detail}</span>
              <span>{money(item.price)}</span>
            </p>
            <p className="ld-receipt-line">
              <span>Delivery, standard</span>
              <span>{money(item.shipping)}</span>
            </p>
            <p className="ld-receipt-line ld-receipt-line--total">
              <span>Delivered</span>
              <span>{money(cost.delivered)}</span>
            </p>
            <p className="ld-receipt-formula">
              {money(cost.delivered)} ÷ {wears} {wearWord} = {money(cost.perWear)} per wear
            </p>
            <dl className="ld-receipt-facts">
              <div>
                <dt>
                  <a href={item.url} target="_blank" rel="noreferrer">{money(item.price)} price</a>
                  {" + "}
                  <a href={item.deliveryUrl} target="_blank" rel="noreferrer">{money(item.shipping)} delivery</a>
                </dt>
                <dd>source · brand listing, checked {item.checked}</dd>
              </div>
              <div>
                <dt>{wears} {wearWord} · {money(cost.delivered)} pair</dt>
                <dd>Assumption · adjustable on the tape</dd>
              </div>
              <div>
                <dt>{price(defaults.alternativeCost)} pair · {defaults.alternativeWears} wears</dt>
                <dd>Assumption · illustrative stand-in, not a real listing</dd>
              </div>
              <div>
                <dt>{money(cost.perWear)} vs {decision ? money(decision.alternativePerWear) : "—"} per wear</dt>
                <dd>Derived · same numbers, live</dd>
              </div>
            </dl>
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
          </div>
        </details>
      </section>

      {/* ── 04 · Remember ─────────────────────────────────────── */}
      <section className="ld-remember" aria-label="Keep the receipt of your decision">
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
          <Link to={featuredPaths.market} onClick={openExample} className="ld-cta-quiet">
            Continue to seal this example →
          </Link>
        </div>
      </section>
    </div>
  );
}
