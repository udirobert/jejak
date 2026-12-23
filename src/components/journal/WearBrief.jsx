import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { coinClink, successHaptic } from "@/lib/haptics";
import { useSliderTick } from "@/hooks/useSliderTick";
import AnimatedFigure from "@/components/journal/AnimatedFigure";
import { Renderer } from "@openuidev/react-lang";
import { Stamp } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ScreenShell from "@/components/ScreenShell";
import JournalButton from "@/components/journal/JournalButton";
import GarmentStamp from "@/components/journal/GarmentStamp";
import PairComparison from "@/components/journal/PairComparison";
import Jaya from "@/components/journal/Jaya";
import { useAuth } from "@/lib/AuthContext";
import { useApp } from "@/lib/AppContext";
import { featuredDungarees as item, featuredPaths } from "@/data/featuredDungarees";
import { defaultScenario, trueCost, wearDecision } from "@/lib/priceDesk";
import { marketLibrary, DeskContext, deskMoney } from "@/openui/market";
import { checkedWearProgram, recordedWearProgram, requestWearProgram } from "@/openui/wearProgram";
import "./wear-brief.css";
import "./featured-lenses.css";

// The focused wear decision: one question, two sliders, one verdict. The
// OpenUI sheet only appears after an explicit choice — the recorded response
// for guests, a live openuiMarket call for signed-in users — and only after
// the same validation the desk applies. No automatic generation.
export default function WearBrief() {
  const { isAuthenticated, navigateToLogin } = useAuth();
  const { featuredBuy } = useApp();
  const scenario = { ...defaultScenario(item, null), ...featuredBuy };
  const cost = trueCost(scenario);
  const edited = scenario.price !== item.price || scenario.shipping !== item.shipping || scenario.netResale !== 0;
  const [program, setProgram] = useState(null);
  const [source, setSource] = useState(null); // "saved" | "live"
  const [status, setStatus] = useState("idle"); // idle | loading | error
  const busy = useRef(false);

  const openSaved = () => {
    const checked = checkedWearProgram(recordedWearProgram);
    if (!checked) {
      setStatus("error");
      return;
    }
    setProgram(checked);
    setSource("saved");
    setStatus("idle");
  };

  const generate = async () => {
    if (!isAuthenticated || busy.current) return;
    busy.current = true;
    setStatus("loading");
    try {
      const live = await requestWearProgram((name, context) => base44.functions.invoke(name, context));
      setProgram(live);
      setSource("live");
      setStatus("idle");
    } catch {
      setProgram(null);
      setSource(null);
      setStatus("error");
    } finally {
      busy.current = false;
    }
  };

  const resetSource = () => {
    setProgram(null);
    setSource(null);
    setStatus("idle");
  };

  const onRendererError = useCallback((errors) => {
    if (!errors?.length) return;
    setProgram(null);
    setSource(null);
    setStatus("error");
  }, []);

  return (
    <ScreenShell section="My comparison" showCurrency={false} showHelp={false}>
      <div className="wb-page">
        <aside className="wb-item" aria-label="Item under review">
          <div className="wb-item-stamp">
            <GarmentStamp compact />
            <p className="wb-item-caption">Illustrated example</p>
          </div>
          <div className="wb-item-id">
            <p className="wb-item-name">{item.name}</p>
            <p className="wb-item-detail">{item.detail}</p>
            <p className="wb-item-ticket">
              {edited ? (
                <>
                  <strong>My price scenario</strong>
                  <br />
                  {cost?.delivered != null ? (
                    <>
                      <strong>{deskMoney(cost.delivered, item.currency)}</strong> delivered
                    </>
                  ) : (
                    "Delivery unknown"
                  )}
                  <br />
                  {deskMoney(item.price, item.currency)} listed · {item.checked}
                </>
              ) : (
                <>
                  <strong>
                    {deskMoney(item.price, item.currency)} + {deskMoney(item.shipping, item.currency)} delivery
                  </strong>
                  <br />
                  listed {item.checked}
                </>
              )}
            </p>
            <a className="wb-item-link" href={item.url} target="_blank" rel="noreferrer">
              Original retailer listing
            </a>
          </div>
        </aside>

        <section className="wb-ticket" aria-label="Wear comparison">
          {!program && status !== "loading" && status !== "error" && (
            <div className="wb-idle">
              <Jaya pose="present" className="wb-jaya" />
              <div className="wb-idle-copy">
                <p className="wb-kicker">OpenUI · saved example · 17 Dec 2026</p>
                <h1 className="wb-question">Would I wear them enough?</h1>
                <p className="wb-note">I can change how often I'd wear each pair and see which costs less.</p>
                <div className="wb-actions">
                  {isAuthenticated ? (
                    <>
                      <JournalButton onClick={generate} disabled={status === "loading"}>
                        Generate my comparison
                      </JournalButton>
                      <JournalButton variant="secondary" onClick={openSaved}>
                        Open saved comparison
                      </JournalButton>
                    </>
                  ) : (
                    <>
                      <JournalButton onClick={openSaved}>Open saved comparison</JournalButton>
                      <JournalButton variant="secondary" onClick={navigateToLogin}>
                        Sign in to generate a new comparison
                      </JournalButton>
                    </>
                  )}
                </div>
                {isAuthenticated && (
                  <p className="wb-note wb-send">Only the type of comparison is sent. My estimates stay here.</p>
                )}
              </div>
            </div>
          )}

          {status === "loading" && (
            <div className="wb-idle" role="status">
              <div className="wb-idle-copy">
                <p className="wb-kicker">OpenUI</p>
                <h1 className="wb-question">Composing with OpenUI…</h1>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="wb-idle" role="alert">
              <div className="wb-idle-copy">
                <p className="wb-kicker">OpenUI</p>
                <h1 className="wb-question">The comparison could not be verified.</h1>
                <p className="wb-note">Nothing was composed this time — open the saved example, or try again.</p>
                <div className="wb-actions">
                  <JournalButton onClick={openSaved}>Open saved comparison</JournalButton>
                  {isAuthenticated && (
                    <JournalButton variant="secondary" onClick={generate} disabled={status === "loading"}>
                      Try again
                    </JournalButton>
                  )}
                </div>
              </div>
            </div>
          )}

          {program && (
            <div className="wb-sheet">
              <div className="wb-provenance">
                <Stamp size={16} className="wb-mark" aria-hidden="true" />
                <span className="wb-provenance-label">
                  {source === "live" ? "OpenUI · generated now" : "OpenUI · saved example · 17 Dec 2026"}
                </span>
                <button type="button" className="wb-change" onClick={resetSource}>
                  Back
                </button>
              </div>
              <DeskContext.Provider
                value={{
                  wearComparison: <WearComparison s={scenario} cost={cost} />,
                  wearEvidence: (
                    <p className="wb-evidence">The other pair is my estimate, not a verified offer.</p>
                  ),
                }}
              >
                <Renderer library={marketLibrary} response={program} isStreaming={false} onError={onRendererError} />
              </DeskContext.Provider>
              <details className="wb-how">
                <summary>How OpenUI built this</summary>
                <p className="wb-note">
                  The model chooses instruments from an allowed list based on buy mode and the evidence
                  flags — Jejak supplies every number. This case has one valid layout.
                </p>
                <code className="wb-program">{program}</code>
                <p className="wb-note">Source: {source === "live" ? "generated now" : "saved example · 17 Dec 2026"}.</p>
              </details>
            </div>
          )}
        </section>
      </div>
    </ScreenShell>
  );
}

// The interactive half of the sheet — rendered inside the OpenUI TrueCost
// node. Same featuredBuy scenario as the desk, so edits carry over.
function WearComparison({ s, cost }) {
  const reduce = useReducedMotion();
  const { setFeaturedBuy } = useApp();
  const d = cost?.adjusted != null && cost.adjusted >= 0 ? wearDecision(s) : null;
  const change = (patch) => setFeaturedBuy((prev) => ({ ...prev, ...patch, stage: 3 }));
  const setWears = (wears) =>
    change({ wears, frequency: null, years: null, ...(wears !== 1 && s.occasion === "One event" ? { occasion: null } : {}) });
  const setAltWears = (alternativeWears) => change({ alternativeWears });

  // Flip moment, same contract as the Price Desk (openui/market.jsx):
  // success haptic + clink when the cheaper side actually changes.
  const prevCheaper = useRef(undefined);
  useEffect(() => {
    const cur = d?.cheaper ?? null;
    const prev = prevCheaper.current;
    prevCheaper.current = cur;
    if (prev === undefined || prev === cur) return;
    if (cur === "tie" || prev === "tie" || cur == null || prev == null) return;
    successHaptic();
    coinClink();
  }, [d?.cheaper]);

  const otherTotal = deskMoney(s.alternativeCost, item.currency);
  const ambiguous =
    s.alternativeCost === s.price || s.alternativeCost === cost?.delivered || s.alternativeCost === cost?.adjusted;
  const otherLabel = ambiguous ? "other pair" : `${otherTotal} pair`;
  let verdict = null;
  if (d) {
    verdict = d.cheaper === "tie"
      ? "Both cost the same per wear."
      : d.cheaper === "piece"
      ? "The black pair costs less per wear."
      : `The ${otherLabel} costs less per wear.`;
  }

  return (
    <div className="wb-compare">
      <h1 className="wb-title">Which costs less per wear?</h1>
      <p className="wb-kicker">My estimates</p>

      <WearRow
        label="How often would I wear these?"
        value={s.wears}
        perWear={d ? cost.perWear : null}
        onChange={setWears}
        tone="ink"
      />
      <WearRow
        label={`How often would I wear the ${otherLabel}?`}
        value={s.alternativeWears}
        perWear={d ? d.alternativePerWear : null}
        onChange={setAltWears}
        tone="rust"
      />

      <div className="wb-verdict" aria-live="polite" aria-atomic="true">
        {d ? (
          <motion.span
            key={verdict}
            className="inline-block"
            initial={reduce ? false : { opacity: 0, scale: 1.25, rotate: -4 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
          >
            {verdict}
          </motion.span>
        ) : (
          "Check delivery and resale on the Price Desk before comparing."
        )}
      </div>

      {d && (s.netResale > 0 || s.price !== item.price || s.shipping !== item.shipping) && (
        <p className="wb-note wb-edited">
          {s.netResale > 0 ? `Resale −${deskMoney(s.netResale, item.currency)} assumed. ` : ""}
          {s.price !== item.price || s.shipping !== item.shipping ? "Price edited from the listing." : ""}
        </p>
      )}

      <div className="wb-actions wb-shortcuts">
        <button type="button" className="wb-chip" onClick={() => setWears(60)} disabled={s.wears === 60}>
          Try 60 wears
        </button>
        {s.alternativeWears <= 100 && (
          <button type="button" className="wb-chip" onClick={() => setAltWears(s.alternativeWears * 2)}>
            Wear the other pair twice as often
          </button>
        )}
        <PairComparison />
        <JournalButton to={featuredPaths.market}>Open Price Desk</JournalButton>
      </div>
    </div>
  );
}

function WearRow({ label, value, perWear, onChange, tone }) {
  const tick = useSliderTick(10);
  const progress = `${(100 * (value - 1)) / 199}%`;
  return (
    <div className="wb-row">
      <div className="wb-row-head">
        <span className="wb-row-label">{label}</span>
        <span className="wb-row-count">
          {value} {value === 1 ? "time" : "times"}
        </span>
      </div>
      <input
        className={`wb-track wb-track-${tone}`}
        type="range"
        min={1}
        max={200}
        step={1}
        value={value}
        style={{ "--progress": progress }}
        aria-label={label}
        aria-valuetext={`${value} ${value === 1 ? "time" : "times"}`}
        onChange={(e) => {
          const next = Number(e.target.value);
          tick(next);
          onChange(next);
        }}
      />
      <span className="wb-row-rate">
        <AnimatedFigure value={perWear} format={(v) => `${deskMoney(Math.round(v), item.currency)} / wear`} />
      </span>
    </div>
  );
}
